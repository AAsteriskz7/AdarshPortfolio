/* A small cover picture for each game, drawn in code. It takes its colours from the theme it sits in:
   currentColor for lines, --art-a and --art-b for the two accents, --art-bg for the screen. */

const A = 'var(--art-a, #ff4fd8)';
const B = 'var(--art-b, #3ce0ff)';

export function GameArt({ id, className }: { id: string; className?: string }) {
  return (
    <svg viewBox="0 0 160 100" className={className} role="img" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="0" y="0" width="160" height="100" fill="var(--art-bg, transparent)" stroke="none" />
      {ART[id] ?? null}
    </svg>
  );
}

const ART: Record<string, React.ReactNode> = {
  'lost-packet': (
    <>
      <path d="M8 78 H152" />
      {[34, 82, 120].map((x, i) => (
        <rect key={x} x={x} y={78 - [18, 28, 14][i]} width="10" height={[18, 28, 14][i]} fill={B} stroke="none" />
      ))}
      <path d="M20 70 Q48 22 76 46" stroke={A} strokeWidth="2" strokeDasharray="3 4" />
      <rect x="70" y="38" width="16" height="11" rx="2" fill={A} stroke="none" />
      <text x="140" y="24" fill="currentColor" stroke="none" fontSize="10" fontWeight="700" textAnchor="end" fontFamily="monospace">★ 200</text>
    </>
  ),
  pathfinder: (
    <>
      {[30, 62, 94, 126].map((x, i) => (
        <rect key={x} x={x} y={i % 2 ? 12 : 30} width="8" height="58" rx="2" fill="currentColor" stroke="none" opacity="0.85" />
      ))}
      <path d="M16 50 H24 V20 H50 V80 H82 V20 H114 V80 H146" stroke={A} strokeWidth="2.5" strokeDasharray="4 4" />
      <circle cx="16" cy="50" r="5" fill={B} stroke="none" />
      <circle cx="146" cy="80" r="5" fill={A} stroke="none" />
    </>
  ),
  'context-window': (
    <>
      <rect x="20" y="10" width="120" height="80" rx="6" />
      <path d="M20 22h120" stroke={A} strokeWidth="2.5" />
      {[34, 48, 62, 76].map((y, i) => (
        <path key={y} d={`M30 ${y}h${[78, 96, 60, 88][i]}`} stroke={i === 2 ? B : 'currentColor'} strokeWidth="5" opacity={i === 0 ? 0.3 : 0.8} />
      ))}
      <text x="136" y="19" fill={A} stroke="none" fontSize="8" textAnchor="end" fontFamily="monospace">evicted ↑</text>
    </>
  ),
  outsort: (
    <>
      {[3, 7, 2, 8, 5].map((h, i) => (
        <rect key={i} x={14 + i * 12} y={86 - h * 9} width="9" height={h * 9} rx="2" fill={i === 1 || i === 2 ? A : 'currentColor'} stroke="none" opacity={i === 1 || i === 2 ? 1 : 0.7} />
      ))}
      {[2, 3, 5, 7, 8].map((h, i) => (
        <rect key={i} x={90 + i * 12} y={86 - h * 9} width="9" height={h * 9} rx="2" fill={B} stroke="none" />
      ))}
      <text x="80" y="22" fill="currentColor" stroke="none" fontSize="10" fontWeight="700" textAnchor="middle" fontFamily="monospace">vs</text>
    </>
  ),
  ping: (
    <>
      <path d="M80 14v72" strokeDasharray="5 6" opacity="0.4" />
      <rect x="18" y="30" width="6" height="26" rx="2" stroke={B} strokeDasharray="3 3" />
      <rect x="18" y="44" width="6" height="26" rx="2" fill={B} stroke="none" />
      <rect x="136" y="36" width="6" height="26" rx="2" fill="currentColor" stroke="none" />
      <circle cx="96" cy="40" r="4" fill="currentColor" stroke="none" />
      <text x="80" y="94" fill={A} stroke="none" fontSize="10" fontWeight="700" textAnchor="middle" fontFamily="monospace">ping 214ms</text>
    </>
  ),
  'gradient-descent': (
    <>
      <path d="M10 30 C30 30 34 70 52 66 C66 62 70 44 84 46 C100 48 104 86 120 84 C134 82 140 40 150 34" stroke={A} strokeWidth="2.5" />
      <path d="M10 76h140" strokeDasharray="4 5" stroke={B} opacity="0.8" />
      <circle cx="84" cy="40" r="5" fill="currentColor" stroke="none" />
      <path d="M86 34 Q102 10 118 76" strokeDasharray="3 4" opacity="0.7" />
    </>
  ),
  'job-packer': (
    <>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <rect key={i} x={44 + (i % 4) * 18} y={60 + Math.floor(i / 4) * 18} width="16" height="16" rx="3" fill={i === 5 ? A : B} stroke="none" opacity={i === 5 ? 1 : 0.7} />
      ))}
      <rect x="62" y="20" width="16" height="16" rx="3" fill="currentColor" stroke="none" />
      <rect x="80" y="20" width="16" height="16" rx="3" fill="currentColor" stroke="none" />
      <rect x="80" y="2" width="16" height="16" rx="3" fill="currentColor" stroke="none" />
      <rect x="40" y="0" width="80" height="98" rx="4" opacity="0.3" />
    </>
  ),
  'tech-debt-tower': (
    <>
      <rect x="40" y="76" width="80" height="14" rx="3" fill={B} stroke="none" opacity="0.8" />
      <rect x="46" y="60" width="70" height="14" rx="3" fill={A} stroke="none" opacity="0.8" />
      <rect x="54" y="44" width="58" height="14" rx="3" fill={B} stroke="none" opacity="0.8" />
      <rect x="60" y="28" width="46" height="14" rx="3" fill={A} stroke="none" opacity="0.8" />
      <rect x="84" y="10" width="46" height="14" rx="3" fill="currentColor" stroke="none" />
      <path d="M112 44l10 18" opacity="0.5" strokeDasharray="3 3" />
    </>
  ),
  'sandbox-breakout': (
    <>
      <rect x="40" y="22" width="80" height="56" rx="3" strokeDasharray="6 4" />
      <circle cx="80" cy="50" r="7" fill={B} stroke="none" />
      <path d="M87 50h28l10-12h22" stroke={B} strokeDasharray="3 4" />
      <rect x="112" y="30" width="10" height="10" rx="2" fill={A} stroke="none" />
      <rect x="38" y="58" width="10" height="10" rx="2" fill={A} stroke="none" />
      <path d="M14 86h132" opacity="0.35" />
    </>
  ),
  'jailbreak-invaders': (
    <>
      {[30, 62, 94, 126].map((x, i) => (
        <path key={x} d={`M${x - 9} ${26 + (i % 2) * 8}h18v8h-4v4h-10v-4h-4z`} fill={i === 2 ? A : 'currentColor'} fillOpacity={i === 2 ? 1 : 0.5} stroke="none" />
      ))}
      <path d="M94 46v24" stroke={B} strokeWidth="3" />
      <path d="M84 88l10-14 10 14z" fill={B} stroke="none" />
      <path d="M14 92h132" opacity="0.35" />
    </>
  ),
  'hallucination-hunt': (
    <>
      <path d="M20 20h120a6 6 0 0 1 6 6v38a6 6 0 0 1-6 6H62l-16 14v-14H20a6 6 0 0 1-6-6V26a6 6 0 0 1 6-6z" />
      <path d="M28 34h70M28 44h52" opacity="0.6" />
      <rect x="84" y="38" width="44" height="12" rx="3" fill={A} stroke="none" opacity="0.35" />
      <path d="M86 44h40" stroke={A} />
      <text x="132" y="60" fill={B} stroke="none" fontSize="18" fontWeight="700" fontFamily="monospace">?</text>
    </>
  ),
  'market-minute': (
    <>
      <path d="M14 82h132M14 18v64" opacity="0.4" />
      <polyline points="16,70 30,62 42,66 54,48 66,54 80,36 92,44 104,30 118,38 132,22 144,26" stroke={B} strokeWidth="2.5" />
      <circle cx="144" cy="26" r="4" fill={B} stroke="none" />
      <text x="20" y="32" fill={A} stroke="none" fontSize="13" fontWeight="700" fontFamily="monospace">+$412</text>
    </>
  ),
  'latency-budget': (
    <>
      {[14, 50, 86, 122].map((x, i) => (
        <rect key={x} x={x} y="36" width="26" height="22" rx="4" stroke={i === 2 ? A : 'currentColor'} />
      ))}
      <path d="M40 47h10M76 47h10M112 47h10" stroke={B} />
      <text x="80" y="84" fill={B} stroke="none" fontSize="14" fontWeight="700" textAnchor="middle" fontFamily="monospace">✓ 42ms</text>
      <text x="80" y="24" fill="currentColor" stroke="none" fontSize="9" textAnchor="middle" fontFamily="monospace" opacity="0.7">budget 50ms</text>
    </>
  ),
  'founder-mode': (
    <>
      <text x="16" y="30" fill="currentColor" stroke="none" fontSize="11" fontFamily="monospace" opacity="0.7">runway</text>
      <rect x="16" y="38" width="128" height="14" rx="3" />
      <rect x="18" y="40" width="54" height="10" rx="2" fill={A} stroke="none" />
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d={`M${18 + i * 11} 64v6`} opacity={i < 5 ? 1 : 0.35} />
      ))}
      <text x="144" y="88" fill={B} stroke="none" fontSize="13" fontWeight="700" textAnchor="end" fontFamily="monospace">$50k</text>
    </>
  ),
  'sprint-planner': (
    <>
      {[14, 62, 110].map((x) => (
        <rect key={x} x={x} y="16" width="38" height="70" rx="4" opacity="0.5" />
      ))}
      <rect x="18" y="24" width="30" height="12" rx="2" fill={A} stroke="none" />
      <rect x="18" y="40" width="30" height="12" rx="2" fill="currentColor" stroke="none" opacity="0.5" />
      <rect x="66" y="24" width="30" height="12" rx="2" fill={B} stroke="none" />
      <rect x="114" y="24" width="30" height="12" rx="2" fill="currentColor" stroke="none" opacity="0.5" />
      <rect x="114" y="40" width="30" height="12" rx="2" fill={A} stroke="none" opacity="0.7" />
    </>
  ),
  'darkroom-develop': (
    <>
      <rect x="14" y="58" width="132" height="30" rx="4" fill="#d2321f" stroke="none" opacity="0.35" />
      <image href="/photos/thumb/smokies-last-light.jpg" x="40" y="14" width="80" height="60" preserveAspectRatio="xMidYMid slice" style={{ filter: 'sepia(0.6) brightness(1.1) contrast(0.8)' }} opacity="0.75" />
      <rect x="40" y="14" width="80" height="60" />
      <path d="M14 70h132" stroke={A} opacity="0.7" />
    </>
  ),
  'focus-pull': (
    <>
      <image href="/photos/thumb/pacific-after-sunset.jpg" x="14" y="12" width="132" height="76" preserveAspectRatio="xMidYMid slice" style={{ filter: 'blur(2.5px)' }} />
      <circle cx="80" cy="50" r="24" stroke={B} strokeWidth="2.5" />
      <path d="M80 22v8M80 70v8M52 50h8M100 50h8" stroke={B} />
    </>
  ),
  'type-test': (
    <>
      <text x="16" y="44" fill={B} stroke="none" fontSize="13" fontFamily="monospace">paper → live</text>
      <text x="16" y="64" fill="currentColor" stroke="none" fontSize="13" fontFamily="monospace" opacity="0.45">capital in 5 weeks</text>
      <rect x="118" y="32" width="2.5" height="16" fill={A} stroke="none" />
      <text x="144" y="88" fill={A} stroke="none" fontSize="12" fontWeight="700" textAnchor="end" fontFamily="monospace">92 wpm</text>
    </>
  ),
  'bug-sweep': (
    <>
      {Array.from({ length: 15 }, (_, i) => {
        const x = 28 + (i % 5) * 22;
        const y = 16 + Math.floor(i / 5) * 24;
        const n = ['1', '', '2', '1', '', '', '1', '', '', '3', '1', '', '1', '', ''][i];
        const bug = i === 8;
        return (
          <g key={i}>
            <rect x={x} y={y} width="20" height="20" rx="3" opacity={n || bug ? 1 : 0.35} fill={n ? 'none' : 'currentColor'} fillOpacity={n || bug ? 0 : 0.12} />
            {n && (
              <text x={x + 10} y={y + 15} fill={n === '3' ? A : B} stroke="none" fontSize="12" fontWeight="700" textAnchor="middle" fontFamily="monospace">
                {n}
              </text>
            )}
            {bug && <text x={x + 10} y={y + 15} stroke="none" fontSize="12" textAnchor="middle">🐞</text>}
          </g>
        );
      })}
    </>
  ),
};
