import WarpedGrid from './WarpedGrid';
import Scramble from './Scramble';
import { profile } from '../content';

export default function Contact() {
  return (
    <footer id="contact" className="relative flex min-h-[100svh] flex-col overflow-hidden bg-ink px-5 pb-8 pt-24 md:px-10">
      <WarpedGrid />
      <p className="label relative text-signal">// 06 — Contact</p>
      <div className="relative my-auto">
        <h2 className="font-serif text-[15vw] leading-[0.85] md:text-[11vw]">
          Let’s build
          <br />
          <span className="italic text-mute">something</span> <span className="inline-block h-[0.18em] w-[0.18em] rounded-full bg-signal align-baseline" aria-hidden />
        </h2>
        <a
          href={`mailto:${profile.email}`}
          data-cursor="Write"
          className="mt-10 inline-block border-b border-white/30 pb-1 font-mono text-lg tracking-wide hover:border-signal md:text-2xl"
        >
          <Scramble text={profile.email} trigger="hover" duration={0.8} />
        </a>
      </div>
      <div className="relative grid gap-6 border-t border-white/10 pt-6 md:grid-cols-4">
        <div>
          <p className="label">Phone</p>
          <a href={profile.phoneHref} className="mt-1 block font-mono text-sm">{profile.phone}</a>
        </div>
        <div>
          <p className="label">Based in</p>
          <p className="mt-1 font-mono text-sm">{profile.location}</p>
        </div>
        <ul className="flex gap-5 md:col-span-2 md:justify-end">
          {profile.socials.map((s) => (
            <li key={s.label}>
              <a href={s.href} target="_blank" rel="noreferrer" className="font-mono text-sm uppercase tracking-[0.15em] hover:text-signal">
                <Scramble text={s.label} trigger="hover" duration={0.6} /> ↗
              </a>
            </li>
          ))}
        </ul>
      </div>
      <p className="label relative mt-8 flex justify-between">
        <span>© 2026 {profile.name} {profile.surname}</span>
        <span>Portfolio v2.0 — GSAP · Three.js</span>
      </p>
    </footer>
  );
}
