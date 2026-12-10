import { useEffect, useRef } from 'react';
import { gsap, isTouch } from '../lib/gsap';

// Small trailing cursor; grows over [data-cursor] targets and shows their label.
export default function Cursor() {
  const dot = useRef(null);
  const label = useRef(null);
  useEffect(() => {
    if (isTouch()) return;
    const xTo = gsap.quickTo(dot.current, 'x', { duration: 0.35, ease: 'power3' });
    const yTo = gsap.quickTo(dot.current, 'y', { duration: 0.35, ease: 'power3' });
    const move = (e) => {
      xTo(e.clientX);
      yTo(e.clientY);
      const t = e.target.closest?.('[data-cursor]');
      const text = t?.getAttribute('data-cursor') || '';
      if (label.current.textContent !== text) {
        label.current.textContent = text;
        gsap.to(dot.current, { width: text ? 84 : 10, height: text ? 84 : 10, duration: 0.35, ease: 'power3' });
      }
    };
    window.addEventListener('pointermove', move);
    gsap.set(dot.current, { xPercent: -50, yPercent: -50, opacity: 1 });
    return () => window.removeEventListener('pointermove', move);
  }, []);
  return (
    <div
      ref={dot}
      aria-hidden
      className="pointer-events-none fixed left-0 top-0 z-[95] flex h-[10px] w-[10px] items-center justify-center rounded-full bg-signal opacity-0"
    >
      <span ref={label} className="font-mono text-[10px] uppercase tracking-widest text-ink" />
    </div>
  );
}
