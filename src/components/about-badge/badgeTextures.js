// Canvas-drawn textures for the ID badge: front (photo + name), back (contact),
// and the printed lanyard strap. Drawn at 2x for crisp text once fonts are ready.
// Type: General Sans with EB Garamond italics.

const PAPER = '#ecebe6';
const INK = '#0b0b0a';
const COAL = '#141413';
const MUTE = '#8a8a82';

const SANS = '"General Sans", "Helvetica Neue", Arial, sans-serif';
const SERIF = '"EB Garamond", Georgia, serif';
const SCALE = 2;

// logical size; canvases are SCALE times this
export const CARD_PX = { w: 1024, h: 1400 };

function canvas2x(w, h) {
  const c = document.createElement('canvas');
  c.width = w * SCALE;
  c.height = h * SCALE;
  const ctx = c.getContext('2d');
  ctx.scale(SCALE, SCALE);
  ctx.textBaseline = 'alphabetic';
  return [c, ctx];
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function spaced(ctx, text, x, y, spacing, align = 'left') {
  // canvas letterSpacing is not everywhere yet, so place glyphs by hand
  const widths = [...text].map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (text.length - 1);
  let cx = align === 'right' ? x - total : align === 'center' ? x - total / 2 : x;
  [...text].forEach((c, i) => {
    ctx.fillText(c, cx, y);
    cx += widths[i] + spacing;
  });
  return total;
}

function punchSlot(ctx, fill) {
  ctx.fillStyle = fill;
  roundRect(ctx, CARD_PX.w / 2 - 70, 34, 140, 26, 13);
  ctx.fill();
}

export async function loadFonts() {
  if (!document.fonts) return;
  await Promise.all(
    [`600 60px ${SANS}`, `500 30px ${SANS}`, `400 40px ${SANS}`, `italic 400 80px ${SERIF}`].map((f) =>
      document.fonts.load(f).catch(() => {}),
    ),
  );
}

export function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function flipGlyph(ctx, cx, cy, bg, fg) {
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = fg;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, 16, -Math.PI * 0.15, Math.PI * 1.35);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + 16, cy - 14);
  ctx.lineTo(cx + 16, cy - 1);
  ctx.lineTo(cx + 3, cy - 3);
  ctx.stroke();
}

export function drawFront(photo, { first, last, role, tag = 'AI ENGINEER', serial = 'N°01' }) {
  const [c, ctx] = canvas2x(CARD_PX.w, CARD_PX.h);
  const W = CARD_PX.w;
  const pad = 64;

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, CARD_PX.h);
  punchSlot(ctx, '#cfcdc6');

  ctx.fillStyle = '#5c5c56';
  ctx.font = `500 30px ${SANS}`;
  spaced(ctx, tag, pad, 128, 5);
  ctx.font = `italic 400 38px ${SERIF}`;
  ctx.textAlign = 'right';
  ctx.fillText(serial, W - pad, 130);
  ctx.textAlign = 'left';

  // photo, cover-cropped toward the face
  const px = pad;
  const py = 160;
  const pw = W - pad * 2;
  const ph = 840;
  ctx.save();
  roundRect(ctx, px, py, pw, ph, 28);
  ctx.clip();
  ctx.fillStyle = '#d9d7d0';
  ctx.fillRect(px, py, pw, ph);
  if (photo) {
    const s = Math.max(pw / photo.width, ph / photo.height);
    const dw = photo.width * s;
    const dh = photo.height * s;
    ctx.drawImage(photo, px + (pw - dw) / 2, py + (ph - dh) * 0.18, dw, dh);
  }
  ctx.restore();

  // name: sans first name, italic serif surname
  ctx.fillStyle = INK;
  ctx.font = `600 78px ${SANS}`;
  ctx.fillText(first, pad, 1106);
  const fw = ctx.measureText(`${first} `).width;
  ctx.font = `italic 400 86px ${SERIF}`;
  ctx.fillText(last, pad + fw, 1106);

  ctx.fillStyle = '#45453f';
  ctx.font = `400 38px ${SANS}`;
  ctx.fillText(role, pad, 1162);

  ctx.fillStyle = 'rgba(11,11,10,0.16)';
  ctx.fillRect(pad, 1210, W - pad * 2, 2);
  ctx.fillStyle = '#2c2c29';
  ctx.font = `500 30px ${SANS}`;
  spaced(ctx, 'FLIP FOR CONTACT', pad, 1304, 5);
  flipGlyph(ctx, W - pad - 38, 1293, INK, PAPER);
  return c;
}

