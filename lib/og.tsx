/* Link-preview cards (the image LinkedIn, iMessage, Discord and others show when the site is shared).
   One look per room, all 1200×630, drawn with Next's ImageResponse. */

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';

export const ogSize = { width: 1200, height: 630 };
export const ogType = 'image/png';

type Tone = 'home' | 'work' | 'writing' | 'photography';
const TONES: Record<Tone, { bg: string; ink: string; soft: string; accent: string; grid?: string }> = {
  home: { bg: '#08090d', ink: '#f1f0ea', soft: 'rgba(241,240,234,0.6)', accent: '#7dffb3' },
  work: { bg: '#0f3260', ink: '#d6e6ff', soft: 'rgba(214,230,255,0.65)', accent: '#ffe08a', grid: 'rgba(214,230,255,0.09)' },
  writing: { bg: '#e9eee4', ink: '#1d3328', soft: 'rgba(29,51,40,0.65)', accent: '#6a4dd6' },
  photography: { bg: '#0c0a08', ink: '#ebe0cb', soft: 'rgba(235,224,203,0.65)', accent: '#f0b45a' },
};

/** a photo from public/, as a data URL the card can draw */
export async function photo(file: string) {
  const buf = await readFile(path.join(process.cwd(), 'public', file));
  return `data:image/jpeg;base64,${buf.toString('base64')}`;
}

export function ogCard({ tone, kicker, title, line, image }: { tone: Tone; kicker: string; title: string; line: string; image?: string }) {
  const t = TONES[tone];
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 72px',
          background: t.bg,
          color: t.ink,
          // (the image renderer can't take empty style values, so the grid is only added when there is one)
          ...(t.grid ? { backgroundImage: `linear-gradient(${t.grid} 1px, transparent 1px), linear-gradient(90deg, ${t.grid} 1px, transparent 1px)`, backgroundSize: '40px 40px' } : {}),
          position: 'relative',
        }}
      >
        {image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" width={1200} height={230} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, width: 1200, height: 230, objectFit: 'cover', opacity: 0.6 }} />
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 26, letterSpacing: 4, textTransform: 'uppercase', color: t.soft }}>
          <div style={{ width: 14, height: 14, borderRadius: 7, background: t.accent }} />
          {kicker}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22, marginBottom: image ? 170 : 0 /* clear the photo band */ }}>
          <div style={{ fontSize: title.length > 22 ? 92 : 124, fontWeight: 700, lineHeight: 1, letterSpacing: -3 }}>{title}</div>
          <div style={{ fontSize: 36, lineHeight: 1.3, color: t.soft, maxWidth: 940 }}>{line}</div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 24, color: t.soft }}>
          <span>Adarsh Setty</span>
          <span>Georgia Tech · Atlanta</span>
        </div>
      </div>
    ),
    ogSize,
  );
}
