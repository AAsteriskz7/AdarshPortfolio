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
  'reward-model': (
    <>
      <rect x="18" y="22" width="54" height="56" rx="6" />
      <rect x="88" y="22" width="54" height="56" rx="6" stroke={A} />
      <text x="45" y="44" fill="currentColor" stroke="none" fontSize="16" fontWeight="700" textAnchor="middle" fontFamily="monospace">A</text>
      <text x="115" y="44" fill={A} stroke="none" fontSize="16" fontWeight="700" textAnchor="middle" fontFamily="monospace">B</text>
      <path d="M28 56h34M28 64h24" opacity="0.6" />
      <path d="M100 58l9 8 18-18" stroke={A} strokeWidth="4" />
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
