import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useSiteConfig } from '../lib/SiteContext';

interface AboutProps {
  compact?: boolean;
  hideHeader?: boolean;
}

export default function About({ compact = false, hideHeader = false }: AboutProps) {
  const { aboutText } = useSiteConfig();

  const stats = [
    { label: 'Artworks Delivered', value: '500+' },
    { label: 'Happy Clients', value: '300+' },
    { label: 'Years Experience', value: '5+' },
  ];

  const introExcerpt =
    aboutText.length > 260 ? aboutText.slice(0, 260).trim().replace(/[.,;:\s]+$/, '') + '…' : aboutText;

  return (
    <section
      id="about"
      className={`${
        hideHeader ? 'py-16 sm:py-24' : 'py-24 sm:py-32'
      } relative z-10 w-full overflow-hidden bg-[#191917] border-b border-[#F2EFE6]/12`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-stretch">
          {/* Portrait Column */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 'some' }}
            transition={{ duration: 0.7 }}
            className="lg:col-span-5 order-2 lg:order-1 flex flex-col"
          >
            <div
              className={`relative flex-1 ${
                compact ? 'min-h-[340px] sm:min-h-[420px]' : 'min-h-[420px] sm:min-h-[520px]'
              } border border-[#F2EFE6]/12 bg-[#111110] overflow-hidden group`}
            >
              <img
                src="/images/artist-studio-portrait.jpg"
                alt="Lead artist working on a charcoal portrait inside the Laxmi Artworks studio"
                loading="lazy"
                className="w-full h-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#111110]/80 via-transparent to-transparent pointer-events-none" />
              <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-7 flex items-center justify-between gap-4 border-t border-[#F2EFE6]/10 bg-[#111110]/75 backdrop-blur-sm">
                <div>
                  <p className="text-[#F2EFE6] font-display text-lg leading-tight">Laxmi Artworks</p>
                  <p className="text-[11px] text-[#C85A32] uppercase tracking-[0.2em] mt-1 font-medium">
                    Lead Artist &amp; Founder
                  </p>
                </div>
                <span className="w-10 h-10 border border-[#E9E3D5]/30 flex items-center justify-center font-display text-lg text-[#E9E3D5] shrink-0">
                  L
                </span>
              </div>
            </div>
          </motion.div>

          {/* Editorial Bio Column */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 'some' }}
            transition={{ duration: 0.7, delay: 0.08 }}
            className="lg:col-span-7 order-1 lg:order-2 flex flex-col justify-between py-2"
          >
            <div>
              {!hideHeader && (
                <>
                  <div className="flex items-center gap-3 mb-4">
                    <span className="w-8 h-px bg-[#C85A32]" aria-hidden="true" />
                    <span className="text-[11px] font-medium tracking-[0.24em] text-[#C85A32] uppercase">
                      The Studio
                    </span>
                  </div>
                  <h2 className="text-4xl sm:text-5xl lg:text-6xl font-display font-medium text-[#F2EFE6] tracking-[-0.02em] leading-[1.08] mb-8">
                    Mastering the <span className="italic text-[#E9E3D5]">Craft</span> of visual storytelling.
                  </h2>
                </>
              )}

              <div className="space-y-6 text-[#A6A39A] text-base sm:text-lg font-light leading-relaxed mb-8 whitespace-pre-wrap max-w-2xl">
                {compact ? introExcerpt : aboutText}
              </div>

              {compact && (
                <Link
                  to="/about"
                  className="group inline-flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E9E3D5] hover:text-[#C85A32] transition-colors pb-1 border-b border-[#F2EFE6]/12 hover:border-[#C85A32] mb-10"
                >
                  <span>Read Studio Story</span>
                  <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </Link>
              )}
            </div>

            <div className="grid grid-cols-3 gap-6 sm:gap-10 pt-8 border-t border-[#F2EFE6]/12">
              {stats.map((stat) => (
                <div key={stat.label} className="flex flex-col">
                  <span className="text-3xl sm:text-4xl lg:text-5xl font-display text-[#E9E3D5] tabular-nums mb-2">
                    {stat.value}
                  </span>
                  <span className="text-[10px] sm:text-[11px] text-[#A6A39A] uppercase tracking-[0.16em] font-medium">
                    {stat.label}
                  </span>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
