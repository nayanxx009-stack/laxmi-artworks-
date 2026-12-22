import { motion, useScroll, useTransform } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { useSiteConfig } from '../lib/SiteContext';

export default function Hero() {
  const containerRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end start'],
  });
  const bgY = useTransform(scrollYProgress, [0, 1], ['0%', '14%']);

  const { heroTitle, heroSubtitle } = useSiteConfig();

  return (
    <section
      id="home"
      ref={containerRef}
      className="relative min-h-[calc(100svh-104px)] flex flex-col justify-between bg-[#111110] overflow-hidden border-b border-[#F2EFE6]/12"
    >
      {/* Editorial Full-Bleed Studio Photograph with Directional Scrim */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        <motion.div
          style={{ y: bgY }}
          className="absolute inset-0 w-full h-[112%] -top-[4%]"
        >
          <img
            src="/images/hero-studio-backdrop.jpg"
            alt="Laxmi Artworks fine art studio table with charcoal sketches, brushes, and warm earth pigments"
            className="w-full h-full object-cover object-[70%_center] sm:object-right opacity-85"
          />
        </motion.div>
        {/* Left-to-right scrim keeps editorial headline high-contrast over Ink Black negative space */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#111110] via-[#111110]/88 to-[#111110]/30" />
        {/* Bottom-to-top subtle grounding vignette */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#111110] via-transparent to-[#111110]/45" />
      </div>

      {/* Main Content */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 sm:pt-24 lg:pt-28 pb-12 flex-1 flex flex-col justify-center">
        <div className="max-w-2xl">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="flex items-center gap-3 mb-7"
          >
            <span className="w-10 h-px bg-[#C85A32]" aria-hidden="true" />
            <span className="text-[11px] font-medium uppercase tracking-[0.26em] text-[#E9E3D5]">
              Bespoke Fine Art Studio
            </span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.08 }}
            className="text-4xl sm:text-5xl lg:text-[64px] font-display font-medium text-[#F2EFE6] tracking-[-0.02em] leading-[1.08] mb-7 whitespace-pre-wrap"
          >
            {heroTitle}
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.18 }}
            className="max-w-xl text-base sm:text-lg text-[#A6A39A] leading-relaxed font-light mb-10 whitespace-pre-wrap"
          >
            {heroSubtitle}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.28 }}
            className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center"
          >
            <Link
              to="/portfolio"
              className="group px-8 py-4 bg-[#C85A32] hover:bg-[#b24d29] text-[#F2EFE6] text-xs font-semibold uppercase tracking-[0.18em] transition-colors flex items-center justify-center gap-3"
            >
              <span>View Portfolio</span>
              <ArrowRight size={15} className="group-hover:translate-x-1 transition-transform" />
            </Link>
            <Link
              to="/commission"
              className="px-8 py-4 border border-[#E9E3D5]/40 hover:border-[#E9E3D5] hover:bg-[#E9E3D5] text-[#E9E3D5] hover:text-[#111110] text-xs font-semibold uppercase tracking-[0.18em] transition-colors flex items-center justify-center"
            >
              Commission Artwork
            </Link>
          </motion.div>
        </div>
      </div>

      {/* Bottom Editorial Credential Strip */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.55, duration: 0.8 }}
        className="relative z-10 border-t border-[#F2EFE6]/12 bg-[#111110]/75 backdrop-blur-sm"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-2 text-[11px] uppercase tracking-[0.2em] text-[#A6A39A]">
            <span className="text-[#E9E3D5] font-medium">Featured &amp; Collected By</span>
            <span className="font-display italic text-sm normal-case tracking-normal text-[#F2EFE6]/80">The Gallery</span>
            <span className="font-display text-sm tracking-[0.12em] text-[#F2EFE6]/80">ARTISAN</span>
            <span className="font-display text-sm tracking-[0.12em] text-[#F2EFE6]/80">STUDIO 99</span>
          </div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#A6A39A] tabular-nums shrink-0">
            500+ Commissions Delivered Worldwide
          </div>
        </div>
      </motion.div>
    </section>
  );
}
