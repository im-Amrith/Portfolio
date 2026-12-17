import { useRef } from 'react';
import { gsap, useGSAP, prefersReducedMotion } from '../lib/gsap';
import { collage, profile } from '../content';
import Scramble from './Scramble';
import WarpedGrid from './WarpedGrid';
import Footer from './Footer';

// Moodboard + contact as one pinned scene:
//   1. a pile of moodboard prints files itself into a grid,
//   2. the prints spread out into a frame and the contact line appears inside it,
//   3. the prints drop away into the footer, whose liquid rises to meet them.
// Target spots on the frame, as fractions of the section (centre = 0.5, 0.5).
function frameSpot(i, n, wide) {
  // an ellipse around the centre, starting top-left, skipping the middle
  const a = -Math.PI * 0.78 + (i / n) * Math.PI * 2;
  const rx = wide ? 0.42 : 0.47;
  const ry = wide ? 0.36 : 0.43;
  return { x: 0.5 + Math.cos(a) * rx, y: 0.53 + Math.sin(a) * ry };
}

export default function MoodContact() {
  const root = useRef(null);

  useGSAP(
    () => {
      const q = gsap.utils.selector(root);
      const tiles = q('[data-tile]');
      const grid = q('[data-grid]')[0];
      const rand = gsap.utils.random;
      if (prefersReducedMotion()) {
        gsap.set(q('[data-mood]'), { opacity: 0 });
        return;
      }

      const box = () => ({ w: root.current.clientWidth, h: root.current.clientHeight, wide: root.current.clientWidth >= 768 });
      // a tile's untransformed centre, in section coordinates
      const centre = (el) => ({ x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop + el.offsetHeight / 2 });
      const spot = (i) => {
        const { w, h, wide } = box();
        const s = frameSpot(i, tiles.length, wide);
        return { x: s.x * w, y: s.y * h };
      };
      const frameScale = (el) => {
        const { w, h, wide } = box();
        return Math.min((wide ? 0.12 : 0.17) * w / el.offsetWidth, (wide ? 0.2 : 0.1) * h / el.offsetHeight);
      };

      const tl = gsap.timeline({
        defaults: { ease: 'power2.inOut' },
        scrollTrigger: {
          trigger: root.current,
          start: 'top top',
          end: '+=340%',
          scrub: 0.8,
          pin: true,
          invalidateOnRefresh: true,
          refreshPriority: 5,
        },
      });

      // 1. pile -> grid
      tl.from(tiles, {
        x: (i, el) => {
          const g = grid.offsetLeft + grid.offsetWidth / 2;
          return g - centre(el).x + rand(-160, 160);
        },
        y: (i, el) => {
          const g = grid.offsetTop + grid.offsetHeight / 2;
          return g - centre(el).y + rand(-90, 90);
        },
        rotate: () => rand(-28, 28),
        scale: () => rand(0.7, 1.15),
        stagger: { each: 0.04, from: 'random' },
      }).from(q('[data-head]'), { opacity: 0, y: 40, duration: 0.3 }, 0.6);

      // 2. grid -> frame, contact appears in the middle
      tl.addLabel('frame', 1.7)
        .to(tiles, {
          x: (i, el) => spot(i).x - centre(el).x,
          y: (i, el) => spot(i).y - centre(el).y,
          scale: (i, el) => frameScale(el),
          rotate: () => rand(-9, 9),
          duration: 1,
          stagger: { each: 0.025, from: 'center' },
        }, 'frame')
        .to(q('[data-mood]'), { opacity: 0, y: -30, duration: 0.4 }, 'frame')
        .fromTo(q('[data-warp]'), { opacity: 0 }, { opacity: 1, duration: 0.8 }, 'frame+=0.3')
        .from(q('[data-line] > span'), { yPercent: 110, duration: 0.7, ease: 'power3.out', stagger: 0.1 }, 'frame+=0.55')
        .from(q('[data-cta]'), { opacity: 0, y: 30, duration: 0.5, stagger: 0.08 }, 'frame+=0.9');

      // 3. hold, then the prints drop away towards the footer
      tl.addLabel('drop', '+=0.6')
        .to(tiles, {
          y: (i, el) => spot(i).y - centre(el).y + box().h * rand(0.75, 1.05),
          rotate: () => rand(-40, 40),
          opacity: 0.0,
          duration: 1,
          ease: 'power2.in',
          stagger: { each: 0.03, from: 'edges' },
        }, 'drop')
        .to(q('[data-fade]'), { opacity: 1, duration: 1, ease: 'none' }, 'drop+=0.2');
    },
    { scope: root },
  );

  return (
    <>
      {/* React owns this wrapper; ScrollTrigger's pin-spacer goes inside it */}
      <div>
        <section ref={root} className="relative flex h-[100svh] flex-col overflow-hidden bg-ink px-5 pb-8 pt-24 md:px-10" aria-label="Moodboard and contact">
          <div data-warp className="absolute inset-0 opacity-0">
            <WarpedGrid />
          </div>

          <div data-mood className="relative z-20 mb-6 flex items-end justify-end">
            <Scramble data-head as="p" text="Things that rewire my brain" className="font-serif text-2xl italic md:text-4xl" />
          </div>

          <div data-grid className="grid flex-1 grid-cols-3 grid-rows-4 gap-2 md:grid-cols-6 md:grid-rows-2 md:gap-3">
            {collage.map((src, i) => (
              <div data-tile key={src} className="relative overflow-hidden rounded-md bg-coal shadow-2xl will-change-transform" style={{ zIndex: (i * 7) % 12 }}>
                <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
              </div>
            ))}
          </div>

          {/* contact, framed by the prints */}
          <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center px-6 text-center">
            <h2 className="font-serif text-[15vw] leading-[0.86] md:text-[8.4vw]">
              <span data-line className="block overflow-hidden pb-[0.06em]">
                <span className="block">Let&rsquo;s build</span>
              </span>
              <span data-line className="block overflow-hidden pb-[0.08em]">
                <span className="block">
                  <span className="italic text-mute">something</span>{' '}
                  <span className="inline-block h-[0.16em] w-[0.16em] rounded-full bg-signal align-baseline" aria-hidden />
                </span>
              </span>
            </h2>
            <a
              data-cta
              href={`mailto:${profile.email}`}
              data-cursor="Write"
              className="pointer-events-auto mt-8 inline-block border-b border-white/30 pb-1 font-mono text-base tracking-wide hover:border-signal md:text-2xl"
            >
              <Scramble text={profile.email} trigger="hover" duration={0.8} />
            </a>
            <p data-cta className="mt-5 font-mono text-[11px] uppercase tracking-[0.2em] text-mute">
              Open to internships, freelance and full-time roles
            </p>
          </div>

          {/* the floor goes dark as the prints fall: hands over to the footer */}
          <div data-fade className="pointer-events-none absolute inset-x-0 bottom-0 z-40 h-[45%] bg-gradient-to-b from-transparent to-ink opacity-0" />
        </section>
        {/* nav target: the end of the pin, where the contact line is showing */}
        <div id="contact" aria-hidden="true" className="relative -top-[100svh] h-0" />
      </div>
      <Footer />
    </>
  );
}
