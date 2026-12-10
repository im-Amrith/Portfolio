import WarpedGrid from './WarpedGrid';
import Scramble from './Scramble';
import { profile } from '../content';
import Footer from './Footer';

export default function Contact() {
  return (
    <>
    <section id="contact" className="relative flex min-h-[90svh] flex-col overflow-hidden bg-ink px-5 pb-8 pt-24 md:px-10">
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
    </section>
    <Footer />
    </>
  );
}
