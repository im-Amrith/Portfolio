// Shared project-store logic used by both the Vercel functions (api/*) and the
// Vite dev-server middleware (vite.config.js).
//
// Production  -> reads/writes public/data/projects.json in the GitHub repo via the
//               Contents API. Each save is a commit, which triggers a redeploy.
// Development -> reads/writes the local file on disk directly.
import { timingSafeEqual } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';

export const DATA_PATH = 'public/data/projects.json';
export const UPLOAD_DIR = 'public/uploads';
const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;
const ALLOWED_EXT = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif'];

export class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra; // merged into the JSON error body
  }
}

// ---------- auth ----------
export function checkAuth(headerValue, password) {
  if (!password) throw new HttpError(500, 'ADMIN_PASSWORD is not configured on the server.');
  const given = Buffer.from(String(headerValue || ''));
  const want = Buffer.from(password);
  if (given.length !== want.length || !timingSafeEqual(given, want)) {
    throw new HttpError(401, 'Wrong admin password.');
  }
}

// ---------- lockout ----------
// Three wrong passwords from one IP lock that IP out of every admin route for
// 15 minutes, even with the right password. A correct password clears the count.
//
// Vercel functions don't share memory, so in production the counts live in
// Redis (Upstash, from the Vercel Marketplace: it sets KV_REST_API_URL and
// KV_REST_API_TOKEN). Without it they're kept in memory, which only holds for
// one warm function instance: fine for dev, weak in production.
export const MAX_TRIES = 3;
export const LOCK_SECONDS = 15 * 60;

function memoryAttempts() {
  const map = new Map(); // key -> { count, expires }
  const live = (k) => {
    const e = map.get(k);
    if (e && e.expires <= Date.now()) map.delete(k);
    return map.get(k);
  };
  return {
    kind: 'memory',
    async get(k) {
      const e = live(k);
      return e ? { count: e.count, ttl: Math.ceil((e.expires - Date.now()) / 1000) } : { count: 0, ttl: 0 };
    },
    async fail(k) {
      const e = live(k) || { count: 0, expires: 0 };
      e.count += 1;
      // the window starts at the first miss; the lock runs a full 15 min from the last
      if (e.count === 1 || e.count >= MAX_TRIES) e.expires = Date.now() + LOCK_SECONDS * 1000;
      map.set(k, e);
      return e.count;
    },
    async clear(k) {
      map.delete(k);
    },
  };
}

function redisAttempts(url, token) {
  const cmd = async (...args) => {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    });
    if (!res.ok) throw new Error(`Redis ${res.status}`);
    return (await res.json()).result;
  };
  return {
    kind: 'redis',
    async get(k) {
      const [n, ttl] = await Promise.all([cmd('GET', k), cmd('TTL', k)]);
      return { count: Number(n) || 0, ttl: Math.max(0, Number(ttl) || 0) };
    },
    async fail(k) {
      const n = await cmd('INCR', k);
      if (n === 1 || n >= MAX_TRIES) await cmd('EXPIRE', k, LOCK_SECONDS);
      return n;
    },
    async clear(k) {
      await cmd('DEL', k);
    },
  };
}

export function attemptStore(env = {}) {
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? redisAttempts(url, token) : memoryAttempts();
}

// the caller's IP: on Vercel, x-forwarded-for is set by the platform
export function clientIp(headers, socketAddress) {
  const fwd = String(headers['x-forwarded-for'] || '').split(',')[0].trim();
  return headers['x-real-ip'] || fwd || socketAddress || 'unknown';
}

const minutes = (sec) => Math.max(1, Math.ceil(sec / 60));
const lockedError = (ttl) =>
  new HttpError(429, `Too many wrong passwords. Admin is locked for ${minutes(ttl)} min.`, { locked: true, retryAfter: ttl });

async function guardedAuth(headers, password, attempts, ip) {
  if (!password) throw new HttpError(500, 'ADMIN_PASSWORD is not configured on the server.');
  const key = `admin-lock:${ip}`;
  const state = await attempts.get(key);
  if (state.count >= MAX_TRIES) throw lockedError(state.ttl || LOCK_SECONDS);
  try {
    checkAuth(headers['x-admin-key'], password);
  } catch (err) {
    if (err.status !== 401) throw err;
    const n = await attempts.fail(key);
    const left = MAX_TRIES - n;
    if (left <= 0) throw lockedError(LOCK_SECONDS);
    throw new HttpError(401, `Wrong password. ${left} ${left === 1 ? 'try' : 'tries'} left before a 15 min lock.`, { triesLeft: left });
  }
  if (state.count) await attempts.clear(key);
}

