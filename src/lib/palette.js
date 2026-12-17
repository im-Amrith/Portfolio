// The accent colour lives in one CSS variable (--signal-rgb, set per palette
// in index.css). Pick one with ?palette=acid or ?palette=ember; the default
// is set on <html data-palette> in index.html.
export const PALETTES = {
  ember: [255, 75, 31], // #ff4b1f, the original orange
  acid: [198, 255, 61], // #c6ff3d
};

// the live accent as [r, g, b] 0..255, for canvas and WebGL code. Read from
// <html data-palette>, which index.html sets before any module runs.
export function signalRGB() {
  const name = typeof document !== 'undefined' ? document.documentElement.dataset.palette : null;
  return PALETTES[name] || PALETTES.ember;
}
export const signalHex = () => '#' + signalRGB().map((n) => n.toString(16).padStart(2, '0')).join('');
export const signalVec = () => signalRGB().map((n) => n / 255);
