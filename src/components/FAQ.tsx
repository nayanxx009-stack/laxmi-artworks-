import { motion, AnimatePresence } from 'motion/react';
import { useState } from 'react';
import { Plus, Minus } from 'lucide-react';

export default function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqs = [
    {
      question: 'Do you accept international art commissions?',
      answer:
        'Yes, I create digital art for clients worldwide. Physical paintings and sketches can also be shipped internationally using insured art couriers, though shipping costs and times will vary based on your location and painting size.',
    },
    {
      question: 'What is the typical turnaround time for a custom portrait?',
      answer:
        'Depending on the complexity, detail level, and medium (graphite, digital, canvas painting), a custom portrait typically takes anywhere from 1 to 3 weeks. An exact timeline is provided during our initial consultation.',
    },
    {
      question: 'Do you require a deposit before starting work?',
      answer:
        'Yes, I require a standard 50% non-refundable deposit to secure your slot in my schedule and cover initial material costs. The remaining 50% is due upon completion and your final approval, prior to shipping.',
    },
    {
      question: 'Can you restore or recreate a damaged vintage photograph?',
      answer:
        'Absolutely. I can reference an old, torn, or faded photograph and translate it into a stunning, high-contrast graphite portrait or a hyper-detailed digital reconstruction that preserves the original emotion.',
    },
  ];

  return (
    <section className="py-24 sm:py-32 relative z-10 w-full bg-[#191917] border-b border-[#F2EFE6]/12">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <div className="flex items-center justify-center gap-3 mb-4">
            <span className="w-8 h-px bg-[#C85A32]" aria-hidden="true" />
            <span className="text-[11px] font-medium tracking-[0.24em] text-[#C85A32] uppercase">
              Information
            </span>
            <span className="w-8 h-px bg-[#C85A32]" aria-hidden="true" />
          </div>
          <h2 className="text-4xl sm:text-5xl font-display font-medium text-[#F2EFE6] tracking-[-0.02em]">
            Common <span className="italic text-[#E9E3D5]">Inquiries</span>
          </h2>
        </div>

        <div className="border-t border-[#F2EFE6]/12">
          {faqs.map((faq, index) => {
            const isOpen = openIndex === index;
            return (
              <div key={faq.question} className="border-b border-[#F2EFE6]/12">
                <button
                  type="button"
                  className="w-full py-6 sm:py-7 text-left flex justify-between items-center gap-6 cursor-pointer group"
                  onClick={() => setOpenIndex(isOpen ? null : index)}
                  aria-expanded={isOpen}
                >
                  <span
                    className={`font-display text-lg sm:text-xl transition-colors ${
                      isOpen ? 'text-[#E9E3D5]' : 'text-[#F2EFE6] group-hover:text-[#E9E3D5]'
                    }`}
                  >
                    {faq.question}
                  </span>
                  <span className="text-[#C85A32] shrink-0">
                    {isOpen ? <Minus size={19} strokeWidth={1.6} /> : <Plus size={19} strokeWidth={1.6} />}
                  </span>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.28, ease: 'easeInOut' }}
                      className="overflow-hidden"
                    >
                      <div className="pb-7 pr-8 text-[#A6A39A] font-light leading-relaxed text-sm sm:text-[15px]">
                        {faq.answer}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
