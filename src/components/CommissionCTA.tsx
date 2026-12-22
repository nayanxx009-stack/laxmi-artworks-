import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

interface CommissionCTAProps {
  eyebrow?: string;
  heading?: string;
  headingItalic?: string;
  description?: string;
}

export default function CommissionCTA({
  eyebrow = 'Private Commissions Open',
  heading = 'Ready to begin a',
  headingItalic = 'bespoke work?',
  description = 'Share your subject, preferred medium, and canvas dimensions. Every commission starts with a direct studio review and a transparent progress schedule.',
}: CommissionCTAProps) {
  return (
    <section className="py-24 sm:py-32 bg-[#191919] border-t border-[#292929] relative overflow-hidden">
      <div
        className="absolute inset-0 bg-cover bg-center opacity-15 pointer-events-none"
        style={{ backgroundImage: "url('/images/newsletter-atelier-texture.jpg')" }}
        aria-hidden="true"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#191919] via-[#191919]/92 to-[#191919]/85 pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.65 }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end"
        >
          <div className="lg:col-span-8">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#D9541E] mb-4">
              {eyebrow}
            </p>
            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-display font-medium text-[#F5F2EC] leading-[1.06] tracking-[-0.02em]">
              {heading}{' '}
              <span className="italic font-normal text-[#F3EEE3]">{headingItalic}</span>
            </h2>
            <p className="mt-6 text-sm sm:text-base text-[#A5A5A5] font-light leading-relaxed max-w-2xl">
              {description}
            </p>
          </div>

          <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col xl:flex-row gap-3 lg:justify-end">
            <Link
              to="/commission"
              className="px-7 py-4 bg-[#D9541E] hover:bg-[#c04717] text-[#F5F2EC] text-[11px] font-semibold uppercase tracking-[0.2em] transition-colors inline-flex items-center justify-center gap-2.5 whitespace-nowrap"
            >
              Start a Commission
              <ArrowRight size={14} />
            </Link>
            <Link
              to="/contact"
              className="px-7 py-4 border border-[#292929] bg-[#111111]/80 hover:border-[#F3EEE3]/45 text-[#F3EEE3] text-[11px] font-semibold uppercase tracking-[0.2em] transition-colors inline-flex items-center justify-center whitespace-nowrap"
            >
              Contact Studio
            </Link>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
