import 'dotenv/config';
import express from "express";
import cors from "cors";
import nodemailer from "nodemailer";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { initializeApp as initAdmin, cert, getApps } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import { getFirestore, query, collection, where, getDocs, getDoc, updateDoc, doc, setDoc, deleteDoc, onSnapshot, orderBy, limit } from 'firebase/firestore';


// Initialize Firebase Admin
try {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
    const targetProjectId = serviceAccount.project_id || "laxmi-artworks";
    initAdmin({
      credential: cert(serviceAccount),
      projectId: targetProjectId
    });
    console.log(`[Server] Firebase Admin initialized for project "${targetProjectId}" with service account "${serviceAccount.client_email}".`);
  } else {
    initAdmin({ projectId: "laxmi-artworks" });
    console.log('[Server] Firebase Admin initialized for project "laxmi-artworks" with ADC.');
  }
} catch (e: any) {
  console.error('[Server] Failed to initialize Firebase Admin:', e.message);
}

const firebaseConfig = {
  "projectId": "laxmi-artworks",
  "appId": "1:598865578283:web:839507b9e958fac229dd6e",
  "apiKey": "AIzaSyCY2OXKl8QB-4-YqHNiLWRVcLXwn-xP-mY",
  "authDomain": "laxmi-artworks.firebaseapp.com",
  "firestoreDatabaseId": "ai-studio-laxmiartworks-323eeacf-ef7f-4ebf-be48-501590306148",
  "storageBucket": "laxmi-artworks.firebasestorage.app",
  "messagingSenderId": "598865578283",
  "measurementId": "",
  "oAuthClientId": "598865578283-34ng8icagj3aafde48iagq9hmdta08qb.apps.googleusercontent.com",
  "recaptchaSiteKey": ""
};
const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);

const imapConfig = {
  host: 'imap.gmail.com',
  port: parseInt(process.env.IMAP_PORT || '993', 10),
  secure: true,
  auth: {
    user: (process.env.IMAP_USER || process.env.GMAIL_USER || '').trim(),
    pass: (process.env.IMAP_PASS || process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '')
  }
};

