import { motion, AnimatePresence } from 'motion/react';
import { 
  MapPin, 
  Phone, 
  Mail, 
  ArrowRight, 
  CheckCircle2, 
  X, 
  Copy, 
  QrCode, 
  ShieldCheck, 
  Smartphone, 
  ChevronDown, 
  ChevronUp, 
  RefreshCw, 
  Check, 
  AlertCircle, 
  Zap, 
  Lock,
  ExternalLink,
  Upload,
  Image as ImageIcon
} from 'lucide-react';
import { FormEvent, useState, useEffect, useRef, ChangeEvent } from "react";
import { createPortal } from "react-dom";
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { db } from '../lib/firebase';
import { collection, doc, getDoc, updateDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { uploadToCloudinary } from '../lib/cloudinary';
import OrderSuccessCelebration from './OrderSuccessCelebration';

function isConfirmedPaymentStatus(rawStatus: unknown): boolean {
  const normalized = String(rawStatus || '').trim().toUpperCase();
  return (
    normalized === 'PAID' ||
    normalized === 'VERIFIED' ||
    normalized === 'PAYMENT_VERIFIED' ||
    normalized === 'PAYMENT VERIFIED' ||
    normalized === 'ORDER_ACCEPTED' ||
    normalized === 'ORDER ACCEPTED' ||
    normalized === 'ORDER_CONFIRMED' ||
    normalized === 'ORDER CONFIRMED' ||
    normalized === 'CONFIRMED'
  );
}

function isFailedPaymentStatus(rawStatus: unknown): boolean {
  const normalized = String(rawStatus || '').trim().toUpperCase();
  return normalized === 'FAILED' || normalized === 'PAYMENT_FAILED' || normalized === 'PAYMENT FAILED';
}

const UPI_ID = '7086358990@fam';
const PAYEE_NAME = 'Laxmi Artworks';
const SESSION_STORAGE_KEY = 'laxmi_art_payment_session';

const ARTWORK_CATEGORIES = [
  'Pencil Sketch',
  'Portrait Art',
  'Anime Art',
  'Digital Illustration',
  'Custom Artwork',
  'Aesthetic Painting',
];

const CANVAS_SIZES = [
  'A4 (8 × 12 in)',
  'A3 (12 × 16 in)',
  'A2 (16 × 24 in)',
  '16 × 20 in Canvas',
  '18 × 24 in Canvas',
  'Custom Size',
];

export default function Contact() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const prefilledCategory = searchParams.get('category') || '';
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    category: ARTWORK_CATEGORIES.includes(prefilledCategory) ? prefilledCategory : 'Portrait Art',
    size: 'A3 (12 × 16 in)',
    subject: '',
    message: ''
  });

  useEffect(() => {
    if (prefilledCategory && ARTWORK_CATEGORIES.includes(prefilledCategory)) {
      setFormData((prev) => ({ ...prev, category: prefilledCategory }));
    }
  }, [prefilledCategory]);

  // Reference Photo State
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const [referencePreview, setReferencePreview] = useState<string | null>(null);
  const [referenceUploadStatus, setReferenceUploadStatus] = useState<string>('');
  const [referenceError, setReferenceError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleReferenceFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setReferenceError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    // Validation: Exactly 1 file, JPG, JPEG, PNG, WEBP
    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    const validExtensions = ['.jpg', '.jpeg', '.png', '.webp'];
    const lowerName = file.name.toLowerCase();
    const hasValidExt = validExtensions.some(ext => lowerName.endsWith(ext));
    const hasValidMime = validTypes.includes(file.type);

    if (!hasValidExt && !hasValidMime) {
      setReferenceError('Please select a JPG, PNG, or WEBP image.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    // Reasonable max file size: 10MB
    const MAX_SIZE_MB = 10;
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      setReferenceError('Please choose a smaller image.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setReferenceFile(file);
    const objectUrl = URL.createObjectURL(file);
    setReferencePreview(objectUrl);
  };

  const handleRemoveReferenceFile = () => {
    if (referencePreview) {
      URL.revokeObjectURL(referencePreview);
    }
    setReferenceFile(null);
    setReferencePreview(null);
    setReferenceError(null);
    setReferenceUploadStatus('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  useEffect(() => {
    return () => {
      if (referencePreview) {
        URL.revokeObjectURL(referencePreview);
      }
    };
  }, [referencePreview]);

  // Payment State Management
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showSuccessPopup, setShowSuccessPopup] = useState(false);
  const [generatedOrderId, setGeneratedOrderId] = useState("");
  const [generatedArtCode, setGeneratedArtCode] = useState("");
  const [paymentAmount, setPaymentAmount] = useState(1);
  const [paymentDocId, setPaymentDocId] = useState<string | null>(null);

  useEffect(() => {
    if (!showPaymentModal && !showSuccessPopup) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [showPaymentModal, showSuccessPopup]);
  
  // Real-time verification status: 'PAYMENT_PENDING' | 'Verifying' | 'Paid' | 'Order Confirmed' | 'Failed'
  const [paymentState, setPaymentState] = useState<'idle' | 'PAYMENT_PENDING' | 'Verifying' | 'Paid' | 'Order Confirmed' | 'Failed'>('idle');
  const [statusNote, setStatusNote] = useState<string>('');
  
  // UI toggles
  const [showUtrSection, setShowUtrSection] = useState(false);
  const [manualUTR, setManualUTR] = useState("");
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [copiedArtCode, setCopiedArtCode] = useState(false);
  const [copiedOrderId, setCopiedOrderId] = useState(false);
  const [utrSubmitting, setUtrSubmitting] = useState(false);
  const [confirmedOrderId, setConfirmedOrderId] = useState<string>('');
  const [confirmedAmount, setConfirmedAmount] = useState<number>(1);
  const confirmedOrderRef = useRef<string | null>(null);
  const latestOrderIdRef = useRef<string>('');
  const latestAmountRef = useRef<number>(1);

  useEffect(() => {
    latestOrderIdRef.current = generatedArtCode || generatedOrderId;
  }, [generatedArtCode, generatedOrderId]);

  useEffect(() => {
    latestAmountRef.current = paymentAmount;
  }, [paymentAmount]);

  // Helper to generate unique 6-char alphanumeric ART CODE (e.g. ART-8F4K2M)
  const generateArtCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return `ART-${code}`;
  };

  // Helper to build standardized dynamic UPI URL
  const getUpiUrl = (artCode: string, orderId: string, amount: number = 1) => {
    const pa = UPI_ID;
    const pn = encodeURIComponent(PAYEE_NAME);
    const tn = encodeURIComponent(`LAXMI ARTWORKS | ${artCode}`);
    const tr = encodeURIComponent(orderId);
    return `upi://pay?pa=${pa}&pn=${pn}&am=${amount}&cu=INR&tn=${tn}&tr=${tr}`;
  };

  // STEP 4: Restore payment session on mount if returning
  useEffect(() => {
    try {
      const savedSession = localStorage.getItem(SESSION_STORAGE_KEY);
      if (savedSession) {
        const session = JSON.parse(savedSession);
        // Valid for 2 hours
        if (session.paymentStartedAt && Date.now() - session.paymentStartedAt < 2 * 60 * 60 * 1000) {
          setPaymentDocId(session.docId);
          setGeneratedOrderId(session.orderId);
          setGeneratedArtCode(session.artCode || session.orderId);
          setPaymentAmount(session.amount || 1);
          setPaymentState('PAYMENT_PENDING');
          setShowPaymentModal(true);
        } else {
          localStorage.removeItem(SESSION_STORAGE_KEY);
        }
      }
    } catch (e) {
      console.error("Could not restore payment session:", e);
    }
  }, []);

  // Idempotent transition to full-screen confirmation once payment is genuinely verified & recorded
  const confirmOrderOnce = (confirmedId: string, verifiedAmount?: number) => {
    const finalId = String(confirmedId || latestOrderIdRef.current || '').trim();
    if (!finalId || confirmedOrderRef.current === finalId) return;
    confirmedOrderRef.current = finalId;

    setConfirmedOrderId(finalId);
    setConfirmedAmount(
      typeof verifiedAmount === 'number' && !Number.isNaN(verifiedAmount)
        ? verifiedAmount
        : latestAmountRef.current
    );
    setPaymentState('Order Confirmed');
    setStatus('success');
    setShowPaymentModal(false);
    setShowSuccessPopup(true);
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignore storage access errors
    }
    setFormData({
      name: '',
      phone: '',
      email: '',
      category: 'Portrait Art',
      size: 'A3 (12 × 16 in)',
      subject: '',
      message: ''
    });
    handleRemoveReferenceFile();
  };

  // STEP 5: Stable real-time Firestore listener for payment document
  useEffect(() => {
    if (!paymentDocId) return;

    const unsub = onSnapshot(
      doc(db, 'payments', paymentDocId),
      (docSnap) => {
        if (!docSnap.exists()) return;
        const data = docSnap.data();
        const vStatus = data.verificationStatus;
        const pStatus = data.paymentStatus;
        const docOrderId = data.artCode || data.orderId || latestOrderIdRef.current;
        const docAmount = typeof data.amount === 'number' ? data.amount : undefined;
        setStatusNote(data.verificationNote || '');

        if (isConfirmedPaymentStatus(vStatus) || isConfirmedPaymentStatus(pStatus)) {
          // Immediately transition once payment is genuinely verified/accepted (never stay stuck on QR modal)
          confirmOrderOnce(docOrderId, docAmount);
        } else if (isFailedPaymentStatus(vStatus) || isFailedPaymentStatus(pStatus)) {
          setPaymentState('Failed');
        } else if (String(vStatus || '').trim().toUpperCase() === 'VERIFYING') {
          setPaymentState('Verifying');
        } else if (
          String(vStatus || '').trim().toUpperCase() === 'WAITING FOR PAYMENT' ||
          String(pStatus || '').trim().toUpperCase() === 'PAYMENT_PENDING' ||
          String(vStatus || '').trim().toUpperCase() === 'PENDING'
        ) {
          setPaymentState('PAYMENT_PENDING');
        }
      },
      (err) => {
        console.error('Payment status listener error:', err);
        setStatusNote('Connection interrupted while checking payment status. Retrying...');
      }
    );

    return () => unsub();
  }, [paymentDocId]);

  // STEP 5b: Stable real-time Firestore listener for order document
  // Primitive deps avoid unsubscribe/resubscribe gaps during paymentState changes
  useEffect(() => {
    if (!generatedOrderId || !showPaymentModal) return;

    const unsub = onSnapshot(
      doc(db, 'orders', generatedOrderId),
      (docSnap) => {
        if (!docSnap.exists()) return;
        const data = docSnap.data();
        const orderPaymentStatus = data.paymentStatus;
        const orderAmount = typeof data.amount === 'number' ? data.amount : undefined;

        if (isConfirmedPaymentStatus(orderPaymentStatus)) {
          confirmOrderOnce(data.artCode || data.orderId || generatedOrderId, orderAmount);
        } else if (isFailedPaymentStatus(orderPaymentStatus)) {
          setPaymentState('Failed');
          setStatusNote((prev) => prev || 'Payment verification failed. Please check your UTR or retry.');
        }
      },
      (err) => {
        console.error('Order confirmation listener error:', err);
      }
    );

    return () => unsub();
  }, [generatedOrderId, showPaymentModal]);

  // STEP 5: Visibility change handler when user returns from UPI app
  useEffect(() => {
    const handleVisibilityChange = async () => {
      if (
        document.visibilityState !== 'visible' ||
        !paymentDocId ||
        (paymentState !== 'PAYMENT_PENDING' && paymentState !== 'idle')
      ) {
        return;
      }

      try {
        // Read latest status first so we NEVER overwrite an already-confirmed payment back to 'Verifying'
        const snap = await getDoc(doc(db, 'payments', paymentDocId));
        if (snap.exists()) {
          const data = snap.data();
          const vStatus = data.verificationStatus;
          const pStatus = data.paymentStatus;
          const docOrderId = data.artCode || data.orderId || latestOrderIdRef.current;
          const docAmount = typeof data.amount === 'number' ? data.amount : undefined;

          if (isConfirmedPaymentStatus(vStatus) || isConfirmedPaymentStatus(pStatus)) {
            confirmOrderOnce(docOrderId, docAmount);
            return;
          }
          if (isFailedPaymentStatus(vStatus) || isFailedPaymentStatus(pStatus)) {
            setPaymentState('Failed');
            return;
          }
        }

        // Also check the order document directly before setting Verifying
        if (latestOrderIdRef.current) {
          const orderSnap = await getDoc(doc(db, 'orders', latestOrderIdRef.current));
          if (orderSnap.exists()) {
            const orderData = orderSnap.data();
            if (isConfirmedPaymentStatus(orderData.paymentStatus)) {
              confirmOrderOnce(
                orderData.artCode || orderData.orderId || latestOrderIdRef.current,
                typeof orderData.amount === 'number' ? orderData.amount : undefined
              );
              return;
            }
          }
        }

        setPaymentState('Verifying');
        await updateDoc(doc(db, 'payments', paymentDocId), {
          verificationStatus: 'Verifying',
          paymentStatus: 'PAYMENT_PENDING'
        });

        // Trigger on-demand backend verification check
        fetch('/api/verify-payment-now', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ paymentDocId, orderId: generatedOrderId })
        }).catch(() => {});
      } catch (err) {
        console.error('Visibility payment check failed:', err);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [paymentState, paymentDocId, generatedArtCode, generatedOrderId]);

  // STEP 1 & 3: Create Payment Session & Launch UPI
  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (status === 'sending' || showPaymentModal) return;
    confirmedOrderRef.current = null;
    
    const form = e.currentTarget;
    const formDataObj = new FormData(form);
    const object = Object.fromEntries(formDataObj) as Record<string, string>;
    const errors: Record<string, string> = {};
    
    if (!object.name?.trim()) errors.name = "Please provide your name";
    if (!object.phone?.trim()) errors.phone = "Please provide your contact number";
    if (!object.email?.trim() || !/^\S+@\S+\.\S+$/.test(object.email)) errors.email = "Please provide a valid email address";
    if (!object.message?.trim()) errors.message = "Please describe the project details";

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    setFormError(null);
    setStatus('sending');
    setReferenceError(null);

    let referencePhotoUrl: string | undefined = undefined;

    // STEP 0: Optional Reference Photo Upload to Cloudinary
    if (referenceFile) {
      try {
        setReferenceUploadStatus('Uploading reference...');
        const uploadResult = await uploadToCloudinary(referenceFile, { folder: 'references' });
        if (!uploadResult?.secure_url) {
          throw new Error('No secure URL returned from Cloudinary');
        }
        referencePhotoUrl = uploadResult.secure_url;
        setReferenceUploadStatus('Reference uploaded');
      } catch (uploadErr: any) {
        console.error('Failed to upload reference photo:', uploadErr);
        setStatus('idle');
        setReferenceUploadStatus('');
        setReferenceError(uploadErr?.message || 'Reference photo upload failed. Please try again.');
        return;
      }
    }

    // STEP 1: Generate unique order ID, payment ID, and unique ART CODE
    const artCode = generateArtCode();
    const orderId = artCode;
    const paymentId = `PAY-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    const amount = 1;

    setGeneratedOrderId(orderId);
    setGeneratedArtCode(artCode);
    setPaymentAmount(amount);

    const paymentData = {
      orderId,
      paymentId,
      artCode,
      upiId: UPI_ID,
      amount,
      currency: 'INR',
      paymentApp: 'Universal UPI',
      timestamp: Date.now(),
      paymentStartedAt: Date.now(),
      paymentStatus: 'PAYMENT_PENDING',
      verificationStatus: 'Waiting For Payment',
      formData: {
        name: object.name,
        email: object.email.toLowerCase(),
        phone: object.phone,
        category: object.category || formData.category,
        size: object.size || formData.size,
        message: object.message,
        userId: user ? user.uid : "guest_" + Date.now(),
        ...(referencePhotoUrl ? { referencePhotoUrl } : {})
      },
      ...(referencePhotoUrl ? { referencePhotoUrl } : {})
    };

    try {
      // Save payment session to Firestore BEFORE opening any external app.
      // Do NOT create an orders/{orderId} document yet — wait until payment is
      // verified (backend IMAP verifier) or the customer submits a valid UTR,
      // so abandoned/cancelled QR opens never create dummy unpaid orders.
      const docRef = doc(collection(db, 'payments'));
      await setDoc(docRef, paymentData);
      setPaymentDocId(docRef.id);

      setPaymentState('PAYMENT_PENDING');
      setShowPaymentModal(true);
      setShowUtrSection(false);
      setManualUTR("");

      // STEP 4: Persist session to localStorage before launching app
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({
        docId: docRef.id,
        orderId,
        paymentId,
        artCode,
        amount,
        upiId: UPI_ID,
        paymentStatus: 'PAYMENT_PENDING',
        paymentStartedAt: Date.now(),
        formData: paymentData.formData,
        ...(referencePhotoUrl ? { referencePhotoUrl } : {})
      }));

      // Optional inquiry webhook for customer support record
      fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify({
          ...object,
          subject: `New Commission Inquiry (${artCode}) initiated (Payment Pending)`,
          botcheck: false,
          access_key: "433c1e76-ac58-4323-a938-e897348ff6c5"
        })
      }).catch(console.error);

      // STEP 3: Standard UPI Intent deep-link launch (auto-launch safely on mobile devices; desktop uses QR in modal)
      const upiUrl = getUpiUrl(artCode, orderId, amount);
      const isMobileDevice = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
      if (isMobileDevice) {
        try {
          const link = document.createElement('a');
          link.href = upiUrl;
          link.style.display = 'none';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        } catch (_) {}
      }

    } catch (err) {
      console.error("Failed to initiate payment:", err);
      setStatus('idle');
      setFormError("Something went wrong initializing your commission booking. Please try again.");
    }
  };

  // Explicit UPI CTA button click handler
  const handleLaunchUpi = () => {
    if (!generatedArtCode || !generatedOrderId) return;
    const upiUrl = getUpiUrl(generatedArtCode, generatedOrderId, paymentAmount);
    setPaymentState('PAYMENT_PENDING');
    try {
      const link = document.createElement('a');
      link.href = upiUrl;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (_) {}
  };

  // STEP 5: Manual UTR Verification
  const handleManualSubmit = async () => {
    const cleanUtr = manualUTR.replace(/\D/g, '').trim();
    if (cleanUtr.length < 6 || !paymentDocId || utrSubmitting) return;
    setUtrSubmitting(true);
    setStatusNote('');

    try {
      // Check current status first so we never downgrade an already-confirmed payment
      const snap = await getDoc(doc(db, 'payments', paymentDocId));
      if (snap.exists()) {
        const current = snap.data();
        if (isConfirmedPaymentStatus(current.verificationStatus) || isConfirmedPaymentStatus(current.paymentStatus)) {
          confirmOrderOnce(
            current.artCode || current.orderId || latestOrderIdRef.current,
            typeof current.amount === 'number' ? current.amount : undefined
          );
          return;
        }
      }

      const currentPay = snap.exists() ? snap.data() : null;
      await updateDoc(doc(db, 'payments', paymentDocId), {
        verificationStatus: 'Verifying',
        paymentStatus: 'PAYMENT_PENDING',
        manualUTR: cleanUtr
      });

      // Record order for manual admin verification ONLY once a valid UTR is submitted,
      // and never downgrade an order already marked Paid/Verified by the backend.
      const targetOrderId = String(currentPay?.orderId || generatedOrderId || '').trim();
      if (targetOrderId) {
        const existingOrderSnap = await getDoc(doc(db, 'orders', targetOrderId));
        const existingOrderStatus = existingOrderSnap.exists()
          ? existingOrderSnap.data()?.paymentStatus
          : null;
        if (isConfirmedPaymentStatus(existingOrderStatus)) {
          confirmOrderOnce(
            existingOrderSnap.data()?.artCode || existingOrderSnap.data()?.orderId || targetOrderId,
            typeof existingOrderSnap.data()?.amount === 'number' ? existingOrderSnap.data().amount : undefined
          );
          return;
        }
        const payForm = currentPay?.formData || {};
        const refUrl = currentPay?.referencePhotoUrl || payForm.referencePhotoUrl;
        await setDoc(
          doc(db, 'orders', targetOrderId),
          {
            orderId: targetOrderId,
            artCode: currentPay?.artCode || generatedArtCode || targetOrderId,
            paymentId: currentPay?.paymentId || paymentDocId,
            userId: payForm.userId || (user ? user.uid : 'guest'),
            name: payForm.name || formData.name || 'Customer',
            email: String(payForm.email || formData.email || '').toLowerCase(),
            phone: payForm.phone || formData.phone || '',
            medium: payForm.category || formData.category || 'Custom Artwork',
            subject: payForm.category || formData.category || 'Custom Artwork',
            size: payForm.size || formData.size || '',
            message: payForm.message || formData.message || '',
            amount: typeof currentPay?.amount === 'number' ? currentPay.amount : paymentAmount,
            manualUTR: cleanUtr,
            paymentStatus: 'Pending Verification',
            status: 'Pending Verification',
            createdAt: currentPay?.timestamp || Date.now(),
            ...(refUrl ? { referencePhotoUrl: refUrl } : {})
          },
          { merge: true }
        );
      }

      setPaymentState('Verifying');

      // Trigger immediate verification check on backend (do NOT assume success before backend confirms)
      const res = await fetch('/api/verify-payment-now', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentDocId, orderId: generatedOrderId })
      });
      if (!res.ok) {
        setStatusNote('Verification scan could not be started right now. Please wait a moment and try again.');
      }
    } catch (e) {
      console.error(e);
      setStatusNote("Could not submit UTR. Please check your connection and try again.");
      setPaymentState('Failed');
    } finally {
      setUtrSubmitting(false);
    }
  };

  const handleCopyUpi = () => {
    navigator.clipboard.writeText(UPI_ID);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2500);
  };

  const handleCopyArtCode = () => {
    if (!generatedArtCode) return;
    navigator.clipboard.writeText(generatedArtCode);
    setCopiedArtCode(true);
    setTimeout(() => setCopiedArtCode(false), 2500);
  };

  const handleCancelPayment = () => {
    if (paymentState !== 'Verifying' && paymentState !== 'Paid' && paymentState !== 'Order Confirmed') {
      const cancellingPayId = paymentDocId;
      localStorage.removeItem(SESSION_STORAGE_KEY);
      setShowPaymentModal(false);
      setStatus('idle');
      setPaymentDocId(null);
      setPaymentState('PAYMENT_PENDING');
      if (cancellingPayId) {
        updateDoc(doc(db, 'payments', cancellingPayId), {
          verificationStatus: 'Cancelled',
          paymentStatus: 'PAYMENT_CANCELLED',
          verificationNote: 'Cancelled by customer before payment'
        }).catch(() => {});
      }
    }
  };

  const currentUpiUrl = getUpiUrl(generatedArtCode || generatedOrderId || 'ART-ORDER', generatedOrderId || 'ORDER', paymentAmount);

  return (
    <section id="contact" className="py-24 sm:py-32 relative z-10 w-full bg-[#111110]">
      {/* STEP 8: Editorial QR + Intent Payment Modal (portaled above Navbar/Footer stacking contexts) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {showPaymentModal && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[9990] flex items-center justify-center p-4 bg-[#111110]/92 backdrop-blur-md overflow-y-auto"
              >
                <motion.div
                  initial={{ scale: 0.96, opacity: 0, y: 16 }}
                  animate={{ scale: 1, opacity: 1, y: 0 }}
                  exit={{ scale: 0.96, opacity: 0, y: 16 }}
                  onClick={(e) => e.stopPropagation()}
                  className="bg-[#191917] border border-[#F2EFE6]/12 p-6 sm:p-8 max-w-md w-full relative shadow-2xl my-8 text-[#F2EFE6]"
                >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-[#F2EFE6]/12 pb-4 mb-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[#111110] border border-[#F2EFE6]/12 flex items-center justify-center text-[#C85A32]">
                    <ShieldCheck size={20} strokeWidth={1.6} />
                  </div>
                  <div>
                    <h3 className="text-base font-display font-medium text-[#F2EFE6] leading-tight">Booking Advance</h3>
                    <p className="text-[11px] text-[#A6A39A]">Commission Priority Slot</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 bg-[#111110] border border-[#F2EFE6]/12 px-2.5 py-1.5">
                  <span className="font-mono text-xs font-bold text-[#E9E3D5]">{generatedArtCode || generatedOrderId}</span>
                  <button
                    type="button"
                    onClick={handleCopyArtCode}
                    className="text-[#A6A39A] hover:text-[#C85A32] transition-colors p-0.5 cursor-pointer"
                    title="Copy ART CODE"
                  >
                    {copiedArtCode ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                  </button>
                </div>
              </div>

              {/* 1. PAYMENT AMOUNT & ART CODE DISPLAY */}
              <div className="bg-[#111110] border border-[#F2EFE6]/12 p-4 text-center mb-5">
                <span className="text-[10px] uppercase tracking-[0.2em] text-[#A6A39A] font-medium block mb-1">
                  Amount Payable Now
                </span>
                <div className="text-4xl font-display font-medium text-[#F2EFE6] tracking-tight flex items-center justify-center gap-1 tabular-nums">
                  <span className="text-[#C85A32]">₹</span>{paymentAmount}
                </div>
                <div className="flex items-center justify-center gap-2 mt-2">
                  <span className="text-[11px] text-[#A6A39A] font-light">ART CODE:</span>
                  <span className="text-xs font-mono font-bold text-[#E9E3D5] bg-[#191917] border border-[#F2EFE6]/12 px-2 py-0.5">
                    {generatedArtCode || generatedOrderId}
                  </span>
                </div>
              </div>

              {/* 2. DYNAMIC QR ("Scan & Pay") */}
              <div className="bg-[#111110] border border-[#F2EFE6]/12 p-4 text-center mb-4">
                <div className="flex items-center justify-between mb-3 px-1">
                  <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.14em] text-[#F2EFE6]">
                    <QrCode size={15} className="text-[#C85A32]" />
                    <span>Scan &amp; Pay</span>
                  </div>
                  <div className="text-[11px] font-mono text-[#E9E3D5] font-bold tabular-nums">
                    ₹{paymentAmount} • {generatedArtCode || generatedOrderId}
                  </div>
                </div>

                <div className="bg-white p-3 inline-block shadow-lg mb-2">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(currentUpiUrl)}`}
                    alt="Dynamic Order UPI QR"
                    className="w-44 h-44 block mx-auto"
                  />
                </div>

                <div className="text-[10px] text-[#A6A39A] flex items-center justify-center gap-1 font-light">
                  <Lock size={11} className="text-[#C85A32]" /> Dynamic UPI QR linked to {generatedArtCode || generatedOrderId}
                </div>
              </div>

              {/* 3. ONE MAIN BUTTON: "Pay ₹XXX with UPI" */}
              {paymentState !== 'Paid' && (
                <div className="mb-4 space-y-2">
                  <button
                    id="btn-pay-with-upi"
                    type="button"
                    onClick={handleLaunchUpi}
                    className="w-full py-4 px-6 bg-[#C85A32] hover:bg-[#b24d29] text-[#F2EFE6] font-semibold uppercase tracking-[0.16em] text-xs transition-colors flex items-center justify-center gap-2.5 cursor-pointer group"
                  >
                    <Smartphone size={16} />
                    <span>Pay ₹{paymentAmount} with UPI</span>
                    <ArrowRight size={15} className="group-hover:translate-x-1 transition-transform" />
                  </button>
                  <p className="text-[11px] text-[#A6A39A] text-center">
                    Launches installed UPI app (Google Pay, PhonePe, Paytm, etc.)
                  </p>
                </div>
              )}

              {/* 4. UPI ID + COPY */}
              <div className="flex items-center justify-between bg-[#111110] border border-[#F2EFE6]/12 px-4 py-3 mb-4">
                <div>
                  <span className="text-[9px] uppercase tracking-[0.2em] text-[#A6A39A] font-medium block mb-0.5">
                    UPI ID
                  </span>
                  <span className="text-xs font-mono text-[#F2EFE6] font-semibold">{UPI_ID}</span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyUpi}
                  className="px-3 py-1.5 bg-[#191917] hover:border-[#C85A32] text-[#E9E3D5] border border-[#F2EFE6]/12 text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedUpi ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                  <span>{copiedUpi ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              {/* 5. "Already paid? Verify payment" (UTR Fallback) */}
              <div className="border border-[#F2EFE6]/12 overflow-hidden bg-[#111110] mb-4">
                <button
                  type="button"
                  onClick={() => setShowUtrSection(!showUtrSection)}
                  className="w-full px-4 py-3 text-xs font-medium text-[#A6A39A] hover:text-[#F2EFE6] flex items-center justify-between transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Zap size={15} className="text-[#C85A32]" />
                    Already paid? Verify payment
                  </span>
                  {showUtrSection ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                </button>

                <AnimatePresence>
                  {showUtrSection && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="px-4 pb-4 pt-2 border-t border-[#F2EFE6]/12 space-y-2.5"
                    >
                      <p className="text-[11px] text-[#A6A39A]">
                        Enter the 12-digit UPI transaction reference (UTR) from your bank/UPI app:
                      </p>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="12-digit UTR number"
                          value={manualUTR}
                          onChange={(e) => setManualUTR(e.target.value.replace(/\D/g, '').slice(0, 12))}
                          className="flex-1 bg-[#191917] border border-[#F2EFE6]/12 px-3.5 py-2.5 text-[#F2EFE6] outline-none focus:border-[#C85A32] font-mono text-xs tracking-wider"
                        />
                        <button
                          type="button"
                          onClick={handleManualSubmit}
                          disabled={utrSubmitting || manualUTR.trim().length < 6}
                          className="bg-[#C85A32] hover:bg-[#b24d29] text-[#F2EFE6] font-semibold uppercase tracking-[0.12em] px-4 py-2.5 text-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer"
                        >
                          {utrSubmitting ? <RefreshCw size={12} className="animate-spin" /> : null}
                          Verify
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* 6. PAYMENT VERIFICATION STATUS */}
              <div className="space-y-3">
                {paymentState === 'Verifying' && (
                  <div className="p-4 bg-[#C85A32]/10 border border-[#C85A32]/40 text-center space-y-2">
                    <div className="w-6 h-6 border-2 border-[#C85A32]/30 border-t-[#C85A32] rounded-full animate-spin mx-auto" />
                    <p className="text-xs font-semibold text-[#E9E3D5] uppercase tracking-[0.16em]">
                      Verifying your payment...
                    </p>
                    <p className="text-[11px] text-[#A6A39A] leading-relaxed">
                      Confirming transaction status with the backend. Please keep this screen open.
                    </p>
                  </div>
                )}

                {paymentState === 'Paid' && (
                  <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 text-center space-y-2">
                    <CheckCircle2 className="text-emerald-400 mx-auto" size={30} />
                    <p className="text-xs font-semibold text-emerald-400 uppercase tracking-[0.16em]">
                      Payment Verified
                    </p>
                    <p className="text-[11px] text-[#F2EFE6]/80">
                      Finalizing order acceptance...
                    </p>
                  </div>
                )}

                {paymentState === 'Failed' && (
                  <div className="p-4 bg-red-500/10 border border-red-500/30 flex items-start gap-3 text-left">
                    <AlertCircle className="text-red-400 shrink-0 mt-0.5" size={18} />
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-red-400">Payment Pending Verification</p>
                      <p className="text-[11px] text-[#A6A39A]">
                        {statusNote || 'If payment was made, enter the 12-digit UTR above or tap Pay with UPI to retry.'}
                      </p>
                    </div>
                  </div>
                )}

                {paymentState === 'PAYMENT_PENDING' && (
                  <div className="p-3 bg-[#111110] border border-[#F2EFE6]/12 flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-2 text-[#A6A39A]">
                      <div className="w-2 h-2 rounded-full bg-[#C85A32]" />
                      <span>Status: Waiting for payment</span>
                    </div>
                    <span className="font-mono text-[#A6A39A]/70 text-[10px]">PAYMENT_PENDING</span>
                  </div>
                )}
              </div>

              {/* Dismiss / Cancel */}
              <div className="mt-5 text-center pt-2">
                <button
                  type="button"
                  onClick={handleCancelPayment}
                  className={`text-[#A6A39A] text-xs hover:text-[#F2EFE6] transition-colors cursor-pointer ${['Verifying', 'Paid', 'Order Confirmed'].includes(paymentState) ? 'opacity-40 cursor-not-allowed pointer-events-none' : ''}`}
                >
                  Cancel &amp; Return
                </button>
              </div>
              </motion.div>
            </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* STEP 7: Full-Screen Luxury Order Confirmation Celebration (portaled above entire app) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {showSuccessPopup && (
              <OrderSuccessCelebration
                orderId={confirmedOrderId || generatedArtCode || generatedOrderId}
                amountPaid={confirmedAmount || paymentAmount}
                onClose={() => setShowSuccessPopup(false)}
              />
            )}
          </AnimatePresence>,
          document.body
        )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Studio Contact Information */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 'some' }}
            className="lg:col-span-5"
          >
            <div className="flex items-center gap-3 mb-4">
              <span className="w-8 h-px bg-[#C85A32]" aria-hidden="true" />
              <span className="text-[11px] font-medium tracking-[0.24em] text-[#C85A32] uppercase">
                Commission Inquiry
              </span>
            </div>
            <h2 className="text-4xl sm:text-5xl font-display font-medium text-[#F2EFE6] tracking-[-0.02em] leading-[1.08] mb-6">
              Let&apos;s create something <span className="italic text-[#E9E3D5]">timeless.</span>
            </h2>
            <p className="text-[#A6A39A] font-light mb-12 text-base leading-relaxed max-w-md">
              For portraits, custom artwork, and commercial inquiries, complete the brief. Upon submission, you will receive priority queue access via UPI booking verification.
            </p>

            <div className="border-t border-[#F2EFE6]/12 divide-y divide-[#F2EFE6]/12">
              <div className="py-6 flex items-start gap-5">
                <MapPin className="text-[#C85A32] mt-1 shrink-0" size={19} strokeWidth={1.6} />
                <div>
                  <h3 className="text-[11px] uppercase tracking-[0.18em] text-[#E9E3D5] font-medium mb-1">
                    Studio Address
                  </h3>
                  <p className="text-[#A6A39A] font-light text-sm leading-relaxed">
                    Gelapukhuri Road, <br />Chandmari Tiniali
                  </p>
                </div>
              </div>

              <a href="tel:7086358990" className="py-6 flex items-start gap-5 group">
                <Phone className="text-[#C85A32] mt-1 shrink-0" size={19} strokeWidth={1.6} />
                <div>
                  <h3 className="text-[11px] uppercase tracking-[0.18em] text-[#E9E3D5] font-medium mb-1 group-hover:text-[#C85A32] transition-colors">
                    Direct Studio Line
                  </h3>
                  <p className="text-[#A6A39A] font-light text-sm tabular-nums">+91 7086358990</p>
                </div>
              </a>

              <a href="mailto:gargsubhalaxmi@gmail.com" className="py-6 flex items-start gap-5 group">
                <Mail className="text-[#C85A32] mt-1 shrink-0" size={19} strokeWidth={1.6} />
                <div>
                  <h3 className="text-[11px] uppercase tracking-[0.18em] text-[#E9E3D5] font-medium mb-1 group-hover:text-[#C85A32] transition-colors">
                    Artist Email
                  </h3>
                  <p className="text-[#A6A39A] font-light text-sm break-all">gargsubhalaxmi@gmail.com</p>
                </div>
              </a>
            </div>
          </motion.div>

          {/* Commission Form Surface */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 'some' }}
            className="lg:col-span-7 bg-[#191917] border border-[#F2EFE6]/12 p-6 sm:p-10 lg:p-12"
          >
            <form id="commission-form" onSubmit={handleSubmit} noValidate className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-[0.18em] text-[#E9E3D5] mb-2">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    name="name"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Kabir Sharma"
                    className={`w-full bg-[#111110] border ${fieldErrors.name ? 'border-red-500' : 'border-[#F2EFE6]/12'} px-4 py-3.5 text-[#F2EFE6] placeholder:text-[#A6A39A]/50 focus:outline-none focus:border-[#C85A32] transition-colors text-sm`}
                  />
                  {fieldErrors.name && (
                    <p className="text-red-400 text-xs mt-1.5">{fieldErrors.name}</p>
                  )}
                </div>
                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-[0.18em] text-[#E9E3D5] mb-2">
                    WhatsApp / Phone *
                  </label>
                  <input
                    type="tel"
                    name="phone"
                    required
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+91 98765 43210"
                    className={`w-full bg-[#111110] border ${fieldErrors.phone ? 'border-red-500' : 'border-[#F2EFE6]/12'} px-4 py-3.5 text-[#F2EFE6] placeholder:text-[#A6A39A]/50 focus:outline-none focus:border-[#C85A32] transition-colors text-sm`}
                  />
                  {fieldErrors.phone && (
                    <p className="text-red-400 text-xs mt-1.5">{fieldErrors.phone}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-[0.18em] text-[#E9E3D5] mb-2">
                  Email Address *
                </label>
                <input
                  type="email"
                  name="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="name@example.com"
                  className={`w-full bg-[#111110] border ${fieldErrors.email ? 'border-red-500' : 'border-[#F2EFE6]/12'} px-4 py-3.5 text-[#F2EFE6] placeholder:text-[#A6A39A]/50 focus:outline-none focus:border-[#C85A32] transition-colors text-sm`}
                />
                {fieldErrors.email && (
                  <p className="text-red-400 text-xs mt-1.5">{fieldErrors.email}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-[0.18em] text-[#E9E3D5] mb-2">
                    Artwork Category
                  </label>
                  <select
                    name="category"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full bg-[#111110] border border-[#F2EFE6]/12 px-4 py-3.5 text-[#F2EFE6] focus:outline-none focus:border-[#C85A32] transition-colors text-sm"
                  >
                    {ARTWORK_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat} className="bg-[#111110] text-[#F2EFE6]">
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-[0.18em] text-[#E9E3D5] mb-2">
                    Preferred Canvas / Size
                  </label>
                  <select
                    name="size"
                    value={formData.size}
                    onChange={(e) => setFormData({ ...formData, size: e.target.value })}
                    className="w-full bg-[#111110] border border-[#F2EFE6]/12 px-4 py-3.5 text-[#F2EFE6] focus:outline-none focus:border-[#C85A32] transition-colors text-sm"
                  >
                    {CANVAS_SIZES.map((sz) => (
                      <option key={sz} value={sz} className="bg-[#111110] text-[#F2EFE6]">
                        {sz}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {formError && (
                <div className="p-3.5 bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-center gap-2">
                  <AlertCircle size={15} className="shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-[0.18em] text-[#E9E3D5] mb-2">
                  Artwork Specifications &amp; Vision *
                </label>
                <textarea
                  name="message"
                  required
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  rows={4}
                  placeholder="Describe desired medium (Oil/Charcoal/Acrylic), canvas size, reference photos, or deadlines..."
                  className={`w-full bg-[#111110] border ${fieldErrors.message ? 'border-red-500' : 'border-[#F2EFE6]/12'} p-4 text-[#F2EFE6] placeholder:text-[#A6A39A]/50 focus:outline-none focus:border-[#C85A32] transition-colors resize-none text-sm`}
                />
                {fieldErrors.message && (
                  <p className="text-red-400 text-xs mt-1.5">{fieldErrors.message}</p>
                )}
              </div>

              {/* Reference Photo (Optional) Section */}
              <div id="reference-photo-section" className="bg-[#111110] border border-[#F2EFE6]/12 p-5 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-[0.18em] text-[#E9E3D5]">
                      Reference Photo <span className="text-[#A6A39A] font-normal lowercase tracking-normal">(Optional)</span>
                    </label>
                    <p className="text-[#A6A39A] text-xs mt-1 font-light">
                      Upload one photo showing the artwork/reference you want us to use.
                    </p>
                  </div>
                </div>

                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleReferenceFileChange}
                  accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                  className="hidden"
                  id="reference-photo-upload"
                  aria-label="Upload Reference Photo"
                />

                {!referenceFile ? (
                  <div>
                    <button
                      type="button"
                      id="btn-upload-reference-photo"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={status === 'sending'}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium uppercase tracking-[0.14em] bg-[#191917] border border-[#F2EFE6]/12 hover:border-[#C85A32] text-[#F2EFE6] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Upload size={14} className="text-[#C85A32]" />
                      Upload Reference Photo
                    </button>
                    <p className="text-[11px] text-[#A6A39A]/80 mt-2">
                      Accepts JPG, JPEG, PNG, or WEBP (Max 10MB, 1 photo)
                    </p>
                  </div>
                ) : (
                  <div className="flex items-center justify-between p-3 bg-[#191917] border border-[#F2EFE6]/12">
                    <div className="flex items-center gap-3 min-w-0">
                      {referencePreview && (
                        <img
                          src={referencePreview}
                          alt="Reference Preview"
                          className="w-12 h-12 object-cover border border-[#F2EFE6]/12 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#F2EFE6] truncate max-w-[180px] sm:max-w-[260px]">
                          {referenceFile.name}
                        </p>
                        <p className="text-[11px] text-[#A6A39A]">
                          {(referenceFile.size / (1024 * 1024)).toFixed(2)} MB
                        </p>
                        {referenceUploadStatus && (
                          <p className="text-[11px] text-[#C85A32] font-medium mt-0.5">
                            {referenceUploadStatus}
                          </p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      id="btn-remove-reference-photo"
                      onClick={handleRemoveReferenceFile}
                      disabled={status === 'sending'}
                      className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#A6A39A] hover:text-red-400 transition-colors disabled:opacity-50 cursor-pointer"
                      title="Remove selected photo"
                    >
                      <X size={14} />
                      <span>Remove</span>
                    </button>
                  </div>
                )}

                {referenceError && (
                  <p className="text-red-400 text-xs flex items-center gap-1.5 pt-1">
                    <AlertCircle size={14} className="shrink-0" />
                    {referenceError}
                  </p>
                )}
              </div>

              <div className="bg-[#111110] border border-[#F2EFE6]/12 p-4 flex items-start gap-3 text-xs text-[#A6A39A]">
                <ShieldCheck className="text-[#C85A32] shrink-0 mt-0.5" size={18} strokeWidth={1.6} />
                <div className="space-y-1 leading-relaxed">
                  <p>
                    <strong className="text-[#E9E3D5] font-medium">Important Notice:</strong> Artist is only taking ₹1 as a booking advance right now to reserve your priority slot.
                  </p>
                  <p>
                    The remaining balance can be paid securely via Cash on Delivery (COD) or online after the artwork is completed and safely delivered to you.
                  </p>
                </div>
              </div>

              <button
                type="submit"
                disabled={status === 'sending'}
                className="group relative w-full py-4 px-6 text-[#F2EFE6] bg-[#C85A32] hover:bg-[#b24d29] font-semibold uppercase tracking-[0.18em] text-xs mt-2 flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {status === 'sending' ? (
                  <>
                    <div className="w-4 h-4 border-2 border-[#F2EFE6]/30 border-t-[#F2EFE6] rounded-full animate-spin" />
                    <span>{referenceUploadStatus || 'Securing Details...'}</span>
                  </>
                ) : (
                  <>
                    <span>Submit Order &amp; Proceed to Payment</span>
                    <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
                  </>
                )}
              </button>
            </form>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
