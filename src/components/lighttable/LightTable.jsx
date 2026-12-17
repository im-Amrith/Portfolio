import { useEffect, useMemo, useRef, useState } from 'react';
import { gsap, prefersReducedMotion } from '../../lib/gsap';
import { projectThumb, onImgError } from '../../lib/useProjects';
import { layoutTable } from './layout';
import './lighttable.css';

// The light table: an endless surface of prints, panned by dragging, the
// wheel, a trackpad or the arrow keys. It keeps moving a little after you let
// go, and tilts and pulls back with the speed, like paper slid across glass.
// Every print rests as a film negative; hovering (or focusing) develops it.

const mod = (a, n) => ((a % n) + n) % n;
const code = (p) =>
  (p.title || 'XX')
    .replace(/[^A-Za-z]/g, '')
    .slice(0, 3)
    .toUpperCase()
    .padEnd(3, 'X');

export default function LightTable({ items, onOpen, paused }) {
  const stage = useRef(null);
  const plane = useRef(null);
  const view = useRef(null);
  const slots = useRef([]);
  const pos = useRef({ x: 0, y: 0, tx: 0, ty: 0, init: false });
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  const lay = useMemo(() => layoutTable(items, vp.w, vp.h), [items, vp.w, vp.h]);

  useEffect(() => {
    let t = 0;
    const onResize = () => {
      clearTimeout(t);
      t = setTimeout(() => setVp({ w: window.innerWidth, h: window.innerHeight }), 150);
    };
    window.addEventListener('resize', onResize);
    return () => {
      clearTimeout(t);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  // prints land on the table, the ones nearest the middle first
  useEffect(() => {
    const els = slots.current.filter(Boolean).map((s) => s.firstElementChild);
    if (!els.length || prefersReducedMotion()) return;
    const tw = gsap.from(els, {
      opacity: 0,
      scale: 0.8,
      rotate: () => gsap.utils.random(-8, 8),
      y: 60,
      duration: 1.1,
      ease: 'expo.out',
      stagger: { each: 0.025, from: 'center' },
      clearProps: 'opacity,scale,rotate,y',
    });
    return () => tw.revert();
  }, [lay]);

  useEffect(() => {
    const st = stage.current;
    const P = pos.current;
    if (!P.init) {
      // start with the middle of the tile on screen
      P.x = P.tx = -(lay.w / 2 - vp.w / 2);
      P.y = P.ty = -lay.gap;
      P.init = true;
    }
    const reduce = prefersReducedMotion();
    const mx = lay.maxW + lay.gap;
    const my = lay.maxH + lay.gap;
    let raf = 0;
    let last = performance.now();
    let rx = 0;
    let ry = 0;
    let sc = 1;
    let px = P.x;
    let py = P.y;

    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const k = reduce ? 1 : 1 - Math.exp(-dt * (drag ? 22 : 7));
      P.x += (P.tx - P.x) * k;
      P.y += (P.ty - P.y) * k;
      const vx = (P.x - px) / Math.max(dt, 0.001);
      const vy = (P.y - py) / Math.max(dt, 0.001);
      px = P.x;
      py = P.y;
      // tilt and pull back with the speed
      const e = 1 - Math.exp(-dt * 6);
      const sp = Math.min(1, Math.hypot(vx, vy) / 3000);
      rx += (gsap.utils.clamp(-7, 7, vy * 0.0025) - rx) * e;
      ry += (gsap.utils.clamp(-7, 7, -vx * 0.0025) - ry) * e;
      sc += (1 - sp * 0.1 - sc) * e;
      if (!reduce) plane.current.style.transform = `perspective(1600px) rotateX(${rx.toFixed(3)}deg) rotateY(${ry.toFixed(3)}deg) scale(${sc.toFixed(4)})`;
      // every print wraps around the tile on its own
      lay.prints.forEach((q, i) => {
        const el = slots.current[i];
        if (!el) return;
        const x = mod(q.x + P.x + mx, lay.w) - mx;
        const y = mod(q.y + P.y + my, lay.h) - my;
        el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${q.tilt}deg)`;
      });
      if (view.current) {
        const s = 120 / lay.w;
        view.current.style.transform = `translate(${(mod(-P.x, lay.w) * s).toFixed(1)}px,${(mod(-P.y, lay.h) * s).toFixed(1)}px)`;
      }
    };

    // ---- input ----
    let drag = null;
    const samples = [];
    const down = (e) => {
      if (e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, tx: P.tx, ty: P.ty, moved: false, id: e.pointerId };
      samples.length = 0;
    };
    const move = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > 6) {
        drag.moved = true;
        st.setPointerCapture?.(e.pointerId);
        st.classList.add('is-dragging');
      }
      if (!drag.moved) return;
      P.tx = drag.tx + dx;
      P.ty = drag.ty + dy;
      samples.push({ t: performance.now(), x: e.clientX, y: e.clientY });
      while (samples.length > 6) samples.shift();
    };
    const up = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (drag.moved) {
        // fling: keep going in the direction of the last ~80 ms
        const a = samples[0];
        const b = samples[samples.length - 1];
        if (a && b && b.t - a.t > 0 && performance.now() - b.t < 90) {
          const f = reduce ? 0 : 260;
          P.tx += gsap.utils.clamp(-1600, 1600, ((b.x - a.x) / (b.t - a.t)) * f);
          P.ty += gsap.utils.clamp(-1600, 1600, ((b.y - a.y) / (b.t - a.t)) * f);
        }
        // swallow the click that ends a drag
        const stop = (ev) => {
          ev.stopPropagation();
          ev.preventDefault();
        };
        st.addEventListener('click', stop, { capture: true, once: true });
        setTimeout(() => st.removeEventListener('click', stop, { capture: true }), 0);
      }
      st.classList.remove('is-dragging');
      drag = null;
    };
    const wheel = (e) => {
      e.preventDefault();
      const m = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? vp.h : 1;
      const dx = (e.shiftKey ? e.deltaY : e.deltaX) * m;
      const dy = (e.shiftKey ? 0 : e.deltaY) * m;
      P.tx -= dx * 1.1;
      P.ty -= dy * 1.1;
    };
    const key = (e) => {
      if (e.target.closest?.('input, textarea')) return;
      const step = e.shiftKey ? 600 : 240;
      if (e.key === 'ArrowLeft') P.tx += step;
      else if (e.key === 'ArrowRight') P.tx -= step;
      else if (e.key === 'ArrowUp') P.ty += step;
      else if (e.key === 'ArrowDown') P.ty -= step;
      else return;
      e.preventDefault();
    };

    if (!paused) {
      raf = requestAnimationFrame(frame);
      st.addEventListener('pointerdown', down);
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
      st.addEventListener('wheel', wheel, { passive: false });
      window.addEventListener('keydown', key);
    }
    return () => {
      cancelAnimationFrame(raf);
      st.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      st.removeEventListener('wheel', wheel);
      window.removeEventListener('keydown', key);
      st.classList.remove('is-dragging');
    };
  }, [lay, paused, vp.w, vp.h]);

  // tabbing to a print slides the table to bring it to the middle
  const focusPrint = (q) => {
    const P = pos.current;
    const mx = lay.maxW + lay.gap;
    const my = lay.maxH + lay.gap;
    const x = mod(q.x + P.tx + mx, lay.w) - mx;
    const y = mod(q.y + P.ty + my, lay.h) - my;
    P.tx += vp.w / 2 - (x + q.w / 2);
    P.ty += vp.h / 2 - (y + q.h / 2);
  };

  const s = 120 / lay.w;
  return (
    <div ref={stage} className="lt-stage" data-cursor="Drag" data-lenis-prevent>
      <div ref={plane} className="lt-plane">
        {lay.prints.map((q, i) => (
          <div
            key={q.key}
            ref={(el) => (slots.current[i] = el)}
            className="lt-slot"
            data-size={q.size}
            data-pid={q.key.endsWith('~0') ? q.p.id : undefined}
            style={{ width: q.w }}
          >
            <div className="lt-inner">
              <button
                type="button"
                className="lt-print"
                data-cursor="Open"
                aria-label={`${q.p.title}, ${q.p.category}`}
                tabIndex={q.key.endsWith('~0') ? 0 : -1}
                onFocus={() => focusPrint(q)}
                onClick={(e) => onOpen(q.p, e.currentTarget.querySelector('img'))}
              >
                <span className="lt-film" style={{ height: q.h }}>
                  <span className="lt-photo">
                    <img
                      src={projectThumb(q.p)}
                      onError={onImgError(q.p)}
                      alt=""
                      draggable="false"
                      decoding="async"
                      className="lt-img"
                    />
                  </span>
                  <span className="lt-edge lt-edge-top" aria-hidden="true">
                    {code(q.p)} ▸ {String(q.num).padStart(2, '0')}A
                  </span>
                  <span className="lt-edge lt-edge-bot" aria-hidden="true">
                    SAFETY FILM {q.p.year || '2026'}
                  </span>
                </span>
              </button>
              <div className="lt-cap" aria-hidden="true">
                <span className="lt-title">{q.p.title}</span>
                <span className="lt-meta">
                  {q.p.category}
                  {q.p.year ? ` · ${q.p.year}` : ''}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* where you are on the table */}
      <div className="lt-map" aria-hidden="true" style={{ height: lay.h * s }}>
        {lay.prints.map((q) => (
          <i key={q.key} style={{ left: q.x * s, top: q.y * s, width: q.w * s, height: q.h * s }} />
        ))}
        <b ref={view} style={{ width: vp.w * s, height: vp.h * s }} />
      </div>
    </div>
  );
}
