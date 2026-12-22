import { createPortal } from 'react-dom';
import { generateInvoice } from '../lib/generateInvoice';
import React, { useState, useEffect, FormEvent, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { User } from 'firebase/auth';
import { useAuth } from '../lib/auth';
import { auth, googleProvider, db } from '../lib/firebase';
import { collection, getDocs, doc, updateDoc, deleteDoc, query, orderBy, setDoc, getDoc, getDocFromServer, limit, onSnapshot, where } from 'firebase/firestore';
import { uploadToCloudinary } from '../lib/cloudinary';
import jsPDF from 'jspdf';
import { Shield, Truck, Download, LogOut, CheckCircle2, Clock, Calendar, XCircle, Trash2, Edit2, Save, X, RefreshCw, Eye, LayoutDashboard, Settings, Users, ArrowRight, Paintbrush, Loader2, Link2, Lock, Plus, Image as ImageIcon, Mail, MessageSquare, IndianRupee, UploadCloud, Bell, AlertCircle, ExternalLink } from 'lucide-react';
import AdminAnalytics from './AdminAnalytics';
import AdminBackup from './AdminBackup';
import AdminChat from './AdminChat';
import AdminInquiries from './AdminInquiries';
import AdminNotifications from './AdminNotifications';
import AdminBroadcast from './AdminBroadcast';
import AdminNotificationManager from './AdminNotificationManager';


import { useSiteConfig, defaultSiteConfig, SiteConfig } from '../lib/SiteContext';

const MASTER_ADMINS = ["gargsubhalaxmi@gmail.com", "nayanxx009@gmail.com", "bolt36520@gmail.com", "admin@example.com"];

const isPaidOrder = (o: any) => {
  const ps = String(o?.paymentStatus || '').trim().toUpperCase();
  return ps === 'PAID' || ps === 'VERIFIED' || ps.includes('VERIFIED') || ps === 'ORDER CONFIRMED' || ps === 'ORDER_ACCEPTED';
};

const isPendingVerificationOrder = (o: any) => {
  const ps = String(o?.paymentStatus || '').trim().toUpperCase();
  return ps === 'PENDING VERIFICATION';
};

const compressImage = (file: File, maxWidth: number, maxHeight: number, quality: number = 0.7): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error("Failed to get canvas context"));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        // Prefer webp if supported, otherwise jpeg
        const type = canvas.toDataURL('image/webp').indexOf('data:image/webp') === 0 ? 'image/webp' : 'image/jpeg';
        resolve(canvas.toDataURL(type, quality));
      };
      img.onerror = (error) => reject(new Error('Failed to load image. It may be corrupt or an unsupported format.'));
    };
    reader.onerror = (error) => reject(error);
  });
};


