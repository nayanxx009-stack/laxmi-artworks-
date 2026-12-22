import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Copy, Home } from 'lucide-react';

interface OrderSuccessCelebrationProps {
  orderId: string;
  amountPaid?: number | string;
  onClose?: () => void;
}

// Luxury editorial celebration palette: burnt orange, warm ivory, champagne gold, subtle white
const LUXURY_CONFETTI_COLORS = [
  '#C85A32', // Burnt Orange
  '#D87049', // Warm Terracotta
  '#C6A46A', // Champagne Gold
  '#DFC48F', // Pale Gold Foil
  '#F2EBDD', // Warm Ivory
  '#E9E3D5', // Soft Cream
  '#FAF8F4', // Subtle Pearl White
];

type ParticleShape = 'rect' | 'square' | 'strip' | 'diamond';

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  terminalVy: number;
  gravity: number;
  drag: number;
  width: number;
  height: number;
  color: string;
  shape: ParticleShape;
  depth: number;
  rotationX: number;
  rotationY: number;
  rotationZ: number;
  rotSpeedX: number;
  rotSpeedY: number;
  rotSpeedZ: number;
  wobble: number;
  wobbleSpeed: number;
  wobbleAmp: number;
  isMetallic: boolean;
  opacity: number;
}

const CELEBRATED_STORAGE_PREFIX = 'laxmi_order_celebrated_';
const CONFETTI_START_DELAY_MS = 2200; // Immediately after heading reveals (1.5s–2.2s)
const CONFETTI_FALL_DURATION_MS = 4000; // 2.2s -> ~6.2s total window

function hasOrderCelebrated(orderId: string): boolean {
  if (!orderId || typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(`${CELEBRATED_STORAGE_PREFIX}${orderId}`) === '1';
  } catch {
    return false;
  }
}

