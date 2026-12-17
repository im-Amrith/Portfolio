import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { gsap, prefersReducedMotion } from '../../lib/gsap';
import { projectThumb, onImgError } from '../../lib/useProjects';
import { sound } from '../../lib/sound';

// The enlarger: a print lifts off the table and grows into a full view, still
// developing as it flies; the details print in beside it. Arrows (or ← →) move
// through the projects, Esc or the backdrop puts the print back.

function geometry(vw, vh, ratio) {
  if (vw >= 900) {
    const maxW = vw * 0.56;
    const maxH = vh * 0.72;
    let w = maxW;
    let h = w / ratio;
    if (h > maxH) {
      h = maxH;
      w = h * ratio;
    }
    const left = vw * 0.05;
    return {
      photo: { left, top: (vh - h) / 2 + 16, width: w, height: h },
      panel: { left: left + w + vw * 0.045, top: 0, width: Math.min(520, vw - (left + w + vw * 0.045) - vw * 0.05), height: vh, wide: true },
    };
  }
  const w = vw - 32;
  const h = Math.min(w / ratio, vh * 0.42);
  return {
    photo: { left: 16, top: 76, width: w, height: h },
    panel: { left: 0, top: 76 + h, width: vw, height: vh - 76 - h, wide: false },
  };
}

