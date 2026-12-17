import { useEffect, useRef } from 'react';
import { signalHex } from '../lib/palette';
import { gsap, prefersReducedMotion } from '../lib/gsap';

// Orbital preloader (after ECHO's): a ring of dots breathing in a wave,
// a counter to 100, then the screen splits open.
export default function Preloader({ onDone }) {
  const root = useRef(null);
  const canvas = useRef(null);
  const count = useRef(null);

  useEffect(() => {
    if (prefersReducedMotion()) {
      onDone();
      return;
    }
    document.documentElement.style.overflow = 'hidden';
    const c = canvas.current;
    const ctx = c.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio, 2);
    const size = Math.min(window.innerWidth * 0.7, 340);
    c.width = c.height = size * dpr;
    c.style.width = c.style.height = `${size}px`;
    ctx.scale(dpr, dpr);

    const state = { p: 0, spread: 1 };
    const N = 72;
    let raf;
    const draw = (t) => {
      ctx.clearRect(0, 0, size, size);
      const cx = size / 2;
      for (let ring = 0; ring < 3; ring++) {
        const base = size * (0.2 + ring * 0.09) * state.spread;
        for (let i = 0; i < N; i++) {
          const a = (i / N) * Math.PI * 2 + t * 0.0004 * (ring % 2 ? -1 : 1);
          const wave = Math.sin(a * 6 + t * 0.003 + ring) * 6;
          const r = base + wave;
          const lit = i / N <= state.p;
          ctx.fillStyle = lit ? (ring === 1 ? signalHex() : '#ecebe6') : 'rgba(236,235,230,0.15)';
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * r, cx + Math.sin(a) * r, lit ? 1.8 : 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    const tl = gsap.timeline({
      onComplete: () => {
        document.documentElement.style.overflow = '';
        onDone();
      },
    });
    tl.to(state, {
      p: 1,
      duration: 2.2,
      ease: 'power2.inOut',
      onUpdate: () => {
        if (count.current) count.current.textContent = String(Math.round(state.p * 100)).padStart(3, '0');
      },
    })
      .to(state, { spread: 3.2, duration: 0.9, ease: 'expo.in' })
      .to(root.current.querySelectorAll('[data-half]'), { yPercent: (i) => (i ? 100 : -100), duration: 1, ease: 'expo.inOut' }, '-=0.3')
      .to(c, { opacity: 0, duration: 0.4 }, '<');

    return () => {
      cancelAnimationFrame(raf);
      tl.kill();
      document.documentElement.style.overflow = '';
    };
  }, [onDone]);

  return (
    <div ref={root} className="fixed inset-0 z-[100] flex items-center justify-center" role="status" aria-label="Loading">
      <div data-half className="absolute inset-x-0 top-0 h-1/2 bg-ink" />
      <div data-half className="absolute inset-x-0 bottom-0 h-1/2 bg-ink" />
      <canvas ref={canvas} className="relative" />
      <div className="absolute inset-x-0 bottom-10 flex items-end justify-between px-6 md:px-12">
        <span className="label">Portfolio — v2.0</span>
        <span ref={count} className="font-mono text-5xl tabular-nums text-paper md:text-7xl">000</span>
      </div>
    </div>
  );
}
