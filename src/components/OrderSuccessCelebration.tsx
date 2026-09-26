import { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  color: string;
  shape: 'rectangle' | 'square' | 'strip' | 'irregular';
  rotationX: number;
  rotationY: number;
  rotationZ: number;
  rotSpeedX: number;
  rotSpeedY: number;
  rotSpeedZ: number;
  wobble: number;
  wobbleSpeed: number;
  wobbleAmp: number;
  gravity: number;
  drag: number;
  depth: number;
  isGlossy: boolean;
  opacity: number;
}

const BRIGHT_COLORS = [
  '#3B82F6', // Blue
  '#06B6D4', // Cyan
  '#8B5CF6', // Purple
  '#EC4899', // Pink
  '#EF4444', // Red
  '#F59E0B', // Yellow / Amber
  '#10B981', // Green
  '#F97316', // Orange
  '#FFFFFF', // Glossy White
  '#00F0FF', // Electric Cyan
  '#F43F5E', // Rose
  '#A855F7', // Violet
  '#EAB308', // Gold
  '#34D399', // Mint Green
];

function playCelebrationSound() {
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;

    const ctx = new AudioContextClass();

    // In case the AudioContext starts suspended due to autoplay policy
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;

    // 1. Subtle, soft confetti pop/burst sound (low-passed noise burst)
    const sampleRate = ctx.sampleRate;
    const burstDuration = 0.09;
    const bufferSize = Math.floor(sampleRate * burstDuration);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, sampleRate);
    const channelData = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      // Decaying white noise
      const decay = Math.exp(-i / (bufferSize * 0.22));
      channelData[i] = (Math.random() * 2 - 1) * decay;
    }

    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;

    const biquadFilter = ctx.createBiquadFilter();
    biquadFilter.type = 'lowpass';
    biquadFilter.frequency.setValueAtTime(650, now);
    biquadFilter.frequency.exponentialRampToValueAtTime(140, now + burstDuration);

    const popGain = ctx.createGain();
    popGain.gain.setValueAtTime(0.08, now);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + burstDuration);

    noiseSource.connect(biquadFilter);
    biquadFilter.connect(popGain);
    popGain.connect(ctx.destination);
    noiseSource.start(now);

    // 2. Cheerful, subtle celebration chime chord (C5, E5, G5, C6)
    // Non-copyrighted warm chime/bell synthesizer
    const chordFrequencies = [523.25, 659.25, 783.99, 1046.5];
    chordFrequencies.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc.type = 'triangle'; // Warm, soft harmonic bell tone
      osc.frequency.setValueAtTime(freq, now + 0.03 + idx * 0.065);

      const noteStart = now + 0.03 + idx * 0.065;
      const noteLength = 0.42;

      gainNode.gain.setValueAtTime(0, noteStart);
      gainNode.gain.linearRampToValueAtTime(0.07, noteStart + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, noteStart + noteLength);

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc.start(noteStart);
      osc.stop(noteStart + noteLength + 0.05);
    });

    // Clean up AudioContext after sound finishes
    setTimeout(() => {
      if (ctx.state !== 'closed') {
        ctx.close().catch(() => {});
      }
    }, 1200);
  } catch (err) {
    // Autoplay restrictions or unsupported audio: do not interrupt user flow
    console.debug('[ConfettiCelebration] Audio playback deferred/blocked:', err);
  }
}

