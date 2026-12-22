import React, { useState, useEffect, useRef } from 'react';
import { collection, query, orderBy, limit, onSnapshot, addDoc, doc, setDoc, updateDoc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { MessageSquare, X, Send, Bell, FileText, Download, AlertCircle } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { requestFCMToken, onForegroundMessage } from '../lib/fcm';
import { sendPushToAdmins } from '../lib/pushNotify';
import { generateInvoice } from '../lib/generateInvoice';

export default function LiveChat() {
  const [isOpen, setIsOpen] = useState(false);
  const isOpenRef = useRef(isOpen);
  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [chatNotice, setChatNotice] = useState<string | null>(null);
  const { user } = useAuth();
  const [chatId, setChatId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [adminTyping, setAdminTyping] = useState(false);
  const [notificationStatus, setNotificationStatus] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  // Lock background page scrolling whenever Live Chat is open and restore cleanly on close/unmount
  useEffect(() => {
    if (!isOpen) return;

    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const showNotice = (msg: string) => {
    setChatNotice(msg);
    setTimeout(() => setChatNotice(null), 4000);
  };

  const handleDownloadInvoice = async (orderId: string) => {
    try {
      const docSnap = await getDoc(doc(db, 'orders', orderId));
      if (docSnap.exists()) {
        const orderData = { id: docSnap.id, ...docSnap.data() };
        await generateInvoice(orderData, 'download');
      } else {
        showNotice("Order not found or you don't have permission.");
      }
    } catch (e: any) {
      showNotice('Error generating invoice: ' + (e.message || 'Unknown error'));
    }
  };

  useEffect(() => {
    const handleOpen = () => setIsOpen(true);
    window.addEventListener('open-live-chat', handleOpen);

    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'NAVIGATE' && event.data?.url?.includes('chat=open')) {
        setIsOpen(true);
      }
    };
    if (navigator.serviceWorker) {
      navigator.serviceWorker.addEventListener('message', handleMessage);
    }

    let unsubFCM: any = null;
    onForegroundMessage((payload: any) => {
      if (!isOpenRef.current && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        const nTitle = payload.notification?.title || 'New Message';
        const nOptions: NotificationOptions = {
          body: payload.notification?.body,
          icon: '/icon-192.png',
          data: payload.data,
        };
        if ('serviceWorker' in navigator) {
          navigator.serviceWorker.ready
            .then((reg) => reg.showNotification(nTitle, nOptions))
            .catch(() => {
              try {
                new Notification(nTitle, nOptions);
              } catch (_) {}
            });
        } else {
          try {
            new Notification(nTitle, nOptions);
          } catch (e) {
            console.warn('Failed to show foreground notification:', e);
          }
        }
      }
    })
      .then((unsub) => {
        unsubFCM = unsub;
      })
      .catch(() => {});

    return () => {
      window.removeEventListener('open-live-chat', handleOpen);
      if (navigator.serviceWorker) {
        navigator.serviceWorker.removeEventListener('message', handleMessage);
      }
      if (typeof unsubFCM === 'function') unsubFCM();
    };
  }, []);

  const handleRequestNotifications = async () => {
    if (!chatId || typeof Notification === 'undefined') return;
    try {
      const result = await requestFCMToken(chatId, user?.email || 'guest@example.com');
      if (result.success && result.token) {
        setNotificationStatus('granted');
        showNotice('Notifications enabled.');
      } else {
        setNotificationStatus(Notification.permission);
        if (Notification.permission === 'denied') {
          showNotice('Notifications are blocked in your browser settings.');
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (!isOpen) return;

    let cId = user?.uid || localStorage.getItem('guest_chat_id');
    if (!cId) {
      cId = 'guest_' + Math.random().toString(36).substring(2, 10);
      localStorage.setItem('guest_chat_id', cId);
    }
    setChatId(cId);

    setDoc(
      doc(db, 'chats', cId),
      {
        userId: user?.uid || 'guest',
        userName: user?.displayName || 'Guest',
        userEmail: user?.email || '',
        lastMessageAt: Date.now(),
      },
      { merge: true }
    ).catch(() => {});

    const q = query(collection(db, 'chats', cId, 'messages'), orderBy('timestamp', 'asc'), limit(100));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        snapshot.docChanges().forEach((change) => {
          if (change.type === 'added') {
            const msg = change.doc.data();
            if (msg.sender === 'admin' && msg.timestamp > Date.now() - 5000) {
              if (
                typeof Notification !== 'undefined' &&
                Notification.permission === 'granted' &&
                document.visibilityState !== 'visible'
              ) {
                const bodyText = msg.text?.startsWith('[INVOICE:')
                  ? 'Sent you an invoice'
                  : msg.text || 'New message';
                if ('serviceWorker' in navigator) {
                  navigator.serviceWorker.ready
                    .then((reg) =>
                      reg.showNotification('Laxmi Artworks', { body: bodyText, icon: '/icon-192.png' })
                    )
                    .catch(() => {
                      try {
                        new Notification('Laxmi Artworks', { body: bodyText });
                      } catch (_) {}
                    });
                } else {
                  try {
                    new Notification('Laxmi Artworks', { body: bodyText });
                  } catch (_) {}
                }
              }
            }
          }
        });
        setMessages(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      (err) => {
        if (err.code !== 'unavailable') {
          console.warn('[LiveChat] Message listener notice:', err.message);
        }
      }
    );

    const unsubChat = onSnapshot(
      doc(db, 'chats', cId),
      (docSnap) => {
        if (docSnap.exists()) {
          setAdminTyping(docSnap.data().adminTyping || false);
        }
      },
      (err) => {
        if (err.code !== 'unavailable') {
          console.warn('[LiveChat] Status listener notice:', err.message);
        }
      }
    );

    updateDoc(doc(db, 'chats', cId), { unreadUser: 0 }).catch(() => {});

    return () => {
      unsub();
      unsubChat();
    };
  }, [user, isOpen]);

  useEffect(() => {
    if (isOpen && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !chatId) return;

    try {
      const msg = newMessage;
      setNewMessage('');
      await addDoc(collection(db, 'chats', chatId, 'messages'), {
        text: msg,
        sender: 'user',
        timestamp: Date.now(),
      });
      await updateDoc(doc(db, 'chats', chatId), {
        userTyping: false,
        lastMessage: msg,
        lastMessageAt: Date.now(),
        unreadAdmin: 1,
      });
      sendPushToAdmins('New Message from ' + (user?.displayName || 'Guest'), msg, '/?chat=open');
    } catch (err) {
      console.error(err);
      showNotice('Could not send message. Please try again.');
    }
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop locks focus and closes chat on click outside */}
      <div
        className="fixed inset-0 z-[99] bg-[#111110]/60 backdrop-blur-[2px]"
        onClick={() => setIsOpen(false)}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Live Support Chat"
        className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-[100] w-[calc(100vw-2rem)] sm:w-[360px] h-[520px] max-h-[82vh] bg-[#191917] border border-[#F2EFE6]/12 shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="bg-[#111110] border-b border-[#F2EFE6]/12 text-[#F2EFE6] p-4 flex justify-between items-center shrink-0">
          <h3 className="font-display text-sm tracking-[0.06em] flex items-center gap-2">
            <MessageSquare size={15} className="text-[#C85A32]" /> Studio Live Support
          </h3>
          <div className="flex items-center gap-2">
            {notificationStatus !== 'granted' && notificationStatus !== 'unsupported' && (
              <button
                type="button"
                onClick={handleRequestNotifications}
                title="Enable Notifications"
                className="hover:text-[#C85A32] p-1 text-[#A6A39A] transition-colors cursor-pointer"
                aria-label="Enable notifications"
              >
                <Bell size={15} />
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="hover:text-[#C85A32] p-1 text-[#A6A39A] transition-colors cursor-pointer"
              aria-label="Close live chat"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {chatNotice && (
          <div className="px-4 py-2 bg-[#111110] border-b border-[#F2EFE6]/12 text-[11px] text-[#E9E3D5] flex items-center gap-2 shrink-0">
            <AlertCircle size={13} className="text-[#C85A32] shrink-0" />
            <span>{chatNotice}</span>
          </div>
        )}

        <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4 bg-[#111110]">
          <div className="flex flex-col items-start">
            <div className="bg-[#191917] border border-[#F2EFE6]/12 p-3 text-sm text-[#F2EFE6] max-w-[85%]">
              Hello! How can we help you with your artwork or commission today?
            </div>
          </div>
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`p-3 text-sm max-w-[85%] ${
                  msg.sender === 'user'
                    ? 'bg-[#C85A32] text-[#F2EFE6]'
                    : 'bg-[#191917] border border-[#F2EFE6]/12 text-[#F2EFE6]'
                }`}
              >
                {msg.text.startsWith('[INVOICE:') ? (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center gap-2 font-medium border-b border-current/20 pb-2">
                      <FileText size={15} /> Invoice Attached
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleDownloadInvoice(msg.text.replace('[INVOICE:', '').replace(']', ''))
                      }
                      className={`flex items-center justify-center gap-2 py-2 px-4 text-xs font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                        msg.sender === 'user'
                          ? 'bg-[#111110]/25 hover:bg-[#111110]/40 text-[#F2EFE6]'
                          : 'bg-[#C85A32] text-[#F2EFE6] hover:bg-[#b24d29]'
                      }`}
                    >
                      <Download size={14} /> Download Invoice
                    </button>
                  </div>
                ) : (
                  msg.text
                )}
              </div>
              <span className="text-[10px] text-[#A6A39A]/70 mt-1 tabular-nums">
                {new Date(msg.timestamp).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
          ))}
          {adminTyping && (
            <div className="flex flex-col items-start">
              <div className="p-3 text-sm bg-[#191917] border border-[#F2EFE6]/12 text-[#A6A39A] flex gap-1">
                <span className="animate-bounce">.</span>
                <span className="animate-bounce" style={{ animationDelay: '0.2s' }}>
                  .
                </span>
                <span className="animate-bounce" style={{ animationDelay: '0.4s' }}>
                  .
                </span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <form onSubmit={handleSend} className="p-3 border-t border-[#F2EFE6]/12 bg-[#191917] flex gap-2 shrink-0">
          <input
            type="text"
            value={newMessage}
            onChange={(e) => {
              setNewMessage(e.target.value);
              if (chatId) {
                updateDoc(doc(db, 'chats', chatId), {
                  userTyping: e.target.value.length > 0,
                }).catch(() => {});
              }
            }}
            placeholder="Type your message..."
            className="flex-1 bg-[#111110] border border-[#F2EFE6]/12 px-4 py-2 text-[#F2EFE6] placeholder:text-[#A6A39A]/50 text-sm focus:outline-none focus:border-[#C85A32]"
          />
          <button
            type="submit"
            className="bg-[#C85A32] hover:bg-[#b24d29] text-[#F2EFE6] p-2 w-10 h-10 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Send message"
          >
            <Send size={15} />
          </button>
        </form>
      </div>
    </>
  );
}
