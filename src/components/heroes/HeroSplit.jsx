import { RiftLink } from '../Rift';
import { about, profile } from '../../content';
import { usePortraitHero, hostStyle } from './usePortraitHero';

// Layout 3 — Off-centre split.
// Desktop: the bust slides right and runs off the edge; the left column carries
// a big serif name, the role, a two-line intro and real calls to action.
// Phones / portrait tablets: bust up top, copy at the bottom over a dark scrim.
export default function HeroSplit({ ready }) {
  const { sectionRef, hostRef } = usePortraitHero(ready, {
    figureX: 0.2,           // share of the width the figure moves right (desktop)
    stackedTopMargin: 0.1,  // phones: head high, copy below
  });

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
        <div className="hero-split-scrim absolute inset-x-0 bottom-0 flex flex-col justify-end px-5 pb-8 pt-24 lg:inset-y-0 lg:left-0 lg:right-auto lg:w-[46%] lg:justify-center lg:pb-0 lg:pl-10 lg:pt-0 xl:pl-16">
          <p data-in className="label mb-5" style={{ '--d': '0.2s' }}>
            {profile.role}
          </p>
          <h1
            id="hero-title"
            data-in
            className="font-serif text-[clamp(52px,7.4vw,124px)] leading-[0.86] tracking-[-0.02em] text-paper"
            style={{ '--d': '0.3s' }}
          >
            {profile.name}
            <br />
            <span className="italic text-mute">{profile.surname}</span>
          </h1>
          <p data-in className="mt-6 max-w-md text-sm leading-relaxed text-mute md:text-base" style={{ '--d': '0.45s' }}>
            <span className="text-paper">{about.lead}</span> {about.rest}
          </p>
          <div data-in className="pointer-events-auto mt-8 flex flex-wrap items-center gap-3" style={{ '--d': '0.6s' }}>
            <a href="/#work" data-hero-work className="hero-pill">
              Explore my work <span aria-hidden="true">→</span>
            </a>
            <RiftLink
              to="/projects"
              className="rounded-lg border border-white/25 px-4 py-[10px] font-mono text-xs tracking-[0.02em] text-paper transition-colors hover:border-white/60"
            >
              All projects
            </RiftLink>
          </div>
        </div>

        <p data-in className="label absolute bottom-8 right-5 hidden md:right-10 lg:block" style={{ '--d': '0.8s' }}>
          Move the light
        </p>
      </div>
    </section>
  );
}
