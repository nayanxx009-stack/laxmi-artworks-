import SiteLayout from '../components/SiteLayout';
import Hero from '../components/Hero';
import Gallery from '../components/Gallery';
import About from '../components/About';
import Services from '../components/Services';
import Process from '../components/Process';
import Testimonials from '../components/Testimonials';
import FAQ from '../components/FAQ';
import CommissionCTA from '../components/CommissionCTA';

export default function HomePage() {
  return (
    <SiteLayout>
      <Hero />
      <Gallery previewLimit={4} />
      <About compact />
      <Services compact />
      <Process compact />
      <Testimonials limitCount={3} />
      <FAQ />
      <CommissionCTA />
    </SiteLayout>
  );
}
