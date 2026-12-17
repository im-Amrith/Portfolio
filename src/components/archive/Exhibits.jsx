// Archive exhibits: one ink drawing per file, printed on the plate in the
// preview and the dossier. Plain SVG (viewBox 400x300), drawn in ink with a
// single accent so they read like scanned technical figures.
const INK = '#ecebe6';
const ACC = 'rgb(var(--signal-rgb))';
const BLUE = '#8a8a82';

const mono = { fontFamily: '"DM Mono", monospace', fill: INK };

function DocGen() {
  const pages = Array.from({ length: 7 }, (_, i) => i);
  return (
    <g>
      {/* source fragments flowing into the pipeline */}
      {['§ 2.1', '§ 4.3', 'SCH. B', 'ANNEX'].map((t, i) => (
        <g key={t} transform={`translate(${26 + (i % 2) * 18},${44 + i * 46})`}>
          <rect width="70" height="34" fill="#121211" stroke={INK} strokeWidth="1.2" />
          <line x1="8" y1="12" x2="56" y2="12" stroke={INK} strokeWidth="1" />
          <line x1="8" y1="20" x2="48" y2="20" stroke={INK} strokeWidth="1" opacity=".5" />
          <text x="8" y="30" fontSize="7" {...mono}>{t}</text>
        </g>
      ))}
      <path d="M118 150 C150 150 150 150 176 150" stroke={INK} strokeWidth="1.2" fill="none" strokeDasharray="4 3" />
      <rect x="146" y="122" width="56" height="56" rx="3" fill={INK} />
      <text x="174" y="147" fontSize="8" textAnchor="middle" fill="#121211" fontFamily='"DM Mono", monospace'>DOC</text>
      <text x="174" y="159" fontSize="8" textAnchor="middle" fill="#121211" fontFamily='"DM Mono", monospace'>GEN</text>
      <path d="M202 150 L236 150" stroke={INK} strokeWidth="1.2" markerEnd="url(#arrow)" />
      {/* the assembled tender, a fanned stack */}
      {pages.map((i) => (
        <g key={i} transform={`translate(${250 + i * 9},${58 + i * 7}) rotate(${-6 + i * 1.6})`}>
          <rect width="92" height="124" fill="#121211" stroke={INK} strokeWidth="1" />
          {i === pages.length - 1 &&
            Array.from({ length: 9 }, (_, l) => (
              <line key={l} x1="10" y1={22 + l * 10} x2={l % 3 === 2 ? 58 : 80} y2={22 + l * 10} stroke={INK} strokeWidth=".9" opacity=".7" />
            ))}
        </g>
      ))}
      <g transform="translate(282,248) rotate(-8)">
        <rect x="-4" y="-16" width="96" height="26" fill="none" stroke={ACC} strokeWidth="2" />
        <text x="44" y="2" fontSize="13" textAnchor="middle" fill={ACC} fontFamily='"DM Mono", monospace' fontWeight="500">80+ PP.</text>
      </g>
    </g>
  );
}

function Traffic() {
  const cars = (n, x, y, dx, dy, c = INK) =>
    Array.from({ length: n }, (_, i) => (
      <rect key={`${x}${y}${i}`} x={x + dx * i} y={y + dy * i} width={dx ? 14 : 8} height={dx ? 8 : 14} fill={c} />
    ));
  return (
    <g>
      {/* junction plan */}
      <rect x="20" y="112" width="250" height="76" fill="none" stroke={INK} strokeWidth="1.2" />
      <rect x="107" y="24" width="76" height="252" fill="none" stroke={INK} strokeWidth="1.2" />
      <rect x="108" y="113" width="74" height="74" fill="#0f0f0e" />
      <line x1="20" y1="150" x2="106" y2="150" stroke={INK} strokeDasharray="6 5" />
      <line x1="184" y1="150" x2="270" y2="150" stroke={INK} strokeDasharray="6 5" />
      <line x1="145" y1="24" x2="145" y2="111" stroke={INK} strokeDasharray="6 5" />
      <line x1="145" y1="189" x2="145" y2="276" stroke={INK} strokeDasharray="6 5" />
      {cars(4, 28, 166, 18, 0)}
      {cars(2, 152, 36, 0, 20)}
      {cars(1, 120, 248, 0, 0, BLUE)}
      {/* signal heads */}
      <circle cx="98" cy="196" r="6" fill={ACC} />
      <circle cx="192" cy="104" r="6" fill="none" stroke={INK} />
      {/* edge device */}
      <rect x="196" y="200" width="44" height="28" fill={INK} />
      <text x="218" y="218" fontSize="8" textAnchor="middle" fill="#121211" fontFamily='"DM Mono", monospace'>EDGE</text>
      <path d="M196 214 L104 196" stroke={INK} strokeDasharray="2 3" />
      {/* before / after */}
      <text x="292" y="58" fontSize="8" {...mono}>WAIT TIME (S)</text>
      <rect x="292" y="70" width="28" height="150" fill="none" stroke={INK} />
      <rect x="292" y="70" width="28" height="150" fill={INK} opacity=".85" />
      <rect x="338" y="148" width="28" height="72" fill={ACC} />
      <line x1="286" y1="220" x2="376" y2="220" stroke={INK} />
      <text x="306" y="234" fontSize="7" textAnchor="middle" {...mono}>FIXED</text>
      <text x="352" y="234" fontSize="7" textAnchor="middle" {...mono}>AI</text>
      <text x="352" y="140" fontSize="12" textAnchor="middle" fill={ACC} fontFamily='"DM Mono", monospace' fontWeight="500">−50%</text>
    </g>
  );
}

