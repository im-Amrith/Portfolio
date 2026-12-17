import { useEffect, useRef } from 'react';
import { ScrollTrigger, prefersReducedMotion } from '../../lib/gsap';
import { profile } from '../../content';
import { usePortraitHero, hostStyle, fullName } from './usePortraitHero';
import { createFluid } from '../fluid/createFluid';
import { signalVec } from '../../lib/palette';

// Layout 4 — Name behind the figure (+ layout 5's scroll with `scroll`).
// Your full name runs the full width at visor height: AMRITHESH huge, S MENON
// right-aligned under its end. It is screen-blended so the dots stay on top and
// the bust reads as standing in front of it; a brighter copy shows only where
// the cursor light is.
// With `scroll`, the hero pins for one screen: the dots drift apart while the
// camera eases back, and the name's letters spread and fade with them.
export default function HeroNameBehind({ ready, scroll = false }) {
  // pure black canvas: it is screen-blended onto the fluid, so black adds nothing
  const { sectionRef, hostRef, heroRef } = usePortraitHero(ready, { background: '#000000' });
  const ovRef = useRef(null);
  const litRef = useRef(null);
  const fluidRef = useRef(null);

  // a dim, silky fluid behind the dots; the pointer stirs it. It starts once
  // the preloader is done, so it never competes with the first load.
  useEffect(() => {
    if (!ready) return;
    let fluid = null;
    try {
      fluid = createFluid(fluidRef.current, {
        eventTarget: sectionRef.current,
        reducedMotion: prefersReducedMotion(),
        look: 'smoke',
        tint: signalVec(),
      });
    } catch (err) {
      console.warn('hero fluid disabled:', err);
    }
    return () => fluid?.destroy();
  }, [ready, sectionRef]);

  // follow the WebGL light (pointer or its idle orbit) with the lit copy's mask
  useEffect(() => {
    let raf = 0;
    let visible = true;
    const section = sectionRef.current;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(tick);
    });
    io.observe(section);
    function tick() {
      raf = 0;
      if (!visible) return;
      raf = requestAnimationFrame(tick);
      const hero = heroRef.current;
      const el = litRef.current;
      if (!hero || !el) return;
      const { x, y, on } = hero.getLightScreen();
      // the name is centred, so convert section px into its own box
      const box = el.getBoundingClientRect();
      const sec = section.getBoundingClientRect();
      el.style.setProperty('--lx', `${x - (box.left - sec.left)}px`);
      el.style.setProperty('--ly', `${y - (box.top - sec.top)}px`);
      el.style.visibility = on > 0.01 ? 'visible' : 'hidden';
    }
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [sectionRef, heroRef]);

  // scroll: pin for one screen, scatter the dots, spread and fade the name
  useEffect(() => {
    if (!scroll || prefersReducedMotion()) return;
    const ov = ovRef.current;
    const st = ScrollTrigger.create({
      trigger: sectionRef.current,
      start: 'top top',
      end: '+=100%',
      pin: true,
      scrub: true,
      // the first pin on the page: measure it before every section below
      refreshPriority: 20,
      onUpdate: (self) => {
        heroRef.current?.setScatter(self.progress);
        ov.style.setProperty('--p', self.progress.toFixed(4));
      },
    });
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
    return () => {
      st.kill();
      ov.style.removeProperty('--p');
    };
  }, [scroll, sectionRef, heroRef]);

  const name = (
    <>
      <span className="hn-first">{profile.name.toUpperCase()}</span>
      <span className="hn-last">{profile.surname.toUpperCase()}</span>
    </>
  );

  // the pin moves <section> into a GSAP spacer; React only ever touches this div
  return (
    <div>
      <section
        ref={sectionRef}
        id="home"
        data-cursor-hide
        className="relative h-[100svh] w-full overflow-hidden bg-ink"
        aria-labelledby="hero-title"
      >
        <div ref={fluidRef} className="pointer-events-none absolute inset-0" aria-hidden="true" />
        {/* the dots screen onto the fluid: black stays see-through */}
        <div ref={hostRef} style={{ ...hostStyle, mixBlendMode: 'screen' }} />

        {/* no z-index here: the name has to blend with the canvas underneath */}
        <div ref={ovRef} className="hero-ov pointer-events-none absolute inset-0">
          <h1 id="hero-title" className="sr-only">
            {fullName} — {profile.role}
          </h1>
          <div data-in className="absolute inset-0" style={{ '--d': '0s' }} aria-hidden="true">
            <p className="hero-name is-dim">{name}</p>
            <p ref={litRef} className="hero-name is-lit">{name}</p>
          </div>

          <div className="hero-scroll-fade absolute inset-0">
            <div className="absolute inset-x-0 bottom-0 h-[22%] bg-gradient-to-t from-ink via-ink/60 to-transparent" />
            <p data-in className="label absolute bottom-24 left-5 right-5 md:bottom-8 md:left-10 md:right-auto" style={{ '--d': '0.5s' }}>
              {profile.role} · {profile.location}
            </p>
            <a
              href="/#work"
              data-hero-work
              data-in
              className="hero-pill pointer-events-auto absolute bottom-6 right-5 md:right-10"
              style={{ '--d': '0.7s' }}
            >
              Explore my work <span aria-hidden="true">→</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