// returns the canvas plus the clickable rows, in uv space (0..1, v up)
export function drawBack({ email, phone, phoneHref, location, links }) {
  const [c, ctx] = canvas2x(CARD_PX.w, CARD_PX.h);
  const W = CARD_PX.w;
  const H = CARD_PX.h;
  const pad = 72;

  ctx.fillStyle = COAL;
  ctx.fillRect(0, 0, W, H);
  punchSlot(ctx, '#050505');

  ctx.fillStyle = PAPER;
  ctx.font = `600 100px ${SANS}`;
  ctx.fillText("Let's build", pad, 236);
  ctx.font = `italic 400 112px ${SERIF}`;
  ctx.fillText('something.', pad, 340);

  const handle = (href) => href.replace(/\/$/, '').split('/').pop();
  const rows = [
    { k: 'EMAIL', v: email, href: `mailto:${email}` },
    { k: 'PHONE', v: phone, href: phoneHref },
    { k: 'BASED IN', v: location },
    ...links.map((l) => ({
      k: l.label.toUpperCase(),
      v: /instagram/i.test(l.href) ? `@${handle(l.href)}` : handle(l.href),
      href: l.href,
    })),
  ];
  const hits = [];
  let y = 500;
  rows.forEach((r) => {
    ctx.fillStyle = 'rgba(236,235,230,0.14)';
    ctx.fillRect(pad, y - 66, W - pad * 2, 2);
    ctx.fillStyle = MUTE;
    ctx.font = `500 26px ${SANS}`;
    spaced(ctx, r.k, pad, y, 4);
    ctx.fillStyle = PAPER;
    ctx.font = `400 40px ${SANS}`;
    ctx.textAlign = 'right';
    const arrowW = r.href ? 44 : 0;
    ctx.fillText(r.v, W - pad - arrowW, y);
    ctx.textAlign = 'left';
    if (r.href) {
      ctx.font = `400 34px ${SANS}`;
      ctx.fillStyle = MUTE;
      ctx.fillText('↗', W - pad - 30, y - 2);
      const top = y - 66;
      const bottom = y + 40;
      hits.push({ href: r.href, u0: pad / W, u1: (W - pad) / W, v0: 1 - bottom / H, v1: 1 - top / H });
    }
    y += 106;
  });

  ctx.fillStyle = MUTE;
  ctx.font = `500 24px ${SANS}`;
  spaced(ctx, 'TAP A ROW TO OPEN · ANYWHERE ELSE TO FLIP', pad, H - 76, 3);
  return { canvas: c, hits };
}

export function drawStrap(text) {
  const font = `500 46px ${SANS}`;
  const unit = `${text}   ·   `;
  // size the canvas to a whole number of repeats so the strap tiles seamlessly
  const m = document.createElement('canvas').getContext('2d');
  m.font = font;
  const unitW = [...unit].reduce((a, ch) => a + m.measureText(ch).width + 10, 0);
  const c = document.createElement('canvas');
  c.width = Math.ceil(unitW * 2);
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0e0e0d';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let x = 0; x < c.width; x += 12) {
    ctx.fillRect(x, 12, 6, 3);
    ctx.fillRect(x + 6, c.height - 15, 6, 3);
  }
  ctx.fillStyle = 'rgba(236,235,230,0.85)';
  ctx.font = font;
  ctx.textBaseline = 'middle';
  spaced(ctx, unit, 0, c.height / 2 + 2, 10);
  spaced(ctx, unit, unitW, c.height / 2 + 2, 10);
  return c;
}
