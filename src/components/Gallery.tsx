import { motion, AnimatePresence } from 'motion/react';
import { useState, useEffect } from 'react';
import { Expand, Loader2, X, ImageOff, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { collection, onSnapshot, orderBy, query, limit } from 'firebase/firestore';
import { db } from '../lib/firebase';

interface GalleryItem {
  id: string;
  title?: string;
  cat?: string;
  img?: string;
  createdAt?: number;
}

interface GalleryProps {
  previewLimit?: number;
  hideHeader?: boolean;
}

export default function Gallery({ previewLimit, hideHeader = false }: GalleryProps) {
  const [filter, setFilter] = useState('All');
  const [selectedItem, setSelectedItem] = useState<GalleryItem | null>(null);
  const [brokenIds, setBrokenIds] = useState<Record<string, boolean>>({});
  const categories = ['All', 'Fine Art', 'Sketches', 'Anime', 'Digital'];

  const [items, setItems] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'gallery'), orderBy('createdAt', 'desc'), limit(60));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        if (snap.empty) {
          setItems([]);
        } else {
          setItems(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GalleryItem, 'id'>) })));
        }
        setLoading(false);
      },
      (err) => {
        if (err.code !== 'unavailable' && !err.message?.includes('offline')) {
          console.error('Error fetching gallery:', err);
        }
        setItems([]);
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!selectedItem) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedItem(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [selectedItem]);

  const isPreview = typeof previewLimit === 'number' && previewLimit > 0;
  const filteredItems = filter === 'All' ? items : items.filter((item) => item.cat === filter);
  const displayedItems = isPreview ? filteredItems.slice(0, previewLimit) : filteredItems;

  return (
    <section
      id="gallery"
      className={`${
        hideHeader ? 'py-16 sm:py-24' : 'py-24 sm:py-32'
      } relative z-10 w-full overflow-hidden bg-[#111110] border-b border-[#F2EFE6]/12`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Editorial Header & Filter Row */}
        {!hideHeader ? (
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-10 mb-14 pb-8 border-b border-[#F2EFE6]/12">
            <div>
              <div className="flex items-center gap-3 mb-4">
                <span className="w-8 h-px bg-[#C85A32]" aria-hidden="true" />
                <span className="text-[11px] font-medium tracking-[0.24em] text-[#C85A32] uppercase">
                  Exhibition Archive
                </span>
              </div>
              <h2 className="text-4xl sm:text-5xl lg:text-6xl font-display font-medium text-[#F2EFE6] tracking-[-0.02em]">
                Selected <span className="italic text-[#E9E3D5]">Masterpieces</span>
              </h2>
            </div>

            {isPreview ? (
              <Link
                to="/portfolio"
                className="group inline-flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E9E3D5] hover:text-[#C85A32] transition-colors self-start lg:self-auto pb-1 border-b border-[#F2EFE6]/12 hover:border-[#C85A32]"
              >
                <span>View Full Portfolio</span>
                <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
              </Link>
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 'some' }}
                className="flex flex-wrap items-center gap-2 sm:gap-6"
                role="tablist"
                aria-label="Filter artworks by category"
              >
                {categories.map((cat) => {
                  const active = filter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setFilter(cat)}
                      className={`relative pb-2 text-xs uppercase tracking-[0.18em] font-medium transition-colors cursor-pointer whitespace-nowrap px-1 ${
                        active ? 'text-[#F2EFE6]' : 'text-[#A6A39A] hover:text-[#E9E3D5]'
                      }`}
                    >
                      {cat}
                      {active && (
                        <motion.span
                          layoutId="gallery-active-underline"
                          className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#C85A32]"
                          transition={{ duration: 0.25 }}
                        />
                      )}
                    </button>
                  );
                })}
              </motion.div>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-4 sm:gap-8 mb-12 pb-6 border-b border-[#F2EFE6]/12" role="tablist" aria-label="Filter artworks by category">
            {categories.map((cat) => {
              const active = filter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(cat)}
                  className={`relative pb-2 text-xs uppercase tracking-[0.18em] font-medium transition-colors cursor-pointer whitespace-nowrap px-1 ${
                    active ? 'text-[#F2EFE6]' : 'text-[#A6A39A] hover:text-[#E9E3D5]'
                  }`}
                >
                  {cat}
                  {active && (
                    <motion.span
                      layoutId="portfolio-page-underline"
                      className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#C85A32]"
                      transition={{ duration: 0.25 }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Gallery Grid */}
        {loading ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3 text-[#A6A39A]">
            <Loader2 className="w-7 h-7 animate-spin text-[#C85A32]" />
            <span className="text-xs uppercase tracking-[0.2em]">Curating Exhibition...</span>
          </div>
        ) : displayedItems.length === 0 ? (
          <div className="py-24 border border-[#F2EFE6]/12 bg-[#191917] text-center px-6">
            <p className="font-display text-2xl text-[#E9E3D5] mb-2">No artworks in this collection yet</p>
            <p className="text-sm text-[#A6A39A] font-light">
              Select another category or explore the full studio archive.
            </p>
          </div>
        ) : (
          <motion.div
            layout
            className={`grid grid-cols-1 sm:grid-cols-2 ${
              isPreview ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
            } gap-6 lg:gap-8`}
          >
            <AnimatePresence mode="popLayout">
              {displayedItems.map((item, index) => {
                const isWideFeature =
                  !isPreview && filter === 'All' && index === 0 && displayedItems.length >= 4;
                const isBroken = !item.img || brokenIds[item.id];
                return (
                  <motion.article
                    key={item.id}
                    layout
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.35 }}
                    className={`group cursor-pointer flex flex-col ${
                      isWideFeature ? 'sm:col-span-2 lg:col-span-2' : ''
                    }`}
                    onClick={() => !isBroken && setSelectedItem(item)}
                  >
                    <div
                      className={`relative overflow-hidden bg-[#191917] border border-[#F2EFE6]/12 group-hover:border-[#C85A32]/70 transition-colors duration-300 ${
                        isWideFeature ? 'aspect-[16/10]' : 'aspect-[4/5]'
                      }`}
                    >
                      {isBroken ? (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#A6A39A] p-6">
                          <ImageOff size={28} strokeWidth={1.25} className="text-[#A6A39A]/60" />
                          <span className="font-display text-lg text-[#E9E3D5] text-center">
                            {item.title || 'Artwork'}
                          </span>
                        </div>
                      ) : (
                        <img
                          src={item.img}
                          alt={item.title || 'Laxmi Artworks piece'}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          onError={() => setBrokenIds((prev) => ({ ...prev, [item.id]: true }))}
                          className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                        />
                      )}

                      {!isBroken && (
                        <div className="absolute inset-0 bg-[#111110]/0 group-hover:bg-[#111110]/25 transition-colors duration-300 flex items-center justify-center">
                          <span className="w-11 h-11 bg-[#111110]/90 border border-[#E9E3D5]/30 text-[#F2EFE6] flex items-center justify-center opacity-0 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0 transition-all duration-300">
                            <Expand size={17} strokeWidth={1.5} />
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-baseline justify-between gap-4 pt-4 pb-2 border-b border-[#F2EFE6]/12/70">
                      <h3 className="text-lg font-display font-medium text-[#F2EFE6] group-hover:text-[#E9E3D5] transition-colors truncate">
                        {item.title || 'Untitled Work'}
                      </h3>
                      <span className="text-[11px] uppercase tracking-[0.18em] text-[#C85A32] shrink-0">
                        {item.cat || 'Fine Art'}
                      </span>
                    </div>
                  </motion.article>
                );
              })}
            </AnimatePresence>
          </motion.div>
        )}

        {isPreview && items.length > (previewLimit || 0) && (
          <div className="mt-12 text-center sm:hidden">
            <Link
              to="/portfolio"
              className="inline-flex items-center gap-2 px-7 py-3.5 border border-[#F2EFE6]/12 text-[#E9E3D5] text-[11px] font-semibold uppercase tracking-[0.2em]"
            >
              <span>View Full Portfolio</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        )}
      </div>

      {/* High-Contrast Editorial Lightbox */}
      <AnimatePresence>
        {selectedItem && selectedItem.img && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedItem(null)}
            className="fixed inset-0 z-[100] bg-[#111110]/96 backdrop-blur-md flex flex-col items-center justify-center p-4 sm:p-8 cursor-zoom-out"
            role="dialog"
            aria-modal="true"
            aria-label={selectedItem.title || 'Expanded artwork view'}
          >
            <button
              type="button"
              className="absolute top-5 right-5 sm:top-8 sm:right-8 text-[#F2EFE6] hover:text-[#C85A32] bg-[#191917] px-4 py-2 border border-[#F2EFE6]/12 hover:border-[#C85A32] transition-colors flex items-center gap-2 text-xs uppercase tracking-[0.16em] cursor-pointer"
              onClick={() => setSelectedItem(null)}
            >
              <span>Close</span>
              <X size={16} />
            </button>

            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="max-w-5xl w-full flex flex-col items-center cursor-default"
            >
              <img
                src={selectedItem.img}
                alt={selectedItem.title || 'Expanded artwork'}
                referrerPolicy="no-referrer"
                className="max-w-full max-h-[78vh] object-contain border border-[#F2EFE6]/12 bg-[#191917]"
              />
              <div className="mt-5 flex flex-wrap items-center justify-center gap-4 text-center">
                <h4 className="font-display text-xl sm:text-2xl text-[#F2EFE6]">
                  {selectedItem.title || 'Untitled Work'}
                </h4>
                <span className="w-1 h-1 rounded-full bg-[#C85A32]" aria-hidden="true" />
                <span className="text-xs uppercase tracking-[0.2em] text-[#A6A39A]">
                  {selectedItem.cat || 'Fine Art'}
                </span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
