import { motion, AnimatePresence } from 'motion/react';
import { Menu, X, User as UserIcon, ArrowRight, Package, MessageSquare, Mail } from 'lucide-react';
import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth';

const PRIMARY_LINKS = [
  { name: 'Home', to: '/' },
  { name: 'Portfolio', to: '/portfolio' },
  { name: 'Services', to: '/services' },
  { name: 'Process', to: '/process' },
  { name: 'About', to: '/about' },
];

export default function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, role } = useAuth();
  const location = useLocation();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 32);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close mobile overlay on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  // Lock background scroll while full-screen mobile overlay is open + ESC close
  useEffect(() => {
    if (!mobileMenuOpen) return;

    const prevOverflow = document.body.style.overflow;
    const prevTouchAction = document.body.style.touchAction;
    document.body.style.overflow = 'hidden';
    document.body.style.touchAction = 'none';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.touchAction = prevTouchAction;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  const isActive = (to: string) => {
    if (to === '/') return location.pathname === '/';
    return location.pathname.startsWith(to);
  };

  const accountPath = user ? (role === 'admin' ? '/admin/dashboard' : '/account') : '/login';
  const accountLabel = user ? (role === 'admin' ? 'Admin' : 'Account') : 'Login';

  return (
    <>
      <header
        className={`sticky top-0 left-0 w-full z-50 transition-colors duration-300 border-b ${
          isScrolled
            ? 'bg-[#111111]/95 backdrop-blur-md border-[#292929]'
            : 'bg-[#111111] border-[#292929]/80'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-4">
          {/* Brand Wordmark */}
          <Link
            to="/"
            className="text-lg sm:text-xl font-display font-medium tracking-[0.06em] text-[#F5F2EC] whitespace-nowrap shrink-0 flex items-center gap-2 group"
          >
            <span>Laxmi</span>
            <span className="italic text-[#F3EEE3]">Artworks</span>
            <span
              className="w-1.5 h-1.5 rounded-full bg-[#D9541E] transition-transform duration-300 group-hover:scale-125"
              aria-hidden="true"
            />
          </Link>

          {/* Desktop Primary Links */}
          <nav className="hidden lg:flex items-center gap-7 xl:gap-9" aria-label="Primary navigation">
            {PRIMARY_LINKS.map((link) => {
              const active = isActive(link.to);
              return (
                <Link
                  key={link.name}
                  to={link.to}
                  className={`relative py-1 text-[11px] font-medium uppercase tracking-[0.18em] transition-colors whitespace-nowrap shrink-0 ${
                    active ? 'text-[#F5F2EC]' : 'text-[#A5A5A5] hover:text-[#F5F2EC]'
                  }`}
                >
                  {link.name}
                  {active && (
                    <motion.span
                      layoutId="nav-active-underline"
                      className="absolute left-0 right-0 -bottom-0.5 h-[1px] bg-[#D9541E]"
                      transition={{ duration: 0.25 }}
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Desktop Right Utility Zone */}
          <div className="hidden lg:flex items-center gap-5 shrink-0">
            <Link
              to="/track-order"
              className={`text-[11px] font-medium uppercase tracking-[0.16em] transition-colors whitespace-nowrap shrink-0 ${
                isActive('/track-order')
                  ? 'text-[#D9541E]'
                  : 'text-[#F3EEE3] hover:text-[#D9541E]'
              }`}
            >
              Track Order
            </Link>

            <Link
              to={accountPath}
              className={`text-[11px] font-medium uppercase tracking-[0.16em] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                isActive('/account') || isActive('/login')
                  ? 'text-[#F5F2EC]'
                  : 'text-[#A5A5A5] hover:text-[#F5F2EC]'
              }`}
              aria-label={accountLabel}
            >
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Account'}
                  className="w-6 h-6 rounded-full object-cover border border-[#292929]"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <UserIcon size={14} strokeWidth={1.75} />
              )}
              <span>{accountLabel}</span>
            </Link>

            <Link
              to="/commission"
              className="px-5 py-2.5 bg-[#D9541E] hover:bg-[#c04717] text-[#F5F2EC] text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors whitespace-nowrap shrink-0"
            >
              Commission Artwork
            </Link>
          </div>

          {/* Mobile Minimal Header Toggle */}
          <button
            type="button"
            className="lg:hidden text-[#F5F2EC] hover:text-[#D9541E] p-2 -mr-2 transition-colors cursor-pointer"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-fullscreen-menu"
          >
            {mobileMenuOpen ? <X size={24} strokeWidth={1.5} /> : <Menu size={24} strokeWidth={1.5} />}
          </button>
        </div>
      </header>

      {/* Full-Screen Luxury Mobile Overlay Menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            id="mobile-fullscreen-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="lg:hidden fixed inset-0 z-[70] bg-[#111111] flex flex-col overflow-y-auto overscroll-contain"
          >
            {/* Top Bar inside Overlay */}
            <div className="px-5 h-16 flex items-center justify-between border-b border-[#292929] shrink-0">
              <Link
                to="/"
                onClick={() => setMobileMenuOpen(false)}
                className="text-lg font-display font-medium tracking-[0.06em] text-[#F5F2EC] flex items-center gap-2"
              >
                <span>Laxmi</span>
                <span className="italic text-[#F3EEE3]">Artworks</span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#D9541E]" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="text-[#F5F2EC] hover:text-[#D9541E] p-2 -mr-2 transition-colors cursor-pointer"
                aria-label="Close navigation menu"
              >
                <X size={26} strokeWidth={1.5} />
              </button>
            </div>

            {/* Overlay Body */}
            <div className="flex-1 px-6 py-9 flex flex-col justify-between gap-10">
              {/* Large Editorial Primary Navigation */}
              <nav className="flex flex-col divide-y divide-[#292929]/70" aria-label="Mobile primary links">
                {PRIMARY_LINKS.map((link, idx) => {
                  const active = isActive(link.to);
                  return (
                    <motion.div
                      key={link.name}
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.32, delay: 0.04 * idx }}
                    >
                      <Link
                        to={link.to}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`py-4 flex items-center justify-between font-display text-3xl tracking-[-0.01em] transition-colors ${
                          active ? 'text-[#D9541E] italic' : 'text-[#F5F2EC] hover:text-[#F3EEE3]'
                        }`}
                      >
                        <span>{link.name}</span>
                        <span className="text-[11px] font-sans uppercase tracking-[0.2em] text-[#A5A5A5]/60 tabular-nums">
                          0{idx + 1}
                        </span>
                      </Link>
                    </motion.div>
                  );
                })}
              </nav>

              {/* Separated Utility Section */}
              <div className="space-y-6">
                <div className="pt-6 border-t border-[#292929]">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#A5A5A5] mb-4">
                    Client Services
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <Link
                      to="/track-order"
                      onClick={() => setMobileMenuOpen(false)}
                      className="py-3.5 px-4 bg-[#191919] border border-[#292929] hover:border-[#D9541E] text-[#F3EEE3] text-[11px] font-medium uppercase tracking-[0.14em] flex items-center gap-2.5 transition-colors"
                    >
                      <Package size={14} className="text-[#D9541E] shrink-0" />
                      <span>Track Order</span>
                    </Link>
                    <Link
                      to={accountPath}
                      onClick={() => setMobileMenuOpen(false)}
                      className="py-3.5 px-4 bg-[#191919] border border-[#292929] hover:border-[#D9541E] text-[#F3EEE3] text-[11px] font-medium uppercase tracking-[0.14em] flex items-center gap-2.5 transition-colors"
                    >
                      <UserIcon size={14} className="text-[#D9541E] shrink-0" />
                      <span>{user ? (role === 'admin' ? 'Admin' : 'Account') : 'My Account'}</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        window.dispatchEvent(new Event('open-live-chat'));
                      }}
                      className="py-3.5 px-4 bg-[#191919] border border-[#292929] hover:border-[#D9541E] text-[#F3EEE3] text-[11px] font-medium uppercase tracking-[0.14em] flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <MessageSquare size={14} className="text-[#D9541E] shrink-0" />
                      <span>Live Chat</span>
                    </button>
                    <Link
                      to="/contact"
                      onClick={() => setMobileMenuOpen(false)}
                      className="py-3.5 px-4 bg-[#191919] border border-[#292929] hover:border-[#D9541E] text-[#F3EEE3] text-[11px] font-medium uppercase tracking-[0.14em] flex items-center gap-2.5 transition-colors"
                    >
                      <Mail size={14} className="text-[#D9541E] shrink-0" />
                      <span>Contact</span>
                    </Link>
                  </div>
                </div>

                {/* Primary CTA */}
                <Link
                  to="/commission"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full py-4 px-6 bg-[#D9541E] hover:bg-[#c04717] text-[#F5F2EC] text-xs font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2.5 transition-colors"
                >
                  <span>Commission Artwork</span>
                  <ArrowRight size={15} />
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
