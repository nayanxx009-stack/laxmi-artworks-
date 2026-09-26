import { useEffect, useRef } from 'react';

// Enhanced vibrant, high-gloss celebration palette
const VIBRANT_CONFETTI_COLORS = [
  '#0066FF', // Electric Blue
  '#00D2FF', // Vivid Cyan
  '#06B6D4', // Deep Cyan
  '#7928CA', // Electric Purple
  '#8B5CF6', // Violet
  '#A855F7', // Bright Orchid
  '#FF007F', // Hot Pink / Magenta
  '#EC4899', // Rose Pink
  '#FF1744', // Vivid Ruby Red
  '#EF4444', // Bright Red
  '#FF6D00', // Neon Orange
  '#F97316', // Tangerine
  '#FFD600', // Gold Yellow
  '#FACC15', // Bright Amber
  '#00E676', // Electric Mint Green
  '#10B981', // Emerald Green
  '#FFFFFF', // Glossy Pearl White
];

type ParticleShape =
  | 'med-rect'
  | 'large-rect'
  | 'square'
  | 'strip'
  | 'ribbon-curl'
  | 'irregular';

interface ConfettiPiece {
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
  depth: number; // 0.5 (far) -> 1.7 (foreground)
  rotationX: number;
  rotationY: number;
  rotationZ: number;
  rotSpeedX: number;
  rotSpeedY: number;
  rotSpeedZ: number;
  wobble: number;
  wobbleSpeed: number;
  wobbleAmp: number;
  isGlossy: boolean;
  opacity: number;
  curlPhase: number;
  curlFreq: number;
}

/**
 * Synthesizes a non-copyrighted, multi-layered celebratory sound:
 * 1. Soft cannon pop/thud
 * 2. Quick upward whoosh of air
 * 3. Fluttering paper burst texture
 * 4. Gentle, cheerful melodic chime tail (warm music-box harmonics)
 */
function playSynchronizedCelebrationSound() {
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
    masterGain.gain.setValueAtTime(0.65, now);
    masterGain.connect(ctx.destination);

    // 1. Cannon Pop / Thud (0.0s - 0.12s)
    const popOsc = ctx.createOscillator();
    const popGain = ctx.createGain();
    popOsc.type = 'sine';
    popOsc.frequency.setValueAtTime(180, now);
    popOsc.frequency.exponentialRampToValueAtTime(38, now + 0.12);
    popGain.gain.setValueAtTime(0.35, now);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    popOsc.connect(popGain);
    popGain.connect(masterGain);
    popOsc.start(now);
    popOsc.stop(now + 0.13);

    // 2. Upward Cannon Whoosh (White Noise through swept Bandpass Filter: 0.02s - 0.38s)
    const sampleRate = ctx.sampleRate;
    const whooshDuration = 0.4;
    const whooshBufferSize = Math.floor(sampleRate * whooshDuration);
    const whooshBuffer = ctx.createBuffer(1, whooshBufferSize, sampleRate);
    const whooshData = whooshBuffer.getChannelData(0);
    for (let i = 0; i < whooshBufferSize; i++) {
      whooshData[i] = (Math.random() * 2 - 1) * Math.sin((i / whooshBufferSize) * Math.PI);
    }
    const whooshSource = ctx.createBufferSource();
    whooshSource.buffer = whooshBuffer;

    const whooshFilter = ctx.createBiquadFilter();
    whooshFilter.type = 'bandpass';
    whooshFilter.Q.value = 2.2;
    whooshFilter.frequency.setValueAtTime(260, now + 0.02);
    whooshFilter.frequency.exponentialRampToValueAtTime(1900, now + 0.28);

    const whooshGain = ctx.createGain();
    whooshGain.gain.setValueAtTime(0.001, now);
    whooshGain.gain.linearRampToValueAtTime(0.18, now + 0.08);
    whooshGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    whooshSource.connect(whooshFilter);
    whooshFilter.connect(whooshGain);
    whooshGain.connect(masterGain);
    whooshSource.start(now + 0.02);

    // 3. Crisp Paper Flutter Burst (High-pass filtered noise crinkle: 0.08s - 0.5s)
    const crinkleDuration = 0.42;
    const crinkleSize = Math.floor(sampleRate * crinkleDuration);
    const crinkleBuffer = ctx.createBuffer(1, crinkleSize, sampleRate);
    const crinkleData = crinkleBuffer.getChannelData(0);
    for (let i = 0; i < crinkleSize; i++) {
      const envelope = Math.exp(-i / (crinkleSize * 0.25));
      crinkleData[i] = (Math.random() * 2 - 1) * envelope;
    }
    const crinkleSource = ctx.createBufferSource();
    crinkleSource.buffer = crinkleBuffer;

    const crinkleFilter = ctx.createBiquadFilter();
    crinkleFilter.type = 'highpass';
    crinkleFilter.frequency.setValueAtTime(2200, now + 0.08);

    const crinkleGain = ctx.createGain();
    crinkleGain.gain.setValueAtTime(0.09, now + 0.08);
    crinkleGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

    crinkleSource.connect(crinkleFilter);
    crinkleFilter.connect(crinkleGain);
    crinkleGain.connect(masterGain);
    crinkleSource.start(now + 0.08);

    // 4. Cheerful celebration sparkle chime tail (Warm harmonic arpeggio: C5, E5, G5, B5, C6)
    const chimeNotes = [523.25, 659.25, 783.99, 987.77, 1046.5];
    chimeNotes.forEach((freq, index) => {
      const noteTime = now + 0.16 + index * 0.075;
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();

      osc.type = 'triangle'; // Soft, warm bell-like chime
      osc.frequency.setValueAtTime(freq, noteTime);

      const noteDuration = 0.55;
      noteGain.gain.setValueAtTime(0.0001, noteTime);
      noteGain.gain.linearRampToValueAtTime(0.065, noteTime + 0.025);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, noteTime + noteDuration);

      osc.connect(noteGain);
      noteGain.connect(masterGain);

      osc.start(noteTime);
      osc.stop(noteTime + noteDuration + 0.05);
    });

    // Clean up AudioContext safely
    setTimeout(() => {
      if (ctx.state !== 'closed') {
        ctx.close().catch(() => {});
      }
    }, 1800);
  } catch (err) {
    // Graceful fallback: audio autoplay restriction or unsupported platform
    console.debug('[OrderCelebration] Sound playback skipped:', err);
  }
}

