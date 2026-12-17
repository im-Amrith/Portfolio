import { useEffect, useRef, useState } from "react";
import { sound } from "../../lib/sound";
import { gsap, useGSAP, prefersReducedMotion } from "../../lib/gsap";
import { archive } from "./archiveData";
import Exhibit from "./Exhibits";
import Clip from "./Clip";
import Dossier from "./Dossier";
import "./archive.css";

const TILT = [-1.4, 0.9, -0.6, 1.2];

function Folder({ file, i, front, onHover, onOpen }) {
  return (
    <div
      data-folder={i}
      data-front={front}
      role="button"
      tabIndex={0}
      aria-label={`Open file ${file.no}: ${file.org}, ${file.role}`}
      className="arc-folder"
      style={{
        "--folder": file.paper,
        "--tab-x": `${4 + i * 23.5}%`,
        "--tilt": `${TILT[i]}deg`,
        zIndex: front ? 20 : i + 1,
      }}
      onMouseEnter={() => onHover(i)}
      onFocus={() => onHover(i)}
      onClick={() => onOpen(i)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen(i);
        }
      }}
    >
      <div className="arc-lift">
        <div className="arc-tab arc-paper">
          <span className="font-semibold">{file.no}</span>
          <span>{file.category}</span>
        </div>
        <div className="arc-back arc-paper" />
        {front && <div className="arc-sheet arc-paper" />}
        <div className="arc-flap arc-paper flex flex-col px-5 pb-5 pt-3 md:px-8 md:pb-8 md:pt-3.5">
          {/* the strip a lifted folder reveals */}
          <div className="flex items-start justify-between gap-4 font-mono text-[10px] uppercase tracking-[0.16em] md:text-[11px]">
            <span className="truncate">
              {file.org} · {file.role}
            </span>
            <span className="shrink-0 opacity-60">{file.code}</span>
          </div>

          {front && (
            <>
              <Clip className="arc-clip right-[14%]" />
              <div className="mt-auto">
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] opacity-60">
                  File {file.no} / {String(archive.length).padStart(2, "0")} ·{" "}
                  {file.category}
                </p>
                <h3 className="mt-3 font-suisse text-[clamp(1.8rem,3.6vw,3.6rem)] font-semibold leading-[0.95] tracking-[-0.035em]">
                  {file.org}
                </h3>
                <p className="mt-2 font-times text-[clamp(1.2rem,2vw,1.9rem)] italic leading-tight">
                  {file.role}
                </p>
                <div className="mt-6 flex items-end justify-between gap-4">
                  <dl className="grid grid-cols-2 gap-x-6 gap-y-1 rounded-sm border border-paper/10 bg-paper/[0.04] px-4 py-3 font-mono text-[10px] uppercase tracking-[0.14em] ">
                    <dt className="opacity-50">Period</dt>
                    <dd>{file.period}</dd>
                    <dt className="opacity-50">Class</dt>
                    <dd>{file.category}</dd>
                  </dl>
                  <span className="hidden font-mono text-[10px] uppercase tracking-[0.18em] opacity-70 md:block">
                    Open dossier ↗
                  </span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// Experience as a digitized physical archive: an index, a stack of folders
// (hover lifts one and previews it, click opens its dossier), and a preview
// plate of the file in focus.
export default function ExperienceArchive() {
  const root = useRef(null);
  const [front, setFront] = useState(0); // folder at the front of the stack
  const [focus, setFocus] = useState(0); // file shown in the preview
  const [open, setOpen] = useState(null); // file open as a dossier
  const file = archive[focus];
  // an open file muffles the music, like a door closing
  useEffect(() => sound.setFlag("dossier", open !== null), [open]);

  const bringFront = (i) => {
    setFocus(i);
    if (i === front) return;
    setFront(i);
    if (prefersReducedMotion()) return;
    // the chosen folder is pulled out and dropped back in at the front
    requestAnimationFrame(() => {
      const el = root.current?.querySelector(`[data-folder="${i}"]`);
      if (el)
        gsap.fromTo(
          el,
          { y: -170, rotation: -4 },
          { y: 0, rotation: 0, duration: 0.8, ease: "power3.out" },
        );
    });
  };

  const openFile = (i) => {
    bringFront(i);
    setOpen(i);
  };

  // swap the preview when the file in focus changes
  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      gsap.fromTo(
        "[data-preview] > *",
        { y: 18, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.55,
          ease: "power3.out",
          stagger: 0.06,
          overwrite: true,
        },
      );
    },
    { scope: root, dependencies: [focus] },
  );

  // first entrance: heading, index, then the folders one after another
  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const tl = gsap.timeline({
        scrollTrigger: { trigger: root.current, start: "top 70%", once: true },
      });
      tl.from("[data-line] > span", {
        yPercent: 110,
        duration: 1.1,
        ease: "power4.out",
        stagger: 0.08,
      })
        .from(
          "[data-index] > *",
          { opacity: 0, y: 14, duration: 0.5, stagger: 0.07 },
          "-=0.4",
        )
        .from(
          "[data-folder]",
          {
            y: 220,
            opacity: 0,
            duration: 0.9,
            ease: "power3.out",
            stagger: 0.14,
          },
          "-=0.3",
        )
        .from(
          "[data-desk]",
          { opacity: 0, y: 30, rotate: -12, duration: 0.8 },
          "-=0.8",
        )
        .from(
          "[data-preview-wrap]",
          { opacity: 0, x: 40, duration: 0.8, ease: "power3.out" },
          "-=0.7",
        );
    },
    { scope: root },
  );

  return (
    <section
      id="experience"
      ref={root}
      className="relative overflow-hidden bg-ink pb-28 pt-24 font-suisse md:pt-32"
      aria-labelledby="archive-title"
    >
      <div className="mx-auto max-w-[1440px] px-5 md:px-10">
        <h2
          id="archive-title"
          className="text-[clamp(2.9rem,9.2vw,9.5rem)] font-semibold uppercase leading-[0.86] tracking-[-0.045em]"
        >
          <span data-line className="block overflow-hidden pb-[0.04em]">
            <span className="block">A record of</span>
          </span>
          <span data-line className="block overflow-hidden pb-[0.06em]">
            <span className="block">
              where I&rsquo;ve{" "}
              <span className="font-times font-normal normal-case italic tracking-[-0.03em] text-signal">
                been.
              </span>
            </span>
          </span>
        </h2>

        {/* horizontal archive index */}
        <nav
          data-index
          aria-label="Archive index"
          className="mt-12 flex flex-wrap items-center gap-x-3 gap-y-2 border-y border-white/10 py-4 font-mono text-[11px] uppercase tracking-[0.18em] md:text-xs"
        >
          {archive.map((f, i) => (
            <span key={f.no} className="flex items-center gap-3">
              {i > 0 && <span className="text-mute/50">·</span>}
              <button
                type="button"
                onClick={() => bringFront(i)}
                className={`rounded-full px-3 py-1.5 uppercase tracking-[0.18em] transition-colors ${focus === i ? "bg-paper text-ink" : "text-mute hover:text-paper"}`}
                aria-pressed={focus === i}
              >
                {f.no} {f.category}
              </button>
            </span>
          ))}
        </nav>

        <div className="mt-16 grid grid-cols-1 gap-14 lg:grid-cols-12 lg:gap-10">
          {/* left: the desk with the folder stack */}
          <div className="relative lg:col-span-7">
            {/* a loose library card under the folders */}
            <div
              data-desk
              aria-hidden="true"
              className="arc-paper absolute -left-8 bottom-[-40px] hidden h-[200px] w-[260px] rotate-[-9deg] rounded-sm p-4 shadow-2xl md:block"
              style={{ "--paper": "#161615" }}
            >
              <p className="text-center font-times text-lg font-bold uppercase tracking-wide text-paper">
                Record card
              </p>
              <p className="text-center font-mono text-[8px] uppercase tracking-[0.2em] text-mute/70">
                Return to desk from which borrowed
              </p>
              <div className="mt-3 space-y-1 border-t border-mute/40 pt-2 font-mono text-[11px] uppercase text-mute">
                {archive.map((f) => (
                  <p key={f.no} className="border-b border-mute/25 pb-0.5">
                    {f.period.split(" to ")[0]} recd
                  </p>
                ))}
              </div>
            </div>

            <div className="relative h-[clamp(380px,58svh,600px)]">
              {archive.map((f, i) => (
                <Folder
                  key={f.no}
                  file={f}
                  i={i}
                  front={front === i}
                  onHover={setFocus}
                  onOpen={openFile}
                />
              ))}
            </div>
          </div>

          {/* right: preview of the file in focus */}
          <aside data-preview-wrap className="lg:col-span-5" aria-live="polite">
            <div data-preview className="flex flex-col gap-4">
              <figure
                className="arc-paper rounded-[3px] p-3 shadow-[0_30px_60px_rgba(0,0,0,0.5)]"
                style={{ "--paper": "#181817" }}
              >
                <div
                  className="arc-paper overflow-hidden rounded-[2px]"
                  style={{ "--paper": "#0f0f0e" }}
                >
                  <Exhibit
                    kind={file.exhibit}
                    className="block h-auto w-full"
                  />
                </div>
                <figcaption className="mt-2 flex justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-paper/70">
                  <span>Fig. {file.no}A</span>
                  <span>{file.code}</span>
                </figcaption>
              </figure>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
                <div className="flex-1 rounded-2xl border border-paper/10 bg-[#161615] p-5 text-paper shadow-[0_20px_40px_rgba(0,0,0,0.4)]">
                  <p className="text-xl font-semibold tracking-[-0.02em]">
                    {file.org}
                  </p>
                  <p className="font-times text-lg italic text-paper/70">
                    {file.role}
                  </p>
                  <p className="mt-4 font-mono text-[12px] leading-relaxed text-paper/80">
                    {file.summary}
                  </p>
                  <p className="mt-5 font-mono text-[11px] uppercase tracking-[0.16em] text-mute">
                    {file.period}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openFile(focus)}
                  className="group flex items-center justify-center gap-2 rounded-2xl bg-signal px-6 py-4 font-semibold text-ink shadow-[0_20px_40px_rgba(0,0,0,0.4)] transition-transform hover:-translate-y-0.5 sm:w-40 sm:flex-col sm:items-start sm:justify-between"
                >
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-ink text-sm text-signal transition-transform group-hover:rotate-45">
                    ↗
                  </span>
                  <span className="text-left leading-tight">
                    Open
                    <br className="hidden sm:block" /> dossier
                  </span>
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {open !== null && (
        <Dossier
          index={open}
          onNavigate={(i) => {
            setOpen(i);
            bringFront(i);
          }}
          onClose={() => setOpen(null)}
        />
      )}
    </section>
  );
}
