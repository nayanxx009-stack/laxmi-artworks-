import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  Mail,
  Lock,
  User as UserIcon,
  Eye,
  EyeOff,
  ArrowLeft,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../lib/auth';

type AuthTab = 'signin' | 'signup';
type ButtonMorphPhase = 'idle' | 'pending' | 'expanding' | 'reversing';
type TransitionSource = 'email' | 'google' | null;

interface AuthPageProps {
  initialTab?: AuthTab;
}

interface ExpandOrigin {
  cx: number;
  cy: number;
  size: number;
  scale: number;
  source: 'email' | 'google';
}

function getSafeNextPath(next: string | null) {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next === '/account') return '/';
  return next;
}

function getAuthErrorMessage(err: any): string {
  const code = err?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'Incorrect email or password. Please check your details and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in instead.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network connection error. Please check your internet and try again.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Sign-in window was closed before completing. Please try again.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method is currently unavailable. Please try another option.';
    default:
      if (typeof err?.message === 'string' && err.message.toLowerCase().includes('cross-origin')) {
        return 'Popup was blocked by your browser. Please try again or open in a new tab.';
      }
      return 'Something went wrong. Please try again.';
  }
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  );
}

/**
 * Spawns a brief, non-blocking #111110 reveal curtain that fades away on the
 * destination route so the expanding circle transitions seamlessly with zero flash.
 */
function spawnRouteRevealCurtain(accentTint: 'orange' | 'ivory') {
  if (typeof document === 'undefined') return;
  const curtain = document.createElement('div');
  curtain.setAttribute('aria-hidden', 'true');
  const startGradient =
    accentTint === 'orange'
      ? 'radial-gradient(circle at 50% 50%, #C75A32 0%, #9E4323 48%, #111110 100%)'
      : 'radial-gradient(circle at 50% 50%, #1F1E1B 0%, #141412 55%, #111110 100%)';

  Object.assign(curtain.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '99999',
    pointerEvents: 'none',
    background: startGradient,
    backgroundColor: '#111110',
    opacity: '1',
    transform: 'scale(1)',
    transition: 'opacity 700ms cubic-bezier(0.22, 1, 0.36, 1), transform 700ms cubic-bezier(0.22, 1, 0.36, 1)',
    willChange: 'opacity, transform',
  });
  document.body.appendChild(curtain);

  const removeSafely = () => {
    if (curtain.parentNode) curtain.parentNode.removeChild(curtain);
  };

  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      curtain.style.opacity = '0';
      curtain.style.transform = 'scale(1.03)';
    });
  });

  window.setTimeout(removeSafely, 800);
}

interface CircleMorphButtonProps {
  id: string;
  type: 'submit' | 'button';
  variant: 'email' | 'google';
  phase: ButtonMorphPhase;
  disabled: boolean;
  label: string;
  onClick?: () => void;
  buttonRef: React.RefObject<HTMLButtonElement | null>;
  reducedMotion: boolean;
  icon?: React.ReactNode;
}

/**
 * Signature Laxmi Artworks button that smoothly morphs from an editorial
 * rectangle into a rotating circle while authentication completes.
 */
