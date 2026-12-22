import { motion, AnimatePresence } from 'motion/react';
import { Menu, X, User as UserIcon, LogOut, Clock, MessageSquare, Bell } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../lib/auth';
import InquiryStatusModal from './InquiryStatusModal';
import NotificationPreferencesModal from './NotificationPreferencesModal';
import { useNavigate } from 'react-router-dom';

export default function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [isNotificationPrefsOpen, setIsNotificationPrefsOpen] = useState(false);
  const { user, logout } = useAuth();
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 40);
    };
    const handleOpenStatus = () => setIsStatusModalOpen(true);
    const handleOpenPrefs = () => setIsNotificationPrefsOpen(true);
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setUserDropdownOpen(false);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('open-status-modal', handleOpenStatus);
    window.addEventListener('open-notification-preferences', handleOpenPrefs);
    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('open-status-modal', handleOpenStatus);
      window.removeEventListener('open-notification-preferences', handleOpenPrefs);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const navLinks = [
    { name: 'Home', href: '#home' },
    { name: 'Portfolio', href: '#gallery' },
    { name: 'Services', href: '#services' },
    { name: 'Process', href: '#process' },
    { name: 'About', href: '#about' },
  ];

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
          {/* Left: Editorial Wordmark */}
          <a
            href="#home"
            className="text-lg sm:text-xl font-display font-medium tracking-[0.06em] text-[#F5F2EC] whitespace-nowrap shrink-0 flex items-center gap-2 group"
          >
            <span>Laxmi</span>
            <span className="italic text-[#F3EEE3]">Artworks</span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#D9541E] transition-transform duration-300 group-hover:scale-125" aria-hidden="true" />
          </a>

          {/* Center: Clean Single-Row Editorial Links */}
          <nav className="hidden lg:flex items-center gap-7 xl:gap-9" aria-label="Primary navigation">
            {navLinks.map((link) => (
              <a
                key={link.name}
                href={link.href}
                className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#A5A5A5] hover:text-[#F5F2EC] transition-colors whitespace-nowrap shrink-0"
              >
                {link.name}
              </a>
            ))}
          </nav>

          {/* Right: Utility Actions & Primary CTA */}
          <div className="hidden lg:flex items-center gap-5 shrink-0">
            <button
              type="button"
              onClick={() => setIsStatusModalOpen(true)}
              className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#F3EEE3] hover:text-[#D9541E] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Clock size={13} strokeWidth={1.75} /> Status
            </button>

            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event('open-live-chat'))}
              className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#A5A5A5] hover:text-[#F5F2EC] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              aria-label="Open live support chat"
            >
              <MessageSquare size={13} strokeWidth={1.75} /> Chat
            </button>

            {user ? (
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="w-9 h-9 rounded-full bg-[#191919] border border-[#292929] flex items-center justify-center overflow-hidden hover:border-[#D9541E] transition-colors focus:outline-none focus:ring-2 focus:ring-[#D9541E]/30 cursor-pointer shrink-0"
                  aria-label="User menu"
                >
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'User'}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <UserIcon size={15} className="text-[#F3EEE3]" />
                  )}
                </button>

                <AnimatePresence>
                  {userDropdownOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      transition={{ duration: 0.16 }}
                      className="absolute right-0 mt-2.5 w-52 bg-[#191919] border border-[#292929] shadow-2xl z-50 overflow-hidden"
                    >
                      <div className="px-4 py-3 border-b border-[#292929]">
                        <p className="text-xs font-medium text-[#F5F2EC] truncate">{user.displayName}</p>
                        <p className="text-[11px] text-[#A5A5A5] truncate mt-0.5">{user.email}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setIsNotificationPrefsOpen(true);
                          setUserDropdownOpen(false);
                        }}
                        className="w-full text-left px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.14em] text-[#F5F2EC] hover:bg-[#111111] hover:text-[#D9541E] transition-colors flex items-center gap-2 border-b border-[#292929] cursor-pointer"
                      >
                        <Bell size={13} className="text-[#D9541E]" /> Preferences
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          logout();
                          setUserDropdownOpen(false);
                        }}
                        className="w-full text-left px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.14em] text-red-400 hover:bg-[#111111] transition-colors flex items-center gap-2 cursor-pointer"
                      >
                        <LogOut size={13} /> Sign Out
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#A5A5A5] hover:text-[#F5F2EC] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserIcon size={13} strokeWidth={1.75} /> Login
              </button>
            )}

            <a
              href="#contact"
              className="px-5 py-2.5 bg-[#D9541E] hover:bg-[#c04717] text-[#F5F2EC] text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors whitespace-nowrap shrink-0"
            >
              Hire Me
            </a>
          </div>

          {/* Mobile Menu Trigger */}
          <div className="flex lg:hidden items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setIsStatusModalOpen(true)}
              className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#F3EEE3] hover:text-[#D9541E] transition-colors flex items-center gap-1 px-2 py-1.5 cursor-pointer"
              aria-label="Track commission status"
            >
              <Clock size={15} />
              <span className="hidden xs:inline">Status</span>
            </button>
            <button
              type="button"
              className="text-[#F5F2EC] hover:text-[#D9541E] p-1.5 transition-colors cursor-pointer"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X size={24} strokeWidth={1.5} /> : <Menu size={24} strokeWidth={1.5} />}
            </button>
          </div>
        </div>

        {/* Mobile Editorial Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25 }}
              className="lg:hidden bg-[#191919] border-t border-[#292929] absolute top-full left-0 w-full overflow-hidden shadow-2xl"
            >
              <div className="px-6 py-7 flex flex-col divide-y divide-[#292929]">
                {user && (
                  <div className="flex items-center justify-between pb-5">
                    <div className="flex items-center gap-3 min-w-0">
                      {user.photoURL ? (
                        <img
                          src={user.photoURL}
                          alt={user.displayName || 'User'}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-full border border-[#292929] object-cover shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-[#111111] border border-[#292929] flex items-center justify-center shrink-0">
                          <UserIcon size={16} className="text-[#F3EEE3]" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#F5F2EC] truncate">{user.displayName}</p>
                        <p className="text-xs text-[#A5A5A5] truncate">{user.email}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        setMobileMenuOpen(false);
                      }}
                      className="text-[11px] text-red-400 font-medium uppercase tracking-[0.14em] shrink-0 cursor-pointer"
                    >
                      Sign Out
                    </button>
                  </div>
                )}

                <div className="py-4 flex flex-col space-y-3">
                  {navLinks.map((link) => (
                    <a
                      key={link.name}
                      href={link.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className="text-xl font-display text-[#F5F2EC] hover:text-[#D9541E] transition-colors py-1"
                    >
                      {link.name}
                    </a>
                  ))}
                </div>

                <div className="pt-5 flex flex-col gap-3">
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setIsStatusModalOpen(true);
                        setMobileMenuOpen(false);
                      }}
                      className="py-3 px-4 border border-[#292929] bg-[#111111] text-[#F3EEE3] text-[11px] font-medium uppercase tracking-[0.14em] flex items-center justify-center gap-2 hover:border-[#D9541E] transition-colors cursor-pointer"
                    >
                      <Clock size={14} /> Track Order
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        window.dispatchEvent(new Event('open-live-chat'));
                        setMobileMenuOpen(false);
                      }}
                      className="py-3 px-4 border border-[#292929] bg-[#111111] text-[#F3EEE3] text-[11px] font-medium uppercase tracking-[0.14em] flex items-center justify-center gap-2 hover:border-[#D9541E] transition-colors cursor-pointer"
                    >
                      <MessageSquare size={14} /> Live Chat
                    </button>
                  </div>

                  {!user && (
                    <button
                      type="button"
                      onClick={() => {
                        navigate('/login');
                        setMobileMenuOpen(false);
                      }}
                      className="py-3 px-4 border border-[#292929] text-[#A5A5A5] hover:text-[#F5F2EC] text-[11px] font-medium uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <UserIcon size={14} /> Sign In / Account
                    </button>
                  )}

                  {user && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsNotificationPrefsOpen(true);
                        setMobileMenuOpen(false);
                      }}
                      className="py-3 px-4 border border-[#292929] text-[#A5A5A5] hover:text-[#F5F2EC] text-[11px] font-medium uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Bell size={14} className="text-[#D9541E]" /> Notification Preferences
                    </button>
                  )}

                  <a
                    href="#contact"
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-3.5 px-4 bg-[#D9541E] hover:bg-[#c04717] text-[#F5F2EC] text-[11px] font-semibold uppercase tracking-[0.18em] text-center transition-colors"
                  >
                    Commission Artwork
                  </a>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>
      <InquiryStatusModal isOpen={isStatusModalOpen} onClose={() => setIsStatusModalOpen(false)} />
      <NotificationPreferencesModal isOpen={isNotificationPrefsOpen} onClose={() => setIsNotificationPrefsOpen(false)} />
    </>
  );
}