export default function OrderSuccessCelebration() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hasTriggeredRef = useRef(false);

  useEffect(() => {
    // Ensure triggered only once
    if (hasTriggeredRef.current) return;
    hasTriggeredRef.current = true;

    // Check prefers-reduced-motion
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Play subtle cheerful celebratory sound
    playCelebrationSound();

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const animationStartTime = performance.now();
    const TOTAL_DURATION_MS = 5200; // 5.2 seconds total
    let animationFrameId: number;

    // If user prefers reduced motion, render a subtle, gentle shimmer rather than full burst
    if (prefersReducedMotion) {
      const sparkles: Array<{ x: number; y: number; size: number; alpha: number; color: string }> = [];
      for (let i = 0; i < 20; i++) {
        sparkles.push({
          x: width * 0.3 + Math.random() * (width * 0.4),
          y: height * 0.35 + Math.random() * (height * 0.3),
          size: 4 + Math.random() * 4,
          alpha: 0.1 + Math.random() * 0.6,
          color: BRIGHT_COLORS[i % BRIGHT_COLORS.length]
        });
      }

      const drawReducedMotion = (now: number) => {
        const elapsed = now - animationStartTime;
        const progress = elapsed / 2500;
        if (progress >= 1) {
          ctx.clearRect(0, 0, width, height);
          return;
        }

        ctx.clearRect(0, 0, width, height);
        const fade = progress < 0.7 ? 1 : 1 - (progress - 0.7) / 0.3;

        sparkles.forEach((s, idx) => {
          ctx.save();
          ctx.globalAlpha = s.alpha * fade;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y + Math.sin(now * 0.003 + idx) * 5, s.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        animationFrameId = requestAnimationFrame(drawReducedMotion);
      };

      animationFrameId = requestAnimationFrame(drawReducedMotion);

      return () => {
        cancelAnimationFrame(animationFrameId);
        window.removeEventListener('resize', handleResize);
      };
    }

    // Origin: lower-middle/bottom-center area of the screen near the success modal
    const originX = width / 2;
    const originY = height * 0.76;

    // Create 240 confetti particles with realistic physical properties
    const PARTICLE_COUNT = 240;
    const particles: Particle[] = [];

    const shapes: Array<'rectangle' | 'square' | 'strip' | 'irregular'> = [
      'rectangle',
      'rectangle',
      'square',
      'strip',
      'irregular'
    ];

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      // Strong upward and outward burst:
      // Angles between -155 deg and -25 deg (-2.7 rad to -0.44 rad)
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.15;
      
      // Variable launch speed creating depth and high reach across the viewport
      const speed = 14 + Math.random() * 16;
      
      const depth = 0.5 + Math.random() * 0.7; // 0.5 (far/small) to 1.2 (foreground)
      const isGlossy = Math.random() < 0.42; // 42% have shiny paper highlight
      const shape = shapes[Math.floor(Math.random() * shapes.length)];

      let pWidth = 8;
      let pHeight = 8;

      if (shape === 'rectangle') {
        pWidth = (6 + Math.random() * 6) * depth;
        pHeight = (4 + Math.random() * 4) * depth;
      } else if (shape === 'square') {
        const sz = (5 + Math.random() * 4) * depth;
        pWidth = sz;
        pHeight = sz;
      } else if (shape === 'strip') {
        pWidth = (3 + Math.random() * 2) * depth;
        pHeight = (12 + Math.random() * 10) * depth;
      } else {
        // irregular paper scrap
        pWidth = (5 + Math.random() * 6) * depth;
        pHeight = (5 + Math.random() * 6) * depth;
      }

      particles.push({
        x: originX + (Math.random() - 0.5) * 50,
        y: originY + (Math.random() - 0.5) * 30,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        width: pWidth,
        height: pHeight,
        color: BRIGHT_COLORS[Math.floor(Math.random() * BRIGHT_COLORS.length)],
        shape,
        rotationX: Math.random() * Math.PI * 2,
        rotationY: Math.random() * Math.PI * 2,
        rotationZ: Math.random() * Math.PI * 2,
        rotSpeedX: (Math.random() - 0.5) * 0.25,
        rotSpeedY: (Math.random() - 0.5) * 0.28,
        rotSpeedZ: (Math.random() - 0.5) * 0.15,
        wobble: Math.random() * Math.PI * 2,
        wobbleSpeed: 0.04 + Math.random() * 0.07,
        wobbleAmp: 0.6 + Math.random() * 1.4,
        gravity: 0.28 + Math.random() * 0.16, // downward gravity
        drag: 0.984 - Math.random() * 0.008, // air resistance
        depth,
        isGlossy,
        opacity: 0.85 + Math.random() * 0.15
      });
    }

    const render = (currentTime: number) => {
      const elapsed = currentTime - animationStartTime;
      const progress = elapsed / TOTAL_DURATION_MS;

      if (progress >= 1) {
        ctx.clearRect(0, 0, width, height);
        return;
      }

      ctx.clearRect(0, 0, width, height);

      // Fade-out during the final phase (after 4.0s)
      const globalFade = elapsed > 4000 ? Math.max(0, 1 - (elapsed - 4000) / 1200) : 1;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        // Physics update
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;

        // Air wobble (horizontal sway left and right)
        p.wobble += p.wobbleSpeed;
        const sway = Math.sin(p.wobble) * p.wobbleAmp;

        p.x += p.vx + sway;
        p.y += p.vy;

        // 3D paper rotation
        p.rotationX += p.rotSpeedX;
        p.rotationY += p.rotSpeedY;
        p.rotationZ += p.rotSpeedZ;

        // Simulated 3D projection scaling for tumbling effect
        const scaleX = Math.cos(p.rotationX);
        const scaleY = Math.sin(p.rotationY);

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotationZ);
        ctx.scale(scaleX, scaleY);

        ctx.globalAlpha = p.opacity * globalFade;

        // Render paper piece
        ctx.fillStyle = p.color;

        if (p.shape === 'irregular') {
          ctx.beginPath();
          ctx.moveTo(-p.width / 2, -p.height / 2);
          ctx.lineTo(p.width / 2, -p.height * 0.3);
          ctx.lineTo(p.width * 0.4, p.height / 2);
          ctx.lineTo(-p.width * 0.3, p.height * 0.4);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillRect(-p.width / 2, -p.height / 2, p.width, p.height);
        }

        // Glossy paper highlight / shine glint
        if (p.isGlossy && Math.abs(scaleX) > 0.3) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
          ctx.fillRect(-p.width / 2, -p.height / 2, p.width * 0.5, p.height);
        }

        ctx.restore();
      }

      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      if (canvas) {
        const cleanupCtx = canvas.getContext('2d');
        cleanupCtx?.clearRect(0, 0, canvas.width, canvas.height);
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
        zIndex: 110
      }}
    />
  );
}
