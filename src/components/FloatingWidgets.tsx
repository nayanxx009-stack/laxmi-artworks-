import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowUp } from 'lucide-react';

export default function FloatingWidgets() {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsVisible(window.scrollY > 320);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="fixed bottom-6 right-6 z-[90] flex flex-col gap-4 pointer-events-none">
      <AnimatePresence>
        {isVisible && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 14 }}
            onClick={scrollToTop}
            className="w-11 h-11 bg-[#191917] border border-[#F2EFE6]/12 flex items-center justify-center text-[#E9E3D5] hover:text-[#F2EFE6] hover:border-[#C85A32] hover:bg-[#C85A32] transition-colors shadow-xl pointer-events-auto cursor-pointer"
            aria-label="Scroll to top"
          >
            <ArrowUp size={18} strokeWidth={1.6} />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
