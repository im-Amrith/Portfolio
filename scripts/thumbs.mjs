// Makes the light WebP copies of project images that the site loads instead of
// the originals: public/thumbs/<name>.webp (1000px) and <name>@2.webp (1800px).
// Needs ffmpeg on the PATH. Images uploaded through /admin are already WebP and
// are skipped. Usage: npm run thumbs  (add --force to remake existing copies)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const pub = path.join(root, 'public');
const force = process.argv.includes('--force');
const projects = JSON.parse(readFileSync(path.join(pub, 'data/projects.json'), 'utf8'));
mkdirSync(path.join(pub, 'thumbs'), { recursive: true });

let made = 0;
for (const p of projects) {
  const img = p.img || '';
  if (!img.startsWith('/') || img.startsWith('/uploads/') || img.startsWith('/thumbs/')) continue;
  const src = path.join(pub, img);
  if (!existsSync(src)) {
    console.warn(`missing: ${img}`);
    continue;
  }
  const stem = path.basename(img).replace(/\.[^.]+$/, '');
  for (const [w, suffix] of [
    [1000, ''],
    [1800, '@2'],
  ]) {
    const out = path.join(pub, 'thumbs', `${stem}${suffix}.webp`);
    if (existsSync(out) && !force) continue;
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', src, '-vf', `scale='min(${w},iw)':-2`, '-frames:v', '1', '-c:v', 'libwebp', '-quality', '80', out]);
    made++;
  }
}
console.log(`thumbs: ${made} made`);
