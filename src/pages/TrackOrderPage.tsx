import { FormEvent, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  Package,
  RefreshCw,
  CheckCircle2,
  Palette,
  Truck,
  QrCode,
  ShieldCheck,
  Copy,
  Check,
  Lock,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import { collection, doc, getDoc, limit, onSnapshot, query, where } from 'firebase/firestore';
import SiteLayout from '../components/SiteLayout';
import PageHeader from '../components/PageHeader';
import { useAuth } from '../lib/auth';
import { db } from '../lib/firebase';

interface TrackedOrder {
  id: string;
  orderId?: string;
  artCode?: string;
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  medium?: string;
  size?: string;
  message?: string;
  paymentId?: string;
  paymentStatus?: string;
  status?: string;
  createdAt?: number;
  trackingId?: string;
  courierPartner?: string;
  shipmentStatus?: string;
  estimatedDeliveryDate?: string | number;
  referencePhotoUrl?: string;
}

function maskName(name?: string) {
  if (!name) return 'Collector';
  const first = name.trim().split(/\s+/)[0];
  if (first.length <= 2) return first[0] + '*';
  return first.slice(0, 2) + '•'.repeat(Math.min(4, first.length - 2));
}

function getProgressStep(status?: string) {
  const s = status || '';
  if (s === 'Pending Payment' || s === 'Payment Submitted') return 0;
  if (s === 'Drafting & Concept' || s.includes('Live')) return 1;
  if (
    s === 'Sketching Phase' ||
    s === 'Painting & Shading' ||
    s === 'Client Review' ||
    s.includes('Sketching') ||
    s.includes('Painting')
  ) {
    return 2;
  }
  if (s === 'Framing & Packaging' || s === 'Ready for Dispatch') return 3;
  if (
    s === 'Shipped / In Transit' ||
    s === 'Delivered' ||
    s.includes('Ready') ||
    s.includes('Completed')
  ) {
    return 4;
  }
  return 1;
}

export default function TrackOrderPage() {
  const { user, role } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlId = searchParams.get('id') || '';

  const [trackingInput, setTrackingInput] = useState(urlId);
  const [activeOrder, setActiveOrder] = useState<TrackedOrder | null>(null);
  const [lookupState, setLookupState] = useState<'idle' | 'loading' | 'found' | 'not_found' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [copiedId, setCopiedId] = useState(false);

  const [myOrders, setMyOrders] = useState<TrackedOrder[]>([]);
  const [myOrdersLoading, setMyOrdersLoading] = useState(false);

  const lookupOrderById = async (rawId: string) => {
    const trimmed = rawId.trim();
    if (!trimmed) return;

    setLookupState('loading');
    setErrorMessage('');
    setActiveOrder(null);

    try {
      const upper = trimmed.toUpperCase();
      let snap = await getDoc(doc(db, 'orders', upper));
      if (!snap.exists() && upper !== trimmed) {
        snap = await getDoc(doc(db, 'orders', trimmed));
      }

      if (snap.exists()) {
        setActiveOrder({ id: snap.id, ...(snap.data() as Omit<TrackedOrder, 'id'>) });
        setLookupState('found');
      } else {
        setLookupState('not_found');
      }
    } catch (err: any) {
      console.error('Order lookup error:', err);
      setLookupState('error');
      setErrorMessage('Unable to reach the order database right now. Please try again in a moment.');
    }
  };

  useEffect(() => {
    if (urlId) {
      setTrackingInput(urlId);
      lookupOrderById(urlId);
    }
  }, [urlId]);

  useEffect(() => {
    if (!user?.email) {
      setMyOrders([]);
      return;
    }

    setMyOrdersLoading(true);
    const q = query(
      collection(db, 'orders'),
      where('email', '==', user.email.toLowerCase()),
      limit(15)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TrackedOrder, 'id'>) }));
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setMyOrders(list);
        setMyOrdersLoading(false);
      },
      () => {
        setMyOrders([]);
        setMyOrdersLoading(false);
      }
    );

    return () => unsub();
  }, [user?.email]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = trackingInput.trim();
    if (!cleaned) return;
    setSearchParams({ id: cleaned.toUpperCase() });
  };

  const canViewFullDetails =
    !!activeOrder &&
    (role === 'admin' ||
      (!!user?.email &&
        !!activeOrder.email &&
        user.email.toLowerCase() === activeOrder.email.toLowerCase()));

  const stepIdx = getProgressStep(activeOrder?.status);
  let activeVisualStep = 0;
  if (stepIdx >= 1) activeVisualStep = 1;
  if (stepIdx >= 2) activeVisualStep = 2;
  if (stepIdx >= 4) activeVisualStep = 3;

  let progressWidth = 'w-0';
  if (stepIdx === 1) progressWidth = 'w-[33%]';
  else if (stepIdx === 2) progressWidth = 'w-[66%]';
  else if (stepIdx === 3) progressWidth = 'w-[85%]';
  else if (stepIdx >= 4) progressWidth = 'w-full';

  const steps = [
    { title: 'Payment', sub: 'Verified', icon: CheckCircle2 },
    { title: 'Drafting', sub: 'Concept', icon: QrCode },
    { title: 'Studio Work', sub: 'In Progress', icon: Palette },
    { title: 'Dispatch', sub: 'Shipped', icon: Truck },
  ];

  const handleCopy = (val: string) => {
    navigator.clipboard.writeText(val);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  return (
    <SiteLayout>
      <PageHeader
        eyebrow="Live Order Status"
        title="Track Your"
        titleItalic="Commission"
        subtitle="Enter your ART CODE or Order ID below to check production milestones and courier tracking details."
      />

      <section className="py-16 sm:py-24 bg-[#111110] border-b border-[#F2EFE6]/12">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          {/* Search Form */}
          <form
            onSubmit={handleSubmit}
            className="bg-[#191917] border border-[#F2EFE6]/12 p-6 sm:p-8 flex flex-col sm:flex-row gap-4"
          >
            <div className="flex-1 flex items-center gap-3 bg-[#111110] border border-[#F2EFE6]/12 focus-within:border-[#C85A32] transition-colors px-4 py-3.5">
              <Search size={18} className="text-[#C85A32] shrink-0" />
              <input
                type="text"
                value={trackingInput}
                onChange={(e) => setTrackingInput(e.target.value)}
                placeholder="Enter Tracking / ART CODE (e.g. ART-8F4K2M)"
                className="w-full bg-transparent text-[#F2EFE6] placeholder:text-[#A6A39A]/50 text-sm focus:outline-none font-mono"
                aria-label="Order or tracking ID"
              />
            </div>
            <button
              type="submit"
              disabled={lookupState === 'loading' || !trackingInput.trim()}
              className="px-8 py-4 bg-[#C85A32] hover:bg-[#b24d29] text-[#F2EFE6] text-xs font-semibold uppercase tracking-[0.18em] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              Track Order
            </button>
          </form>

          {/* Lookup States */}
          {lookupState === 'loading' && (
            <div className="py-20 bg-[#191917] border border-[#F2EFE6]/12 text-center">
              <RefreshCw className="w-7 h-7 animate-spin text-[#C85A32] mx-auto mb-3" />
              <p className="text-sm text-[#E9E3D5]">Checking studio records...</p>
            </div>
          )}

          {lookupState === 'error' && (
            <div className="p-6 bg-red-500/10 border border-red-500/30 text-sm text-red-300 flex items-start gap-3">
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {lookupState === 'not_found' && (
            <div className="py-16 px-6 bg-[#191917] border border-[#F2EFE6]/12 text-center space-y-3">
              <Package size={36} strokeWidth={1.25} className="text-[#A6A39A]/60 mx-auto" />
              <h2 className="font-display text-2xl text-[#F2EFE6]">No order found</h2>
              <p className="text-sm text-[#A6A39A] max-w-md mx-auto font-light">
                We couldn&apos;t locate an order matching <span className="font-mono text-[#E9E3D5]">{urlId}</span>. Please verify the code from your confirmation email or booking screen.
              </p>
            </div>
          )}

          {lookupState === 'idle' && !user && (
            <div className="py-14 px-6 bg-[#191917] border border-[#F2EFE6]/12 text-center space-y-4">
              <Package size={34} strokeWidth={1.25} className="text-[#C85A32] mx-auto" />
              <h2 className="font-display text-2xl text-[#F2EFE6]">Enter your ART CODE to begin</h2>
              <p className="text-sm text-[#A6A39A] max-w-md mx-auto font-light">
                Public lookups show production milestones and shipping status only. Sign in to view full order details and reference images.
              </p>
              <Link
                to="/login?next=/track-order"
                className="inline-flex items-center gap-2 px-6 py-3 border border-[#F2EFE6]/12 hover:border-[#C85A32] text-[#E9E3D5] text-[11px] font-semibold uppercase tracking-[0.18em] transition-colors mt-2"
              >
                <span>Sign In to Your Account</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          )}

          {lookupState === 'found' && activeOrder && (
            <div className="bg-[#191917] border border-[#F2EFE6]/12 p-6 sm:p-10 space-y-8">
              {/* Top Meta */}
              <div className="flex flex-wrap items-start justify-between gap-6 pb-6 border-b border-[#F2EFE6]/12">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-xs font-bold text-[#E9E3D5] bg-[#111110] border border-[#F2EFE6]/12 px-3 py-1.5">
                      {activeOrder.orderId || activeOrder.id}
                    </span>
                    {activeOrder.createdAt && (
                      <span className="text-xs text-[#A6A39A] tabular-nums">
                        Placed{' '}
                        {new Date(activeOrder.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    )}
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl text-[#F2EFE6]">
                    {canViewFullDetails
                      ? activeOrder.name || 'Commission Order'
                      : `Collector: ${maskName(activeOrder.name)}`}
                  </h2>
                  {(activeOrder.medium || activeOrder.size) && (
                    <p className="text-xs uppercase tracking-[0.16em] text-[#A6A39A]">
                      {[activeOrder.medium, activeOrder.size].filter(Boolean).join(' • ')}
                    </p>
                  )}
                </div>

                <div className="flex flex-col sm:items-end gap-2">
                  <span className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-[#111110] border border-[#C85A32]/60 text-xs font-medium text-[#E9E3D5]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#C85A32]" />
                    {activeOrder.status || 'Drafting & Concept'}
                  </span>
                  <span className="text-[11px] text-[#A6A39A] flex items-center gap-1.5">
                    <ShieldCheck size={13} className="text-[#C85A32]" />
                    {activeOrder.paymentStatus || 'Booking Submitted'}
                  </span>
                </div>
              </div>

              {/* Privacy Notice for Unauthenticated Lookups */}
              {!canViewFullDetails && (
                <div className="p-4 bg-[#111110] border border-[#F2EFE6]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3 text-xs text-[#A6A39A]">
                    <Lock size={15} className="text-[#C85A32] shrink-0 mt-0.5" />
                    <span>
                      Personal details (email, phone, brief notes, and reference photo) are hidden for your privacy. Sign in with the email used on this order to view full details.
                    </span>
                  </div>
                  <Link
                    to={`/login?next=${encodeURIComponent(`/track-order?id=${activeOrder.orderId || activeOrder.id}`)}`}
                    className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C85A32] hover:underline whitespace-nowrap shrink-0"
                  >
                    Sign In
                  </Link>
                </div>
              )}

              {/* Timeline */}
              <div className="relative pt-4 pb-2">
                <div className="grid grid-cols-4 relative z-10">
                  {steps.map((step, idx) => {
                    const isCompleted = activeVisualStep > idx;
                    const isActive = activeVisualStep === idx;
                    let dotClass = 'bg-[#191917] border border-[#F2EFE6]/12';
                    let titleClass = 'text-[#A6A39A]/60';
                    let subClass = 'text-[#A6A39A]/45';

                    if (isCompleted) {
                      dotClass = 'bg-[#E9E3D5] border border-[#E9E3D5]';
                      titleClass = 'text-[#E9E3D5]';
                      subClass = 'text-[#A6A39A]';
                    } else if (isActive) {
                      dotClass = 'bg-[#C85A32] border border-[#C85A32]';
                      titleClass = 'text-[#C85A32]';
                      subClass = 'text-[#F2EFE6]';
                    }

                    return (
                      <div key={step.title} className="flex flex-col items-center text-center">
                        <div className={`w-3.5 h-3.5 rounded-full mb-3 transition-colors ${dotClass}`} />
                        <span className={`text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] ${titleClass}`}>
                          {step.title}
                        </span>
                        <span className={`text-[10px] mt-1 ${subClass}`}>{step.sub}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="absolute top-[22px] left-[12.5%] right-[12.5%] h-[1px] bg-[#F2EFE6]/12 z-0">
                  <div className={`h-full bg-[#C85A32] ${progressWidth} transition-all duration-700`} />
                </div>
              </div>

              {/* Shipment Details */}
              <div className="pt-6 border-t border-[#F2EFE6]/12 space-y-4">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E9E3D5] flex items-center gap-2">
                  <Package size={14} className="text-[#C85A32]" />
                  Shipment Details
                </h3>

                {!activeOrder.trackingId ? (
                  <div className="p-6 bg-[#111110] border border-[#F2EFE6]/12 text-center text-xs text-[#A6A39A]">
                    Your artwork has not been dispatched yet. Courier tracking details will appear here once shipped.
                  </div>
                ) : (
                  <div className="p-6 bg-[#111110] border border-[#F2EFE6]/12 space-y-5">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-5">
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.16em] text-[#A6A39A] mb-1">Courier</p>
                        <p className="text-sm text-[#F2EFE6]">{activeOrder.courierPartner || 'Partner Courier'}</p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.16em] text-[#A6A39A] mb-1">Tracking ID</p>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-mono text-[#E9E3D5]">{activeOrder.trackingId}</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(activeOrder.trackingId!)}
                            className="text-[#C85A32] hover:text-[#F2EFE6] cursor-pointer"
                            aria-label="Copy courier tracking ID"
                          >
                            {copiedId ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                          </button>
                        </div>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.16em] text-[#A6A39A] mb-1">Status</p>
                        <p className="text-sm text-[#F2EFE6]">{activeOrder.shipmentStatus || 'Dispatched'}</p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.16em] text-[#A6A39A] mb-1">Est. Delivery</p>
                        <p className="text-sm text-[#F2EFE6] tabular-nums">
                          {activeOrder.estimatedDeliveryDate
                            ? new Date(activeOrder.estimatedDeliveryDate).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })
                            : 'Pending'}
                        </p>
                      </div>
                    </div>

                    <a
                      href={`https://www.google.com/search?q=${encodeURIComponent(
                        (activeOrder.courierPartner || '') + ' tracking ' + activeOrder.trackingId
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#C85A32] hover:bg-[#b24d29] text-[#F2EFE6] text-xs font-semibold uppercase tracking-[0.16em] transition-colors"
                    >
                      <Search size={14} /> Track With Courier
                    </a>
                  </div>
                )}
              </div>

              {/* Authorized Full Order Details */}
              {canViewFullDetails && (
                <div className="pt-6 border-t border-[#F2EFE6]/12 grid grid-cols-1 md:grid-cols-12 gap-6">
                  <div className="md:col-span-8 space-y-4">
                    <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E9E3D5]">
                      Verified Order Details
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <div className="p-4 bg-[#111110] border border-[#F2EFE6]/12">
                        <p className="text-[#A6A39A] uppercase tracking-[0.14em] mb-1">Email</p>
                        <p className="text-[#F2EFE6] break-all">{activeOrder.email}</p>
                      </div>
                      {activeOrder.phone && (
                        <div className="p-4 bg-[#111110] border border-[#F2EFE6]/12">
                          <p className="text-[#A6A39A] uppercase tracking-[0.14em] mb-1">Phone</p>
                          <p className="text-[#F2EFE6] tabular-nums">{activeOrder.phone}</p>
                        </div>
                      )}
                    </div>
                    {activeOrder.message && (
                      <div className="p-4 bg-[#111110] border border-[#F2EFE6]/12 text-xs">
                        <p className="text-[#A6A39A] uppercase tracking-[0.14em] mb-1.5">Commission Brief</p>
                        <p className="text-[#F2EFE6]/90 leading-relaxed whitespace-pre-wrap">{activeOrder.message}</p>
                      </div>
                    )}
                  </div>
                  {activeOrder.referencePhotoUrl && (
                    <div className="md:col-span-4 space-y-3">
                      <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E9E3D5]">
                        Reference Photo
                      </h3>
                      <img
                        src={activeOrder.referencePhotoUrl}
                        alt="Submitted commission reference"
                        className="w-full max-h-56 object-cover border border-[#F2EFE6]/12 bg-[#111110]"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Signed-in Customer Quick Order List */}
          {user && (
            <div className="pt-4 space-y-5">
              <div className="flex items-center justify-between border-b border-[#F2EFE6]/12 pb-4">
                <h2 className="font-display text-2xl text-[#F2EFE6]">Your Recent Orders</h2>
                <Link
                  to="/account"
                  className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C85A32] hover:underline"
                >
                  Open Account
                </Link>
              </div>

              {myOrdersLoading ? (
                <p className="text-sm text-[#A6A39A]">Loading your commissions...</p>
              ) : myOrders.length === 0 ? (
                <div className="p-8 bg-[#191917] border border-[#F2EFE6]/12 text-center text-sm text-[#A6A39A]">
                  No commissions linked to <span className="text-[#E9E3D5]">{user.email}</span> yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {myOrders.map((ord) => {
                    const id = ord.orderId || ord.id;
                    return (
                      <button
                        key={ord.id}
                        type="button"
                        onClick={() => setSearchParams({ id })}
                        className="text-left p-5 bg-[#191917] border border-[#F2EFE6]/12 hover:border-[#C85A32] transition-colors flex items-center justify-between gap-4 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="font-mono text-xs text-[#E9E3D5] font-bold">{id}</p>
                          <p className="text-xs text-[#A6A39A] truncate mt-1">
                            {ord.medium || ord.message || 'Custom Artwork Commission'}
                          </p>
                        </div>
                        <span className="text-[11px] text-[#C85A32] uppercase tracking-[0.14em] font-medium shrink-0">
                          {ord.status || 'Submitted'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </SiteLayout>
  );
}
