// Lays the prints out on one tile of the light table. The tile repeats in both
// directions, so the table never ends.
//
// Columns are a fixed pitch; each print spans 2 to 5 of them (its size) and
// drops into the lowest gap that fits (a skyline packer), then gets a small
// jitter so the table looks laid out by hand. Sizes and shapes come from the
// project (`size`, set in the admin) or from a repeating pattern, so no two
// neighbours are alike.

// desktop sizes; phones use them at 0.6
export const PITCH = 116; // column width + gap
export const GAP = 44;
export const CAPTION = 42; // room under each print for its caption

const SPAN = { s: 2, m: 3, l: 4, xl: 5 };
const RATIO = { land: 1.5, wide: 1.85, sq: 1, port: 0.78 };
const SIZE_PATTERN = ['xl', 's', 'm', 'l', 's', 'm', 'xl', 'm', 's', 'l', 'm', 's'];
const SHAPE_PATTERN = ['land', 'port', 'sq', 'wide', 'port', 'land', 'sq', 'land', 'port'];

// small seeded random, so a project lands in the same place every visit
function rand(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (s) => [...String(s)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

export function layoutTable(items, viewW, viewH) {
  if (!items.length) return { prints: [], w: 1, h: 1, maxW: 0, maxH: 0, gap: GAP };
  const k = viewW < 700 ? 0.6 : 1;
  const PITCH_ = PITCH * k;
  const GAP_ = GAP * k;
  const CAPTION_ = CAPTION;
  // enough columns that the tile is always wider than the screen plus a print
  const cols = Math.max(20, Math.ceil((viewW + 5 * PITCH_) / PITCH_) + 2);
  // short lists repeat, so the table still fills
  const list = [];
  while (list.length < Math.max(26, items.length)) {
    for (const p of items) list.push({ p, copy: Math.floor(list.length / items.length) });
  }
  const sky = new Array(cols).fill(0);
  const place = (p, copy, i, forced) => {
    const r = rand(hash(p.id) + copy * 101);
    const size = forced || (SPAN[p.size] ? p.size : SIZE_PATTERN[i % SIZE_PATTERN.length]);
    const span = Math.min(SPAN[size], cols);
    const ratio = RATIO[p.shape] || RATIO[SHAPE_PATTERN[(i * 5 + copy) % SHAPE_PATTERN.length]];
    const w = span * PITCH_ - GAP_;
    const h = Math.round(w / ratio);
    // lowest place across `span` columns; ties go to a random one
    let best = 0;
    let bestY = Infinity;
    const start = Math.floor(r() * cols);
    for (let k = 0; k <= cols - span; k++) {
      const c = (start + k) % (cols - span + 1);
      let y = 0;
      for (let j = c; j < c + span; j++) y = Math.max(y, sky[j]);
      if (y < bestY - 8) {
        bestY = y;
        best = c;
      }
    }
    const jx = (r() - 0.5) * GAP_ * 0.7;
    const jy = r() * GAP_ * 0.9;
    const x = best * PITCH_ + GAP_ / 2 + jx;
    const y = bestY + GAP_ + jy;
    for (let j = best; j < best + span; j++) sky[j] = y + h + CAPTION_;
    return { key: `${p.id}~${copy}`, p, x, y, w, h, size, tilt: (r() - 0.5) * 2.4, num: i + 1 };
  };
  const prints = list.map(({ p, copy }, i) => place(p, copy, i));
  // level the bottom edge with small prints, so the tile repeats without a
  // gap where it meets its own top
  const copies = new Map(list.map(({ p, copy }) => [p.id, copy]));
  for (let n = 0; n < 22 && Math.max(...sky) - Math.min(...sky) > 240; n++) {
    const p = items[(prints.length + n) % items.length];
    const copy = (copies.get(p.id) ?? 0) + 1;
    copies.set(p.id, copy);
    prints.push(place(p, copy, prints.length, 's'));
  }
  const maxW = Math.max(...prints.map((q) => q.w));
  const maxH = Math.max(...prints.map((q) => q.h + CAPTION_));
  const h = Math.max(Math.max(...sky) + GAP_, viewH + maxH + GAP_ * 2);
  return { prints, w: cols * PITCH_, h, maxW, maxH, gap: GAP_ };
}
