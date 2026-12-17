import { useCallback, useContext, useMemo, useRef } from 'react';
import { RiftCtx } from './riftContext';
import { useNavigate } from 'react-router-dom';
import { gsap, prefersReducedMotion } from '../lib/gsap';
import { getLenis } from '../lib/smooth';

// Rift transition: two jagged halves slam shut along a glowing tear, the route
// changes behind them, then the rift tears open again.

function jagged(seed, top) {
  // Build a polygon whose bottom (or top) edge is a jagged tear line.
  const pts = [];
  let s = seed;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const steps = 18;
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * 100;
    const y = 50 + (rnd() - 0.5) * 9;
    pts.push(`${x}% ${y}%`);
  }
  return top
    ? `polygon(0% 0%, 100% 0%, ${pts.reverse().join(', ')})`
    : `polygon(${pts.join(', ')}, 100% 100%, 0% 100%)`;
}

export function RiftProvider({ children }) {
  const navigate = useNavigate();
  const topRef = useRef(null);
  const botRef = useRef(null);
  const glowRef = useRef(null);
  const busy = useRef(false);

  const shapes = useMemo(() => {
    const seed = 42;
    return { top: jagged(seed, true), bottom: jagged(seed, false) };
  }, []);

  const go = useCallback(
    (to) => {
      if (busy.current) return;
      if (prefersReducedMotion()) {
        navigate(to);
        window.scrollTo(0, 0);
        return;
      }
      busy.current = true;
      const tl = gsap.timeline({ defaults: { ease: 'expo.inOut' } });
      tl.set([topRef.current, botRef.current], { visibility: 'visible' })
        .fromTo(topRef.current, { yPercent: -100 }, { yPercent: 0, duration: 0.7 }, 0)
        .fromTo(botRef.current, { yPercent: 100 }, { yPercent: 0, duration: 0.7 }, 0)
        .fromTo(glowRef.current, { scaleX: 0, opacity: 1 }, { scaleX: 1, duration: 0.35, ease: 'power3.out' }, 0.55)
        .add(() => {
          navigate(to);
          getLenis()?.scrollTo(0, { immediate: true });
          window.scrollTo(0, 0);
        })
        .to(glowRef.current, { opacity: 0, duration: 0.25 }, '+=0.15')
        .to(topRef.current, { yPercent: -100, duration: 0.9 }, '<')
        .to(botRef.current, { yPercent: 100, duration: 0.9 }, '<')
        .set([topRef.current, botRef.current], { visibility: 'hidden' })
        .add(() => (busy.current = false));
    },
    [navigate],
  );

  return (
    <RiftCtx.Provider value={go}>
      {children}
      <div className="pointer-events-none fixed inset-0 z-[80]" aria-hidden>
        <div ref={topRef} className="invisible absolute inset-0 bg-coal" style={{ clipPath: shapes.top }} />
        <div ref={botRef} className="invisible absolute inset-0 bg-coal" style={{ clipPath: shapes.bottom }} />
        <div
          ref={glowRef}
          className="absolute left-0 right-0 top-1/2 h-[3px] -translate-y-1/2 bg-signal opacity-0 shadow-[0_0_40px_8px_rgb(var(--signal-rgb)/0.6)]"
        />
      </div>
    </RiftCtx.Provider>
  );
}

// Drop-in <a> that routes through the rift.
export function RiftLink({ to, children, ...rest }) {
  const go = useContext(RiftCtx);
  return (
    <a
      href={to}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        go(to);
      }}
      {...rest}
    >
      {children}
    </a>
  );
}
