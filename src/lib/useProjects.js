import { useEffect, useState } from 'react';

let cache = null;

// Public pages read the static JSON that the admin panel writes.
export function useProjects() {
  const [projects, setProjects] = useState(cache || []);
  const [loading, setLoading] = useState(!cache);
  useEffect(() => {
    if (cache) return;
    let alive = true;
    fetch('/data/projects.json', { cache: 'no-cache' })
      .then((r) => r.json())
      .then((data) => {
        cache = data;
        if (alive) setProjects(data);
      })
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);
  return { projects, loading };
}

export const projectImage = (p) => p?.img || '/placeholder.svg';

// A light WebP copy of a project's image, made by `npm run thumbs` into
// public/thumbs/ (1000px wide, or 1800px with large). Images that have no copy
// (remote URLs, fresh uploads) are used as they are. Pair it with
// onImgError on <img>, which swaps back to the original if a copy is missing.
export function projectThumb(p, large = false) {
  const src = p?.img;
  if (!src) return '/placeholder.svg';
  if (!src.startsWith('/') || src.startsWith('/uploads/') || src.startsWith('/thumbs/')) return src;
  const stem = src.replace(/^.*\//, '').replace(/\.[^.]+$/, '');
  return `/thumbs/${stem}${large ? '@2' : ''}.webp`;
}

export const onImgError = (p) => (e) => {
  const img = e.currentTarget;
  if (p?.img && !img.dataset.fellBack) {
    img.dataset.fellBack = '1';
    img.src = p.img;
  }
};
