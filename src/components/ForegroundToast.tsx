import React, { useState, useEffect, useRef } from 'react';
import { Bell, X, ExternalLink } from 'lucide-react';
import { onForegroundMessage } from '../lib/fcm';

interface ToastData {
  title: string;
  body: string;
  url?: string;
  icon?: string;
}

export default function ForegroundToast() {
  const [toast, setToast] = useState<ToastData | null>(null);
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cleanup: any = null;
    let isMounted = true;

    onForegroundMessage((payload: any) => {
      if (!isMounted) return;
      console.log('[ForegroundToast] Received foreground message:', payload);
      const title = payload.notification?.title || payload.data?.title || 'Laxmi Artworks';
      const body = payload.notification?.body || payload.data?.body || 'You have a new update.';
      const url = payload.data?.url || payload.fcmOptions?.link || '/';
      const icon = payload.notification?.icon || '/icon-192.png';

      setToast({ title, body, url, icon });

      // If permitted, also trigger native notification for system-level visibility
      try {
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          if (document.hidden) {
            if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
              navigator.serviceWorker.ready.then(reg => {
                reg.showNotification(title, {
                  body,
                  icon: '/icon-192.png',
                  badge: '/icon-192.png',
                  tag: 'laxmi-fg-' + Date.now(),
                  data: { url }
                });
              }).catch(() => {});
            }
          }
        }
      } catch (e) {
        console.warn('[ForegroundToast] Native notification display note:', e);
      }

      // Auto dismiss after 8 seconds, resetting any prior pending timer
      if (dismissTimerRef.current) {
        clearTimeout(dismissTimerRef.current);
      }
      dismissTimerRef.current = setTimeout(() => {
        if (isMounted) setToast(null);
      }, 8000);
    }).then(unsub => {
      cleanup = unsub;
    }).catch(err => {
      console.warn('[ForegroundToast] Listener notice:', err);
    });

    return () => {
      isMounted = false;
      if (dismissTimerRef.current) {
        clearTimeout(dismissTimerRef.current);
      }
      if (typeof cleanup === 'function') {
        cleanup();
      }
    };
  }, []);

  if (!toast) return null;

  const handleClick = () => {
    if (toast.url) {
      if (toast.url.includes('chat=open')) {
        window.dispatchEvent(new CustomEvent('open-live-chat'));
      } else {
        window.location.href = toast.url;
      }
    }
    setToast(null);
  };

  return (
    <div className="fixed top-20 right-6 z-50 max-w-sm w-[calc(100%-3rem)] bg-[#191917] border border-[#C85A32]/60 p-4 shadow-2xl text-[#F2EFE6]">
      <div className="flex items-start gap-3">
        <div className="p-2 bg-[#111110] text-[#C85A32] shrink-0 mt-0.5 border border-[#F2EFE6]/12">
          <Bell size={16} />
        </div>
        <div className="flex-1 cursor-pointer" onClick={handleClick}>
          <h4 className="font-display text-sm text-[#F2EFE6] flex items-center justify-between gap-2">
            <span>{toast.title}</span>
            <ExternalLink size={12} className="text-[#C85A32] shrink-0" />
          </h4>
          <p className="text-xs text-[#A6A39A] mt-1 leading-relaxed line-clamp-2">
            {toast.body}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setToast(null)}
          className="text-[#A6A39A] hover:text-[#F2EFE6] transition-colors p-1 cursor-pointer"
          aria-label="Dismiss toast"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
}
