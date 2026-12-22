import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Bell, Shield, Check, ShoppingBag, CreditCard, Tag, Info, Sliders } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { UserNotificationPreferences } from '../types';

interface NotificationPreferencesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function NotificationPreferencesModal({ isOpen, onClose }: NotificationPreferencesModalProps) {
  const { user } = useAuth();
  const [preferences, setPreferences] = useState<UserNotificationPreferences>({
    orders: true,
    payments: true,
    promotions: true,
    general: true
  });
  const [loading, setLoading] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const userId = user?.uid || (typeof window !== 'undefined' ? localStorage.getItem('laxmi_guest_id') || 'guest' : 'guest');

  useEffect(() => {
    if (!isOpen) return;
    loadPreferences();
  }, [isOpen, userId]);

  const loadPreferences = async () => {
    setLoading(true);
    setSavedSuccess(false);
    try {
      if (userId && userId !== 'guest') {
        const prefDoc = await getDoc(doc(db, 'notification_preferences', userId));
        if (prefDoc.exists()) {
          setPreferences(prefDoc.data() as UserNotificationPreferences);
          return;
        }
      }

      // Fallback to API
      const res = await fetch(`/api/notification-preferences/${encodeURIComponent(userId)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.preferences) {
          setPreferences(data.preferences);
        }
      }
    } catch (e) {
      console.warn('Failed to load notification preferences:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      const payload: UserNotificationPreferences = {
        orders: preferences.orders,
        payments: preferences.payments,
        promotions: preferences.promotions,
        general: preferences.general,
        updatedAt: Date.now()
      };

      if (userId && userId !== 'guest') {
        await setDoc(doc(db, 'notification_preferences', userId), payload, { merge: true });
      }

      await fetch(`/api/notification-preferences/${encodeURIComponent(userId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      setSavedSuccess(true);
      setTimeout(() => {
        setSavedSuccess(false);
        onClose();
      }, 1200);
    } catch (e) {
      console.error('Failed to save preferences:', e);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#111110]/88 backdrop-blur-sm flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        className="bg-[#191917] border border-[#F2EFE6]/12 max-w-md w-full overflow-hidden shadow-2xl"
      >
        <div className="p-6 border-b border-[#F2EFE6]/12 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-[#111110] border border-[#F2EFE6]/12 flex items-center justify-center text-[#C85A32]">
              <Sliders size={17} />
            </div>
            <div>
              <h3 className="font-display font-medium text-lg text-[#F2EFE6]">Notification Preferences</h3>
              <p className="text-xs text-[#A6A39A]">Manage what notifications you receive</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#A6A39A] hover:text-[#F2EFE6] transition-colors cursor-pointer"
            aria-label="Close preferences modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-3">
          {/* Order Updates */}
          <label className="flex items-start justify-between p-3.5 bg-[#111110] border border-[#F2EFE6]/12 cursor-pointer hover:border-[#C85A32]/50 transition-colors gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-[#191917] border border-[#F2EFE6]/12 text-[#C85A32] shrink-0 mt-0.5">
                <ShoppingBag size={15} />
              </div>
              <div>
                <div className="text-xs font-semibold text-[#F2EFE6]">Order &amp; Artwork Tracking</div>
                <div className="text-[11px] text-[#A6A39A] mt-0.5 leading-relaxed">
                  Updates about commission sketches, packaging, shipping, and courier delivery.
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={preferences.orders}
              onChange={(e) => setPreferences((prev) => ({ ...prev, orders: e.target.checked }))}
              className="accent-[#C85A32] mt-1 cursor-pointer shrink-0"
            />
          </label>

          {/* Payment Updates */}
          <label className="flex items-start justify-between p-3.5 bg-[#111110] border border-[#F2EFE6]/12 cursor-pointer hover:border-[#C85A32]/50 transition-colors gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-[#191917] border border-[#F2EFE6]/12 text-[#E9E3D5] shrink-0 mt-0.5">
                <CreditCard size={15} />
              </div>
              <div>
                <div className="text-xs font-semibold text-[#F2EFE6]">Payment &amp; Receipt Confirmations</div>
                <div className="text-[11px] text-[#A6A39A] mt-0.5 leading-relaxed">
                  Instant alerts for payment verifications, receipts, and refund statuses.
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={preferences.payments}
              onChange={(e) => setPreferences((prev) => ({ ...prev, payments: e.target.checked }))}
              className="accent-[#C85A32] mt-1 cursor-pointer shrink-0"
            />
          </label>

          {/* Promotional Offers */}
          <label className="flex items-start justify-between p-3.5 bg-[#111110] border border-[#F2EFE6]/12 cursor-pointer hover:border-[#C85A32]/50 transition-colors gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-[#191917] border border-[#F2EFE6]/12 text-[#E9E3D5] shrink-0 mt-0.5">
                <Tag size={15} />
              </div>
              <div>
                <div className="text-xs font-semibold text-[#F2EFE6]">Promotions &amp; Exclusive Drops</div>
                <div className="text-[11px] text-[#A6A39A] mt-0.5 leading-relaxed">
                  Handcrafted gallery highlights, seasonal discount codes, and art exhibitions.
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={preferences.promotions}
              onChange={(e) => setPreferences((prev) => ({ ...prev, promotions: e.target.checked }))}
              className="accent-[#C85A32] mt-1 cursor-pointer shrink-0"
            />
          </label>

          {/* General Platform Announcements */}
          <label className="flex items-start justify-between p-3.5 bg-[#111110] border border-[#F2EFE6]/12 cursor-pointer hover:border-[#C85A32]/50 transition-colors gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-[#191917] border border-[#F2EFE6]/12 text-[#E9E3D5] shrink-0 mt-0.5">
                <Info size={15} />
              </div>
              <div>
                <div className="text-xs font-semibold text-[#F2EFE6]">General Announcements</div>
                <div className="text-[11px] text-[#A6A39A] mt-0.5 leading-relaxed">
                  System improvements, holiday schedules, and service advisories.
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={preferences.general}
              onChange={(e) => setPreferences((prev) => ({ ...prev, general: e.target.checked }))}
              className="accent-[#C85A32] mt-1 cursor-pointer shrink-0"
            />
          </label>
        </div>

        <div className="p-5 border-t border-[#F2EFE6]/12 bg-[#111110] flex items-center justify-between gap-3">
          <span className="text-[11px] text-[#A6A39A] flex items-center gap-1.5">
            <Shield size={12} className="text-[#C85A32]" /> Privacy protected
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium uppercase tracking-[0.14em] text-[#A6A39A] hover:text-[#F2EFE6] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={handleSave}
              className="px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] bg-[#C85A32] hover:bg-[#b24d29] text-[#F2EFE6] transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {savedSuccess ? (
                <>
                  <Check size={14} /> Saved!
                </>
              ) : (
                'Save Preferences'
              )}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
