import { useRef } from 'react';
import { gsap, ScrollTrigger, useGSAP, prefersReducedMotion } from '../lib/gsap';
import { skills } from '../content';

// Three looping rows whose speed and skew react to scroll velocity.
export default function SkillsMarquee() {
  const root = useRef(null);
  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const rows = gsap.utils.toArray('[data-row]', root.current);
      const loops = rows.map((row, i) =>
        gsap.to(row, { xPercent: i % 2 ? 0 : -50, startAt: { xPercent: i % 2 ? -50 : 0 }, duration: 40 + i * 8, ease: 'none', repeat: -1 }),
      );
      const skew = gsap.quickTo(rows, 'skewX', { duration: 0.4, ease: 'power3' });
      ScrollTrigger.create({
        trigger: root.current,
        start: 'top bottom',
        end: 'bottom top',
        refreshPriority: 8,
        onUpdate: (self) => {
          const v = gsap.utils.clamp(-1, 1, self.getVelocity() / 2500);
          loops.forEach((l) => l.timeScale(1 + Math.abs(v) * 5));
          skew(v * -8);
        },
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} className="overflow-hidden border-y border-white/10 py-14" aria-label="Skills">
      <p className="label mb-8 px-5 md:px-10">// Toolkit</p>
      {skills.map((row, i) => (
        <div key={i} className="whitespace-nowrap py-1">
          <div data-row className="inline-flex">
            {[0, 1].map((dup) => (
              <span key={dup} aria-hidden={dup === 1} className="inline-flex">
                {row.map((s) => (
                  <span key={s} className={`px-4 text-4xl md:text-7xl ${i === 1 ? 'font-serif italic text-paper' : 'font-sans font-extrabold uppercase text-white/20'}`}>
                    {s} <span className="mx-2 inline-block h-3 w-3 rounded-full bg-signal align-middle md:h-4 md:w-4" aria-hidden />
                  </span>
                ))}
              </span>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
