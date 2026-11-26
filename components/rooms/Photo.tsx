/**
 * Deterministic "photograph" placeholders (seeded SVG scenes + film grain)
 * for the Darkroom preview, until real photos go in public/photos/.
 */
export type Scene = 'dusk' | 'city' | 'sea' | 'ridge' | 'bokeh' | 'desert';

const f = (n: number) => n.toFixed(1);

function rng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

const SKIES: Record<Scene, [string, string, string]> = {
  dusk: ['#2b1d4a', '#c75b6a', '#f2b07a'],
  city: ['#0d1326', '#2b3a6e', '#6b5fa8'],
  sea: ['#6f8fb3', '#c9d6e0', '#f1e3c8'],
  ridge: ['#1f2f3a', '#5a7a7c', '#c8c2a6'],
  bokeh: ['#07070a', '#141018', '#201826'],
  desert: ['#e9a36b', '#f3c98d', '#f8e6c4'],
};

function ridge(r: () => number, base: number, amp: number, w: number, h: number) {
  let y = base;
  let d = `M0,${h} L0,${f(y)}`;
  for (let x = 0; x <= w; x += 20) {
    y += (r() - 0.5) * amp;
    y = Math.min(Math.max(y, base - amp * 2), base + amp * 2);
    d += ` L${x},${f(y)}`;
  }
  return `${d} L${w},${h} Z`;
}

export function Photo({ seed, scene, mono = false }: { seed: string; scene: Scene; mono?: boolean }) {
  const r = rng(seed + scene);
  const W = 600;
  const H = 400;
  const id = `ph-${seed}-${scene}`.replace(/[^a-z0-9-]/gi, '');
  const [a, b, c] = SKIES[scene];
  let body: React.ReactNode = null;

  if (scene === 'dusk' || scene === 'ridge' || scene === 'desert') {
    const sunX = W * (0.25 + r() * 0.5);
    const sunY = H * (scene === 'desert' ? 0.3 : 0.48);
    const layers = scene === 'desert' ? ['#d0864f', '#b86b3b', '#8c4f2a'] : scene === 'ridge' ? ['#4b6468', '#2e4448', '#16252a'] : ['#7a3f5e', '#4a2848', '#21142e'];
    body = (
      <>
        <circle cx={f(sunX)} cy={f(sunY)} r={scene === 'desert' ? 34 : 46} fill="#fff4dc" opacity={0.92} />
        <circle cx={f(sunX)} cy={f(sunY)} r={120} fill={`url(#${id}-glow)`} />
        {layers.map((col, i) => (
          <path key={i} d={ridge(r, H * (0.55 + i * 0.12), 26 - i * 4, W, H)} fill={col} />
        ))}
      </>
    );
  }

  if (scene === 'city') {
    const n = 22;
    body = (
      <>
        <circle cx={f(W * 0.78)} cy={f(H * 0.22)} r={16} fill="#f1ead2" opacity={0.85} />
        {Array.from({ length: n }, (_, i) => {
          const w = W / n + r() * 14;
          const x = i * (W / n) - 6;
          const h = H * (0.25 + r() * 0.5);
          const y = H - h;
          return (
            <g key={i}>
              <rect x={f(x)} y={f(y)} width={f(w)} height={f(h)} fill={i % 3 ? '#0a0e1c' : '#121831'} />
              {Array.from({ length: 14 }, (_, k) =>
                r() > 0.72 ? <rect key={k} x={f(x + 4 + (k % 3) * (w / 3.4))} y={f(y + 8 + Math.floor(k / 3) * 14)} width={3} height={5} fill="#ffd98a" opacity={0.85} /> : null,
              )}
            </g>
          );
        })}
      </>
    );
  }

  if (scene === 'sea') {
    const sunX = W * (0.3 + r() * 0.4);
    body = (
      <>
        <circle cx={f(sunX)} cy={f(H * 0.4)} r={30} fill="#fffaf0" />
        <rect x={0} y={H * 0.52} width={W} height={H * 0.48} fill="#3f5f80" />
        {Array.from({ length: 26 }, (_, i) => (
          <rect key={i} x={f(sunX - 40 + r() * 80)} y={f(H * 0.53 + i * 7)} width={f(20 + r() * 60)} height={1.5} fill="#fff6e0" opacity={0.65 - i * 0.02} />
        ))}
        {Array.from({ length: 18 }, (_, i) => (
          <path key={`w${i}`} d={`M0,${f(H * 0.56 + i * 10)} Q${W / 4},${f(H * 0.555 + i * 10 - 3)} ${W / 2},${f(H * 0.56 + i * 10)} T${W},${f(H * 0.56 + i * 10)}`} stroke="#2a4663" strokeWidth={1} fill="none" opacity={0.6} />
        ))}
      </>
    );
  }

  if (scene === 'bokeh') {
    const cols = ['#f2b07a', '#9b7cf0', '#6ee3a8', '#f06a8a', '#f1e3c8'];
    body = (
      <>
        <filter id={`${id}-blur`}>
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <g filter={`url(#${id}-blur)`}>
          {Array.from({ length: 26 }, (_, i) => (
            <circle key={i} cx={f(r() * W)} cy={f(r() * H)} r={f(14 + r() * 40)} fill={cols[i % cols.length]} opacity={f(0.25 + r() * 0.5)} />
          ))}
        </g>
      </>
    );
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" role="img" aria-label="Placeholder photograph" style={{ display: 'block', width: '100%', height: '100%', filter: mono ? 'grayscale(1) contrast(1.15)' : undefined }}>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset="0.6" stopColor={b} />
          <stop offset="1" stopColor={c} />
        </linearGradient>
        <radialGradient id={`${id}-glow`}>
          <stop offset="0" stopColor="#fff2d0" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff2d0" stopOpacity="0" />
        </radialGradient>
        <filter id={`${id}-grain`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncA type="table" tableValues="0 0.18" />
          </feComponentTransfer>
        </filter>
        <radialGradient id={`${id}-vig`} cx="0.5" cy="0.5" r="0.75">
          <stop offset="0.55" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.55" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-sky)`} />
      {body}
      <rect width={W} height={H} fill={`url(#${id}-vig)`} />
      <rect width={W} height={H} filter={`url(#${id}-grain)`} />
    </svg>
  );
}
