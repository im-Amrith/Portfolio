import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Download, GripVertical, ImagePlus, LogOut, Plus, Save, Search, Star, Trash2, X } from 'lucide-react';
import { projectThumb, onImgError } from '../lib/useProjects';
import '../components/lighttable/lighttable.css';

// The darkroom: add, edit, reorder and publish projects. Everything here is
// saved through /api (server/store.js): to public/data/projects.json in dev,
// and as a commit to the repo in production.

const KEY = 'portfolio-admin-key';
const SIZES = [
  ['', 'Auto'],
  ['s', 'S'],
  ['m', 'M'],
  ['l', 'L'],
  ['xl', 'XL'],
];
const SHAPES = [
  ['', 'Auto', 1.5],
  ['land', 'Landscape', 1.5],
  ['wide', 'Wide', 1.85],
  ['sq', 'Square', 1],
  ['port', 'Portrait', 0.78],
];
const blank = () => ({
  id: `new-${Date.now().toString(36)}`,
  title: 'Untitled project',
  category: '',
  year: String(new Date().getFullYear()),
  role: '',
  tech: [],
  description: '',
  img: '',
  link: '',
  featured: false,
  size: '',
  shape: '',
});

async function api(path, { method = 'GET', body, key } = {}) {
  const res = await fetch(`/api/${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(key ? { 'x-admin-key': key } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    Object.assign(err, { status: res.status, locked: !!data.locked, retryAfter: data.retryAfter, triesLeft: data.triesLeft });
    throw err;
  }
  return data;
}

// remember a lockout across reloads so the form shows it (the server enforces it either way)
const LOCK_KEY = 'darkroom-locked-until';
const lockedUntil = () => Number(localStorage.getItem(LOCK_KEY)) || 0;
const fmtClock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

// shrink and convert in the browser before uploading: a 2000px WebP is a
// fraction of a raw screenshot and keeps the site fast
async function prepareImage(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close?.();
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/webp', 0.86));
  if (!blob) throw new Error('This browser could not convert the image.');
  const data = await new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.onerror = reject;
    fr.readAsDataURL(blob);
  });
  const stem = file.name.replace(/\.[^.]+$/, '') || 'image';
  return { filename: `${stem}.webp`, data, kb: Math.round(blob.size / 1024) };
}

function Login({ onLogin }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [until, setUntil] = useState(lockedUntil);
  const [now, setNow] = useState(() => Date.now());
  const left = Math.max(0, Math.ceil((until - now) / 1000));
  const locked = left > 0;
  useEffect(() => {
    if (!locked) return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [locked]);
  useEffect(() => {
    if (until && !locked) {
      localStorage.removeItem(LOCK_KEY);
      setErr('');
    }
  }, [until, locked]);
  const submit = async (e) => {
    e.preventDefault();
    if (locked) return;
    setBusy(true);
    setErr('');
    try {
      await api('login', { method: 'POST', key: pw });
      localStorage.removeItem(LOCK_KEY);
      sessionStorage.setItem(KEY, pw);
      onLogin(pw);
    } catch (e2) {
      if (e2.locked) {
        const t = Date.now() + (e2.retryAfter || 900) * 1000;
        localStorage.setItem(LOCK_KEY, String(t));
        setUntil(t);
        setNow(Date.now());
        setPw('');
      }
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="flex min-h-screen items-center justify-center bg-ink p-6">
      <form onSubmit={submit} className="relative w-full max-w-sm p-10">
        {/* viewfinder corners */}
        {['left-0 top-0 border-l border-t', 'right-0 top-0 border-r border-t', 'bottom-0 left-0 border-b border-l', 'bottom-0 right-0 border-b border-r'].map((c) => (
          <span key={c} aria-hidden className={`absolute h-5 w-5 border-signal ${c}`} />
        ))}
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-signal">Darkroom</p>
        <h1 className="mt-3 font-sans text-5xl font-semibold tracking-[-0.03em]">Sign in</h1>
        <label className="mt-8 block">
          <span className="label">Password</span>
          <input type="password" autoFocus disabled={locked} value={pw} onChange={(e) => setPw(e.target.value)} className="mt-2 w-full disabled:opacity-40" />
        </label>
        {locked ? (
          <p role="alert" className="mt-3 text-sm text-signal">
            Too many wrong passwords. Locked for <span className="font-mono tabular-nums">{fmtClock(left)}</span>
          </p>
        ) : (
          err && (
            <p role="alert" className="mt-3 text-sm text-signal">
              {err}
            </p>
          )
        )}
        <button disabled={busy || !pw || locked} className="mt-6 w-full rounded-full bg-paper py-3 font-mono text-xs uppercase tracking-[0.2em] text-ink disabled:opacity-40">
          {locked ? 'Locked' : busy ? 'Checking…' : 'Enter'}
        </button>
        <Link to="/" className="label mt-6 block text-center hover:text-paper">
          ← Back to site
        </Link>
      </form>
    </main>
  );
}

function Field({ label, hint, children, aside }) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between">
        <span className="label">{label}</span>
        {aside && <span className="font-mono text-[10px] text-mute">{aside}</span>}
      </span>
      <div className="mt-2">{children}</div>
      {hint && <span className="mt-1.5 block text-xs text-mute">{hint}</span>}
    </label>
  );
}

function Segmented({ value, options, onChange, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-full border border-white/10 p-1">
      {options.map(([v, text]) => (
        <button
          key={v || 'auto'}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={`rounded-full px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.12em] ${value === v ? 'bg-paper text-ink' : 'text-mute hover:text-paper'}`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

function TechInput({ value, onChange }) {
  const [draft, setDraft] = useState('');
  // takes one tag or a pasted list ("React, Three.js")
  const add = (t) => {
    const fresh = t
      .split(',')
      .map((v) => v.trim())
      .filter((v, i, a) => v && !value.includes(v) && a.indexOf(v) === i);
    if (fresh.length) onChange([...value, ...fresh]);
    setDraft('');
  };
  const typed = (text) => {
    if (!text.includes(',')) return setDraft(text);
    const parts = text.split(',');
    const rest = parts.pop();
    add(parts.join(','));
    setDraft(rest);
  };
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-white/10 bg-coal p-1.5 focus-within:border-signal">
      {value.map((t) => (
        <span key={t} className="flex items-center gap-1 rounded-full bg-white/[0.07] py-1 pl-3 pr-1.5 font-mono text-[11px] uppercase tracking-wider">
          {t}
          <button type="button" onClick={() => onChange(value.filter((x) => x !== t))} aria-label={`Remove ${t}`} className="rounded-full p-0.5 text-mute hover:text-paper">
            <X size={12} />
          </button>
        </span>
      ))}
      <input
        value={draft}
        onChange={(e) => typed(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            add(draft);
          } else if (e.key === 'Backspace' && !draft && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={() => draft && add(draft)}
        placeholder={value.length ? 'Add…' : 'React, FastAPI, LangGraph…'}
        aria-label="Add a technology"
        className="min-w-[8rem] flex-1 border-0 bg-transparent px-2 py-1 focus:border-0"
      />
    </div>
  );
}

// the print exactly as it lands on the light table
function Preview({ project }) {
  const [developed, setDeveloped] = useState(false);
  const ratio = (SHAPES.find(([v]) => v === project.shape) || SHAPES[0])[2];
  const width = { s: 188, m: 304, l: 420, xl: 536 }[project.size] || 360;
  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="label">On the light table</span>
        <button type="button" onClick={() => setDeveloped((d) => !d)} className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-mute hover:text-paper">
          {developed ? 'Show negative' : 'Develop'}
        </button>
      </div>
      <div className="mt-3 flex min-h-[340px] items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-[#0b0b0a] p-8 [background-image:linear-gradient(rgba(236,235,230,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(236,235,230,0.035)_1px,transparent_1px)] [background-size:44px_44px]">
        <div className="lt-slot" style={{ position: 'relative', width: Math.min(width, 520) }}>
          <div className="lt-print" style={{ cursor: 'default' }}>
            <span className="lt-film" style={{ height: Math.min(width, 520) / ratio }}>
              <span className="lt-photo">
                {project.img ? (
                  <img src={projectThumb(project)} onError={onImgError(project)} alt="" className="lt-img" style={developed ? { filter: 'none' } : undefined} />
                ) : (
                  <span className="flex h-full items-center justify-center font-mono text-[10px] uppercase tracking-[0.2em] text-mute">No image</span>
                )}
              </span>
              <span className="lt-edge lt-edge-top">
                {(project.title || 'XXX').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase()} ▸ 01A
              </span>
              <span className="lt-edge lt-edge-bot">SAFETY FILM {project.year || '2026'}</span>
            </span>
          </div>
          <div className="lt-cap">
            <span className="lt-title" style={{ color: '#ecebe6' }}>
              {project.title}
            </span>
            <span className="lt-meta">
              {project.category}
              {project.year ? ` · ${project.year}` : ''}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function Editor({ project, onChange, onUpload, categories, onDelete, onDuplicate, titleRef }) {
  const [uploading, setUploading] = useState('');
  const [upErr, setUpErr] = useState('');
  const [over, setOver] = useState(false);
  const fileRef = useRef(null);
  const set = (k) => (e) => onChange({ ...project, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const linkBad = project.link && !/^https?:\/\//i.test(project.link);

  const upload = async (file) => {
    if (!file || !file.type.startsWith('image/')) return setUpErr('That is not an image.');
    setUpErr('');
    try {
      setUploading('Preparing…');
      const prepared = await prepareImage(file);
      setUploading(`Uploading ${prepared.kb} KB…`);
      const url = await onUpload(prepared);
      onChange({ ...project, img: url });
    } catch (err) {
      setUpErr(err.message);
    } finally {
      setUploading('');
    }
  };

  return (
    <div className="grid gap-10 xl:grid-cols-[1fr_440px]">
      <div className="space-y-6">
        <div className="grid gap-6 md:grid-cols-[1fr_200px]">
          <Field label="Title">
            <input ref={titleRef} value={project.title} onChange={set('title')} className="w-full text-base" required />
          </Field>
          <Field label="Year">
            <input value={project.year || ''} onChange={set('year')} placeholder="2026" className="w-full" />
          </Field>
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          <Field label="Category">
            <input value={project.category} onChange={set('category')} list="cats" placeholder="AI/ML" className="w-full" />
            <datalist id="cats">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Field>
          <Field label="Role" hint="One line, shown in italics under the title.">
            <input value={project.role || ''} onChange={set('role')} placeholder="Design and full-stack build" className="w-full" />
          </Field>
        </div>
        <Field label="Description" aside={`${project.description.length} / 2000`}>
          <textarea value={project.description} onChange={set('description')} rows={5} maxLength={2000} className="w-full resize-y" />
        </Field>
        <Field label="Tech stack" hint="Enter or comma adds one; Backspace removes the last.">
          <TechInput value={project.tech} onChange={(tech) => onChange({ ...project, tech })} />
        </Field>
        <Field label="Live or repo link">
          <input value={project.link} onChange={set('link')} placeholder="https://…" className={`w-full ${linkBad ? 'border-signal' : ''}`} />
          {linkBad && <span className="mt-1.5 block text-xs text-signal">Links need to start with http:// or https://</span>}
        </Field>

        <div>
          <span className="label">Image</span>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              upload(e.dataTransfer.files?.[0]);
            }}
            className={`mt-2 flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-6 py-8 text-center transition-colors ${over ? 'border-signal bg-signal/5' : 'border-white/15'}`}
          >
            <ImagePlus size={20} className="text-mute" />
            <p className="text-sm">
              {uploading || (
                <>
                  Drop an image here, or{' '}
                  <button type="button" onClick={() => fileRef.current?.click()} className="text-signal underline-offset-4 hover:underline">
                    choose a file
                  </button>
                </>
              )}
            </p>
            <p className="text-xs text-mute">Converted to WebP and resized to 2000px before it uploads.</p>
            <input ref={fileRef} type="file" accept="image/*" onChange={(e) => (upload(e.target.files?.[0]), (e.target.value = ''))} className="sr-only" />
          </div>
          <input value={project.img} onChange={set('img')} placeholder="…or paste a URL or a /path in public/" className="mt-2 w-full" aria-label="Image URL" />
          {upErr && (
            <p role="alert" className="mt-2 text-sm text-signal">
              {upErr}
            </p>
          )}
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Field label="Print size">
            <Segmented label="Print size" value={project.size || ''} options={SIZES} onChange={(size) => onChange({ ...project, size })} />
          </Field>
          <Field label="Print shape">
            <Segmented label="Print shape" value={project.shape || ''} options={SHAPES} onChange={(shape) => onChange({ ...project, shape })} />
          </Field>
        </div>

        <label className="flex items-center gap-3">
          <input type="checkbox" checked={project.featured} onChange={set('featured')} className="h-4 w-4 accent-signal" />
          <span className="text-sm">Featured</span>
        </label>

        <div className="flex gap-2 border-t border-white/10 pt-6">
          <button type="button" onClick={onDuplicate} className="flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-xs hover:border-paper">
            <Copy size={14} /> Duplicate
          </button>
          <button type="button" onClick={onDelete} className="flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-xs text-mute hover:border-signal hover:text-signal">
            <Trash2 size={14} /> Delete
          </button>
        </div>
      </div>

      <div className="xl:sticky xl:top-24 xl:self-start">
        <Preview project={project} />
      </div>
    </div>
  );
}

export default function Admin() {
  const [key, setKey] = useState(() => sessionStorage.getItem(KEY) || '');
  const [projects, setProjects] = useState([]);
  const [saved, setSaved] = useState('[]');
  const [sel, setSel] = useState(0);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState(null);
  const [saving, setSaving] = useState(false);
  const [dragI, setDragI] = useState(null);
  const titleRef = useRef(null);

  const dirty = JSON.stringify(projects) !== saved;
  const categories = useMemo(() => [...new Set(projects.map((p) => p.category).filter(Boolean))], [projects]);

  useEffect(() => {
    document.title = 'Darkroom · Projects admin';
  }, []);

  useEffect(() => {
    if (!key) return;
    api('projects')
      .catch(() => fetch('/data/projects.json').then((r) => r.json()))
      .then((data) => {
        setProjects(data);
        setSaved(JSON.stringify(data));
      })
      .catch((e) => setStatus({ type: 'error', text: e.message }));
  }, [key]);

  useEffect(() => {
    const warn = (e) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const save = useCallback(async () => {
    if (!dirty || saving) return;
    setSaving(true);
    setStatus(null);
    try {
      const res = await api('projects', { method: 'PUT', body: projects, key });
      setProjects(res.projects);
      setSaved(JSON.stringify(res.projects));
      setStatus({ type: 'ok', text: res.message });
    } catch (e) {
      if (/password/i.test(e.message)) {
        sessionStorage.removeItem(KEY);
        setKey('');
      }
      setStatus({ type: 'error', text: e.message });
    } finally {
      setSaving(false);
    }
  }, [dirty, saving, projects, key]);

  // Ctrl/Cmd + S saves
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        save();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [save]);

  if (!key) return <Login onLogin={setKey} />;

  const current = projects[sel];
  const update = (p) => setProjects((ps) => ps.map((x, i) => (i === sel ? p : x)));
  const add = () => {
    setProjects((ps) => [blank(), ...ps]);
    setSel(0);
    setQuery('');
    setTimeout(() => {
      titleRef.current?.focus();
      titleRef.current?.select();
    }, 0);
  };
  const duplicate = () => {
    const copy = { ...current, id: `new-${Date.now().toString(36)}`, title: `${current.title} (copy)` };
    setProjects((ps) => [...ps.slice(0, sel + 1), copy, ...ps.slice(sel + 1)]);
    setSel(sel + 1);
  };
  const remove = (i) => {
    if (!window.confirm(`Delete "${projects[i].title}"? It is removed from the site when you save.`)) return;
    setProjects((ps) => ps.filter((_, j) => j !== i));
    setSel((s) => Math.max(0, s >= i ? s - 1 : s));
  };
  const reorder = (from, to) => {
    if (from === to || from == null) return;
    setProjects((ps) => {
      const next = [...ps];
      const [m] = next.splice(from, 1);
      next.splice(to, 0, m);
      return next;
    });
    setSel((s) => (s === from ? to : from < s && to >= s ? s - 1 : from > s && to <= s ? s + 1 : s));
  };
  const toggleFeatured = (i) => setProjects((ps) => ps.map((x, j) => (j === i ? { ...x, featured: !x.featured } : x)));

  const uploadImage = async ({ filename, data }) => {
    const res = await api('upload', { method: 'POST', body: { filename, data }, key });
    return res.url;
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(projects, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'projects.json';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const logout = () => {
    sessionStorage.removeItem(KEY);
    setKey('');
  };

  const q = query.toLowerCase();
  const visible = projects.map((p, i) => ({ p, i })).filter(({ p }) => `${p.title} ${p.category} ${p.tech.join(' ')}`.toLowerCase().includes(q));

  return (
    <main className="min-h-screen bg-ink">
      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-ink px-5 py-4 md:px-8">
        <div className="flex items-baseline gap-5">
          <Link to="/" className="label hover:text-paper">
            ← Site
          </Link>
          <h1 className="font-sans text-2xl font-semibold tracking-[-0.02em]">
            Darkroom
            <span className="ml-3 font-mono text-[11px] font-normal uppercase tracking-[0.2em] text-mute">
              {projects.length} projects · {projects.filter((p) => p.featured).length} featured
            </span>
          </h1>
        </div>
        <div className="flex items-center gap-2">
          {dirty && <span className="label mr-2 text-signal">Unsaved changes</span>}
          <Link to="/projects" target="_blank" className="rounded-full border border-white/15 px-4 py-2 text-xs hover:border-paper">
            View table ↗
          </Link>
          <button onClick={exportJson} className="flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-xs hover:border-paper" title="Download projects.json">
            <Download size={14} /> Export
          </button>
          <button
            onClick={save}
            disabled={!dirty || saving}
            title="Save and publish (Ctrl+S)"
            className="flex items-center gap-2 rounded-full bg-signal px-5 py-2 text-xs font-semibold text-ink disabled:opacity-40"
          >
            <Save size={14} /> {saving ? 'Saving…' : 'Save & publish'}
          </button>
          <button onClick={logout} className="rounded-full p-2 text-mute hover:text-paper" aria-label="Log out" title="Log out">
            <LogOut size={16} />
          </button>
        </div>
      </header>

      {status && (
        <p role="status" className={`flex items-center justify-between px-5 py-3 text-sm md:px-8 ${status.type === 'ok' ? 'bg-signal/10 text-signal' : 'bg-red-500/10 text-red-300'}`}>
          {status.text}
          <button onClick={() => setStatus(null)} aria-label="Dismiss" className="opacity-70 hover:opacity-100">
            <X size={14} />
          </button>
        </p>
      )}

      <div className="grid md:grid-cols-[360px_1fr]">
        <aside className="border-r border-white/10 md:sticky md:top-[69px] md:h-[calc(100vh-69px)] md:overflow-y-auto">
          <div className="flex gap-2 border-b border-white/10 p-4">
            <label className="flex flex-1 items-center gap-2 rounded-md border border-white/10 bg-coal px-3 focus-within:border-signal">
              <Search size={14} className="text-mute" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search…" className="w-full border-0 bg-transparent px-0 focus:border-0" aria-label="Search projects" />
            </label>
            <button onClick={add} className="flex items-center gap-1 whitespace-nowrap rounded-md bg-paper px-3 text-xs font-semibold text-ink">
              <Plus size={14} /> New
            </button>
          </div>
          <ul>
            {visible.map(({ p, i }) => (
              <li
                key={p.id + i}
                draggable={!query}
                onDragStart={() => setDragI(i)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  reorder(dragI, i);
                  setDragI(null);
                }}
                onDragEnd={() => setDragI(null)}
                className={`group flex items-center gap-3 border-b border-white/5 px-3 py-2.5 ${i === sel ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'} ${dragI === i ? 'opacity-40' : ''}`}
              >
                <GripVertical size={14} className={`flex-none text-mute ${query ? 'opacity-20' : 'cursor-grab'}`} aria-hidden />
                <span className="flex h-10 w-14 flex-none overflow-hidden rounded-sm border-y-[3px] border-[#1b1a17] bg-[#1b1a17]">
                  {p.img && (
                    <img
                      src={projectThumb(p)}
                      onError={onImgError(p)}
                      alt=""
                      className="h-full w-full object-cover transition-[filter] duration-500"
                      style={{ filter: i === sel ? 'none' : 'invert(1) grayscale(1) brightness(0.8)' }}
                    />
                  )}
                </span>
                <button onClick={() => setSel(i)} className="min-w-0 flex-1 text-left">
                  <span className="block truncate text-sm">{p.title}</span>
                  <span className="label block truncate">
                    {p.category || 'No category'}
                    {p.year ? ` · ${p.year}` : ''}
                  </span>
                </button>
                <button onClick={() => toggleFeatured(i)} aria-label={p.featured ? `Unfeature ${p.title}` : `Feature ${p.title}`} title="Featured" className="p-1 text-mute hover:text-paper">
                  <Star size={14} className={p.featured ? 'fill-signal text-signal' : ''} />
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <section className="p-5 md:p-10">
          {current ? (
            <div className="mx-auto max-w-6xl">
              <p className="label mb-8">
                Editing {String(sel + 1).padStart(2, '0')} / {String(projects.length).padStart(2, '0')}
              </p>
              <Editor
                project={current}
                onChange={update}
                onUpload={uploadImage}
                categories={categories}
                onDelete={() => remove(sel)}
                onDuplicate={duplicate}
                titleRef={titleRef}
              />
            </div>
          ) : (
            <p className="label">No projects yet. Click “New” to add one.</p>
          )}
        </section>
      </div>
    </main>
  );
}