let isCheckingEmails = false;
let pendingRescan = false;
let activeScanPromise: Promise<void> | null = null;

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function isConfirmedStatusValue(raw: unknown): boolean {
  const normalized = String(raw || '').trim().toUpperCase();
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

function isFailedStatusValue(raw: unknown): boolean {
  const normalized = String(raw || '').trim().toUpperCase();
  return normalized === 'FAILED' || normalized === 'PAYMENT_FAILED' || normalized === 'PAYMENT FAILED';
}

function verifyPaymentsBackground(): Promise<void> {
  if (isCheckingEmails && activeScanPromise) {
    // Do not drop concurrent manual UTR verification requests while a scan is active
    pendingRescan = true;
    return activeScanPromise;
  }

  isCheckingEmails = true;
  activeScanPromise = (async () => {
    try {
      let iterations = 0;
      const MAX_ITERATIONS = 3;
      do {
        iterations += 1;
        pendingRescan = false;

        const q = query(
          collection(db, 'payments'),
          where('verificationStatus', 'in', ['Pending', 'Waiting For Payment', 'Verifying'])
        );
        const snapshot = await withTimeout(getDocs(q), 8000, 'Firestore pending payments query');
        if (snapshot.empty) {
          break;
        }

        const pendingPayments = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as any));

        if (!imapConfig.auth.user || !imapConfig.auth.pass) {
          console.warn('[Payment Verifier] IMAP/Gmail credentials not configured in backend; skipping automatic email scan.');
          break;
        }

        console.log(`[Payment Verifier] Found ${pendingPayments.length} pending payments. Connecting to IMAP...`);

        const client = new ImapFlow({
          host: imapConfig.host,
          port: imapConfig.port,
          secure: imapConfig.secure,
          auth: imapConfig.auth,
          logger: false,
          connectionTimeout: 10000,
          greetingTimeout: 8000,
          socketTimeout: 12000
        } as any);

        client.on('error', (err) => {
          console.log("[Payment Verifier] IMAP Client Error:", err.message);
        });

        try {
          await withTimeout(client.connect(), 10000, 'IMAP connect');
        } catch (err: any) {
          const errorMsg = err?.response || err?.responseText || err?.message || "Unknown IMAP error";
          console.error("[Payment Verifier] IMAP connect failed:", errorMsg);
          for (const pay of pendingPayments) {
            if (pay.verificationStatus !== 'Failed') {
              await updateDoc(doc(db, 'payments', pay.id), {
                verificationNote: `Verification server could not reach inbox (${errorMsg}). Please retry or verify manually.`,
                lastCheckedAt: Date.now(),
                verificationStatus: 'Failed'
              }).catch(() => {});
            }
          }
          try { client.close(); } catch (_) {}
          break;
        }

        try {
          const lock = await withTimeout(client.getMailboxLock('INBOX'), 8000, 'IMAP mailbox lock');
          try {
            const d = new Date();
            d.setDate(d.getDate() - 3);

            const parsedEmails: Array<{ parsed: any; subjectText: string; fullText: string }> = [];
            const fetchTask = (async () => {
              for await (const msg of client.fetch({ since: d }, { source: true, envelope: true })) {
                const parsed = await simpleParser(msg.source);
                const subjectText = parsed.subject || '';
                if (subjectText.includes('New Commission Inquiry')) continue;
                const bodyText = parsed.text || (typeof parsed.html === 'string' ? parsed.html : '');
                const fullText = `${subjectText} ${bodyText}`.toUpperCase();
                parsedEmails.push({ parsed, subjectText, fullText });
              }
            })();
            await withTimeout(fetchTask, 12000, 'IMAP fetch');

            for (const pay of pendingPayments) {
              if (!pay.orderId) continue;

              // Guard against overwriting an order that was already confirmed manually or in parallel
              try {
                const existingOrderSnap = await withTimeout(getDoc(doc(db, 'orders', pay.orderId)), 5000, 'Order lookup');
                if (existingOrderSnap.exists() && isConfirmedStatusValue(existingOrderSnap.data()?.paymentStatus)) {
                  await updateDoc(doc(db, 'payments', pay.id), {
                    verificationStatus: 'Order Confirmed',
                    paymentStatus: 'ORDER_ACCEPTED',
                    lastCheckedAt: Date.now()
                  }).catch(() => {});
                  continue;
                }
              } catch (_) {}

              const normalizedOrderId = String(pay.orderId).trim().toUpperCase();
              const normalizedArtCode = pay.artCode ? String(pay.artCode).trim().toUpperCase() : '';
              const normalizedManualUtr = pay.manualUTR ? String(pay.manualUTR).replace(/\s+/g, '').toUpperCase() : '';
              const hasValidManualUtr = normalizedManualUtr.length >= 6;

              const matchingEmails = parsedEmails.filter(({ fullText }) =>
                fullText.includes(normalizedOrderId) ||
                (normalizedArtCode && fullText.includes(normalizedArtCode)) ||
                (hasValidManualUtr && fullText.includes(normalizedManualUtr))
              );

              if (matchingEmails.length > 0) {
                const { parsed, fullText } = matchingEmails[0];
                const utrMatch = fullText.match(/\b\d{12}\b/);
                const utr = utrMatch ? utrMatch[0] : null;
                const matchedByUtr = hasValidManualUtr && fullText.includes(normalizedManualUtr);

                if (fullText.includes(String(pay.amount)) || matchedByUtr) {
                  console.log(`[Payment Verifier] Verified payment for ${pay.orderId}`);

                  const verifiedRef = utr || (hasValidManualUtr ? normalizedManualUtr : '') || parsed.messageId || 'IMAP-VERIFIED';

                  await updateDoc(doc(db, 'payments', pay.id), {
                    verificationStatus: 'Paid',
                    paymentStatus: 'PAYMENT_VERIFIED',
                    transactionId: verifiedRef,
                    lastCheckedAt: Date.now(),
                    verificationNote: `Auto Verified (IMAP) - Sender: ${parsed.from?.text || 'Unknown'}`
                  });

                  const refUrl = pay.referencePhotoUrl || pay.formData?.referencePhotoUrl;
                  const orderData = {
                    orderId: pay.orderId,
                    artCode: pay.artCode || pay.orderId,
                    paymentId: pay.paymentId || pay.id,
                    userId: pay.formData?.userId || 'guest',
                    name: pay.formData?.name || 'Unknown',
                    email: pay.formData?.email || 'unknown@example.com',
                    phone: pay.formData?.phone || '0000000000',
                    medium: pay.formData?.category || 'Custom Artwork',
                    subject: pay.formData?.category || 'Custom Artwork',
                    size: pay.formData?.size || '',
                    message: pay.formData?.message || '',
                    amount: pay.amount,
                    paymentStatus: 'Paid',
                    status: 'Drafting & Concept',
                    transactionReference: verifiedRef,
                    createdAt: pay.timestamp || Date.now(),
                    ...(hasValidManualUtr ? { manualUTR: normalizedManualUtr } : {}),
                    ...(refUrl ? { referencePhotoUrl: refUrl } : {})
                  };

                  await setDoc(doc(db, 'orders', pay.orderId), orderData, { merge: true });

                  await updateDoc(doc(db, 'payments', pay.id), {
                    verificationStatus: 'Order Confirmed',
                    paymentStatus: 'ORDER_ACCEPTED',
                    lastCheckedAt: Date.now()
                  });
                } else {
                  await updateDoc(doc(db, 'payments', pay.id), {
                    verificationStatus: 'Failed',
                    paymentStatus: 'PAYMENT_FAILED',
                    lastCheckedAt: Date.now(),
                    verificationNote: `Email found but amount mismatch (Expected: ${pay.amount})`
                  });
                }
              } else {
                if (Date.now() - (pay.timestamp || 0) > 15 * 60 * 1000) {
                  await updateDoc(doc(db, 'payments', pay.id), {
                    verificationStatus: 'Failed',
                    lastCheckedAt: Date.now(),
                    verificationNote: `Payment email not received yet. If you have paid, enter your 12-digit UTR or contact support.`
                  });
                } else {
                  await updateDoc(doc(db, 'payments', pay.id), {
                    lastCheckedAt: Date.now(),
                    verificationNote: `Waiting for payment confirmation email. You can check again in a moment.`
                  }).catch(() => {});
                }
              }
            }
          } finally {
            lock.release();
          }
          try {
            await withTimeout(client.logout(), 4000, 'IMAP logout');
          } catch (_) {
            try { client.close(); } catch (__) {}
          }
        } catch (error: any) {
          console.log("[Payment Verifier] Verification paused:", error?.message || error);
          for (const pay of pendingPayments) {
            await updateDoc(doc(db, 'payments', pay.id), {
              lastCheckedAt: Date.now(),
              verificationNote: `Inbox check delayed (${error?.message || 'temporary error'}). Please retry in a moment.`
            }).catch(() => {});
          }
          try { client.close(); } catch (_) {}
        }
      } while (pendingRescan && iterations < MAX_ITERATIONS);
    } catch (error) {
      console.error("[Payment Verifier] Global error:", error);
    } finally {
      isCheckingEmails = false;
      activeScanPromise = null;
    }
  })();

  return activeScanPromise;
}

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  app.use(cors());
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  // API Routes
  
  app.get("/api/debug-env", (req, res) => {
    res.json({
      hasUser: !!(process.env.IMAP_USER || process.env.GMAIL_USER),
      hasPass: !!(process.env.IMAP_PASS || process.env.GMAIL_APP_PASSWORD),
      hasBrevoKey: !!process.env.BREVO_API_KEY,
      userVal: (process.env.IMAP_USER || process.env.GMAIL_USER) ? (process.env.IMAP_USER || process.env.GMAIL_USER)!.substring(0, 3) + '...' : 'none'
    });
  });

  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/api/verify-payment-now", async (req, res) => {
    const paymentDocId = typeof req.body?.paymentDocId === 'string' ? req.body.paymentDocId.trim() : '';
    const requestedOrderId = typeof req.body?.orderId === 'string' ? req.body.orderId.trim() : '';

    const readCurrentStatus = async (): Promise<{
      status: 'confirmed' | 'failed' | 'pending';
      orderId?: string;
      amount?: number;
      message: string;
    } | null> => {
      if (!paymentDocId && !requestedOrderId) return null;

      let resolvedOrderId = requestedOrderId;
      let resolvedAmount: number | undefined;

      if (paymentDocId) {
        try {
          const paySnap = await withTimeout(getDoc(doc(db, 'payments', paymentDocId)), 5000, 'Read payment doc');
          if (paySnap.exists()) {
            const p = paySnap.data();
            resolvedOrderId = p.artCode || p.orderId || resolvedOrderId;
            if (typeof p.amount === 'number' && !Number.isNaN(p.amount)) {
              resolvedAmount = p.amount;
            }
            if (isConfirmedStatusValue(p.verificationStatus) || isConfirmedStatusValue(p.paymentStatus)) {
              return {
                status: 'confirmed',
                orderId: resolvedOrderId || p.orderId,
                amount: resolvedAmount,
                message: 'Payment verified and order confirmed.'
              };
            }
            if (isFailedStatusValue(p.verificationStatus) || isFailedStatusValue(p.paymentStatus)) {
              return {
                status: 'failed',
                orderId: resolvedOrderId || p.orderId,
                amount: resolvedAmount,
                message: p.verificationNote || 'Payment verification failed. Please retry or check your UTR.'
              };
            }
            // Check linked order doc too in case admin confirmed order directly
            if (!requestedOrderId && p.orderId) {
              const orderSnap = await withTimeout(getDoc(doc(db, 'orders', p.orderId)), 5000, 'Read linked order');
              if (orderSnap.exists()) {
                const o = orderSnap.data();
                if (isConfirmedStatusValue(o.paymentStatus)) {
                  return {
                    status: 'confirmed',
                    orderId: o.artCode || o.orderId || p.orderId,
                    amount: typeof o.amount === 'number' ? o.amount : resolvedAmount,
                    message: 'Order already confirmed.'
                  };
                }
                if (isFailedStatusValue(o.paymentStatus)) {
                  return {
                    status: 'failed',
                    orderId: o.artCode || o.orderId || p.orderId,
                    amount: typeof o.amount === 'number' ? o.amount : resolvedAmount,
                    message: 'Payment verification failed. Please retry or contact support.'
                  };
                }
              }
            }
            if (p.verificationNote) {
              return {
                status: 'pending',
                orderId: resolvedOrderId || p.orderId,
                amount: resolvedAmount,
                message: p.verificationNote
              };
            }
          }
        } catch (err) {
          console.warn('[verify-payment-now] Could not read payment doc:', (err as any)?.message || err);
        }
      }

      if (requestedOrderId) {
        try {
          const orderSnap = await withTimeout(getDoc(doc(db, 'orders', requestedOrderId)), 5000, 'Read order doc');
          if (orderSnap.exists()) {
            const o = orderSnap.data();
            if (isConfirmedStatusValue(o.paymentStatus)) {
              return {
                status: 'confirmed',
                orderId: o.artCode || o.orderId || requestedOrderId,
                amount: typeof o.amount === 'number' ? o.amount : resolvedAmount,
                message: 'Order already confirmed.'
              };
            }
            if (isFailedStatusValue(o.paymentStatus)) {
              return {
                status: 'failed',
                orderId: o.artCode || o.orderId || requestedOrderId,
                amount: typeof o.amount === 'number' ? o.amount : resolvedAmount,
                message: 'Payment verification failed. Please retry or check your UTR.'
              };
            }
          }
        } catch (err) {
          console.warn('[verify-payment-now] Could not read order doc:', (err as any)?.message || err);
        }
      }

      return {
        status: 'pending',
        orderId: resolvedOrderId || undefined,
        amount: resolvedAmount,
        message: 'Payment confirmation has not arrived yet. Please check again shortly.'
      };
    };

    try {
      // 1. Fast path: if already confirmed/paid in Firestore, return immediately (no duplicate order or IMAP wait)
      const initial = await readCurrentStatus();
      if (initial && (initial.status === 'confirmed' || initial.status === 'failed')) {
        return res.json({
          success: initial.status === 'confirmed',
          status: initial.status,
          orderId: initial.orderId,
          amount: initial.amount,
          message: initial.message
        });
      }

      // 2. Run (or await active) verification scan with a strict 12s ceiling so request never hangs
      const wasScanning = isCheckingEmails;
      let timedOut = false;
      try {
        await withTimeout(verifyPaymentsBackground(), 12000, 'Payment verification scan');
      } catch (scanErr: any) {
        timedOut = true;
        console.warn('[verify-payment-now] Scan exceeded timeout:', scanErr?.message || scanErr);
      }

      // 3. Re-read authoritative status after scan completes or times out
      if (paymentDocId || requestedOrderId) {
        const finalStatus = await readCurrentStatus();
        if (finalStatus?.status === 'confirmed') {
          return res.json({
            success: true,
            status: 'confirmed',
            orderId: finalStatus.orderId,
            amount: finalStatus.amount,
            message: finalStatus.message
          });
        }
        if (finalStatus?.status === 'failed') {
          return res.json({
            success: false,
            status: 'failed',
            orderId: finalStatus.orderId,
            amount: finalStatus.amount,
            message: finalStatus.message
          });
        }
        return res.json({
          success: true,
          status: 'pending',
          timedOut,
          queued: wasScanning,
          orderId: finalStatus?.orderId,
          amount: finalStatus?.amount,
          message: timedOut
            ? 'Verification check timed out. If you completed the payment, please check status again shortly.'
            : (finalStatus?.message || 'Payment verification is still pending. Please check again in a moment.')
        });
      }

      return res.json({
        success: true,
        status: 'pending',
        timedOut,
        queued: wasScanning,
        message: timedOut
          ? 'Verification scan timed out and will retry automatically.'
          : (wasScanning ? 'Payment verification queued immediately after active scan' : 'Payment verification scan completed')
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        status: 'error',
        error: err?.message || 'Verification server error'
      });
    }
  });

  // Helper to send push to user across multi-device tokens and legacy tokens
  async function sendPushToUserServer(userId: string, email: string, title: string, body: string, url: string = '/') {
    if (!getApps().length) return;
    try {
      const tokens = new Set<string>();

      // 1. Check users/{userId}/notificationTokens
      if (userId && userId !== 'guest') {
        try {
          const subCol = await getDocs(collection(db, 'users', userId, 'notificationTokens'));
          subCol.forEach(d => {
            const data = d.data();
            if (data.token && data.enabled !== false) tokens.add(data.token);
          });
        } catch (e) { /* ignore */ }
      }

      // 2. Check fcm_tokens doc by userId
      if (userId) {
        try {
          const fcmDoc = await getDocs(query(collection(db, 'fcm_tokens'), where('userId', '==', userId)));
          fcmDoc.forEach(d => {
            const data = d.data();
            if (data.tokens && Array.isArray(data.tokens)) data.tokens.forEach((t: string) => tokens.add(t));
            else if (data.token) tokens.add(data.token);
          });
        } catch (e) { /* ignore */ }
      }

      // 3. Check fcm_tokens doc by email
      if (email) {
        try {
          const fcmDocEmail = await getDocs(query(collection(db, 'fcm_tokens'), where('email', '==', email.toLowerCase())));
          fcmDocEmail.forEach(d => {
            const data = d.data();
            if (data.tokens && Array.isArray(data.tokens)) data.tokens.forEach((t: string) => tokens.add(t));
            else if (data.token) tokens.add(data.token);
          });
        } catch (e) { /* ignore */ }
      }

      const tokenList = Array.from(tokens).filter((t) => typeof t === 'string' && t.trim().length > 0);
      if (tokenList.length > 0) {
        console.log(`[Push Watcher] Sending push notification to ${tokenList.length} token(s) for user ${userId || email}: "${title}"`);
        let successCount = 0;
        let failureCount = 0;
        const BATCH_SIZE = 500;
        for (let i = 0; i < tokenList.length; i += BATCH_SIZE) {
          const batchTokens = tokenList.slice(i, i + BATCH_SIZE);
          const batchResp = await getMessaging().sendEachForMulticast({
            tokens: batchTokens,
            notification: { title, body },
            data: {
              title,
              body,
              url: url || '/',
              click_action: url || '/'
            },
            webpush: {
              headers: { Urgency: 'high' },
              notification: {
                title,
                body,
                icon: '/icon-192.png',
                badge: '/icon-192.png'
              },
              fcmOptions: {
                link: url || '/'
              }
            }
          });
          successCount += batchResp.successCount;
          failureCount += batchResp.failureCount;
        }
        const response = { successCount, failureCount };
        console.log(`[Push Watcher] Success: ${response.successCount}, Failures: ${response.failureCount}`);

        // Log automated notification to notification_logs
        try {
          const logId = `order_auto_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
          const extractedOrderId = url && url.includes('orderId=') ? url.split('orderId=')[1]?.split('&')[0] : null;
          await setDoc(doc(db, 'notification_logs', logId), {
            notificationId: logId,
            type: title.toLowerCase().includes('payment') ? 'payment' : 'order',
            audienceType: 'individual',
            createdAt: Date.now(),
            createdBy: 'system (order automation)',
            title,
            body,
            iconUrl: '/icon-192.png',
            imageUrl: null,
            clickUrl: url || '/',
            targetUserIds: userId ? [userId] : [],
            targetDeviceCount: tokenList.length,
            successCount: response.successCount,
            failureCount: response.failureCount,
            status: response.failureCount === 0 ? 'SENT' : (response.successCount > 0 ? 'PARTIAL_FAILURE' : 'FAILED'),
            orderId: extractedOrderId
          }, { merge: true });
        } catch (logErr) {
          console.error('[Push Watcher] Failed to write notification log:', logErr);
        }
      } else {
        console.log(`[Push Watcher] No FCM tokens found for user ${userId || email}`);
      }
    } catch (err: any) {
      console.error('[Push Watcher] Error sending push to user:', err.message);
    }
  }

  // Real-time Order Watcher for automatic notifications
  const knownOrderStatuses = new Map<string, { status: string; paymentStatus: string }>();
  let isInitialOrderWatcherLoad = true;

  function startOrderWatcher() {
    try {
      const ordersCol = collection(db, 'orders');
      onSnapshot(ordersCol, (snapshot) => {
        if (isInitialOrderWatcherLoad) {
          snapshot.docs.forEach(d => {
            const data = d.data();
            knownOrderStatuses.set(d.id, {
              status: data.status || '',
              paymentStatus: data.paymentStatus || ''
            });
          });
          isInitialOrderWatcherLoad = false;
          console.log(`[Order Watcher] Initialized watcher with ${knownOrderStatuses.size} existing orders.`);
          return;
        }

        snapshot.docChanges().forEach(async (change) => {
          const orderId = change.doc.id;
          const data = change.doc.data();
          const prev = knownOrderStatuses.get(orderId);

          if (change.type === 'added' && !prev) {
            const pStatus = String(data.paymentStatus || '').trim().toUpperCase();
            knownOrderStatuses.set(orderId, {
              status: data.status || '',
              paymentStatus: data.paymentStatus || ''
            });
            const isPaidAdded = pStatus === 'PAID' || pStatus === 'VERIFIED' || pStatus.includes('VERIFIED');
            if (!isPaidAdded) {
              console.log(`[Order Watcher] Skipping 'Order Placed' push for non-paid order #${orderId} (${data.paymentStatus || 'unknown'})`);
              return;
            }
            console.log(`[Order Watcher] New paid order created: #${orderId}`);
            await sendPushToUserServer(
              data.userId,
              data.email,
              'Order Placed 🎨',
              `Your Laxmi Artworks order #${orderId} has been placed successfully.`,
              `/?orderId=${orderId}`
            );
            await sendPushToUserServer(
              data.userId,
              data.email,
              'Payment Confirmed ✓',
              `Payment for order #${orderId} has been confirmed.`,
              `/?orderId=${orderId}`
            );
          } else if (change.type === 'modified') {
            const newStatus = data.status || '';
            const newPaymentStatus = data.paymentStatus || '';
            const oldStatus = prev?.status || '';
            const oldPaymentStatus = prev?.paymentStatus || '';

            knownOrderStatuses.set(orderId, { status: newStatus, paymentStatus: newPaymentStatus });

            // Status Transition
            if (newStatus && newStatus !== oldStatus) {
              console.log(`[Order Watcher] Status changed for #${orderId}: "${oldStatus}" -> "${newStatus}"`);
              const statusUpper = newStatus.toUpperCase();
              let title = '';
              let body = '';

              if (statusUpper.includes('DRAFT') || statusUpper.includes('SKETCH') || statusUpper.includes('PAINTING') || statusUpper.includes('PROCESSING')) {
                title = 'Order Processing 🎨';
                body = `Your artwork for order #${orderId} is now being prepared.`;
              } else if (statusUpper.includes('REVIEW') || statusUpper.includes('PACKAGING') || statusUpper.includes('READY')) {
                title = 'Your Artwork Is Ready ✨';
                body = `Your artwork for order #${orderId} is ready!`;
              } else if (statusUpper.includes('SHIPPED') || statusUpper.includes('TRANSIT') || statusUpper.includes('DISPATCHED')) {
                title = 'Order Shipped 📦';
                body = `Your order #${orderId} has been shipped.`;
              } else if (statusUpper.includes('OUT FOR DELIVERY')) {
                title = 'Out for Delivery 🚚';
                body = `Your order #${orderId} is out for delivery!`;
              } else if (statusUpper.includes('DELIVERED')) {
                title = 'Order Delivered 🎉';
                body = `Your order #${orderId} has been delivered. Thank you!`;
              } else if (statusUpper.includes('CANCEL')) {
                title = 'Order Cancelled ❌';
                body = `Your order #${orderId} has been cancelled.`;
              } else {
                title = 'Order Status Updated 🎨';
                body = `Your order #${orderId} status has been updated to: ${newStatus}`;
              }

              await sendPushToUserServer(data.userId, data.email, title, body, `/?orderId=${orderId}`);
            }

            // Payment Status Transition
            if (newPaymentStatus && newPaymentStatus !== oldPaymentStatus) {
              console.log(`[Order Watcher] Payment status changed for #${orderId}: "${oldPaymentStatus}" -> "${newPaymentStatus}"`);
              const pUpper = newPaymentStatus.toUpperCase();
              if (pUpper === 'PAID' || pUpper === 'VERIFIED') {
                await sendPushToUserServer(
                  data.userId,
                  data.email,
                  'Payment Confirmed ✓',
                  `Payment for order #${orderId} has been confirmed.`,
                  `/?orderId=${orderId}`
                );
              } else if (pUpper === 'FAILED') {
                await sendPushToUserServer(
                  data.userId,
                  data.email,
                  'Payment Failed ❌',
                  `We couldn't confirm the payment for order #${orderId}. Please check payment details.`,
                  `/?orderId=${orderId}`
                );
              }
            }
          }
        });
      }, (err) => {
        console.error('[Order Watcher] Firestore error:', err);
      });
    } catch (err: any) {
      console.error('[Order Watcher] Failed to start order watcher:', err.message);
    }
  }

  // Explicit route for Firebase Service Worker
  app.get("/firebase-messaging-sw.js", (req, res) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Service-Worker-Allowed', '/');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    const swPathProd = path.join(process.cwd(), 'dist', 'firebase-messaging-sw.js');
    const swPathDev = path.join(process.cwd(), 'public', 'firebase-messaging-sw.js');
    const swPath = fs.existsSync(swPathProd) ? swPathProd : swPathDev;
    if (fs.existsSync(swPath)) {
      res.sendFile(swPath);
    } else {
      res.status(404).send('// Service worker file not found');
    }
  });

  // Expose public runtime FCM configuration and public VAPID key
  const DEFAULT_VAPID_KEY = "BJUxn7VkzkSVu-gjtAVCPeGZqT4r1xS0whe42rH470rzgZ1ziqAIvST82VJoKjInYOPz_0q0hhF1-jIYCfOFznc";
  app.get("/api/fcm-config", (req, res) => {
    const vapidKey = process.env.VITE_VAPID_KEY || process.env.VAPID_KEY || process.env.FIREBASE_VAPID_KEY || DEFAULT_VAPID_KEY;
    res.json({
      success: true,
      projectId: "laxmi-artworks",
      messagingSenderId: "598865578283",
      appId: "1:598865578283:web:edb8d8eb2eef1c9129dd6e",
      vapidKey: (vapidKey || '').trim()
    });
  });

  // Register FCM Token via Server API
  app.post("/api/register-fcm-token", async (req, res) => {
    const { userId, email, token, platform, browser, userAgent } = req.body;
    if (!token) {
      return res.status(400).json({ error: 'Missing token' });
    }
    const targetUserId = userId || 'guest_' + Math.random().toString(36).substring(2, 9);
    const targetEmail = (email || 'guest@laxmiartworks.local').toLowerCase();
    const safeTokenId = token.replace(/[^a-zA-Z0-9]/g, '_').substring(0, 100);
    const now = Date.now();

    try {
      // 1. Save in users/{userId}/notificationTokens/{safeTokenId}
      const userTokenDocRef = doc(db, 'users', targetUserId, 'notificationTokens', safeTokenId);
      let createdAt = now;
      try {
        const existingDocSnap = await getDoc(userTokenDocRef);
        if (existingDocSnap.exists()) {
          createdAt = existingDocSnap.data().createdAt || now;
        }
      } catch (readErr) {
        // Continue with now
      }

      await setDoc(userTokenDocRef, {
        token,
        userId: targetUserId,
        email: targetEmail,
        createdAt,
        updatedAt: now,
        lastSeenAt: now,
        platform: platform || 'Desktop',
        browser: browser || 'Unknown',
        userAgent: userAgent || '',
        enabled: true
      }, { merge: true });

      // 2. Save in fcm_tokens/{userId}
      try {
        const fcmDocRef = doc(db, 'fcm_tokens', targetUserId);
        let tokens = [token];
        try {
          const docSnap = await getDoc(fcmDocRef);
          if (docSnap.exists()) {
            const existingData = docSnap.data();
            if (existingData.tokens && Array.isArray(existingData.tokens)) {
              if (!existingData.tokens.includes(token)) {
                tokens = [...existingData.tokens, token];
              } else {
                tokens = existingData.tokens;
              }
            } else if (existingData.token && existingData.token !== token) {
              tokens = [existingData.token, token];
            }
          }
        } catch (fcmReadErr) {
          // Continue with [token]
        }
        await setDoc(fcmDocRef, {
          tokens,
          token,
          userId: targetUserId,
          email: targetEmail,
          updatedAt: now
        }, { merge: true });
      } catch (fcmErr) {
        console.warn('[Register FCM] fcm_tokens write notice:', fcmErr);
      }

      // 3. Auto-subscribe to all_users topic
      if (getApps().length) {
        try {
          await getMessaging().subscribeToTopic([token], 'all_users');
        } catch (subErr: any) {
          console.warn('[Register FCM] Topic subscribe notice:', subErr.message);
        }
      }

      console.log(`[Register FCM] Successfully registered token for user ${targetUserId}`);
      res.json({ success: true, userId: targetUserId, tokenId: safeTokenId });
    } catch (err: any) {
      console.error('[Register FCM] Error:', err.message);
      res.status(500).json({ error: err.message });
    }
  });

  // Admin FCM Stats
  app.get("/api/admin/fcm-stats", async (req, res) => {
    try {
      const tokenMap = new Map<string, any>();

      // Read from fcm_tokens
      try {
        const fcmSnap = await getDocs(collection(db, 'fcm_tokens'));
        fcmSnap.forEach(d => {
          const data = d.data();
          if (data.tokens && Array.isArray(data.tokens)) {
            data.tokens.forEach((t: string) => {
              if (t && !tokenMap.has(t)) {
                tokenMap.set(t, { token: t, userId: data.userId || d.id, email: data.email || '' });
              }
            });
          } else if (data.token && !tokenMap.has(data.token)) {
            tokenMap.set(data.token, { token: data.token, userId: data.userId || d.id, email: data.email || '' });
          }
        });
      } catch (e: any) {
        console.warn('[Admin FCM Stats] fcm_tokens read notice:', e.message);
      }

      // Read from users/*/notificationTokens
      try {
        const usersSnap = await getDocs(collection(db, 'users'));
        for (const uDoc of usersSnap.docs) {
          try {
            const subSnap = await getDocs(collection(db, 'users', uDoc.id, 'notificationTokens'));
            subSnap.forEach(tDoc => {
              const data = tDoc.data();
              if (data.token && data.enabled !== false && !tokenMap.has(data.token)) {
                tokenMap.set(data.token, {
                  token: data.token,
                  userId: data.userId || uDoc.id,
                  email: data.email || '',
                  platform: data.platform || 'Desktop',
                  browser: data.browser || 'Unknown'
                });
              }
            });
          } catch (subErr) { /* ignore */ }
        }
      } catch (e: any) {
        console.warn('[Admin FCM Stats] users subcollection read notice:', e.message);
      }

      const devices = Array.from(tokenMap.values());
      res.json({ success: true, count: devices.length, devices });
    } catch (err: any) {
      console.error('[Admin FCM Stats] Error:', err.message);
      res.status(500).json({ error: err.message, count: 0, devices: [] });
    }
  });

  // Save Popup Configuration (Canonical Firestore document settings/popup ONLY)
  app.post("/api/admin/save-popup-config", async (req, res) => {
    try {
      const updateData: any = {};
      if (req.body.enabled !== undefined) {
        updateData.enabled = Boolean(req.body.enabled);
      }
      if (req.body.imageUrl !== undefined) {
        updateData.imageUrl = String(req.body.imageUrl || '').trim();
      }
      if (req.body.startAt !== undefined) {
        updateData.startAt = req.body.startAt || null;
      }
      if (req.body.endAt !== undefined) {
        updateData.endAt = req.body.endAt || null;
      }
      if (req.body.maxShows !== undefined) {
        updateData.maxShows = req.body.maxShows !== '' && req.body.maxShows !== null ? Number(req.body.maxShows) : 0;
      }
      if (req.body.frequency !== undefined) {
        updateData.frequency = req.body.frequency || 'every_visit';
      }

      await setDoc(doc(db, 'settings', 'popup'), updateData, { merge: true });
      console.log(`[Admin Save Popup API] Popup settings saved successfully (merged):`, updateData);
      res.json({ success: true, updated: updateData });
    } catch (err: any) {
      console.error('[Admin Save Popup API] Error saving popup config:', err.message);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Admin FCM Diagnostics Endpoint (Real backend state reflection)
  app.get("/api/admin/fcm-diagnose", async (req, res) => {
    try {
      const isInitialized = getApps().length > 0;
      let saInfo: any = null;
      if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
        try {
          const parsed = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
          saInfo = {
            client_email: parsed.client_email,
            project_id: parsed.project_id,
            type: parsed.type
          };
        } catch (e) {
          saInfo = { parseError: 'Failed to parse JSON' };
        }
      }

      let fcmHttpApiStatus = 'unknown';
      let iamDiagnosticMessage = '';
      let testError: any = null;

      if (isInitialized) {
        try {
          // Attempt dryRun send with a test message to inspect real FCM HTTP v1 API & IAM status
          await getMessaging().send({
            token: 'test_probe_token_for_iam_verification',
            notification: { title: 'IAM Diagnostic Probe', body: 'Testing' }
          }, true);
          fcmHttpApiStatus = 'accessible';
        } catch (probeErr: any) {
          testError = {
            code: probeErr.code,
            message: probeErr.message
          };
          if (probeErr.message?.includes('cloudmessaging.messages.create') || probeErr.code === 'messaging/mismatched-credential') {
            fcmHttpApiStatus = 'iam_permission_missing';
            iamDiagnosticMessage = `Service account "${saInfo?.client_email}" requires the IAM permission "cloudmessaging.messages.create" (Role: "roles/firebasecloudmessaging.admin") on project "${saInfo?.project_id || 'laxmi-artworks'}".`;
          } else if (
            probeErr.code === 'messaging/invalid-registration-token' ||
            probeErr.code === 'messaging/registration-token-not-registered' ||
            probeErr.code === 'messaging/argument-error' ||
            probeErr.code === 'messaging/invalid-argument'
          ) {
            // If the probe reached token validation, FCM API & IAM are authorized!
            fcmHttpApiStatus = 'fcm_api_authorized_and_ready';
          }
        }
      }

      res.json({
        success: true,
        initialized: isInitialized,
        targetProjectId: saInfo?.project_id || "laxmi-artworks",
        serviceAccountEmail: saInfo?.client_email || "Application Default Credentials",
        requiredIAMPermission: "cloudmessaging.messages.create",
        requiredIAMRole: "roles/firebasecloudmessaging.admin",
        fcmHttpApiStatus,
        iamDiagnosticMessage: iamDiagnosticMessage || undefined,
        testError: testError || undefined
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Subscribe Token(s) to FCM Topic
  app.post("/api/subscribe-topic", async (req, res) => {
    const { token, tokens, topic = 'all_users' } = req.body;
    const rawList = Array.isArray(tokens) ? tokens : (token ? [token] : []);
    const tokenList = Array.from(new Set(rawList.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).map(t => t.trim())));
    if (!getApps().length) {
      return res.status(500).json({ error: 'Firebase Admin not initialized' });
    }
    if (!tokenList.length) {
      return res.status(400).json({ error: 'No valid tokens provided' });
    }
    try {
      const response = await getMessaging().subscribeToTopic(tokenList, topic);
      console.log(`[Topic API] Subscribed ${tokenList.length} token(s) to topic "${topic}"`);
      res.json({ success: true, response });
    } catch (err: any) {
      console.error('[Topic API] Topic subscription error:', err.message);
      res.status(500).json({ error: err.message });
    }
  });

  // Send Push Notification via FCM
  app.post("/api/send-push", async (req, res) => {
    const { token, title, body, url, userId, diagnosticId } = req.body;
    const resolvedDiagId = String(diagnosticId || req.body.data?.diagnosticId || '');
    const safeTokenPreview = token ? `${token.substring(0, 8)}...${token.substring(token.length - 6)}` : 'none';
    console.log(`[Push API] Attempting to send push to token: ${safeTokenPreview} | diagId: ${resolvedDiagId || 'none'}`);
    
    let saInfo: any = null;
    if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
      try {
        saInfo = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
      } catch (e) {}
    }
    const adminSdkProjectId = saInfo?.project_id || "laxmi-artworks";
    const serviceAccountEmail = saInfo?.client_email || "Application Default Credentials";

    if (!getApps().length) {
      console.error('[Push API] Firebase Admin not configured.');
      return res.status(500).json({
        success: false,
        status: 'REQUEST_FAILED',
        error: 'Firebase Admin not configured',
        adminSdkProjectId,
        serviceAccountEmail,
        targetToken: token || '',
        tokenPreview: safeTokenPreview,
        diagnosticId: resolvedDiagId
      });
    }
    if (!token) {
      console.error('[Push API] Missing token.');
      return res.status(400).json({
        success: false,
        status: 'REQUEST_FAILED',
        error: 'Missing target FCM token',
        adminSdkProjectId,
        serviceAccountEmail,
        diagnosticId: resolvedDiagId
      });
    }
    try {
      const message: any = {
        token,
        notification: {
          title: String(title || 'Laxmi Artworks'),
          body: String(body || '')
        },
        data: {
          diagnosticId: resolvedDiagId,
          title: String(title || 'Laxmi Artworks'),
          body: String(body || ''),
          url: String(url || '/'),
          click_action: String(url || '/')
        },
        webpush: {
          headers: {
            Urgency: 'high',
            TTL: '86400'
          },
          notification: {
            title: String(title || 'Laxmi Artworks'),
            body: String(body || ''),
            icon: '/icon-192.png',
            badge: '/icon-192.png',
            requireInteraction: false
          },
          fcmOptions: {
            link: String(url || '/')
          }
        }
      };
      const response = await getMessaging().send(message);
      console.log(`[Push API] Successfully sent message to ${safeTokenPreview} | messageId: ${response} | diagId: ${resolvedDiagId}`);
      res.json({
        success: true,
        status: 'REQUEST_ACCEPTED',
        messageId: response,
        diagnosticId: resolvedDiagId,
        targetToken: token,
        tokenPreview: safeTokenPreview,
        adminSdkProjectId,
        serviceAccountEmail
      });
    } catch (err: any) {
      console.error(`[Push API] FCM Error for ${safeTokenPreview}:`, err.message, '| Code:', err.code);
      
      // Remove invalid token from Firestore if permanently invalid
      if (err.code === 'messaging/invalid-registration-token' || 
          err.code === 'messaging/registration-token-not-registered') {
        console.log(`[Push API] Token is invalid or expired. Removing token: ${safeTokenPreview}`);
        try {
          const fcmTokensRef = collection(db, 'fcm_tokens');
          const snapshot = await getDocs(fcmTokensRef);
          for (const docSnap of snapshot.docs) {
            const data = docSnap.data();
            if (Array.isArray(data.tokens) && data.tokens.includes(token)) {
              const newTokens = data.tokens.filter((t: string) => t !== token);
              await updateDoc(doc(db, 'fcm_tokens', docSnap.id), { tokens: newTokens });
            } else if (data.token === token) {
              await deleteDoc(doc(db, 'fcm_tokens', docSnap.id));
            }
          }
        } catch (delErr) {
          console.error('[Push API] Failed to delete token:', delErr);
        }
      }
      
      res.status(500).json({
        success: false,
        status: 'REQUEST_FAILED',
        error: err.message,
        code: err.code || 'FCM_ERROR',
        diagnosticId: resolvedDiagId,
        targetToken: token,
        tokenPreview: safeTokenPreview,
        adminSdkProjectId,
        serviceAccountEmail
      });
    }
  });

  // Broadcast Push Notification (Supports topic OR token multicast)
  app.post(["/api/broadcast-push", "/api/admin/broadcast-push"], async (req, res) => {
    const { tokens, topic, title, body, url } = req.body;
    console.log(`[Push API] Broadcast requested. Topic: ${topic || 'none'}, Tokens count: ${tokens?.length || 0}`);
    
    if (!getApps().length) {
      console.error('[Push API] Firebase Admin not configured.');
      return res.status(500).json({ error: 'Firebase Admin not configured' });
    }

    try {
      if (topic) {
        const response = await getMessaging().send({
          topic,
          notification: {
            title: String(title || 'Laxmi Artworks'),
            body: String(body || '')
          },
          data: {
            title: String(title || 'Laxmi Artworks'),
            body: String(body || ''),
            url: String(url || '/')
          },
          webpush: {
            headers: { Urgency: 'high' },
            notification: {
              title: String(title || 'Laxmi Artworks'),
              body: String(body || ''),
              icon: '/icon-192.png',
              badge: '/icon-192.png'
            },
            fcmOptions: { link: String(url || '/') }
          }
        });
        console.log(`[Push API] Topic broadcast sent successfully: ${response}`);
        return res.json({ success: true, messageId: response });
      }
      
      const sanitizedTokens: string[] = Array.isArray(tokens)
        ? Array.from(new Set(tokens.filter((t: any): t is string => typeof t === 'string' && t.trim().length > 0).map((t: string) => t.trim())))
        : [];

      if (!sanitizedTokens.length) {
        console.error('[Push API] Missing valid tokens or topic.');
        return res.status(400).json({ error: 'Missing valid tokens or topic' });
      }

      let totalSuccess = 0;
      let totalFailure = 0;
      const deviceResults: any[] = [];
      const cleanupPromises: Promise<any>[] = [];
      const BATCH_SIZE = 500;

      for (let i = 0; i < sanitizedTokens.length; i += BATCH_SIZE) {
        const batchTokens = sanitizedTokens.slice(i, i + BATCH_SIZE);
        const message: any = {
          tokens: batchTokens,
          notification: {
            title: String(title || 'Laxmi Artworks'),
            body: String(body || '')
          },
          data: {
            title: String(title || 'Laxmi Artworks'),
            body: String(body || ''),
            url: String(url || '/')
          },
          webpush: {
            headers: { Urgency: 'high' },
            notification: {
              title: String(title || 'Laxmi Artworks'),
              body: String(body || ''),
              icon: '/icon-192.png',
              badge: '/icon-192.png'
            },
            fcmOptions: { link: String(url || '/') }
          }
        };
        const response = await getMessaging().sendEachForMulticast(message);
        totalSuccess += response.successCount;
        totalFailure += response.failureCount;

        for (let idx = 0; idx < batchTokens.length; idx++) {
          const targetToken = batchTokens[idx];
          const resp = response.responses[idx];
          const tokenPreview = targetToken.length > 16
            ? `${targetToken.substring(0, 8)}...${targetToken.substring(targetToken.length - 6)}`
            : targetToken;

          let cleanupAction = 'Active (No cleanup needed)';
          const errorCode = resp.error?.code || null;
          const errorMessage = resp.error?.message || null;

          if (!resp.success) {
            if (errorCode === 'messaging/invalid-registration-token' ||
                errorCode === 'messaging/registration-token-not-registered') {
              cleanupAction = 'Stale registration cleaned up from Firestore';
              cleanupPromises.push((async () => {
                try {
                  const fcmSnap = await getDocs(collection(db, 'fcm_tokens'));
                  for (const docSnap of fcmSnap.docs) {
                    const data = docSnap.data();
                    if (Array.isArray(data.tokens) && data.tokens.includes(targetToken)) {
                      const filtered = data.tokens.filter((t: string) => t !== targetToken);
                      await updateDoc(doc(db, 'fcm_tokens', docSnap.id), { tokens: filtered });
                    } else if (data.token === targetToken) {
                      await deleteDoc(doc(db, 'fcm_tokens', docSnap.id));
                    }
                  }
                } catch (e) { /* ignore */ }
              })());
            } else if (errorCode === 'messaging/mismatched-credential') {
              cleanupAction = 'Config mismatch (Sender ID / Project ID mismatch)';
            } else if (errorCode === 'messaging/invalid-argument') {
              cleanupAction = 'Payload format invalid or target malformed';
            } else {
              cleanupAction = 'Delivery failure logged';
            }
          }

          deviceResults.push({
            token: targetToken,
            tokenPreview,
            success: resp.success,
            messageId: resp.messageId || null,
            errorCode,
            errorMessage,
            cleanupAction,
            timestamp: Date.now()
          });
        }
      }

      console.log(`[Push API] Broadcast success count: ${totalSuccess}, failure count: ${totalFailure}`);
      await Promise.allSettled(cleanupPromises);

      res.json({
        success: true,
        response: {
          successCount: totalSuccess,
          failureCount: totalFailure,
          totalCount: sanitizedTokens.length,
          deviceResults
        }
      });
    } catch (err: any) {
      console.error('[Push API] FCM Broadcast Error:', err.message);
      res.status(500).json({ error: err.message });
    }
  });

  // Notification Composer API (Professional Admin Multicast with Server Idempotency & Per-Device Breakdown)
  app.post("/api/admin/send-composed-notification", async (req, res) => {
    const {
      notificationId,
      type = 'general',
      audienceType = 'all',
      targetUserIds = [],
      orderId,
      title,
      body,
      iconUrl = '/icon-192.png',
      imageUrl,
      clickUrl = '/',
      adminEmail = 'admin'
    } = req.body;

    console.log(`[Composer API] Request received: id=${notificationId}, type=${type}, audience=${audienceType}, orderId=${orderId || 'none'}`);

    if (!getApps().length) {
      return res.status(500).json({ success: false, error: 'Firebase Admin SDK not initialized on server' });
    }

    // 1. Core Field Validations
    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, error: 'Notification title is required' });
    }
    if (!body || !body.trim()) {
      return res.status(400).json({ success: false, error: 'Notification message body is required' });
    }
    if (!notificationId || typeof notificationId !== 'string') {
      return res.status(400).json({ success: false, error: 'Valid notificationId is required for server idempotency' });
    }

    // 2. Click Destination Validation & Sanitization
    let sanitizedClickUrl = '/';
    if (clickUrl && typeof clickUrl === 'string') {
      const trimmed = clickUrl.trim();
      if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
        sanitizedClickUrl = trimmed;
      } else {
        try {
          const parsed = new URL(trimmed);
          if (parsed.protocol === 'https:' && (
            parsed.hostname.includes('laxmiartworks') || 
            parsed.hostname.includes('run.app') || 
            parsed.hostname.includes('localhost')
          )) {
            sanitizedClickUrl = parsed.pathname + parsed.search + parsed.hash;
          } else {
            return res.status(400).json({ 
              success: false, 
              error: 'Invalid click destination. Destination must be an internal Laxmi Artworks route or HTTPS production domain URL.' 
            });
          }
        } catch (e) {
          sanitizedClickUrl = '/';
        }
      }
    }

    // 3. Server-Side Idempotency Check
    const notifLogRef = doc(db, 'notification_logs', notificationId);
    try {
      const existingLog = await getDoc(notifLogRef);
      if (existingLog.exists()) {
        const logData = existingLog.data();
        if (logData.status === 'SENDING' || logData.status === 'SENT' || logData.status === 'PARTIAL_FAILURE') {
          console.warn(`[Composer API] Duplicate send attempt prevented for notificationId: ${notificationId}`);
          return res.status(409).json({
            success: false,
            error: 'Duplicate send prevented: This notification has already been processed or is currently in flight.',
            notificationId,
            existingStatus: logData.status
          });
        }
      }
    } catch (e) {
      // Continue if query fails
    }

    // Record in-flight status
    await setDoc(notifLogRef, {
      notificationId,
      type,
      audienceType,
      title: title.trim(),
      body: body.trim(),
      iconUrl: iconUrl || '/icon-192.png',
      imageUrl: imageUrl ? imageUrl.trim() : null,
      clickUrl: sanitizedClickUrl,
      createdAt: Date.now(),
      createdBy: adminEmail || 'admin',
      status: 'SENDING',
      targetDeviceCount: 0,
      successCount: 0,
      failureCount: 0,
      orderId: orderId || null
    }, { merge: true });

    try {
      const tokens = new Set<string>();
      const resolvedUserIds = new Set<string>();
      const userTokensMap = new Map<string, string[]>();

      // 4. Target User & Device Resolution
      if (type === 'order' && orderId) {
        // Look up order in Firestore to strictly lock recipient to the order owner
        let orderDoc = await getDoc(doc(db, 'orders', orderId));
        let orderData = orderDoc.exists() ? orderDoc.data() : null;

        // If not found by doc id, search by orderId field
        if (!orderData) {
          const qOrder = query(collection(db, 'orders'), where('orderId', '==', orderId), limit(1));
          const qSnap = await getDocs(qOrder);
          if (!qSnap.empty) {
            orderDoc = qSnap.docs[0];
            orderData = orderDoc.data();
          }
        }

        if (!orderData) {
          await updateDoc(notifLogRef, { status: 'FAILED', error: `Order #${orderId} does not exist.` });
          return res.status(404).json({ success: false, error: `Order #${orderId} was not found.` });
        }

        const ownerId = orderData.userId;
        const ownerEmail = orderData.email;
        if (ownerId) resolvedUserIds.add(ownerId);

        // Fetch owner tokens
        if (ownerId && ownerId !== 'guest') {
          try {
            const subCol = await getDocs(collection(db, 'users', ownerId, 'notificationTokens'));
            subCol.forEach(d => {
              const dt = d.data();
              if (dt.token && dt.enabled !== false) tokens.add(dt.token);
            });
            const fcmDoc = await getDocs(query(collection(db, 'fcm_tokens'), where('userId', '==', ownerId)));
            fcmDoc.forEach(d => {
              const dt = d.data();
              if (Array.isArray(dt.tokens)) dt.tokens.forEach((t: string) => tokens.add(t));
              else if (dt.token) tokens.add(dt.token);
            });
          } catch (e) {}
        }
        if (ownerEmail) {
          try {
            const fcmEmailDoc = await getDocs(query(collection(db, 'fcm_tokens'), where('email', '==', ownerEmail.toLowerCase())));
            fcmEmailDoc.forEach(d => {
              const dt = d.data();
              if (Array.isArray(dt.tokens)) dt.tokens.forEach((t: string) => tokens.add(t));
              else if (dt.token) tokens.add(dt.token);
            });
          } catch (e) {}
        }
      } else if (audienceType === 'individual' || audienceType === 'selected') {
        const uids: string[] = Array.isArray(targetUserIds) ? targetUserIds : [targetUserIds];
        for (const uId of uids) {
          if (!uId) continue;
          resolvedUserIds.add(uId);
          const uTokens: string[] = [];

          // Query users/{uId}/notificationTokens
          try {
            const subCol = await getDocs(collection(db, 'users', uId, 'notificationTokens'));
            subCol.forEach(d => {
              const dt = d.data();
              if (dt.token && dt.enabled !== false) {
                tokens.add(dt.token);
                uTokens.push(dt.token);
              }
            });
          } catch (e) {}

          // Query fcm_tokens where userId == uId
          try {
            const fcmDoc = await getDocs(query(collection(db, 'fcm_tokens'), where('userId', '==', uId)));
            fcmDoc.forEach(d => {
              const dt = d.data();
              if (Array.isArray(dt.tokens)) {
                dt.tokens.forEach((t: string) => { tokens.add(t); uTokens.push(t); });
              } else if (dt.token) {
                tokens.add(dt.token);
                uTokens.push(dt.token);
              }
            });
          } catch (e) {}

          userTokensMap.set(uId, uTokens);
        }
      } else {
        // audienceType === 'all'
        try {
          const fcmSnap = await getDocs(collection(db, 'fcm_tokens'));
          fcmSnap.forEach(d => {
            const dt = d.data();
            const uId = dt.userId || d.id;
            if (uId) resolvedUserIds.add(uId);
            if (Array.isArray(dt.tokens)) {
              dt.tokens.forEach((t: string) => tokens.add(t));
            } else if (dt.token) {
              tokens.add(dt.token);
            }
          });
        } catch (e) {}
      }

      // 5. User Notification Preferences Check (Respect Promotional Opt-Out)
      if (type === 'promotion') {
        const optedOutTokens = new Set<string>();
        for (const uId of resolvedUserIds) {
          try {
            const prefDoc = await getDoc(doc(db, 'notification_preferences', uId));
            if (prefDoc.exists() && prefDoc.data().promotions === false) {
              console.log(`[Composer API] User ${uId} has opted out of promotional push notifications.`);
              const userTokens = userTokensMap.get(uId) || [];
              userTokens.forEach(t => optedOutTokens.add(t));
            }
          } catch (e) {}
        }
        optedOutTokens.forEach(t => tokens.delete(t));
      }

      const tokenList = Array.from(tokens);
      if (!tokenList.length) {
        await updateDoc(notifLogRef, {
          status: 'FAILED',
          targetDeviceCount: 0,
          successCount: 0,
          failureCount: 0,
          error: 'No active device registrations found for target audience.'
        });
        return res.status(400).json({
          success: false,
          error: 'No active registered device tokens found for the selected audience or users have opted out.',
          targetDeviceCount: 0
        });
      }

      console.log(`[Composer API] Sending to ${tokenList.length} unique active tokens across ${resolvedUserIds.size} users.`);

      // 6. Safe Multicast Batching (Max 500 devices per batch)
      let totalSuccess = 0;
      let totalFailure = 0;
      const deviceResults: any[] = [];
      const cleanupPromises: Promise<any>[] = [];
      const BATCH_SIZE = 500;

      for (let i = 0; i < tokenList.length; i += BATCH_SIZE) {
        const batchTokens = tokenList.slice(i, i + BATCH_SIZE);
        const multicastMessage: any = {
          tokens: batchTokens,
          notification: {
            title: title.trim(),
            body: body.trim()
          },
          data: {
            title: title.trim(),
            body: body.trim(),
            url: sanitizedClickUrl,
            click_action: sanitizedClickUrl,
            notificationId,
            type
          },
          webpush: {
            headers: { Urgency: 'high' },
            notification: {
              title: title.trim(),
              body: body.trim(),
              icon: '/icon-192.png',
              badge: '/icon-192.png',
              ...(imageUrl ? { image: imageUrl.trim() } : {}),
              requireInteraction: false
            },
            fcmOptions: {
              link: sanitizedClickUrl
            }
          }
        };

        const response = await getMessaging().sendEachForMulticast(multicastMessage);
        totalSuccess += response.successCount;
        totalFailure += response.failureCount;

        for (let idx = 0; idx < batchTokens.length; idx++) {
          const targetToken = batchTokens[idx];
          const resp = response.responses[idx];
          const tokenPreview = targetToken.length > 16
            ? `${targetToken.substring(0, 8)}...${targetToken.substring(targetToken.length - 6)}`
            : targetToken;

          let cleanupAction = 'Active (No cleanup needed)';
          const errorCode = resp.error?.code || null;
          const errorMessage = resp.error?.message || null;

          if (!resp.success) {
            if (errorCode === 'messaging/invalid-registration-token' ||
                errorCode === 'messaging/registration-token-not-registered') {
              cleanupAction = 'Stale registration cleaned up from Firestore';
              cleanupPromises.push((async () => {
                try {
                  const fcmSnap = await getDocs(collection(db, 'fcm_tokens'));
                  for (const docSnap of fcmSnap.docs) {
                    const data = docSnap.data();
                    if (data.tokens && data.tokens.includes(targetToken)) {
                      const filtered = data.tokens.filter((t: string) => t !== targetToken);
                      await updateDoc(doc(db, 'fcm_tokens', docSnap.id), { tokens: filtered });
                    } else if (data.token === targetToken) {
                      await deleteDoc(doc(db, 'fcm_tokens', docSnap.id));
                    }
                  }
                } catch (e) {}
              })());
            } else if (errorCode === 'messaging/mismatched-credential') {
              cleanupAction = 'Config mismatch (Sender ID / Project ID mismatch)';
            } else if (errorCode === 'messaging/invalid-argument') {
              cleanupAction = 'Payload format invalid or target malformed';
            } else {
              cleanupAction = 'Delivery failure logged';
            }
          }

          deviceResults.push({
            token: targetToken,
            tokenPreview,
            success: resp.success,
            messageId: resp.messageId || null,
            errorCode,
            errorMessage,
            cleanupAction,
            timestamp: Date.now()
          });
        }
      }

      await Promise.allSettled(cleanupPromises);

      const finalStatus = totalFailure === 0 ? 'SENT' : (totalSuccess > 0 ? 'PARTIAL_FAILURE' : 'FAILED');

      // 7. Persist Canonical Delivery Log to Firestore
      await updateDoc(notifLogRef, {
        status: finalStatus,
        targetUserIds: Array.from(resolvedUserIds),
        targetDeviceCount: tokenList.length,
        successCount: totalSuccess,
        failureCount: totalFailure,
        deviceResults: deviceResults.slice(0, 100),
        completedAt: Date.now()
      });

      console.log(`[Composer API] Finished: status=${finalStatus}, devices=${tokenList.length}, success=${totalSuccess}, failed=${totalFailure}`);

      res.json({
        success: true,
        notificationId,
        status: finalStatus,
        targetDeviceCount: tokenList.length,
        successCount: totalSuccess,
        failureCount: totalFailure,
        deviceResults
      });

    } catch (err: any) {
      console.error('[Composer API] Critical execution error:', err);
      await updateDoc(notifLogRef, { status: 'FAILED', error: err.message });
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Admin Notification History Endpoint
  app.get("/api/admin/notification-logs", async (req, res) => {
    try {
      const qLogs = query(collection(db, 'notification_logs'), orderBy('createdAt', 'desc'), limit(50));
      const snap = await getDocs(qLogs);
      const logs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      res.json({ success: true, logs });
    } catch (err: any) {
      console.error('[Notification History API] Error:', err.message);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // User Notification Preferences Endpoints
  app.get("/api/notification-preferences/:userId", async (req, res) => {
    const { userId } = req.params;
    try {
      const pDoc = await getDoc(doc(db, 'notification_preferences', userId));
      if (pDoc.exists()) {
        res.json({ success: true, preferences: pDoc.data() });
      } else {
        res.json({
          success: true,
          preferences: { orders: true, payments: true, promotions: true, general: true }
        });
      }
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post("/api/notification-preferences/:userId", async (req, res) => {
    const { userId } = req.params;
    const { orders = true, payments = true, promotions = true, general = true } = req.body;
    try {
      const payload = {
        orders: Boolean(orders),
        payments: Boolean(payments),
        promotions: Boolean(promotions),
        general: Boolean(general),
        updatedAt: Date.now()
      };
      await setDoc(doc(db, 'notification_preferences', userId), payload, { merge: true });
      res.json({ success: true, preferences: payload });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post("/api/send-invoice", async (req, res) => {
    const { email, order, pdfBase64, orderId: reqOrderId, customerName: reqCustomerName } = req.body;
    
    try {
      let currentOrder = order || null;
      let orderId = reqOrderId || currentOrder?.orderId || currentOrder?.id;
      let customerEmail = (email || currentOrder?.email || '').trim();
      let customerName = reqCustomerName || currentOrder?.name || '';

      // If order data or customer email is missing, lookup from database by order ID
      if ((!currentOrder || !customerEmail) && orderId) {
        try {
          const orderDoc = await getDoc(doc(db, 'orders', orderId));
          if (orderDoc.exists()) {
            currentOrder = { id: orderDoc.id, ...orderDoc.data() };
          } else {
            const q = query(collection(db, 'orders'), where('orderId', '==', orderId), limit(1));
            const snap = await getDocs(q);
            if (!snap.empty) {
              currentOrder = { id: snap.docs[0].id, ...snap.docs[0].data() };
            }
          }
          if (currentOrder) {
            customerEmail = customerEmail || (currentOrder.email || '').trim();
            customerName = customerName || currentOrder.name || '';
            orderId = currentOrder.orderId || currentOrder.id || orderId;
          }
        } catch (dbErr: any) {
          console.warn('[INVOICE] Order lookup error:', dbErr.message);
        }
      }

      if (!customerEmail) {
        return res.status(400).json({ success: false, error: 'Customer email address is not available for this order.' });
      }
      
      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(customerEmail)) {
        return res.status(400).json({ success: false, error: 'Invalid customer email format.' });
      }

      if (!pdfBase64 || typeof pdfBase64 !== 'string') {
        return res.status(400).json({ success: false, error: 'Invoice PDF attachment is missing or broken.' });
      }

      console.log(`[INVOICE] Request received for ${customerEmail} (Order: ${orderId})`);
      
      const effectiveOrderId = orderId || currentOrder?.id || 'Document';
      const effectiveCustomerName = customerName || 'Valued Customer';
      const base64Content = pdfBase64.includes('base64,') ? pdfBase64.split('base64,')[1] : pdfBase64;

      const brevoApiKey = (process.env.BREVO_API_KEY || '').trim().replace(/^["']|["']$/g, '');
      const brevoFromEmail = (process.env.BREVO_FROM_EMAIL || '').trim().replace(/^["']|["']$/g, '');
      const brevoFromName = (process.env.BREVO_FROM_NAME || 'Laxmi Artworks').trim().replace(/^["']|["']$/g, '');

      if (!brevoApiKey) {
        throw new Error('Brevo API key not configured. Please set BREVO_API_KEY in your environment variables.');
      }

      const senderEmail = brevoFromEmail || process.env.EMAIL_FROM || process.env.GMAIL_USER || 'gargsubhalaxmi@gmail.com';
      const senderName = brevoFromName || 'Laxmi Artworks';

      console.log(`[INVOICE] Sending email to ${customerEmail} via Brevo HTTPS API (sender: ${senderName} <${senderEmail}>)...`);
      
      const payload = {
        sender: {
          name: senderName,
          email: senderEmail
        },
        to: [
          {
            email: customerEmail,
            name: effectiveCustomerName
          }
        ],
        subject: `Invoice for Order ${effectiveOrderId} - Laxmi Artworks`,
        textContent: `Hello ${effectiveCustomerName},

Please find attached the invoice for your Laxmi Artworks order ${effectiveOrderId}.

Thank you for choosing Laxmi Artworks.`,
        htmlContent: `<div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
  <p>Hello <strong>${effectiveCustomerName}</strong>,</p>
  <p>Please find attached the invoice for your Laxmi Artworks order <strong>${effectiveOrderId}</strong>.</p>
  <p>Thank you for choosing Laxmi Artworks.</p>
</div>`,
        attachment: [
          {
            name: `Invoice-${effectiveOrderId}.pdf`,
            content: base64Content
          }
        ]
      };

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      try {
        const apiRes = await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: {
            'api-key': brevoApiKey,
            'Content-Type': 'application/json',
            'accept': 'application/json'
          },
          body: JSON.stringify(payload),
          signal: controller.signal
        });
        clearTimeout(timeoutId);

        const resData: any = await apiRes.json().catch(() => ({}));
        if (!apiRes.ok) {
          const errorMsg = resData.message || resData.error || `HTTP ${apiRes.status} from Brevo API`;
          throw new Error(`Brevo API error: ${errorMsg}`);
        }

        console.log(`[INVOICE] Email sent successfully via Brevo API: ${resData.messageId || 'Success'}`);
        return res.json({ success: true, messageId: resData.messageId, provider: 'brevo' });
      } catch (fetchErr: any) {
        clearTimeout(timeoutId);
        if (fetchErr.name === 'AbortError' || fetchErr.message?.includes('abort')) {
          throw new Error('Brevo API request timed out after 15 seconds.');
        }
        throw fetchErr;
      }
    } catch (err: any) {
      console.error('[INVOICE] FAILED:', err.message);
      return res.status(500).json({ success: false, error: err.message || 'Failed to send invoice via Email API.' });
    }
  });

  app.post("/api/notify-shipment", async (req, res) => {
    const { email, orderId, courierPartner, trackingId, estimatedDelivery, status } = req.body;
    const customerEmail = String(email || '').trim();
    if (!customerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      return res.status(400).json({ success: false, error: 'Valid customer email is required' });
    }

    const subject = `Shipment Update for Order ${orderId || ''}`.trim();
    const textBody = `Your order ${orderId || ''} shipment status has been updated to: ${status || 'Dispatched'}.

Courier: ${courierPartner || 'N/A'}
Tracking ID: ${trackingId || 'N/A'}
Estimated Delivery: ${estimatedDelivery || 'N/A'}

You can track your order using the provided tracking ID.`;

    const brevoApiKey = (process.env.BREVO_API_KEY || '').trim().replace(/^["']|["']$/g, '');
    const brevoFromEmail = (process.env.BREVO_FROM_EMAIL || '').trim().replace(/^["']|["']$/g, '');
    const brevoFromName = (process.env.BREVO_FROM_NAME || 'Laxmi Artworks').trim().replace(/^["']|["']$/g, '');

    if (brevoApiKey) {
      const senderEmail = brevoFromEmail || process.env.EMAIL_FROM || process.env.GMAIL_USER || 'gargsubhalaxmi@gmail.com';
      const senderName = brevoFromName || 'Laxmi Artworks';
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);
      try {
        const apiRes = await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: {
            'api-key': brevoApiKey,
            'Content-Type': 'application/json',
            'accept': 'application/json'
          },
          body: JSON.stringify({
            sender: { name: senderName, email: senderEmail },
            to: [{ email: customerEmail }],
            subject,
            textContent: textBody
          }),
          signal: controller.signal
        });
        clearTimeout(timeoutId);
        const resData: any = await apiRes.json().catch(() => ({}));
        if (!apiRes.ok) {
          throw new Error(resData.message || resData.error || `HTTP ${apiRes.status} from Brevo API`);
        }
        return res.json({ success: true, messageId: resData.messageId, provider: 'brevo' });
      } catch (err: any) {
        clearTimeout(timeoutId);
        console.error("[SHIPMENT] Brevo email error:", err.message);
        return res.status(500).json({ success: false, error: err.message });
      }
    }

    if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
      return res.status(500).json({ success: false, error: 'Email credentials not configured' });
    }

    try {
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: process.env.GMAIL_USER,
          pass: process.env.GMAIL_APP_PASSWORD
        }
      });

      await transporter.sendMail({
        from: process.env.GMAIL_USER,
        to: customerEmail,
        subject,
        text: textBody
      });
      res.json({ success: true, provider: 'smtp' });
    } catch (err: any) {
      console.error("[SHIPMENT] Email error:", err.message);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Authenticate server
  const auth = getAuth(firebaseApp);
  try {
    await signInWithEmailAndPassword(auth, 'server@laxmiartworks.local', 'ServerSecure123!');
    console.log('[Server] Authenticated to Firebase successfully.');
  } catch (err) {
    console.log('[Server] User not found, creating server user...');
    try {
      await createUserWithEmailAndPassword(auth, 'server@laxmiartworks.local', 'ServerSecure123!');
      console.log('[Server] Created and authenticated server user successfully.');
    } catch (createErr: any) {
      console.error('[Server] Failed to authenticate to Firebase:', createErr?.message || createErr);
    }
  }

  // Start background tasks
  verifyPaymentsBackground();
  setInterval(verifyPaymentsBackground, 30000); // Check every 30s
  startOrderWatcher();

  // Ensure unmatched /api/* endpoints return JSON 404 instead of SPA HTML
  app.all('/api/*', (req, res) => {
    res.status(404).json({ success: false, error: `API endpoint not found: ${req.method} ${req.path}` });
  });

  // Serve public images directly without authentication so social crawlers (WhatsApp, Facebook, Telegram) always fetch /images/og-preview.jpg cleanly
  const publicImagesPath = path.join(process.cwd(), 'public', 'images');
  if (fs.existsSync(publicImagesPath)) {
    app.use('/images', express.static(publicImagesPath, {
      maxAge: '1d',
      setHeaders: (res) => {
        res.setHeader('Cache-Control', 'public, max-age=86400');
      }
    }));
  }

  const resolvePublicSiteOrigin = (req: express.Request): string => {
    const candidates = [
      process.env.PUBLIC_SITE_URL,
      process.env.SITE_URL,
      process.env.RENDER_EXTERNAL_URL,
      process.env.APP_URL,
    ];
    for (const raw of candidates) {
      const val = (raw || '').trim().replace(/\/+$/, '');
      if (val && /^https:\/\//i.test(val) && !/localhost|127\.0\.0\.1|ais-dev-/i.test(val)) {
        return val;
      }
    }
    const forwardedHost = String(req.headers['x-forwarded-host'] || req.get('host') || '').split(',')[0].trim();
    if (forwardedHost && !/localhost|127\.0\.0\.1|ais-dev-/i.test(forwardedHost)) {
      return `https://${forwardedHost}`;
    }
    return 'https://www.laxmiartworks.com';
  };

  const injectSocialMeta = (html: string, origin: string, reqPath: string): string => {
    const safeOrigin = origin.replace(/\/+$/, '');
    const normalizedPath = reqPath && reqPath.startsWith('/') ? reqPath.split('?')[0] : '/';
    const canonicalUrl = `${safeOrigin}${normalizedPath}`;
    const previewImageUrl = `${safeOrigin}/images/og-preview.jpg`;
    return html
      .replace(/https:\/\/www\.laxmiartworks\.com\/images\/og-preview\.jpg/g, previewImageUrl)
      .replace(/https:\/\/www\.laxmiartworks\.com\/(?!images\/og-preview\.jpg)/g, canonicalUrl);
  };

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    const distIndexPath = path.join(distPath, 'index.html');
    const cachedIndexHtml = fs.existsSync(distIndexPath) ? fs.readFileSync(distIndexPath, 'utf-8') : '';

    app.use(express.static(distPath, { index: false }));
    app.get('*', (req, res) => {
      if (cachedIndexHtml) {
        const origin = resolvePublicSiteOrigin(req);
        const htmlWithMeta = injectSocialMeta(cachedIndexHtml, origin, req.path || '/');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.send(htmlWithMeta);
      }
      return res.sendFile(distIndexPath);
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