function CircleMorphButton({
  id,
  type,
  variant,
  phase,
  disabled,
  label,
  onClick,
  buttonRef,
  reducedMotion,
  icon,
}: CircleMorphButtonProps) {
  const isMorphed = phase === 'pending' || phase === 'expanding';
  const isEmail = variant === 'email';

  const bgClass = isEmail
    ? 'bg-[#C75A32] hover:bg-[#b54f2b] text-[#FAF6EC]'
    : 'bg-[#F1EBDD] hover:bg-[#FAF6EC] text-[#111110]';

  const ringStroke = isEmail ? '#F1EBDD' : '#C75A32';
  const ringTrack = isEmail ? 'rgba(241,235,221,0.28)' : 'rgba(17,17,16,0.16)';

  return (
    <div className="relative w-full h-[52px] flex items-center justify-center">
      <motion.button
        id={id}
        ref={buttonRef}
        type={type}
        onClick={onClick}
        disabled={disabled}
        aria-busy={isMorphed}
        aria-label={label}
        initial={false}
        animate={
          reducedMotion
            ? {
                width: '100%',
                height: 52,
                borderRadius: 0,
                opacity: phase === 'expanding' ? 0.92 : disabled && !isMorphed ? 0.55 : 1,
              }
            : isMorphed
              ? {
                  width: 52,
                  height: 52,
                  borderRadius: 9999,
                  scale: phase === 'expanding' ? 1.08 : 1,
                  opacity: phase === 'expanding' ? 0 : 1,
                }
              : {
                  width: '100%',
                  height: 52,
                  borderRadius: 0,
                  scale: 1,
                  opacity: disabled ? 0.55 : 1,
                }
        }
        transition={
          reducedMotion
            ? { duration: 0.16 }
            : phase === 'reversing'
              ? {
                  duration: 0.48,
                  ease: [0.22, 1, 0.36, 1],
                }
              : phase === 'expanding'
                ? {
                    duration: 0.28,
                    ease: [0.4, 0, 1, 1],
                  }
                : {
                    width: { duration: 0.62, ease: [0.22, 1, 0.36, 1] },
                    borderRadius: { duration: 0.56, ease: [0.22, 1, 0.36, 1] },
                    scale: { duration: 0.52, ease: [0.22, 1, 0.36, 1] },
                    opacity: { duration: 0.25 },
                  }
        }
        className={`relative overflow-hidden ${bgClass} font-semibold text-xs uppercase tracking-[0.18em] flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F1EBDD] focus-visible:ring-offset-2 focus-visible:ring-offset-[#111110] cursor-pointer disabled:cursor-not-allowed`}
      >
        {/* Rectangular Label & Icon */}
        <motion.span
          initial={false}
          animate={{
            opacity: isMorphed ? 0 : 1,
            scale: isMorphed ? 0.88 : 1,
          }}
          transition={{ duration: 0.24, ease: 'easeOut' }}
          className="inline-flex items-center justify-center gap-3 whitespace-nowrap shrink-0 px-4"
        >
          {icon}
          <span>{label}</span>
        </motion.span>

        {/* Rotating Circular Ring Layer (appears once morphed) */}
        <AnimatePresence>
          {isMorphed && (
            <motion.span
              key="orbital-loader"
              initial={{ opacity: 0, scale: 0.75 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.75 }}
              transition={{ duration: 0.32 }}
              className="absolute inset-0 flex items-center justify-center pointer-events-none"
              aria-hidden="true"
            >
              {reducedMotion ? (
                <Loader2
                  size={18}
                  className={isEmail ? 'text-[#F1EBDD] animate-spin' : 'text-[#111110] animate-spin'}
                />
              ) : (
                <motion.svg
                  viewBox="0 0 52 52"
                  className="w-[52px] h-[52px]"
                  initial={{ rotate: 0 }}
                  animate={{ rotate: 360 }}
                  transition={{
                    duration: 1.45,
                    ease: [0.42, 0, 0.58, 1],
                    repeat: Infinity,
                  }}
                >
                  <circle
                    cx="26"
                    cy="26"
                    r="18"
                    fill="none"
                    stroke={ringTrack}
                    strokeWidth="1.5"
                  />
                  <path
                    d="M 26 8 A 18 18 0 0 1 44 26"
                    fill="none"
                    stroke={ringStroke}
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <circle
                    cx="26"
                    cy="8"
                    r="1.75"
                    fill={ringStroke}
                  />
                </motion.svg>
              )}
              {!reducedMotion && (
                <span
                  className={`absolute font-display text-sm italic select-none ${
                    isEmail ? 'text-[#FAF6EC]' : 'text-[#111110]'
                  }`}
                >
                  L
                </span>
              )}
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
    </div>
  );
}

export default function AuthPage({ initialTab = 'signin' }: AuthPageProps) {
  const { user, loading: authLoading, loginWithGoogle, loginWithEmail, signupWithEmail, resetPassword } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const nextPath = getSafeNextPath(searchParams.get('next'));
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [activeTab, setActiveTab] = useState<AuthTab>(initialTab);

  // Shared / Sign In fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  // Create Account fields
  const [fullName, setFullName] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // UI feedback & duplicate-submit protection
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [error, setError] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Cinematic circle-morph & viewport expansion state
  const [emailPhase, setEmailPhase] = useState<ButtonMorphPhase>('idle');
  const [googlePhase, setGooglePhase] = useState<ButtonMorphPhase>('idle');
  const [expandOrigin, setExpandOrigin] = useState<ExpandOrigin | null>(null);
  const [transitionActive, setTransitionActive] = useState(false);

  const submittingRef = useRef(false);
  const transitioningRef = useRef(false);
  const activeSourceRef = useRef<TransitionSource>(null);
  const emailButtonRef = useRef<HTMLButtonElement | null>(null);
  const googleButtonRef = useRef<HTMLButtonElement | null>(null);
  const timersRef = useRef<number[]>([]);

  const clearScheduledTimers = useCallback(() => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    return () => {
      clearScheduledTimers();
    };
  }, [clearScheduledTimers]);

  // If already signed in and not mid-animation/signup success, redirect to destination
  useEffect(() => {
    if (!authLoading && user && !submittingRef.current && !transitioningRef.current && !successMessage) {
      navigate(nextPath, { replace: true });
    }
  }, [authLoading, user, navigate, nextPath, successMessage]);

  const isBusy = submitting || googleLoading || resetLoading || transitionActive;

  const reverseMorphAnimation = useCallback(
    (source: 'email' | 'google') => {
      const setPhase = source === 'email' ? setEmailPhase : setGooglePhase;
      setPhase('reversing');
      setExpandOrigin(null);
      setTransitionActive(false);
      transitioningRef.current = false;
      activeSourceRef.current = null;
      schedule(() => {
        setPhase('idle');
      }, prefersReducedMotion ? 100 : 500);
    },
    [prefersReducedMotion, schedule]
  );

  const playExpandTransitionAndNavigate = useCallback(
    (source: 'email' | 'google', message: string, targetPath: string) => {
      transitioningRef.current = true;
      setTransitionActive(true);
      setSuccessMessage(message);

      if (prefersReducedMotion) {
        schedule(() => {
          spawnRouteRevealCurtain(source === 'email' ? 'orange' : 'ivory');
          navigate(targetPath, { replace: true });
        }, 280);
        return;
      }

      const btn = source === 'email' ? emailButtonRef.current : googleButtonRef.current;
      const rect = btn?.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const cx = rect ? rect.left + rect.width / 2 : vw / 2;
      const cy = rect ? rect.top + rect.height / 2 : vh / 2;
      const size = rect ? Math.max(rect.height, 52) : 52;
      const maxCornerDist = Math.hypot(Math.max(cx, vw - cx), Math.max(cy, vh - cy));
      const scale = Math.ceil(((maxCornerDist * 2.18) / size) * 100) / 100;

      // Unhurried luxury beat so the rotating circle completes a graceful showcase before expanding
      const setPhase = source === 'email' ? setEmailPhase : setGooglePhase;
      schedule(() => {
        setExpandOrigin({ cx, cy, size, scale, source });
        setPhase('expanding');

        // Hold the centered brand wordmark briefly after full viewport coverage, then fade smoothly into the destination route (~3.55s total)
        schedule(() => {
          spawnRouteRevealCurtain(source === 'email' ? 'orange' : 'ivory');
          navigate(targetPath, { replace: true });
        }, 1900);
      }, 950);
    },
    [navigate, prefersReducedMotion, schedule]
  );

  const switchTab = (tab: AuthTab) => {
    if (isBusy || tab === activeTab) return;
    setActiveTab(tab);
    setError('');
    setErrorCode('');
    setSuccessMessage('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setEmailPhase('idle');
    setGooglePhase('idle');
    const search = searchParams.toString();
    const target = tab === 'signin' ? '/login' : '/signup';
    navigate(search ? `${target}?${search}` : target, { replace: true });
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || isBusy) return;

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    submittingRef.current = true;
    activeSourceRef.current = 'email';
    setSubmitting(true);
    setEmailPhase('pending');
    setError('');
    setErrorCode('');
    setSuccessMessage('');

    try {
      await loginWithEmail(cleanEmail, password, remember);
      playExpandTransitionAndNavigate('email', 'Signed in successfully.', nextPath);
    } catch (err: any) {
      setErrorCode(err?.code || '');
      setError(getAuthErrorMessage(err));
      reverseMorphAnimation('email');
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || isBusy) return;

    const cleanName = fullName.trim();
    const cleanEmail = email.trim();

    if (cleanName.length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match. Please re-enter them carefully.');
      return;
    }

    submittingRef.current = true;
    activeSourceRef.current = 'email';
    setSubmitting(true);
    setEmailPhase('pending');
    setError('');
    setErrorCode('');
    setSuccessMessage('');

    try {
      await signupWithEmail(cleanEmail, password, cleanName);
      playExpandTransitionAndNavigate(
        'email',
        'Account created! A verification link has been sent to your email.',
        nextPath
      );
    } catch (err: any) {
      setErrorCode(err?.code || '');
      setError(getAuthErrorMessage(err));
      reverseMorphAnimation('email');
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (submittingRef.current || isBusy) return;

    submittingRef.current = true;
    activeSourceRef.current = 'google';
    setGoogleLoading(true);
    setGooglePhase('pending');
    setError('');
    setErrorCode('');
    setSuccessMessage('');

    try {
      await loginWithGoogle(activeTab === 'signin' ? remember : true);
      playExpandTransitionAndNavigate('google', 'Signed in with Google.', nextPath);
    } catch (err: any) {
      setErrorCode(err?.code || '');
      setError(getAuthErrorMessage(err));
      reverseMorphAnimation('google');
      submittingRef.current = false;
      setGoogleLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (isBusy) return;
    setError('');
    setErrorCode('');
    setSuccessMessage('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Enter your email address above first, then click Forgot password.');
      return;
    }

    setResetLoading(true);
    try {
      await resetPassword(cleanEmail);
      setSuccessMessage('Password reset email sent. Please check your inbox and spam folder.');
    } catch (err: any) {
      setErrorCode(err?.code || '');
      setError(getAuthErrorMessage(err));
    } finally {
      setResetLoading(false);
    }
  };

  const inputBaseClass =
    'w-full min-h-[50px] bg-[#111110] border border-[#F1EBDD]/12 focus:border-[#C75A32] text-[#F1EBDD] placeholder:text-[#D8D0BD]/40 text-base sm:text-sm outline-none transition-colors duration-200 disabled:opacity-55';

  return (
    <div className="min-h-screen bg-[#111110] text-[#F1EBDD] font-sans overflow-x-hidden flex flex-col lg:flex-row">
      {/* Full-Screen Expanding Circle Transition Overlay (portaled above layout) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {expandOrigin && !prefersReducedMotion && (
              <div
                className="fixed inset-0 z-[9998] pointer-events-none overflow-hidden"
                aria-hidden="true"
              >
                {/* Primary Expanding Disc */}
                <motion.div
                  initial={{ scale: 1, rotate: 0, opacity: 1 }}
                  animate={{ scale: expandOrigin.scale, rotate: 180, opacity: 1 }}
                  transition={{
                    scale: { duration: 1.45, ease: [0.65, 0, 0.35, 1] },
                    rotate: { duration: 1.45, ease: [0.22, 1, 0.36, 1] },
                  }}
                  style={{
                    position: 'fixed',
                    left: expandOrigin.cx - expandOrigin.size / 2,
                    top: expandOrigin.cy - expandOrigin.size / 2,
                    width: expandOrigin.size,
                    height: expandOrigin.size,
                    borderRadius: '9999px',
                    transformOrigin: 'center center',
                    background:
                      expandOrigin.source === 'email'
                        ? 'radial-gradient(circle at 50% 50%, #C75A32 0%, #B34D28 65%, #111110 100%)'
                        : 'radial-gradient(circle at 50% 50%, #F1EBDD 0%, #D8D0BD 32%, #1C1B18 76%, #111110 100%)',
                    willChange: 'transform',
                  }}
                />

                {/* Subtle Secondary Luxury Ring Echo */}
                <motion.div
                  initial={{ scale: 1, opacity: 0.55 }}
                  animate={{ scale: expandOrigin.scale * 1.08, opacity: 0 }}
                  transition={{ duration: 1.65, ease: [0.22, 1, 0.36, 1] }}
                  style={{
                    position: 'fixed',
                    left: expandOrigin.cx - expandOrigin.size / 2,
                    top: expandOrigin.cy - expandOrigin.size / 2,
                    width: expandOrigin.size,
                    height: expandOrigin.size,
                    borderRadius: '9999px',
                    border: '1px solid rgba(241,235,221,0.55)',
                    transformOrigin: 'center center',
                    willChange: 'transform, opacity',
                  }}
                />

                {/* Subtle Obsidian Settle Layer so transition never flashes bright */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: expandOrigin.source === 'google' ? 0.94 : 0.32 }}
                  transition={{ duration: 0.9, delay: 0.55, ease: [0.22, 1, 0.36, 1] }}
                  className="fixed inset-0 bg-[#111110]"
                />

                {/* Quiet Brand Wordmark Center Moment */}
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ duration: 0.72, delay: 0.62, ease: [0.22, 1, 0.36, 1] }}
                  className="fixed inset-0 flex flex-col items-center justify-center text-center px-6"
                >
                  <p className="font-display text-3xl sm:text-4xl tracking-[0.04em] text-[#F1EBDD]">
                    Laxmi <span className="italic text-[#D8D0BD]">Artworks</span>
                  </p>
                  <span className="w-10 h-px bg-[#F1EBDD]/50 my-3.5" />
                  <p className="text-[10px] uppercase tracking-[0.28em] text-[#F1EBDD]/80 font-medium">
                    Entering Studio
                  </p>
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Desktop Luxury Editorial Visual Panel */}
      <aside className="hidden lg:flex lg:w-[46%] xl:w-[48%] relative overflow-hidden border-r border-[#F1EBDD]/12 bg-[#161614] flex-col justify-between p-12 xl:p-16">
        <motion.img
          src="/images/artist-studio-portrait.jpg"
          alt="Laxmi Artworks fine art studio"
          referrerPolicy="no-referrer"
          initial={prefersReducedMotion ? false : { scale: 1.04, opacity: 0 }}
          animate={{ scale: 1, opacity: 0.56 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0 bg-gradient-to-b from-[#111110]/78 via-[#111110]/32 to-[#111110]/92"
          aria-hidden="true"
        />

        {/* Subtle Architectural Corner Hairlines */}
        <div className="relative z-10 flex items-center justify-between">
          <Link
            to="/"
            className="text-xl font-display font-medium tracking-[0.03em] text-[#F1EBDD] whitespace-nowrap shrink-0 hover:text-[#D8D0BD] transition-colors"
          >
            Laxmi <span className="italic text-[#D8D0BD]">Artworks</span>
          </Link>
        </div>

        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 max-w-md space-y-6"
        >
          <div className="flex items-center gap-3">
            <span className="w-8 h-px bg-[#C75A32]" aria-hidden="true" />
            <span className="text-[11px] font-medium uppercase tracking-[0.24em] text-[#D8D0BD]">
              Collector Access
            </span>
          </div>
          <h2 className="font-display text-4xl xl:text-5xl font-medium leading-[1.08] text-[#F1EBDD] [text-wrap:balance]">
            Your private <span className="italic text-[#D8D0BD]">gallery</span> sanctuary.
          </h2>
          <p className="text-sm text-[#D8D0BD]/80 leading-relaxed font-light max-w-sm">
            Review active commissions, monitor live studio milestones, and access order records in one quiet space.
          </p>
          <div className="pt-4 border-t border-[#F1EBDD]/12 flex items-center gap-3 text-xs text-[#D8D0BD]/70 font-light">
            <span>Fine Art Commissions</span>
            <span aria-hidden="true">·</span>
            <span>Handcrafted Originals</span>
          </div>
        </motion.div>
      </aside>

      {/* Main Authentication Column */}
      <main className="flex-1 flex flex-col justify-between px-4 sm:px-8 py-6 sm:py-10 lg:px-14 xl:px-20">
        {/* Top Utility Navigation */}
        <div className="w-full max-w-[440px] mx-auto flex items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-[#D8D0BD]/75 hover:text-[#F1EBDD] transition-colors text-[11px] uppercase tracking-[0.18em] min-h-[44px] whitespace-nowrap shrink-0"
          >
            <ArrowLeft size={15} strokeWidth={1.6} />
            <span>Back to Home</span>
          </Link>
          <span className="lg:hidden font-display text-lg text-[#F1EBDD] tracking-[0.03em] whitespace-nowrap shrink-0">
            Laxmi <span className="italic text-[#D8D0BD]">Artworks</span>
          </span>
        </div>

        {/* Centered Luxury Auth Surface */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-[440px] mx-auto my-6 sm:my-10 bg-[#171715] border border-[#F1EBDD]/12 p-7 sm:p-10"
        >
          {/* Editorial Heading */}
          <div className="mb-8">
            <h1 className="font-display text-3xl sm:text-[36px] font-medium leading-[1.1] text-[#F1EBDD] [text-wrap:balance]">
              {activeTab === 'signin' ? (
                <>
                  Welcome <span className="italic text-[#D8D0BD]">back</span>
                </>
              ) : (
                <>
                  Create <span className="italic text-[#D8D0BD]">account</span>
                </>
              )}
            </h1>
            <p className="text-sm text-[#D8D0BD]/75 font-light mt-2.5 leading-relaxed">
              {activeTab === 'signin'
                ? 'Sign in to access your commissions and collector history.'
                : 'Register to commission bespoke artwork and track progress.'}
            </p>
          </div>

          {/* Unified Animated Tabs */}
          <div
            role="tablist"
            aria-label="Authentication options"
            className="grid grid-cols-2 border-b border-[#F1EBDD]/12 mb-7"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'signin'}
              onClick={() => switchTab('signin')}
              disabled={isBusy}
              className={`relative pb-3.5 text-[11px] font-semibold uppercase tracking-[0.2em] transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap ${
                activeTab === 'signin'
                  ? 'text-[#F1EBDD]'
                  : 'text-[#D8D0BD]/60 hover:text-[#F1EBDD]'
              }`}
            >
              Sign In
              {activeTab === 'signin' && (
                <motion.span
                  layoutId="auth-tab-indicator"
                  className="absolute left-0 right-0 -bottom-px h-[2px] bg-[#C75A32]"
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                />
              )}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'signup'}
              onClick={() => switchTab('signup')}
              disabled={isBusy}
              className={`relative pb-3.5 text-[11px] font-semibold uppercase tracking-[0.2em] transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap ${
                activeTab === 'signup'
                  ? 'text-[#F1EBDD]'
                  : 'text-[#D8D0BD]/60 hover:text-[#F1EBDD]'
              }`}
            >
              Create Account
              {activeTab === 'signup' && (
                <motion.span
                  layoutId="auth-tab-indicator"
                  className="absolute left-0 right-0 -bottom-px h-[2px] bg-[#C75A32]"
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                />
              )}
            </button>
          </div>

          {/* Feedback Notices */}
          <AnimatePresence mode="wait">
            {error && (
              <motion.div
                key="auth-error"
                role="alert"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2 }}
                className="mb-5 p-3.5 bg-red-500/10 border border-red-400/30 text-red-200 text-xs leading-relaxed flex flex-col gap-2"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle size={15} className="shrink-0 mt-0.5 text-red-300" />
                  <span>{error}</span>
                </div>
                {errorCode === 'auth/email-already-in-use' && activeTab === 'signup' && (
                  <button
                    type="button"
                    onClick={() => switchTab('signin')}
                    className="self-start text-[#F1EBDD] underline underline-offset-4 hover:text-[#C75A32] transition-colors font-medium ml-6 cursor-pointer"
                  >
                    Go to Sign In with this email
                  </button>
                )}
              </motion.div>
            )}
            {successMessage && !expandOrigin && (
              <motion.div
                key="auth-success"
                role="status"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2 }}
                className="mb-5 p-3.5 bg-emerald-500/10 border border-emerald-400/30 text-emerald-200 text-xs leading-relaxed flex items-start gap-2.5"
              >
                <CheckCircle2 size={15} className="shrink-0 mt-0.5 text-emerald-300" />
                <span>{successMessage}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Animated Tab Forms */}
          <AnimatePresence mode="wait" initial={false}>
            {activeTab === 'signin' ? (
              <motion.form
                key="signin-form"
                role="tabpanel"
                aria-label="Sign In"
                initial={prefersReducedMotion ? false : { opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 8 }}
                transition={{ duration: 0.2 }}
                onSubmit={handleSignIn}
                noValidate
                className="space-y-4"
              >
                <div>
                  <label
                    htmlFor="signin-email"
                    className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D8D0BD]/75 mb-2"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail
                      size={16}
                      strokeWidth={1.5}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#D8D0BD]/60 pointer-events-none"
                    />
                    <input
                      id="signin-email"
                      type="email"
                      autoComplete="email"
                      inputMode="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={isBusy}
                      className={`${inputBaseClass} pl-11 pr-4`}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="signin-password"
                    className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D8D0BD]/75 mb-2"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock
                      size={16}
                      strokeWidth={1.5}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#D8D0BD]/60 pointer-events-none"
                    />
                    <input
                      id="signin-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={isBusy}
                      className={`${inputBaseClass} pl-11 pr-12`}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-0.5 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#D8D0BD]/65 hover:text-[#F1EBDD] transition-colors cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1 pb-2">
                  <label className="inline-flex items-center gap-2.5 text-xs text-[#D8D0BD]/75 hover:text-[#F1EBDD] transition-colors cursor-pointer min-h-[36px]">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                      disabled={isBusy}
                      className="w-4 h-4 accent-[#C75A32] cursor-pointer"
                    />
                    <span>Remember me</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    disabled={isBusy}
                    className="text-xs text-[#C75A32] hover:text-[#F1EBDD] transition-colors disabled:opacity-50 cursor-pointer min-h-[36px] inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    {resetLoading && <Loader2 size={12} className="animate-spin" />}
                    <span>Forgot password?</span>
                  </button>
                </div>

                <CircleMorphButton
                  id="btn-email-signin"
                  type="submit"
                  variant="email"
                  phase={emailPhase}
                  disabled={isBusy}
                  label="Sign In"
                  buttonRef={emailButtonRef}
                  reducedMotion={prefersReducedMotion}
                />
              </motion.form>
            ) : (
              <motion.form
                key="signup-form"
                role="tabpanel"
                aria-label="Create Account"
                initial={prefersReducedMotion ? false : { opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: -8 }}
                transition={{ duration: 0.2 }}
                onSubmit={handleSignUp}
                noValidate
                className="space-y-4"
              >
                <div>
                  <label
                    htmlFor="signup-name"
                    className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D8D0BD]/75 mb-2"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <UserIcon
                      size={16}
                      strokeWidth={1.5}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#D8D0BD]/60 pointer-events-none"
                    />
                    <input
                      id="signup-name"
                      type="text"
                      autoComplete="name"
                      placeholder="Your full name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      disabled={isBusy}
                      className={`${inputBaseClass} pl-11 pr-4`}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="signup-email"
                    className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D8D0BD]/75 mb-2"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail
                      size={16}
                      strokeWidth={1.5}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#D8D0BD]/60 pointer-events-none"
                    />
                    <input
                      id="signup-email"
                      type="email"
                      autoComplete="email"
                      inputMode="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={isBusy}
                      className={`${inputBaseClass} pl-11 pr-4`}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="signup-password"
                    className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D8D0BD]/75 mb-2"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock
                      size={16}
                      strokeWidth={1.5}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#D8D0BD]/60 pointer-events-none"
                    />
                    <input
                      id="signup-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="At least 6 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={isBusy}
                      className={`${inputBaseClass} pl-11 pr-12`}
                      minLength={6}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-0.5 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#D8D0BD]/65 hover:text-[#F1EBDD] transition-colors cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="signup-confirm-password"
                    className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D8D0BD]/75 mb-2"
                  >
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock
                      size={16}
                      strokeWidth={1.5}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#D8D0BD]/60 pointer-events-none"
                    />
                    <input
                      id="signup-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Re-enter your password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      disabled={isBusy}
                      className={`${inputBaseClass} pl-11 pr-12`}
                      minLength={6}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      className="absolute right-0.5 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#D8D0BD]/65 hover:text-[#F1EBDD] transition-colors cursor-pointer"
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    >
                      {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div className="pt-2">
                  <CircleMorphButton
                    id="btn-email-signup"
                    type="submit"
                    variant="email"
                    phase={emailPhase}
                    disabled={isBusy}
                    label="Create Account"
                    buttonRef={emailButtonRef}
                    reducedMotion={prefersReducedMotion}
                  />
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          {/* Subtle Editorial Divider */}
          <div className="flex items-center gap-4 my-6">
            <div className="h-px bg-[#F1EBDD]/12 flex-1" />
            <span className="text-[#D8D0BD]/60 text-[10px] uppercase tracking-[0.22em]">or</span>
            <div className="h-px bg-[#F1EBDD]/12 flex-1" />
          </div>

          {/* Google Sign-In Morph Button */}
          <CircleMorphButton
            id="btn-google-signin"
            type="button"
            variant="google"
            phase={googlePhase}
            disabled={isBusy}
            label="Continue with Google"
            onClick={handleGoogleSignIn}
            buttonRef={googleButtonRef}
            reducedMotion={prefersReducedMotion}
            icon={<GoogleIcon />}
          />
        </motion.div>

        {/* Quiet Bottom Help Link */}
        <p className="w-full max-w-[440px] mx-auto text-center text-[11px] text-[#D8D0BD]/65">
          Need help accessing your orders?{' '}
          <Link
            to="/track-order"
            className="text-[#F1EBDD] hover:text-[#C75A32] transition-colors underline underline-offset-4"
          >
            Track an order
          </Link>
        </p>
      </main>
    </div>
  );
}
