// The site's score: one track, mixed live like a film soundtrack.
//
// The track plays from TRACK_START and loops back there. It runs through a
// small Web Audio chain (high-pass -> low-pass -> dry + reverb send ->
// ducker -> master -> limiter), and every section of the page has its own
// mix, eased in as you scroll:
//
//   hero        clear and full: the opening shot
//   about       warmer, pulled back under the words
//   experience  muffled, roomy: the music is in the next room of the archive
//   what I do   tight and bright, the low end thinned: technical
//   skills      full again: a short lift
//   work        distant and cavernous, lots of reverb: deep space
//   contact     opens back up, a little air
//   footer      the finale: fully open with a long tail
//
// Moments on top of that: an open dossier muffles the music behind a "door",
// switching discipline in What I do sweeps the filter, the click shockwave
// ducks the music under a low thump, hovering a project leans in, and fast
// scrolling blurs the top end a little. Off by default, the choice is
// remembered; browsers only allow audio after a click or key press.
//
// The track: replace TRACK with a file you have the rights to publish.

const TRACK = '/data/bg.mp3';
const TRACK_START = 8; // seconds: the intro before this is skipped
const KEY = 'sound';

const SCENES = {
  hero: { lp: 18000, hp: 20, wet: 0.14, level: 0.8 },
  about: { lp: 6500, hp: 40, wet: 0.14, level: 0.68 },
  experience: { lp: 1300, hp: 60, wet: 0.38, level: 0.62 },
  services: { lp: 15000, hp: 150, wet: 0.1, level: 0.74 },
  skills: { lp: 18000, hp: 25, wet: 0.1, level: 0.86 },
  work: { lp: 2800, hp: 35, wet: 0.62, level: 0.7 },
  contact: { lp: 9000, hp: 30, wet: 0.24, level: 0.76 },
  footer: { lp: 18000, hp: 20, wet: 0.34, level: 0.9 },
};
// which element marks each scene (the one under the middle of the screen wins)
const MARKERS = [
  ['hero', '#home'],
  ['about', '#about'],
  ['experience', '#experience'],
  ['services', '#services'],
  ['skills', 'section[aria-label="Skills"]'],
  ['work', '#work'],
  ['contact', 'section[aria-label="Moodboard and contact"]'],
  ['footer', 'footer'],
];

let ctx = null;
let audio = null;
let nodes = null;
let on = false;
let scene = 'hero';
let tick = 0;
const flags = { dossier: false, hoverWork: false };
const subs = new Set();
const emit = () => subs.forEach((fn) => fn(on));

function impulse(c, seconds = 3.6) {
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4);
  }
  return buf;
}

function build() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  audio = new Audio(TRACK);
  audio.preload = 'auto';
  audio.addEventListener('loadedmetadata', () => {
    if (audio.currentTime < TRACK_START) audio.currentTime = TRACK_START;
  });
  // loop back to the start point, not to 0
  audio.addEventListener('ended', () => {
    audio.currentTime = TRACK_START;
    if (on) audio.play().catch(() => {});
  });

  const src = ctx.createMediaElementSource(audio);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 20;
  hp.Q.value = 0.5;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 300; // starts muffled: "the door opens" on enable
  lp.Q.value = 0.7;
  const dry = ctx.createGain();
  const send = ctx.createGain();
  send.gain.value = 0.2;
  const verb = ctx.createConvolver();
  verb.buffer = impulse(ctx);
  const wet = ctx.createGain();
  wet.gain.value = 1;
  const duck = ctx.createGain();
  const master = ctx.createGain();
  master.gain.value = 0;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.knee.value = 6;
  limiter.ratio.value = 8;

  src.connect(hp).connect(lp);
  lp.connect(dry).connect(duck);
  lp.connect(send).connect(verb).connect(wet).connect(duck);
  duck.connect(master).connect(limiter).connect(ctx.destination);
  nodes = { hp, lp, dry, send, duck, master };
  return true;
}

// the section under the middle of the screen
function currentScene() {
  const mid = window.innerHeight / 2;
  for (const [name, sel] of MARKERS) {
    const el = document.querySelector(sel);
    if (!el) continue;
    const r = el.getBoundingClientRect();
    if (r.top <= mid && r.bottom >= mid) return name;
  }
  return scene;
}

let lastY = 0;
let speed = 0;
function mix() {
  if (!ctx || !on) return;
  scene = currentScene();
  const s = SCENES[scene] || SCENES.hero;
  let lpHz = s.lp;
  let wet = s.wet;
  let level = s.level;

  // fast scrolling blurs the top end, like motion blur for the ears
  const y = window.scrollY;
  speed = speed * 0.6 + Math.abs(y - lastY) * 0.4;
  lastY = y;
  lpHz /= 1 + speed * 0.012;

  if (flags.hoverWork && scene === 'work') {
    lpHz = Math.min(18000, lpHz + 2600); // lean in to the project
    wet -= 0.18;
  }
  if (flags.dossier) {
    lpHz = 620; // the file is open: the music is behind a closed door
    wet += 0.2;
    level *= 0.55;
  }

  const t = ctx.currentTime;
  nodes.lp.frequency.setTargetAtTime(Math.max(200, lpHz), t, 0.35);
  nodes.hp.frequency.setTargetAtTime(s.hp, t, 0.5);
  nodes.send.gain.setTargetAtTime(Math.max(0, wet), t, 0.6);
  nodes.dry.gain.setTargetAtTime(1 - Math.max(0, wet) * 0.35, t, 0.6);
  nodes.master.gain.setTargetAtTime(level, t, 0.8);
}

