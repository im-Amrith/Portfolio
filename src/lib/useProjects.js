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