// ---------- validation ----------
// light table print size and shape (see src/components/lighttable/layout.js)
const SIZES = ['s', 'm', 'l', 'xl'];
const SHAPES = ['land', 'wide', 'sq', 'port'];
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export function sanitizeProjects(input) {
  if (!Array.isArray(input)) throw new HttpError(400, 'Body must be an array of projects.');
  if (input.length > 500) throw new HttpError(400, 'Too many projects.');
  const ids = new Set();
  return input.map((p, i) => {
    if (!p || typeof p !== 'object') throw new HttpError(400, `Project #${i + 1} is not an object.`);
    const title = str(p.title, 120);
    if (!title) throw new HttpError(400, `Project #${i + 1} needs a title.`);
    const fromTitle = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project';
    const given = str(p.id, 80).toLowerCase().replace(/[^a-z0-9-]+/g, '-');
    // new projects get a temporary "new-…" id from the admin UI; give them a readable one
    let id = !given || given.startsWith('new-') ? fromTitle : given;
    while (ids.has(id)) id += '-x';
    ids.add(id);
    const link = str(p.link, 500);
    const img = str(p.img, 500);
    const safeUrl = (u) => (!u || /^(https?:\/\/|\/)/i.test(u) ? u : '');
    const out = {
      id,
      title,
      category: str(p.category, 60) || 'Other',
      tech: Array.isArray(p.tech) ? p.tech.map((t) => str(t, 40)).filter(Boolean).slice(0, 20) : [],
      description: str(p.description, 2000),
      img: safeUrl(img),
      link: safeUrl(link),
      featured: Boolean(p.featured),
    };
    // optional extras, kept out of the file when empty
    const year = str(p.year, 12);
    const role = str(p.role, 80);
    if (year) out.year = year;
    if (role) out.role = role;
    if (SIZES.includes(p.size)) out.size = p.size;
    if (SHAPES.includes(p.shape)) out.shape = p.shape;
    return out;
  });
}

export function sanitizeUpload({ filename, data }) {
  const ext = String(filename || '').split('.').pop().toLowerCase();
  if (!ALLOWED_EXT.includes(ext)) throw new HttpError(400, `Only ${ALLOWED_EXT.join(', ')} images are allowed.`);
  const base64 = String(data || '').replace(/^data:[^;]+;base64,/, '');
  const bytes = Buffer.from(base64, 'base64');
  if (!bytes.length) throw new HttpError(400, 'Empty file.');
  if (bytes.length > MAX_UPLOAD_BYTES) throw new HttpError(413, 'Image must be under 3 MB.');
  const stem = String(filename).replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'image';
  const name = `${stem}-${Date.now().toString(36)}.${ext}`;
  return { name, bytes, base64: bytes.toString('base64') };
}

// ---------- local disk backend (dev) ----------
export function localBackend(root) {
  const dataFile = path.join(root, DATA_PATH);
  return {
    async read() {
      return JSON.parse(await fs.readFile(dataFile, 'utf8'));
    },
    async write(projects) {
      await fs.writeFile(dataFile, JSON.stringify(projects, null, 2) + '\n');
      return { mode: 'local', message: 'Saved to public/data/projects.json — commit it to publish.' };
    },
    async upload({ name, bytes }) {
      const dir = path.join(root, UPLOAD_DIR);
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(path.join(dir, name), bytes);
      return { url: `/uploads/${name}` };
    },
  };
}

// ---------- GitHub backend (production) ----------
export function githubBackend(env) {
  const { GITHUB_TOKEN, GITHUB_REPO, GITHUB_BRANCH = 'main' } = env;
  if (!GITHUB_TOKEN || !GITHUB_REPO) {
    throw new HttpError(500, 'GITHUB_TOKEN and GITHUB_REPO must be set on the server to save changes.');
  }
  const api = `https://api.github.com/repos/${GITHUB_REPO}/contents/`;
  const headers = {
    Authorization: `Bearer ${GITHUB_TOKEN}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'portfolio-admin',
  };

  async function getFile(p) {
    const r = await fetch(`${api}${p}?ref=${encodeURIComponent(GITHUB_BRANCH)}`, { headers });
    if (r.status === 404) return null;
    if (!r.ok) throw new HttpError(502, `GitHub read failed (${r.status}).`);
    return r.json();
  }
  async function putFile(p, base64, message, sha) {
    const r = await fetch(`${api}${p}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ message, content: base64, branch: GITHUB_BRANCH, ...(sha ? { sha } : {}) }),
    });
    if (r.status === 409) throw new HttpError(409, 'Someone else saved in the meantime — reload and try again.');
    if (!r.ok) throw new HttpError(502, `GitHub write failed (${r.status}).`);
    return r.json();
  }

  return {
    async read() {
      const f = await getFile(DATA_PATH);
      if (!f) return [];
      return JSON.parse(Buffer.from(f.content, 'base64').toString('utf8'));
    },
    async write(projects) {
      const f = await getFile(DATA_PATH);
      const body = Buffer.from(JSON.stringify(projects, null, 2) + '\n').toString('base64');
      const res = await putFile(DATA_PATH, body, 'admin: update projects', f?.sha);
      return { mode: 'github', commit: res.commit?.sha, message: 'Committed — the live site updates after the redeploy (~1 min).' };
    },
    async upload({ name, base64 }) {
      await putFile(`${UPLOAD_DIR}/${name}`, base64, `admin: upload ${name}`);
      // Served from the repo immediately (before the redeploy finishes).
      return { url: `https://raw.githubusercontent.com/${GITHUB_REPO}/${GITHUB_BRANCH}/${UPLOAD_DIR}/${name}` };
    },
  };
}

// ---------- request handling shared by both runtimes ----------
export async function handle({ route, method, headers, body, backend, password, attempts, ip }) {
  if (route === 'projects' && method === 'GET') {
    return { status: 200, json: await backend.read() };
  }
  await guardedAuth(headers, password, attempts, ip || 'unknown');
  if (route === 'login' && method === 'POST') return { status: 200, json: { ok: true } };
  if (route === 'projects' && method === 'PUT') {
    const clean = sanitizeProjects(body);
    const result = await backend.write(clean);
    return { status: 200, json: { ...result, projects: clean } };
  }
  if (route === 'upload' && method === 'POST') {
    return { status: 200, json: await backend.upload(sanitizeUpload(body || {})) };
  }
  throw new HttpError(405, 'Method not allowed.');
}
