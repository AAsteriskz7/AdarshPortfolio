/* Architecture diagrams for drawing sets. A set with a hand-drawn diagram registers it here by slug;
   any other set gets AutoDiagram, drawn from its stages. Both follow the same contract the
   case-study page animates: an <svg data-diagram>, a <g data-frame> of `.draw` strokes, then one
   <g data-stage="n"> per stage holding `.draw` strokes and `.lbl` labels. */

import type { ComponentType } from 'react';
import { AutoTradeDiagram } from './AutoTradeDiagram';

export const DIAGRAMS: Record<string, ComponentType<{ className?: string }>> = {
  'autotrade-v4': AutoTradeDiagram,
};

/** split a stage title into up to two short lines for a box */
const lines = (title: string) => {
  const words = title.toUpperCase().split(' ');
  if (title.length <= 14 || words.length === 1) return [words.join(' ')];
  const half = Math.ceil(words.length / 2);
  return [words.slice(0, half).join(' '), words.slice(half).join(' ')];
};

/** stages as numbered boxes in a row, joined by arrows, inside a drawing frame */
export function AutoDiagram({ className, title, stages, note }: { className?: string; title: string; stages: string[]; note?: string }) {
  const n = stages.length;
  const gap = 46;
  const w = (1100 - (n - 1) * gap) / n;
  return (
    <svg data-diagram className={className} viewBox="0 0 1200 640" role="img" aria-label={`${title} diagram`}>
      <defs>
        <marker id="bp-arrow-auto" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="#d6e6ff" />
        </marker>
      </defs>
      <g data-frame>
        <rect className="draw" x="20" y="40" width="1160" height="560" rx="6" style={{ strokeOpacity: 0.45 }} />
      </g>
      {note && (
        <text x="44" y="72" fill="rgba(214,230,255,0.62)" fontSize="12" letterSpacing="2" style={{ fontFamily: 'var(--font-geist-mono)' }}>
          {note.toUpperCase()}
        </text>
      )}
      {stages.map((st, i) => {
        const x = 50 + i * (w + gap);
        return (
          <g key={st} data-stage={i + 1}>
            <rect className="draw" x={x} y="262" width={w} height="112" rx="4" />
            <text className="lbl sub" x={x + 16} y="290">
              {String(i + 1).padStart(2, '0')}
            </text>
            {lines(st).map((l, k) => (
              <text key={l} className="lbl" x={x + 16} y={322 + k * 24}>
                {l}
              </text>
            ))}
            {i < n - 1 && <path className="draw" d={`M${x + w},318 L${x + w + gap - 2},318`} markerEnd="url(#bp-arrow-auto)" />}
          </g>
        );
      })}
    </svg>
  );
}
