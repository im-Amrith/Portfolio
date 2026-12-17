import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { gsap, useGSAP, prefersReducedMotion } from '../lib/gsap';
import { getLenis } from '../lib/smooth';
import { useProjects, projectThumb } from '../lib/useProjects';
import LightTable from '../components/lighttable/LightTable';
import Enlarger from '../components/lighttable/Enlarger';
import LiquidPreview from '../components/LiquidPreview';
import Contact from '../components/Contact';

// /projects: the light table (an endless, draggable table of prints that
// develop under the cursor) or, for a quick scan, the index (a plain list with
// a liquid image preview). ?p=<id> opens a project directly, so links share.

function Index({ items, onOpen }) {
  const preview = useRef(null);
  const root = useRef(null);
  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      gsap.from('[data-row]', { opacity: 0, y: 30, duration: 0.8, ease: 'expo.out', stagger: 0.03 });
    },
    { scope: root, dependencies: [items], revertOnUpdate: true },
  );
  return (
    <div ref={root} className="px-5 pb-32 pt-44 md:px-10 md:pt-56">
      <ul onMouseLeave={() => preview.current?.hide()}>
        {items.map((p, i) => (
          <li key={p.id} data-row>
            <button
              onClick={(e) => onOpen(p, e.currentTarget)}
              onMouseEnter={() => preview.current?.show(projectThumb(p))}
              onFocus={() => preview.current?.show(projectThumb(p))}
              onBlur={() => preview.current?.hide()}
              className="group grid w-full grid-cols-[3rem_1fr_auto] items-baseline gap-4 border-b border-white/10 py-5 text-left md:grid-cols-[4rem_1.4fr_1fr_1fr_auto]"
            >
              <span className="font-mono text-xs text-mute">{String(i + 1).padStart(2, '0')}</span>
              <span className="font-sans text-3xl font-medium leading-none tracking-[-0.01em] transition-[transform,color] duration-500 group-hover:translate-x-3 group-hover:text-signal md:text-5xl">
                {p.title}
              </span>
              <span className="label hidden md:block">{p.category}</span>
              <span className="hidden truncate font-mono text-xs text-mute md:block">{p.tech?.join(' · ')}</span>
              <span className="font-mono text-xs">↗</span>
            </button>
          </li>
        ))}
      </ul>
      <LiquidPreview ref={preview} />
    </div>
  );
}

export default function ProjectsPage() {
  const { projects, loading } = useProjects();
  const [params, setParams] = useSearchParams();
  const [cat, setCat] = useState('All');
  const [view, setView] = useState('table');
  const [from, setFrom] = useState(null);
  const hud = useRef(null);

  const cats = useMemo(() => ['All', ...new Set(projects.map((p) => p.category))], [projects]);
  const items = useMemo(() => (cat === 'All' ? projects : projects.filter((p) => p.category === cat)), [projects, cat]);
  const list = items.length ? items : projects;
  const openId = params.get('p');
  const open = openId ? projects.find((p) => p.id === openId) : null;

  // the table is the whole screen: page scrolling is off while it is up
  useEffect(() => {
    if (view !== 'table') return;
    const lenis = getLenis();
    window.scrollTo(0, 0);
    lenis?.scrollTo(0, { immediate: true, force: true });
    lenis?.stop();
    const html = document.documentElement;
    html.style.overflow = 'hidden';
    return () => {
      html.style.overflow = '';
      lenis?.start();
    };
  }, [view]);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      gsap.from('[data-hud]', { opacity: 0, y: 20, duration: 1, ease: 'expo.out', stagger: 0.08, delay: 0.3 });
    },
    { scope: hud },
  );

  const openProject = useCallback(
    (p, el) => {
      setFrom(el || null);
      setParams({ p: p.id });
    },
    [setParams],
  );
  const close = useCallback(() => {
    setParams({});
    setFrom(null);
  }, [setParams]);
  const nav = useCallback(
    (d) => {
      const i = list.findIndex((p) => p.id === openId);
      const p = list[(i + d + list.length) % list.length];
      // so closing puts it back on its own print
      setFrom(document.querySelector(`[data-pid="${CSS.escape(p.id)}"] img`));
      setParams({ p: p.id }, { replace: true });
    },
    [list, openId, setParams],
  );

  return (
    <main ref={hud} className={view === 'table' ? 'h-[100svh] overflow-hidden' : 'min-h-screen'}>
      {view === 'table' ? <LightTable items={items} onOpen={openProject} paused={!!open} /> : <Index items={items} onOpen={openProject} />}

      <div className={`pointer-events-none ${view === 'table' ? 'fixed' : 'absolute'} inset-x-0 top-0 z-40 px-5 pt-20 mix-blend-difference md:px-10 md:pt-24`}>
        <h1 data-hud className="flex items-start font-sans text-[clamp(44px,7vw,112px)] font-semibold leading-[0.85] tracking-[-0.035em] text-paper">
          Projects
          <sup className="ml-2 mt-2 font-mono text-sm font-normal tracking-normal text-mute md:text-base">({loading ? '··' : items.length})</sup>
        </h1>
      </div>

      <div className="fixed inset-x-0 bottom-5 z-40 flex justify-center px-4 md:bottom-6">
        <div
          data-hud
          data-lenis-prevent
          className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-white/10 bg-ink/90 p-1 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)]"
        >
          <div className="flex gap-1" role="group" aria-label="Filter by category">
            {cats.map((c) => (
              <button
                key={c}
                onClick={() => setCat(c)}
                aria-pressed={cat === c}
                className={`whitespace-nowrap rounded-full px-3.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.14em] transition-colors ${
                  cat === c ? 'bg-signal text-ink' : 'text-mute hover:text-paper'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <span className="mx-1 h-5 w-px flex-none bg-white/15" aria-hidden />
          <div className="flex gap-1" role="group" aria-label="View">
            {[
              ['table', 'Table'],
              ['index', 'Index'],
            ].map(([v, label]) => (
              <button
                key={v}
                onClick={() => setView(v)}
                aria-pressed={view === v}
                className={`rounded-full px-3.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.14em] ${view === v ? 'bg-paper text-ink' : 'text-mute hover:text-paper'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {view === 'index' && <Contact />}
      {open && <Enlarger project={open} from={from} list={list} onClose={close} onNav={nav} />}
    </main>
  );
}
