import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function Footer() {
  const [clickCount, setClickCount] = useState(0);
  const navigate = useNavigate();

  const handleSecretClick = () => {
    const newCount = clickCount + 1;
    setClickCount(newCount);
    if (newCount === 5) {
      navigate('/secret-admin');
    }
  };

  return (
    <footer className="bg-[#111111] pt-16 sm:pt-20 pb-8 relative z-50 w-full border-t border-[#292929]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12 mb-14">
          <div className="md:col-span-6">
            <a href="#home" className="text-2xl font-display font-medium tracking-[0.04em] text-[#F5F2EC] inline-flex items-center gap-2 mb-4">
              <span>Laxmi</span>
              <span className="italic text-[#F3EEE3]">Artworks</span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#D9541E]" aria-hidden="true" />
            </a>
            <p className="text-sm text-[#A5A5A5] font-light leading-relaxed max-w-sm">
              Dedicated to crafting extraordinary custom artwork with passion and precision. Every piece is a journey from concept to a masterpiece, reflecting your unique vision.
            </p>
          </div>

          <div className="md:col-span-3">
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D9541E] mb-4">
              Explore
            </h4>
            <ul className="space-y-2.5 text-sm text-[#A5A5A5] font-light">
              <li><a href="#gallery" className="hover:text-[#F5F2EC] transition-colors">Selected Portfolio</a></li>
              <li><a href="#services" className="hover:text-[#F5F2EC] transition-colors">Curated Services</a></li>
              <li><a href="#process" className="hover:text-[#F5F2EC] transition-colors">Commission Process</a></li>
              <li><a href="#about" className="hover:text-[#F5F2EC] transition-colors">About The Artist</a></li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D9541E] mb-4">
              Legal &amp; Policies
            </h4>
            <ul className="space-y-2.5 text-sm text-[#A5A5A5] font-light">
              <li className="hover:text-[#F5F2EC] transition-colors cursor-pointer">Privacy Policy</li>
              <li className="hover:text-[#F5F2EC] transition-colors cursor-pointer">Terms of Service</li>
              <li className="hover:text-[#F5F2EC] transition-colors cursor-pointer">Shipping &amp; Delivery</li>
              <li className="hover:text-[#F5F2EC] transition-colors cursor-pointer">Refund Policy</li>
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
            className="cursor-pointer select-none text-[10px] font-medium uppercase tracking-[0.2em] text-[#292929] hover:text-[#A5A5A5]/60 transition-colors bg-transparent border-none p-3"
            aria-label="Secret Admin Access"
          >
            2026 Laxmi artworks
          </button>
        </div>
      </div>
    </footer>
  );
}
