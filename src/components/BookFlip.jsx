import { useRef } from 'react';
import { gsap, useGSAP } from '../lib/gsap';
import { experience, education } from '../content';

// Book flip: experience as a book whose leaves turn as you scroll.
// Each leaf hinges on the spine (CSS 3D); its front is a role, its back is a
// big chapter mark, so every spread reads "chapter | role".
function Page({ children, className = '' }) {
  return (
    <div className={`absolute inset-0 flex flex-col overflow-hidden rounded-r-md bg-paper p-5 text-ink [backface-visibility:hidden] md:p-9 ${className}`}>
      {children}
    </div>
  );
}

export default function BookFlip() {
  const root = useRef(null);
  const leaves = [...experience.map((e) => ({ type: 'role', ...e })), { type: 'edu' }];

  useGSAP(
    () => {
      const q = gsap.utils.selector(root);
      const els = q('[data-leaf]');
      const tl = gsap.timeline({
        defaults: { ease: 'power1.inOut' },
        scrollTrigger: {
          trigger: root.current,
          start: 'top top',
          end: () => `+=${window.innerHeight * (els.length + 0.5)}`,
          scrub: 0.8,
          pin: true,
          refreshPriority: 6,
        },
      });
      tl.from(q('[data-book]'), { rotateX: 35, y: 80, scale: 0.9, duration: 0.6 });
      els.forEach((leaf, i) => {
        tl.to(leaf, { rotateY: -180, duration: 1 }, 0.6 + i)
          // keep the stack order correct: flipped leaves pile up on the left
          .set(leaf, { zIndex: i + 1 }, 0.6 + i + 0.5)
          .to(q(`[data-shadow="${i}"]`), { opacity: 0.35, duration: 0.5, yoyo: true, repeat: 1 }, 0.6 + i);
      });
    },
    { scope: root },
  );

  return (
    <section id="experience" ref={root} className="relative flex h-[100svh] flex-col overflow-hidden bg-ink" aria-label="Experience">
      <div className="flex items-end justify-between px-5 pt-24 md:px-10">
        <p className="label text-signal">// 03 — Experience</p>
        <p className="label hidden md:block">Scroll to turn the page</p>
      </div>
      <div className="flex flex-1 items-center justify-center [perspective:2200px]">
        <div data-book className="relative h-[66svh] max-h-[620px] w-[88vw] max-w-[1000px] [perspective:2200px] md:w-[80vw]">
          {/* left base page (cover inside) */}
          <div className="absolute inset-y-0 left-0 hidden w-1/2 flex-col justify-between rounded-l-md bg-[#dcdad3] p-9 text-ink md:flex">
            <p className="font-mono text-xs uppercase tracking-[0.25em]">Chapter 03</p>
            <p className="font-serif text-7xl leading-[0.9]">
              Work,
              <br />
              <span className="italic">so far.</span>
            </p>
            <p className="font-mono text-xs uppercase tracking-[0.25em]">{experience.length} roles · 2025 — 2026</p>
          </div>
          {/* right base page (end) */}
          <div className="absolute inset-y-0 right-0 flex w-full flex-col items-center justify-center rounded-r-md bg-[#dcdad3] p-9 text-ink md:w-1/2">
            <p className="font-serif text-5xl italic">To be continued…</p>
            <p className="mt-4 font-mono text-xs uppercase tracking-[0.25em]">Open to internships & full-time roles</p>
          </div>

          {leaves.map((leaf, i) => (
            <div
              key={i}
              data-leaf
              className="absolute inset-y-0 right-0 w-full origin-left [transform-style:preserve-3d] md:w-1/2"
              style={{ zIndex: leaves.length - i + 10 }}
            >
              {/* front */}
              <Page>
                <div data-shadow={i} className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black to-transparent opacity-0" />
                {leaf.type === 'role' ? (
                  <>
                    <div className="flex justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-black/50 md:text-xs">
                      <span>{leaf.period}</span>
                      <span>p. {String(i * 2 + 1).padStart(2, '0')}</span>
                    </div>
                    <h3 className="mt-6 font-serif text-3xl leading-none md:mt-10 md:text-5xl">{leaf.role}</h3>
                    <p className="mt-3 font-mono text-xs uppercase tracking-[0.2em] text-signal">{leaf.company}</p>
                    <ul className="mt-auto space-y-3 text-sm leading-relaxed md:text-[15px]">
                      {leaf.points.map((p) => (
                        <li key={p} className="border-t border-black/15 pt-3">
                          {p}
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <>
                    <p className="font-mono text-xs uppercase tracking-[0.2em] text-black/50">Education</p>
                    <ul className="mt-auto space-y-5">
                      {education.map((e) => (
                        <li key={e.degree} className="border-t border-black/15 pt-4">
                          <p className="font-serif text-2xl leading-tight md:text-3xl">{e.degree}</p>
                          <p className="mt-1 flex justify-between font-mono text-[11px] uppercase tracking-[0.15em] text-black/60">
                            <span>{e.school} · {e.period}</span>
                            <span className="text-signal">{e.score}</span>
                          </p>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </Page>
              {/* back */}
              <Page className="items-center justify-center rounded-l-md rounded-r-none bg-[#dcdad3] [transform:rotateY(180deg)]">
                {/* the back of leaf i sits opposite leaf i+1, so it introduces that one */}
                <span className="font-serif text-[9rem] italic leading-none text-ink/90 md:text-[14rem]">
                  {!leaves[i + 1] ? '✺' : leaves[i + 1].type === 'edu' ? '§' : String(i + 2).padStart(2, '0')}
                </span>
                <span className="font-mono text-xs uppercase tracking-[0.25em] text-black/50">
                  {!leaves[i + 1] ? 'Fin' : leaves[i + 1].type === 'edu' ? 'Education' : leaves[i + 1].company}
                </span>
              </Page>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
