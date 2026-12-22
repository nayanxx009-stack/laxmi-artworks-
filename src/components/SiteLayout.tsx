import { ReactNode } from 'react';
import TopBanner from './TopBanner';
import Navbar from './Navbar';
import Footer from './Footer';
import GlobalPopup from './GlobalPopup';
import FloatingWidgets from './FloatingWidgets';
import LiveChat from './LiveChat';

interface SiteLayoutProps {
  children: ReactNode;
  hideTopBanner?: boolean;
}

export default function SiteLayout({ children, hideTopBanner = false }: SiteLayoutProps) {
  return (
    <div className="min-h-screen bg-[#111110] text-[#F2EFE6] flex flex-col overflow-x-hidden">
      {!hideTopBanner && <TopBanner />}
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
      <GlobalPopup />
      <FloatingWidgets />
      <LiveChat />
    </div>
  );
}
