import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, Download, LogOut, Plus, Save, Star, Trash2, Upload } from 'lucide-react';

const KEY = 'portfolio-admin-key';
const blank = () => ({
  id: `new-${Date.now().toString(36)}`,
  title: 'Untitled project',
  category: 'Web Dev',
  tech: [],
  description: '',
  img: '',
  link: '',
  featured: false,
});

async function api(path, { method = 'GET', body, key } = {}) {
  const res = await fetch(`/api/${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(key ? { 'x-admin-key': key } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

const fileToBase64 = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });

function Login({ onLogin }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      await api('login', { method: 'POST', key: pw });
      sessionStorage.setItem(KEY, pw);
      onLogin(pw);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-xl border border-white/10 bg-coal p-8">
        <p className="label text-signal">// Admin</p>
        <h1 className="font-serif text-4xl">Sign in</h1>
        <label className="block">
          <span className="label">Password</span>
          <input type="password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} className="mt-1 w-full" />
        </label>
        {err && <p role="alert" className="text-sm text-signal">{err}</p>}
        <button disabled={busy || !pw} className="w-full rounded-full bg-paper py-2.5 font-mono text-xs uppercase tracking-widest text-ink disabled:opacity-40">
          {busy ? 'Checking…' : 'Enter'}
        </button>
        <Link to="/" className="label block text-center hover:text-paper">← Back to site</Link>
      </form>
    </main>
  );
}

function Field({ label, children, hint }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <div className="mt-1">{children}</div>
      {hint && <span className="mt-1 block text-xs text-mute">{hint}</span>}
    </label>
  );
}

function Editor({ project, onChange, onUpload, categories }) {
  const [uploading, setUploading] = useState(false);
  const [upErr, setUpErr] = useState('');
  const set = (k) => (e) => onChange({ ...project, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setUpErr('');
    try {
      const url = await onUpload(file);
      onChange({ ...project, img: url });
    } catch (err) {
      setUpErr(err.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-5 md:grid-cols-2">
        <Field label="Title">
          <input value={project.title} onChange={set('title')} className="w-full" required />
        </Field>
        <Field label="Category">
          <input value={project.category} onChange={set('category')} list="cats" className="w-full" />
          <datalist id="cats">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
      </div>
      <Field label="Description">
        <textarea value={project.description} onChange={set('description')} rows={5} className="w-full resize-y" />
      </Field>
      <Field label="Tech stack" hint="Comma separated, e.g. React, FastAPI, LangGraph">
        <input
          value={project.tech.join(', ')}
          onChange={(e) => onChange({ ...project, tech: e.target.value.split(',').map((t) => t.trimStart()) })}
          onBlur={() => onChange({ ...project, tech: project.tech.map((t) => t.trim()).filter(Boolean) })}
          className="w-full"
        />
      </Field>
      <Field label="Live / repo link">
        <input value={project.link} onChange={set('link')} placeholder="https://…" className="w-full" />
      </Field>
      <Field label="Image" hint="Paste a URL or a /path from public/, or upload a file (max 3 MB).">
        <div className="flex gap-2">
          <input value={project.img} onChange={set('img')} placeholder="/my-image.png" className="w-full" />
          <label className="flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-md border border-white/15 px-3 text-xs hover:border-signal">
            <Upload size={14} /> {uploading ? 'Uploading…' : 'Upload'}
            <input type="file" accept="image/*" onChange={upload} className="sr-only" disabled={uploading} />
          </label>
        </div>
      </Field>
      {upErr && <p role="alert" className="text-sm text-signal">{upErr}</p>}
      {project.img && <img src={project.img} alt="Preview" className="aspect-video w-full rounded-lg border border-white/10 object-cover" />}
      <label className="flex items-center gap-3">
        <input type="checkbox" checked={project.featured} onChange={set('featured')} className="h-4 w-4 accent-[#ff4b1f]" />
        <span className="text-sm">Featured on the home page (3D drum)</span>
      </label>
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

  const dirty = JSON.stringify(projects) !== saved;
  const categories = useMemo(() => [...new Set(projects.map((p) => p.category))], [projects]);

  useEffect(() => {
    document.title = 'Admin — Portfolio';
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

  if (!key) return <Login onLogin={setKey} />;

  const current = projects[sel];
  const update = (p) => setProjects((ps) => ps.map((x, i) => (i === sel ? p : x)));
  const add = () => {
    setProjects((ps) => [blank(), ...ps]);
    setSel(0);
    setQuery('');
  };
  const remove = (i) => {
    if (!window.confirm(`Delete "${projects[i].title}"? This is published on the next save.`)) return;
    setProjects((ps) => ps.filter((_, j) => j !== i));
    setSel((s) => Math.max(0, s >= i ? s - 1 : s));
  };
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= projects.length) return;
    setProjects((ps) => {
      const next = [...ps];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
    if (sel === i) setSel(j);
    else if (sel === j) setSel(i);
  };
  const toggleFeatured = (i) => setProjects((ps) => ps.map((x, j) => (j === i ? { ...x, featured: !x.featured } : x)));

  const save = async () => {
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
  };

  const uploadImage = async (file) => {
    const data = await fileToBase64(file);
    const res = await api('upload', { method: 'POST', body: { filename: file.name, data }, key });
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

  const visible = projects.map((p, i) => ({ p, i })).filter(({ p }) => (p.title + p.category).toLowerCase().includes(query.toLowerCase()));

  return (
    <main className="min-h-screen">
      <header className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-ink/90 px-5 py-4 backdrop-blur md:px-8">
        <div className="flex items-center gap-4">
          <Link to="/" className="label hover:text-paper">← Site</Link>
          <h1 className="font-serif text-2xl">Projects admin</h1>
          <span className="label">{projects.length} total · {projects.filter((p) => p.featured).length} featured</span>
        </div>
        <div className="flex items-center gap-2">
          {dirty && <span className="label text-signal">Unsaved changes</span>}
          <button onClick={exportJson} className="flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-xs hover:border-paper" title="Download projects.json">
            <Download size={14} /> Export
          </button>
          <button onClick={save} disabled={!dirty || saving} className="flex items-center gap-2 rounded-full bg-signal px-4 py-2 text-xs font-semibold text-ink disabled:opacity-40">
            <Save size={14} /> {saving ? 'Saving…' : 'Save & publish'}
          </button>
          <button onClick={logout} className="rounded-full p-2 text-mute hover:text-paper" aria-label="Log out" title="Log out">
            <LogOut size={16} />
          </button>
        </div>
      </header>

      {status && (
        <p role="status" className={`px-5 py-3 text-sm md:px-8 ${status.type === 'ok' ? 'bg-emerald-500/10 text-emerald-300' : 'bg-signal/10 text-signal'}`}>
          {status.text}
        </p>
      )}

      <div className="grid md:grid-cols-[380px_1fr]">
        <aside className="border-r border-white/10 md:h-[calc(100vh-65px)] md:overflow-y-auto">
          <div className="flex gap-2 border-b border-white/10 p-4">
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search…" className="w-full" aria-label="Search projects" />
            <button onClick={add} className="flex items-center gap-1 whitespace-nowrap rounded-md bg-paper px-3 text-xs font-semibold text-ink">
              <Plus size={14} /> New
            </button>
          </div>
          <ul>
            {visible.map(({ p, i }) => (
              <li key={p.id + i} className={`group flex items-center gap-3 border-b border-white/5 px-4 py-3 ${i === sel ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'}`}>
                <img src={p.img || '/placeholder.svg'} alt="" className="h-10 w-14 flex-none rounded object-cover" />
                <button onClick={() => setSel(i)} className="min-w-0 flex-1 text-left">
                  <span className="block truncate text-sm">{p.title}</span>
                  <span className="label block truncate">{p.category}</span>
                </button>
                <div className="flex items-center gap-0.5 text-mute">
                  <button onClick={() => toggleFeatured(i)} aria-label={p.featured ? 'Unfeature' : 'Feature'} title="Featured" className="p-1 hover:text-paper">
                    <Star size={14} className={p.featured ? 'fill-signal text-signal' : ''} />
                  </button>
                  <button onClick={() => move(i, -1)} aria-label="Move up" className="p-1 hover:text-paper"><ArrowUp size={14} /></button>
                  <button onClick={() => move(i, 1)} aria-label="Move down" className="p-1 hover:text-paper"><ArrowDown size={14} /></button>
                  <button onClick={() => remove(i)} aria-label={`Delete ${p.title}`} className="p-1 hover:text-signal"><Trash2 size={14} /></button>
                </div>
              </li>
            ))}
          </ul>
        </aside>

        <section className="p-5 md:p-8">
          {current ? (
            <div className="mx-auto max-w-3xl">
              <div className="mb-6 flex items-center justify-between">
                <p className="label">Editing #{sel + 1}</p>
                <button onClick={() => remove(sel)} className="flex items-center gap-1 text-xs text-mute hover:text-signal">
                  <Trash2 size={14} /> Delete project
                </button>
              </div>
              <Editor project={current} onChange={update} onUpload={uploadImage} categories={categories} />
            </div>
          ) : (
            <p className="label">No projects — click “New” to add one.</p>
          )}
        </section>
      </div>
    </main>
  );
}
