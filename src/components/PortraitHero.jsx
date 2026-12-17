import { useEffect, useRef } from 'react';
import { createPortraitHero } from './portrait-hero/portrait-hero.js';
import './portrait-hero/portrait-hero.css';
import { scrollToTarget } from '../lib/smooth';
import { profile } from '../content';

// Point-cloud portrait hero (3D bust with visor, 60k dots).
// No loader of its own: the .bin downloads while the site's Preloader runs, and
// the dots fly in once `ready` flips to true.
export default function PortraitHero({ ready }) {
  const ref = useRef(null);
  const hero = useRef(null);

  useEffect(() => {
    const el = ref.current;
    hero.current = createPortraitHero(el, {
      dataUrl: '/portrait/portrait-3d.bin',
      projectsHref: '/#work',
      name: `${profile.name} ${profile.surname}`.toUpperCase(),
      tagline: 'Building intelligent things.',
      logo: null,             // the fixed Nav already carries the name top-left
      grain: false,           // the site-wide .grain overlay covers it
      background: '#0b0b0a',  // tailwind `ink`, so the hero meets the next section seamlessly
      autoReveal: false,
    });
    // the pill scrolls with Lenis instead of jumping
    const onClick = (e) => {
      if (!e.target.closest('.ph-pill')) return;
      e.preventDefault();
      scrollToTarget('#work');
    };
    el.addEventListener('click', onClick);
    return () => {
      el.removeEventListener('click', onClick);
      hero.current?.destroy();
      hero.current = null;
    };
  }, []);

  useEffect(() => {
    if (ready) hero.current?.reveal();
  }, [ready]);

  // data-cursor-hide: the WebGL light is the cursor here, so the site dot steps aside
  return <section id="home" ref={ref} data-cursor-hide aria-label="Introduction" />;
}
