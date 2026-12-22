import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { ShieldCheck, Mail, Lock, ArrowRight, Eye, EyeOff, LogOut } from 'lucide-react';
import { useAuth } from '../lib/auth';

export default function AdminLoginPage() {
  const { user, role, loading: authLoading, loginWithEmail, loginWithGoogle, logout } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authLoading && user && role === 'admin') {
      navigate('/admin/dashboard', { replace: true });
    }
  }, [authLoading, user, role, navigate]);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await loginWithEmail(email, password, true);
    } catch (err: any) {
      if (
        err.code === 'auth/invalid-credential' ||
        err.code === 'auth/user-not-found' ||
        err.code === 'auth/wrong-password'
      ) {
        setError('Invalid studio credentials.');
      } else {
        setError(err.message || 'Sign-in failed. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setSubmitting(true);
    setError('');
    try {
      await loginWithGoogle(true);
    } catch (err: any) {
      if (
        err.code === 'auth/popup-closed-by-user' ||
        err.code === 'auth/cancelled-popup-request'
      ) {
        setError('Sign-in popup was closed. Please try again.');
      } else {
        setError(err.message || 'Google sign-in failed.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#111110] text-[#F2EFE6] flex items-center justify-center p-4 relative">
      <Link
        to="/"
        className="absolute top-6 left-6 text-[#A6A39A] hover:text-[#F2EFE6] transition-colors flex items-center gap-2 text-xs uppercase tracking-[0.16em]"
      >
        <ArrowRight className="rotate-180" size={14} /> Back to Studio
      </Link>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="w-full max-w-md bg-[#191917] border border-[#F2EFE6]/12 p-8 sm:p-10 shadow-2xl"
      >
        <div className="text-center mb-8">
          <div className="w-12 h-12 bg-[#111110] border border-[#F2EFE6]/12 text-[#C85A32] flex items-center justify-center mx-auto mb-4">
            <ShieldCheck size={22} strokeWidth={1.6} />
          </div>
          <h1 className="text-2xl sm:text-3xl font-display font-medium text-[#F2EFE6]">
            Admin <span className="italic text-[#E9E3D5]">Portal</span>
          </h1>
          <p className="text-xs text-[#A6A39A] uppercase tracking-[0.18em] mt-2">
            Laxmi Artworks Studio
          </p>
        </div>

        {!authLoading && user && role !== 'admin' ? (
          <div className="space-y-5 text-center">
            <div className="p-4 bg-red-500/10 border border-red-500/30 text-xs text-red-300 leading-relaxed">
              Signed in as <strong className="text-[#F2EFE6]">{user.email}</strong>, which does not have administrator access.
            </div>
            <button
              type="button"
              onClick={() => logout('/admin/login')}
              className="w-full py-3.5 border border-[#F2EFE6]/12 hover:border-[#C85A32] text-[#E9E3D5] text-xs font-semibold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <LogOut size={14} />
              <span>Sign Out &amp; Switch Account</span>
            </button>
          </div>
        ) : (
          <>
            <form onSubmit={handleEmailLogin} className="space-y-4">
              {error && (
                <div className="p-3 bg-red-500/10 border border-red-500/30 text-red-300 text-xs text-center">
                  {error}
                </div>
              )}

              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-[#A6A39A]" size={16} />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Admin email"
                  className="w-full min-h-[48px] bg-[#111110] border border-[#F2EFE6]/12 focus:border-[#C85A32] text-[#F2EFE6] pl-11 pr-4 py-3 outline-none transition-colors placeholder:text-[#A6A39A]/50 text-base sm:text-sm"
                />
              </div>

              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-[#A6A39A]" size={16} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full min-h-[48px] bg-[#111110] border border-[#F2EFE6]/12 focus:border-[#C85A32] text-[#F2EFE6] pl-11 pr-12 py-3 outline-none transition-colors placeholder:text-[#A6A39A]/50 text-base sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-0.5 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#A6A39A] hover:text-[#F2EFE6] cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>

              <button
                type="submit"
                disabled={submitting || authLoading}
                className="w-full min-h-[48px] py-3.5 bg-[#C85A32] hover:bg-[#b24d29] text-[#F2EFE6] text-xs font-semibold uppercase tracking-[0.18em] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Verifying...' : 'Sign In to Dashboard'}
              </button>
            </form>

            <div className="flex items-center gap-4 my-6">
              <div className="h-px bg-[#F2EFE6]/12 flex-1" />
              <span className="text-[#A6A39A] text-xs uppercase tracking-[0.14em]">or</span>
              <div className="h-px bg-[#F2EFE6]/12 flex-1" />
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={submitting || authLoading}
              className="w-full bg-[#E9E3D5] hover:bg-[#F2EFE6] text-[#111110] font-semibold text-xs uppercase tracking-[0.12em] py-3.5 transition-colors flex items-center justify-center gap-2.5 disabled:opacity-50 cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
              </svg>
              Continue with Google
            </button>
          </>
        )}
      </motion.div>
    </div>
  );
}
