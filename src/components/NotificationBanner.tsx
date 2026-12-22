import { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { Bell, CheckCircle2, AlertCircle, RefreshCw, X } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { requestFCMToken, FCMRegistrationResult } from '../lib/fcm';

export default function NotificationBanner() {
  const { user } = useAuth();
  const location = useLocation();
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const [isVisible, setIsVisible] = useState(false);
  const [isEnabling, setIsEnabling] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  const mountedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;

    if (typeof window === 'undefined' || !('Notification' in window)) {
      console.log('[FCM] Notification.permission = unsupported');
      console.log('[FCM] Notification prompt rendered = NO (unsupported)');
      return;
    }

    const currentPerm = Notification.permission;
    setPermission(currentPerm);
    console.log(`[FCM] Notification.permission = ${currentPerm}`);

    const isAdminRoute =
      location.pathname.startsWith('/secret-admin') || location.pathname.startsWith('/admin');

    // 1. Manual trigger listener
    const handleOpenModal = () => {
      console.log('[FCM] Notification prompt rendered = YES (manual trigger)');
      setIsVisible(true);
      setStatus(null);
    };
    window.addEventListener('open-notification-modal', handleOpenModal);

    // 2. If already granted, silently sync token in background and NEVER show prompt
    if (currentPerm === 'granted') {
      console.log('[FCM] Notification prompt rendered = NO (already granted)');
      setIsVisible(false);
      const uId = user?.uid || 'guest_' + (localStorage.getItem('laxmi_guest_id') || Math.random().toString(36).substring(2, 9));
      if (!localStorage.getItem('laxmi_guest_id')) localStorage.setItem('laxmi_guest_id', uId);
      requestFCMToken(uId, user?.email || 'guest@laxmiartworks.local').catch(() => {});
      return () => {
        window.removeEventListener('open-notification-modal', handleOpenModal);
      };
    }

    // 3. If denied, do not show prompt automatically
    if (currentPerm === 'denied') {
      console.log('[FCM] Notification prompt rendered = NO (permission denied)');
      setIsVisible(false);
      return () => {
        window.removeEventListener('open-notification-modal', handleOpenModal);
      };
    }

    // 4. If default & on user website, show prompt
    if (currentPerm === 'default' && !isAdminRoute) {
      const isDismissed = sessionStorage.getItem('fcm_prompt_closed') === 'true';
      if (!isDismissed) {
        const timer = setTimeout(() => {
          if (mountedRef.current && Notification.permission === 'default') {
            console.log('[FCM] Notification prompt rendered = YES');
            setIsVisible(true);
          }
        }, 500);
        return () => {
          clearTimeout(timer);
          window.removeEventListener('open-notification-modal', handleOpenModal);
        };
      } else {
        console.log('[FCM] Notification prompt rendered = NO (dismissed in session)');
      }
    }

    return () => {
      mountedRef.current = false;
      window.removeEventListener('open-notification-modal', handleOpenModal);
    };
  }, [user, location.pathname]);

  const handleEnable = async () => {
    console.log('[FCM] Enable button clicked');
    setIsEnabling(true);
    setStatus(null);

    if (typeof window === 'undefined' || !('Notification' in window)) {
      setIsEnabling(false);
      console.log('[FCM] Final status = FAILED (Notifications unsupported)');
      setStatus({
        type: 'error',
        message: 'Web Push Notifications are not supported in this browser.'
      });
      return;
    }

    // Check current browser permission state first
    let currentPerm: NotificationPermission = Notification.permission;
    if (currentPerm === 'denied') {
      setIsEnabling(false);
      setPermission('denied');
      setStatus({
        type: 'error',
        message: 'Notifications are blocked in your browser settings. Please click the lock or site settings icon in your address bar to allow notifications.'
      });
      return;
    }

    // Only request permission if not already granted
    let requestedPerm: NotificationPermission = currentPerm;
    if (requestedPerm !== 'granted') {
      console.log('[FCM] Calling Notification.requestPermission() on user gesture');
      try {
        requestedPerm = await Notification.requestPermission();
        console.log(`[FCM] Permission result = ${requestedPerm}`);
      } catch (permErr: any) {
        console.error('[FCM] Permission request error:', permErr);
        requestedPerm = Notification.permission;
        console.log(`[FCM] Permission result = ${requestedPerm}`);
      }
    } else {
      console.log('[FCM] Notification permission already granted, skipping requestPermission prompt');
    }

    setPermission(requestedPerm);

    if (requestedPerm !== 'granted') {
      setIsEnabling(false);
      if (requestedPerm === 'denied') {
        setStatus({
          type: 'error',
          message: 'Notifications are blocked in your browser settings. Please click the lock or site settings icon in your address bar to allow notifications.'
        });
      } else {
        setStatus({
          type: 'error',
          message: 'Notification permission was not granted. Please click Enable to try again.'
        });
      }
      return;
    }

    // Permission is granted -> Proceed to Service Worker & Token generation
    try {
      let guestId = localStorage.getItem('laxmi_guest_id');
      if (!guestId) {
        guestId = 'guest_' + Math.random().toString(36).substring(2, 9);
        localStorage.setItem('laxmi_guest_id', guestId);
      }
      const userId = user?.uid || guestId;
      const userEmail = user?.email || 'guest@laxmiartworks.local';

      const result: FCMRegistrationResult = await requestFCMToken(userId, userEmail);

      if (result.success && result.token) {
        setStatus({
          type: 'success',
          message: 'Notifications Enabled ✓'
        });
        setTimeout(() => {
          setIsVisible(false);
        }, 1500);
      } else {
        setStatus({
          type: 'error',
          message: result.error || 'Failed to complete FCM registration. Please try again.'
        });
      }
    } catch (err: any) {
      console.error('[FCM] Error completing registration:', err);
      setStatus({
        type: 'error',
        message: err.message || 'An error occurred while registering for notifications.'
      });
    } finally {
      setIsEnabling(false);
    }
  };

  const handleDismiss = () => {
    setIsVisible(false);
    sessionStorage.setItem('fcm_prompt_closed', 'true');
  };

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-[#111110]/88 backdrop-blur-sm">
      <div className="bg-[#191917] border border-[#F2EFE6]/12 p-7 sm:p-9 max-w-md w-full shadow-2xl text-[#F2EFE6] relative text-center space-y-5">
        {/* Close Button */}
        <button
          type="button"
          onClick={handleDismiss}
          className="absolute top-4 right-4 text-[#A6A39A] hover:text-[#F2EFE6] transition-colors p-1 cursor-pointer"
          aria-label="Close notification modal"
        >
          <X size={18} />
        </button>

        {/* Icon */}
        <div className="w-12 h-12 bg-[#111110] border border-[#F2EFE6]/12 text-[#C85A32] flex items-center justify-center mx-auto">
          <Bell size={22} strokeWidth={1.6} />
        </div>

        {/* Title & Description */}
        <div>
          <h3 className="text-xl font-display font-medium text-[#F2EFE6]">
            Stay Updated With Your Artwork
          </h3>
          <p className="text-xs text-[#A6A39A] mt-2 leading-relaxed font-light">
            Receive real-time Web Push notifications for order updates, payment confirmations, artwork status, shipping alerts, and direct artist updates.
          </p>
        </div>

        {/* Denied State Warning */}
        {permission === 'denied' && (
          <div className="p-3 bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-start gap-2 text-left">
            <AlertCircle size={15} className="shrink-0 mt-0.5" />
            <span>
              Notifications are blocked in your browser settings. Please click the lock or site settings icon in your browser URL bar to allow notifications.
            </span>
          </div>
        )}

        {/* Status Feedback */}
        {status && (
          <div
            className={`p-3 text-xs flex items-start gap-2 text-left border ${
              status.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 font-medium'
                : 'bg-red-500/10 border-red-500/30 text-red-300'
            }`}
          >
            {status.type === 'success' ? (
              <CheckCircle2 size={15} className="shrink-0 mt-0.5 text-emerald-400" />
            ) : (
              <AlertCircle size={15} className="shrink-0 mt-0.5 text-red-400" />
            )}
            <span>{status.message}</span>
          </div>
        )}

        {/* Actions */}
        <div className="space-y-2.5 pt-1">
          {permission === 'granted' && status?.type === 'success' ? (
            <div className="py-3 px-4 bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-semibold text-xs flex items-center justify-center gap-2 uppercase tracking-[0.14em]">
              <CheckCircle2 size={15} /> Notifications Enabled
            </div>
          ) : (
            <>
              <button
                id="enable-notifications-btn"
                type="button"
                onClick={handleEnable}
                disabled={isEnabling}
                className="w-full py-3.5 bg-[#C85A32] hover:bg-[#b24d29] text-[#F2EFE6] font-semibold uppercase tracking-[0.16em] text-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {isEnabling ? (
                  <>
                    <RefreshCw className="animate-spin" size={14} />
                    Enabling Notifications...
                  </>
                ) : status?.type === 'error' ? (
                  <>
                    <RefreshCw size={14} />
                    Retry Enabling Notifications
                  </>
                ) : (
                  <>
                    <Bell size={14} />
                    Enable Notifications
                  </>
                )}
              </button>

              <button
                id="dismiss-notifications-btn"
                type="button"
                onClick={handleDismiss}
                disabled={isEnabling}
                className="w-full py-2.5 bg-[#111110] border border-[#F2EFE6]/12 text-[#A6A39A] hover:text-[#F2EFE6] text-xs uppercase tracking-[0.14em] transition-colors disabled:opacity-50 cursor-pointer"
              >
                Not Now
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}


