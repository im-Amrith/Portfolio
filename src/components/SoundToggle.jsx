import { useEffect, useState } from 'react';
import { sound, initSound } from '../lib/sound';

// "Sound on / off" with four bars that dance while the score plays.
export default function SoundToggle({ className = '' }) {
  const [on, setOn] = useState(sound.on);
  useEffect(() => {
    initSound();
    return sound.subscribe(setOn);
  }, []);

  return (
    <button
      type="button"
      onClick={() => sound.toggle()}
      aria-pressed={on}
      aria-label={on ? 'Turn sound off' : 'Turn sound on'}
      className={`group flex items-center gap-2.5 font-mono text-xs uppercase tracking-[0.2em] text-white ${className}`}
    >
      <span className="flex h-3 items-end gap-[2px]" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={`sound-bar w-[2px] bg-white ${on ? 'is-on' : ''}`}
            style={{ animationDelay: `${i * -0.23}s` }}
          />
        ))}
      </span>
      {/* on phones the bars alone say it */}
      <span className="hidden whitespace-nowrap sm:inline">
        Sound <span className="text-white/50">{on ? 'on' : 'off'}</span>
      </span>
    </button>
  );
}
