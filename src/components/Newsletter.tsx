import { motion } from 'motion/react';
import { FormEvent, useState } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';

export default function Newsletter() {
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStatus('sending');
    setErrorMessage(null);
    const form = e.currentTarget;
    const formData = new FormData(form);
    const email = formData.get('email') as string;

    try {
      await setDoc(
        doc(db, 'subscribers', email.toLowerCase()),
        {
          email: email,
          createdAt: Date.now(),
          status: 'active',
        },
        { merge: true }
      );
      setStatus('success');
      form.reset();
    } catch (err: any) {
      console.error('Firebase save subscriber failed:', err);
      setErrorMessage(err.message || 'Failed to subscribe. Please try again.');
      setStatus('error');
    }

    setTimeout(() => {
      setStatus('idle');
      setErrorMessage(null);
    }, 5000);
  };

  return (
    <section className="py-20 sm:py-28 relative z-10 w-full overflow-hidden bg-[#111110] border-b border-[#F2EFE6]/12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 'some' }}
          transition={{ duration: 0.6 }}
          className="relative overflow-hidden border border-[#F2EFE6]/12 bg-[#191917]"
        >
          <img
            src="/images/newsletter-atelier-texture.jpg"
            alt=""
            aria-hidden="true"
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-[#111110]/72" />

          <div className="relative z-10 px-6 sm:px-12 py-14 sm:py-20 text-center flex flex-col items-center">
            <div className="flex items-center gap-3 mb-5">
              <span className="w-6 h-px bg-[#C85A32]" aria-hidden="true" />
              <span className="text-[11px] font-medium uppercase tracking-[0.24em] text-[#E9E3D5]">
                Studio Dispatch
              </span>
              <span className="w-6 h-px bg-[#C85A32]" aria-hidden="true" />
            </div>

            <h2 className="text-3xl sm:text-5xl font-display font-medium mb-4 text-[#F2EFE6] tracking-[-0.02em]">
              The <span className="italic text-[#E9E3D5]">Collector&apos;s</span> List
            </h2>
            <p className="text-[#A6A39A] max-w-lg mx-auto mb-9 font-light text-sm sm:text-base leading-relaxed">
              Subscribe for exclusive previews of upcoming collections, rare commission openings, and insights from the studio.
            </p>

            <form
              className="w-full max-w-lg flex flex-col sm:flex-row gap-3 items-stretch"
              onSubmit={handleSubmit}
            >
              <input
                type="email"
                name="email"
                placeholder="Enter your email address"
                required
                className="flex-1 bg-[#111110]/90 border border-[#F2EFE6]/12 focus:border-[#C85A32] px-5 py-4 text-[#F2EFE6] placeholder:text-[#A6A39A]/65 focus:outline-none transition-colors text-sm min-w-0"
              />
              <button
                type="submit"
                disabled={status === 'sending'}
                className="px-9 py-4 bg-[#C85A32] hover:bg-[#b24d29] text-[#F2EFE6] text-xs font-semibold uppercase tracking-[0.18em] transition-colors whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
              >
                {status === 'sending' ? 'Joining...' : status === 'success' ? 'Subscribed' : 'Join'}
              </button>
            </form>

            {status === 'success' && (
              <p className="text-[#E9E3D5] text-xs uppercase tracking-[0.16em] mt-4">
                Welcome to the Collector&apos;s List.
              </p>
            )}
            {errorMessage && (
              <p className="text-red-400 text-xs font-medium mt-4">{errorMessage}</p>
            )}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
