import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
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

interface AuthPageProps {
  initialTab?: AuthTab;
}

function getSafeNextPath(next: string | null) {
  if (!next || !next.startsWith('/') || next.startsWith('//')) return '/account';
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

export default function AuthPage({ initialTab = 'signin' }: AuthPageProps) {
  const { user, loading: authLoading, loginWithGoogle, loginWithEmail, signupWithEmail, resetPassword } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const nextPath = getSafeNextPath(searchParams.get('next'));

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
  const submittingRef = useRef(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // If already signed in and not in the middle of showing signup success, redirect to destination
  useEffect(() => {
    if (!authLoading && user && !submittingRef.current && !successMessage) {
      navigate(nextPath, { replace: true });
    }
  }, [authLoading, user, navigate, nextPath, successMessage]);

  const isBusy = submitting || googleLoading || resetLoading;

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
    setSubmitting(true);
    setError('');
    setErrorCode('');
    setSuccessMessage('');

    try {
      await loginWithEmail(cleanEmail, password, remember);
      setSuccessMessage('Signed in successfully. Redirecting...');
      navigate(nextPath, { replace: true });
    } catch (err: any) {
      setErrorCode(err?.code || '');
      setError(getAuthErrorMessage(err));
    } finally {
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
    setSubmitting(true);
    setError('');
    setErrorCode('');
    setSuccessMessage('');

    try {
      await signupWithEmail(cleanEmail, password, cleanName);
      setSuccessMessage('Account created! A verification link has been sent to your email.');
      window.setTimeout(() => {
        navigate(nextPath, { replace: true });
      }, 900);
    } catch (err: any) {
      setErrorCode(err?.code || '');
      setError(getAuthErrorMessage(err));
      submittingRef.current = false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (submittingRef.current || isBusy) return;

    submittingRef.current = true;
    setGoogleLoading(true);
    setError('');
    setErrorCode('');
    setSuccessMessage('');

    try {
      await loginWithGoogle(activeTab === 'signin' ? remember : true);
      setSuccessMessage('Signed in with Google. Redirecting...');
      navigate(nextPath, { replace: true });
    } catch (err: any) {
      setErrorCode(err?.code || '');
      setError(getAuthErrorMessage(err));
    } finally {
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
    'w-full min-h-[48px] bg-[#111110] border border-[#F2EFE6]/12 focus:border-[#C85A32] text-[#F2EFE6] placeholder:text-[#A6A39A]/50 text-base sm:text-sm outline-none transition-colors disabled:opacity-60';

  return (
    <div className="min-h-screen bg-[#111110] text-[#F2EFE6] font-sans overflow-x-hidden flex flex-col lg:flex-row">
      {/* Desktop Editorial Visual Panel */}
      <aside className="hidden lg:flex lg:w-[46%] xl:w-[48%] relative overflow-hidden border-r border-[#F2EFE6]/12 bg-[#191917] flex-col justify-between p-12 xl:p-16">
        <img
          src="/images/artist-studio-portrait.jpg"
          alt="Laxmi Artworks fine art studio"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div
          className="absolute inset-0 bg-gradient-to-b from-[#111110]/70 via-[#111110]/35 to-[#111110]/92"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center justify-between">
          <Link
            to="/"
            className="text-xl font-display font-medium tracking-[0.04em] text-[#F2EFE6] inline-flex items-center gap-1.5"
          >
            <span>Laxmi</span>
            <span className="italic text-[#E9E3D5]">Artworks</span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#C85A32] ml-0.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="relative z-10 max-w-md space-y-5">
          <div className="flex items-center gap-3">
            <span className="w-8 h-px bg-[#C85A32]" aria-hidden="true" />
            <span className="text-[10px] font-semibold uppercase tracking-[0.26em] text-[#C85A32]">
              Collector Access
            </span>
          </div>
          <h2 className="font-display text-4xl xl:text-5xl font-medium leading-[1.1] text-[#F2EFE6]">
            Your private <span className="italic text-[#E9E3D5]">gallery</span> space.
          </h2>
          <p className="text-sm text-[#A6A39A] leading-relaxed font-light">
            Track active commissions, view order history, download receipts, and message the studio directly — all from one calm space.
          </p>
        </div>
      </aside>

      {/* Main Form Column */}
      <main className="flex-1 flex flex-col justify-between px-4 sm:px-8 py-6 sm:py-10 lg:px-14 xl:px-20">
        {/* Top Back Navigation */}
        <div className="w-full max-w-md mx-auto flex items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-[#A6A39A] hover:text-[#F2EFE6] transition-colors text-[11px] uppercase tracking-[0.18em] min-h-[44px]"
          >
            <ArrowLeft size={15} strokeWidth={1.6} />
            <span>Back to Home</span>
          </Link>
          <span className="lg:hidden font-display text-base text-[#F2EFE6] tracking-[0.03em]">
            Laxmi <span className="italic text-[#E9E3D5]">Artworks</span>
          </span>
        </div>

        {/* Centered Unified Auth Card */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-md mx-auto my-6 sm:my-10 bg-[#191917] border border-[#F2EFE6]/12 p-6 sm:p-9"
        >
          {/* Heading */}
          <div className="mb-7">
            <h1 className="font-display text-3xl sm:text-[34px] font-medium leading-tight text-[#F2EFE6]">
              {activeTab === 'signin' ? (
                <>
                  Welcome <span className="italic text-[#E9E3D5]">back</span>
                </>
              ) : (
                <>
                  Create <span className="italic text-[#E9E3D5]">account</span>
                </>
              )}
            </h1>
            <p className="text-sm text-[#A6A39A] font-light mt-2">
              {activeTab === 'signin'
                ? 'Sign in to view your commissions and orders.'
                : 'Join Laxmi Artworks to commission and track your art.'}
            </p>
          </div>

          {/* Unified Animated Tabs */}
          <div
            role="tablist"
            aria-label="Authentication options"
            className="grid grid-cols-2 border-b border-[#F2EFE6]/12 mb-7"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'signin'}
              onClick={() => switchTab('signin')}
              disabled={isBusy}
              className={`relative pb-3.5 text-[11px] font-semibold uppercase tracking-[0.2em] transition-colors cursor-pointer disabled:cursor-not-allowed ${
                activeTab === 'signin'
                  ? 'text-[#F2EFE6]'
                  : 'text-[#A6A39A] hover:text-[#E9E3D5]'
              }`}
            >
              Sign In
              {activeTab === 'signin' && (
                <motion.span
                  layoutId="auth-tab-indicator"
                  className="absolute left-0 right-0 -bottom-px h-[2px] bg-[#C85A32]"
                  transition={{ duration: 0.25 }}
                />
              )}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'signup'}
              onClick={() => switchTab('signup')}
              disabled={isBusy}
              className={`relative pb-3.5 text-[11px] font-semibold uppercase tracking-[0.2em] transition-colors cursor-pointer disabled:cursor-not-allowed ${
                activeTab === 'signup'
                  ? 'text-[#F2EFE6]'
                  : 'text-[#A6A39A] hover:text-[#E9E3D5]'
              }`}
            >
              Create Account
              {activeTab === 'signup' && (
                <motion.span
                  layoutId="auth-tab-indicator"
                  className="absolute left-0 right-0 -bottom-px h-[2px] bg-[#C85A32]"
                  transition={{ duration: 0.25 }}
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
                    className="self-start text-[#E9E3D5] underline underline-offset-4 hover:text-[#C85A32] transition-colors font-medium ml-6 cursor-pointer"
                  >
                    Go to Sign In with this email
                  </button>
                )}
              </motion.div>
            )}
            {successMessage && (
              <motion.div
                key="auth-success"
                role="status"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="mb-5 p-3.5 bg-emerald-500/10 border border-emerald-400/30 text-emerald-200 text-xs leading-relaxed flex items-start gap-2.5"
              >
                <CheckCircle2 size={15} className="shrink-0 mt-0.5 text-emerald-300" />
                <span>{successMessage}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Animated Tab Panels */}
          <AnimatePresence mode="wait" initial={false}>
            {activeTab === 'signin' ? (
              <motion.form
                key="signin-form"
                role="tabpanel"
                aria-label="Sign In"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                transition={{ duration: 0.22 }}
                onSubmit={handleSignIn}
                noValidate
                className="space-y-4"
              >
                <div>
                  <label
                    htmlFor="signin-email"
                    className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#A6A39A] mb-2"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail
                      size={16}
                      strokeWidth={1.6}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A6A39A] pointer-events-none"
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
                    className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#A6A39A] mb-2"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock
                      size={16}
                      strokeWidth={1.6}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A6A39A] pointer-events-none"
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
                      className="absolute right-0.5 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#A6A39A] hover:text-[#F2EFE6] transition-colors cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <label className="inline-flex items-center gap-2.5 text-xs text-[#A6A39A] hover:text-[#F2EFE6] transition-colors cursor-pointer min-h-[36px]">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                      disabled={isBusy}
                      className="w-4 h-4 accent-[#C85A32] cursor-pointer"
                    />
                    <span>Remember me</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    disabled={isBusy}
                    className="text-xs text-[#C85A32] hover:text-[#E9E3D5] transition-colors disabled:opacity-50 cursor-pointer min-h-[36px] inline-flex items-center gap-1.5"
                  >
                    {resetLoading && <Loader2 size={12} className="animate-spin" />}
                    <span>Forgot password?</span>
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="w-full min-h-[48px] bg-[#C85A32] hover:bg-[#b24d29] text-[#F2EFE6] font-semibold uppercase tracking-[0.18em] text-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed mt-2 cursor-pointer"
                >
                  {submitting && <Loader2 size={15} className="animate-spin" />}
                  <span>{submitting ? 'Signing In...' : 'Sign In'}</span>
                </button>
              </motion.form>
            ) : (
              <motion.form
                key="signup-form"
                role="tabpanel"
                aria-label="Create Account"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.22 }}
                onSubmit={handleSignUp}
                noValidate
                className="space-y-4"
              >
                <div>
                  <label
                    htmlFor="signup-name"
                    className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#A6A39A] mb-2"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <UserIcon
                      size={16}
                      strokeWidth={1.6}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A6A39A] pointer-events-none"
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
                    className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#A6A39A] mb-2"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail
                      size={16}
                      strokeWidth={1.6}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A6A39A] pointer-events-none"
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
                    className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#A6A39A] mb-2"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock
                      size={16}
                      strokeWidth={1.6}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A6A39A] pointer-events-none"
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
                      className="absolute right-0.5 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#A6A39A] hover:text-[#F2EFE6] transition-colors cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="signup-confirm-password"
                    className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#A6A39A] mb-2"
                  >
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock
                      size={16}
                      strokeWidth={1.6}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A6A39A] pointer-events-none"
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
                      className="absolute right-0.5 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#A6A39A] hover:text-[#F2EFE6] transition-colors cursor-pointer"
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    >
                      {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="w-full min-h-[48px] bg-[#C85A32] hover:bg-[#b24d29] text-[#F2EFE6] font-semibold uppercase tracking-[0.18em] text-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed mt-2 cursor-pointer"
                >
                  {submitting && <Loader2 size={15} className="animate-spin" />}
                  <span>{submitting ? 'Creating Account...' : 'Create Account'}</span>
                </button>
              </motion.form>
            )}
          </AnimatePresence>

          {/* Divider */}
          <div className="flex items-center gap-4 my-6">
            <div className="h-px bg-[#F2EFE6]/12 flex-1" />
            <span className="text-[#A6A39A] text-[10px] uppercase tracking-[0.2em]">or</span>
            <div className="h-px bg-[#F2EFE6]/12 flex-1" />
          </div>

          {/* Google Auth Button */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isBusy}
            className="w-full min-h-[48px] bg-[#E9E3D5] hover:bg-[#F2EFE6] text-[#111110] font-semibold text-xs uppercase tracking-[0.14em] transition-colors flex items-center justify-center gap-3 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {googleLoading ? (
              <Loader2 size={15} className="animate-spin text-[#111110]" />
            ) : (
              <GoogleIcon />
            )}
            <span>{googleLoading ? 'Connecting...' : 'Continue with Google'}</span>
          </button>
        </motion.div>

        {/* Bottom Legal/Help Line */}
        <p className="w-full max-w-md mx-auto text-center text-[11px] text-[#A6A39A]/80">
          Need help accessing your orders?{' '}
          <Link to="/track-order" className="text-[#E9E3D5] hover:text-[#C85A32] transition-colors underline underline-offset-4">
            Track an order
          </Link>
        </p>
      </main>
    </div>
  );
}
