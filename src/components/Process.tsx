import { motion } from 'motion/react';
import { MessageSquare, PenTool, Image as ImageIcon, PackageCheck } from 'lucide-react';

export default function Process() {
  const steps = [
    {
      num: '01',
      title: 'Consultation',
      description: 'We align on vision, references, dimensions, and medium.',
      icon: MessageSquare,
    },
    {
      num: '02',
      title: 'Concept Art',
      description: 'A preliminary sketch to ensure the composition captures the idea.',
      icon: PenTool,
    },
    {
      num: '03',
      title: 'Realization',
      description: 'Careful rendering and detailing with process updates.',
      icon: ImageIcon,
    },
    {
      num: '04',
      title: 'Delivery',
      description: 'Secure packaging and global dispatch of your masterpiece.',
      icon: PackageCheck,
    },
  ];

  return (
    <section id="process" className="py-24 sm:py-32 relative z-10 w-full overflow-hidden bg-[#111111] border-b border-[#292929]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-16">
          <div className="flex items-center gap-3 mb-4">
            <span className="w-8 h-px bg-[#D9541E]" aria-hidden="true" />
            <span className="text-[11px] font-medium tracking-[0.24em] text-[#D9541E] uppercase">
              Commission Workflow
            </span>
          </div>
          <h2 className="text-4xl sm:text-5xl lg:text-6xl font-display font-medium text-[#F5F2EC] tracking-[-0.02em]">
            How The <span className="italic text-[#F3EEE3]">Magic</span> Happens
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 border-t border-[#292929]">
          {steps.map((step, i) => (
            <motion.div
              key={step.num}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 'some' }}
              transition={{ delay: i * 0.08, duration: 0.5 }}
              className={`relative pt-10 pb-8 lg:pr-8 flex flex-col justify-between border-b border-[#292929] lg:border-b-0 ${
                i < 3 ? 'lg:border-r lg:border-[#292929]' : ''
              } ${i > 0 ? 'lg:pl-8' : ''}`}
            >
              <div>
                <div className="flex items-center justify-between mb-10">
                  <span className="font-display text-5xl text-[#F3EEE3]/90 tabular-nums leading-none">
                    {step.num}
                  </span>
                  <div className="w-10 h-10 border border-[#292929] bg-[#191919] flex items-center justify-center text-[#D9541E]">
                    <step.icon size={18} strokeWidth={1.5} />
                  </div>
                </div>
                <h3 className="text-xl sm:text-2xl font-display font-medium text-[#F5F2EC] mb-3">
                  {step.title}
                </h3>
                <p className="text-[#A5A5A5] text-sm leading-relaxed font-light">
                  {step.description}
                </p>
              </div>
              <div className="mt-8 w-8 h-px bg-[#D9541E]/60" aria-hidden="true" />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
