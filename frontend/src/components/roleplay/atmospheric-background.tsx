'use client';

import { useEffect, useRef } from 'react';
import { motion, useMotionValue, useSpring, useTransform, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';

// Static particle positions — deterministic, no Math.random()
const PARTICLES = [
  { x: '8%', bottomOffset: 0, size: 2, delay: 0, duration: 9 },
  { x: '22%', bottomOffset: 20, size: 1.5, delay: 1.3, duration: 11 },
  { x: '38%', bottomOffset: 5, size: 2.5, delay: 0.6, duration: 8.5 },
  { x: '51%', bottomOffset: 15, size: 1.5, delay: 2.2, duration: 10 },
  { x: '65%', bottomOffset: 0, size: 2, delay: 0.9, duration: 12 },
  { x: '79%', bottomOffset: 25, size: 1.5, delay: 1.8, duration: 9.5 },
  { x: '91%', bottomOffset: 10, size: 1, delay: 3.1, duration: 8 },
  { x: '15%', bottomOffset: 40, size: 1, delay: 2.7, duration: 11.5 },
  { x: '44%', bottomOffset: 35, size: 2, delay: 1.1, duration: 10.5 },
  { x: '72%', bottomOffset: 30, size: 1.5, delay: 0.4, duration: 9 },
];

// Floor plan wireframe fragments — floating rectangles
const FLOOR_PLAN_RECTS = [
  { x: 8, y: 12, w: 18, h: 12, opacity: 0.07, delay: 0 },
  { x: 65, y: 8, w: 14, h: 20, opacity: 0.05, delay: 2 },
  { x: 35, y: 55, w: 22, h: 8, opacity: 0.06, delay: 1 },
  { x: 78, y: 45, w: 12, h: 18, opacity: 0.04, delay: 3 },
  { x: 15, y: 68, w: 8, h: 12, opacity: 0.05, delay: 1.5 },
  { x: 55, y: 25, w: 16, h: 10, opacity: 0.04, delay: 0.8 },
];

interface AtmosphericBackgroundProps {
  variant?: 'setup' | 'session' | 'result';
  className?: string;
}

export function AtmosphericBackground({
  variant = 'session',
  className,
}: AtmosphericBackgroundProps) {
  const prefersReducedMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const springX = useSpring(rawX, { stiffness: 25, damping: 20 });
  const springY = useSpring(rawY, { stiffness: 25, damping: 20 });

  // Parallax layers: different amounts per layer
  const auroraX = useTransform(springX, [-1, 1], [-18, 18]);
  const auroraY = useTransform(springY, [-1, 1], [-12, 12]);
  const silhouetteX = useTransform(springX, [-1, 1], [-6, 6]);

  useEffect(() => {
    if (prefersReducedMotion) return;
    const container = containerRef.current;
    if (!container) return;

    function onMove(e: MouseEvent) {
      const rect = container!.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      rawX.set((e.clientX - cx) / (rect.width / 2));
      rawY.set((e.clientY - cy) / (rect.height / 2));
    }

    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, [prefersReducedMotion, rawX, rawY]);

  const auroraOpacity = variant === 'result' ? 0.5 : 0.7;

  return (
    <div
      ref={containerRef}
      className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)}
      aria-hidden
    >
      {/* Base gradient */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 60% at 50% 100%, #0b1020 0%, #070914 60%, #070914 100%)',
        }}
      />

      {/* Aurora blobs */}
      <motion.div
        className="absolute inset-0"
        style={{ x: auroraX, y: auroraY }}
      >
        {/* Violet blob — upper-left */}
        <div
          className="aurora-blob absolute"
          style={{
            width: '55%',
            height: '45%',
            top: '-10%',
            left: '-5%',
            background: 'radial-gradient(ellipse, rgba(124,58,237,0.18) 0%, transparent 70%)',
            opacity: auroraOpacity,
          }}
        />
        {/* Indigo blob — upper-right */}
        <div
          className="aurora-blob absolute"
          style={{
            width: '50%',
            height: '40%',
            top: '-5%',
            right: '-8%',
            background: 'radial-gradient(ellipse, rgba(99,102,241,0.14) 0%, transparent 70%)',
            opacity: auroraOpacity,
            animationDelay: '-8s',
          }}
        />
        {/* Deep purple blob — center */}
        <div
          className="aurora-blob absolute"
          style={{
            width: '40%',
            height: '35%',
            top: '20%',
            left: '30%',
            background: 'radial-gradient(ellipse, rgba(168,85,247,0.10) 0%, transparent 70%)',
            opacity: auroraOpacity * 0.6,
            animationDelay: '-15s',
          }}
        />
      </motion.div>

      {/* Floor plan wireframe fragments */}
      {!prefersReducedMotion && (
        <div className="absolute inset-0">
          {FLOOR_PLAN_RECTS.map((r, i) => (
            <motion.div
              key={i}
              className="absolute rounded-sm border"
              style={{
                left: `${r.x}%`,
                top: `${r.y}%`,
                width: `${r.w}%`,
                height: `${r.h}%`,
                borderColor: `rgba(139,92,246,${r.opacity * 2})`,
                opacity: r.opacity,
              }}
              animate={{
                opacity: [r.opacity, r.opacity * 1.5, r.opacity],
                y: [0, -6, 0],
              }}
              transition={{
                duration: 6 + i * 0.8,
                delay: r.delay,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            />
          ))}
        </div>
      )}

      {/* City silhouette */}
      <motion.div
        className="absolute bottom-0 left-0 right-0"
        style={{ x: silhouetteX }}
      >
        <svg
          viewBox="0 0 1200 200"
          preserveAspectRatio="xMidYMax meet"
          className="w-full"
          style={{ display: 'block' }}
        >
          {/* Far layer buildings — very low opacity */}
          <g fill="rgba(11,16,32,0.95)" opacity="0.6">
            <rect x="0" y="120" width="60" height="80" />
            <rect x="40" y="90" width="35" height="110" />
            <rect x="70" y="110" width="50" height="90" />
            <rect x="100" y="70" width="25" height="130" />
            <rect x="140" y="100" width="55" height="100" />
            <rect x="185" y="80" width="30" height="120" />
            <rect x="220" y="95" width="45" height="105" />
            <rect x="260" y="60" width="20" height="140" />
            <rect x="290" y="110" width="60" height="90" />
            <rect x="340" y="75" width="35" height="125" />
            <rect x="375" y="90" width="50" height="110" />
            <rect x="420" y="55" width="28" height="145" />
            <rect x="450" y="100" width="65" height="100" />
            <rect x="510" y="85" width="35" height="115" />
            <rect x="545" y="70" width="45" height="130" />
            <rect x="590" y="95" width="55" height="105" />
            <rect x="640" y="60" width="22" height="140" />
            <rect x="665" y="80" width="50" height="120" />
            <rect x="715" y="105" width="40" height="95" />
            <rect x="755" y="75" width="30" height="125" />
            <rect x="790" y="90" width="55" height="110" />
            <rect x="840" y="65" width="25" height="135" />
            <rect x="870" y="100" width="60" height="100" />
            <rect x="930" y="80" width="35" height="120" />
            <rect x="965" y="50" width="28" height="150" />
            <rect x="995" y="95" width="50" height="105" />
            <rect x="1045" y="70" width="40" height="130" />
            <rect x="1090" y="85" width="55" height="115" />
            <rect x="1140" y="60" width="30" height="140" />
            <rect x="1170" y="100" width="30" height="100" />
          </g>
          {/* Window lights — tiny dots on buildings */}
          <g fill="rgba(139,92,246,0.15)">
            <rect x="45" y="96" width="3" height="3" />
            <rect x="52" y="96" width="3" height="3" />
            <rect x="45" y="104" width="3" height="3" />
            <rect x="108" y="76" width="3" height="3" />
            <rect x="108" y="84" width="3" height="3" />
            <rect x="115" y="76" width="3" height="3" />
            <rect x="266" y="66" width="3" height="3" />
            <rect x="266" y="74" width="3" height="3" />
            <rect x="430" y="62" width="3" height="3" />
            <rect x="437" y="62" width="3" height="3" />
            <rect x="430" y="70" width="3" height="3" />
            <rect x="648" y="66" width="3" height="3" />
            <rect x="648" y="74" width="3" height="3" />
            <rect x="973" y="57" width="3" height="3" />
            <rect x="980" y="57" width="3" height="3" />
            <rect x="973" y="65" width="3" height="3" />
          </g>
          <rect x="0" y="180" width="1200" height="20" fill="rgba(7,9,20,1)" />
        </svg>
      </motion.div>

      {/* Particles */}
      {!prefersReducedMotion &&
        PARTICLES.map((p, i) => (
          <div
            key={i}
            className="absolute rounded-full bg-rp-violet"
            style={{
              left: p.x,
              bottom: `${(p.bottomOffset / 200) * 100}%`,
              width: p.size,
              height: p.size,
              opacity: 0,
              animation: `rp-particle-rise ${p.duration}s ease-out ${p.delay}s infinite`,
            }}
          />
        ))}

      {/* Scanline overlay — very subtle */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.03) 2px, rgba(0,0,0,0.03) 4px)',
          pointerEvents: 'none',
        }}
      />
    </div>
  );
}
