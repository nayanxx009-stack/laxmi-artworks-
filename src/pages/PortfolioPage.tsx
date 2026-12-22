import SiteLayout from '../components/SiteLayout';
import PageHeader from '../components/PageHeader';
import Gallery from '../components/Gallery';
import CommissionCTA from '../components/CommissionCTA';

export default function PortfolioPage() {
  return (
    <SiteLayout>
      <PageHeader
        eyebrow="Exhibition Archive"
        title="Selected"
        titleItalic="Masterpieces"
        subtitle="Explore original commissions across charcoal sketches, portraits, anime art, digital illustrations, and bespoke canvas paintings."
      />
      <Gallery hideHeader />
      <CommissionCTA
        eyebrow="Inspired by a piece?"
        heading="Commission your own"
        headingItalic="signature work."
      />
    </SiteLayout>
  );
}
