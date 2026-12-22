import SiteLayout from '../components/SiteLayout';
import PageHeader from '../components/PageHeader';
import About from '../components/About';
import Testimonials from '../components/Testimonials';
import CommissionCTA from '../components/CommissionCTA';

export default function AboutPage() {
  return (
    <SiteLayout>
      <PageHeader
        eyebrow="The Artist & Studio"
        title="Mastering the"
        titleItalic="Craft"
        subtitle="Built around patience, classical observation, and bespoke storytelling for collectors worldwide."
      />
      <About hideHeader />
      <Testimonials />
      <CommissionCTA />
    </SiteLayout>
  );
}
