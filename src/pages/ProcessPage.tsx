import SiteLayout from '../components/SiteLayout';
import PageHeader from '../components/PageHeader';
import Process from '../components/Process';
import FAQ from '../components/FAQ';
import CommissionCTA from '../components/CommissionCTA';
import { ShieldCheck, Package, Clock } from 'lucide-react';

const POLICIES = [
  {
    icon: Clock,
    title: 'Production Timelines',
    body: 'Graphite and digital pieces typically require 1 to 2 weeks. Larger canvas paintings and detailed multi-subject portraits take 2 to 4 weeks depending on studio queue.',
  },
  {
    icon: Package,
    title: 'Archival Packaging & Shipping',
    body: 'Every physical artwork is sealed with protective varnish or fixative, layered with acid-free tissue, and dispatched in rigid moisture-resistant packaging with tracking.',
  },
  {
    icon: ShieldCheck,
    title: 'Milestone Approval',
    body: 'Before dispatch or final delivery, you receive high-resolution photographs of the completed work so we can refine subtle details before signing off.',
  },
];

export default function ProcessPage() {
  return (
    <SiteLayout>
      <PageHeader
        eyebrow="Commission Workflow"
        title="How The"
        titleItalic="Magic Happens"
        subtitle="A calm, transparent four-step collaboration designed to bring your reference or concept to life with precision."
      />
      <Process hideHeader />
      <section className="py-20 sm:py-24 bg-[#191917] border-b border-[#F2EFE6]/12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-8">
          {POLICIES.map((p) => (
            <div key={p.title} className="bg-[#111110] border border-[#F2EFE6]/12 p-8">
              <div className="w-10 h-10 border border-[#F2EFE6]/12 bg-[#191917] flex items-center justify-center text-[#C85A32] mb-6">
                <p.icon size={18} strokeWidth={1.5} />
              </div>
              <h3 className="font-display text-2xl text-[#F2EFE6] mb-3">{p.title}</h3>
              <p className="text-sm text-[#A6A39A] font-light leading-relaxed">{p.body}</p>
            </div>
          ))}
        </div>
      </section>
      <FAQ />
      <CommissionCTA />
    </SiteLayout>
  );
}