export default function Enlarger({ project, from, list, onClose, onNav }) {
  const root = useRef(null);
  const photo = useRef(null);
  const panel = useRef(null);
  const closeBtn = useRef(null);
  const closing = useRef(false);
  const [ratio, setRatio] = useState(() => (from?.naturalWidth ? from.naturalWidth / from.naturalHeight : 1.5));
  const [vp, setVp] = useState({ w: window.innerWidth, h: window.innerHeight });
  const g = geometry(vp.w, vp.h, Math.min(2.2, Math.max(0.7, ratio)));
  const idx = list.findIndex((p) => p.id === project.id);
  const next = list[(idx + 1) % list.length];

  useEffect(() => {
    const onResize = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // open: fly the print from the table into place
  useLayoutEffect(() => {
    const reduce = prefersReducedMotion();
    const tl = gsap.timeline();
    tl.fromTo(root.current.querySelector('.en-back'), { opacity: 0 }, { opacity: 1, duration: 0.5, ease: 'power2.out' }, 0);
    const r = from?.getBoundingClientRect();
    if (r && r.width && !reduce) {
      tl.from(photo.current, { left: r.left, top: r.top, width: r.width, height: r.height, rotate: gsap.utils.random(-4, 4), duration: 0.95, ease: 'expo.inOut' }, 0);
      tl.fromTo(photo.current.querySelector('img'), { filter: 'invert(1) grayscale(1) contrast(0.92) brightness(0.78)' }, { filter: 'invert(0) grayscale(0) contrast(1) brightness(1)', duration: 1.2, ease: 'power2.inOut', clearProps: 'filter' }, 0.15);
    }
    tl.from(panel.current.querySelectorAll('[data-in]'), { opacity: 0, y: 24, duration: 0.8, ease: 'expo.out', stagger: 0.06 }, reduce ? 0 : 0.45);
    sound.sweep();
    closeBtn.current?.focus({ preventScroll: true });
    return () => tl.revert();
    // on open only; moving between projects has its own animation
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // next / previous: a quick wipe of the panel and photo
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const tl = gsap.timeline();
    tl.fromTo(photo.current.querySelector('img'), { opacity: 0, scale: 1.06 }, { opacity: 1, scale: 1, duration: 0.7, ease: 'expo.out' }, 0);
    tl.fromTo(panel.current.querySelectorAll('[data-in]'), { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.6, ease: 'expo.out', stagger: 0.04 }, 0.05);
    panel.current.scrollTop = 0;
    return () => tl.revert();
  }, [project.id]);

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    const r = from?.isConnected ? from.getBoundingClientRect() : null;
    const tl = gsap.timeline({ onComplete: onClose });
    tl.to(panel.current.querySelectorAll('[data-in]'), { opacity: 0, y: -10, duration: 0.3, ease: 'power2.in', stagger: 0.02 }, 0);
    if (r && r.width && !prefersReducedMotion()) {
      tl.to(photo.current, { left: r.left, top: r.top, width: r.width, height: r.height, duration: 0.75, ease: 'expo.inOut' }, 0.05);
      tl.to(root.current.querySelector('.en-back'), { opacity: 0, duration: 0.5 }, 0.3);
    } else {
      tl.to(root.current, { opacity: 0, duration: 0.35 }, 0.1);
    }
  };

  useEffect(() => {
    const key = (e) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') onNav(1);
      else if (e.key === 'ArrowLeft') onNav(-1);
      else return;
      e.stopPropagation();
      e.preventDefault();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  });

  const p = project;
  return (
    <div ref={root} className="en-root" role="dialog" aria-modal="true" aria-labelledby="en-title">
      <div className="en-back" onClick={close} />
      <div ref={photo} className="en-photo" style={g.photo}>
        <img
          key={p.id}
          src={projectThumb(p, true)}
          onError={onImgError(p)}
          onLoad={(e) => setRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)}
          alt={p.title}
        />
      </div>

      <div
        ref={panel}
        data-lenis-prevent
        className={`absolute overflow-y-auto ${g.panel.wide ? 'flex flex-col justify-center py-24' : 'px-5 pb-16 pt-8'}`}
        style={{ left: g.panel.left, top: g.panel.top, width: g.panel.width, height: g.panel.height }}
      >
        <p data-in className="font-mono text-[11px] uppercase tracking-[0.22em] text-signal">
          {String(idx + 1).padStart(2, '0')} / {String(list.length).padStart(2, '0')}
          <span className="text-mute">
            {'  ·  '}
            {p.category}
            {p.year ? `  ·  ${p.year}` : ''}
          </span>
        </p>
        <h2 id="en-title" data-in className="mt-5 font-sans text-[clamp(40px,4.6vw,80px)] font-semibold leading-[0.92] tracking-[-0.02em] text-paper">
          {p.title}
        </h2>
        {p.role && (
          <p data-in className="mt-4 font-serif text-2xl italic text-paper/70">
            {p.role}
          </p>
        )}
        <p data-in className="mt-6 max-w-[46ch] text-[15px] leading-relaxed text-paper/65">
          {p.description || 'Details coming soon.'}
        </p>
        {p.tech?.length > 0 && (
          <ul data-in className="mt-7 flex flex-wrap gap-2">
            {p.tech.map((t) => (
              <li key={t} className="rounded-full border border-paper/15 px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.14em] text-paper/80">
                {t}
              </li>
            ))}
          </ul>
        )}
        <div data-in className="mt-9 flex flex-wrap items-center gap-3">
          {p.link && (
            <a
              href={p.link}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-signal px-6 py-3 font-mono text-[11px] uppercase tracking-[0.2em] text-ink transition-transform hover:-translate-y-0.5"
            >
              Visit project ↗
            </a>
          )}
          <button
            type="button"
            onClick={() => onNav(1)}
            className="group inline-flex items-center gap-3 rounded-full border border-paper/15 px-5 py-3 text-left font-mono text-[11px] uppercase tracking-[0.2em] text-paper/80 hover:border-paper/40"
          >
            Next <span className="max-w-[18ch] truncate normal-case tracking-normal text-paper">{next?.title}</span> →
          </button>
        </div>
      </div>

      <div className="absolute right-5 top-5 z-10 flex items-center gap-2 md:right-8 md:top-6">
        <button type="button" onClick={() => onNav(-1)} aria-label="Previous project" className="h-10 w-10 rounded-full border border-paper/15 font-mono text-sm text-paper/80 hover:border-paper/50">
          ←
        </button>
        <button type="button" onClick={() => onNav(1)} aria-label="Next project" className="h-10 w-10 rounded-full border border-paper/15 font-mono text-sm text-paper/80 hover:border-paper/50">
          →
        </button>
        <button ref={closeBtn} type="button" onClick={close} className="h-10 rounded-full bg-paper px-5 font-mono text-[11px] uppercase tracking-[0.2em] text-ink">
          Close
        </button>
      </div>
    </div>
  );
}
