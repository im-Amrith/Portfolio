import { useEffect, useRef } from 'react';
import { gsap, ScrollTrigger, useGSAP, prefersReducedMotion } from '../../lib/gsap';
import { about, profile } from '../../content';
import { createBadge } from './createBadge';
import { drawBack, drawFront, drawStrap, loadFonts, loadImage } from './badgeTextures';

const FULL_NAME = `${profile.name} ${profile.surname}`;

// About: split layout. Left, an ID badge on a lanyard (Three.js + XPBD physics):
// it swings in, can be dragged (the strap stretches and springs back) and
// flips to its contact side on click. Right, the about copy.
export default function AboutBadge() {
  const root = useRef(null);
  const hostRef = useRef(null);
  const badgeRef = useRef(null);
  const entered = useRef(false);

  // build the badge once the fonts and photo are ready
  useEffect(() => {
    let alive = true;
    let badge = null;
    (async () => {
      const [, photo] = await Promise.all([loadFonts(), loadImage('/about/amrithesh.jpg')]);
      if (!alive) return;
      badge = createBadge(hostRef.current, {
        front: drawFront(photo, { first: profile.name, last: profile.surname, role: profile.role }),
        back: drawBack({
          email: profile.email,
          phone: profile.phone,
          phoneHref: profile.phoneHref,
          location: profile.location,
          links: profile.socials,
        }),
        strap: drawStrap(`${FULL_NAME.toUpperCase()}  ·  ${profile.role.toUpperCase()}`),
        reducedMotion: prefersReducedMotion(),
        eventTarget: root.current,
      });
      badgeRef.current = badge;
      if (entered.current) badge.drop();
    })();
    return () => {
      alive = false;
      badge?.destroy();
      badgeRef.current = null;
    };
  }, []);

  useGSAP(
    () => {
      // swing the badge in the first time the section comes into view
      ScrollTrigger.create({
        trigger: root.current,
        start: 'top 65%',
        once: true,
        onEnter: () => {
          entered.current = true;
          badgeRef.current?.drop();
        },
      });
      if (prefersReducedMotion()) return;
      gsap.from(root.current.querySelectorAll('[data-reveal]'), {
        y: 40,
        opacity: 0,
        duration: 1,
        ease: 'power3.out',
        stagger: 0.09,
        scrollTrigger: { trigger: root.current, start: 'top 60%', once: true },
      });
    },
    { scope: root },
  );

  return (
    <section id="about" ref={root} className="relative overflow-hidden bg-ink" aria-labelledby="about-title">
      <div className="grid min-h-[100svh] grid-cols-1 lg:grid-cols-2">
        {/* left: room for the badge (the canvas itself spans the section, above the copy) */}
        <div className="relative h-[78svh] lg:h-[100svh]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_55%,rgb(var(--signal-rgb)/0.10),transparent_70%)]"
          />
        </div>

        {/* right: the details (Suisse Int'l, with Times italics) */}
        <div className="relative flex flex-col justify-center px-5 pb-20 pt-6 font-suisse md:px-10 lg:py-24 lg:pl-4 lg:pr-16">
          <h2 id="about-title" data-reveal className="max-w-2xl text-4xl font-semibold leading-[1.02] tracking-[-0.03em] md:text-5xl xl:text-6xl">
            {about.lead}{' '}
            <span className="font-times font-normal italic tracking-[-0.01em] text-mute">{about.rest}</span>
          </h2>

          <p data-reveal className="mt-8 max-w-xl text-base leading-relaxed text-mute">
            I&rsquo;m {FULL_NAME}, an AI engineer and full-stack developer based in {profile.location}. I like the whole
            stack, from training the model to shipping the interface people actually <span className="font-times italic text-paper">touch</span>.
          </p>

          <div data-reveal className="mt-12 flex border-t border-white/15 pt-6 flex-wrap items-center gap-x-6 gap-y-3 text-sm">
            <a href={`mailto:${profile.email}`} className="text-paper underline decoration-signal underline-offset-4 hover:text-signal">
              {profile.email}
            </a>
            {profile.socials.map((s) => (
              <a key={s.label} href={s.href} target="_blank" rel="noreferrer" className="font-times text-base italic text-mute hover:text-paper">
                {s.label} ↗
              </a>
            ))}
          </div>
        </div>
      </div>

      <div
        ref={hostRef}
        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[78svh] lg:h-[100svh]"
        role="img"
        aria-label={`ID badge of ${FULL_NAME} hanging from a lanyard`}
      />
    </section>
  );
}
