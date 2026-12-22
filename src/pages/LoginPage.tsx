import { motion } from 'motion/react';
import { Mail, Lock, ArrowRight, Eye, EyeOff } from 'lucide-react';
import React, { useState } from 'react';
import { useAuth } from '../lib/auth';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';

function getSafeNextPath(next: string | null) {
  if (!next || !next.startsWith('/') || next.startsWith('//')) return '/account';
  return next;
}

export default function LoginPage() {
  const { loginWithGoogle, loginWithEmail, resetPassword } = useAuth();
  const [searchParams] = useSearchParams();
  const nextPath = getSafeNextPath(searchParams.get('next'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    try {
      const userCred = await loginWithEmail(email, password, remember);
      if (userCred && userCred.user && !userCred.user.emailVerified) {
        setError('Please verify your email address. Check your inbox for the verification link.');
      } else {
        navigate(nextPath, { replace: true });
      }
    } catch (err: any) {
      if (err.code === 'auth/invalid-credential' || err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
        setError('Invalid email or password. Please try again or sign up.');
      } else {
        setError(err.message || 'An error occurred. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    try {
      await loginWithGoogle(remember);
      navigate(nextPath, { replace: true });
    } catch (err: any) {
      if (err.code === 'auth/popup-closed-by-user' || err.code === 'auth/cancelled-popup-request' || err.message?.includes('cross-origin')) {
        setError("Sign-in popup was closed. Please try again, or open the app in a new tab if you're in a preview.");
      } else {
        setError(err.message || 'Google sign-in failed.');
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#111111] flex items-center justify-center p-4 relative overflow-hidden font-sans text-[#F5F2EC]">
      <Link
        to="/"
        className="absolute top-6 left-6 text-[#A5A5A5] hover:text-[#F5F2EC] transition-colors flex items-center gap-2 text-xs uppercase tracking-[0.16em]"
      >
        <ArrowRight className="rotate-180" size={14} /> Back to Home
      </Link>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md bg-[#191919] border border-[#292929] p-8 sm:p-10 shadow-2xl relative z-10"
      >
        <div className="text-center mb-8">
          <h1 className="text-3xl font-display font-medium text-[#F5F2EC] mb-2 tracking-[0.02em]">
            Laxmi <span className="italic text-[#F3EEE3]">Artworks</span>
          </h1>
          <p className="text-[#A5A5A5] text-sm font-light">
            Sign in to access your collector account
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 text-red-400 text-xs text-center">
              {error}
            </div>
          )}
          {infoMessage && (
            <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs text-center">
              {infoMessage}
            </div>
          )}

          <div className="space-y-4">
            <div className="relative">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-[#A5A5A5]" size={16} />
              <input
                type="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-[#111111] border border-[#292929] focus:border-[#D9541E] text-[#F5F2EC] pl-11 pr-4 py-3.5 outline-none transition-colors placeholder:text-[#A5A5A5]/50 text-sm"
                required
              />
            </div>

            <div className="relative">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-[#A5A5A5]" size={16} />
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-[#111111] border border-[#292929] focus:border-[#D9541E] text-[#F5F2EC] pl-11 pr-11 py-3.5 outline-none transition-colors placeholder:text-[#A5A5A5]/50 text-sm"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-[#A5A5A5] hover:text-[#F5F2EC] transition-colors cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs pt-1">
            <label className="flex items-center gap-2 cursor-pointer text-[#A5A5A5] hover:text-[#F5F2EC] transition-colors">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="accent-[#D9541E] cursor-pointer"
              />
              <span>Remember me</span>
            </label>
            <button
              type="button"
              onClick={async () => {
                setError('');
                setInfoMessage('');
                if (!email.trim()) {
                  setError('Please enter your email address first.');
                  return;
                }
                try {
                  await resetPassword(email.trim());
                  setInfoMessage('Password reset email sent! Please check your inbox.');
                } catch (err: any) {
                  setError(err.message || 'Failed to send reset email.');
                }
              }}
              className="text-[#D9541E] hover:text-[#F3EEE3] transition-colors cursor-pointer"
            >
              Forgot password?
            </button>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#D9541E] hover:bg-[#c04717] text-[#F5F2EC] font-semibold uppercase tracking-[0.16em] text-xs py-3.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed mt-2 cursor-pointer"
          >
            {loading ? 'Processing...' : 'Sign In'}
          </button>
        </form>

        <div className="flex items-center gap-4 my-6">
          <div className="h-px bg-[#292929] flex-1" />
          <span className="text-[#A5A5A5] text-xs uppercase tracking-[0.14em]">or</span>
          <div className="h-px bg-[#292929] flex-1" />
        </div>

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={loading}
          className="w-full bg-[#F3EEE3] hover:bg-[#F5F2EC] text-[#111111] font-semibold text-xs uppercase tracking-[0.12em] py-3.5 transition-colors flex items-center justify-center gap-2.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
          </svg>
          Continue with Google
        </button>

        <div className="mt-8 text-center text-xs text-[#A5A5A5]">
          <p>
            Don&apos;t have an account?{' '}
            <Link to="/signup" className="text-[#D9541E] hover:text-[#F3EEE3] transition-colors font-medium">
              Sign up
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  );
}
