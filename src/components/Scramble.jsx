import { useRef } from 'react';
import { gsap, useGSAP, prefersReducedMotion } from '../lib/gsap';

// "Floral scramble": text resolves out of a cloud of flower glyphs.
export const FLORAL = '✿❀✾❁✽✻❃❋✺❊✣✤';

export default function Scramble({
  text,
  as = 'span',
  className = '',
  trigger = 'view', // 'view' | 'load' | 'hover' | 'none'
  delay = 0,
  duration = 1.2,
  chars = FLORAL,
  ...rest
}) {
  const ref = useRef(null);
  const Tag = as;

  const play = (d = 0) => {
    if (!ref.current || prefersReducedMotion()) return;
    gsap.to(ref.current, {
      duration,
      delay: d,
      overwrite: true,
      scrambleText: { text, chars, revealDelay: 0.25, speed: 0.6, tweenLength: false },
    });
  };

  useGSAP(
    () => {
      if (trigger === 'none' || trigger === 'hover') return;
      if (trigger === 'load') return play(delay);
      gsap.set(ref.current, { textContent: text });
      const st = {
        trigger: ref.current,
        start: 'top 90%',
        once: true,
        onEnter: () => play(delay),
      };
      gsap.to({}, { scrollTrigger: st });
    },
    { dependencies: [text], scope: ref },
  );

  return (
    <Tag
      ref={ref}
      className={className}
      aria-label={text}
      onMouseEnter={trigger === 'hover' ? () => play(0) : undefined}
      {...rest}
    >
      {text}
    </Tag>
  );
}
