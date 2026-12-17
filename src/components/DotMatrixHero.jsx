import { useEffect, useRef } from 'react';
import { signalHex } from '../lib/palette';
import { gsap, ScrollTrigger, prefersReducedMotion } from '../lib/gsap';
import Scramble from './Scramble';
import { profile } from '../content';

// Dot-matrix reveal: the name is sampled into a dot grid that ripples in from
// the centre, bulges around the cursor and scatters as you scroll away.
export default function DotMatrixHero({ ready }) {
  const section = useRef(null);
  const canvas = useRef(null);
  const state = useRef({ reveal: 0, scatter: 0, mx: -9999, my: -9999 });

  useEffect(() => {
    const c = canvas.current;
    const ctx = c.getContext('2d');
    const s = state.current;
    let dots = [];
    let bg = [];
    let w = 0;
    let h = 0;
    let raf = 0;
    let visible = true;

    const build = async () => {
      await document.fonts.load('700 200px "General Sans"').catch(() => {});
      const dpr = Math.min(window.devicePixelRatio, 2);
      w = section.current.clientWidth;
      h = section.current.clientHeight;
      c.width = w * dpr;
      c.height = h * dpr;
      c.style.width = `${w}px`;
      c.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const gap = w < 768 ? 6 : 9;
      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const o = off.getContext('2d');
      const word = profile.name.toUpperCase();
      let fs = 200;
      o.font = `700 ${fs}px "General Sans"`;
      fs = Math.floor((fs * (w * 0.92)) / o.measureText(word).width);
      o.font = `700 ${fs}px "General Sans"`;
      o.textAlign = 'center';
      o.textBaseline = 'middle';
      o.fillStyle = '#fff';
      o.fillText(word, w / 2, h * 0.48);
      const img = o.getImageData(0, 0, w, h).data;

      dots = [];
      bg = [];
      const cx = w / 2;
      const cy = h * 0.48;
      const maxD = Math.hypot(cx, cy);
      for (let y = gap / 2; y < h; y += gap) {
        for (let x = gap / 2; x < w; x += gap) {
          const inside = img[(Math.floor(y) * w + Math.floor(x)) * 4 + 3] > 128;
          const d = Math.hypot(x - cx, y - cy) / maxD;
          if (inside) {
            const a = Math.random() * Math.PI * 2;
            dots.push({ x, y, delay: d * 0.7 + Math.random() * 0.25, vx: Math.cos(a), vy: Math.sin(a) - 0.6, r: gap * 0.36 });
          } else if ((Math.round(x / gap) + Math.round(y / gap)) % 2 === 0) {
            bg.push({ x, y, delay: d * 0.9 });
          }
        }
      }
    };

    const draw = () => {
      raf = requestAnimationFrame(draw);
      if (!visible) return;
      ctx.clearRect(0, 0, w, h);
      const { reveal, scatter, mx, my } = s;

      ctx.fillStyle = 'rgba(236,235,230,0.13)';
      for (const d of bg) {
        if (reveal < d.delay) continue;
        ctx.fillRect(d.x - 0.6, d.y - 0.6, 1.2, 1.2);
      }

      for (const d of dots) {
        const t = Math.min(1, Math.max(0, (reveal - d.delay) * 4));
        if (t <= 0) continue;
        let x = d.x + d.vx * scatter * 420;
        let y = d.y + d.vy * scatter * 420;
        const dx = x - mx;
        const dy = y - my;
        const dist = Math.hypot(dx, dy);
        let r = d.r * t;
        if (dist < 110) {
          const f = 1 - dist / 110;
          x += (dx / (dist || 1)) * f * 14;
          y += (dy / (dist || 1)) * f * 14;
          r *= 1 + f * 0.9;
          ctx.fillStyle = f > 0.55 ? signalHex() : '#ecebe6';
        } else ctx.fillStyle = '#ecebe6';
        ctx.globalAlpha = 1 - scatter;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    let resizeTimer;
    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(build, 150);
    };
    const onMove = (e) => {
      const r = c.getBoundingClientRect();
      s.mx = e.clientX - r.left;
      s.my = e.clientY - r.top;
    };
    const onLeave = () => {
      s.mx = s.my = -9999;
    };

    build().then(() => (raf = requestAnimationFrame(draw)));
    window.addEventListener('resize', onResize);
    section.current.addEventListener('pointermove', onMove);
    section.current.addEventListener('pointerleave', onLeave);
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(section.current);

    const st = ScrollTrigger.create({
      trigger: section.current,
      start: 'top top',
      end: 'bottom top',
      scrub: true,
      onUpdate: (self) => (s.scatter = self.progress),
    });

    const el = section.current;
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      io.disconnect();
      st.kill();
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const s = state.current;
    if (prefersReducedMotion()) {
      s.reveal = 2;
      return;
    }
    const tw = gsap.to(s, { reveal: 1.6, duration: 2.4, ease: 'power2.out' });
    const ui = gsap.from(section.current.querySelectorAll('[data-fade]'), {
      opacity: 0,
      y: 20,
      stagger: 0.08,
      duration: 1,
      delay: 0.6,
      ease: 'power3.out',
    });
    return () => {
      tw.kill();
      ui.kill();
    };
  }, [ready]);

  return (
    <section ref={section} className="relative h-[100svh] w-full overflow-hidden" aria-labelledby="hero-title">
      <h1 id="hero-title" className="sr-only">
        {profile.name} {profile.surname} — {profile.role}
      </h1>
      <canvas ref={canvas} className="absolute inset-0" aria-hidden />
      <div className="pointer-events-none absolute inset-x-0 top-24 flex justify-between px-5 md:px-10">
        <p data-fade className="label max-w-[14rem]">
          Portfolio
          <br />
          Version 2.0 — 2026
        </p>
        <p data-fade className="label text-right">
          {profile.location}
          <br />
          Available for work
        </p>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-8 grid grid-cols-2 items-end gap-6 px-5 md:grid-cols-3 md:px-10">
        <p data-fade className="font-serif text-3xl italic leading-none text-paper md:text-5xl">
          {ready ? <Scramble text="Engineering" trigger="load" delay={0.8} /> : 'Engineering'}
          <br />
          <span className="text-mute">intelligence.</span>
        </p>
        <p data-fade className="hidden text-sm leading-relaxed text-mute md:block">
          {profile.surname && `${profile.name} ${profile.surname}`} — {profile.role}. Building AI systems and the interfaces
          that make them feel human.
        </p>
        <p data-fade className="label text-right">
          Scroll <span className="inline-block animate-bounce">↓</span>
        </p>
      </div>
    </section>
  );
}
