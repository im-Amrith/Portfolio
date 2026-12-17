import { useEffect, useRef, useState } from 'react';
import { gsap, ScrollTrigger, useGSAP, prefersReducedMotion } from '../../lib/gsap';
import { createAsciiScene } from './createAsciiScene';
import { sound } from '../../lib/sound';

// What I do, "Decrypted": a pinned scene where a live 3D object, drawn in
// ASCII, changes shape for each discipline as you scroll. The cursor is a lens
// that shows the true render; a click sends a shockwave through the grid.
const DISCIPLINES = [
  {
    num: '01',
    lead: 'AI &',
    rest: 'Machine Learning',
    body: 'Models that see, read and decide. I train vision systems, build RAG pipelines and ship models that do real work, not demos.',
    tags: ['PyTorch', 'TensorFlow', 'LangChain', 'RAG', 'YOLO', 'OpenCV'],
    log: ['load neural_core', 'intent acc 0.90', 'model online'],
    object: 'Neural core',
  },
  {
    num: '02',
    lead: 'Full-Stack',
    rest: 'Engineering',
    body: 'Products from the database to the last pixel. Fast APIs, clean data models and interfaces people actually enjoy using.',
    tags: ['React', 'Next.js', 'TypeScript', 'FastAPI', 'Node', 'SQL'],
    log: ['db > api > ui', 'api 200 ok', 'ui hydrated'],
    object: 'Exploded stack',
  },
  {
    num: '03',
    lead: 'Cloud &',
    rest: 'DevOps',
    body: 'Shipping is a feature. Containers, pipelines and cloud infrastructure that take an idea from notebook to production without drama.',
    tags: ['AWS', 'Docker', 'Kubernetes', 'CI/CD', 'Firebase', 'Vercel'],
    log: ['pipeline: green', 'deploy #214', 'latency 38ms'],
    object: 'Pod cluster',
  },
  {
    num: '04',
    lead: 'Multi-Agent',
    rest: 'Workflows',
    body: 'Crews of AI agents that plan, delegate and check each other. I design the orchestration, tools and memory so a team of models carries a task end to end.',
    tags: ['LangGraph', 'CrewAI', 'AutoGen', 'MCP', 'Tool calling', 'Evals'],
    log: ['spawn agents x5', 'planner > coder > critic', 'task: complete'],
    object: 'Agent crew',
  },
];

