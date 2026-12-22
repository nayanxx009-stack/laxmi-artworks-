import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapPin, Phone, Mail, MessageCircle } from 'lucide-react';

export default function Footer() {
  const [clickCount, setClickCount] = useState(0);
  const navigate = useNavigate();

  const handleSecretClick = () => {
    const newCount = clickCount + 1;
    setClickCount(newCount);
    if (newCount === 5) {
      setClickCount(0);
      navigate('/admin/login');
    }
  };

  return (
    <footer className="bg-[#111111] pt-16 sm:pt-20 pb-8 relative z-40 w-full border-t border-[#292929]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-12 mb-14">
          {/* Studio Summary & Verified Contact */}
          <div className="lg:col-span-5">
            <Link
              to="/"
              className="text-2xl font-display font-medium tracking-[0.04em] text-[#F5F2EC] inline-flex items-center gap-2 mb-4"
            >
              <span>Laxmi</span>
              <span className="italic text-[#F3EEE3]">Artworks</span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#D9541E]" aria-hidden="true" />
            </Link>
            <p className="text-sm text-[#A5A5A5] font-light leading-relaxed max-w-sm mb-6">
              Bespoke fine art studio crafting museum-grade portraits, charcoal studies, anime illustrations, and custom paintings with passion and precision.
            </p>
            <div className="space-y-2.5 text-xs text-[#A5A5A5] font-light">
              <p className="flex items-center gap-2.5">
                <MapPin size={13} className="text-[#D9541E] shrink-0" />
                <span>Gelapukhuri Road, Chandmari Tiniali</span>
              </p>
              <a
                href="tel:+917086358990"
                className="flex items-center gap-2.5 hover:text-[#F5F2EC] transition-colors"
              >
                <Phone size={13} className="text-[#D9541E] shrink-0" />
                <span className="tabular-nums">+91 7086358990</span>
              </a>
              <a
                href="mailto:gargsubhalaxmi@gmail.com"
                className="flex items-center gap-2.5 hover:text-[#F5F2EC] transition-colors"
              >
                <Mail size={13} className="text-[#D9541E] shrink-0" />
                <span>gargsubhalaxmi@gmail.com</span>
              </a>
              <a
                href="https://wa.me/917086358990"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2.5 text-[#F3EEE3] hover:text-[#D9541E] transition-colors pt-1"
              >
                <MessageCircle size={13} className="text-[#D9541E] shrink-0" />
                <span>Message on WhatsApp</span>
              </a>
            </div>
          </div>

          {/* Column 1: Explore */}
          <div className="lg:col-span-2">
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D9541E] mb-4">
              Explore
            </h4>
            <ul className="space-y-2.5 text-sm text-[#A5A5A5] font-light">
              <li><Link to="/" className="hover:text-[#F5F2EC] transition-colors">Home</Link></li>
              <li><Link to="/portfolio" className="hover:text-[#F5F2EC] transition-colors">Portfolio</Link></li>
              <li><Link to="/services" className="hover:text-[#F5F2EC] transition-colors">Services</Link></li>
              <li><Link to="/about" className="hover:text-[#F5F2EC] transition-colors">About</Link></li>
            </ul>
          </div>

          {/* Column 2: Client Services */}
          <div className="lg:col-span-3">
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D9541E] mb-4">
              Client Services
            </h4>
            <ul className="space-y-2.5 text-sm text-[#A5A5A5] font-light">
              <li><Link to="/commission" className="hover:text-[#F5F2EC] transition-colors">Commission Artwork</Link></li>
              <li><Link to="/track-order" className="hover:text-[#F5F2EC] transition-colors">Track Order</Link></li>
              <li><Link to="/account" className="hover:text-[#F5F2EC] transition-colors">My Account</Link></li>
              <li><Link to="/contact" className="hover:text-[#F5F2EC] transition-colors">Contact</Link></li>
            </ul>
          </div>

          {/* Column 3: Legal */}
          <div className="lg:col-span-2">
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D9541E] mb-4">
              Legal
            </h4>
            <ul className="space-y-2.5 text-sm text-[#A5A5A5] font-light">
              <li><Link to="/contact#policies" className="hover:text-[#F5F2EC] transition-colors">Privacy Policy</Link></li>
              <li><Link to="/contact#policies" className="hover:text-[#F5F2EC] transition-colors">Terms of Service</Link></li>
              <li><Link to="/process" className="hover:text-[#F5F2EC] transition-colors">Shipping &amp; Delivery</Link></li>
              <li><Link to="/contact#policies" className="hover:text-[#F5F2EC] transition-colors">Refund Policy</Link></li>
            </ul>
          </div>
        </div>

        <div className="border-t border-[#292929] pt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-[#A5A5A5] font-light">
            © 2026 Laxmi Artworks. All Rights Reserved.
          </p>
          <button
            type="button"
            onClick={handleSecretClick}
            className="cursor-pointer select-none text-[10px] font-medium uppercase tracking-[0.2em] text-[#292929] hover:text-[#A5A5A5]/60 transition-colors bg-transparent border-none p-2"
            aria-label="Studio Admin Access"
          >
            2026 Laxmi Artworks
          </button>
        </div>
      </div>
    </footer>
  );
}
