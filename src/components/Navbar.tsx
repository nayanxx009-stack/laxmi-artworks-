import { motion, AnimatePresence } from 'motion/react';
import {
  Menu,
  X,
  User as UserIcon,
  ArrowUpRight,
  Package,
  MessageSquare,
  Palette,
  Phone,
  Mail,
  MessageCircle,
  LogOut,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth';

const PRIMARY_LINKS = [
  { num: '01', name: 'Home', to: '/' },
  { num: '02', name: 'Portfolio', to: '/portfolio' },
  { num: '03', name: 'Services', to: '/services' },
  { num: '04', name: 'Process', to: '/process' },
  { num: '05', name: 'About', to: '/about' },
];

const OVERLAY_LINKS = [
  ...PRIMARY_LINKS,
  { num: '06', name: 'Contact', to: '/contact' },
];

interface ServiceCardItem {
  title: string;
  subtitle: string;
  icon: typeof Palette;
  to?: string;
  action?: () => void;
  featured?: boolean;
  danger?: boolean;
  disabled?: boolean;
  avatarUrl?: string | null;
}

export default function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const { user, role, loading: authLoading, logout } = useAuth();
  const location = useLocation();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 28);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close overlay on route change
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  // Lock background scroll while full-screen overlay is open + ESC close
  useEffect(() => {
    if (!menuOpen) return;

    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const isActive = (to: string) => {
    if (to === '/') return location.pathname === '/';
    return location.pathname.startsWith(to);
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await logout('/');
      setMenuOpen(false);
    } catch {
      // Errors are logged inside AuthProvider.logout
    } finally {
      setSigningOut(false);
    }
  };

  const isLoggedIn = !authLoading && Boolean(user);
  const accountPath = isLoggedIn ? '/account' : '/login';
  const desktopAccountLabel = authLoading
    ? 'Account'
    : isLoggedIn
      ? 'My Account'
      : 'Sign In';

  const serviceCards: ServiceCardItem[] = [
    {
      title: 'Commission Artwork',
      subtitle: 'Start a bespoke portrait, sketch, or painting',
      icon: Palette,
      to: '/commission',
      featured: true,
    },
    {
      title: 'Track Order',
      subtitle: 'Follow live creation and delivery status',
      icon: Package,
      to: '/track-order',
    },
    !authLoading && user
      ? {
          title: 'My Account',
          subtitle: user.email || 'View your orders and saved profile',
          icon: UserIcon,
          to: '/account',
          avatarUrl: user.photoURL,
        }
      : {
          title: 'Sign In / Create Account',
          subtitle: 'Access your orders or register a new account',
          icon: UserIcon,
          to: '/login',
        },
    ...(isLoggedIn && role === 'admin'
      ? [
          {
            title: 'Admin Dashboard',
            subtitle: 'Manage orders, gallery, and studio settings',
            icon: ShieldCheck,
            to: '/admin/dashboard',
          },
        ]
      : []),
    {
      title: 'Live Chat',
      subtitle: 'Speak directly with the artist studio',
      icon: MessageSquare,
      action: () => {
        setMenuOpen(false);
        window.dispatchEvent(new Event('open-live-chat'));
      },
    },
    ...(isLoggedIn
      ? [
          {
            title: signingOut ? 'Signing Out...' : 'Sign Out',
            subtitle: 'Securely log out of your collector account',
            icon: signingOut ? Loader2 : LogOut,
            action: handleSignOut,
            danger: true,
            disabled: signingOut,
          },
        ]
      : []),
  ];

  return (
    <>
      <header
        className={`sticky top-0 left-0 w-full z-50 transition-colors duration-300 border-b ${
          isScrolled
            ? 'bg-[#111110]/95 backdrop-blur-md border-[#F2EFE6]/12'
            : 'bg-[#111110] border-[#F2EFE6]/12'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[74px] flex items-center justify-between gap-3 sm:gap-4">
          {/* Brand Wordmark */}
          <Link
            to="/"
            className="text-lg sm:text-[21px] font-display font-medium tracking-[0.04em] text-[#F2EFE6] whitespace-nowrap shrink-0 flex items-center gap-1.5 group"
          >
            <span>Laxmi</span>
            <span className="italic text-[#E9E3D5]">Artworks</span>
            <span
              className="w-1.5 h-1.5 rounded-full bg-[#C85A32] ml-0.5 transition-transform duration-300 group-hover:scale-125"
              aria-hidden="true"
            />
          </Link>

          {/* Desktop Primary Links with Subtle Numbered Indicators */}
          <nav className="hidden lg:flex items-center gap-7 xl:gap-9" aria-label="Primary navigation">
            {PRIMARY_LINKS.map((link) => {
              const active = isActive(link.to);
              return (
                <Link
                  key={link.name}
                  to={link.to}
                  className={`relative py-1.5 flex items-baseline gap-1.5 transition-colors whitespace-nowrap shrink-0 group ${
                    active ? 'text-[#F2EFE6]' : 'text-[#A6A39A] hover:text-[#F2EFE6]'
                  }`}
                >
                  <span
                    className={`text-[10px] font-sans tabular-nums tracking-[0.08em] transition-colors ${
                      active ? 'text-[#C85A32]' : 'text-[#A6A39A]/50 group-hover:text-[#C85A32]'
                    }`}
                  >
                    {link.num}
                  </span>
                  <span
                    className={`font-display text-[15px] tracking-[0.01em] ${
                      active ? 'italic text-[#E9E3D5]' : ''
                    }`}
                  >
                    {link.name}
                  </span>
                  {active && (
                    <motion.span
                      layoutId="nav-active-underline"
                      className="absolute left-0 right-0 -bottom-0.5 h-px bg-[#C85A32]"
                      transition={{ duration: 0.25 }}
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right Utility Zone */}
          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            {/* Desktop Account / Sign In Link */}
            <Link
              to={accountPath}
              className={`hidden lg:flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] transition-colors whitespace-nowrap shrink-0 px-2 py-2 ${
                isActive('/account') || isActive('/login') || isActive('/signup') || isActive('/auth')
                  ? 'text-[#E9E3D5]'
                  : 'text-[#A6A39A] hover:text-[#F2EFE6]'
              }`}
              aria-label={isLoggedIn ? 'My Account' : 'Sign In / Create Account'}
            >
              {isLoggedIn && user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'My Account'}
                  className="w-6 h-6 rounded-full object-cover border border-[#F2EFE6]/20"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <UserIcon size={14} strokeWidth={1.7} />
              )}
              <span>{desktopAccountLabel}</span>
            </Link>

            {/* Mobile Quick Account / Sign In Button */}
            <Link
              to={accountPath}
              className={`lg:hidden inline-flex items-center justify-center min-w-[40px] min-h-[44px] transition-colors ${
                isActive('/account') || isActive('/login') || isActive('/signup') || isActive('/auth')
                  ? 'text-[#C85A32]'
                  : 'text-[#E9E3D5] hover:text-[#C85A32]'
              }`}
              aria-label={isLoggedIn ? 'My Account' : 'Sign In / Create Account'}
            >
              {isLoggedIn && user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'My Account'}
                  className="w-6 h-6 rounded-full object-cover border border-[#F2EFE6]/25"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <UserIcon size={20} strokeWidth={1.55} />
              )}
            </Link>

            <Link
              to="/commission"
              className="hidden sm:inline-flex items-center px-4 lg:px-5 py-2.5 bg-[#C85A32] hover:bg-[#b24d29] text-[#F2EFE6] text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors whitespace-nowrap shrink-0"
            >
              Commission
            </Link>

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="inline-flex items-center justify-center gap-2 text-[#F2EFE6] hover:text-[#C85A32] min-w-[44px] min-h-[44px] px-2 lg:px-3 lg:border lg:border-[#F2EFE6]/12 lg:hover:border-[#C85A32] transition-colors cursor-pointer"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              aria-controls="luxury-fullscreen-menu"
            >
              <span className="hidden lg:inline text-[11px] font-medium uppercase tracking-[0.18em]">
                Menu
              </span>
              {menuOpen ? <X size={22} strokeWidth={1.5} /> : <Menu size={22} strokeWidth={1.5} />}
            </button>
          </div>
        </div>
      </header>

      {/* Full-Screen Luxury Gallery Menu Overlay */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            id="luxury-fullscreen-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Studio navigation"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-[70] bg-[#111110] flex flex-col overflow-y-auto overscroll-contain"
          >
            {/* Overlay Top Bar */}
            <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[74px] flex items-center justify-between border-b border-[#F2EFE6]/12 shrink-0">
              <Link
                to="/"
                onClick={() => setMenuOpen(false)}
                className="text-lg sm:text-[21px] font-display font-medium tracking-[0.04em] text-[#F2EFE6] flex items-center gap-1.5"
              >
                <span>Laxmi</span>
                <span className="italic text-[#E9E3D5]">Artworks</span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#C85A32] ml-0.5" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="inline-flex items-center gap-2 text-[#F2EFE6] hover:text-[#C85A32] min-w-[44px] min-h-[44px] justify-end px-2 transition-colors cursor-pointer"
                aria-label="Close navigation menu"
              >
                <span className="hidden sm:inline text-[11px] font-medium uppercase tracking-[0.18em]">
                  Close
                </span>
                <X size={24} strokeWidth={1.5} />
              </button>
            </div>

            {/* Overlay Main Content */}
            <div className="flex-1 max-w-7xl w-full mx-auto px-5 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-14 flex flex-col justify-between gap-12">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
                {/* Large Serif Editorial Links */}
                <nav className="lg:col-span-7 flex flex-col" aria-label="Full studio navigation">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-[#A6A39A] mb-5 sm:mb-6">
                    Studio Index
                  </p>
                  <div className="divide-y divide-[#F2EFE6]/12 border-t border-b border-[#F2EFE6]/12">
                    {OVERLAY_LINKS.map((link, idx) => {
                      const active = isActive(link.to);
                      return (
                        <motion.div
                          key={link.name}
                          initial={{ opacity: 0, y: 14 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: 0.36,
                            delay: 0.04 * idx,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                        >
                          <Link
                            to={link.to}
                            onClick={() => setMenuOpen(false)}
                            className={`group py-4 sm:py-5 flex items-center justify-between gap-4 transition-colors ${
                              active ? 'text-[#C85A32]' : 'text-[#F2EFE6] hover:text-[#E9E3D5]'
                            }`}
                          >
                            <div className="flex items-baseline gap-4 sm:gap-7">
                              <span
                                className={`text-[11px] font-sans tabular-nums tracking-[0.18em] transition-colors ${
                                  active
                                    ? 'text-[#C85A32]'
                                    : 'text-[#A6A39A]/60 group-hover:text-[#C85A32]'
                                }`}
                              >
                                {link.num}
                              </span>
                              <span
                                className={`font-display text-[2rem] sm:text-5xl lg:text-[3.5rem] leading-[1.08] tracking-[-0.015em] transition-transform duration-300 group-hover:translate-x-1.5 ${
                                  active ? 'italic' : ''
                                }`}
                              >
                                {link.name}
                              </span>
                            </div>
                            <ArrowUpRight
                              size={20}
                              strokeWidth={1.4}
                              className={`shrink-0 transition-all duration-300 ${
                                active
                                  ? 'text-[#C85A32] opacity-100'
                                  : 'text-[#A6A39A]/50 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 group-hover:text-[#C85A32]'
                              }`}
                            />
                          </Link>
                        </motion.div>
                      );
                    })}
                  </div>
                </nav>

                {/* Client Services Cards */}
                <div className="lg:col-span-5 lg:pt-1">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-[#A6A39A] mb-5 sm:mb-6">
                    Client Services
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
                    {serviceCards.map((card, idx) => {
                      const Icon = card.icon;
                      const cardClasses = card.featured
                        ? 'group flex items-center justify-between gap-4 p-5 bg-[#C85A32] hover:bg-[#b24d29] border border-[#C85A32] text-[#F2EFE6] transition-colors text-left w-full cursor-pointer'
                        : card.danger
                          ? 'group flex items-center justify-between gap-4 p-5 bg-[#191917] hover:bg-red-500/10 border border-[#F2EFE6]/12 hover:border-red-400/40 text-red-300 transition-colors text-left w-full cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed'
                          : 'group flex items-center justify-between gap-4 p-5 bg-[#191917] hover:bg-[#242420] border border-[#F2EFE6]/12 hover:border-[#C85A32]/60 text-[#F2EFE6] transition-colors text-left w-full cursor-pointer';

                      const inner = (
                        <>
                          <div className="flex items-start gap-4 min-w-0">
                            <div
                              className={`w-10 h-10 flex items-center justify-center shrink-0 border transition-colors overflow-hidden ${
                                card.featured
                                  ? 'border-[#F2EFE6]/25 text-[#F2EFE6]'
                                  : card.danger
                                    ? 'border-red-400/25 text-red-300 group-hover:border-red-400/50'
                                    : 'border-[#F2EFE6]/12 text-[#C85A32] group-hover:border-[#C85A32]/50'
                              }`}
                            >
                              {card.avatarUrl ? (
                                <img
                                  src={card.avatarUrl}
                                  alt=""
                                  className="w-full h-full object-cover"
                                  referrerPolicy="no-referrer"
                                />
                              ) : (
                                <Icon
                                  size={17}
                                  strokeWidth={1.6}
                                  className={card.danger && signingOut ? 'animate-spin' : ''}
                                />
                              )}
                            </div>
                            <div className="min-w-0">
                              <h3
                                className={`font-display text-lg leading-snug ${
                                  card.danger ? 'text-red-300' : 'text-[#F2EFE6]'
                                }`}
                              >
                                {card.title}
                              </h3>
                              <p
                                className={`text-xs mt-1 leading-relaxed font-light truncate ${
                                  card.featured
                                    ? 'text-[#F2EFE6]/85'
                                    : card.danger
                                      ? 'text-red-200/70'
                                      : 'text-[#A6A39A]'
                                }`}
                              >
                                {card.subtitle}
                              </p>
                            </div>
                          </div>
                          {!card.danger && (
                            <ArrowUpRight
                              size={17}
                              strokeWidth={1.6}
                              className={`shrink-0 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                                card.featured ? 'text-[#F2EFE6]' : 'text-[#A6A39A] group-hover:text-[#C85A32]'
                              }`}
                            />
                          )}
                        </>
                      );

                      return (
                        <motion.div
                          key={card.title}
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: 0.34,
                            delay: 0.1 + 0.05 * idx,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                        >
                          {card.to ? (
                            <Link
                              to={card.to}
                              onClick={() => setMenuOpen(false)}
                              className={cardClasses}
                            >
                              {inner}
                            </Link>
                          ) : (
                            <button
                              type="button"
                              onClick={card.action}
                              disabled={card.disabled}
                              className={cardClasses}
                            >
                              {inner}
                            </button>
                          )}
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Minimal Studio Contact Footer inside Overlay */}
              <div className="pt-6 border-t border-[#F2EFE6]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#A6A39A]">
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5">
                  <a
                    href="tel:+917086358990"
                    className="inline-flex items-center gap-2 hover:text-[#F2EFE6] transition-colors tabular-nums"
                  >
                    <Phone size={13} className="text-[#C85A32]" />
                    <span>+91 7086358990</span>
                  </a>
                  <a
                    href="mailto:gargsubhalaxmi@gmail.com"
                    className="inline-flex items-center gap-2 hover:text-[#F2EFE6] transition-colors"
                  >
                    <Mail size={13} className="text-[#C85A32]" />
                    <span>gargsubhalaxmi@gmail.com</span>
                  </a>
                  <a
                    href="https://wa.me/917086358990"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-[#E9E3D5] hover:text-[#C85A32] transition-colors"
                  >
                    <MessageCircle size={13} className="text-[#C85A32]" />
                    <span>WhatsApp Studio</span>
                  </a>
                </div>
                <span className="text-[10px] uppercase tracking-[0.22em] text-[#A6A39A]/70">
                  Bespoke Fine Art Studio
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
