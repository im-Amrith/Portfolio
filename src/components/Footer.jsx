import { useEffect, useRef } from 'react';
import { gsap, useGSAP, prefersReducedMotion } from '../lib/gsap';
import Scramble from './Scramble';
import { profile } from '../content';
import { scrollToTarget } from '../lib/smooth';
import { createFluid } from './fluid/createFluid';

// Stretching letters: as the footer scrolls into view, each letter of the name
// pulls downward from its top edge, every one to a different length.
const STRETCH = [1.9, 2.8, 1.4, 3.2, 2.1, 1.3, 2.6, 1.7, 3.0, 2.3];

export default function Footer() {
  const root = useRef(null);
  const fluidRef = useRef(null);
  const name = profile.name.toUpperCase();

  // liquid chrome behind the footer; the pointer stirs it
  useEffect(() => {
    let fluid = null;
    try {
      fluid = createFluid(fluidRef.current, { eventTarget: root.current, reducedMotion: prefersReducedMotion() });
    } catch (err) {
      console.warn('fluid background disabled:', err);
    }
    return () => fluid?.destroy();
  }, []);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      gsap.fromTo(
        fluidRef.current,
        { '--tide': 0 },
        { '--tide': 1, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'top 15%', scrub: 0.6 } },
      );
      gsap.fromTo(
        '[data-letter]',
        { scaleY: 0.35 },
        {
          scaleY: (i) => STRETCH[i % STRETCH.length],
          ease: 'none',
          stagger: 0.03,
          scrollTrigger: { trigger: root.current, start: 'top 85%', end: 'bottom bottom', scrub: 0.6 },
        },
      );
    },
    { scope: root },
  );

  return (
    <footer ref={root} className="relative isolate overflow-hidden bg-ink px-5 pt-10 md:px-10">
      {/* the liquid rises like a tide as the footer scrolls in (--tide 0 -> 1) */}
      <div
        ref={fluidRef}
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          '--tide': prefersReducedMotion() ? 1 : 0,
          WebkitMaskImage: 'linear-gradient(to top, #000 calc(var(--tide) * 100%), transparent calc(var(--tide) * 100% + 35%))',
          maskImage: 'linear-gradient(to top, #000 calc(var(--tide) * 100%), transparent calc(var(--tide) * 100% + 35%))',
        }}
        aria-hidden="true"
      />
      <div className="grid gap-8 md:grid-cols-4">
        <div>
          <p className="label">Phone</p>
          <a href={profile.phoneHref} className="mt-1 block font-mono text-sm hover:text-signal">{profile.phone}</a>
        </div>
        <div>
          <p className="label">Based in</p>
          <p className="mt-1 font-mono text-sm">{profile.location}</p>
        </div>
        <div>
          <p className="label">Elsewhere</p>
          <ul className="mt-1 space-y-1">
            {profile.socials.map((s) => (
              <li key={s.label}>
                <a href={s.href} target="_blank" rel="noreferrer" className="font-mono text-sm uppercase tracking-[0.15em] hover:text-signal">
                  <Scramble text={s.label} trigger="hover" duration={0.6} /> ↗
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div className="md:text-right">
          <button onClick={() => scrollToTarget(0)} className="font-mono text-sm uppercase tracking-[0.15em] hover:text-signal">
            Back to top ↑
          </button>
        </div>
      </div>

      {/* room below the word for the longest stretch */}
      <div className="relative mt-16 h-[44vw] md:h-[40vw]" aria-hidden>
        <div className="flex w-full justify-between font-sans text-[16.5vw] font-bold leading-[0.72] tracking-tighter text-paper">
          {[...name].map((ch, i) => (
            <span key={i} data-letter className="inline-block origin-top will-change-transform">
              {ch}
            </span>
          ))}
        </div>
      </div>
      <p className="sr-only">{profile.name} {profile.surname}</p>

      <p className="label absolute inset-x-5 bottom-5 flex justify-between mix-blend-difference md:inset-x-10">
        <span className="text-white">© 2026 {profile.name} {profile.surname}</span>
      </p>
    </footer>
  );
}
