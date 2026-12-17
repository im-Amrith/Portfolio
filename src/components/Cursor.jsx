import { useEffect, useRef } from 'react';
import { gsap, isTouch } from '../lib/gsap';

// The viewfinder: a fine crosshair sits exactly on the pointer while four
// corner brackets trail it. Over a link or button the brackets lock on and
// frame it; over a [data-cursor="Label"] target they open into a wide frame and
// the label types itself in; a click clamps the frame shut like a shutter.
// Areas that draw their own pointer (the hero light, the What I do lens) mark
// themselves [data-cursor-hide].

const SNAP = 'a, button, [role="button"], summary, label[for], select';
const PAD = 7; // frame padding around a locked target
const IDLE = 30; // idle frame size
const GLYPHS = '#%&*+=<>/\\[]01';

export default function Cursor() {
  const root = useRef(null);
  const cross = useRef(null);
  const frame = useRef(null);
  const label = useRef(null);

  useEffect(() => {
    if (isTouch()) return;
    const html = document.documentElement;
    html.classList.add('has-cursor');

    const q = (el, prop, d, ease = 'power3') => gsap.quickTo(el, prop, { duration: d, ease });
    const cx = q(cross.current, 'x', 0.06);
    const cy = q(cross.current, 'y', 0.06);
    const fx = q(frame.current, 'x', 0.32);
    const fy = q(frame.current, 'y', 0.32);
    const fw = q(frame.current, 'width', 0.38);
    const fh = q(frame.current, 'height', 0.38);
    gsap.set([cross.current, frame.current], { xPercent: -50, yPercent: -50 });
    gsap.set(frame.current, { width: IDLE, height: IDLE });

    const ptr = { x: -100, y: -100, seen: false };
    let mode = 'idle'; // idle | snap | label | hidden
    let target = null;
    let typing = null;

    const typeIn = (str) => {
      typing?.kill();
      const el = label.current;
      const o = { n: 0 };
      typing = gsap.to(o, {
        n: str.length,
        duration: Math.min(0.5, 0.05 * str.length + 0.15),
        ease: 'none',
        onUpdate: () => {
          const k = Math.floor(o.n);
          const tail = k < str.length ? GLYPHS[(Math.random() * GLYPHS.length) | 0] : '';
          el.textContent = str.slice(0, k) + tail;
        },
      });
    };

    const setMode = (next, el) => {
      if (next === mode && el === target) return;
      mode = next;
      target = el;
      root.current.dataset.mode = next;
      if (next === 'label') typeIn(el.getAttribute('data-cursor') || '');
      else {
        typing?.kill();
        label.current.textContent = '';
      }
    };

    // where the frame should be, for the element under the pointer
    const place = () => {
      if (mode === 'snap' && target?.isConnected) {
        const b = target.getBoundingClientRect();
        fx(b.left + b.width / 2);
        fy(b.top + b.height / 2);
        fw(b.width + PAD * 2);
        fh(b.height + PAD * 2);
        return;
      }
      fx(ptr.x);
      fy(ptr.y);
      if (mode === 'label') {
        const full = target?.getAttribute('data-cursor') || '';
        fw(Math.max(64, full.length * 8.6 + 36));
        fh(34);
      } else {
        fw(IDLE);
        fh(IDLE);
      }
    };

    const resolve = (el) => {
      if (!el || !el.closest) return setMode('idle', null);
      // buttons and links lock on everywhere, even inside areas with their own pointer
      const snap = el.closest(SNAP);
      if (snap) {
        const b = snap.getBoundingClientRect();
        // big targets (cards, panels) don't get framed whole
        if (b.width < 420 && b.height < 140) return setMode('snap', snap);
      }
      const hide = el.closest('[data-cursor-hide]');
      // data-cursor-hide="lg": only where that area draws its pointer (wide screens)
      if (hide && (hide.getAttribute('data-cursor-hide') !== 'lg' || window.innerWidth >= 1024)) {
        return setMode('hidden', null);
      }
      const lab = el.closest('[data-cursor]');
      if (lab && lab.getAttribute('data-cursor')) return setMode('label', lab);
      if (el.closest('input, textarea, [contenteditable="true"]')) return setMode('hidden', null);
      return setMode('idle', null);
    };

    const move = (e) => {
      ptr.x = e.clientX;
      ptr.y = e.clientY;
      if (!ptr.seen) {
        ptr.seen = true;
        gsap.set([cross.current, frame.current], { x: ptr.x, y: ptr.y });
        root.current.dataset.on = '1';
      }
      cx(ptr.x);
      cy(ptr.y);
      resolve(e.target);
      place();
    };

    // content scrolls under a still pointer: look again, once per frame
    let pending = false;
    const recheck = () => {
      if (pending || !ptr.seen) return;
      pending = true;
      requestAnimationFrame(() => {
        pending = false;
        resolve(document.elementFromPoint(ptr.x, ptr.y));
        place();
      });
    };

    const down = () => gsap.to(frame.current, { scale: 0.78, duration: 0.12, ease: 'power2.out' });
    const up = () => gsap.to(frame.current, { scale: 1, duration: 0.5, ease: 'elastic.out(1, 0.45)' });
    const leaveWin = () => (root.current.dataset.on = '0');
    const enterWin = () => ptr.seen && (root.current.dataset.on = '1');

    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('scroll', recheck, { passive: true });
    document.addEventListener('mouseleave', leaveWin);
    document.addEventListener('mouseenter', enterWin);
    return () => {
      html.classList.remove('has-cursor');
      typing?.kill();
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('scroll', recheck);
      document.removeEventListener('mouseleave', leaveWin);
      document.removeEventListener('mouseenter', enterWin);
    };
  }, []);

  return (
    <div ref={root} aria-hidden className="vf" data-mode="idle" data-on="0">
      <div ref={frame} className="vf-frame">
        <i className="vf-c vf-tl" />
        <i className="vf-c vf-tr" />
        <i className="vf-c vf-bl" />
        <i className="vf-c vf-br" />
        <span ref={label} className="vf-label" />
      </div>
      <div ref={cross} className="vf-cross" />
    </div>
  );
}