export default function WhatIDo() {
  const lastActive = useRef(0);
  const root = useRef(null);
  const hostRef = useRef(null);
  const sceneRef = useRef(null);
  const [active, setActive] = useState(0);
  const d = DISCIPLINES[active];

  useEffect(() => {
    let s = null;
    try {
      s = createAsciiScene(hostRef.current, { eventTarget: root.current, reducedMotion: prefersReducedMotion() });
    } catch (err) {
      console.warn('ascii scene disabled:', err);
    }
    sceneRef.current = s;
    // the click shockwave gets a low thump when sound is on
    const el = root.current;
    const thump = () => sound.thump();
    el?.addEventListener('pointerdown', thump);
    return () => {
      el?.removeEventListener('pointerdown', thump);
      s?.destroy();
      sceneRef.current = null;
    };
  }, []);

  // pin for four screens; scroll drives the object and the copy
  useGSAP(
    () => {
      const st = ScrollTrigger.create({
        trigger: root.current,
        start: 'top top',
        end: () => `+=${window.innerHeight * 4}`,
        pin: true,
        scrub: true,
        refreshPriority: 9,
        onUpdate: (self) => {
          const p = self.progress * 3;
          sceneRef.current?.setProgress(p);
          const next = Math.min(3, Math.round(p));
          if (next !== lastActive.current) {
            lastActive.current = next;
            sound.sweep(); // a filter dip marks the change of discipline
          }
          setActive(next);
          root.current.style.setProperty('--p', self.progress.toFixed(4));
        },
      });
      return () => st.kill();
    },
    { scope: root },
  );

  // re-type the copy whenever the discipline changes
  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const tl = gsap.timeline();
      tl.fromTo('[data-char]', { yPercent: 115, rotate: 6 }, { yPercent: 0, rotate: 0, duration: 0.8, ease: 'power4.out', stagger: 0.018 }, 0)
        .fromTo('[data-body]', { opacity: 0, y: 16, filter: 'blur(6px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.6 }, 0.15)
        .fromTo('[data-tag]', { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.4, stagger: 0.04 }, 0.25)
        .fromTo('[data-log]', { opacity: 0, x: -8 }, { opacity: 1, x: 0, duration: 0.3, stagger: 0.12 }, 0.3);
    },
    { scope: root, dependencies: [active] },
  );

  // letters animate one by one, but words never break apart
  const chars = (text) =>
    text.split(' ').map((word, w) => (
      <span key={w} className="inline-block whitespace-nowrap">
        {[...word].map((c, k) => (
          <span key={k} className="inline-block overflow-hidden pb-[0.08em] align-bottom">
            <span data-char className="inline-block">
              {c}
            </span>
          </span>
        ))}
        {'\u00a0'}
      </span>
    ));

  return (
    <div>
      <section
        ref={root}
        id="services"
        className="relative h-[100svh] overflow-hidden bg-ink font-suisse lg:cursor-none"
        aria-label="What I do"
        data-cursor-hide="lg"
      >
        <div ref={hostRef} className="absolute inset-0" aria-hidden="true" />

        {/* legibility: darken behind the copy */}
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(11,11,10,0.92)_0%,rgba(11,11,10,0.55)_38%,transparent_60%)] max-lg:bg-[linear-gradient(0deg,rgba(11,11,10,0.96)_0%,rgba(11,11,10,0.75)_42%,transparent_62%)]" />

        <div className="pointer-events-none relative z-10 flex h-full flex-col px-5 pb-8 pt-24 md:px-10">
          <div className="mt-auto max-w-[620px] lg:my-auto">
            <h2 key={d.num} className="mt-4 text-[clamp(2.6rem,6.2vw,6rem)] leading-[0.9]" aria-label={`${d.lead} ${d.rest}`}>
              <span className="block font-semibold uppercase tracking-[-0.045em]" aria-hidden="true">
                {chars(d.lead)}
              </span>
              <span className="block font-times italic tracking-[-0.02em] text-paper/85" aria-hidden="true">
                {chars(d.rest)}
              </span>
            </h2>
            <p data-body className="mt-6 max-w-md text-[15px] leading-relaxed text-mute md:text-base">
              {d.body}
            </p>
            <ul className="mt-6 flex flex-wrap gap-2" aria-label="Tools">
              {d.tags.map((t) => (
                <li key={t} data-tag className="rounded-full border border-white/15 bg-ink/85 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.12em] text-paper/90">
                  {t}
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-8 flex items-end justify-between gap-8">
            {/* progress rail */}
            <ol className="flex flex-1 gap-2 lg:max-w-[620px]" aria-label="Disciplines">
              {DISCIPLINES.map((x, i) => (
                <li key={x.num} className="flex-1">
                  <span className={`block font-mono text-[10px] uppercase tracking-[0.16em] transition-colors duration-500 ${i === active ? 'text-paper' : 'text-mute/60'}`}>
                    {x.num} <span className="hidden md:inline">{x.lead.replace(' &', '')}</span>
                  </span>
                  <span className="mt-2 block h-[2px] overflow-hidden bg-white/15">
                    <span
                      className="block h-full origin-left bg-signal"
                      style={{ transform: `scaleX(calc(clamp(0, var(--p, 0) * 4 - ${i}, 1)))` }}
                    />
                  </span>
                </li>
              ))}
            </ol>
            {/* terminal readout */}
            <div key={`log-${d.num}`} className="hidden min-w-[200px] font-mono text-[11px] leading-6 text-mute lg:block" aria-hidden="true">
              {d.log.map((l) => (
                <p key={l} data-log>
                  <span className="text-signal">&gt;</span> {l}
                </p>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
