/**
 * Deterministic generative artwork used as image placeholders until real
 * screenshots/photos exist. Same seed → same picture on server and client.
 */
export type PlateVariant = 'candles' | 'rings' | 'contours' | 'bars' | 'blobs' | 'grid';

export interface PlateProps {
  seed: string;
  variant: PlateVariant;
  bg: string;
  fg: string;
  accent: string;
  accent2?: string;
  className?: string;
}

const W = 400;
const H = 500;
const f = (n: number) => n.toFixed(1);

function rng(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

export function Plate({ seed, variant, bg, fg, accent, accent2 = accent, className }: PlateProps) {
  const r = rng(seed + variant);
  const id = `p-${seed}-${variant}`.replace(/[^a-z0-9-]/gi, '');
  let body: React.ReactNode = null;

  if (variant === 'candles') {
    const n = 22;
    const step = (W - 60) / n;
    let price = 250;
    const avg: string[] = [];
    body = Array.from({ length: n }, (_, i) => {
      const open = price;
      price += (r() - 0.45) * 60;
      price = Math.min(Math.max(price, 90), 420);
      const close = price;
      const hi = Math.min(open, close) - r() * 30;
      const lo = Math.max(open, close) + r() * 30;
      const x = 30 + i * step + step / 2;
      const up = close < open;
      avg.push(`${i ? 'L' : 'M'}${f(x)},${f((open + close) / 2)}`);
      return (
        <g key={i}>
          <line x1={f(x)} x2={f(x)} y1={f(hi)} y2={f(lo)} stroke={fg} strokeOpacity={0.45} strokeWidth={1} />
          <rect
            x={f(x - step * 0.3)}
            y={f(Math.min(open, close))}
            width={f(step * 0.6)}
            height={f(Math.max(Math.abs(close - open), 2))}
            fill={up ? accent : fg}
            fillOpacity={up ? 0.95 : 0.35}
          />
        </g>
      );
    });
    body = (
      <>
        {Array.from({ length: 6 }, (_, i) => (
          <line key={i} x1={0} x2={W} y1={80 + i * 70} y2={80 + i * 70} stroke={fg} strokeOpacity={0.08} />
        ))}
        {body}
        <path d={avg.join(' ')} fill="none" stroke={accent2} strokeWidth={1.5} strokeOpacity={0.9} />
      </>
    );
  }

  if (variant === 'rings') {
    const c1 = { x: W * (0.35 + r() * 0.1), y: H * (0.4 + r() * 0.1) };
    const c2 = { x: W * (0.55 + r() * 0.1), y: H * (0.5 + r() * 0.1) };
    body = (
      <>
        {Array.from({ length: 34 }, (_, i) => (
          <circle key={`a${i}`} cx={f(c1.x)} cy={f(c1.y)} r={8 + i * 10} fill="none" stroke={fg} strokeOpacity={0.3} />
        ))}
        {Array.from({ length: 34 }, (_, i) => (
          <circle
            key={`b${i}`}
            cx={f(c2.x)}
            cy={f(c2.y)}
            r={8 + i * 10}
            fill="none"
            stroke={i % 4 === 0 ? accent : fg}
            strokeOpacity={i % 4 === 0 ? 0.8 : 0.18}
          />
        ))}
      </>
    );
  }

  if (variant === 'contours') {
    const a = r() * 6;
    body = Array.from({ length: 20 }, (_, i) => {
      const base = 40 + i * 22;
      let d = '';
      for (let x = 0; x <= W; x += 10) {
        const y = base + Math.sin(x * 0.018 + a + i * 0.35) * 18 + Math.cos(x * 0.031 - i * 0.5) * 10;
        d += `${x ? 'L' : 'M'}${x},${f(y)}`;
      }
      const hot = i === 9;
      return <path key={i} d={d} fill="none" stroke={hot ? accent : fg} strokeOpacity={hot ? 1 : 0.15 + (i / 20) * 0.4} strokeWidth={hot ? 2 : 1} />;
    });
  }

  if (variant === 'bars') {
    const n = 18;
    const bw = W / n;
    const hot = [Math.floor(r() * n), Math.floor(r() * n)];
    body = Array.from({ length: n }, (_, i) => {
      const h = H * (0.25 + r() * 0.6);
      return (
        <rect
          key={i}
          x={f(i * bw + 3)}
          y={f((H - h) / 2)}
          width={f(bw - 6)}
          height={f(h)}
          fill={hot.includes(i) ? accent : fg}
          fillOpacity={hot.includes(i) ? 0.95 : 0.22}
        />
      );
    });
  }

  if (variant === 'grid') {
    body = Array.from({ length: 13 * 16 }, (_, k) => {
      const i = k % 13;
      const j = Math.floor(k / 13);
      const v = r();
      const big = v > 0.92;
      return (
        <circle
          key={k}
          cx={20 + i * 30}
          cy={25 + j * 30}
          r={f(1.5 + v * (big ? 9 : 4))}
          fill={big ? accent : fg}
          fillOpacity={big ? 0.95 : 0.25 + v * 0.3}
        />
      );
    });
  }

  if (variant === 'blobs') {
    const colors = [accent, accent2, fg, accent];
    body = (
      <>
        <defs>
          <filter id={`${id}-blur`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="38" />
          </filter>
        </defs>
        <g filter={`url(#${id}-blur)`}>
          {colors.map((c, i) => (
            <circle key={i} cx={f(W * (0.15 + r() * 0.7))} cy={f(H * (0.15 + r() * 0.7))} r={f(90 + r() * 90)} fill={c} fillOpacity={i === 2 ? 0.35 : 0.85} />
          ))}
        </g>
      </>
    );
  }

  return (
    <svg
      className={className}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="Abstract placeholder artwork"
      style={{ background: bg, display: 'block', width: '100%', height: '100%' }}
    >
      {body}
    </svg>
  );
}
