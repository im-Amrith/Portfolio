import { useRef } from 'react';
import { gsap, useGSAP } from '../lib/gsap';
import { about } from '../content';

// Walkthrough zoom (after ECHO's ScrollExpandMedia): a small framed image opens
// to full-bleed while the title tears apart, then the camera keeps pushing in
// and the about copy surfaces out of the image.
export default function WalkthroughZoom() {
  const root = useRef(null);

  useGSAP(
    () => {
      const q = gsap.utils.selector(root);
      const card = () => ({
        x: Math.max(0, (window.innerWidth - Math.min(300, window.innerWidth * 0.7)) / 2),
        y: Math.max(0, (window.innerHeight - Math.min(400, window.innerHeight * 0.5)) / 2),
      });
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: root.current,
          start: 'top top',
          end: '+=250%',
          scrub: 0.6,
          pin: true,
          invalidateOnRefresh: true,
          refreshPriority: 10,
        },
      });
      tl.fromTo(
        q('[data-media]'),
        { clipPath: () => `inset(${card().y}px ${card().x}px ${card().y}px ${card().x}px round 14px)` },
        { clipPath: 'inset(0px 0px 0px 0px round 0px)', duration: 1 },
      )
        .fromTo(q('[data-img]'), { scale: 1.35 }, { scale: 1, duration: 1 }, 0)
        .to(q('[data-left]'), { x: () => -window.innerWidth * 0.6, duration: 1 }, 0)
        .to(q('[data-right]'), { x: () => window.innerWidth * 0.6, duration: 1 }, 0)
        .to(q('[data-left], [data-right]'), { opacity: 0, duration: 0.3 }, 0.8)
        .to(q('[data-hint]'), { opacity: 0, duration: 0.2 }, 0)
        // walk through: keep zooming into the frame
        .to(q('[data-img]'), { scale: 1.9, duration: 1.4 }, 1)
        .to(q('[data-shade]'), { opacity: 0.78, duration: 0.6 }, 1)
        .from(q('[data-copy] > *'), { opacity: 0, y: 60, stagger: 0.12, duration: 0.6 }, 1.25);
    },
    { scope: root },
  );

  return (
    <section id="about" ref={root} className="relative h-[100svh] overflow-hidden bg-ink" aria-label="About">
      <div data-media className="absolute inset-0 overflow-hidden will-change-[clip-path]">
        <img data-img src="/ai2.jpg" alt="" className="h-full w-full object-cover" />
        <div data-shade className="absolute inset-0 bg-ink opacity-10" />
      </div>

      <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-[34vw] font-serif text-[16vw] leading-none md:gap-[24vw] md:text-[11vw]">
        <span data-left className="italic">About</span>
        <span data-right>me</span>
      </div>
      <p data-hint className="label absolute inset-x-0 bottom-10 text-center">Keep scrolling to walk in</p>

      <div data-copy className="absolute inset-0 mx-auto flex max-w-5xl flex-col justify-center px-6 md:px-10">
        <p className="label mb-6 text-signal">// 01 — About</p>
        <p className="font-serif text-4xl leading-[1.05] md:text-7xl">
          {about.lead} <span className="italic text-mute">{about.rest}</span>
        </p>
        <dl className="mt-12 grid grid-cols-3 gap-6 border-t border-white/15 pt-6">
          {about.stats.map((s) => (
            <div key={s.label}>
              <dt className="label">{s.label}</dt>
              <dd className="mt-2 font-mono text-3xl md:text-5xl">{s.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
