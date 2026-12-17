// A metal binder clip, drawn in SVG (jaws + folded wire handles).
export default function Clip({ className = '', style }) {
  return (
    <svg viewBox="0 0 92 64" className={className} style={style} aria-hidden="true">
      <defs>
        <linearGradient id="arc-steel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5b5d60" />
          <stop offset=".45" stopColor="#1e1f21" />
          <stop offset="1" stopColor="#0d0d0e" />
        </linearGradient>
        <linearGradient id="arc-wire" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#9a9ca0" />
          <stop offset=".5" stopColor="#e7e8ea" />
          <stop offset="1" stopColor="#8b8d91" />
        </linearGradient>
      </defs>
      {/* wire handles, folded down over the jaws */}
      <path d="M22 30 L16 4 L40 4 L36 30" fill="none" stroke="url(#arc-wire)" strokeWidth="3" strokeLinejoin="round" />
      <path d="M56 30 L52 4 L76 4 L70 30" fill="none" stroke="url(#arc-wire)" strokeWidth="3" strokeLinejoin="round" />
      {/* jaws */}
      <path d="M6 26 L86 26 L82 60 L10 60 Z" fill="url(#arc-steel)" />
      <path d="M8 27 L84 27" stroke="#8a8c90" strokeWidth="1.2" />
      <path d="M10 58 L82 58" stroke="#000" strokeOpacity=".5" strokeWidth="2" />
    </svg>
  );
}
