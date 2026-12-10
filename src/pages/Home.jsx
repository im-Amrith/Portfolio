import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import DotMatrixHero from '../components/DotMatrixHero';
import WalkthroughZoom from '../components/WalkthroughZoom';
import ParticleMorph from '../components/ParticleMorph';
import SkillsMarquee from '../components/SkillsMarquee';
import WorksDrum from '../components/WorksDrum';
import BookFlip from '../components/BookFlip';
import GridCollage from '../components/GridCollage';
import Contact from '../components/Contact';
import { ScrollTrigger } from '../lib/gsap';
import { scrollToTarget } from '../lib/smooth';

export default function Home({ ready }) {
  const { hash } = useLocation();

  useEffect(() => {
    // pinned sections change the page height once images/fonts settle
    const t = setTimeout(() => ScrollTrigger.refresh(), 400);
    window.addEventListener('load', ScrollTrigger.refresh);
    return () => {
      clearTimeout(t);
      window.removeEventListener('load', ScrollTrigger.refresh);
    };
  }, []);

  useEffect(() => {
    if (!hash || !ready) return;
    const t = setTimeout(() => scrollToTarget(hash, { immediate: true }), 500);
    return () => clearTimeout(t);
  }, [hash, ready]);

  return (
    <main>
      <DotMatrixHero ready={ready} />
      <WalkthroughZoom />
      <ParticleMorph />
      <SkillsMarquee />
      <WorksDrum />
      <BookFlip />
      <GridCollage />
      <Contact />
    </main>
  );
}