function markOrderCelebrated(orderId: string): void {
  if (!orderId || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${CELEBRATED_STORAGE_PREFIX}${orderId}`, '1');
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

/**
 * Subtle, warm luxury chime synced with the heading & confetti reveal.
 * Fails silently if autoplay is blocked by the browser.
 */
function playSubtleLuxuryChime() {
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;

    const ctx = new AudioContextClass();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.32, now);
    masterGain.connect(ctx.destination);

    // Warm champagne major-9th arpeggio (gentle gallery chime)
    const notes = [392.0, 493.88, 587.33, 739.99, 880.0];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.085;
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      noteGain.gain.setValueAtTime(0.0001, start);
      noteGain.gain.linearRampToValueAtTime(0.075, start + 0.03);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.9);

      osc.connect(noteGain);
      noteGain.connect(masterGain);

      osc.start(start);
      osc.stop(start + 0.95);
    });

    window.setTimeout(() => {
      if (ctx.state !== 'closed') {
        ctx.close().catch(() => {});
      }
    }, 1800);
  } catch {
    // Safe silent fallback
  }
}

function getPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export default function OrderSuccessCelebration({
  orderId,
  amountPaid,
  onClose,
}: OrderSuccessCelebrationProps) {
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [copied, setCopied] = useState(false);

  const [reducedMotion] = useState<boolean>(() => getPrefersReducedMotion());
  const [alreadyCelebrated] = useState<boolean>(() => hasOrderCelebrated(orderId));

  // If reduced motion OR this exact order ID already played its celebration once,
  // display the final serene confirmation state immediately without repeating animations.
  const skipAnimation = reducedMotion || alreadyCelebrated;

  useEffect(() => {
    // Lock background scroll while the full-screen confirmation screen is visible
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, []);

  useEffect(() => {
    if (skipAnimation) return;

    // Persist immediately so refreshing/reopening this confirmed order never repeats the burst
    markOrderCelebrated(orderId);

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let viewWidth = window.innerWidth;
    let viewHeight = window.innerHeight;

    const configureCanvasSize = () => {
      viewWidth = window.innerWidth;
      viewHeight = window.innerHeight;
      canvas.width = Math.floor(viewWidth * dpr);
      canvas.height = Math.floor(viewHeight * dpr);
      canvas.style.width = `${viewWidth}px`;
      canvas.style.height = `${viewHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    configureCanvasSize();
    window.addEventListener('resize', configureCanvasSize);

    let animationFrameId = 0;
    let burstTimerId = 0;

    const startConfettiBurst = () => {
      playSubtleLuxuryChime();

      const particleCount = viewWidth < 640 ? 190 : 280;
      const particles: ConfettiParticle[] = [];
      const shapes: ParticleShape[] = ['rect', 'rect', 'square', 'strip', 'diamond'];

      // Dual symmetrical luxury fan burst + subtle upper center bloom
      const burstOrigins = [
        { x: viewWidth * 0.5, y: viewHeight * 0.36, spread: 2.35, count: Math.floor(particleCount * 0.56) },
        { x: viewWidth * 0.18, y: viewHeight * 0.62, spread: 1.15, count: Math.floor(particleCount * 0.22) },
        { x: viewWidth * 0.82, y: viewHeight * 0.62, spread: 1.15, count: particleCount - Math.floor(particleCount * 0.56) - Math.floor(particleCount * 0.22) },
      ];

      burstOrigins.forEach((origin, originIdx) => {
        for (let i = 0; i < origin.count; i++) {
          let baseAngle = -Math.PI / 2;
          if (originIdx === 1) baseAngle = -Math.PI / 2.6; // Sweeps up-right from left
          if (originIdx === 2) baseAngle = -Math.PI / 1.62; // Sweeps up-left from right

          const angle = baseAngle + (Math.random() - 0.5) * origin.spread;
          const depth = 0.65 + Math.random() * 0.9;
          const scaleFactor = Math.min(Math.max(Math.min(viewWidth, viewHeight) / 760, 0.78), 1.2);
          const speed = (originIdx === 0 ? 7 + Math.random() * 14 : 9 + Math.random() * 13) * scaleFactor;

          const shape = shapes[Math.floor(Math.random() * shapes.length)];
          const color = LUXURY_CONFETTI_COLORS[Math.floor(Math.random() * LUXURY_CONFETTI_COLORS.length)];
          const isMetallic = color === '#C6A46A' || color === '#DFC48F' || color === '#F2EBDD' || Math.random() < 0.35;

          let w = 7;
          let h = 4;
          if (shape === 'rect') {
            w = (6 + Math.random() * 6) * depth;
            h = (3.5 + Math.random() * 3) * depth;
          } else if (shape === 'square') {
            const sz = (4.5 + Math.random() * 4.5) * depth;
            w = sz;
            h = sz;
          } else if (shape === 'strip') {
            w = (2.2 + Math.random() * 2) * depth;
            h = (11 + Math.random() * 9) * depth;
          } else if (shape === 'diamond') {
            const sz = (5 + Math.random() * 4) * depth;
            w = sz;
            h = sz;
          }

          particles.push({
            x: origin.x + (Math.random() - 0.5) * (originIdx === 0 ? 50 : 24),
            y: origin.y + (Math.random() - 0.5) * 24,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - (originIdx === 0 ? 1.5 : 2.5),
            terminalVy: 1.15 + Math.random() * 1.45,
            gravity: 0.16 + Math.random() * 0.11,
            drag: 0.972 - Math.random() * 0.008,
            width: w,
            height: h,
            color,
            shape,
            depth,
            rotationX: Math.random() * Math.PI * 2,
            rotationY: Math.random() * Math.PI * 2,
            rotationZ: Math.random() * Math.PI * 2,
            rotSpeedX: (Math.random() - 0.5) * 0.18,
            rotSpeedY: (Math.random() - 0.5) * 0.2,
            rotSpeedZ: (Math.random() - 0.5) * 0.1,
            wobble: Math.random() * Math.PI * 2,
            wobbleSpeed: 0.03 + Math.random() * 0.045,
            wobbleAmp: 0.55 + Math.random() * 1.25,
            isMetallic,
            opacity: 0.72 + Math.random() * 0.26,
          });
        }
      });

      const burstStart = performance.now();

      const renderFrame = (now: number) => {
        const elapsed = now - burstStart;
        if (elapsed >= CONFETTI_FALL_DURATION_MS) {
          ctx.clearRect(0, 0, viewWidth, viewHeight);
          return;
        }

        ctx.clearRect(0, 0, viewWidth, viewHeight);

        // Smooth fade out during the final 1.25s so particles dissolve gently
        const fadeStart = CONFETTI_FALL_DURATION_MS - 1250;
        const globalFade = elapsed > fadeStart ? Math.max(0, 1 - (elapsed - fadeStart) / 1250) : 1;

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];

          p.vx *= p.drag;
          if (p.vy < 0) {
            p.vy = p.vy * p.drag + p.gravity;
          } else if (p.vy < p.terminalVy) {
            p.vy += p.gravity * 0.38;
          } else {
            p.vy = p.terminalVy + (p.vy - p.terminalVy) * 0.94;
          }

          p.wobble += p.wobbleSpeed;
          p.x += p.vx + Math.sin(p.wobble) * p.wobbleAmp;
          p.y += p.vy;

          p.rotationX += p.rotSpeedX;
          p.rotationY += p.rotSpeedY;
          p.rotationZ += p.rotSpeedZ;

          const scaleX = Math.cos(p.rotationX);
          const scaleY = Math.sin(p.rotationY);

          // Skip particles off-screen below viewport for performance
          if (p.y > viewHeight + 40) continue;

          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotationZ);
          ctx.scale(scaleX, scaleY);
          ctx.globalAlpha = p.opacity * globalFade;
          ctx.fillStyle = p.color;

          if (p.shape === 'diamond') {
            ctx.beginPath();
            ctx.moveTo(0, -p.height * 0.55);
            ctx.lineTo(p.width * 0.55, 0);
            ctx.lineTo(0, p.height * 0.55);
            ctx.lineTo(-p.width * 0.55, 0);
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.fillRect(-p.width * 0.5, -p.height * 0.5, p.width, p.height);
          }

          // Subtle foil sheen on champagne gold & ivory pieces
          if (p.isMetallic && Math.abs(scaleX) > 0.35 && Math.abs(scaleY) > 0.35) {
            ctx.fillStyle = 'rgba(255, 250, 240, 0.38)';
            ctx.fillRect(-p.width * 0.5, -p.height * 0.5, p.width * 0.42, p.height);
          }

          ctx.restore();
        }

        animationFrameId = requestAnimationFrame(renderFrame);
      };

      animationFrameId = requestAnimationFrame(renderFrame);
    };

    burstTimerId = window.setTimeout(startConfettiBurst, CONFETTI_START_DELAY_MS);

    return () => {
      window.clearTimeout(burstTimerId);
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', configureCanvasSize);
      const cCtx = canvas.getContext('2d');
      cCtx?.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [orderId, skipAnimation]);

  const handleCopyOrderId = async () => {
    if (!orderId) return;
    try {
      await navigator.clipboard.writeText(orderId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleBackToHome = () => {
    onClose?.();
    navigate('/');
  };

  const formattedAmount =
    amountPaid !== undefined && amountPaid !== null && amountPaid !== ''
      ? `₹${amountPaid}`
      : null;

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-confirmed-heading"
      initial={skipAnimation ? { opacity: 1 } : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: skipAnimation ? 0 : 0.48, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-[105] bg-[#111110] text-[#F2EBDD] overflow-y-auto overscroll-contain"
    >
      {/* Subtle Ambient Warm Radial Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 34%, rgba(200, 90, 50, 0.14) 0%, rgba(198, 164, 106, 0.06) 28%, rgba(17, 17, 16, 0) 62%)',
        }}
      />

      {/* Lightweight Full-Viewport Confetti Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 w-full h-full pointer-events-none z-[110]"
      />

      {/* Centered Content Container */}
      <div className="relative z-[115] min-h-[100dvh] w-full flex flex-col items-center justify-center px-5 py-10 sm:px-8 sm:py-14">
        <div className="w-full max-w-xl mx-auto flex flex-col items-center text-center">
          {/* Subtle Brand Mark */}
          <motion.p
            initial={skipAnimation ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: skipAnimation ? 0 : 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.32em] text-[#C6A46A] mb-7 sm:mb-9"
          >
            Laxmi Artworks
          </motion.p>

          {/* 0.5s – 1.5s: Large Animated Checkmark */}
          <motion.div
            initial={skipAnimation ? false : { scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5, delay: skipAnimation ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-24 h-24 sm:w-28 sm:h-28 mb-7 sm:mb-9 flex items-center justify-center"
          >
            {/* Soft Champagne/Orange Halo */}
            <motion.div
              aria-hidden="true"
              initial={skipAnimation ? false : { scale: 0.75, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.9, delay: skipAnimation ? 0 : 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-0 rounded-full bg-[#C85A32]/10 blur-xl"
            />

            <svg
              viewBox="0 0 100 100"
              className="w-full h-full relative z-10 overflow-visible"
              aria-hidden="true"
            >
              {/* Faint static base ring */}
              <circle
                cx="50"
                cy="50"
                r="45"
                fill="rgba(25, 25, 23, 0.65)"
                stroke="rgba(198, 164, 106, 0.22)"
                strokeWidth="1.5"
              />
              {/* Animated champagne gold / burnt orange ring */}
              <motion.circle
                cx="50"
                cy="50"
                r="45"
                fill="none"
                stroke="#C6A46A"
                strokeWidth="2"
                strokeLinecap="round"
                initial={skipAnimation ? false : { pathLength: 0, opacity: 0.4 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{
                  duration: skipAnimation ? 0 : 0.65,
                  delay: skipAnimation ? 0 : 0.55,
                  ease: [0.22, 1, 0.36, 1],
                }}
                transform="rotate(-90 50 50)"
              />
              {/* Animated checkmark stroke */}
              <motion.path
                d="M31 51.5 L44 64.5 L69.5 38"
                fill="none"
                stroke="#C85A32"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={skipAnimation ? false : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{
                  duration: skipAnimation ? 0 : 0.45,
                  delay: skipAnimation ? 0 : 1.05,
                  ease: [0.22, 1, 0.36, 1],
                }}
              />
            </svg>
          </motion.div>

          {/* 1.5s – 2.2s: Serif Heading Reveal */}
          <motion.h1
            id="order-confirmed-heading"
            initial={skipAnimation ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: skipAnimation ? 0 : 1.5, ease: [0.22, 1, 0.36, 1] }}
            className="font-display text-3xl sm:text-5xl md:text-[54px] font-medium tracking-[0.04em] leading-[1.08] text-[#F2EBDD]"
          >
            ORDER CONFIRMED!
          </motion.h1>

          {/* Subtitle */}
          <motion.p
            initial={skipAnimation ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: skipAnimation ? 0 : 1.82, ease: [0.22, 1, 0.36, 1] }}
            className="font-display italic text-xl sm:text-2xl text-[#C6A46A] mt-3 sm:mt-4"
          >
            Your artwork journey begins here.
          </motion.p>

          {/* Thin ornamental hairline separator */}
          <motion.div
            aria-hidden="true"
            initial={skipAnimation ? false : { scaleX: 0, opacity: 0 }}
            animate={{ scaleX: 1, opacity: 1 }}
            transition={{ duration: 0.55, delay: skipAnimation ? 0 : 2.0, ease: [0.22, 1, 0.36, 1] }}
            className="w-16 h-px bg-[#C6A46A]/60 my-6 sm:my-7"
          />

          {/* Welcome Message */}
          <motion.p
            initial={skipAnimation ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: skipAnimation ? 0 : 2.08, ease: [0.22, 1, 0.36, 1] }}
            className="text-sm sm:text-base text-[#F2EBDD]/78 font-light leading-relaxed max-w-md mb-8 sm:mb-9"
          >
            Thank you for choosing Laxmi Artworks. We&apos;re delighted to create something special for you.
          </motion.p>

          {/* Clean Premium Order Information Card */}
          <motion.div
            initial={skipAnimation ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: skipAnimation ? 0 : 2.28, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-md bg-[#191917]/90 border border-[#F2EBDD]/12 px-5 py-5 sm:px-7 sm:py-6 mb-7 sm:mb-8 text-left space-y-4 shadow-[0_24px_60px_rgba(0,0,0,0.45)]"
          >
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#F2EBDD]/12">
              <div className="min-w-0">
                <span className="block text-[10px] font-medium uppercase tracking-[0.22em] text-[#C6A46A] mb-1">
                  Order ID
                </span>
                <span className="font-mono text-base sm:text-lg font-semibold text-[#F2EBDD] tracking-[0.04em] break-all">
                  {orderId || 'CONFIRMED'}
                </span>
              </div>
              {orderId && (
                <button
                  type="button"
                  onClick={handleCopyOrderId}
                  className="shrink-0 inline-flex items-center gap-1.5 px-3 min-h-[38px] border border-[#F2EBDD]/15 hover:border-[#C6A46A] text-[10px] uppercase tracking-[0.16em] text-[#F2EBDD]/80 hover:text-[#F2EBDD] transition-colors cursor-pointer"
                  aria-label="Copy Order ID"
                >
                  {copied ? (
                    <>
                      <Check size={12} className="text-[#C6A46A]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy size={12} />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-4 text-xs sm:text-sm">
              <span className="text-[#F2EBDD]/60 font-light">Status</span>
              <span className="inline-flex items-center gap-2 font-medium text-[#F2EBDD]">
                <span className="w-2 h-2 rounded-full bg-[#C85A32]" aria-hidden="true" />
                <span>Order Confirmed</span>
              </span>
            </div>

            {formattedAmount && (
              <div className="flex items-center justify-between gap-4 text-xs sm:text-sm">
                <span className="text-[#F2EBDD]/60 font-light">Amount Confirmed</span>
                <span className="font-medium text-[#C6A46A] tabular-nums">{formattedAmount}</span>
              </div>
            )}
          </motion.div>

          {/* Action Buttons */}
          <motion.div
            initial={skipAnimation ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: skipAnimation ? 0 : 2.48, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-md flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
          >
            <Link
              to={`/track-order?id=${encodeURIComponent(orderId || '')}`}
              onClick={() => onClose?.()}
              className="flex-1 min-h-[50px] px-6 bg-[#C85A32] hover:bg-[#b24d29] text-[#F2EBDD] text-[11px] sm:text-xs font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <span>Track My Order</span>
              <ArrowRight size={15} strokeWidth={1.8} />
            </Link>
            <button
              type="button"
              onClick={handleBackToHome}
              className="flex-1 min-h-[50px] px-6 bg-transparent border border-[#F2EBDD]/20 hover:border-[#C6A46A] text-[#F2EBDD] text-[11px] sm:text-xs font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Home size={14} strokeWidth={1.7} />
              <span>Back to Home</span>
            </button>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}