async function hashPassword(password: string) {
  const msgUint8 = new TextEncoder().encode(password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}



export default function AdminPanel() {
  const { user, role, loading: authLoading, logout: realLogout, loginWithGoogle } = useAuth();
  const logout = () => {
    // Just redirect to lock the admin panel without signing out of Firebase
    window.location.href = '/';
  };
  
  const [isAdmin, setIsAdmin] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(false);
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState('');
  
  // We can remove passwordFlow entirely, but keeping state to avoid refactoring the whole file if it uses it.
  // We will force it to 'none' always.
  const [passwordFlow, setPasswordFlow] = useState<'none' | 'setup' | 'enter'>('none');
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [loginError, setLoginError] = useState('');

  const [activeTab, setActiveTab] = useState<'dashboard' | 'site' | 'admins' | 'gallery' | 'popup' | 'notifications' | 'system'>('dashboard');
  
  const [orders, setOrders] = useState<any[]>([]);
  const [unpaidOrders, setUnpaidOrders] = useState<any[]>([]);
  const [orderFilter, setOrderFilter] = useState<'active' | 'verify' | 'unpaid'>('active');
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);
  const [deletingOrderId, setDeletingOrderId] = useState<string | null>(null);
  const [dashboardView, setDashboardView] = useState<"orders" | "users" | "subscribers" | "reviews" | "analytics" | "backup" | "coupons" | "chat">("analytics");
  const [usersList, setUsersList] = useState<any[]>([]);
  const [subscribers, setSubscribers] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [stats, setStats] = useState({ totalUsers: 0, totalReviews: 0, totalSubscribers: 0, totalRevenue: 0, totalOrders: 0, totalInquiries: 0 });
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<any>({});
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [viewingRefPhoto, setViewingRefPhoto] = useState<string | null>(null);
  const [sendingInvoiceOrderId, setSendingInvoiceOrderId] = useState<string | null>(null);
  const [invoiceStatus, setInvoiceStatus] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  useEffect(() => {
    setInvoiceStatus(null);
  }, [selectedOrder?.id]);

  const siteConfig = useSiteConfig();
  const [localSiteConfig, setLocalSiteConfig] = useState<SiteConfig>(defaultSiteConfig);

  // Popup Manager State (Clean & direct to canonical settings/popup)
  const [popupEnabled, setPopupEnabled] = useState<boolean>(false);
  const [popupLoading, setPopupLoading] = useState<boolean>(true);
  const [isTogglingPopup, setIsTogglingPopup] = useState<boolean>(false);
  const [savedPopupImageUrl, setSavedPopupImageUrl] = useState<string>('');
  const [popupStartAt, setPopupStartAt] = useState<string>('');
  const [popupEndAt, setPopupEndAt] = useState<string>('');
  const [popupMaxShows, setPopupMaxShows] = useState<number>(0);
  const [popupFrequency, setPopupFrequency] = useState<'every_visit' | 'once_per_session' | 'once_per_day'>('every_visit');
  const [selectedPopupFile, setSelectedPopupFile] = useState<File | null>(null);
  const [popupPreviewUrl, setPopupPreviewUrl] = useState<string | null>(null);
  const [isUploadingPopup, setIsUploadingPopup] = useState<boolean>(false);
  const [popupUploadProgress, setPopupUploadProgress] = useState<number>(0);
  const [isSavingPopup, setIsSavingPopup] = useState<boolean>(false);
  const [popupFeedback, setPopupFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [showPopupPreview, setShowPopupPreview] = useState(false);
  const popupFileInputRef = useRef<HTMLInputElement>(null);

  const [savingSite, setSavingSite] = useState(false);

  const [adminsList, setAdminsList] = useState<{id: string, email: string, role?: string}[]>([]);
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [loadingAdmins, setLoadingAdmins] = useState(false);

  const [gallery, setGallery] = useState<any[]>([]);
  const [loadingGallery, setLoadingGallery] = useState(false);
  const [newGalleryItem, setNewGalleryItem] = useState({ title: '', img: '', cat: 'Fine Art' });
  const [galleryFile, setGalleryFile] = useState<File | null>(null);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLocalSiteConfig(siteConfig);
  }, [siteConfig]);

  // Real-time synchronization with canonical settings/popup
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'settings', 'popup'),
      (snapshot) => {
        if (snapshot.exists()) {
          const pData = snapshot.data();
          const activeImg = (typeof pData?.imageUrl === 'string' ? pData.imageUrl.trim() : '') || (typeof pData?.popupImage === 'string' ? pData.popupImage.trim() : '');
          setSavedPopupImageUrl(activeImg);
          setPopupEnabled(pData?.enabled === true);
          setPopupStartAt(typeof pData?.startAt === 'string' ? pData.startAt : '');
          setPopupEndAt(typeof pData?.endAt === 'string' ? pData.endAt : '');
          setPopupMaxShows(pData?.maxShows !== undefined && pData?.maxShows !== null ? Number(pData.maxShows) : 0);
          setPopupFrequency(pData?.frequency || 'every_visit');
        } else {
          setPopupEnabled(false);
          setSavedPopupImageUrl('');
        }
        setPopupLoading(false);
      },
      (err) => {
        console.warn('Notice listening to settings/popup:', err);
        setPopupLoading(false);
      }
    );

    return () => unsub();
  }, []);

  useEffect(() => {
    let active = true;
    if (user && role === 'admin') {
      const email = (user.email || '').toLowerCase().trim();
      if (active) {
        setIsOwner(MASTER_ADMINS.includes(email));
        setIsAdmin(true);
        setPasswordFlow('none');
        setCheckingAuth(false);
      }
    } else if (!user || role !== 'admin') {
      setIsAdmin(false);
      setIsOwner(false);
      setCheckingAuth(false);
    }
    return () => { active = false; };
  }, [user, role]);

  useEffect(() => {
    if (!isAdmin || passwordFlow !== 'none') return;
    
    setLoading(true);
    let unsubOrders = () => {};
    let unsubInquiries = () => {};
    let unsubReviews = () => {};
    let unsubSubscribers = () => {};
    let unsubUsers = () => {};

    if (activeTab === 'dashboard') {
      const qOrders = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
      unsubOrders = onSnapshot(qOrders, (snapshot) => {
        const allOrders = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as any));
        // Separate real orders (paid/verified or UTR submitted) from unpaid/abandoned dummy entries
        const activeOrders = allOrders.filter((o: any) => isPaidOrder(o) || isPendingVerificationOrder(o));
        const abandonedOrders = allOrders.filter((o: any) => !isPaidOrder(o) && !isPendingVerificationOrder(o));
        setOrders(activeOrders);
        setUnpaidOrders(abandonedOrders);
        
        // Revenue strictly sums confirmed/paid orders only
        const totalRev = activeOrders
          .filter((o: any) => isPaidOrder(o))
          .reduce((sum, order) => sum + (Number(order.amount) || 0), 0);
        setStats(prev => ({
          ...prev,
          totalRevenue: totalRev,
          totalOrders: activeOrders.length,
          totalInquiries: 0
        }));
        setLoading(false);
      }, (error) => { if (error.code !== 'unavailable' && !error.message?.includes('offline')) console.error(error); });

      const qUsers = query(collection(db, 'users'), orderBy('lastLogin', 'desc'));
      unsubUsers = onSnapshot(qUsers, (snap) => {
        const usersData = snap.docs.map(d => d.data());
        setUsersList(usersData);
        setStats(prev => ({ ...prev, totalUsers: snap.size }));
      }, (error) => { if (error.code !== 'unavailable' && !error.message?.includes('offline')) console.error(error); });

      unsubReviews = onSnapshot(collection(db, 'reviews'), (snapshot) => {
        setReviews(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
        setStats(prev => ({ ...prev, totalReviews: snapshot.size }));
      }, (error) => { if (error.code !== 'unavailable' && !error.message?.includes('offline')) console.error(error); });

      const qSubscribers = query(collection(db, 'subscribers'), orderBy('createdAt', 'desc'));
      unsubSubscribers = onSnapshot(qSubscribers, (snapshot) => {
        setSubscribers(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
        setStats(prev => ({ ...prev, totalSubscribers: snapshot.size }));
      }, (error) => { if (error.code !== 'unavailable' && !error.message?.includes('offline')) console.error(error); });
      
      const qInquiries = query(collection(db, 'inquiries'));
      unsubInquiries = onSnapshot(qInquiries, (snapshot) => {
        setStats(prev => ({ ...prev, totalInquiries: snapshot.size }));
      }, (error) => { if (error.code !== 'unavailable' && !error.message?.includes('offline')) console.error(error); });
    }
    
    return () => {
      unsubOrders();
      unsubInquiries();
      unsubReviews();
      unsubSubscribers();
      unsubUsers();
    };
  }, [isAdmin, passwordFlow, activeTab]);

  

  useEffect(() => {
    if (!isAdmin || passwordFlow !== 'none' || activeTab !== 'admins') return;
    setLoadingAdmins(true);
    const unsub = onSnapshot(collection(db, 'admins'), (snapshot) => {
      const aData = snapshot.docs.map(d => ({
        id: d.id,
        email: d.data().email,
        role: d.data().role || 'admin'
      }));
      setAdminsList(aData);
      setLoadingAdmins(false);
    }, (error) => { if (error.code !== 'unavailable' && !error.message?.includes('offline')) console.error(error); });
    
    return () => unsub();
  }, [isAdmin, passwordFlow, activeTab]);

  useEffect(() => {
    if (!isAdmin || passwordFlow !== 'none' || activeTab !== 'gallery') return;
    setLoadingGallery(true);
    const unsub = onSnapshot(collection(db, 'gallery'), (snapshot) => {
      const gData = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setGallery(gData);
      setLoadingGallery(false);
    }, (error) => { if (error.code !== 'unavailable' && !error.message?.includes('offline')) console.error(error); });

    return () => unsub();
  }, [isAdmin, passwordFlow, activeTab]);

  const generateToken = () => Math.random().toString(36).substring(2) + Math.random().toString(36).substring(2);

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    if (!adminPasswordInput) return;
    
    try {
      const normalizedEmail = (user?.email || '').toLowerCase().trim();
      if (!normalizedEmail) throw new Error('Missing admin email');
      const adminDocRef = doc(db, 'admins', normalizedEmail);
      const adminDoc = await getDoc(adminDocRef);
      
      if (passwordFlow === 'setup') {
        await setDoc(adminDocRef, {
           email: normalizedEmail,
           password: adminPasswordInput,
           role: 'admin',
           updatedAt: Date.now()
        }, { merge: true });
        setPasswordFlow('none');
      } else if (passwordFlow === 'enter') {
         if (adminDoc.exists() && adminDoc.data().password === adminPasswordInput) {
            setPasswordFlow('none');
         } else {
            setPasswordError('Incorrect password.');
         }
      }
    } catch (err) {
      console.error(err);
      setPasswordError('Error verifying password.');
    }
  };

  const handleForgotPassword = async () => {
    if (!window.confirm("This will sign you out and reset your password. You must sign in with Google again to set a new password. Continue?")) return;
    try {
      const normalizedEmail = (user?.email || '').toLowerCase().trim();
      if (normalizedEmail) {
        await updateDoc(doc(db, 'admins', normalizedEmail), { password: '' });
      }
      window.location.href = '/';
    } catch (e: any) {
      console.error(e);
      setSaveSuccessMessage("Failed to reset password: " + e.message);
      setTimeout(() => setSaveSuccessMessage(''), 4000);
    }
  };

  

  

  const syncPaymentStatusForOrder = async (orderId: string, nextPaymentStatus: string) => {
    try {
      if (!orderId || !nextPaymentStatus) return;
      const isConfirmed = nextPaymentStatus === 'Paid' || nextPaymentStatus === 'Verified';
      const isFailed = nextPaymentStatus === 'Failed';
      if (!isConfirmed && !isFailed) return;

      const paySnap = await getDocs(
        query(collection(db, 'payments'), where('orderId', '==', orderId), limit(5))
      );
      if (paySnap.empty) return;

      await Promise.all(
        paySnap.docs.map((payDoc) =>
          updateDoc(
            doc(db, 'payments', payDoc.id),
            isConfirmed
              ? {
                  verificationStatus: 'Order Confirmed',
                  paymentStatus: 'ORDER_ACCEPTED',
                  verificationNote: `Confirmed by admin (${user?.email || 'admin'})`,
                }
              : {
                  verificationStatus: 'Failed',
                  paymentStatus: 'PAYMENT_FAILED',
                  verificationNote: `Marked failed by admin (${user?.email || 'admin'})`,
                }
          )
        )
      );
    } catch (syncErr) {
      console.error('Failed to sync payment doc status:', syncErr);
    }
  };

  const handleUpdateOrder = async (id: string, field: string, value: string) => {
    try {
      const updateData: any = { [field]: value };
      if (field === 'paymentStatus') {
         updateData.lastVerifiedAt = Date.now();
         updateData.lastVerifiedBy = user?.email || 'admin';
      }
      await updateDoc(doc(db, 'orders', id), updateData);
      if (field === 'paymentStatus') {
        await syncPaymentStatusForOrder(id, value);
      }
    } catch (err) {
      console.error("Error updating doc", err);
    }
  };

  const handleDeleteOrder = async (id: string) => {
    if (!id || deletingOrderId) return;
    setDeletingOrderId(id);
    try {
      await deleteDoc(doc(db, 'orders', id));
      if (selectedOrder?.id === id) {
        setSelectedOrder(null);
      }
      setConfirmDeleteOrderId(null);
      setSaveSuccessMessage('Order deleted.');
      setTimeout(() => setSaveSuccessMessage(''), 3000);
    } catch (err) {
      console.error('Error deleting order:', err);
      setSaveSuccessMessage('Failed to delete order.');
      setTimeout(() => setSaveSuccessMessage(''), 3500);
    } finally {
      setDeletingOrderId(null);
    }
  };

  const saveFullEdit = async (id: string) => {
    try {
      const updateData: any = { ...editForm };
      const paymentStatusChanged = editForm.paymentStatus !== selectedOrder?.paymentStatus;
      if (paymentStatusChanged) {
         updateData.lastVerifiedAt = Date.now();
         updateData.lastVerifiedBy = user?.email || 'admin';
      }
      
      const isNewShipment = (!selectedOrder?.trackingId && editForm.trackingId);
      
      await updateDoc(doc(db, 'orders', id), updateData);
      if (paymentStatusChanged && editForm.paymentStatus) {
        await syncPaymentStatusForOrder(id, editForm.paymentStatus);
      }
      setEditingId(null);
      setSelectedOrder({ ...selectedOrder, ...updateData });
      
      if (isNewShipment && editForm.email) {
         try {
           await fetch('/api/notify-shipment', {
             method: 'POST',
             headers: { 'Content-Type': 'application/json' },
             body: JSON.stringify({
                email: editForm.email,
                orderId: editForm.orderId,
                courierPartner: editForm.courierPartner || 'N/A',
                trackingId: editForm.trackingId,
                estimatedDelivery: editForm.estimatedDeliveryDate || 'N/A',
                status: editForm.shipmentStatus || 'Dispatched'
             })
           });
         } catch(e) {
           console.error("Failed to notify shipment", e);
         }
      }
      
    } catch (err) {
      console.error("Error saving doc", err);
    }
  };

  const handleSendInvoice = async (order: any) => {
    if (!order) return;
    if (sendingInvoiceOrderId) return; // Prevent duplicate rapid clicks

    const currentOrderId = order.orderId || order.id;
    const currentCustomerEmail = (order.email || '').trim();
    const currentCustomerName = order.name || 'Customer';

    // 1. Check if customer email exists in this exact order
    if (!currentCustomerEmail) {
      const missingMsg = 'Customer email address is not available for this order.';
      setInvoiceStatus({
        type: 'error',
        text: missingMsg
      });
      setSaveSuccessMessage(missingMsg);
      return;
    }

    setSendingInvoiceOrderId(order.id);
    setInvoiceStatus({
      type: 'info',
      text: 'Generating invoice PDF...'
    });

    try {
      // 2. Generate the invoice PDF using the existing invoice generation system
      let pdfBase64: string;
      try {
        pdfBase64 = await generateInvoice(order, 'base64');
        if (!pdfBase64 || typeof pdfBase64 !== 'string') {
          throw new Error('Generated PDF content is empty');
        }
      } catch (pdfErr: any) {
        console.error('[INVOICE] Generation error:', pdfErr);
        throw new Error('Failed to generate invoice PDF. Email was not sent.');
      }

      setInvoiceStatus({
        type: 'info',
        text: `Sending invoice to ${currentCustomerEmail}...`
      });

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 25000);

      const res = await fetch('/api/send-invoice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: currentOrderId,
          id: order.id,
          email: currentCustomerEmail,
          customerName: currentCustomerName,
          order: order,
          pdfBase64: pdfBase64
        }),
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to send invoice. Check email credentials.');
      }

      setInvoiceStatus({
        type: 'success',
        text: "Invoice sent successfully to the customer's email."
      });
      setSaveSuccessMessage("Invoice sent successfully to the customer's email.");
    } catch (err: any) {
      console.error('[INVOICE] Sending error:', err);
      const isAbort = err.name === 'AbortError' || err.message?.includes('abort');
      const errText = isAbort ? 'Connection timed out while sending email.' : (err.message || 'Failed to send invoice.');
      setInvoiceStatus({
        type: 'error',
        text: errText
      });
      setSaveSuccessMessage(`❌ ${errText}`);
    } finally {
      setSendingInvoiceOrderId(null);
    }
  };

  const handlePopupImageFileSelection = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];

    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
    if (!file.type.startsWith('image/') && !validTypes.includes(file.type.toLowerCase())) {
      setPopupFeedback({
        type: 'error',
        message: 'Invalid file format. Please select a JPG, PNG, or WebP image.'
      });
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setPopupFeedback({
        type: 'error',
        message: 'The selected image is larger than 15MB. Please choose an image under 15MB.'
      });
      return;
    }

    if (popupPreviewUrl) {
      try { URL.revokeObjectURL(popupPreviewUrl); } catch (_) {}
    }

    setSelectedPopupFile(file);
    setPopupPreviewUrl(URL.createObjectURL(file));
    setPopupFeedback(null);
    if (e.target) e.target.value = '';
  };

  const cancelSelectedPopupFile = () => {
    if (popupPreviewUrl) {
      try { URL.revokeObjectURL(popupPreviewUrl); } catch (_) {}
    }
    setSelectedPopupFile(null);
    setPopupPreviewUrl(null);
  };

  const removePopupImage = () => {
    cancelSelectedPopupFile();
    setSavedPopupImageUrl('');
  };

  const getActivePopupDisplayUrl = () => {
    return popupPreviewUrl || savedPopupImageUrl || '';
  };

  const getPopupScheduleStatus = () => {
    if (!popupEnabled) {
      return {
        label: 'Disabled',
        badgeClass: 'bg-[#111110] text-[#A6A39A] border-[#F2EFE6]/12',
        description: 'Popup is turned off globally and will not be displayed to any visitors.'
      };
    }
    if (!savedPopupImageUrl && !selectedPopupFile) {
      return {
        label: 'Needs Image',
        badgeClass: 'bg-[#C85A32]/10 text-[#C85A32] border-[#C85A32]/30',
        description: 'Please upload or select an image to enable popup display.'
      };
    }
    const now = Date.now();
    if (popupStartAt) {
      const startMs = new Date(popupStartAt).getTime();
      if (!isNaN(startMs) && now < startMs) {
        return {
          label: 'Scheduled for Future',
          badgeClass: 'bg-[#E9E3D5]/10 text-[#E9E3D5] border-[#E9E3D5]/25',
          description: `Scheduled to start displaying on ${new Date(popupStartAt).toLocaleString()}.`
        };
      }
    }
    if (popupEndAt) {
      const endMs = new Date(popupEndAt).getTime();
      if (!isNaN(endMs) && now > endMs) {
        return {
          label: 'Expired',
          badgeClass: 'bg-red-500/10 text-red-400 border-red-500/30',
          description: `Expired on ${new Date(popupEndAt).toLocaleString()} and will no longer show.`
        };
      }
    }
    return {
      label: 'Active & Live',
      badgeClass: 'bg-green-500/10 text-green-400 border-green-500/30',
      description: 'Popup is active and currently displaying to eligible visitors according to schedule and frequency rules.'
    };
  };

  const handleTogglePopupEnabled = async (newEnabled: boolean) => {
    setIsTogglingPopup(true);
    setPopupFeedback(null);
    setPopupEnabled(newEnabled); // Optimistic UI update

    try {
      // 1. Direct Firestore write with merge: true so other fields (imageUrl, schedule, etc.) are never overwritten
      try {
        await setDoc(doc(db, 'settings', 'popup'), { enabled: newEnabled }, { merge: true });
      } catch (clientWriteErr: any) {
        console.warn('[AdminPanel] Direct Firestore toggle notice, using server endpoint:', clientWriteErr);
        const res = await fetch('/api/admin/save-popup-config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ enabled: newEnabled })
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || clientWriteErr.message || 'Failed to update popup status.');
        }
      }

      setPopupFeedback({
        type: 'success',
        message: `✓ Popup is now switched ${newEnabled ? 'ON' : 'OFF'} and saved to settings/popup.`
      });
      setTimeout(() => setPopupFeedback(null), 4000);
    } catch (toggleErr: any) {
      console.error('Error toggling popup:', toggleErr);
      setPopupEnabled(!newEnabled); // Rollback on failure
      setPopupFeedback({
        type: 'error',
        message: `❌ Failed to update popup: ${toggleErr.message || 'Error occurred'}`
      });
    } finally {
      setIsTogglingPopup(false);
    }
  };

  const executeSavePopup = async () => {
    setIsSavingPopup(true);
    setPopupFeedback(null);

    try {
      let finalImageUrl = savedPopupImageUrl;

      // Operation B: New file selected -> Upload to Cloudinary using unsigned preset
      if (selectedPopupFile) {
        setIsUploadingPopup(true);
        setPopupUploadProgress(0);

        const uploadResult = await uploadToCloudinary(selectedPopupFile, {
          onProgress: (info) => {
            setPopupUploadProgress(info.percent);
          }
        });

        setIsUploadingPopup(false);

        if (!uploadResult.secure_url || (!uploadResult.secure_url.includes('cloudinary.com') && !uploadResult.secure_url.includes('res.cloudinary.com'))) {
          throw new Error('Cloudinary response did not return a valid Cloudinary secure URL.');
        }

        finalImageUrl = uploadResult.secure_url;
      }

      // Save directly to settings/popup with merge: true to avoid blowing away unpassed fields
      const popupPayload = {
        enabled: Boolean(popupEnabled),
        imageUrl: finalImageUrl,
        startAt: popupStartAt ? popupStartAt : null,
        endAt: popupEndAt ? popupEndAt : null,
        maxShows: Number(popupMaxShows) || 0,
        frequency: popupFrequency || 'every_visit'
      };

      try {
        await setDoc(doc(db, 'settings', 'popup'), popupPayload, { merge: true });
      } catch (clientWriteErr: any) {
        // Fallback to server endpoint
        const res = await fetch('/api/admin/save-popup-config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(popupPayload)
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || clientWriteErr.message || 'Failed to save popup settings.');
        }
      }

      setSavedPopupImageUrl(finalImageUrl);
      cancelSelectedPopupFile();
      setPopupFeedback({
        type: 'success',
        message: '✓ Popup configuration saved successfully to settings/popup!'
      });
      setTimeout(() => setPopupFeedback(null), 5000);
    } catch (saveErr: any) {
      console.error('Error saving popup:', saveErr);
      setIsUploadingPopup(false);
      setPopupFeedback({
        type: 'error',
        message: `❌ ${saveErr.message || 'Failed to save popup configuration.'}`
      });
    } finally {
      setIsSavingPopup(false);
    }
  };

  const saveSiteConfig = async () => {
    setSavingSite(true);
    try {
      await setDoc(doc(db, 'settings', 'site_config'), localSiteConfig, { merge: true });
      setSaveSuccessMessage("✅ Site settings saved successfully!");
      setTimeout(() => setSaveSuccessMessage(''), 4000);
    } catch (e) {
      console.error(e);
      setSaveSuccessMessage("❌ Error saving settings.");
      setTimeout(() => setSaveSuccessMessage(''), 4000);
    }
    setSavingSite(false);
  };

  const updateAdminRole = async (id: string, newRole: string) => {
    try {
      await updateDoc(doc(db, 'admins', id), { role: newRole });
    } catch (e) {
      console.error(e);
    }
  };

  const updateReviewStatus = async (id: string, newStatus: string) => {
    try {
      await updateDoc(doc(db, 'reviews', id), { status: newStatus });
      setSaveSuccessMessage('✅ Review status updated!');
      setTimeout(() => setSaveSuccessMessage(''), 4000);
    } catch (e) {
      console.error(e);
      setSaveSuccessMessage('❌ Failed to update review status.');
      setTimeout(() => setSaveSuccessMessage(''), 4000);
    }
  };
  
  const replyReview = async (id: string) => {
    const reply = prompt("Enter your reply for this review:");
    if (reply === null) return;
    try {
      await updateDoc(doc(db, 'reviews', id), { adminReply: reply.trim() });
      setSaveSuccessMessage('✅ Reply added to review!');
      setTimeout(() => setSaveSuccessMessage(''), 4000);
    } catch (e) {
      console.error(e);
      setSaveSuccessMessage('❌ Failed to add reply.');
      setTimeout(() => setSaveSuccessMessage(''), 4000);
    }
  };

  const deleteReview = async (id: string) => {
    if (!window.confirm("Delete this review?")) return;
    try {
      await deleteDoc(doc(db, 'reviews', id));
    } catch (e) {
      console.error(e);
    }
  };

  const addAdmin = async (e: FormEvent) => {
    e.preventDefault();
    if (!newAdminEmail.trim() || MASTER_ADMINS.includes(newAdminEmail.trim().toLowerCase())) return;
    try {
      const em = newAdminEmail.trim().toLowerCase();
      await setDoc(doc(db, 'admins', em), { email: em, addedAt: Date.now(), role: 'admin' });
      setNewAdminEmail("");
      setSaveSuccessMessage(`✅ Added ${em} as admin.`);
      setTimeout(() => setSaveSuccessMessage(''), 4000);
    } catch (e) {
      console.error(e);
      setSaveSuccessMessage('❌ Failed to add admin.');
      setTimeout(() => setSaveSuccessMessage(''), 4000);
    }
  };

  const removeAdmin = async (id: string) => {
    if (!window.confirm("Remove this admin?")) return;
    try {
      await deleteDoc(doc(db, 'admins', id));
    } catch (e) {
      console.error(e);
    }
  };

  const addGalleryItem = async (e: FormEvent) => {
    e.preventDefault();
    if ((!newGalleryItem.img.trim() && !galleryFile) || !newGalleryItem.title.trim()) return;
    
    setUploadingGallery(true);
    try {
      let imageUrl = newGalleryItem.img;

      if (galleryFile) {
        imageUrl = await compressImage(galleryFile, 1200, 1200, 0.7);
        const sizeInBytes = imageUrl.length * 0.75;
        if (sizeInBytes > 900000) {
            alert("Image is too large even after compression. Please use a smaller image to fit in database.");
            setUploadingGallery(false);
            return;
        }
      }

      await setDoc(doc(collection(db, 'gallery')), {
        ...newGalleryItem,
        img: imageUrl,
        createdAt: Date.now()
      });
      
      setNewGalleryItem({ title: '', img: '', cat: 'Fine Art' });
      setGalleryFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (e) {
      console.error(e);
      alert("Failed to upload image. Please try again.");
    } finally {
      setUploadingGallery(false);
    }
  };

  const removeGalleryItem = async (id: string) => {
    if (!window.confirm("Remove this artwork?")) return;
    try {
      await deleteDoc(doc(db, 'gallery', id));
    } catch (e) {
      console.error(e);
    }
  };

  if (checkingAuth || authLoading) {
    return (
      <div className="min-h-screen bg-[#111110] flex flex-col items-center justify-center text-[#F2EFE6] p-4">
        <Loader2 className="w-8 h-8 animate-spin text-[#C85A32] mb-4" />
        <p className="text-[11px] uppercase tracking-[0.22em] text-[#A6A39A]">Verifying Credentials...</p>
      </div>
    );
  }

  if (user && role !== 'admin') {
    return (
      <div className="min-h-screen bg-[#111110] flex items-center justify-center text-[#F2EFE6] p-4">
        <div className="bg-[#191917] border border-[#F2EFE6]/12 p-8 sm:p-10 max-w-sm w-full text-center shadow-2xl">
          <div className="w-12 h-12 bg-[#111110] border border-red-500/30 flex items-center justify-center mx-auto mb-5 text-red-400">
            <Shield size={22} />
          </div>
          <h1 className="text-2xl font-display font-medium mb-2 text-[#F2EFE6]">Access Denied</h1>
          <p className="text-xs text-[#A6A39A] mb-6 leading-relaxed">You do not have administrator privileges.</p>
          <button
            type="button"
            onClick={() => realLogout()}
            className="w-full bg-red-500/15 border border-red-500/40 text-red-300 font-semibold uppercase tracking-[0.16em] text-xs py-3 px-4 hover:bg-red-500/25 transition-colors cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  if (passwordFlow !== 'none') {
    return (
      <div className="min-h-screen bg-[#111110] flex items-center justify-center text-[#F2EFE6] p-4">
        <div className="bg-[#191917] border border-[#F2EFE6]/12 p-8 sm:p-10 max-w-sm w-full text-center shadow-2xl">
          <div className="w-12 h-12 bg-[#111110] border border-[#F2EFE6]/12 flex items-center justify-center mx-auto mb-5 text-[#C85A32]">
            <Lock size={22} strokeWidth={1.6} />
          </div>
          <h1 className="text-2xl font-display font-medium mb-2 text-[#F2EFE6]">
            {passwordFlow === 'setup' ? 'Setup Admin Password' : 'Enter Admin Password'}
          </h1>
          <p className="text-xs text-[#A6A39A] mb-6 leading-relaxed">
            {passwordFlow === 'setup'
              ? 'Create a secondary password for your admin account.'
              : 'Enter your secondary password to access the admin panel.'}
          </p>
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <input
              type="password"
              placeholder="Admin Password"
              value={adminPasswordInput}
              onChange={(e) => setAdminPasswordInput(e.target.value)}
              className="w-full bg-[#111110] border border-[#F2EFE6]/12 px-4 py-3 text-[#F2EFE6] placeholder:text-[#A6A39A]/50 focus:outline-none focus:border-[#C85A32] text-sm"
              required
            />
            {passwordError && (
              <div className="p-3 bg-red-500/10 border border-red-500/30 text-red-300 text-xs font-medium">
                {passwordError}
              </div>
            )}
            <button
              type="submit"
              className="w-full bg-[#C85A32] hover:bg-[#b24d29] text-[#F2EFE6] font-semibold uppercase tracking-[0.16em] text-xs py-3.5 px-4 transition-colors cursor-pointer"
            >
              {passwordFlow === 'setup' ? 'Set Password' : 'Verify Password'}
            </button>
            {passwordFlow === 'enter' && (
              <button
                type="button"
                onClick={handleForgotPassword}
                className="text-xs text-[#A6A39A] hover:text-[#E9E3D5] mt-3 block mx-auto cursor-pointer"
              >
                Forgot password?
              </button>
            )}
          </form>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#111110] flex items-center justify-center text-[#F2EFE6] p-4">
        <div className="bg-[#191917] border border-[#F2EFE6]/12 p-8 sm:p-10 max-w-sm w-full text-center shadow-2xl">
          <div className="w-12 h-12 bg-[#111110] border border-[#F2EFE6]/12 flex items-center justify-center mx-auto mb-5 text-[#C85A32]">
            <Shield size={22} strokeWidth={1.6} />
          </div>
          <h1 className="text-2xl font-display font-medium mb-2 text-[#F2EFE6]">Admin Access</h1>
          <p className="text-xs text-[#A6A39A] mb-6 leading-relaxed">Secure portal for authorized personnel only.</p>
          {loginError && (
            <div className="mb-6 p-3 bg-red-500/10 border border-red-500/30 text-red-300 text-xs font-medium">
              {loginError}
            </div>
          )}
          <button
            type="button"
            onClick={async () => {
              setLoginError('');
              try {
                await loginWithGoogle(true);
              } catch (e: any) {
                if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') {
                  setLoginError('Sign-in popup was closed.');
                } else {
                  setLoginError(e.message || 'Google sign-in failed');
                }
              }
            }}
            className="w-full bg-[#E9E3D5] hover:bg-[#F2EFE6] text-[#111110] font-semibold uppercase tracking-[0.14em] text-xs py-3.5 px-4 transition-colors cursor-pointer"
          >
            Sign in with Google
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#111110] text-[#F2EFE6] font-sans selection:bg-[#C85A32]/35 selection:text-[#F2EFE6] flex flex-col">

      {/* Top Sticky Studio Admin Header */}
      <nav className="sticky top-0 z-50 bg-[#111110]/95 backdrop-blur-md border-b border-[#F2EFE6]/12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 sm:h-[72px] gap-4">
            {/* Brand Wordmark */}
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-9 h-9 bg-[#191917] flex items-center justify-center border border-[#F2EFE6]/12 shrink-0">
                <Shield className="text-[#C85A32] w-4 h-4" strokeWidth={1.7} />
              </div>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-display font-medium leading-none text-[#F2EFE6] flex items-center gap-2 truncate">
                  <span>Laxmi Artworks</span>
                  <span className="text-[10px] font-sans uppercase tracking-[0.2em] text-[#C85A32] hidden sm:inline">
                    Admin Studio
                  </span>
                </h1>
              </div>
            </div>

            {/* Utility Controls */}
            <div className="flex items-center gap-3 sm:gap-4 shrink-0">
              <a
                href="/"
                className="hidden md:inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-[#A6A39A] hover:text-[#E9E3D5] transition-colors"
              >
                View Site
              </a>
              <span className="text-xs text-[#A6A39A] hidden sm:block truncate max-w-[180px]">{user.email}</span>
              <button
                type="button"
                onClick={() => setShowSignOutConfirm(true)}
                className="flex items-center gap-2 text-[#E9E3D5] hover:text-[#C85A32] transition-colors text-[11px] font-semibold uppercase tracking-[0.14em] bg-[#191917] px-4 py-2 border border-[#F2EFE6]/12 hover:border-[#C85A32] cursor-pointer"
              >
                <LogOut size={13} />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          {/* Primary Admin Tabs */}
          <div className="flex gap-1 sm:gap-6 overflow-x-auto no-scrollbar border-t border-[#F2EFE6]/12/80">
            {[
              { id: 'dashboard', label: 'Stats & Orders', icon: LayoutDashboard },
              { id: 'gallery', label: 'Manage Gallery', icon: ImageIcon },
              { id: 'site', label: 'Site Content', icon: Paintbrush },
              { id: 'admins', label: 'Manage Admins', icon: Users },
              { id: 'popup', label: 'Popup Manager', icon: MessageSquare },
              { id: 'notifications', label: 'Notifications', icon: Bell },
            ].map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`relative flex items-center gap-2 py-3.5 px-3 sm:px-1 text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors whitespace-nowrap cursor-pointer ${
                    active ? 'text-[#F2EFE6]' : 'text-[#A6A39A] hover:text-[#E9E3D5]'
                  }`}
                >
                  <tab.icon size={14} className={active ? 'text-[#C85A32]' : 'opacity-70'} />
                  <span>{tab.label}</span>
                  {active && (
                    <motion.span
                      layoutId="admin-primary-tab-underline"
                      className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#C85A32]"
                      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Main Content Area */}
      <div className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10 pb-24">

        {/* DASHBOARD TAB */}
        {activeTab === 'dashboard' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28 }}
            className="space-y-6"
          >
            <div className="flex flex-wrap justify-between items-end gap-4 pb-2 border-b border-[#F2EFE6]/12">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#C85A32] mb-1">
                  Studio Workspace
                </p>
                <h2 className="text-2xl sm:text-3xl font-display font-medium text-[#F2EFE6]">
                  Analytics &amp; <span className="italic text-[#E9E3D5]">Orders</span>
                </h2>
              </div>
              <p className="text-xs text-[#A6A39A] font-light">
                Manage client commissions and track platform engagement in real time.
              </p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-[#191917] p-6 border border-[#F2EFE6]/12 flex flex-col justify-between">
                <div className="flex items-center justify-between mb-4 text-[#A6A39A]">
                  <span className="text-[10px] uppercase font-semibold tracking-[0.18em]">Total Orders</span>
                  <Truck size={15} className="text-[#C85A32]" />
                </div>
                <div className="text-3xl font-display tabular-nums text-[#F2EFE6]">{stats.totalOrders}</div>
              </div>

              <div className="bg-[#191917] p-6 border border-[#F2EFE6]/12 flex flex-col justify-between">
                <div className="flex items-center justify-between mb-4 text-[#A6A39A]">
                  <span className="text-[10px] uppercase font-semibold tracking-[0.18em]">Inquiries</span>
                  <MessageSquare size={15} className="text-[#C85A32]" />
                </div>
                <div className="text-3xl font-display tabular-nums text-[#F2EFE6]">{stats.totalInquiries}</div>
              </div>

              <div className="bg-[#191917] p-6 border border-[#F2EFE6]/12 flex flex-col justify-between">
                <div className="flex items-center justify-between mb-4 text-[#A6A39A]">
                  <span className="text-[10px] uppercase font-semibold tracking-[0.18em]">Revenue</span>
                  <IndianRupee size={15} className="text-[#C85A32]" />
                </div>
                <div className="text-3xl font-display tabular-nums text-[#E9E3D5]">₹{stats.totalRevenue.toLocaleString()}</div>
              </div>

              <div className="bg-[#191917] p-6 border border-[#F2EFE6]/12 flex flex-col justify-between">
                <div className="flex items-center justify-between mb-4 text-[#A6A39A]">
                  <span className="text-[10px] uppercase font-semibold tracking-[0.18em]">Registered</span>
                  <Users size={15} className="text-[#C85A32]" />
                </div>
                <div className="text-3xl font-display tabular-nums text-[#F2EFE6]">{stats.totalUsers}</div>
              </div>
            </div>

            <div className="bg-[#191917] border border-[#F2EFE6]/12 overflow-hidden shadow-2xl">
              <div className="flex border-b border-[#F2EFE6]/12 bg-[#111110]/60 overflow-x-auto no-scrollbar">
                {['analytics', 'chat', 'orders', 'inquiries', 'web-push', 'users', 'subscribers', 'reviews', 'backup'].map((view) => {
                  const active = dashboardView === view;
                  return (
                    <button
                      key={view}
                      type="button"
                      onClick={() => setDashboardView(view as any)}
                      className={`relative px-5 py-4 text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors whitespace-nowrap cursor-pointer ${
                        active ? 'text-[#F2EFE6]' : 'text-[#A6A39A] hover:text-[#E9E3D5]'
                      }`}
                    >
                      {view}
                      {active && (
                        <motion.span
                          layoutId="admin-subview-underline"
                          className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#C85A32]"
                          transition={{ duration: 0.22 }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="overflow-x-auto overscroll-x-contain">
                {dashboardView === 'analytics' && <AdminAnalytics stats={stats} orders={orders} users={usersList} />}
                  {dashboardView === 'backup' && <AdminBackup />}
                  {dashboardView === 'web-push' && <AdminBroadcast />}
                  
                  {dashboardView === 'chat' && <AdminChat />}
                  {dashboardView === 'inquiries' && <AdminInquiries />}
                  {dashboardView === 'orders' && (() => {
                    const verifyOrders = orders.filter((o) => isPendingVerificationOrder(o));
                    const displayedOrders =
                      orderFilter === 'verify'
                        ? verifyOrders
                        : orderFilter === 'unpaid'
                        ? unpaidOrders
                        : orders;
                    const emptyMessage =
                      orderFilter === 'verify'
                        ? 'No orders waiting for manual verification.'
                        : orderFilter === 'unpaid'
                        ? 'No unpaid or abandoned orders.'
                        : 'No confirmed orders yet.';

                    return (
                  <div>
                    {/* Order Filter Bar */}
                    <div className="px-4 sm:px-6 py-4 border-b border-[#F2EFE6]/12 bg-[#111110]/40 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {[
                          { key: 'active' as const, label: 'Active Orders', count: orders.length },
                          { key: 'verify' as const, label: 'Needs Verification', count: verifyOrders.length },
                          { key: 'unpaid' as const, label: 'Unpaid / Abandoned', count: unpaidOrders.length },
                        ].map((tab) => {
                          const isTabActive = orderFilter === tab.key;
                          return (
                            <button
                              key={tab.key}
                              type="button"
                              onClick={() => {
                                setOrderFilter(tab.key);
                                setConfirmDeleteOrderId(null);
                              }}
                              className={`px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] border transition-colors cursor-pointer ${
                                isTabActive
                                  ? 'bg-[#C85A32] border-[#C85A32] text-[#F2EFE6]'
                                  : 'bg-[#191917] border-[#F2EFE6]/12 text-[#A6A39A] hover:text-[#F2EFE6] hover:border-[#F2EFE6]/30'
                              }`}
                            >
                              {tab.label} <span className="ml-1.5 opacity-80 tabular-nums">({tab.count})</span>
                            </button>
                          );
                        })}
                      </div>
                      {orderFilter === 'unpaid' && unpaidOrders.length > 0 && (
                        <p className="text-[11px] text-[#A6A39A]">
                          Hidden from main totals &amp; revenue. Safe to delete abandoned entries.
                        </p>
                      )}
                    </div>

                    {/* Mobile Order Cards (Compact & Mobile-Friendly) */}
                    <div className="md:hidden p-4 space-y-4">
                      {loading && displayedOrders.length === 0 ? (
                        <div className="p-8 text-center text-[#A6A39A]">Loading orders...</div>
                      ) : displayedOrders.length === 0 ? (
                        <div className="p-8 text-center text-[#A6A39A]">{emptyMessage}</div>
                      ) : (
                        displayedOrders.map((order) => {
                          const isMainAdminOrder = MASTER_ADMINS.includes(order.email?.toLowerCase());
                          return (
                            <div key={order.id} className={`p-4 rounded-2xl border transition-colors ${isMainAdminOrder ? 'bg-[#C85A32]/5 border-[#C85A32]/20' : 'bg-[#111110]/40 border-[#F2EFE6]/12'} space-y-3`}>
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  {isMainAdminOrder && (
                                    <div className="inline-flex items-center gap-1 mb-1.5 px-2 py-0.5 rounded text-[10px] font-bold bg-[#C85A32] text-[#F2EFE6] animate-pulse">
                                      ⭐ PRIORITY ADMIN ORDER
                                    </div>
                                  )}
                                  <div className="text-xs font-mono text-[#C85A32]">{order.orderId || order.id.slice(0,8)}</div>
                                  <div className="text-xs text-[#A6A39A] mt-0.5">{new Date(order.createdAt).toLocaleDateString()} {new Date(order.createdAt).toLocaleTimeString()}</div>
                                </div>
                                <div className="text-right">
                                  <div className="text-sm font-bold text-[#F2EFE6]">₹{order.amount || 0}</div>
                                  {(order.paymentStatus?.includes('Verified') || order.paymentStatus === 'Paid') ? (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-green-400">
                                      <CheckCircle2 size={10} /> Paid Advance
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#C85A32]">
                                      <Clock size={10} /> {order.paymentStatus || 'Pending'}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="pt-2 border-t border-[#F2EFE6]/12 text-xs space-y-1">
                                <div className="font-semibold text-[#F2EFE6]">{order.name}</div>
                                <div className="text-[#A6A39A]">{order.email}</div>
                                {order.phone && <div className="text-[#A6A39A]">{order.phone}</div>}
                              </div>

                              {/* Compact Reference Photo Section - only shown if this order has referencePhotoUrl */}
                              {order.referencePhotoUrl && (
                                <div className="p-2.5 bg-[#191917] border border-[#F2EFE6]/12 rounded-xl flex items-center justify-between gap-3">
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <img 
                                      src={order.referencePhotoUrl} 
                                      alt={`Reference photo for ${order.orderId || order.id}`} 
                                      className="w-11 h-11 rounded-lg object-cover border border-[#F2EFE6]/12 cursor-pointer hover:border-[#C85A32] transition-all shrink-0"
                                      onClick={() => setViewingRefPhoto(order.referencePhotoUrl)}
                                      title="Click to view full reference photo"
                                    />
                                    <div className="min-w-0">
                                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#A6A39A] block">Reference Photo</span>
                                      <span className="text-[11px] text-[#E9E3D5] truncate block">Client reference</span>
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setViewingRefPhoto(order.referencePhotoUrl)}
                                    className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#E9E3D5]/10 hover:bg-[#C85A32] hover:text-[#F2EFE6] text-[#F2EFE6] transition-colors cursor-pointer"
                                  >
                                    <Eye size={13} /> View Photo
                                  </button>
                                </div>
                              )}

                              <div className="pt-2 border-t border-[#F2EFE6]/12 flex items-center justify-between gap-2">
                                <div className="text-xs text-[#A6A39A]">
                                  Status: <span className="text-[#F2EFE6] font-medium">{order.status || 'Payment Submitted'}</span>
                                </div>
                                <button 
                                  onClick={() => setSelectedOrder(order)}
                                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold tracking-widest uppercase bg-[#E9E3D5]/5 border border-[#F2EFE6]/12 hover:bg-[#E9E3D5] hover:text-[#111110] transition-colors"
                                >
                                  <Edit2 size={12} /> Manage
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {/* Desktop Table View */}
                    <table className="hidden md:table w-full text-left border-collapse min-w-[800px]">
                    <thead>
                      <tr className="bg-[#111110]/20 text-xs uppercase tracking-wider text-[#A6A39A] font-semibold border-b border-[#F2EFE6]/12">
                        <th className="p-5 pl-6 whitespace-nowrap">Order Info</th>
                        <th className="p-5 whitespace-nowrap">Customer</th>
                        <th className="p-5 whitespace-nowrap">Status & Payment</th>
                        <th className="p-5 whitespace-nowrap text-right pr-6">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2EFE6]/12">
                      {loading && displayedOrders.length === 0 ? (
                        <tr><td colSpan={4} className="p-8 text-center text-[#A6A39A]">Loading orders...</td></tr>
                      ) : displayedOrders.length === 0 ? (
                        <tr><td colSpan={4} className="p-8 text-center text-[#A6A39A]">{emptyMessage}</td></tr>
                      ) : (
                        displayedOrders.map((order) => {
                          const isMainAdminOrder = MASTER_ADMINS.includes(order.email?.toLowerCase());
                          return (
                          <tr key={order.id} className={`transition-colors group ${isMainAdminOrder ? 'bg-[#C85A32]/5 hover:bg-[#C85A32]/10' : 'hover:bg-[#E9E3D5]/[0.02]'}`}>
                            <td className="p-5 pl-6 align-top">
                              {isMainAdminOrder && (
                                <div className="inline-flex items-center gap-1 mb-2 px-2 py-0.5 rounded text-[10px] font-bold bg-[#C85A32] text-[#F2EFE6] animate-pulse shadow-[0_0_10px_rgba(245,158,11,0.5)]">
                                  ⭐ PRIORITY ADMIN ORDER
                                </div>
                              )}
                              <div className="text-xs font-mono text-[#C85A32] mb-1">{order.orderId || order.id.slice(0,8)}</div>
                              <div className="text-sm text-[#F2EFE6]">{new Date(order.createdAt).toLocaleDateString()} {new Date(order.createdAt).toLocaleTimeString()}</div>
                              {(order.paymentStatus?.includes('Verified') || order.paymentStatus === 'Paid') && (
                                <div className="inline-flex items-center gap-1 mt-2 px-2 py-0.5 rounded text-[10px] font-bold bg-green-500/10 text-green-400 border border-green-500/20">
                                  <CheckCircle2 size={10} /> Paid Advance
                                </div>
                              )}
                              {(order.paymentStatus === 'Payment Submitted' || order.paymentStatus === 'Pending Verification') && (
                                <div className="inline-flex items-center gap-1 mt-2 px-2 py-0.5 rounded text-[10px] font-bold bg-[#C85A32]/10 text-[#C85A32] border border-[#C85A32]/20">
                                  <Clock size={10} /> Needs Verification
                                </div>
                              )}
                            </td>
                            <td className="p-5 align-top">
                              <div className="font-semibold text-sm text-[#F2EFE6]">{order.name}</div>
                              <div className="text-xs text-[#A6A39A]">{order.email}</div>
                              <div className="text-xs text-[#A6A39A]">{order.phone}</div>
                              {order.referencePhotoUrl && (
                                <div className="mt-2.5 p-2 bg-[#111110]/40 border border-[#F2EFE6]/12 rounded-xl inline-flex items-center gap-2.5">
                                  <img 
                                    src={order.referencePhotoUrl} 
                                    alt={`Reference photo for ${order.orderId || order.id}`} 
                                    className="w-10 h-10 rounded-lg object-cover border border-[#F2EFE6]/12 cursor-pointer hover:border-[#C85A32] hover:scale-105 transition-all shrink-0"
                                    onClick={(e) => { e.stopPropagation(); setViewingRefPhoto(order.referencePhotoUrl); }}
                                    title="Click to view full reference photo"
                                  />
                                  <div className="flex flex-col">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#A6A39A]">Reference Photo</span>
                                    <button
                                      type="button"
                                      onClick={(e) => { e.stopPropagation(); setViewingRefPhoto(order.referencePhotoUrl); }}
                                      className="text-[11px] text-[#C85A32] hover:text-[#E9E3D5] hover:underline font-semibold cursor-pointer flex items-center gap-1 mt-0.5"
                                    >
                                      <Eye size={11} /> View Photo
                                    </button>
                                  </div>
                                </div>
                              )}
                            </td>
                            <td className="p-5 align-top">
                              <select 
                                value={order.status} 
                                onChange={(e) => handleUpdateOrder(order.id, 'status', e.target.value)}
                                className="bg-[#111110]/50 border border-[#F2EFE6]/12 text-[#F2EFE6] text-xs rounded-xl py-2 px-3 outline-none focus:border-[#C85A32] appearance-none min-w-[140px] mb-2 block"
                              >
                                <option value="Payment Submitted">Payment Submitted</option>
                                <option value="Pending Payment">Pending Payment</option>
                                <option value="Drafting & Concept">Drafting & Concept</option>
                                <option value="Sketching Phase">Sketching Phase</option>
                                <option value="Painting & Shading">Painting & Shading</option>
                                <option value="Client Review">Client Review</option>
                                <option value="Framing & Packaging">Framing & Packaging</option>
                                <option value="Ready for Dispatch">Ready for Dispatch</option>
                                <option value="Shipped / In Transit">Shipped / In Transit</option>
                                <option value="Delivered">Delivered</option>
                                <option value="Cancelled">Cancelled</option>
                              </select>
                              
                              <select 
                                value={order.paymentStatus || 'Pending Payment'} 
                                onChange={(e) => handleUpdateOrder(order.id, 'paymentStatus', e.target.value)}
                                className={`bg-[#111110]/50 border border-[#F2EFE6]/12 text-xs rounded-xl py-2 px-3 outline-none focus:border-[#C85A32] appearance-none min-w-[140px] block ${(order.paymentStatus === 'Payment Submitted' || order.paymentStatus === 'Pending Verification') ? 'text-[#C85A32] border-[#C85A32]/50' : (order.paymentStatus === 'Verified' || order.paymentStatus === 'Paid') ? 'text-green-400 border-green-500/50' : 'text-[#A6A39A]'}`}
                              >
                                <option value="Pending Payment">Pending Payment</option>
                                <option value="Payment Submitted">Payment Submitted</option>
                                <option value="Pending Verification">Pending Verification</option>
                                <option value="Verified">Verified</option>
                                <option value="Paid">Paid</option>
                                <option value="Failed">Failed</option>
                              </select>
                            </td>
                            <td className="p-5 align-top text-right pr-6">
                              <div className="flex justify-end items-center gap-2 h-full">
                                {confirmDeleteOrderId === order.id ? (
                                  <>
                                    <button
                                      type="button"
                                      disabled={deletingOrderId === order.id}
                                      onClick={() => handleDeleteOrder(order.id)}
                                      className="px-3 py-1.5 rounded-lg text-[10px] font-bold tracking-widest uppercase bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 transition-colors cursor-pointer"
                                    >
                                      {deletingOrderId === order.id ? 'Deleting...' : 'Confirm'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteOrderId(null)}
                                      className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold tracking-widest uppercase bg-[#E9E3D5]/5 border border-[#F2EFE6]/12 text-[#A6A39A] hover:text-[#F2EFE6] transition-colors cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => setSelectedOrder(order)}
                                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold tracking-widest uppercase bg-[#E9E3D5]/5 border border-[#F2EFE6]/12 hover:bg-[#E9E3D5] hover:text-[#111110] transition-colors cursor-pointer"
                                    >
                                      <Edit2 size={14} /> Manage
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteOrderId(order.id)}
                                      title="Delete order"
                                      aria-label={`Delete order ${order.orderId || order.id}`}
                                      className="p-1.5 rounded-lg border border-[#F2EFE6]/12 text-[#A6A39A] hover:text-red-400 hover:border-red-500/40 transition-colors cursor-pointer"
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                        })
                      )}
                    </tbody>
                  </table>
                  </div>
                    );
                  })()}

                  {dashboardView === 'users' && (
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#111110]/20 text-xs uppercase tracking-wider text-[#A6A39A] font-semibold border-b border-[#F2EFE6]/12">
                          <th className="p-5 pl-6 whitespace-nowrap">Name</th>
                          <th className="p-5 whitespace-nowrap">Email</th>
                          <th className="p-5 whitespace-nowrap text-right">Last Login</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F2EFE6]/12">
                        {usersList.length === 0 ? (
                           <tr><td colSpan={3} className="p-8 text-center text-[#A6A39A]">No users found.</td></tr>
                        ) : (
                          usersList.map((u, i) => (
                            <tr key={i} className="hover:bg-[#E9E3D5]/[0.02] transition-colors">
                              <td className="p-5 pl-6 text-sm text-[#F2EFE6] font-semibold">{u.displayName || 'User'}</td>
                              <td className="p-5 text-sm text-[#A6A39A]">{u.email}</td>
                              <td className="p-5 text-sm text-[#A6A39A] text-right">{u.lastLogin ? new Date(u.lastLogin).toLocaleDateString() : 'N/A'}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  )}

                  {dashboardView === 'subscribers' && (
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#111110]/20 text-xs uppercase tracking-wider text-[#A6A39A] font-semibold border-b border-[#F2EFE6]/12">
                          <th className="p-5 pl-6 whitespace-nowrap">Email</th>
                          <th className="p-5 whitespace-nowrap text-right">Subscribed At</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F2EFE6]/12">
                        {subscribers.length === 0 ? (
                           <tr><td colSpan={2} className="p-8 text-center text-[#A6A39A]">No subscribers found.</td></tr>
                        ) : (
                          subscribers.map((s, i) => (
                            <tr key={i} className="hover:bg-[#E9E3D5]/[0.02] transition-colors">
                              <td className="p-5 pl-6 text-sm text-[#F2EFE6]">{s.email}</td>
                              <td className="p-5 text-sm text-[#A6A39A] text-right">{s.createdAt ? new Date(s.createdAt).toLocaleDateString() : 'N/A'}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  )}

                  {dashboardView === 'reviews' && (
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#111110]/20 text-xs uppercase tracking-wider text-[#A6A39A] font-semibold border-b border-[#F2EFE6]/12">
                          <th className="p-5 pl-6 whitespace-nowrap">User</th>
                          <th className="p-5 whitespace-nowrap">Review</th>
                          <th className="p-5 whitespace-nowrap">Status</th>
                          <th className="p-5 whitespace-nowrap text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F2EFE6]/12">
                        {reviews.length === 0 ? (
                           <tr><td colSpan={4} className="p-8 text-center text-[#A6A39A]">No reviews found.</td></tr>
                        ) : (
                          reviews.map((r, i) => (
                            <tr key={i} className="hover:bg-[#E9E3D5]/[0.02] transition-colors">
                              <td className="p-5 pl-6 align-top">
                                <div className="text-sm text-[#F2EFE6]">{r.userName || 'Anonymous'}</div>
                                <div className="text-xs text-[#A6A39A]">{r.createdAt ? new Date(r.createdAt).toLocaleDateString() : ''}</div>
                              </td>
                              <td className="p-5 align-top">
                                <div className="text-sm text-[#E9E3D5] line-clamp-2">{r.comment}</div>
                              </td>
                              <td className="p-5 align-top">
                                <div className="flex flex-wrap gap-2">
                                  <select 
                                    value={r.status?.toLowerCase() === 'approved' ? 'approved' : r.status?.toLowerCase() === 'rejected' ? 'rejected' : 'pending'}
                                    onChange={(e) => updateReviewStatus(r.id, e.target.value)}
                                    className="bg-[#111110]/50 border border-[#F2EFE6]/12 text-xs rounded-lg py-1 px-2 outline-none focus:border-[#C85A32]"
                                  >
                                    <option value="pending">Pending</option>
                                    <option value="approved">Approved</option>
                                    <option value="rejected">Rejected</option>
                                  </select>
                                </div>
                              </td>
                              <td className="p-5 align-top text-right">
                                <button onClick={() => replyReview(r.id)} className="text-[#C85A32] hover:text-[#C85A32] mr-3" title="Reply to review">
                                  Reply
                                </button>
                                <button onClick={() => deleteReview(r.id)} className="text-red-400 hover:text-red-300" title="Delete review">
                                  <Trash2 size={16} />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
          </motion.div>
        )}

        {/* GALLERY TAB */}
        {activeTab === 'gallery' && (
          <motion.div initial={{opacity:0, y: 10}} animate={{opacity:1, y:0}} className="space-y-6">
            <h2 className="text-2xl font-bold">Manage Gallery</h2>
            <div className="bg-[#191917] p-6 rounded-3xl border border-[#F2EFE6]/12">
              <form onSubmit={addGalleryItem} className="space-y-4">
                <input 
                  type="text" 
                  placeholder="Artwork Title" 
                  value={newGalleryItem.title} 
                  onChange={e => setNewGalleryItem({...newGalleryItem, title: e.target.value})}
                  className="w-full bg-[#111110]/50 border border-[#F2EFE6]/12 px-4 py-3 rounded-xl text-[#F2EFE6] outline-none" 
                  required 
                />
                <input 
                  type="file" 
                  accept="image/*" 
                  ref={fileInputRef}
                  onChange={e => e.target.files && setGalleryFile(e.target.files[0])}
                  className="w-full bg-[#111110]/50 border border-[#F2EFE6]/12 px-4 py-3 rounded-xl text-[#F2EFE6] outline-none" 
                />
                <button type="submit" disabled={uploadingGallery} className="w-full bg-[#C85A32] text-[#F2EFE6] font-bold py-3 px-4 rounded-xl hover:bg-[#b24d29] transition-colors">
                  {uploadingGallery ? 'Uploading...' : 'Add to Gallery'}
                </button>
              </form>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {gallery.map(item => (
                <div key={item.id} className="relative group rounded-2xl overflow-hidden aspect-square border border-[#F2EFE6]/12">
                  <img src={item.img} alt={item.title} className="w-full h-full object-cover" />
                  <button onClick={() => removeGalleryItem(item.id)} className="absolute top-2 right-2 p-2 bg-red-500/80 text-[#F2EFE6] rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        
        {/* POPUP MANAGER TAB */}
        {activeTab === 'popup' && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
            <div className="flex justify-between items-end">
              <div>
                <h2 className="text-2xl font-bold">Popup Manager</h2>
                <p className="text-sm text-[#A6A39A]">Configure the global announcement popup for website visitors.</p>
              </div>
            </div>

            <div className="bg-[#191917] p-6 rounded-3xl border border-[#F2EFE6]/12 space-y-6">
              {/* Enable / Disable Toggle */}
              <div className="flex items-center justify-between border-b border-[#F2EFE6]/12 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-[#F2EFE6]">Enable Popup</h3>
                    {isTogglingPopup && (
                      <span className="text-[11px] text-[#C85A32] font-normal flex items-center gap-1">
                        <RefreshCw size={11} className="animate-spin" /> Persisting...
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#A6A39A]">Turn the announcement popup on or off globally for all visitors.</p>
                </div>
                <label className={`relative inline-flex items-center ${(popupLoading || isTogglingPopup) ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}>
                  <input
                    type="checkbox"
                    checked={popupEnabled}
                    disabled={popupLoading || isTogglingPopup}
                    onChange={e => handleTogglePopupEnabled(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-[#242420] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-[#E9E3D5] after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[#E9E3D5] after:border-[#F2EFE6]/12 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#C85A32]"></div>
                </label>
              </div>

              {/* Live Status Summary Card */}
              {(() => {
                const status = getPopupScheduleStatus();
                return (
                  <div className="bg-[#111110]/40 border border-[#F2EFE6]/12 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className={`px-3 py-1 rounded-full text-xs font-bold border ${status.badgeClass} flex items-center gap-1.5`}>
                        <span className="w-2 h-2 rounded-full bg-current animate-pulse"></span>
                        {status.label}
                      </span>
                      <p className="text-xs text-[#A6A39A]">{status.description}</p>
                    </div>
                    <div className="text-xs text-[#A6A39A] flex items-center gap-2 shrink-0">
                      <span className="bg-[#E9E3D5]/5 px-2.5 py-1 rounded-lg border border-[#F2EFE6]/12">
                        {popupFrequency === 'every_visit' ? 'Every visit' : popupFrequency === 'once_per_session' ? 'Once per session' : 'Once per day'}
                      </span>
                      <span className="bg-[#E9E3D5]/5 px-2.5 py-1 rounded-lg border border-[#F2EFE6]/12">
                        {popupMaxShows === 0 ? 'Unlimited shows' : `Max ${popupMaxShows} ${popupMaxShows === 1 ? 'show' : 'shows'}`}
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* Scheduling Section */}
              <div className="space-y-4 border-b border-[#F2EFE6]/12 pb-6">
                <div>
                  <h3 className="font-bold text-[#F2EFE6] text-sm flex items-center gap-2">
                    <Calendar size={16} className="text-[#C85A32]" /> Display Schedule
                  </h3>
                  <p className="text-xs text-[#A6A39A]">Control when the announcement popup is scheduled to run. Both fields are optional.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Start Date & Time */}
                  <div className="bg-[#111110]/50 border border-[#F2EFE6]/12 rounded-2xl p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-[#E9E3D5] flex items-center gap-1.5">
                        <Clock size={13} className="text-[#C85A32]" /> Start Date & Time
                      </label>
                      {popupStartAt && (
                        <button
                          type="button"
                          onClick={() => setPopupStartAt('')}
                          className="text-[11px] text-[#C85A32] hover:text-[#E9E3D5] font-semibold"
                        >
                          Clear (Immediate)
                        </button>
                      )}
                    </div>
                    <input
                      type="datetime-local"
                      value={popupStartAt}
                      onChange={e => setPopupStartAt(e.target.value)}
                      className="w-full bg-[#191917] border border-[#F2EFE6]/12 rounded-xl px-3.5 py-2.5 text-[#F2EFE6] text-sm focus:border-[#C85A32] focus:outline-none [color-scheme:dark]"
                    />
                    <p className="text-[11px] text-[#A6A39A]">
                      {popupStartAt ? `Active from ${new Date(popupStartAt).toLocaleString()}` : 'Optional. Starts immediately if left empty.'}
                    </p>
                  </div>

                  {/* End Date & Time */}
                  <div className="bg-[#111110]/50 border border-[#F2EFE6]/12 rounded-2xl p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-[#E9E3D5] flex items-center gap-1.5">
                        <Clock size={13} className="text-red-400" /> End Date & Time
                      </label>
                      {popupEndAt && (
                        <button
                          type="button"
                          onClick={() => setPopupEndAt('')}
                          className="text-[11px] text-[#C85A32] hover:text-[#E9E3D5] font-semibold"
                        >
                          Clear (No Expiry)
                        </button>
                      )}
                    </div>
                    <input
                      type="datetime-local"
                      value={popupEndAt}
                      onChange={e => setPopupEndAt(e.target.value)}
                      className="w-full bg-[#191917] border border-[#F2EFE6]/12 rounded-xl px-3.5 py-2.5 text-[#F2EFE6] text-sm focus:border-[#C85A32] focus:outline-none [color-scheme:dark]"
                    />
                    <p className="text-[11px] text-[#A6A39A]">
                      {popupEndAt ? `Stops showing after ${new Date(popupEndAt).toLocaleString()}` : 'Optional. Runs continuously with no expiration date if left empty.'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Frequency & Display Limits Section */}
              <div className="space-y-4 border-b border-[#F2EFE6]/12 pb-6">
                <div>
                  <h3 className="font-bold text-[#F2EFE6] text-sm flex items-center gap-2">
                    <RefreshCw size={16} className="text-[#C85A32]" /> Display Frequency & Limits
                  </h3>
                  <p className="text-xs text-[#A6A39A]">Control how frequently and how many times the popup is shown to each individual visitor.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Frequency Option */}
                  <div className="bg-[#111110]/50 border border-[#F2EFE6]/12 rounded-2xl p-4 space-y-2">
                    <label className="text-xs font-semibold text-[#E9E3D5] block">
                      Display Frequency
                    </label>
                    <select
                      value={popupFrequency}
                      onChange={e => setPopupFrequency(e.target.value as any)}
                      className="w-full bg-[#191917] border border-[#F2EFE6]/12 rounded-xl px-3.5 py-2.5 text-[#F2EFE6] text-sm focus:border-[#C85A32] focus:outline-none"
                    >
                      <option value="every_visit">Every visit (Default)</option>
                      <option value="once_per_session">Once per session</option>
                      <option value="once_per_day">Once per day</option>
                    </select>
                    <p className="text-[11px] text-[#A6A39A]">
                      {popupFrequency === 'every_visit' && 'Displays on every page load/visit (unless max show count is reached).'}
                      {popupFrequency === 'once_per_session' && 'Displays only once per browser tab session.'}
                      {popupFrequency === 'once_per_day' && 'Displays once every 24 hours per visitor browser.'}
                    </p>
                  </div>

                  {/* Maximum Show Count */}
                  <div className="bg-[#111110]/50 border border-[#F2EFE6]/12 rounded-2xl p-4 space-y-2">
                    <label className="text-xs font-semibold text-[#E9E3D5] block">
                      Maximum Show Count
                    </label>
                    <select
                      value={popupMaxShows}
                      onChange={e => setPopupMaxShows(Number(e.target.value))}
                      className="w-full bg-[#191917] border border-[#F2EFE6]/12 rounded-xl px-3.5 py-2.5 text-[#F2EFE6] text-sm focus:border-[#C85A32] focus:outline-none"
                    >
                      <option value={0}>Unlimited (Default)</option>
                      <option value={1}>1 time</option>
                      <option value={2}>2 times</option>
                      <option value={3}>3 times</option>
                      <option value={5}>5 times</option>
                      <option value={10}>10 times</option>
                    </select>
                    <p className="text-[11px] text-[#A6A39A]">
                      {popupMaxShows === 0 ? 'No limit on the total number of times a visitor sees this popup.' : `Stops showing completely after a user has viewed it ${popupMaxShows} ${popupMaxShows === 1 ? 'time' : 'times'}.`}
                    </p>
                  </div>
                </div>
              </div>

              {/* Popup Image Section */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-[#F2EFE6] text-sm">Popup Image</h3>
                    <p className="text-xs text-[#A6A39A]">Select an image to display inside the announcement popup modal.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {selectedPopupFile && (
                      <button
                        type="button"
                        onClick={cancelSelectedPopupFile}
                        className="text-xs text-[#A6A39A] hover:text-[#F2EFE6] px-2.5 py-1 rounded-lg bg-[#111110] transition-colors"
                      >
                        Cancel New File
                      </button>
                    )}
                    {getActivePopupDisplayUrl() && (
                      <button
                        type="button"
                        onClick={removePopupImage}
                        className="text-xs text-red-400 hover:text-red-300 px-2.5 py-1 rounded-lg bg-red-500/10 transition-colors flex items-center gap-1 font-semibold"
                      >
                        <Trash2 size={13} /> Remove Image
                      </button>
                    )}
                  </div>
                </div>

                {getActivePopupDisplayUrl() ? (
                  <div className="relative w-full h-64 bg-[#111110] rounded-2xl overflow-hidden border border-[#F2EFE6]/12 flex items-center justify-center p-3 group">
                    <img
                      src={getActivePopupDisplayUrl()}
                      alt="Popup Preview"
                      className="max-w-full max-h-full object-contain rounded-lg"
                    />
                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between px-3.5 py-2 bg-[#111110]/80 backdrop-blur-md rounded-xl text-xs text-[#E9E3D5] border border-[#F2EFE6]/12">
                      <span className="truncate">
                        {selectedPopupFile ? (
                          <span className="text-[#C85A32] font-semibold">
                            New file: {selectedPopupFile.name} (Uploads on Save)
                          </span>
                        ) : (
                          <span className="text-green-400 font-semibold">Current Saved Image</span>
                        )}
                      </span>
                      <label className="text-[#C85A32] hover:text-[#E9E3D5] cursor-pointer font-bold shrink-0 ml-2">
                        Replace Image
                        <input
                          ref={popupFileInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/jpg"
                          onChange={handlePopupImageFileSelection}
                          disabled={isSavingPopup || isUploadingPopup}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                ) : (
                  <div className="w-full h-56 bg-[#111110] border border-[#F2EFE6]/12 rounded-2xl px-4 py-3 text-sm text-[#A6A39A] relative flex items-center justify-center hover:border-[#C85A32]/50 transition-colors border-dashed">
                    <input
                      ref={popupFileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/jpg"
                      onChange={handlePopupImageFileSelection}
                      disabled={isSavingPopup || isUploadingPopup}
                      className="absolute inset-0 opacity-0 cursor-pointer disabled:cursor-not-allowed"
                    />
                    <div className="flex flex-col items-center gap-2 pointer-events-none text-center px-4">
                      <ImageIcon size={32} className="text-[#A6A39A]" />
                      <span className="text-sm font-semibold text-[#E9E3D5]">
                        Click or drag an image here to upload
                      </span>
                      <span className="text-xs text-[#A6A39A]">
                        Supports JPG, PNG, WebP up to 15MB
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Upload Progress Bar if Uploading */}
              {isUploadingPopup && (
                <div className="rounded-2xl bg-[#111110]/60 border border-[#C85A32]/20 p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs text-[#C85A32] font-semibold">
                    <span className="flex items-center gap-2">
                      <RefreshCw size={14} className="animate-spin" /> Uploading image to Cloudinary...
                    </span>
                    <span>{popupUploadProgress}%</span>
                  </div>
                  <div className="w-full bg-[#111110] rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-[#C85A32] h-full rounded-full transition-all duration-200"
                      style={{ width: `${popupUploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Feedback Alert Banner */}
              {popupFeedback && (
                <div
                  className={`p-4 rounded-2xl text-xs font-semibold flex items-center gap-2.5 ${
                    popupFeedback.type === 'success'
                      ? 'bg-green-500/10 border border-green-500/30 text-green-400'
                      : 'bg-red-500/10 border border-red-500/30 text-red-400'
                  }`}
                >
                  {popupFeedback.type === 'success' ? (
                    <CheckCircle2 size={16} className="shrink-0" />
                  ) : (
                    <AlertCircle size={16} className="shrink-0" />
                  )}
                  <span>{popupFeedback.message}</span>
                </div>
              )}

              {/* Actions: Save & Preview */}
              <div className="pt-4 border-t border-[#F2EFE6]/12 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={executeSavePopup}
                  disabled={isSavingPopup || isUploadingPopup}
                  className="bg-[#C85A32] text-[#F2EFE6] font-bold py-3 px-6 rounded-xl hover:bg-[#b24d29] transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSavingPopup || isUploadingPopup ? (
                    <>
                      <RefreshCw className="animate-spin" size={16} />
                      <span>{isUploadingPopup ? 'Uploading...' : 'Saving...'}</span>
                    </>
                  ) : (
                    <>
                      <Save size={16} />
                      <span>Save Popup Config</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setShowPopupPreview(true)}
                  className="bg-[#111110] text-[#F2EFE6] font-bold py-3 px-6 rounded-xl hover:bg-[#242420] transition-colors flex items-center gap-2"
                >
                  <Eye size={16} /> Preview Modal
                </button>
              </div>
            </div>

            {/* Popup Full Preview Modal */}
            {showPopupPreview && typeof document !== 'undefined' && createPortal(
              <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#111110]/80 backdrop-blur-sm">
                <div className="relative max-w-md md:max-w-xl w-full flex flex-col items-center justify-center rounded-3xl overflow-hidden shadow-2xl bg-[#111110] border border-[#F2EFE6]/12">
                  <button
                    onClick={() => setShowPopupPreview(false)}
                    className="absolute top-4 right-4 z-10 p-2 bg-[#111110]/60 hover:bg-[#111110]/80 text-[#F2EFE6] rounded-full transition-colors backdrop-blur-md"
                  >
                    <X size={20} />
                  </button>
                  {getActivePopupDisplayUrl() ? (
                    <img
                      src={getActivePopupDisplayUrl()}
                      alt="Announcement Preview"
                      className="w-full object-contain max-h-[85vh] bg-[#111110]"
                    />
                  ) : (
                    <div className="w-full h-64 bg-[#191917] flex items-center justify-center text-[#A6A39A]">
                      No image configured
                    </div>
                  )}
                </div>
              </div>,
              document.body
            )}
          </motion.div>
        )}

        {/* SITE CONTENT TAB */}
        {activeTab === 'site' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="max-w-4xl mx-auto space-y-6">
            <div className="bg-[#191917] border border-[#F2EFE6]/12 rounded-2xl p-6 sm:p-8 shadow-xl space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#F2EFE6]/12 pb-5">
                <div>
                  <h2 className="text-xl font-bold flex items-center gap-2">
                    <Paintbrush className="text-[#C85A32]" size={20} /> Site Content &amp; Announcement
                  </h2>
                  <p className="text-xs text-[#A6A39A] mt-1">
                    Update homepage hero copy, about section, and top announcement banner in real time.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={saveSiteConfig}
                  disabled={savingSite}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#C85A32] hover:bg-[#b24d29] text-[#F2EFE6] font-bold text-sm transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {savingSite ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                  {savingSite ? 'Saving...' : 'Save Site Content'}
                </button>
              </div>

              <div className="space-y-5">
                <div className="p-4 bg-[#111110]/40 border border-[#F2EFE6]/12 rounded-2xl space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h3 className="text-sm font-bold text-[#F2EFE6]">Top Announcement Banner</h3>
                      <p className="text-xs text-[#A6A39A]">Show or hide the top banner across the website.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLocalSiteConfig(prev => ({ ...prev, announcementVisible: !prev.announcementVisible }))}
                      className={`px-4 py-2 rounded-full text-xs font-bold transition-colors ${
                        localSiteConfig.announcementVisible
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                          : 'bg-[#111110] text-[#A6A39A] border border-[#F2EFE6]/12'
                      }`}
                    >
                      {localSiteConfig.announcementVisible ? 'Visible (ON)' : 'Hidden (OFF)'}
                    </button>
                  </div>
                  <input
                    type="text"
                    value={localSiteConfig.announcementBanner}
                    onChange={(e) => setLocalSiteConfig(prev => ({ ...prev, announcementBanner: e.target.value }))}
                    placeholder="Announcement text..."
                    className="w-full bg-[#111110] border border-[#F2EFE6]/12 rounded-xl px-4 py-3 text-sm text-[#F2EFE6] focus:border-[#C85A32] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#A6A39A] mb-2">Hero Headline</label>
                  <textarea
                    rows={2}
                    value={localSiteConfig.heroTitle}
                    onChange={(e) => setLocalSiteConfig(prev => ({ ...prev, heroTitle: e.target.value }))}
                    placeholder="Immortalize Your Memories on Canvas"
                    className="w-full bg-[#111110] border border-[#F2EFE6]/12 rounded-xl px-4 py-3 text-sm text-[#F2EFE6] focus:border-[#C85A32] outline-none resize-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#A6A39A] mb-2">Hero Subtitle</label>
                  <textarea
                    rows={3}
                    value={localSiteConfig.heroSubtitle}
                    onChange={(e) => setLocalSiteConfig(prev => ({ ...prev, heroSubtitle: e.target.value }))}
                    placeholder="Hero description..."
                    className="w-full bg-[#111110] border border-[#F2EFE6]/12 rounded-xl px-4 py-3 text-sm text-[#F2EFE6] focus:border-[#C85A32] outline-none resize-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#A6A39A] mb-2">About Studio Bio</label>
                  <textarea
                    rows={4}
                    value={localSiteConfig.aboutText}
                    onChange={(e) => setLocalSiteConfig(prev => ({ ...prev, aboutText: e.target.value }))}
                    placeholder="About Laxmi Artworks..."
                    className="w-full bg-[#111110] border border-[#F2EFE6]/12 rounded-xl px-4 py-3 text-sm text-[#F2EFE6] focus:border-[#C85A32] outline-none resize-none"
                  />
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* ADMINS TAB */}
        {activeTab === 'admins' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="max-w-4xl mx-auto space-y-6">
            <div className="bg-[#191917] border border-[#F2EFE6]/12 rounded-2xl p-6 shadow-xl space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h2 className="text-xl font-bold flex items-center gap-2"><Users className="text-[#C85A32]" /> Authorized Personnel</h2>
                <span className="text-xs text-[#A6A39A]">{adminsList.length} stored admin record(s)</span>
              </div>

              {isOwner && (
                <form onSubmit={addAdmin} className="flex flex-col sm:flex-row gap-3 p-4 bg-[#111110]/50 border border-[#F2EFE6]/12 rounded-xl">
                  <input
                    type="email"
                    required
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="Enter admin Gmail / email address..."
                    className="flex-1 bg-[#111110] border border-[#F2EFE6]/12 rounded-xl px-4 py-2.5 text-sm text-[#F2EFE6] focus:border-[#C85A32] outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#C85A32] hover:bg-[#b24d29] text-[#F2EFE6] font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    <Plus size={15} /> Add Admin
                  </button>
                </form>
              )}

              {loadingAdmins ? (
                <div className="flex justify-center p-8"><Loader2 className="animate-spin text-[#C85A32] w-8 h-8" /></div>
              ) : adminsList.length === 0 ? (
                <div className="p-6 text-center text-sm text-[#A6A39A] border border-dashed border-[#F2EFE6]/12 rounded-xl">
                  No additional admins configured yet. Master admins always have access.
                </div>
              ) : (
                <div className="space-y-4">
                  {adminsList.map((a: any) => (
                    <div key={a.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-[#111110] rounded-xl border border-[#F2EFE6]/12 gap-4">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-[#C85A32]/20 flex items-center justify-center border border-[#C85A32]/30 text-[#C85A32]">
                           <Shield size={18} />
                        </div>
                        <div>
                          <p className="font-bold text-[#F2EFE6]">{a.email || a.id}</p>
                          <p className="text-xs text-[#A6A39A] capitalize">{a.role} Access</p>
                        </div>
                      </div>
                      
                      {isOwner && (a.email || a.id)?.toLowerCase() !== user?.email?.toLowerCase() && (
                        <div className="flex items-center gap-2">
                          <select 
                            value={a.role}
                            onChange={(e) => updateAdminRole(a.id, e.target.value)}
                            className="bg-[#111110] border border-[#F2EFE6]/12 rounded-lg px-3 py-2 text-sm text-[#F2EFE6] focus:border-[#C85A32] outline-none"
                          >
                            <option value="admin">Admin</option>
                            <option value="viewer">Viewer</option>
                          </select>
                          {!MASTER_ADMINS.includes((a.email || a.id || '').toLowerCase()) && (
                            <button
                              type="button"
                              onClick={() => removeAdmin(a.id)}
                              className="p-2 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/20 transition-colors"
                              title="Remove Admin"
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* NOTIFICATION MANAGER TAB */}
        {activeTab === 'notifications' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <AdminNotificationManager 
              onOpenDiagnostics={() => {
                setActiveTab('dashboard');
                setDashboardView('web-push' as any);
              }}
              adminEmail={user?.email || 'admin'}
            />
          </motion.div>
        )}
      </div>

      {/* GLOBAL ORDER DETAIL MODAL */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {selectedOrder && (
            <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-[#111110]/80 backdrop-blur-sm overflow-y-auto">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }} 
              animate={{ opacity: 1, scale: 1 }} 
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-[#191917] border border-[#F2EFE6]/12 rounded-2xl max-w-2xl w-full my-8 shadow-2xl"
            >
              <div className="p-6 border-b border-[#F2EFE6]/12 flex justify-between items-center sticky top-0 bg-[#191917]/90 backdrop-blur-md rounded-t-2xl z-10">
                <h3 className="text-xl font-bold flex items-center gap-2">
                  Order Details
                </h3>
                <button onClick={() => { setSelectedOrder(null); setEditingId(null); }} className="p-2 hover:bg-[#E9E3D5]/10 rounded-full transition-colors">
                  <X size={20} />
                </button>
              </div>
              
              <div className="p-6 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="text-sm font-bold text-[#A6A39A] mb-2 uppercase tracking-wider">Customer</h4>
                    <div className="space-y-1">
                      <p className="font-medium text-lg">{selectedOrder.name}</p>
                      <p className="text-[#E9E3D5]">{selectedOrder.email}</p>
                      <p className="text-[#E9E3D5]">{selectedOrder.phone}</p>
                    </div>
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-[#A6A39A] mb-2 uppercase tracking-wider">Order Info</h4>
                    <div className="space-y-1">
                      <p className="font-mono text-[#C85A32] text-sm">ID: {selectedOrder.orderId || selectedOrder.id}</p>
                      <p className="text-[#E9E3D5]">Date: {new Date(selectedOrder.createdAt).toLocaleString()}</p>
                      <p className="text-[#E9E3D5] font-medium">Amount: ₹{selectedOrder.amount}</p>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="text-sm font-bold text-[#A6A39A] mb-2 uppercase tracking-wider">Artwork Details</h4>
                  <div className="bg-[#111110] p-4 rounded-xl border border-[#F2EFE6]/12 grid grid-cols-2 gap-4 text-sm">
                    <div><span className="text-[#A6A39A] block mb-1">Subject:</span> {selectedOrder.subject || selectedOrder.artCode || 'Custom Commission'}</div>
                    <div><span className="text-[#A6A39A] block mb-1">Size:</span> {selectedOrder.size || 'Custom Size'}</div>
                    <div><span className="text-[#A6A39A] block mb-1">Medium:</span> {selectedOrder.medium || 'Handmade Artwork'}</div>
                    <div><span className="text-[#A6A39A] block mb-1">Framing:</span> {selectedOrder.framing || 'Standard'}</div>
                    {selectedOrder.message && (
                      <div className="col-span-2 pt-2 border-t border-[#F2EFE6]/12">
                        <span className="text-[#A6A39A] block mb-1">Client Vision / Specifications:</span>
                        <p className="text-[#E9E3D5] whitespace-pre-wrap">{selectedOrder.message}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Reference Photo Section (Only shown when that particular order has referencePhotoUrl) */}
                {selectedOrder.referencePhotoUrl && (
                  <div id="admin-reference-photo-section">
                    <h4 className="text-sm font-bold text-[#A6A39A] mb-2 uppercase tracking-wider">Reference Photo</h4>
                    <div className="bg-[#111110] p-4 rounded-xl border border-[#F2EFE6]/12 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-4 min-w-0">
                        <img 
                          src={selectedOrder.referencePhotoUrl} 
                          alt={`Reference for order ${selectedOrder.orderId || selectedOrder.id}`} 
                          className="w-16 h-16 object-cover rounded-lg border border-[#F2EFE6]/12 cursor-pointer hover:opacity-85 hover:border-[#C85A32] transition-all shrink-0"
                          onClick={() => setViewingRefPhoto(selectedOrder.referencePhotoUrl)}
                          title="Click for full view"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#F2EFE6] truncate">Client Reference Artwork</p>
                          <p className="text-[11px] text-[#A6A39A] mt-0.5">Uploaded during commission enquiry</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                        <button 
                          type="button"
                          id="btn-admin-view-ref-full"
                          onClick={() => setViewingRefPhoto(selectedOrder.referencePhotoUrl)}
                          className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#E9E3D5]/10 hover:bg-[#C85A32] hover:text-[#F2EFE6] text-[#F2EFE6] transition-colors cursor-pointer"
                        >
                          <Eye size={14} /> Full View
                        </button>
                        <a 
                          href={selectedOrder.referencePhotoUrl} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center p-2 rounded-lg text-[#A6A39A] hover:text-[#F2EFE6] hover:bg-[#E9E3D5]/10 transition-colors"
                          title="Open original image in new tab"
                        >
                          <ExternalLink size={16} />
                        </a>
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  <h4 className="text-sm font-bold text-[#A6A39A] mb-2 uppercase tracking-wider">Shipping Address</h4>
                  <div className="bg-[#111110] p-4 rounded-xl border border-[#F2EFE6]/12 text-sm text-[#E9E3D5] leading-relaxed whitespace-pre-wrap">
                    {selectedOrder.address || 'Not provided'}
                  </div>
                </div>

                {editingId === selectedOrder.id ? (
                  <div className="bg-[#C85A32]/5 border border-[#C85A32]/20 p-4 rounded-xl space-y-4">
                    <h4 className="font-bold text-[#C85A32] flex items-center gap-2">
                      <Edit2 size={16} /> Edit Order Status
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs text-[#A6A39A] mb-1 block">Order Status</label>
                        <select 
                          value={editForm.status || 'Payment Submitted'} 
                          onChange={(e) => setEditForm({...editForm, status: e.target.value})}

                          className="w-full bg-[#111110] border border-[#F2EFE6]/12 rounded-xl px-4 py-3 text-sm focus:border-[#C85A32] outline-none"
                        >
                          <option value="Payment Submitted">Payment Submitted</option>
                          <option value="Pending Payment">Pending Payment</option>
                          <option value="Drafting & Concept">Drafting & Concept</option>
                          <option value="Sketching Phase">Sketching Phase</option>
                          <option value="Painting & Shading">Painting & Shading</option>
                          <option value="Client Review">Client Review</option>
                          <option value="Framing & Packaging">Framing & Packaging</option>
                          <option value="Ready for Dispatch">Ready for Dispatch</option>
                          <option value="Shipped / In Transit">Shipped / In Transit</option>
                          <option value="Delivered">Delivered</option>
                          <option value="Cancelled">Cancelled</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-xs text-[#A6A39A] mb-1 block">Payment Status</label>
                        <select 
                          value={editForm.paymentStatus || 'Pending Payment'} 
                          onChange={(e) => setEditForm({...editForm, paymentStatus: e.target.value})}
                          className="w-full bg-[#111110] border border-[#F2EFE6]/12 rounded-xl px-4 py-3 text-sm focus:border-[#C85A32] outline-none"
                        >
                          <option value="Pending Payment">Pending Payment</option>
                          <option value="Payment Submitted">Payment Submitted</option>
                          <option value="Pending Verification">Pending Verification</option>
                          <option value="Verified">Verified</option>
                          <option value="Paid">Paid</option>
                          <option value="Failed">Failed</option>
                        </select>
                      </div>
                      
                      <div>
                        <label className="text-xs text-[#A6A39A] mb-1 block">Courier Partner</label>
                        <select 
                          value={editForm.courierPartner || ''} 
                          onChange={(e) => setEditForm({...editForm, courierPartner: e.target.value})}
                          className="w-full bg-[#111110] border border-[#F2EFE6]/12 rounded-xl px-4 py-3 text-sm focus:border-[#C85A32] outline-none"
                        >
                          <option value="">Select Courier...</option>
                          <option value="Delhivery">Delhivery</option>
                          <option value="Blue Dart">Blue Dart</option>
                          <option value="DTDC">DTDC</option>
                          <option value="XpressBees">XpressBees</option>
                          <option value="Ecom Express">Ecom Express</option>
                          <option value="India Post">India Post</option>
                          <option value="Shadowfax">Shadowfax</option>
                          <option value="DHL">DHL</option>
                          <option value="FedEx">FedEx</option>
                          <option value="Amazon Shipping">Amazon Shipping</option>
                          <option value="Other">Other</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-xs text-[#A6A39A] mb-1 block">Tracking ID (Optional)</label>
                        <input 
                          type="text" 
                          placeholder="AWB or Tracking Number"
                          value={editForm.trackingId || ''} 
                          onChange={(e) => setEditForm({...editForm, trackingId: e.target.value})}
                          className="w-full bg-[#111110] border border-[#F2EFE6]/12 rounded-xl px-4 py-3 text-sm focus:border-[#C85A32] outline-none"
                        />
                      </div>

                    </div>
                    <div className="flex gap-3 pt-4">
                      <button onClick={() => saveFullEdit(selectedOrder.id)} className="flex-1 bg-[#C85A32] text-[#F2EFE6] font-bold py-3 rounded-xl hover:bg-[#b24d29]">Save Changes</button>
                      <button onClick={() => setEditingId(null)} className="flex-1 bg-[#E9E3D5]/5 text-[#F2EFE6] font-bold py-3 rounded-xl hover:bg-[#E9E3D5]/10">Cancel</button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 pt-4 border-t border-[#F2EFE6]/12">
                    {invoiceStatus && (
                      <div className={`p-3.5 rounded-xl text-xs font-medium flex items-center gap-2.5 ${
                        invoiceStatus.type === 'success' 
                          ? 'bg-green-500/10 border border-green-500/30 text-green-400'
                          : invoiceStatus.type === 'error'
                          ? 'bg-red-500/10 border border-red-500/30 text-red-400'
                          : 'bg-[#C85A32]/10 border border-[#C85A32]/30 text-[#E9E3D5]'
                      }`}>
                        {invoiceStatus.type === 'success' && <CheckCircle2 size={16} className="shrink-0 text-green-400" />}
                        {invoiceStatus.type === 'error' && <AlertCircle size={16} className="shrink-0 text-red-400" />}
                        {invoiceStatus.type === 'info' && <Loader2 size={16} className="shrink-0 animate-spin text-[#C85A32]" />}
                        <span className="flex-1 leading-relaxed">{invoiceStatus.text}</span>
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row justify-between gap-3">
                      <div className="flex flex-wrap gap-3">
                        <button 
                          type="button"
                          onClick={() => generateInvoice(selectedOrder, 'download')} 
                          className="flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold bg-[#C85A32] text-[#F2EFE6] hover:bg-[#b24d29] cursor-pointer transition-colors"
                        >
                          <Download size={16} /> Generate Invoice
                        </button>
                        <button 
                          type="button"
                          disabled={sendingInvoiceOrderId === selectedOrder.id || !!sendingInvoiceOrderId}
                          onClick={() => handleSendInvoice(selectedOrder)}
                          className="flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold bg-[#111110] text-[#C85A32] border border-[#C85A32]/30 hover:bg-[#242420] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
                        >
                          {sendingInvoiceOrderId === selectedOrder.id ? (
                            <>
                              <Loader2 size={16} className="animate-spin" /> Sending...
                            </>
                          ) : (
                            <>
                              <Mail size={16} /> Send Invoice
                            </>
                          )}
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {confirmDeleteOrderId === selectedOrder.id ? (
                          <>
                            <button
                              type="button"
                              disabled={deletingOrderId === selectedOrder.id}
                              onClick={() => handleDeleteOrder(selectedOrder.id)}
                              className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.14em] bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer transition-colors"
                            >
                              {deletingOrderId === selectedOrder.id ? 'Deleting...' : 'Confirm Delete'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteOrderId(null)}
                              className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.14em] border border-[#F2EFE6]/12 text-[#A6A39A] hover:text-[#F2EFE6] cursor-pointer transition-colors"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteOrderId(selectedOrder.id)}
                            className="flex items-center gap-2 px-4 py-3 text-xs font-semibold uppercase tracking-[0.14em] border border-red-500/30 text-red-400 hover:bg-red-500/10 cursor-pointer transition-colors"
                          >
                            <Trash2 size={15} /> Delete
                          </button>
                        )}
                        <button 
                          type="button"
                          onClick={() => { setEditingId(selectedOrder.id); setEditForm(selectedOrder); }} 
                          className="flex items-center gap-2 px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] bg-[#E9E3D5] text-[#111110] hover:bg-[#F2EFE6] cursor-pointer transition-colors"
                        >
                          <Edit2 size={16} /> Edit Order
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
          )}
        </AnimatePresence>,
        document.body
      )}
                
      <AnimatePresence>
        {saveSuccessMessage && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-6 right-6 z-[250] bg-[#191917] border border-[#F2EFE6]/12 text-[#F2EFE6] px-6 py-4 rounded-xl shadow-2xl flex items-center gap-3"
          >
            {saveSuccessMessage}
          </motion.div>
        )}
      </AnimatePresence>
      
      {showSignOutConfirm && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#111110]/80 backdrop-blur-sm">
          <div className="bg-[#191917] border border-[#F2EFE6]/12 p-6 rounded-2xl max-w-sm w-full shadow-2xl text-center">
            <LogOut className="w-12 h-12 text-[#C85A32] mx-auto mb-4" />
            <h3 className="text-xl font-bold text-[#F2EFE6] mb-2">Sign Out</h3>
            <p className="text-[#A6A39A] text-sm mb-6">Are you sure you want to sign out of the Admin Workspace?</p>
            <div className="flex gap-3">
              <button 
                onClick={() => setShowSignOutConfirm(false)}
                className="flex-1 bg-[#111110] text-[#F2EFE6] font-bold py-3 px-4 rounded-xl hover:bg-[#242420] transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={() => { setShowSignOutConfirm(false); logout(); }}
                className="flex-1 bg-red-500 text-[#F2EFE6] font-bold py-3 px-4 rounded-xl hover:bg-red-400 transition-colors"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* FULL REFERENCE PHOTO LIGHTBOX */}
      {typeof document !== 'undefined' && viewingRefPhoto && createPortal(
        <div 
          className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-[#111110]/95 backdrop-blur-md animate-in fade-in duration-200"
          onClick={() => setViewingRefPhoto(null)}
        >
          <div 
            className="relative max-w-5xl max-h-[90vh] flex flex-col items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="absolute -top-12 right-0 flex items-center gap-2 z-10">
              <a
                href={viewingRefPhoto}
                target="_blank"
                rel="noopener noreferrer"
                className="py-1.5 px-3 rounded-full bg-[#111110]/80 hover:bg-[#E9E3D5]/20 text-[#F2EFE6] transition-colors border border-[#F2EFE6]/12 inline-flex items-center gap-1.5 text-xs font-medium"
                title="Open original in new tab"
              >
                <ExternalLink size={14} /> Open Original
              </a>
              <button 
                type="button"
                onClick={() => setViewingRefPhoto(null)} 
                className="p-1.5 rounded-full bg-[#111110]/80 hover:bg-[#E9E3D5]/20 text-[#F2EFE6] transition-colors border border-[#F2EFE6]/12 cursor-pointer"
                title="Close lightbox"
              >
                <X size={18} />
              </button>
            </div>
            <img 
              src={viewingRefPhoto} 
              alt="Full Reference" 
              className="max-h-[82vh] max-w-full object-contain rounded-2xl border border-[#F2EFE6]/12 shadow-2xl" 
            />
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
