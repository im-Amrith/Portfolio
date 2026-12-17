import { useEffect, useRef } from 'react';
import { createPortraitHero } from '../portrait-hero/portrait-hero.js';
import '../portrait-hero/portrait-hero.css';
import './heroes.css';
import { scrollToTarget } from '../../lib/smooth';
import { profile } from '../../content';

export const fullName = `${profile.name} ${profile.surname}`;

/**
 * Shared setup for every hero layout: the WebGL portrait lives in `hostRef`
 * (absolutely filling the section) and the layout draws its own text on top.
 *
 *   const { sectionRef, hostRef, heroRef } = usePortraitHero(ready, { figureX: 0.2 });
 *
 * Any element with [data-hero-work] (or the built-in pill) scrolls to #work.
 * `options` is read once, on mount.
 */
export function usePortraitHero(ready, options = {}) {
  const sectionRef = useRef(null);
  const hostRef = useRef(null);
  const heroRef = useRef(null);
  const opts = useRef(options);

  useEffect(() => {
    const hero = createPortraitHero(hostRef.current, {
      dataUrl: '/portrait/portrait-3d.bin',
      projectsHref: '/#work',
      name: fullName.toUpperCase(),
      logo: null,             // the fixed Nav carries the name top-left
      grain: false,           // the site-wide .grain overlay covers it
      background: '#0b0b0a',  // tailwind `ink`: no seam with the next section
      autoReveal: false,      // wait for the site Preloader
      ui: false,              // layouts draw their own text
      ...opts.current,
    });
    heroRef.current = hero;

    const section = sectionRef.current;
    const onClick = (e) => {
      if (!e.target.closest('[data-hero-work], .ph-pill')) return;
      e.preventDefault();
      scrollToTarget('#work');
    };
    section.addEventListener('click', onClick);
    return () => {
      section.removeEventListener('click', onClick);
      hero.destroy();
      heroRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (ready) heroRef.current?.reveal();
  }, [ready]);

  return { sectionRef, hostRef, heroRef };
}

// The canvas host: fills the section, sits under the layout's text.
export const hostStyle = { position: 'absolute', inset: 0, height: '100%' };
