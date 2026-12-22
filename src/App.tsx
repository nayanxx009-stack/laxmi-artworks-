import TopBanner from "./components/TopBanner";
import Navbar from "./components/Navbar";
import Hero from "./components/Hero";
import About from "./components/About";
import Services from "./components/Services";
import Process from "./components/Process";
import Gallery from "./components/Gallery";
import Testimonials from "./components/Testimonials";
import FAQ from "./components/FAQ";
import Newsletter from "./components/Newsletter";
import Contact from "./components/Contact";
import Footer from "./components/Footer";
import FloatingWidgets from "./components/FloatingWidgets";
import LiveChat from "./components/LiveChat";
import AdminPanel from "./components/AdminPanel";
import GlobalPopup from "./components/GlobalPopup";
import NotificationBanner from "./components/NotificationBanner";
import ForegroundToast from "./components/ForegroundToast";
import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage";
import { Routes, Route } from "react-router-dom";
import { ProtectedRoute } from "./lib/auth";

export default function App() {
  return (
    <>
      <NotificationBanner />
      <ForegroundToast />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/auth" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route 
          path="/secret-admin" 
          element={
            <AdminPanel />
          } 
        />
        <Route path="/" element={
          <div className="bg-[#111111] text-[#F5F2EC] min-h-screen font-sans selection:bg-[#D9541E]/35 selection:text-[#F5F2EC] overflow-x-hidden">
            <GlobalPopup />
            <FloatingWidgets />
            <LiveChat />
            <TopBanner />
            <Navbar />
            <main>
              <Hero />
              <Gallery />
              <Services />
              <Process />
              <About />
              <Testimonials />
              <FAQ />
              <Newsletter />
              <Contact />
            </main>
            <Footer />
          </div>
        } />
      </Routes>
    </>
  );
}
