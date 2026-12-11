'use client';

/* The levels screen, shared by every game that has levels: what you've unlocked, your best on
   each, and the ones still locked. It takes the colours of whatever game it sits in. */

import s from './LevelSelect.module.css';

export type LevelInfo = { name: string; sub?: string };

export function LevelSelect({
  levels,
  reached,
  marks,
  onPick,
  title = 'Levels',
}: {
  levels: LevelInfo[];
  /** the furthest level you can play, counted from 0 */
  reached: number;
  /** what to show for your best on each level, if you've played it */
  marks?: (string | null | undefined)[];
  onPick: (k: number) => void;
  title?: string;
}) {
  return (
    <div className={s.wrap}>
      <small className={s.title}>{title}</small>
      <div className={s.grid}>
        {levels.map((L, k) => {
          const open = k <= reached;
          const mark = marks?.[k];
          return (
            <button
              key={k}
              type="button"
              className={s.level}
              disabled={!open}
              data-done={mark ? '' : undefined}
              onClick={() => onPick(k)}
              aria-label={open ? `Play ${L.name}${L.sub ? `, ${L.sub}` : ''}` : `${L.name} is locked`}
            >
              <b>{k + 1}</b>
              <span>{L.name}</span>
              <i>{open ? (mark ?? L.sub ?? 'Not played') : 'Locked'}</i>
            </button>
          );
        })}
      </div>
    </div>
  );
}