function start() {
  if (!ctx && !build()) return;
  ctx.resume();
  if (audio.readyState >= 1 && audio.currentTime < TRACK_START) audio.currentTime = TRACK_START;
  audio.play().catch(() => {});
  // open up from muffled, over a few seconds
  const t = ctx.currentTime;
  nodes.lp.frequency.cancelScheduledValues(t);
  nodes.lp.frequency.setValueAtTime(300, t);
  nodes.master.gain.cancelScheduledValues(t);
  nodes.master.gain.setValueAtTime(0, t);
  nodes.master.gain.linearRampToValueAtTime(0.6, t + 1.5);
  lastY = window.scrollY;
  clearInterval(tick);
  setTimeout(() => {
    mix();
    tick = setInterval(mix, 120);
  }, 900);
}

function stop() {
  clearInterval(tick);
  if (!ctx) return;
  // close the door, fade, then pause
  const t = ctx.currentTime;
  nodes.lp.frequency.cancelScheduledValues(t);
  nodes.lp.frequency.setTargetAtTime(350, t, 0.25);
  nodes.master.gain.cancelScheduledValues(t);
  nodes.master.gain.setTargetAtTime(0, t, 0.3);
  setTimeout(() => {
    if (on) return;
    audio.pause();
    ctx.suspend();
  }, 1400);
}

export const sound = {
  get on() {
    return on;
  },
  // for checking the mix by hand: where the music is and how it sounds now
  get state() {
    if (!ctx) return null;
    return {
      scene,
      time: +audio.currentTime.toFixed(1),
      playing: !audio.paused,
      lowpass: Math.round(nodes.lp.frequency.value),
      reverb: +nodes.send.gain.value.toFixed(2),
      level: +nodes.master.gain.value.toFixed(2),
    };
  },
  subscribe(fn) {
    subs.add(fn);
    return () => subs.delete(fn);
  },
  set(next) {
    if (next === on) return;
    on = next;
    try {
      localStorage.setItem(KEY, on ? 'on' : 'off');
    } catch {
      /* private mode */
    }
    if (on) start();
    else stop();
    emit();
  },
  toggle() {
    this.set(!on);
  },
  // moments that shape the mix: 'dossier' (a file is open), 'hoverWork'
  setFlag(name, value) {
    flags[name] = !!value;
    mix();
  },
  // a quick filter dip and recovery, for transitions
  sweep() {
    if (!on || !ctx) return;
    const f = nodes.lp.frequency;
    const t = ctx.currentTime;
    const back = (SCENES[scene] || SCENES.hero).lp;
    f.cancelScheduledValues(t);
    f.setValueAtTime(f.value, t);
    f.exponentialRampToValueAtTime(700, t + 0.12);
    f.exponentialRampToValueAtTime(Math.max(800, back), t + 0.75);
  },
  // a tiny high blip for hovers
  tick() {
    if (!on || !ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(2600, t);
    o.frequency.exponentialRampToValueAtTime(1800, t + 0.04);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.012, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + 0.07);
  },
  // the shockwave: the music ducks under a low thump, then swells back
  thump() {
    if (!on || !ctx) return;
    const t = ctx.currentTime;
    const d = nodes.duck.gain;
    d.cancelScheduledValues(t);
    d.setValueAtTime(d.value, t);
    d.linearRampToValueAtTime(0.35, t + 0.03);
    d.setTargetAtTime(1, t + 0.12, 0.25);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.35);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.3, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    o.connect(g).connect(nodes.master);
    o.start(t);
    o.stop(t + 0.65);
  },
};

// wire up once: remembered preference, hover ticks, pause with the tab
let wired = false;
export function initSound() {
  if (wired || typeof window === 'undefined') return;
  wired = true;
  let saved = 'off';
  try {
    saved = localStorage.getItem(KEY) || 'off';
  } catch {
    /* ignore */
  }
  if (saved === 'on') {
    const first = () => {
      window.removeEventListener('pointerdown', first, true);
      window.removeEventListener('keydown', first, true);
      if (localStorage.getItem(KEY) === 'on' && !on) sound.set(true);
    };
    window.addEventListener('pointerdown', first, true);
    window.addEventListener('keydown', first, true);
  }
  let lastTick = 0;
  let lastEl = null;
  window.addEventListener(
    'pointerover',
    (e) => {
      const el = e.target.closest?.('a, button, [role="button"]');
      if (!el || el === lastEl) return;
      lastEl = el;
      const now = performance.now();
      if (now - lastTick < 60) return;
      lastTick = now;
      sound.tick();
    },
    { passive: true },
  );
  document.addEventListener('visibilitychange', () => {
    if (!ctx || !on) return;
    if (document.hidden) {
      audio.pause();
      ctx.suspend();
    } else {
      ctx.resume();
      audio.play().catch(() => {});
    }
  });
}
