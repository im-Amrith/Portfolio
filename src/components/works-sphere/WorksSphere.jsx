import { useEffect, useRef, useState } from 'react';
import { ScrollTrigger, prefersReducedMotion } from '../../lib/gsap';
import { useProjects } from '../../lib/useProjects';
import { RiftLink } from '../Rift';
import { createWorksSphere } from './createWorksSphere';
import { sound } from '../../lib/sound';
import './works-sphere.css';

// Selected work: a full-width serif title with the viewer standing inside a
// sphere of project cards. The section is ~2.6 screens tall with a sticky
// stage, so scrolling turns the sphere; dragging spins it; clicking a card
// opens the project.
export default function WorksSphere() {
  const { projects } = useProjects();
  const sectionRef = useRef(null);
  const hostRef = useRef(null);
  const stageRef = useRef(null);
  const [shown, setShown] = useState(false);

  // build the sphere once the projects are in (only those with a real image)
  useEffect(() => {
    const items = projects.filter((p) => p.img);
    if (!items.length) return;
    const host = hostRef.current;
    const sphere = createWorksSphere(host, {
      items,
      reducedMotion: prefersReducedMotion(),
      onHover: (item) => {
        sound.setFlag('hoverWork', !!item);
        if (item) host.setAttribute('data-cursor', item.link ? 'Visit' : item.title);
        else host.removeAttribute('data-cursor');
      },
      onOpen: (item) => {
        if (item.link) window.open(item.link, '_blank', 'noopener,noreferrer');
      },
    });

    const st = ScrollTrigger.create({
      trigger: sectionRef.current,
      start: 'top bottom',
      end: 'bottom top',
      onUpdate: (self) => {
        sphere.setProgress(self.progress);
        stageRef.current?.style.setProperty('--p', self.progress.toFixed(4));
      },
    });
    return () => {
      st.kill();
      sphere.destroy();
    };
  }, [projects]);

  // reveal the title the first time the stage comes into view
  useEffect(() => {
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(stageRef.current);
    return () => io.disconnect();
  }, []);

  return (
    <section id="work" ref={sectionRef} className="ws" aria-labelledby="ws-title">
      <div ref={stageRef} className={`ws-stage${shown ? ' is-shown' : ''}`}>
        <h2 id="ws-title" className="ws-title">
          <span className="ws-word" style={{ '--i': 0 }}>Selected</span>
          <span className="ws-word" style={{ '--i': 1 }}>work</span>
        </h2>

        <div
          ref={hostRef}
          className="ws-globe"
          role="img"
          aria-label="Project screenshots arranged around you. Drag to look around, click a card to open the project."
        />

        <div className="ws-edge-shade" aria-hidden="true" />

        <div className="ws-cta">
          <RiftLink to="/projects" className="ws-button">
            View works
            <span aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2.5 8h11M9 3.5 13.5 8 9 12.5" />
              </svg>
            </span>
          </RiftLink>
        </div>

        {/* the same work as plain links, for keyboard and screen readers */}
        <ul className="sr-only">
          {projects.map((p) => (
            <li key={p.id}>
              {p.link ? (
                <a href={p.link} target="_blank" rel="noreferrer">
                  {p.title} — {p.category}
                </a>
              ) : (
                `${p.title} — ${p.category}`
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
