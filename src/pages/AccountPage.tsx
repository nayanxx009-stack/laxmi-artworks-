import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  User as UserIcon,
  LogOut,
  Bell,
  Package,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import SiteLayout from '../components/SiteLayout';
import PageHeader from '../components/PageHeader';
import NotificationPreferencesModal from '../components/NotificationPreferencesModal';
import { useAuth } from '../lib/auth';
import { db } from '../lib/firebase';

interface AccountOrder {
  id: string;
  orderId?: string;
  medium?: string;
  size?: string;
  message?: string;
  status?: string;
  paymentStatus?: string;
  createdAt?: number;
  trackingId?: string;
}

export default function AccountPage() {
  const { user, role, logout } = useAuth();
  const [orders, setOrders] = useState<AccountOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await logout('/');
    } finally {
      setSigningOut(false);
    }
  };

  useEffect(() => {
    if (!user?.email) {
      setOrders([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const q = query(
      collection(db, 'orders'),
      where('email', '==', user.email.toLowerCase()),
      limit(30)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AccountOrder, 'id'>),
        }));
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setOrders(list);
        setLoading(false);
      },
      (err) => {
        console.error('Failed to load account orders:', err);
        setOrders([]);
        setLoading(false);
      }
    );

    return () => unsub();
  }, [user?.email]);

  return (
    <SiteLayout>
      <PageHeader
        eyebrow="Collector Account"
        title="My"
        titleItalic="Account"
        subtitle="Review your commissioned artworks, monitor live studio status, and manage notification preferences."
      />

      <section className="py-16 sm:py-24 bg-[#111110] border-b border-[#F2EFE6]/12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Profile Column */}
          <aside className="lg:col-span-4 bg-[#191917] border border-[#F2EFE6]/12 p-7 sm:p-8 space-y-6">
            <div className="flex items-center gap-4">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Collector avatar'}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-full object-cover border border-[#F2EFE6]/12 shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-full bg-[#111110] border border-[#F2EFE6]/12 flex items-center justify-center text-[#E9E3D5] shrink-0">
                  <UserIcon size={22} />
                </div>
              )}
              <div className="min-w-0">
                <p className="font-display text-xl text-[#F2EFE6] truncate">
                  {user?.displayName || 'Art Collector'}
                </p>
                <p className="text-xs text-[#A6A39A] truncate mt-0.5">{user?.email}</p>
              </div>
            </div>

            <div className="pt-5 border-t border-[#F2EFE6]/12 space-y-3">
              <button
                type="button"
                onClick={() => setPrefsOpen(true)}
                className="w-full py-3 px-4 bg-[#111110] border border-[#F2EFE6]/12 hover:border-[#C85A32] text-[#E9E3D5] text-xs font-medium uppercase tracking-[0.15em] flex items-center gap-2.5 transition-colors cursor-pointer"
              >
                <Bell size={14} className="text-[#C85A32]" />
                <span>Notification Preferences</span>
              </button>

              {role === 'admin' && (
                <Link
                  to="/admin/dashboard"
                  className="w-full py-3 px-4 bg-[#111110] border border-[#C85A32]/50 hover:border-[#C85A32] text-[#E9E3D5] text-xs font-medium uppercase tracking-[0.15em] flex items-center gap-2.5 transition-colors"
                >
                  <ShieldCheck size={14} className="text-[#C85A32]" />
                  <span>Open Admin Dashboard</span>
                </Link>
              )}

              <Link
                to="/commission"
                className="w-full py-3.5 px-4 bg-[#C85A32] hover:bg-[#b24d29] text-[#F2EFE6] text-xs font-semibold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors"
              >
                <span>New Commission</span>
                <ArrowRight size={14} />
              </Link>

              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="w-full py-3 px-4 border border-[#F2EFE6]/12 text-red-400 hover:bg-red-500/10 text-xs font-medium uppercase tracking-[0.15em] flex items-center justify-center gap-2 transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
              >
                <LogOut size={14} />
                <span>{signingOut ? 'Signing Out...' : 'Sign Out'}</span>
              </button>
            </div>
          </aside>

          {/* Orders History Column */}
          <div className="lg:col-span-8 space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#F2EFE6]/12">
              <h2 className="font-display text-2xl sm:text-3xl text-[#F2EFE6]">
                Order <span className="italic text-[#E9E3D5]">History</span>
              </h2>
              <span className="text-xs uppercase tracking-[0.18em] text-[#A6A39A] tabular-nums">
                {orders.length} {orders.length === 1 ? 'Order' : 'Orders'}
              </span>
            </div>

            {loading ? (
              <div className="py-20 bg-[#191917] border border-[#F2EFE6]/12 text-center">
                <RefreshCw className="w-6 h-6 animate-spin text-[#C85A32] mx-auto mb-3" />
                <p className="text-sm text-[#A6A39A]">Loading your order history...</p>
              </div>
            ) : orders.length === 0 ? (
              <div className="py-16 px-6 bg-[#191917] border border-[#F2EFE6]/12 text-center space-y-4">
                <Package size={36} strokeWidth={1.25} className="text-[#A6A39A]/60 mx-auto" />
                <h3 className="font-display text-2xl text-[#F2EFE6]">No commissions yet</h3>
                <p className="text-sm text-[#A6A39A] max-w-md mx-auto font-light">
                  Orders placed using <span className="text-[#E9E3D5]">{user?.email}</span> will automatically appear here with live studio tracking.
                </p>
                <Link
                  to="/commission"
                  className="inline-flex items-center gap-2 px-7 py-3.5 bg-[#C85A32] hover:bg-[#b24d29] text-[#F2EFE6] text-xs font-semibold uppercase tracking-[0.18em] transition-colors mt-2"
                >
                  <span>Start a Commission</span>
                  <ArrowRight size={14} />
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map((ord) => {
                  const id = ord.orderId || ord.id;
                  return (
                    <article
                      key={ord.id}
                      className="bg-[#191917] border border-[#F2EFE6]/12 p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-6"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="font-mono text-xs font-bold text-[#E9E3D5] bg-[#111110] border border-[#F2EFE6]/12 px-2.5 py-1">
                            {id}
                          </span>
                          {ord.createdAt && (
                            <span className="text-xs text-[#A6A39A] tabular-nums">
                              {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </span>
                          )}
                        </div>
                        <h3 className="font-display text-xl text-[#F2EFE6] pt-1">
                          {ord.medium || 'Custom Artwork Commission'}
                          {ord.size ? ` — ${ord.size}` : ''}
                        </h3>
                        {ord.message && (
                          <p className="text-xs text-[#A6A39A] font-light line-clamp-2 max-w-xl">
                            {ord.message}
                          </p>
                        )}
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-3 shrink-0">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#111110] border border-[#C85A32]/50 text-[11px] font-medium text-[#E9E3D5]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#C85A32]" />
                          {ord.status || 'Drafting & Concept'}
                        </span>
                        <Link
                          to={`/track-order?id=${encodeURIComponent(id)}`}
                          className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C85A32] hover:text-[#E9E3D5] inline-flex items-center gap-1.5 transition-colors"
                        >
                          <span>Track Order</span>
                          <ArrowRight size={13} />
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      <NotificationPreferencesModal isOpen={prefsOpen} onClose={() => setPrefsOpen(false)} />
    </SiteLayout>
  );
}
