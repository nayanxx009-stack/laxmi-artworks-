import { motion } from 'motion/react';
import { MessageSquare, PenTool, Image as ImageIcon, PackageCheck, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

interface ProcessProps {
  compact?: boolean;
  hideHeader?: boolean;
}

export default function Process({ compact = false, hideHeader = false }: ProcessProps) {
  const steps = [
    {
      num: '01',
      title: 'Consultation',
      description: 'We align on vision, references, dimensions, and medium.',
      detail:
        'Submit your reference photographs, preferred paper or canvas dimensions, framing preference, and target delivery date. We review every detail before confirming the studio slot.',
      icon: MessageSquare,
    },
    {
      num: '02',
      title: 'Concept Art',
      description: 'A preliminary sketch to ensure the composition captures the idea.',
      detail:
        'Once your booking advance is verified, we map proportions, lighting, and overall balance into a preliminary composition study and share it for your approval.',
      icon: PenTool,
    },
    {
      num: '03',
      title: 'Realization',
      description: 'Careful rendering and detailing with process updates.',
      detail:
        'Your piece is crafted by hand using archival graphite, charcoal, oil, acrylic, or high-resolution digital brushwork, with milestone photographs sent along the way.',
      icon: ImageIcon,
    },
    {
      num: '04',
      title: 'Delivery',
      description: 'Secure packaging and global dispatch of your masterpiece.',
      detail:
        'After final sign-off and balance settlement, your artwork is sealed, carefully packed in protective archival layers, and shipped with live tracking right to your door.',
      icon: PackageCheck,
    },
  ];

  return (
    <section
      id="process"
      className={`${
        hideHeader ? 'py-16 sm:py-24' : 'py-24 sm:py-32'
      } relative z-10 w-full overflow-hidden bg-[#111110] border-b border-[#F2EFE6]/12`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {!hideHeader && (
          <div className="flex flex-col md:flex-row justify-between md:items-end mb-16 gap-6">
            <div className="max-w-2xl">
              <div className="flex items-center gap-3 mb-4">
                <span className="w-8 h-px bg-[#C85A32]" aria-hidden="true" />
                <span className="text-[11px] font-medium tracking-[0.24em] text-[#C85A32] uppercase">
                  Commission Workflow
                </span>
              </div>
              <h2 className="text-4xl sm:text-5xl lg:text-6xl font-display font-medium text-[#F2EFE6] tracking-[-0.02em]">
                How The <span className="italic text-[#E9E3D5]">Magic</span> Happens
              </h2>
            </div>

            {compact && (
              <Link
                to="/process"
                className="group inline-flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E9E3D5] hover:text-[#C85A32] transition-colors pb-1 border-b border-[#F2EFE6]/12 hover:border-[#C85A32] self-start md:self-auto"
              >
                <span>Detailed Process</span>
                <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
              </Link>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 border-t border-[#F2EFE6]/12">
          {steps.map((step, i) => (
            <motion.div
              key={step.num}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 'some' }}
              transition={{ delay: i * 0.08, duration: 0.5 }}
              className={`relative pt-10 pb-8 lg:pr-8 flex flex-col justify-between border-b border-[#F2EFE6]/12 lg:border-b-0 ${
                i < 3 ? 'lg:border-r lg:border-[#F2EFE6]/12' : ''
              } ${i > 0 ? 'lg:pl-8' : ''}`}
            >
              <div>
                <div className="flex items-center justify-between mb-10">
                  <span className="font-display text-5xl text-[#E9E3D5]/90 tabular-nums leading-none">
                    {step.num}
                  </span>
                  <div className="w-10 h-10 border border-[#F2EFE6]/12 bg-[#191917] flex items-center justify-center text-[#C85A32]">
                    <step.icon size={18} strokeWidth={1.5} />
                  </div>
                </div>
                <h3 className="text-xl sm:text-2xl font-display font-medium text-[#F2EFE6] mb-3">
                  {step.title}
                </h3>
                <p className="text-[#A6A39A] text-sm leading-relaxed font-light">
                  {compact ? step.description : step.detail}
                </p>
              </div>
              <div className="mt-8 w-8 h-px bg-[#C85A32]/60" aria-hidden="true" />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
