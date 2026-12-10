import { useRef } from 'react';
import { gsap, useGSAP } from '../lib/gsap';
import { collage } from '../content';
import Scramble from './Scramble';

// Grid collage: a messy pile of moodboard prints that files itself into a
// tidy grid as you scroll.
export default function GridCollage() {
  const root = useRef(null);
  useGSAP(
    () => {
      const q = gsap.utils.selector(root);
      const tiles = q('[data-tile]');
      const grid = q('[data-grid]')[0];
      const rand = gsap.utils.random;
      const tl = gsap.timeline({
        scrollTrigger: { trigger: root.current, start: 'top top', end: '+=160%', scrub: 0.8, pin: true, invalidateOnRefresh: true, refreshPriority: 5 },
      });
      tl.from(tiles, {
        // offset each tile so it starts piled near the centre of the grid
        x: (i, el) => {
          const g = grid.getBoundingClientRect();
          const r = el.getBoundingClientRect();
          return g.left + g.width / 2 - (r.left + r.width / 2) + rand(-160, 160);
        },
        y: (i, el) => {
          const g = grid.getBoundingClientRect();
          const r = el.getBoundingClientRect();
          return g.top + g.height / 2 - (r.top + r.height / 2) + rand(-90, 90);
        },
        rotate: () => rand(-28, 28),
        scale: () => rand(0.7, 1.15),
        ease: 'power2.inOut',
        stagger: { each: 0.04, from: 'random' },
      }).from(q('[data-head]'), { opacity: 0, y: 40, duration: 0.3 }, 0.6);
    },
    { scope: root },
  );

  return (
    <section ref={root} className="relative flex h-[100svh] flex-col overflow-hidden bg-ink px-5 pb-8 pt-24 md:px-10" aria-label="Moodboard">
      <div className="mb-6 flex items-end justify-between">
        <p className="label text-signal">// 05 — Moodboard</p>
        <Scramble data-head as="p" text="Things that rewire my brain" className="font-serif text-2xl italic md:text-4xl" />
      </div>
      <div data-grid className="grid flex-1 grid-cols-3 grid-rows-4 gap-2 md:grid-cols-6 md:grid-rows-2 md:gap-3">
        {collage.map((src, i) => (
          <div data-tile key={src} className="relative overflow-hidden rounded-md bg-coal shadow-2xl" style={{ zIndex: (i * 7) % 12 }}>
            <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
          </div>
        ))}
      </div>
    </section>
  );
}
