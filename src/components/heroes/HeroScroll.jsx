import { useEffect } from 'react';
import { ScrollTrigger, prefersReducedMotion } from '../../lib/gsap';
import { usePortraitHero, hostStyle } from './usePortraitHero';

// Layout 5 — Scroll-driven.
// The current layout's text (name left, tagline right), but the hero pins for
// one screen of scroll: the dots drift apart and fade while the camera eases
// back, the text fades out, and the next section takes over.
export default function HeroScroll({ ready }) {
  const { sectionRef, hostRef, heroRef } = usePortraitHero(ready, {
    ui: true,
    hint: 'Move the light · Scroll',
  });

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const host = hostRef.current;
    const st = ScrollTrigger.create({
      trigger: sectionRef.current,
      start: 'top top',
      end: '+=100%',
      pin: true,
      scrub: true,
      // the first pin on the page: measure it before every section below
      refreshPriority: 20,
      onUpdate: (self) => {
        const p = self.progress;
        heroRef.current?.setScatter(p);
        const ui = host.querySelector('.ph-ui');
        if (ui) ui.style.opacity = String(Math.max(0, 1 - p * 2.2));
      },
    });
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
    return () => st.kill();
  }, [sectionRef, hostRef, heroRef]);

  // the pin moves <section> into a GSAP spacer; React only ever touches this div
  return (
    <div>
      <section
        ref={sectionRef}
        id="home"
        data-cursor-hide
        className="relative h-[100svh] w-full overflow-hidden bg-ink"
        aria-label="Introduction"
      >
        <div ref={hostRef} style={hostStyle} />
      </section>
    </div>
  );
}
