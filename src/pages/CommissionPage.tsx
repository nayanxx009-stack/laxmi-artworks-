import SiteLayout from '../components/SiteLayout';
import PageHeader from '../components/PageHeader';
import Contact from '../components/Contact';
import { ShieldCheck, Image as ImageIcon, PackageCheck } from 'lucide-react';

const HIGHLIGHTS = [
  {
    icon: ImageIcon,
    label: 'Optional Reference Upload',
    detail: 'Share a JPG, PNG, or WEBP reference photo securely with your brief.',
  },
  {
    icon: ShieldCheck,
    label: '₹1 Priority Slot Advance',
    detail: 'Only a ₹1 UPI booking advance secures your spot in the studio queue.',
  },
  {
    icon: PackageCheck,
    label: 'Pay Balance After Delivery',
    detail: 'Settle the remaining amount safely once your artwork is completed.',
  },
];

export default function CommissionPage() {
  return (
    <SiteLayout>
      <PageHeader
        eyebrow="Bespoke Commission Studio"
        title="Commission"
        titleItalic="Artwork"
        subtitle="Provide your artwork specifications, preferred dimensions, and optional reference photograph to reserve your studio slot."
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-6 border-t border-[#F2EFE6]/12">
          {HIGHLIGHTS.map((item) => (
            <div key={item.label} className="flex items-start gap-3.5">
              <item.icon size={17} strokeWidth={1.6} className="text-[#C85A32] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#E9E3D5]">
                  {item.label}
                </p>
                <p className="text-xs text-[#A6A39A] font-light mt-1 leading-relaxed">
                  {item.detail}
                </p>
              </div>
            </div>
          ))}
        </div>
      </PageHeader>
      <Contact />
    </SiteLayout>
  );
}
