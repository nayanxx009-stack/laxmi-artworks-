import { useState, useEffect } from 'react';
import { collection, query, orderBy, onSnapshot, limit } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Bell, ShoppingBag, MessageSquare, Mail, CheckCircle } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

export default function AdminNotifications({ setDashboardView, setActiveOrderId }: any) {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const qOrders = query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(10));
    const qInquiries = query(collection(db, 'inquiries'), orderBy('createdAt', 'desc'), limit(10));
    const qChats = query(collection(db, 'chats'), orderBy('lastMessageAt', 'desc'), limit(10));

    let allNotifs: any[] = [];

    const updateNotifs = () => {
      const sorted = [...allNotifs].sort((a, b) => b.time - a.time).slice(0, 30);
      setNotifications(sorted);

      const lastRead = localStorage.getItem('admin_notif_read_time') || '0';
      const count = sorted.filter((n) => n.time > parseInt(lastRead)).length;
      setUnreadCount(count);
    };

    const unsubOrders = onSnapshot(qOrders, (snap) => {
      const orders = snap.docs.map((d) => ({ ...(d.data() as any), id: d.id }));
      allNotifs = allNotifs.filter((n) => n.type !== 'order' && n.type !== 'payment');

      orders.forEach((o) => {
        const ps = String(o.paymentStatus || '').trim().toUpperCase();
        const isPaid = ps === 'VERIFIED' || ps === 'PAID' || ps.includes('VERIFIED');
        const isPendingVerify = ps === 'PENDING VERIFICATION';
        if (!isPaid && !isPendingVerify) return;

        allNotifs.push({
          id: `order_${o.id}`,
          type: 'order',
          title: isPaid ? 'New Paid Order Received' : 'Order Pending Verification',
          message: `${o.name} placed an order for INR ${o.amount}`,
          time: o.createdAt,
          refId: o.id,
          status: o.status,
        });

        if (o.paymentStatus === 'Verified' || o.paymentStatus === 'Paid') {
          allNotifs.push({
            id: `payment_${o.id}`,
            type: 'payment',
            title: 'Payment Verified',
            message: `Order ${o.id} payment verified`,
            time: o.createdAt + 1000,
            refId: o.id,
          });
        }
      });
      updateNotifs();
    });

    const unsubInquiries = onSnapshot(qInquiries, (snap) => {
      const inqs = snap.docs.map((d) => ({ ...(d.data() as any), id: d.id }));
      allNotifs = allNotifs.filter((n) => n.type !== 'inquiry');
      inqs.forEach((i) => {
        allNotifs.push({
          id: `inq_${i.id}`,
          type: 'inquiry',
          title: 'New Inquiry',
          message: `${i.name}: ${i.message?.substring(0, 30)}...`,
          time: i.createdAt,
          refId: i.id,
        });
      });
      updateNotifs();
    });

    const unsubChats = onSnapshot(qChats, (snap) => {
      const chats = snap.docs.map((d) => ({ ...(d.data() as any), id: d.id }));
      allNotifs = allNotifs.filter((n) => n.type !== 'chat');
      chats.forEach((c) => {
        if (c.unreadAdmin > 0) {
          allNotifs.push({
            id: `chat_${c.id}`,
            type: 'chat',
            title: 'New Chat Message',
            message: `${c.userName}: ${c.lastMessage?.substring(0, 30)}`,
            time: c.lastMessageAt,
            refId: c.id,
          });
        }
      });
      updateNotifs();
    });

    return () => {
      unsubOrders();
      unsubInquiries();
      unsubChats();
    };
  }, []);

  const handleOpen = () => {
    setIsOpen(!isOpen);
    if (!isOpen) {
      localStorage.setItem('admin_notif_read_time', Date.now().toString());
      setUnreadCount(0);
    }
  };

  const handleAction = (n: any) => {
    setIsOpen(false);
    if (n.type === 'order' || n.type === 'payment') {
      setDashboardView('orders');
      if (setActiveOrderId) setActiveOrderId(n.refId);
    } else if (n.type === 'inquiry') {
      setDashboardView('inquiries');
    } else if (n.type === 'chat') {
      setDashboardView('chat');
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={handleOpen}
        className="w-10 h-10 bg-[#191917] border border-[#F2EFE6]/12 flex items-center justify-center text-[#A6A39A] hover:text-[#C85A32] hover:border-[#C85A32] transition-colors relative cursor-pointer"
        aria-label="Admin notifications"
      >
        <Bell size={17} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 w-4 h-4 bg-[#C85A32] text-[#F2EFE6] text-[10px] font-bold flex items-center justify-center tabular-nums">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.16 }}
            className="absolute top-12 right-0 w-80 bg-[#191917] border border-[#F2EFE6]/12 shadow-2xl z-50 overflow-hidden flex flex-col"
          >
            <div className="p-4 border-b border-[#F2EFE6]/12 bg-[#111110] flex justify-between items-center">
              <h3 className="font-semibold uppercase tracking-[0.2em] text-[10px] text-[#E9E3D5]">
                Notifications
              </h3>
              {unreadCount > 0 && (
                <span className="text-[10px] text-[#C85A32] font-semibold uppercase tracking-[0.14em] tabular-nums">
                  {unreadCount} New
                </span>
              )}
            </div>
            <div className="flex-1 max-h-96 overflow-y-auto overscroll-contain">
              {notifications.length === 0 ? (
                <div className="p-6 text-center text-[#A6A39A] text-xs font-light">
                  No notifications yet.
                </div>
              ) : (
                <div className="divide-y divide-[#F2EFE6]/12">
                  {notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => handleAction(n)}
                      className="w-full text-left p-4 hover:bg-[#111110] transition-colors flex gap-3 group cursor-pointer"
                    >
                      <div className="mt-1 text-[#C85A32] shrink-0">
                        {n.type === 'order' && <ShoppingBag size={15} />}
                        {n.type === 'inquiry' && <Mail size={15} />}
                        {n.type === 'chat' && <MessageSquare size={15} />}
                        {n.type === 'payment' && <CheckCircle size={15} className="text-emerald-400" />}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-xs font-semibold text-[#F2EFE6]">{n.title}</h4>
                        <p className="text-xs text-[#A6A39A] mt-0.5 line-clamp-2 font-light">
                          {n.message}
                        </p>
                        <span className="text-[10px] text-[#A6A39A]/60 block mt-1 tabular-nums">
                          {new Date(n.time).toLocaleString()}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
