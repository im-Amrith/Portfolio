import { useRef, useState } from 'react';
import { gsap, ScrollTrigger, useGSAP } from '../lib/gsap';
import { useProjects, projectImage } from '../lib/useProjects';
import { RiftLink } from './Rift';
import Scramble from './Scramble';

const STEP = 38; // degrees between cards on the drum

// Works drum (after ECHO's WorksWheel): featured projects ride a vertical 3D
// drum that turns with scroll; an index on the right tracks the front card.
export default function WorksDrum() {
  const { projects } = useProjects();
  const featured = projects.filter((p) => p.featured);
  const works = featured.length ? featured : projects.slice(0, 5);
  const root = useRef(null);
  const [active, setActive] = useState(0);

  useGSAP(
    () => {
      if (!works.length) return;
      const q = gsap.utils.selector(root);
      const wheel = q('[data-wheel]')[0];
      const cards = q('[data-card]');
      const state = { rot: 0 };
      const render = () => {
        const R = wheel.offsetHeight * 1.6;
        gsap.set(wheel, { z: -R, rotateX: state.rot });
        cards.forEach((c, i) => {
          c.style.transform = `rotateX(${-i * STEP}deg) translateZ(${R}px)`;
          const rel = i * STEP - state.rot;
          const a = Math.abs(rel);
          c.style.opacity = a > 95 ? 0 : String(1 - a / 140);
          c.style.pointerEvents = a < STEP / 2 ? 'auto' : 'none';
        });
        setActive(Math.round(state.rot / STEP));
      };
      render();
      gsap.to(state, {
        rot: (works.length - 1) * STEP,
        ease: 'none',
        onUpdate: render,
        scrollTrigger: {
          trigger: root.current,
          start: 'top top',
          end: () => `+=${window.innerHeight * 0.8 * works.length}`,
          scrub: 0.7,
          pin: true,
          refreshPriority: 7,
          snap: works.length > 1 ? { snapTo: 1 / (works.length - 1), duration: 0.4, ease: 'power2.inOut' } : undefined,
        },
      });
      // this pin is created after the data loads, i.e. after the sections below it
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
    },
    { scope: root, dependencies: [works.length], revertOnUpdate: true },
  );

  const cur = works[active];

  return (
    <section id="work" ref={root} className="relative h-[100svh] overflow-hidden bg-ink" aria-label="Selected work">
      <div className="absolute inset-x-0 top-24 flex justify-between px-5 md:px-10">
        <p className="label text-signal">// 04 — Selected work</p>
        <RiftLink to="/projects" className="label underline decoration-signal underline-offset-4 hover:text-paper">
          Full archive ({projects.length}) →
        </RiftLink>
      </div>

      {/* drum */}
      <div className="absolute inset-0 flex items-center justify-center [perspective:1400px] md:justify-start md:pl-[12vw]">
        <div data-wheel className="relative h-[34svh] w-[min(80vw,54svh)] [transform-style:preserve-3d] md:h-[40svh] md:w-[min(44vw,60svh)]">
          {works.map((p, i) => (
            <a
              key={p.id}
              data-card
              data-cursor="Visit"
              href={p.link || undefined}
              target="_blank"
              rel="noreferrer"
              className="absolute inset-0 block overflow-hidden rounded-xl border border-white/10 bg-coal [backface-visibility:hidden]"
            >
              <img src={projectImage(p)} alt={p.title} className="h-full w-full object-cover" loading="lazy" />
              <span className="absolute left-3 top-3 rounded-full bg-ink/70 px-3 py-1 font-mono text-[10px] uppercase tracking-widest backdrop-blur">
                {String(i + 1).padStart(2, '0')} / {String(works.length).padStart(2, '0')}
              </span>
            </a>
          ))}
        </div>
      </div>

      {/* caption */}
      {cur && (
        <div className="absolute inset-x-0 bottom-10 px-5 md:bottom-16 md:left-auto md:right-[22vw] md:w-[30vw] md:px-0">
          <p className="label">{cur.category}</p>
          <Scramble key={cur.id} as="h3" text={cur.title} trigger="load" duration={0.8} className="mt-2 block font-serif text-4xl leading-none md:text-6xl" />
          <p className="mt-4 line-clamp-3 text-sm leading-relaxed text-mute">{cur.description}</p>
        </div>
      )}

      {/* index */}
      <ol className="absolute right-5 top-1/2 hidden -translate-y-1/2 space-y-2 text-right md:right-10 md:block">
        {works.map((p, i) => (
          <li key={p.id} className={`font-mono text-xs uppercase tracking-[0.2em] transition-colors ${i === active ? 'text-paper' : 'text-white/25'}`}>
            {p.title} <span className={i === active ? 'text-signal' : ''}>{String(i + 1).padStart(2, '0')}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
