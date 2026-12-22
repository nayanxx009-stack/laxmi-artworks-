import { Link } from "react-router-dom";
import { motion, AnimatePresence } from 'motion/react';
import { X, Clock, RefreshCw, CheckCircle2, ShieldCheck, Package, Palette, Truck, Search, QrCode, Copy } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { db } from '../lib/firebase';
import { collection, doc, query, where, onSnapshot, limit } from 'firebase/firestore';
import { useEffect, useState } from 'react';

interface InquiryStatusModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface Inquiry {
  id?: string;
  orderId?: string;
  name: string;
  email: string;
  phone?: string;
  message?: string;
  amount?: string;
  paymentStatus?: string;
  status: string;
  createdAt: number;
  trackingId?: string;
  referencePhotoUrl?: string;
}

export default function InquiryStatusModal({ isOpen, onClose }: InquiryStatusModalProps) {
  const { user } = useAuth();
    const [trackingIdInput, setTrackingIdInput] = useState("");
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(false);


  const [copiedTrackingId, setCopiedTrackingId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);

    let isActive = true;
    let unsubscribe = () => {};

    const trimmedInput = trackingIdInput.trim();
    if (trimmedInput) {
      const normalizedDocId = trimmedInput.toUpperCase();
      unsubscribe = onSnapshot(doc(db, 'orders', normalizedDocId), (docSnap) => {
        if (!isActive) return;
        if (docSnap.exists()) {
          setInquiries([{ id: docSnap.id, ...docSnap.data() } as Inquiry]);
          setLoading(false);
        } else if (trimmedInput !== normalizedDocId) {
          // Also check exact case doc ID if user entered a non-ART ID
          onSnapshot(doc(db, 'orders', trimmedInput), (exactSnap) => {
            if (!isActive) return;
            if (exactSnap.exists()) {
              setInquiries([{ id: exactSnap.id, ...exactSnap.data() } as Inquiry]);
            } else {
              setInquiries([]);
            }
            setLoading(false);
          }, () => {
            if (isActive) {
              setInquiries([]);
              setLoading(false);
            }
          });
        } else {
          setInquiries([]);
          setLoading(false);
        }
      }, (err) => {
        console.error("Failed to load live inquiry", err);
        if (isActive) {
          setInquiries([]);
          setLoading(false);
        }
      });
    } else if (user?.email) {
      const q = query(collection(db, 'orders'), where('email', '==', user.email.toLowerCase()), limit(20));
      unsubscribe = onSnapshot(q, (querySnapshot) => {
        if (!isActive) return;
        const liveList: Inquiry[] = [];
        querySnapshot.forEach((d) => {
          liveList.push({ id: d.id, ...d.data() } as Inquiry);
        });
        liveList.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setInquiries(liveList);
        setLoading(false);
      }, (err) => {
        console.error("Failed to load live inquiries", err);
        if (isActive) {
          setInquiries([]);
          setLoading(false);
        }
      });
    } else {
      setInquiries([]);
      setLoading(false);
    }

    return () => {
      isActive = false;
      unsubscribe();
    };
  }, [isOpen, trackingIdInput, user?.email]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#111110]/90 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.96, opacity: 0, y: 16 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.96, opacity: 0, y: 16 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-[#191917] border border-[#F2EFE6]/12 p-6 md:p-8 max-w-2xl w-full relative shadow-2xl flex flex-col max-h-[90vh]"
          >
            <div className="flex justify-between items-center mb-6 pb-4 border-b border-[#F2EFE6]/12">
              <div>
                <h3 className="text-xl md:text-2xl font-display font-medium text-[#F2EFE6] flex items-center gap-3">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#C85A32]" />
                  Commission Tracking
                </h3>
                <p className="text-[#A6A39A] text-xs mt-1">Real-time production pipeline for your commissioned pieces</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="text-[#A6A39A] hover:text-[#F2EFE6] p-2 transition-colors cursor-pointer"
                aria-label="Close tracking modal"
              >
                <X size={20} />
              </button>
            </div>

            <div className="mb-6 bg-[#111110] px-4 py-3 border border-[#F2EFE6]/12 focus-within:border-[#C85A32] transition-colors flex items-center gap-3">
              <Search size={17} className="text-[#C85A32] shrink-0" />
              <input
                type="text"
                placeholder="Enter Tracking ID..."
                value={trackingIdInput}
                onChange={(e) => setTrackingIdInput(e.target.value)}
                className="bg-transparent text-[#F2EFE6] placeholder:text-[#A6A39A]/50 text-sm w-full focus:outline-none"
              />
              {trackingIdInput && (
                <button
                  type="button"
                  onClick={() => setTrackingIdInput('')}
                  className="text-[11px] text-[#A6A39A] hover:text-[#F2EFE6] uppercase tracking-[0.14em] font-medium cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            {!user && !trackingIdInput && (
              <div className="text-center py-8 mb-6 border border-dashed border-[#F2EFE6]/12 bg-[#111110]">
                <p className="text-[#A6A39A] text-sm">Please log in to view your orders, or enter a Tracking ID above.</p>
                <Link
                  to="/login"
                  className="mt-4 inline-block px-7 py-2.5 bg-[#C85A32] hover:bg-[#b24d29] text-[#F2EFE6] text-xs font-semibold uppercase tracking-[0.16em] transition-colors"
                >
                  Sign In
                </Link>
              </div>
            )}

            <div className="space-y-6 overflow-y-auto pr-2 flex-grow">
              {loading ? (
                <div className="text-center py-12 text-[#A6A39A]">
                  <RefreshCw className="animate-spin mx-auto mb-3 text-[#C85A32]" size={26} />
                  <p className="text-sm font-light text-[#F2EFE6]">Synchronizing live status...</p>
                </div>
              ) : inquiries.length === 0 ? (
                <div className="text-center py-12 border border-dashed border-[#F2EFE6]/12 bg-[#111110] px-4">
                  <Package size={36} strokeWidth={1.3} className="mx-auto mb-3 text-[#A6A39A]/60" />
                  <p className="text-[#F2EFE6] text-sm font-medium">No live commission orders found for this email.</p>
                  <p className="text-[#A6A39A] text-xs mt-1">Submit a new inquiry from the Hire Me section to begin.</p>
                </div>
              ) : (
                inquiries.map((inq, idx) => {
                  const displayOrderId = inq.orderId || `ORD-${Math.floor(100000 + (inq.createdAt % 900000))}`;

                  return (
                    <div key={inq.id || idx} className="border border-[#F2EFE6]/12 p-6 bg-[#111110] relative overflow-hidden">
                      <div className="flex flex-wrap justify-between items-start gap-4 mb-6 pb-4 border-b border-[#F2EFE6]/12">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-mono text-xs font-bold text-[#E9E3D5] bg-[#191917] px-2.5 py-1 border border-[#F2EFE6]/12">
                              {displayOrderId}
                            </span>
                            <span className="text-xs text-[#A6A39A] font-mono">
                              {new Date(inq.createdAt || Date.now()).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                            </span>
                          </div>
                          <h4 className="text-[#F2EFE6] font-display text-lg mt-1.5">{inq.name}</h4>
                          <p className="text-[#A6A39A] text-xs line-clamp-1 mt-0.5">{inq.message || 'Custom Artwork Commission'}</p>
                          {inq.referencePhotoUrl && (
                            <div className="mt-2.5 flex items-center gap-2">
                              <img
                                src={inq.referencePhotoUrl}
                                alt="Reference Artwork"
                                className="w-8 h-8 object-cover border border-[#F2EFE6]/12"
                              />
                              <span className="text-[11px] text-[#E9E3D5] font-medium">Reference Attached</span>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-col items-end gap-1.5">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-[#191917] text-[#E9E3D5] border border-[#C85A32]/50">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#C85A32]" />
                            {inq.status || 'Drafting & Concept'}
                          </span>
                          <span className="text-[11px] text-[#A6A39A] font-medium flex items-center gap-1">
                            <ShieldCheck size={13} className="text-[#C85A32]" />
                            {inq.paymentStatus || 'Token Verified (FamApp UPI)'}
                          </span>
                        </div>
                      </div>

                      {/* Minimalist Editorial Timeline */}
                      <div className="relative pt-6 pb-2">
                        <div className="flex justify-between relative z-10">
                          {(() => {
                            const s = inq.status || '';
                            let currentStep = 1;
                            if (s === 'Pending Payment' || s === 'Payment Submitted') currentStep = 0;
                            else if (s === 'Drafting & Concept' || s.includes('Live')) currentStep = 1;
                            else if (s === 'Sketching Phase' || s === 'Painting & Shading' || s === 'Client Review' || s.includes('Sketching') || s.includes('Painting')) currentStep = 2;
                            else if (s === 'Framing & Packaging' || s === 'Ready for Dispatch') currentStep = 3;
                            else if (s === 'Shipped / In Transit' || s === 'Delivered' || s.includes('Ready') || s.includes('Completed')) currentStep = 4;

                            const steps = [
                              { title: 'Payment', sub: 'Verified', icon: CheckCircle2, stepIdx: 0 },
                              { title: 'Drafting', sub: 'Concept', icon: QrCode, stepIdx: 1 },
                              { title: 'Studio Work', sub: 'In Progress', icon: Palette, stepIdx: 2 },
                              { title: 'Dispatch', sub: 'Shipped', icon: Truck, stepIdx: 4 },
                            ];

                            let activeVisualStep = 0;
                            if (currentStep >= 1) activeVisualStep = 1;
                            if (currentStep >= 2) activeVisualStep = 2;
                            if (currentStep >= 4) activeVisualStep = 3;

                            return steps.map((step, stepIndex) => {
                              const isCompleted = activeVisualStep > stepIndex;
                              const isActive = activeVisualStep === stepIndex;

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
                                <div key={stepIndex} className="flex flex-col items-center text-center w-1/4">
                                  <div className={`w-3 h-3 rounded-full mb-3 z-10 transition-colors duration-300 ${dotClass}`} />
                                  <span className={`text-[10px] font-semibold uppercase tracking-[0.14em] ${titleClass}`}>{step.title}</span>
                                  <span className={`text-[9px] mt-1 ${subClass}`}>{step.sub}</span>
                                </div>
                              );
                            });
                          })()}
                        </div>

                        <div className="absolute top-[29px] left-[12.5%] right-[12.5%] h-[1px] bg-[#F2EFE6]/12 -z-0">
                          {(() => {
                            const s = inq.status || '';
                            let currentStep = 1;
                            if (s === 'Pending Payment' || s === 'Payment Submitted') currentStep = 0;
                            else if (s === 'Drafting & Concept' || s.includes('Live')) currentStep = 1;
                            else if (s === 'Sketching Phase' || s === 'Painting & Shading' || s === 'Client Review' || s.includes('Sketching') || s.includes('Painting')) currentStep = 2;
                            else if (s === 'Framing & Packaging' || s === 'Ready for Dispatch') currentStep = 3;
                            else if (s === 'Shipped / In Transit' || s === 'Delivered' || s.includes('Ready') || s.includes('Completed')) currentStep = 4;

                            let width = 'w-0';
                            if (currentStep === 1) width = 'w-[33%]';
                            else if (currentStep === 2) width = 'w-[66%]';
                            else if (currentStep === 3) width = 'w-[85%]';
                            else if (currentStep >= 4) width = 'w-full';

                            return <div className={`h-full bg-[#C85A32] ${width} transition-all duration-700`} />;
                          })()}
                        </div>
                      </div>

                      <div className="mt-6 border-t border-[#F2EFE6]/12 pt-4">
                        <div className="flex items-center gap-2 mb-3">
                          <Package size={14} className="text-[#C85A32]" />
                          <h5 className="text-[11px] font-semibold text-[#E9E3D5] uppercase tracking-[0.18em]">Shipment Details</h5>
                        </div>

                        {!inq.trackingId ? (
                          <div className="bg-[#191917] border border-[#F2EFE6]/12 p-4 text-center">
                            <span className="text-xs text-[#A6A39A] font-medium">Shipment Not Dispatched Yet</span>
                          </div>
                        ) : (
                          <div className="bg-[#191917] border border-[#F2EFE6]/12 p-4 flex flex-col gap-4">
                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <span className="block text-[10px] text-[#A6A39A] uppercase tracking-[0.14em] mb-1">Courier Partner</span>
                                <span className="text-xs text-[#F2EFE6] font-medium">{(inq as any).courierPartner || 'Unknown'}</span>
                              </div>
                              <div>
                                <span className="block text-[10px] text-[#A6A39A] uppercase tracking-[0.14em] mb-1">Tracking ID</span>
                                <div className="flex items-center gap-2">
                                  <span className="text-xs text-[#E9E3D5] font-mono font-bold">{inq.trackingId}</span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard.writeText(inq.trackingId!);
                                      setCopiedTrackingId(inq.trackingId!);
                                      setTimeout(() => setCopiedTrackingId(null), 2000);
                                    }}
                                    className="text-[#C85A32] hover:text-[#F2EFE6] text-[10px] flex items-center gap-1 cursor-pointer"
                                    title="Copy Tracking ID"
                                  >
                                    <Copy size={12} />
                                    {copiedTrackingId === inq.trackingId && <span className="text-emerald-400 font-semibold">Copied</span>}
                                  </button>
                                </div>
                              </div>
                              <div>
                                <span className="block text-[10px] text-[#A6A39A] uppercase tracking-[0.14em] mb-1">Shipment Status</span>
                                <span className="text-xs text-[#F2EFE6] font-medium">{(inq as any).shipmentStatus || 'Dispatched'}</span>
                              </div>
                              <div>
                                <span className="block text-[10px] text-[#A6A39A] uppercase tracking-[0.14em] mb-1">Est. Delivery</span>
                                <span className="text-xs text-[#F2EFE6] font-medium">
                                  {(inq as any).estimatedDeliveryDate
                                    ? new Date((inq as any).estimatedDeliveryDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
                                    : 'Pending'}
                                </span>
                              </div>
                            </div>

                            <a
                              href={`https://www.google.com/search?q=${encodeURIComponent(((inq as any).courierPartner || '') + ' tracking ' + inq.trackingId)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="w-full py-2.5 bg-[#C85A32] hover:bg-[#b24d29] text-[#F2EFE6] text-xs font-semibold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors"
                            >
                              <Search size={14} /> Track Shipment
                            </a>
                          </div>
                        )}
                      </div>

                      <div className="mt-4 pt-4 border-t border-[#F2EFE6]/12 flex justify-between items-center text-xs text-[#A6A39A]">
                        <span>Reference: <span className="text-[#F2EFE6] font-mono ml-1">{inq.email}</span></span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-[#F2EFE6]/12 flex flex-wrap justify-between items-center gap-2 text-xs text-[#A6A39A] font-light">
              <span>For inquiries or assistance with your commission</span>
              <a href="tel:7086358990" className="text-[#C85A32] font-medium hover:underline tabular-nums">
                Call +91 7086358990
              </a>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
