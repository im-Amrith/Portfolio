import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import PortraitHero from '../components/PortraitHero';
import HeroEditorial from '../components/heroes/HeroEditorial';
import HeroSplit from '../components/heroes/HeroSplit';
import HeroNameBehind from '../components/heroes/HeroNameBehind';
import HeroScroll from '../components/heroes/HeroScroll';
import WalkthroughZoom from '../components/WalkthroughZoom';
import AboutBadge from '../components/about-badge/AboutBadge';
import ParticleMorph from '../components/ParticleMorph';
import WhatIDo from '../components/what-i-do/WhatIDo';
import SkillsMarquee from '../components/SkillsMarquee';
import WorksDrum from '../components/WorksDrum';
import WorksSphere from '../components/works-sphere/WorksSphere';
import BookFlip from '../components/BookFlip';
import ExperienceArchive from '../components/archive/ExperienceArchive';
import MoodContact from '../components/MoodContact';
import { ScrollTrigger } from '../lib/gsap';

// Hero layouts to compare: open /?hero=current (or editorial, split, behind, scroll).
// To settle on one, render it directly below and delete this map.
const HeroNameBehindScroll = (props) => <HeroNameBehind {...props} scroll />;
const HEROES = {
  'behind-scroll': HeroNameBehindScroll, // 4 + 5: name behind the figure, scroll scatter (default)
  current: PortraitHero,   // 1: name left, tagline right
  editorial: HeroEditorial, // 2: editorial frame
  split: HeroSplit,         // 3: off-centre split
  behind: HeroNameBehind,   // 4: name behind the figure
  scroll: HeroScroll,       // 5: scroll-driven scatter
};
import { scrollToTarget } from '../lib/smooth';

export default function Home({ ready }) {
  const { hash, search } = useLocation();
  const heroKey = new URLSearchParams(search).get('hero');
  const Hero = HEROES[heroKey] || HEROES['behind-scroll'];
  // works section: the sphere by default, ?works=drum for the old drum
  const Works = new URLSearchParams(search).get('works') === 'drum' ? WorksDrum : WorksSphere;
  // about section: the lanyard badge by default, ?about=zoom for the old image zoom
  const About = new URLSearchParams(search).get('about') === 'zoom' ? WalkthroughZoom : AboutBadge;
  // experience: the archive right after About by default, ?exp=book for the old book flip
  // what I do: the ASCII "Decrypted" scene by default, ?services=particles for the old particle morph
  const Services = new URLSearchParams(search).get('services') === 'particles' ? ParticleMorph : WhatIDo;
  const bookExp = new URLSearchParams(search).get('exp') === 'book';

  useEffect(() => {
    // a different hero can add or remove a pin: re-measure every trigger
    requestAnimationFrame(() => ScrollTrigger.refresh());
  }, [Hero, Works, About, Services, bookExp]);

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
      <Hero ready={ready} />
      <About />
      {!bookExp && <ExperienceArchive />}
      <Services />
      <SkillsMarquee />
      <Works />
      {bookExp && <BookFlip />}
      <MoodContact />
    </main>
  );
}
