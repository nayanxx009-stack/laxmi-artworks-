import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';

export type AuthTransitionSource = 'email' | 'google';

export interface StartAuthTransitionOptions {
  cx: number;
  cy: number;
  startRadius: number;
  maxRadius: number;
  source: AuthTransitionSource;
  targetPath: string;
  reducedMotion: boolean;
}

interface TransitionState extends StartAuthTransitionOptions {
  phase: 'expanding' | 'fading';
  id: number;
}

interface AuthTransitionContextValue {
  startAuthTransition: (options: StartAuthTransitionOptions) => void;
}

const AuthTransitionContext = createContext<AuthTransitionContextValue | null>(null);

export function useAuthTransition() {
  const ctx = useContext(AuthTransitionContext);
  if (!ctx) {
    throw new Error('useAuthTransition must be used within AuthTransitionProvider');
  }
  return ctx;
}

/**
 * Persistent full-viewport transition overlay mounted above <Routes>.
 * Because it never unmounts when the route changes from /login to /, the
 * expanding circle, centered wordmark, and final dissolve play as one
 * continuous animation with zero handoff, color jump, or blink.
 */
export function AuthTransitionProvider({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const [transition, setTransition] = useState<TransitionState | null>(null);
  const timersRef = useRef<number[]>([]);
  const seqRef = useRef(0);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, [clearTimers]);

  const startAuthTransition = useCallback(
    (options: StartAuthTransitionOptions) => {
      clearTimers();
      seqRef.current += 1;
      const currentId = seqRef.current;

      setTransition({
        ...options,
        phase: 'expanding',
        id: currentId,
      });

      const schedule = (fn: () => void, ms: number) => {
        const timerId = window.setTimeout(fn, ms);
        timersRef.current.push(timerId);
      };

      if (options.reducedMotion) {
        schedule(() => {
          navigate(options.targetPath, { replace: true });
        }, 180);
        schedule(() => {
          setTransition((prev) =>
            prev && prev.id === currentId ? { ...prev, phase: 'fading' } : prev
          );
        }, 340);
        schedule(() => {
          setTransition((prev) => (prev && prev.id === currentId ? null : prev));
        }, 620);
        return;
      }

      // Navigate silently underneath while the single overlay is 100% opaque
      // and holds the centered wordmark (circle finishes expanding at 1350ms).
      schedule(() => {
        navigate(options.targetPath, { replace: true });
      }, 1700);

      // Give React and the browser ~280ms to mount HomePage, scroll to top,
      // and paint the Hero cleanly behind the curtain before dissolving out.
      schedule(() => {
        setTransition((prev) =>
          prev && prev.id === currentId ? { ...prev, phase: 'fading' } : prev
        );
      }, 1980);

      // Remove overlay only after the 700ms dissolve has completely finished.
      schedule(() => {
        setTransition((prev) => (prev && prev.id === currentId ? null : prev));
      }, 2740);
    },
    [clearTimers, navigate]
  );

  return (
    <AuthTransitionContext.Provider value={{ startAuthTransition }}>
      {children}
      {typeof document !== 'undefined' &&
        transition &&
        createPortal(
          <motion.div
            key={transition.id}
            aria-hidden="true"
            initial={
              transition.reducedMotion
                ? { opacity: 0 }
                : { opacity: 1, scale: 1 }
            }
            animate={
              transition.phase === 'fading'
                ? { opacity: 0, scale: transition.reducedMotion ? 1 : 1.02 }
                : { opacity: 1, scale: 1 }
            }
            transition={{
              duration:
                transition.phase === 'fading'
                  ? transition.reducedMotion
                    ? 0.24
                    : 0.7
                  : transition.reducedMotion
                    ? 0.16
                    : 0.01,
              ease: [0.22, 1, 0.36, 1],
            }}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 99999,
              pointerEvents: 'none',
              transformOrigin: 'center center',
              willChange: 'opacity, transform',
            }}
          >
            {transition.reducedMotion ? (
              <div className="fixed inset-0 bg-[#111110]" />
            ) : (
              <>
                {/* Razor-sharp full-viewport circle expand via clip-path (no scaled texture flicker) */}
                <motion.div
                  initial={{
                    clipPath: `circle(${transition.startRadius}px at ${transition.cx}px ${transition.cy}px)`,
                  }}
                  animate={{
                    clipPath: `circle(${transition.maxRadius}px at ${transition.cx}px ${transition.cy}px)`,
                  }}
                  transition={{
                    duration: 1.35,
                    ease: [0.65, 0, 0.35, 1],
                  }}
                  style={{
                    position: 'fixed',
                    inset: 0,
                    background:
                      transition.source === 'email'
                        ? `radial-gradient(circle at ${transition.cx}px ${transition.cy}px, #C75A32 0%, #B44D28 55%, #8C381C 100%)`
                        : `radial-gradient(circle at ${transition.cx}px ${transition.cy}px, #F1EBDD 0%, #D8D0BD 28%, #1C1B18 72%, #111110 100%)`,
                    willChange: 'clip-path',
                  }}
                />

                {/* Vector-crisp SVG ring echo that dissolves cleanly before route swap */}
                <svg
                  className="fixed inset-0 w-full h-full pointer-events-none"
                  aria-hidden="true"
                >
                  <motion.circle
                    cx={transition.cx}
                    cy={transition.cy}
                    fill="none"
                    stroke="rgba(241, 235, 221, 0.52)"
                    strokeWidth="1.25"
                    initial={{ r: transition.startRadius, opacity: 0.6 }}
                    animate={{ r: transition.maxRadius * 0.72, opacity: 0 }}
                    transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
                  />
                </svg>

                {/* Smooth obsidian settle veil for effortless tonal harmony with HomePage */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: transition.source === 'google' ? 0.94 : 0.42 }}
                  transition={{ duration: 0.85, delay: 0.48, ease: [0.22, 1, 0.36, 1] }}
                  className="fixed inset-0 bg-[#111110]"
                />

                {/* Single continuous brand wordmark that fades away with the overlay itself */}
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ duration: 0.65, delay: 0.52, ease: [0.22, 1, 0.36, 1] }}
                  className="fixed inset-0 flex flex-col items-center justify-center text-center px-6"
                >
                  <p className="font-display text-3xl sm:text-4xl tracking-[0.04em] text-[#F1EBDD]">
                    Laxmi <span className="italic text-[#D8D0BD]">Artworks</span>
                  </p>
                  <span className="w-10 h-px bg-[#F1EBDD]/50 my-3.5" />
                  <p className="text-[10px] uppercase tracking-[0.28em] text-[#F1EBDD]/80 font-medium">
                    Entering Studio
                  </p>
                </motion.div>
              </>
            )}
          </motion.div>,
          document.body
        )}
    </AuthTransitionContext.Provider>
  );
}
