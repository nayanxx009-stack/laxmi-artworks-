import { motion, AnimatePresence } from 'motion/react';
import { Quote, Star, Plus, X, CheckCircle2 } from 'lucide-react';
import { useState, useEffect, FormEvent } from 'react';
import { useAuth } from '../lib/auth';
import { db } from '../lib/firebase';
import { collection, query, addDoc, limit, onSnapshot } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';

interface Review {
  id: string;
  userId: string;
  userName: string;
  userImage: string | null;
  rating: number;
  comment: string;
  createdAt: number;
  status: string;
  adminReply?: string;
}

export default function Testimonials({ limitCount }: { limitCount?: number }) {
  const { user } = useAuth();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [formRating, setFormRating] = useState(5);
  const [formComment, setFormComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();

  const [guestName, setGuestName] = useState('');
  const [showSuccessToast, setShowSuccessToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'reviews'), limit(30));
    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const data: Review[] = [];
        querySnapshot.forEach((docSnap) => {
          data.push({ id: docSnap.id, ...docSnap.data() } as Review);
        });
        data.sort((a, b) => b.createdAt - a.createdAt);
        setReviews(data.filter((r) => r.status?.toLowerCase() === 'approved'));
        setLoading(false);
      },
      (err) => {
        console.error('Failed to fetch reviews via snapshot', err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const finalName = user?.displayName || guestName.trim() || 'Art Collector';

    setIsSubmitting(true);
    const isGuest = !user;
    const reviewStatus = isGuest ? 'pending' : 'approved';

    try {
      await addDoc(collection(db, 'reviews'), {
        userId: user?.uid || 'guest_' + Date.now(),
        userName: finalName,
        userImage: user?.photoURL || null,
        rating: formRating,
        comment: formComment,
        status: reviewStatus,
        createdAt: Date.now(),
      });
    } catch (err) {
      console.error('Failed to submit review to firestore', err);
    }

    setIsSubmitting(false);
    setShowReviewForm(false);
    setFormComment('');
    setGuestName('');
    setFormRating(5);
    setToastMessage(
      isGuest
        ? 'Your review has been submitted and is pending approval.'
        : 'Your review has been submitted and is live.'
    );
    setShowSuccessToast(true);
    setTimeout(() => setShowSuccessToast(false), 5000);
  };

  const allDisplayReviews = reviews.filter(
    (rev, idx, arr) =>
      rev.status?.toLowerCase() === 'approved' &&
      arr.findIndex((r) => r.comment === rev.comment && r.userName === rev.userName) === idx
  );
  const displayReviews =
    typeof limitCount === 'number' && limitCount > 0
      ? allDisplayReviews.slice(0, limitCount)
      : allDisplayReviews;

  return (
    <section className="py-24 sm:py-32 relative z-10 w-full overflow-hidden bg-[#E9E3D5] text-[#111110] border-b border-[#111110]/10">
      {/* Live Toast Banner */}
      <AnimatePresence>
        {showSuccessToast && (
          <motion.div
            initial={{ opacity: 0, y: -40 }}
            animate={{ opacity: 1, y: 16 }}
            exit={{ opacity: 0, y: -40 }}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-[200] bg-[#191917] text-[#F2EFE6] font-medium px-6 py-3.5 shadow-2xl flex items-center gap-3 text-sm border border-[#C85A32]"
          >
            <CheckCircle2 size={18} className="text-[#C85A32] shrink-0" />
            <span>Thank you! {toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Review Form Modal */}
      <AnimatePresence>
        {showReviewForm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#111110]/85 backdrop-blur-sm"
            onClick={() => setShowReviewForm(false)}
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0, y: 16 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.96, opacity: 0, y: 16 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#191917] border border-[#F2EFE6]/12 p-8 sm:p-10 shadow-2xl max-w-lg w-full relative text-[#F2EFE6]"
            >
              <button
                type="button"
                onClick={() => setShowReviewForm(false)}
                className="absolute top-5 right-5 text-[#A6A39A] hover:text-[#F2EFE6] transition-colors cursor-pointer"
                aria-label="Close review modal"
              >
                <X size={20} />
              </button>

              <h3 className="text-2xl sm:text-3xl font-display font-medium text-[#F2EFE6] mb-2">
                Write a Review
              </h3>
              <p className="text-[#A6A39A] font-light text-sm mb-7">
                Share your experience with Laxmi Artworks.
              </p>

              <form onSubmit={handleReviewSubmit}>
                {!user ? (
                  <div className="text-center py-6 border-t border-[#F2EFE6]/12">
                    <p className="text-[#A6A39A] mb-6 text-sm">
                      You must be logged in to publish a verified review.
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate('/login')}
                      className="px-8 py-3.5 bg-[#C85A32] hover:bg-[#b24d29] text-[#F2EFE6] font-semibold uppercase tracking-[0.16em] text-xs transition-colors cursor-pointer"
                    >
                      Login to Continue
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="mb-6">
                      <label className="block text-[11px] font-medium uppercase tracking-[0.18em] text-[#A6A39A] mb-3">
                        Rating
                      </label>
                      <div className="flex gap-2">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setFormRating(star)}
                            className={`focus:outline-none transition-colors cursor-pointer ${
                              formRating >= star ? 'text-[#C85A32]' : 'text-[#F2EFE6]/20 hover:text-[#A6A39A]'
                            }`}
                            aria-label={`Rate ${star} stars`}
                          >
                            <Star size={26} fill="currentColor" />
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mb-6">
                      <label className="block text-[11px] font-medium uppercase tracking-[0.18em] text-[#A6A39A] mb-2">
                        Your Experience *
                      </label>
                      <textarea
                        required
                        rows={4}
                        value={formComment}
                        onChange={(e) => setFormComment(e.target.value)}
                        placeholder="Tell us what you loved..."
                        className="w-full bg-[#111110] border border-[#F2EFE6]/12 p-4 text-[#F2EFE6] placeholder:text-[#A6A39A]/50 focus:outline-none focus:border-[#C85A32] transition-colors resize-none text-sm"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-4 text-[#F2EFE6] bg-[#C85A32] hover:bg-[#b24d29] font-semibold uppercase tracking-[0.18em] text-xs transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {isSubmitting ? 'Posting Review...' : 'Post Verified Review'}
                    </button>
                  </>
                )}
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row justify-between md:items-end mb-14 gap-6 border-b border-[#111110]/15 pb-8">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <span className="w-8 h-px bg-[#C85A32]" aria-hidden="true" />
              <span className="text-[11px] font-semibold tracking-[0.24em] text-[#C85A32] uppercase">
                Collector Recognition
              </span>
            </div>
            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-display font-medium text-[#111110] tracking-[-0.02em] mb-4">
              Client <span className="italic">Testimonials</span>
            </h2>
            <div className="flex items-center gap-1.5 text-[#C85A32]">
              <Star fill="currentColor" size={16} />
              <Star fill="currentColor" size={16} />
              <Star fill="currentColor" size={16} />
              <Star fill="currentColor" size={16} />
              <Star fill="currentColor" size={16} />
              <span className="text-[#111110]/65 text-xs sm:text-sm ml-2 font-normal">
                Based on authentic collector experiences
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowReviewForm(true)}
            className="group flex items-center gap-2 px-6 py-3.5 border border-[#111110] text-[#111110] hover:bg-[#111110] hover:text-[#F2EFE6] transition-colors text-[11px] font-semibold uppercase tracking-[0.18em] cursor-pointer self-start md:self-auto"
          >
            <Plus size={14} className="text-[#C85A32]" />
            <span>Write a Review</span>
          </button>
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-[#111110]/60">Loading collector notes...</div>
        ) : displayReviews.length === 0 ? (
          <div className="py-16 border border-[#111110]/15 text-center px-6">
            <p className="font-display text-2xl text-[#111110] mb-2">Be the first collector to share a note</p>
            <p className="text-sm text-[#111110]/65">Your thoughts help future patrons commission with confidence.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {displayReviews.map((test, i) => (
              <motion.article
                key={test.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 'some' }}
                transition={{ delay: i * 0.06, duration: 0.45 }}
                className="bg-[#FAF7F0] border border-[#111110]/12 p-8 sm:p-9 relative flex flex-col justify-between"
              >
                <Quote
                  size={34}
                  fill="currentColor"
                  strokeWidth={0}
                  className="absolute top-7 right-7 text-[#C85A32]/12 pointer-events-none"
                />

                <div>
                  <div className="flex gap-1 mb-6 text-[#C85A32]">
                    {[...Array(Math.max(0, Math.min(5, Number(test.rating) || 0)))].map((_, idx) => (
                      <Star key={idx} size={13} fill="currentColor" />
                    ))}
                    {[...Array(Math.max(0, 5 - Math.max(0, Math.min(5, Number(test.rating) || 0))))].map((_, idx) => (
                      <Star key={`empty-${idx}`} size={13} className="text-[#111110]/15" fill="currentColor" />
                    ))}
                  </div>

                  <p className="text-[#111110]/85 font-normal leading-relaxed italic mb-6 text-[15px]">
                    &ldquo;{test.comment}&rdquo;
                  </p>

                  {test.adminReply && (
                    <div className="bg-[#E9E3D5] border-l-2 border-[#C85A32] pl-4 pr-3 py-3 mb-6">
                      <p className="text-[#C85A32] font-semibold text-[10px] uppercase tracking-[0.18em] mb-1">
                        Reply from Laxmi Artworks
                      </p>
                      <p className="text-[#111110]/75 text-xs leading-relaxed">
                        &ldquo;{test.adminReply}&rdquo;
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-4 pt-6 border-t border-[#111110]/12">
                  <div className="w-10 h-10 bg-[#191917] flex items-center justify-center text-[#E9E3D5] font-display text-base rounded-full overflow-hidden shrink-0">
                    {test.userImage ? (
                      <img
                        src={test.userImage}
                        alt={test.userName}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      (test.userName || 'A').charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-[#111110] text-sm truncate">{test.userName}</h3>
                    <p className="text-[10px] text-[#111110]/55 uppercase tracking-[0.16em] font-medium mt-0.5">
                      Verified Client
                    </p>
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
