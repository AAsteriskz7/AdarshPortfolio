'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useExperience } from './ExperienceProvider';
import s from './RoomDock.module.css';

/* The shared shell: one dock in every room for moving between them,
   switching Simple/Advanced, and muting the music. */

const ROOMS = [
  { href: '/', label: 'Home', match: (p: string) => p === '/' },
  { href: '/work/autotrade-v4', label: 'Case study', match: (p: string) => p.startsWith('/work') },
  { href: '/writing', label: 'Writing', match: (p: string) => p.startsWith('/writing') },
  { href: '/photography', label: 'Photography', match: (p: string) => p.startsWith('/photography') },
];

export function RoomDock() {
  const path = usePathname() ?? '/';
  const { config, setMode, setSound } = useExperience();
  const advanced = config.mode === 'advanced';

  return (
    <nav className={s.dock} aria-label="Site">
      {ROOMS.map((r) => (
        <Link key={r.href} href={r.href} className={s.room} aria-current={r.match(path) ? 'page' : undefined}>
          {r.label}
        </Link>
      ))}
      <span className={s.divider} aria-hidden />
      <div className={s.modes} role="radiogroup" aria-label="Experience">
        {(['simple', 'advanced'] as const).map((m) => (
          <button key={m} type="button" role="radio" aria-checked={config.mode === m} className={s.mode} onClick={() => setMode(m)}>
            {m}
          </button>
        ))}
      </div>
      {advanced && (
        <button type="button" className={s.sound} aria-pressed={config.sound} onClick={() => setSound(!config.sound)} title={config.sound ? 'Mute music' : 'Play music'}>
          <span className={s.bars} data-on={config.sound ? '' : undefined} aria-hidden>
            <i />
            <i />
            <i />
          </span>
          <span className={s.srOnly}>{config.sound ? 'Mute music' : 'Play music'}</span>
        </button>
      )}
    </nav>
  );
}
