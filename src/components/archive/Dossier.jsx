import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { gsap, useGSAP, prefersReducedMotion } from '../../lib/gsap';
import { getLenis } from '../../lib/smooth';
import { archive } from './archiveData';
import Exhibit from './Exhibits';

const pad = (n) => String(n).padStart(2, '0');

// Full-screen dossier for one archive file. The sheet comes out folded in
// three and unfolds (top flap, then bottom flap) before its contents type in.
// Previous / next swap files in place; Esc or the red button closes it.
export default function Dossier({ index, onNavigate, onClose }) {
  const root = useRef(null);
  const busy = useRef(false);
  const navigated = useRef(false); // set by go(): the next index change is a page swap
  const file = archive[index];
  const n = archive.length;
  const prev = (index - 1 + n) % n;
  const next = (index + 1) % n;
  const reduced = prefersReducedMotion();

  // freeze the page behind
  useEffect(() => {
    const lenis = getLenis();
    lenis?.stop();
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = 'hidden';
    const lastFocus = document.activeElement;
    root.current?.querySelector('[data-close]')?.focus({ preventScroll: true });
    return () => {
      html.style.overflow = prevOverflow;
      lenis?.start();
      lastFocus?.focus?.({ preventScroll: true });
    };
  }, []);

  // unfold on open, re-file the contents on navigation
  useGSAP(
    () => {
      const content = '[data-d]';
      if (reduced) return;
      if (!navigated.current) {
        gsap
          .timeline()
          .from('[data-backdrop]', { opacity: 0, duration: 0.4 })
          .from('[data-sheet]', { yPercent: 60, scale: 0.55, rotate: -4, duration: 0.7, ease: 'power3.out' }, 0)
          .from('[data-fold="top"]', { rotateX: -178, duration: 0.75, ease: 'power2.inOut' }, 0.45)
          .from('[data-fold="bot"]', { rotateX: 178, duration: 0.75, ease: 'power2.inOut' }, 0.75)
          .from('[data-crease]', { opacity: 0, duration: 0.4 }, 1.3)
          .from(content, { opacity: 0, y: 24, duration: 0.6, ease: 'power3.out', stagger: 0.05 }, 1.25);
      } else {
        navigated.current = false;
        gsap.fromTo(content, { opacity: 0, x: 40 }, { opacity: 1, x: 0, duration: 0.55, ease: 'power3.out', stagger: 0.04 });
        root.current.querySelector('[data-scroll]').scrollTop = 0;
      }
    },
    { scope: root, dependencies: [index] },
  );

  const go = (i) => {
    if (busy.current || i === index) return;
    if (reduced) return onNavigate(i);
    busy.current = true;
    navigated.current = true;
    gsap.to(root.current.querySelectorAll('[data-d]'), {
      opacity: 0,
      x: -40,
      duration: 0.3,
      ease: 'power2.in',
      stagger: 0.02,
      onComplete: () => {
        busy.current = false;
        onNavigate(i);
      },
    });
  };

  const close = () => {
    if (busy.current) return;
    if (reduced) return onClose();
    busy.current = true;
    const q = gsap.utils.selector(root);
    gsap
      .timeline({ onComplete: onClose })
      .to(q('[data-d]'), { opacity: 0, duration: 0.2 })
      .to(q('[data-fold="bot"]'), { rotateX: 178, duration: 0.45, ease: 'power2.in' })
      .to(q('[data-fold="top"]'), { rotateX: -178, duration: 0.45, ease: 'power2.in' }, '-=0.2')
      .to(q('[data-sheet]'), { yPercent: 70, scale: 0.5, rotate: 4, opacity: 0, duration: 0.45, ease: 'power3.in' })
      .to(q('[data-backdrop]'), { opacity: 0, duration: 0.3 }, '<');
  };

  // keyboard: Esc closes, arrows page through the files
  const keys = useRef({});
  useEffect(() => {
    keys.current = { close, prev: () => go(prev), next: () => go(next) };
  });
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') keys.current.close();
      else if (e.key === 'ArrowLeft') keys.current.prev();
      else if (e.key === 'ArrowRight') keys.current.next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return createPortal(
    <div ref={root} className="fixed inset-0 z-[150] flex items-center justify-center font-suisse" role="dialog" aria-modal="true" aria-labelledby="dossier-title">
      <div data-backdrop className="absolute inset-0 bg-black/75 backdrop-blur-[6px]" onClick={close} />

      <div data-sheet className="arc-dossier-sheet relative h-[94svh] w-[min(1240px,96vw)] [perspective:2400px]">
        {/* the paper, in three folded panels */}
        <div data-fold="top" className="arc-fold arc-fold--top arc-paper rounded-t-[4px]" />
        <div data-fold="mid" className="arc-fold arc-fold--mid arc-paper" />
        <div data-fold="bot" className="arc-fold arc-fold--bot arc-paper rounded-b-[4px] shadow-[0_40px_80px_rgba(0,0,0,0.6)]" />
        <div data-crease className="arc-crease top-[calc(100%/3-9px)]" />
        <div data-crease className="arc-crease top-[calc(200%/3-9px)]" />

        {/* contents */}
        <div data-scroll data-lenis-prevent className="arc-dossier-scroll absolute inset-0 overflow-y-auto text-paper">
          {/* header */}
          <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-paper/15 bg-[#121211]/90 px-5 py-4 backdrop-blur md:px-10">
            <p data-d className="font-mono text-[10px] uppercase tracking-[0.18em] text-paper/60 md:text-[11px]">
              <span className="hidden sm:inline">
                Archive <span className="opacity-40">/</span> Experience <span className="opacity-40">/</span>{' '}
              </span>
              <span className="text-paper">File {file.no}</span>
            </p>
            <div data-d className="flex items-center gap-2">
              <button type="button" onClick={() => go(prev)} className="rounded-full border border-paper/25 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.16em] hover:bg-paper hover:text-ink md:px-4 md:text-[11px]">
                ← <span className="hidden sm:inline">Prev file</span>
              </button>
              <span className="hidden whitespace-nowrap px-1 font-mono text-[11px] tabular-nums sm:inline">
                {file.no} / {pad(n)}
              </span>
              <button type="button" onClick={() => go(next)} className="rounded-full border border-paper/25 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.16em] hover:bg-paper hover:text-ink md:px-4 md:text-[11px]">
                <span className="hidden sm:inline">Next file</span> →
              </button>
              <button
                type="button"
                data-close
                onClick={close}
                aria-label="Close dossier"
                className="ml-2 grid h-10 w-10 place-items-center rounded-full bg-signal text-lg text-ink transition-transform hover:rotate-90"
              >
                ✕
              </button>
            </div>
          </header>

          <div className="px-5 pb-16 pt-10 md:px-10 md:pt-14">
            {/* title block */}
            <div className="relative grid grid-cols-1 gap-6 md:grid-cols-12">
              <div className="md:col-span-9">
                <p data-d className="inline-flex items-center gap-3 rounded-t-md px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.2em]" style={{ background: file.paper }}>
                  <b>{file.no}</b> {file.category}
                </p>
                <h3 id="dossier-title" data-d className="mt-4 text-[clamp(2.4rem,6.4vw,6.2rem)] font-semibold leading-[0.9] tracking-[-0.045em]">
                  {file.org}
                </h3>
                <p data-d className="mt-3 font-times text-[clamp(1.5rem,2.8vw,2.6rem)] italic leading-tight text-paper/80">
                  {file.role}
                </p>
              </div>
              <div data-d className="pointer-events-none absolute -top-4 right-0 md:static md:col-span-3 md:flex md:justify-end">
                <span className="arc-stamp arc-stamp--round h-[84px] w-[84px] rotate-[12deg] text-[8px] leading-tight text-signal md:h-[130px] md:w-[130px] md:text-[10px]">
                  <span>Verified</span>
                  <span className="text-[16px]">{file.year}</span>
                  <span>Record</span>
                </span>
              </div>
            </div>

            <dl data-d className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-sm border border-paper/20 bg-paper/20 font-mono text-[10px] uppercase tracking-[0.16em] md:grid-cols-4 md:text-[11px]">
              {[
                ['Period', file.period],
                ['Class', file.category],
                ['Reference', file.code],
                ['Status', 'Archived · complete'],
              ].map(([k, v]) => (
                <div key={k} className="bg-[#121211] px-4 py-3">
                  <dt className="text-paper/50">{k}</dt>
                  <dd className="mt-1">{v}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-12 grid grid-cols-1 gap-12 md:grid-cols-12 md:gap-10">
              {/* visual + evidence */}
              <div className="md:col-span-7">
                <figure data-d className="arc-paper rounded-[3px] p-3 shadow-[0_20px_40px_rgba(0,0,0,0.45)]" style={{ '--paper': '#181817' }}>
                  <div className="arc-paper overflow-hidden" style={{ '--paper': '#0f0f0e' }}>
                    <Exhibit kind={file.exhibit} className="block h-auto w-full" />
                  </div>
                  <figcaption className="mt-2 flex justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-paper/60">
                    <span>Fig. {file.no}A · {file.org}</span>
                    <span>Exhibit A</span>
                  </figcaption>
                </figure>

                <p data-d className="mt-12 font-mono text-[11px] uppercase tracking-[0.2em] text-paper/60">Supporting evidence</p>
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {file.evidence.map((e, k) => (
                    <div
                      key={e.label}
                      data-d
                      className="arc-paper relative overflow-hidden rounded-[2px] p-5 shadow-[0_10px_24px_rgba(0,0,0,0.45)]"
                      style={{ '--paper': k ? '#1c1c1a' : '#222220', rotate: `${k ? 1.2 : -1}deg` }}
                    >
                      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-paper/70">
                        Exhibit {String.fromCharCode(66 + k)}
                      </p>
                      <p className="mt-3 text-[clamp(2.6rem,4.6vw,4rem)] font-semibold leading-none tracking-[-0.04em]">{e.value}</p>
                      <p className="mt-2 text-sm font-semibold">{e.label}</p>
                      <p className="font-times text-base italic text-paper/75">{e.note}</p>
                      <span className="arc-stamp absolute bottom-4 right-4 rotate-[-10deg] text-[10px] text-mute">{file.period.split(' to ')[0]} recd</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* story + contributions */}
              <div className="md:col-span-5">
                <p data-d className="font-mono text-[11px] uppercase tracking-[0.2em] text-paper/60">The story</p>
                <p data-d className="mt-4 font-times text-[clamp(1.35rem,2vw,1.75rem)] italic leading-snug">{file.story[0]}</p>
                {file.story.slice(1).map((s) => (
                  <p key={s} data-d className="mt-4 text-base leading-relaxed text-paper/85">
                    {s}
                  </p>
                ))}

                <p data-d className="mt-12 font-mono text-[11px] uppercase tracking-[0.2em] text-paper/60">Contributions</p>
                <ol className="mt-4 border-t border-paper/20">
                  {file.contributions.map((c, k) => (
                    <li key={c} data-d className="grid grid-cols-[2.5rem_1fr] gap-2 border-b border-paper/20 py-4 text-[15px] leading-relaxed">
                      <span className="font-mono text-[11px] text-signal">{pad(k + 1)}</span>
                      <span>{c}</span>
                    </li>
                  ))}
                </ol>

                <p data-d className="mt-12 font-mono text-[11px] uppercase tracking-[0.2em] text-paper/60">Tools on file</p>
                <ul data-d className="mt-4 flex flex-wrap gap-2">
                  {file.stack.map((s) => (
                    <li key={s} className="rounded-full border border-paper/30 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.12em]">
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* next file */}
            <button
              type="button"
              data-d
              onClick={() => go(next)}
              className="group mt-20 flex w-full items-end justify-between gap-6 border-t border-paper/25 pt-6 text-left"
            >
              <span>
                <span className="block font-mono text-[11px] uppercase tracking-[0.2em] text-paper/60">
                  Next file · {archive[next].no} {archive[next].category}
                </span>
                <span className="mt-2 block text-[clamp(1.8rem,4vw,3.6rem)] font-semibold leading-none tracking-[-0.04em]">
                  {archive[next].org}
                </span>
              </span>
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-paper text-xl text-ink transition-transform group-hover:translate-x-2">→</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
