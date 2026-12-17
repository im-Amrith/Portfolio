// One quality setting for every WebGL scene on the site.
//
// Each scene asks dpr(cap) for its pixel ratio and re-sizes when the tier
// changes. The tier starts from what the device reports (cores, memory, a
// phone-sized screen) and steps down, never up, when frames are slow: a
// sustained median over ~22 ms (under ~45 fps) while the page is visible.
// Stepping only down avoids flicking between tiers.

const TIERS = [
  { name: 'high', dpr: 2 },
  { name: 'medium', dpr: 1.5 },
  { name: 'low', dpr: 1 },
];

function startTier() {
  if (typeof navigator === 'undefined') return 0;
  const cores = navigator.hardwareConcurrency || 8;
  const mem = navigator.deviceMemory || 8;
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  if (cores <= 2 || mem <= 2) return 2;
  if (cores <= 4 || mem <= 4 || small) return 1;
  return 0;
}

let tier = typeof window === 'undefined' ? 0 : startTier();
const subs = new Set();

export const quality = {
  get tier() {
    return TIERS[tier].name;
  },
  get low() {
    return tier === 2;
  },
};

// the pixel ratio a scene should use: its own cap, the tier's cap, the screen's
export function dpr(cap = 2) {
  return Math.min(window.devicePixelRatio || 1, cap, TIERS[tier].dpr);
}

// call fn when the tier changes; returns an unsubscribe
export function onQuality(fn) {
  subs.add(fn);
  return () => subs.delete(fn);
}

function stepDown() {
  if (tier >= TIERS.length - 1) return;
  tier++;
  document.documentElement.dataset.quality = TIERS[tier].name;
  subs.forEach((fn) => fn(TIERS[tier].name));
}

// watch frame times; one light rAF for the whole site
let watching = false;
export function watchFrames() {
  if (watching || typeof window === 'undefined') return;
  watching = true;
  document.documentElement.dataset.quality = TIERS[tier].name;
  const win = [];
  let last = 0;
  let cool = 0; // frames to ignore after a change or a tab switch
  const tick = (t) => {
    requestAnimationFrame(tick);
    const dt = t - last;
    last = t;
    if (document.hidden || dt > 250) {
      cool = 60;
      return;
    }
    if (cool > 0) {
      cool--;
      return;
    }
    win.push(dt);
    if (win.length < 120) return;
    const sorted = [...win].sort((a, b) => a - b);
    win.length = 0;
    if (sorted[60] > 22) {
      stepDown();
      cool = 120;
    }
  };
  requestAnimationFrame(tick);
}
