import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { RiftProvider } from './components/Rift';
import Preloader from './components/Preloader';
import Nav from './components/Nav';
import Cursor from './components/Cursor';
import Home from './pages/Home';
import ProjectsPage from './pages/ProjectsPage';
import { startSmoothScroll, stopSmoothScroll } from './lib/smooth';
import { ScrollTrigger } from './lib/gsap';
import { watchFrames } from './lib/perf';

const Admin = lazy(() => import('./pages/Admin'));

function PublicSite() {
  const [ready, setReady] = useState(false);
  const done = useCallback(() => setReady(true), []);
  const { pathname } = useLocation();

  useEffect(() => {
    watchFrames();
    startSmoothScroll();
    return stopSmoothScroll;
  }, []);

  useEffect(() => {
    // new route -> fresh measurements for every ScrollTrigger
    requestAnimationFrame(() => ScrollTrigger.refresh());
  }, [pathname]);

  return (
    <div className="grain">
      {!ready && <Preloader onDone={done} />}
      <Cursor />
      <Nav />
      <Routes>
        <Route path="/" element={<Home ready={ready} />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="*" element={<Home ready={ready} />} />
      </Routes>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <RiftProvider>
        <Routes>
          <Route
            path="/admin/*"
            element={
              <Suspense fallback={<p className="label p-10">Loading admin…</p>}>
                <Admin />
              </Suspense>
            }
          />
          <Route path="/*" element={<PublicSite />} />
        </Routes>
      </RiftProvider>
    </BrowserRouter>
  );
}
