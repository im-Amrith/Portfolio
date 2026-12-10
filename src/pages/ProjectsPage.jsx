import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { gsap } from '../lib/gsap';
import { useProjects, projectImage } from '../lib/useProjects';
import RecordWall from '../components/RecordWall';
import LiquidPreview from '../components/LiquidPreview';
import Scramble from '../components/Scramble';
import Contact from '../components/Contact';

function Detail({ project, onClose }) {
  const panel = useRef(null);
  useEffect(() => {
    if (!project) return;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    gsap.fromTo(panel.current, { yPercent: 100 }, { yPercent: 0, duration: 0.7, ease: 'expo.out' });
    panel.current.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [project, onClose]);
  if (!project) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-end bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={project.title}
        tabIndex={-1}
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        className="max-h-[88svh] w-full overflow-y-auto rounded-t-2xl bg-paper text-ink outline-none"
      >
        <div className="grid gap-8 p-6 md:grid-cols-2 md:p-12">
          <img src={projectImage(project)} alt="" className="aspect-video w-full rounded-lg object-cover" />
          <div className="flex flex-col">
            <div className="flex items-start justify-between">
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-signal">{project.category}</p>
              <button onClick={onClose} className="font-mono text-xs uppercase tracking-[0.2em] underline">
                Close ✕
              </button>
            </div>
            <h2 className="mt-4 font-serif text-5xl leading-none md:text-7xl">{project.title}</h2>
            <p className="mt-6 leading-relaxed text-black/70">{project.description || 'Details coming soon.'}</p>
            {project.tech?.length > 0 && (
              <ul className="mt-6 flex flex-wrap gap-2">
                {project.tech.map((t) => (
                  <li key={t} className="rounded-full border border-black/20 px-3 py-1 font-mono text-[11px] uppercase tracking-wider">
                    {t}
                  </li>
                ))}
              </ul>
            )}
            {project.link && (
              <a href={project.link} target="_blank" rel="noreferrer" className="mt-auto inline-block self-start rounded-full bg-ink px-6 py-3 pt-3 font-mono text-xs uppercase tracking-[0.2em] text-paper hover:bg-signal">
                Visit project ↗
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ProjectsPage() {
  const { projects, loading } = useProjects();
  const [cat, setCat] = useState('All');
  const [view, setView] = useState('wall');
  const [open, setOpen] = useState(null);
  const preview = useRef(null);
  const close = useCallback(() => setOpen(null), []);

  const cats = useMemo(() => ['All', ...new Set(projects.map((p) => p.category))], [projects]);
  const items = useMemo(() => (cat === 'All' ? projects : projects.filter((p) => p.category === cat)), [projects, cat]);

  return (
    <main className="min-h-screen">
      <section className="px-5 pb-16 pt-32 md:px-10">
        <p className="label text-signal">// Archive</p>
        <h1 className="mt-4 flex items-start font-serif text-[22vw] leading-[0.8] md:text-[14vw]">
          <Scramble text="Projects" trigger="load" duration={1.4} />
          <sup className="ml-2 font-mono text-base text-mute md:text-2xl">({projects.length})</sup>
        </h1>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-6 border-y border-white/10 py-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
            {cats.map((c) => (
              <button
                key={c}
                onClick={() => setCat(c)}
                aria-pressed={cat === c}
                className={`rounded-full border px-4 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors ${
                  cat === c ? 'border-signal bg-signal text-ink' : 'border-white/15 text-mute hover:text-paper'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="flex gap-1 rounded-full border border-white/15 p-1" role="group" aria-label="View">
            {['wall', 'index'].map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                aria-pressed={view === v}
                className={`rounded-full px-4 py-1.5 font-mono text-[11px] uppercase tracking-wider ${view === v ? 'bg-paper text-ink' : 'text-mute'}`}
              >
                {v === 'wall' ? 'Record wall' : 'Index'}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="px-5 pb-32 md:px-10">
        {loading && <p className="label">Loading…</p>}
        {view === 'wall' ? (
          <RecordWall items={items} onOpen={setOpen} />
        ) : (
          <ul onMouseLeave={() => preview.current?.hide()}>
            {items.map((p, i) => (
              <li key={p.id}>
                <button
                  onClick={() => setOpen(p)}
                  onMouseEnter={() => preview.current?.show(projectImage(p))}
                  onFocus={() => preview.current?.show(projectImage(p))}
                  onBlur={() => preview.current?.hide()}
                  className="group grid w-full grid-cols-[3rem_1fr_auto] items-baseline gap-4 border-b border-white/10 py-5 text-left transition-colors hover:text-signal md:grid-cols-[4rem_1.4fr_1fr_1fr_auto]"
                >
                  <span className="font-mono text-xs text-mute">{String(i + 1).padStart(2, '0')}</span>
                  <span className="font-serif text-3xl leading-none transition-transform duration-500 group-hover:translate-x-3 md:text-5xl">{p.title}</span>
                  <span className="label hidden md:block">{p.category}</span>
                  <span className="hidden truncate font-mono text-xs text-mute md:block">{p.tech?.join(' · ')}</span>
                  <span className="font-mono text-xs">↗</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      {view === 'index' && <LiquidPreview ref={preview} />}
      <Detail project={open} onClose={close} />
      <Contact />
    </main>
  );
}