export default function OrderSuccessCelebration() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hasTriggeredRef = useRef(false);

  useEffect(() => {
    // Guard against multi-triggering on re-render
    if (hasTriggeredRef.current) return;
    hasTriggeredRef.current = true;

    // Check prefers-reduced-motion
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Trigger synchronized celebratory audio exactly with visual burst
    playSynchronizedCelebrationSound();

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Device Pixel Ratio for crystal clear high-DPI/mobile screen rendering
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

    const animationStartTime = performance.now();
    const TOTAL_DURATION_MS = 7800; // 7.8 seconds full duration
    let animationFrameId: number;

    // If user prefers reduced motion, show a soft, gentle celebration shimmer
    if (prefersReducedMotion) {
      const shimmerCount = 28;
      const shimmers = Array.from({ length: shimmerCount }).map((_, i) => ({
        x: viewWidth * 0.2 + Math.random() * (viewWidth * 0.6),
        y: viewHeight * 0.25 + Math.random() * (viewHeight * 0.4),
        r: 3 + Math.random() * 4,
        color: VIBRANT_CONFETTI_COLORS[i % VIBRANT_CONFETTI_COLORS.length],
        pulse: Math.random() * Math.PI * 2,
      }));

      const renderReduced = (t: number) => {
        const elapsed = t - animationStartTime;
        if (elapsed > 3200) {
          ctx.clearRect(0, 0, viewWidth, viewHeight);
          return;
        }

        ctx.clearRect(0, 0, viewWidth, viewHeight);
        const fade = elapsed < 2200 ? 1 : Math.max(0, 1 - (elapsed - 2200) / 1000);

        shimmers.forEach((s, idx) => {
          ctx.save();
          ctx.globalAlpha = (0.35 + Math.sin(t * 0.004 + s.pulse) * 0.3) * fade;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y + Math.sin(t * 0.002 + idx) * 6, s.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        animationFrameId = requestAnimationFrame(renderReduced);
      };

      animationFrameId = requestAnimationFrame(renderReduced);
      return () => {
        cancelAnimationFrame(animationFrameId);
        window.removeEventListener('resize', configureCanvasSize);
      };
    }

    // =========================================================================
    // 1. EXACT START — BOTTOM CONFETTI CANNON
    // Originates strictly from the bottom-center of the viewport
    // =========================================================================
    const cannonOriginX = viewWidth * 0.5;
    const cannonOriginY = viewHeight; // Screen bottom-center

    // 340 large, highly visible confetti pieces
    const TOTAL_PARTICLES = 340;
    const particles: ConfettiPiece[] = [];

    const availableShapes: ParticleShape[] = [
      'large-rect',
      'med-rect',
      'med-rect',
      'strip',
      'square',
      'ribbon-curl',
      'irregular',
    ];

    for (let i = 0; i < TOTAL_PARTICLES; i++) {
      // Wide fan angle from bottom-center:
      // -90 deg is straight upward
      // Fan extends from -165 deg (far left) to -15 deg (far right)
      // This ensures powerful launch directly reaching top-left, top-center, top-right, left and right edges!
      const fanSpread = (Math.random() - 0.5) * 2.5; // -1.25 rad to +1.25 rad
      const launchAngle = -Math.PI / 2 + fanSpread;

      // Depth variation: 0.55 (far background) to 1.75 (large foreground in front of screen)
      const depth = 0.55 + Math.random() * 1.2;

      // Viewport-adaptive initial launch velocity
      // Higher speeds for side angles to reach top-left and top-right corners easily
      const cornerBonus = Math.abs(fanSpread) * 8;
      const baseSpeed = 19 + Math.random() * 22 + cornerBonus;
      // Responsive scale to viewport height
      const speedScale = Math.min(Math.max(viewHeight / 850, 0.85), 1.35);
      const speed = baseSpeed * speedScale;

      const shape = availableShapes[Math.floor(Math.random() * availableShapes.length)];
      const color = VIBRANT_CONFETTI_COLORS[Math.floor(Math.random() * VIBRANT_CONFETTI_COLORS.length)];
      const isGlossy = Math.random() < 0.48; // ~48% glossy metallic shine

      // Noticeably larger dimensions for high visibility
      let w = 12;
      let h = 8;

      switch (shape) {
        case 'large-rect':
          w = (16 + Math.random() * 8) * depth;
          h = (9 + Math.random() * 6) * depth;
          break;
        case 'med-rect':
          w = (11 + Math.random() * 5) * depth;
          h = (6 + Math.random() * 4) * depth;
          break;
        case 'square': {
          const sz = (10 + Math.random() * 6) * depth;
          w = sz;
          h = sz;
          break;
        }
        case 'strip':
          w = (5 + Math.random() * 3) * depth;
          h = (24 + Math.random() * 16) * depth; // Thin streamer strip
          break;
        case 'ribbon-curl':
          w = (6 + Math.random() * 3) * depth;
          h = (28 + Math.random() * 18) * depth; // Curled festive ribbon
          break;
        case 'irregular':
          w = (12 + Math.random() * 8) * depth;
          h = (10 + Math.random() * 8) * depth;
          break;
      }

      // Physics tuning:
      // Real paper confetti floats gracefully: very low terminal downward velocity
      const terminalVy = 1.1 + Math.random() * 1.8 + (1 / depth) * 0.3;
      const gravity = 0.22 + Math.random() * 0.14;
      const drag = 0.984 - Math.random() * 0.007;

      particles.push({
        x: cannonOriginX + (Math.random() - 0.5) * 40,
        y: cannonOriginY - Math.random() * 15,
        vx: Math.cos(launchAngle) * speed,
        vy: Math.sin(launchAngle) * speed,
        terminalVy,
        gravity,
        drag,
        width: w,
        height: h,
        color,
        shape,
        depth,
        rotationX: Math.random() * Math.PI * 2,
        rotationY: Math.random() * Math.PI * 2,
        rotationZ: Math.random() * Math.PI * 2,
        rotSpeedX: (Math.random() - 0.5) * 0.28,
        rotSpeedY: (Math.random() - 0.5) * 0.32,
        rotSpeedZ: (Math.random() - 0.5) * 0.16,
        wobble: Math.random() * Math.PI * 2,
        wobbleSpeed: 0.035 + Math.random() * 0.065,
        wobbleAmp: 0.8 + Math.random() * 1.8,
        isGlossy,
        opacity: 0.88 + Math.random() * 0.12,
        curlPhase: Math.random() * Math.PI * 2,
        curlFreq: 2.2 + Math.random() * 2,
      });
    }

    // =========================================================================
    // ANIMATION LOOP (requestAnimationFrame)
    // 0.0s - 1.2s: Powerful Bottom Blast
    // 1.0s - 2.5s: Rapid Spread to all corners & edges
    // 2.0s - 7.0s: Slow Graceful 3D Paper Tumbling & Air Wobble
    // 7.0s - 7.8s: Smooth Natural Fade Out
    // =========================================================================
    const render = (currentTime: number) => {
      const elapsed = currentTime - animationStartTime;
      const progress = elapsed / TOTAL_DURATION_MS;

      if (progress >= 1) {
        ctx.clearRect(0, 0, viewWidth, viewHeight);
        return;
      }

      ctx.clearRect(0, 0, viewWidth, viewHeight);

      // Phase 4: Gentle fade out after 6.8s until 7.8s
      const globalFade = elapsed > 6800 ? Math.max(0, 1 - (elapsed - 6800) / 1000) : 1;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        // --- Phase 1 & 2 Dynamics ---
        // Apply air resistance / drag
        p.vx *= p.drag;

        // Upward blast transitions gracefully to gravity
        if (p.vy < 0) {
          // Still moving upward: decelerate under gravity + air resistance
          p.vy = p.vy * p.drag + p.gravity;
        } else {
          // Falling phase: accelerate smoothly toward paper terminal velocity (slow & graceful float)
          if (p.vy < p.terminalVy) {
            p.vy += p.gravity * 0.35;
          } else {
            p.vy = p.terminalVy + (p.vy - p.terminalVy) * 0.95;
          }
        }

        // Left/right natural paper flutter (air drift wobble)
        p.wobble += p.wobbleSpeed;
        const airDrift = Math.sin(p.wobble) * p.wobbleAmp;

        p.x += p.vx + airDrift;
        p.y += p.vy;

        // 3D rotations (Pitch, Yaw, Roll)
        p.rotationX += p.rotSpeedX;
        p.rotationY += p.rotSpeedY;
        p.rotationZ += p.rotSpeedZ;

        // 3D paper face projection
        const scaleX = Math.cos(p.rotationX);
        const scaleY = Math.sin(p.rotationY);

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotationZ);
        ctx.scale(scaleX, scaleY);

        // Alpha calculation: depth-aware + fade out
        ctx.globalAlpha = p.opacity * globalFade;

        // Draw Paper Shapes
        ctx.fillStyle = p.color;

        if (p.shape === 'irregular') {
          // Polygon paper scrap with angled corners
          ctx.beginPath();
          ctx.moveTo(-p.width * 0.5, -p.height * 0.45);
          ctx.lineTo(p.width * 0.45, -p.height * 0.55);
          ctx.lineTo(p.width * 0.55, p.height * 0.4);
          ctx.lineTo(-p.width * 0.35, p.height * 0.5);
          ctx.closePath();
          ctx.fill();
        } else if (p.shape === 'ribbon-curl') {
          // Curled party ribbon
          ctx.beginPath();
          const segments = 4;
          const segH = p.height / segments;
          ctx.moveTo(-p.width * 0.5, -p.height * 0.5);
          for (let s = 0; s < segments; s++) {
            const sy = -p.height * 0.5 + s * segH;
            const wave = Math.sin(p.curlPhase + s * p.curlFreq) * (p.width * 0.8);
            ctx.quadraticCurveTo(wave, sy + segH * 0.5, -p.width * 0.5, sy + segH);
          }
          ctx.lineTo(p.width * 0.5, p.height * 0.5);
          for (let s = segments; s > 0; s--) {
            const sy = -p.height * 0.5 + s * segH;
            const wave = Math.sin(p.curlPhase + s * p.curlFreq) * (p.width * 0.8) + p.width;
            ctx.quadraticCurveTo(wave, sy - segH * 0.5, p.width * 0.5, sy - segH);
          }
          ctx.closePath();
          ctx.fill();
        } else {
          // Rectangle, Large-rect, Square, Strip
          ctx.fillRect(-p.width * 0.5, -p.height * 0.5, p.width, p.height);
        }

        // Realistic Paper Under-side shading when flipped
        if (scaleX < 0 || scaleY < 0) {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
          ctx.fillRect(-p.width * 0.5, -p.height * 0.5, p.width, p.height);
        }

        // Glossy Paper Glint / Light Catcher
        if (p.isGlossy && Math.abs(scaleX) > 0.35 && Math.abs(scaleY) > 0.35) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
          ctx.fillRect(-p.width * 0.5, -p.height * 0.5, p.width * 0.45, p.height);
        }

        ctx.restore();
      }

      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', configureCanvasSize);
      if (canvas) {
        const cCtx = canvas.getContext('2d');
        cCtx?.clearRect(0, 0, canvas.width, canvas.height);
      }
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-[110]"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        pointerEvents: 'none',
        zIndex: 110,
      }}
    />
  );
}
