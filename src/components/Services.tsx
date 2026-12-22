import { motion } from 'motion/react';
import { Pencil, User, Sparkles, MonitorPlay, Palette, Brush, ArrowRight } from 'lucide-react';

export default function Services() {
  const services = [
    {
      index: '01',
      title: 'Pencil Sketches',
      description: 'Hyper-realistic pencil sketches that capture true emotion, depth, and shadow play.',
      icon: Pencil,
    },
    {
      index: '02',
      title: 'Portrait Art',
      description: 'Custom portrait drawings perfect for gifting, memories, and personal collections.',
      icon: User,
    },
    {
      index: '03',
      title: 'Anime Art',
      description: 'Vibrant and stylistic anime illustrations for fans, setups, and original characters.',
      icon: Sparkles,
    },
    {
      index: '04',
      title: 'Digital Illustration',
      description: 'Premium digital artwork crafted for modern aesthetics, covers, and commercial use.',
      icon: MonitorPlay,
    },
    {
      index: '05',
      title: 'Custom Artwork',
      description: 'Bespoke commissions tailored exactly to your vision, concept, and specific requirements.',
      icon: Palette,
    },
    {
      index: '06',
      title: 'Aesthetic Paintings',
      description: 'Handmade creative paintings on canvas using acrylics, oils, and mixed media.',
      icon: Brush,
    },
  ];

  return (
    <section id="services" className="py-24 sm:py-32 relative z-10 bg-[#F3EEE3] text-[#111111] border-b border-[#111111]/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row justify-between md:items-end mb-16 gap-8 pb-8 border-b border-[#111111]/15">
          <div className="max-w-2xl">
            <div className="flex items-center gap-3 mb-4">
              <span className="w-8 h-px bg-[#D9541E]" aria-hidden="true" />
              <span className="text-[11px] font-semibold tracking-[0.24em] text-[#D9541E] uppercase">
                Studio Disciplines
              </span>
            </div>
            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-display font-medium text-[#111111] tracking-[-0.02em]">
              Curated <span className="italic">Services</span>
            </h2>
          </div>
          <p className="text-[#111111]/70 max-w-sm text-sm sm:text-base font-normal leading-relaxed">
            A comprehensive suite of artistic capabilities, merging traditional fine-art techniques with contemporary digital tools.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 border-l border-t border-[#111111]/15">
          {services.map((service, i) => (
            <motion.div
              key={service.index}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 'some' }}
              transition={{ delay: i * 0.05, duration: 0.45 }}
              className="group relative border-r border-b border-[#111111]/15 p-8 sm:p-10 flex flex-col justify-between bg-[#F3EEE3] hover:bg-[#191919] transition-colors duration-300"
            >
              <div>
                <div className="flex items-center justify-between mb-10">
                  <span className="text-xs font-semibold tracking-[0.2em] text-[#D9541E] tabular-nums">
                    {service.index}
                  </span>
                  <service.icon
                    size={22}
                    strokeWidth={1.4}
                    className="text-[#111111]/65 group-hover:text-[#F3EEE3] transition-colors duration-300"
                  />
                </div>
                <h3 className="text-2xl font-display font-medium text-[#111111] group-hover:text-[#F5F2EC] mb-4 transition-colors duration-300">
                  {service.title}
                </h3>
                <p className="text-[#111111]/70 group-hover:text-[#A5A5A5] font-normal leading-relaxed text-sm transition-colors duration-300">
                  {service.description}
                </p>
              </div>

              <a
                href="#contact"
                className="mt-10 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#111111] group-hover:text-[#D9541E] transition-colors duration-300 before:absolute before:inset-0"
              >
                <span>Inquire</span>
                <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
              </a>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
