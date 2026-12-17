import Scramble from '../Scramble';
import { profile } from '../../content';
import { usePortraitHero, hostStyle, fullName } from './usePortraitHero';

// Layout 2 — Editorial frame.
// The old hero's editorial text wrapped around the bust: small mono labels top
// left and right, a large serif line bottom left, the role in the middle, and
// the CTA with a scroll cue bottom right.
export default function HeroEditorial({ ready }) {
  const { sectionRef, hostRef } = usePortraitHero(ready);

  return (
    <section
      ref={sectionRef}
      id="home"
      data-cursor-hide
      className="relative h-[100svh] w-full overflow-hidden bg-ink"
      aria-labelledby="hero-title"
    >
      <div ref={hostRef} style={hostStyle} />

      <div className="hero-ov pointer-events-none absolute inset-0 z-[3]">
        {/* soft floor so the bottom copy reads over the suit */}
        <div className="absolute inset-x-0 bottom-0 h-[42%] bg-gradient-to-t from-ink via-ink/70 to-transparent" />
        <h1 id="hero-title" className="sr-only">
          {fullName} — {profile.role}
        </h1>

        <div className="absolute inset-x-0 top-20 flex justify-between px-5 md:top-24 md:px-10">
          <p data-in className="label max-w-[45%] md:max-w-[14rem]" style={{ '--d': '0.2s' }}>
            Portfolio
            <br />
            Version 2.0 — 2026
          </p>
          <p data-in className="label max-w-[45%] text-right md:max-w-none" style={{ '--d': '0.3s' }}>
            {profile.location}
            <br />
            Available for work
          </p>
        </div>

        <div className="absolute inset-x-0 bottom-7 grid grid-cols-[1fr_auto] items-end gap-6 px-5 md:bottom-8 md:grid-cols-3 md:px-10">
          <p data-in className="font-serif text-4xl italic leading-[0.95] text-paper md:text-6xl" style={{ '--d': '0.45s' }}>
            {ready ? <Scramble text="Engineering" trigger="load" delay={1.6} /> : 'Engineering'}
            <br />
            <span className="text-mute">intelligence.</span>
          </p>
          <p data-in className="hidden max-w-sm justify-self-center text-sm leading-relaxed text-mute md:block" style={{ '--d': '0.6s' }}>
            {fullName} — {profile.role}. Building AI systems and the interfaces that make them feel human.
          </p>
          <div data-in className="flex flex-col items-end gap-4" style={{ '--d': '0.75s' }}>
            <p className="label hidden md:block">
              Move the light · Scroll <span className="inline-block animate-bounce">↓</span>
            </p>
            <a href="/#work" data-hero-work className="hero-pill pointer-events-auto">
              Explore my work <span aria-hidden="true">→</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