function Agri() {
  // needle at 90% of a half-circle gauge
  const a = Math.PI * (1 - 0.9);
  const nx = 290 + Math.cos(a) * 70;
  const ny = 200 - Math.sin(a) * 70;
  return (
    <g>
      {/* chat transcript */}
      <g fontFamily='"DM Mono", monospace' fontSize="8">
        <rect x="24" y="34" width="150" height="40" rx="10" fill="#121211" stroke={INK} />
        <text x="36" y="52" fill={INK}>my cow stopped eating,</text>
        <text x="36" y="64" fill={INK}>fever since monday</text>
        <rect x="58" y="86" width="150" height="54" rx="10" fill={INK} />
        <text x="70" y="104" fill="#121211">INTENT · livestock_symptom</text>
        <text x="70" y="116" fill="#121211">likely: foot-and-mouth</text>
        <text x="70" y="128" fill={ACC}>confidence 0.91</text>
        <rect x="24" y="152" width="120" height="28" rx="10" fill="#121211" stroke={INK} />
        <text x="36" y="170" fill={INK}>what should i do?</text>
      </g>
      {/* leaf with spots */}
      <path d="M48 270 C40 220 90 196 132 200 C128 244 96 274 48 270 Z" fill="#121211" stroke={INK} strokeWidth="1.2" />
      <path d="M50 268 C80 240 104 220 130 202" stroke={INK} strokeWidth="1" fill="none" />
      <circle cx="86" cy="236" r="4" fill={ACC} />
      <circle cx="100" cy="222" r="3" fill={ACC} />
      <circle cx="72" cy="252" r="2.5" fill={ACC} />
      {/* accuracy gauge */}
      <path d="M220 200 A70 70 0 0 1 360 200" fill="none" stroke={INK} strokeWidth="1.2" />
      {Array.from({ length: 11 }, (_, i) => {
        const t = Math.PI * (1 - i / 10);
        return (
          <line key={i} x1={290 + Math.cos(t) * 62} y1={200 - Math.sin(t) * 62} x2={290 + Math.cos(t) * 70} y2={200 - Math.sin(t) * 70} stroke={INK} strokeWidth={i % 5 ? 0.8 : 1.6} />
        );
      })}
      <line x1="290" y1="200" x2={nx} y2={ny} stroke={ACC} strokeWidth="2.2" />
      <circle cx="290" cy="200" r="5" fill={INK} />
      <text x="290" y="228" fontSize="9" textAnchor="middle" {...mono}>MODEL ACCURACY</text>
      <text x="290" y="252" fontSize="18" textAnchor="middle" fill={INK} fontFamily='"DM Mono", monospace' fontWeight="500">90%</text>
    </g>
  );
}

function Extract() {
  // 2,300 files as a 50 x 46 grid of ticks, a few pulled out for extraction
  const picked = new Set([57, 311, 902, 1240, 1777, 2105]);
  const cells = [];
  for (let i = 0; i < 2300; i++) {
    const x = 22 + (i % 50) * 3.6;
    const y = 30 + Math.floor(i / 50) * 5.4;
    cells.push(<rect key={i} x={x} y={y} width="2.4" height="3.8" fill={picked.has(i) ? ACC : INK} opacity={picked.has(i) ? 1 : 0.55} />);
  }
  const fields = ['DOC_ID', 'DATE', 'PARTY', 'REF_NO', 'AMOUNT', 'LOCATION', 'STATUS', '+ 73 MORE'];
  return (
    <g>
      {cells}
      <text x="22" y="290" fontSize="8" {...mono}>2,300 FILES · ENCON ARCHIVE</text>
      <path d="M206 150 L236 150" stroke={INK} strokeWidth="1.2" markerEnd="url(#arrow)" />
      <g transform="translate(244,34)">
        <rect width="136" height="232" fill="#121211" stroke={INK} />
        <rect width="136" height="20" fill={INK} />
        <text x="8" y="13" fontSize="7.5" fill="#121211" fontFamily='"DM Mono", monospace'>FIELD · EXTRACTED</text>
        {fields.map((f, i) => (
          <g key={f} transform={`translate(0,${34 + i * 25})`}>
            <text x="8" y="0" fontSize="7.5" {...mono}>{f}</text>
            {i < fields.length - 1 && <rect x="104" y="-7" width="22" height="8" fill={i % 3 === 1 ? ACC : INK} opacity=".85" />}
            <line x1="8" y1="8" x2="128" y2="8" stroke={INK} strokeWidth=".5" opacity=".4" />
          </g>
        ))}
      </g>
    </g>
  );
}

const MAP = { docgen: DocGen, traffic: Traffic, agri: Agri, extract: Extract };

export default function Exhibit({ kind, className = '' }) {
  const Draw = MAP[kind];
  return (
    <svg viewBox="0 0 400 300" className={className} role="img" aria-hidden="true">
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0 0 L10 5 L0 10 Z" fill={INK} />
        </marker>
      </defs>
      {Draw && <Draw />}
    </svg>
  );
}
