import { motion } from 'motion/react';
import { ReactNode } from 'react';

interface PageHeaderProps {
  eyebrow: string;
  title: string;
  titleItalic?: string;
  subtitle?: string;
  variant?: 'dark' | 'cream';
  children?: ReactNode;
}

export default function PageHeader({
  eyebrow,
  title,
  titleItalic,
  subtitle,
  variant = 'dark',
  children,
}: PageHeaderProps) {
  const isCream = variant === 'cream';

  return (
    <section
      className={`pt-14 sm:pt-20 pb-12 sm:pb-16 border-b ${
        isCream
          ? 'bg-[#E9E3D5] text-[#111110] border-[#111110]/10'
          : 'bg-[#111110] text-[#F2EFE6] border-[#F2EFE6]/12'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          className="flex flex-col md:flex-row md:items-end justify-between gap-8"
        >
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#C85A32] mb-4">
              {eyebrow}
            </p>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-display font-medium leading-[1.06] tracking-[-0.02em]">
              {title}{' '}
              {titleItalic && (
                <span
                  className={`italic font-normal ${
                    isCream ? 'text-[#111110]/75' : 'text-[#E9E3D5]'
                  }`}
                >
                  {titleItalic}
                </span>
              )}
            </h1>
          </div>

          {subtitle && (
            <p
              className={`max-w-md text-sm sm:text-base font-light leading-relaxed ${
                isCream ? 'text-[#111110]/70' : 'text-[#A6A39A]'
              }`}
            >
              {subtitle}
            </p>
          )}
        </motion.div>

        {children && <div className="mt-8">{children}</div>}
      </div>
    </section>
  );
}
