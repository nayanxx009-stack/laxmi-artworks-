import SiteLayout from '../components/SiteLayout';
import PageHeader from '../components/PageHeader';
import Services from '../components/Services';
import CommissionCTA from '../components/CommissionCTA';
import { Check } from 'lucide-react';

const STUDIO_STANDARDS = [
  'Archival-grade paper, charcoal, graphite, and artist-quality pigments',
  'Progress photographs shared before final sealing and dispatch',
  'Optional framing and insured domestic & international shipping',
  'Dedicated digital delivery for high-resolution illustrations',
];

export default function ServicesPage() {
  return (
    <SiteLayout>
      <PageHeader
        eyebrow="Studio Disciplines"
        title="Curated"
        titleItalic="Services"
        subtitle="Bespoke artwork crafted to order across traditional fine-art mediums and contemporary digital illustration."
        variant="cream"
      />
      <Services hideHeader />
      <section className="py-20 bg-[#111110] border-b border-[#F2EFE6]/12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#C85A32] mb-4">
              Included With Every Order
            </p>
            <h2 className="text-3xl sm:text-4xl font-display font-medium text-[#F2EFE6] leading-tight">
              Museum standards from <span className="italic text-[#E9E3D5]">sketch to wall.</span>
            </h2>
          </div>
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
            {STUDIO_STANDARDS.map((item) => (
              <div key={item} className="flex items-start gap-3.5 pb-5 border-b border-[#F2EFE6]/12">
                <span className="w-6 h-6 border border-[#C85A32]/50 text-[#C85A32] flex items-center justify-center shrink-0 mt-0.5">
                  <Check size={13} strokeWidth={2} />
                </span>
                <p className="text-sm text-[#A6A39A] font-light leading-relaxed">{item}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <CommissionCTA />
    </SiteLayout>
  );
}
