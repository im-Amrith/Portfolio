import { useLocation } from 'react-router-dom';
import { RiftLink } from './Rift';
import { useRift } from './riftContext';
import Scramble from './Scramble';
import SoundToggle from './SoundToggle';
import { scrollToTarget } from '../lib/smooth';
import { profile } from '../content';

const links = [
  { label: 'About', hash: '#about' },
  { label: 'Work', hash: '#work' },
  { label: 'Experience', hash: '#experience' },
  { label: 'Contact', hash: '#contact' },
];

export default function Nav() {
  const { pathname } = useLocation();
  const go = useRift();
  const onHash = (e, hash) => {
    e.preventDefault();
    if (pathname !== '/') return go('/' + hash);
    scrollToTarget(hash);
  };

  return (
    <header className="fixed inset-x-0 top-0 z-50 mix-blend-difference">
      <nav className="flex items-center justify-between px-5 py-5 md:px-10" aria-label="Main">
        <RiftLink to="/" className="font-mono text-xs uppercase tracking-[0.25em] text-white">
          {profile.name}
          <span className="text-white/50">©26</span>
        </RiftLink>
        <ul className="flex items-center gap-4 md:gap-8">
          <li>
            <SoundToggle />
          </li>
          {links.map((l) => (
            <li key={l.hash} className="hidden md:block">
              <a href={`/${l.hash}`} onClick={(e) => onHash(e, l.hash)} className="font-mono text-xs uppercase tracking-[0.2em] text-white">
                <Scramble text={l.label} trigger="hover" duration={0.6} />
              </a>
            </li>
          ))}
          <li>
            <RiftLink
              to="/projects"
              className="whitespace-nowrap rounded-full border border-white/40 px-4 py-2 font-mono text-xs uppercase tracking-[0.2em] text-white"
            >
              <Scramble text="All projects" trigger="hover" duration={0.6} />
            </RiftLink>
          </li>
        </ul>
      </nav>
    </header>
  );
}
