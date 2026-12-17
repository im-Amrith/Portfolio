import { useRef } from 'react';
import { gsap, useGSAP } from '../lib/gsap';
import { projectImage } from '../lib/useProjects';

// Record wall: every project is a sleeve; hover pulls the vinyl out and spins it.
export default function RecordWall({ items, onOpen }) {
  const root = useRef(null);
  useGSAP(
    () => {
      gsap.from('[data-rec]', { opacity: 0, y: 50, rotate: () => gsap.utils.random(-6, 6), stagger: 0.035, duration: 0.8, ease: 'power3.out' });
    },
    { scope: root, dependencies: [items], revertOnUpdate: true },
  );

  const enter = (e) => {
    const disc = e.currentTarget.querySelector('[data-disc]');
    gsap.to(disc, { xPercent: 42, duration: 0.6, ease: 'power3.out' });
    gsap.to(disc, { rotate: '+=360', duration: 2.2, ease: 'none', repeat: -1 });
    gsap.to(e.currentTarget.querySelector('[data-sleeve]'), { rotate: -3, y: -6, duration: 0.5, ease: 'power3.out' });
  };
  const leave = (e) => {
    const disc = e.currentTarget.querySelector('[data-disc]');
    gsap.killTweensOf(disc);
    gsap.to(disc, { xPercent: 0, rotate: 0, duration: 0.6, ease: 'power3.inOut' });
    gsap.to(e.currentTarget.querySelector('[data-sleeve]'), { rotate: 0, y: 0, duration: 0.5, ease: 'power3.out' });
  };

  return (
    <ul ref={root} className="grid grid-cols-2 gap-x-6 gap-y-12 md:grid-cols-3 lg:grid-cols-4 md:gap-x-14">
      {items.map((p, i) => (
        <li key={p.id} data-rec>
          <button
            type="button"
            onClick={() => onOpen(p)}
            onMouseEnter={enter}
            onMouseLeave={leave}
            onFocus={enter}
            onBlur={leave}
            data-cursor="Open"
            className="group relative block aspect-square w-[82%] text-left outline-none"
            aria-label={`Open ${p.title}`}
          >
            <span data-disc className="vinyl absolute inset-[4%] rounded-full" aria-hidden />
            <span data-sleeve className="absolute inset-0 overflow-hidden rounded-sm bg-coal shadow-[0_20px_40px_rgba(0,0,0,0.5)] ring-signal group-focus-visible:ring-2">
              <img src={projectImage(p)} alt="" loading="lazy" className="h-full w-full object-cover" />
              <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
              <span className="absolute bottom-2 left-2 font-mono text-[10px] uppercase tracking-widest text-white/80">
                No.{String(i + 1).padStart(2, '0')}
              </span>
            </span>
          </button>
          <p className="mt-4 font-serif text-xl leading-tight md:text-2xl">{p.title}</p>
          <p className="label mt-1">{p.category}</p>
        </li>
      ))}
    </ul>
  );
}
