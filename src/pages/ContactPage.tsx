import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail, MessageCircle, MessageSquare, ArrowRight, Clock } from 'lucide-react';
import SiteLayout from '../components/SiteLayout';
import PageHeader from '../components/PageHeader';
import Newsletter from '../components/Newsletter';

export default function ContactPage() {
  return (
    <SiteLayout>
      <PageHeader
        eyebrow="Studio Contact"
        title="Get in"
        titleItalic="Touch"
        subtitle="Reach the studio directly for general inquiries, exhibition collaborations, or questions about an active commission."
      />

      <section className="py-16 sm:py-24 bg-[#111110] border-b border-[#F2EFE6]/12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Primary Contact Directory */}
          <div className="lg:col-span-7 divide-y divide-[#F2EFE6]/12 border-t border-b border-[#F2EFE6]/12">
            <div className="py-7 flex items-start gap-5">
              <MapPin size={20} strokeWidth={1.6} className="text-[#C85A32] mt-1 shrink-0" />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E9E3D5] mb-1.5">
                  Studio Address
                </p>
                <p className="text-base text-[#A6A39A] font-light leading-relaxed">
                  Gelapukhuri Road, Chandmari Tiniali
                </p>
              </div>
            </div>

            <a href="tel:+917086358990" className="py-7 flex items-start gap-5 group">
              <Phone size={20} strokeWidth={1.6} className="text-[#C85A32] mt-1 shrink-0" />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E9E3D5] mb-1.5 group-hover:text-[#C85A32] transition-colors">
                  Phone Line
                </p>
                <p className="text-base text-[#A6A39A] font-light tabular-nums">+91 7086358990</p>
              </div>
            </a>

            <a href="mailto:gargsubhalaxmi@gmail.com" className="py-7 flex items-start gap-5 group">
              <Mail size={20} strokeWidth={1.6} className="text-[#C85A32] mt-1 shrink-0" />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E9E3D5] mb-1.5 group-hover:text-[#C85A32] transition-colors">
                  Studio Email
                </p>
                <p className="text-base text-[#A6A39A] font-light break-all">gargsubhalaxmi@gmail.com</p>
              </div>
            </a>

            <div className="py-7 flex items-start gap-5">
              <Clock size={20} strokeWidth={1.6} className="text-[#C85A32] mt-1 shrink-0" />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E9E3D5] mb-1.5">
                  Response Window
                </p>
                <p className="text-base text-[#A6A39A] font-light">
                  Monday – Saturday, 10:00 AM – 7:00 PM IST
                </p>
              </div>
            </div>
          </div>

          {/* Direct Actions Panel */}
          <div className="lg:col-span-5 bg-[#191917] border border-[#F2EFE6]/12 p-8 sm:p-10 space-y-6">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C85A32] mb-3">
                Direct Channels
              </p>
              <h2 className="font-display text-3xl text-[#F2EFE6] leading-tight">
                Start a conversation with the studio.
              </h2>
            </div>

            <div className="space-y-3">
              <Link
                to="/commission"
                className="w-full py-4 px-6 bg-[#C85A32] hover:bg-[#b24d29] text-[#F2EFE6] text-xs font-semibold uppercase tracking-[0.18em] flex items-center justify-center gap-2.5 transition-colors"
              >
                <span>Commission Artwork</span>
                <ArrowRight size={15} />
              </Link>

              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event('open-live-chat'))}
                className="w-full py-3.5 px-6 bg-[#111110] border border-[#F2EFE6]/12 hover:border-[#C85A32] text-[#E9E3D5] text-xs font-semibold uppercase tracking-[0.16em] flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
              >
                <MessageSquare size={15} className="text-[#C85A32]" />
                <span>Open Studio Live Chat</span>
              </button>

              <a
                href="https://wa.me/917086358990"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3.5 px-6 bg-[#111110] border border-[#F2EFE6]/12 hover:border-[#C85A32] text-[#E9E3D5] text-xs font-semibold uppercase tracking-[0.16em] flex items-center justify-center gap-2.5 transition-colors"
              >
                <MessageCircle size={15} className="text-[#C85A32]" />
                <span>Chat on WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Studio Policies */}
      <section id="policies" className="py-16 sm:py-20 bg-[#191917] border-b border-[#F2EFE6]/12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-10">
          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C85A32] mb-3">
              Privacy Policy
            </h3>
            <p className="text-sm text-[#A6A39A] font-light leading-relaxed">
              Reference photos, phone numbers, and email addresses are used strictly to execute your commission, issue invoices, and coordinate delivery. We never sell or share client data.
            </p>
          </div>
          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C85A32] mb-3">
              Terms of Service
            </h3>
            <p className="text-sm text-[#A6A39A] font-light leading-relaxed">
              Commissions are scheduled upon booking advance verification. Minor revisions are offered during the concept sketch and approval stages prior to dispatch.
            </p>
          </div>
          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C85A32] mb-3">
              Refund Policy
            </h3>
            <p className="text-sm text-[#A6A39A] font-light leading-relaxed">
              Because every artwork is custom-made by hand, completed commissions are non-refundable. If an artwork arrives damaged in transit, please contact us within 48 hours for resolution.
            </p>
          </div>
        </div>
      </section>

      <Newsletter />
    </SiteLayout>
  );
}
