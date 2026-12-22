'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useExperience } from './ExperienceProvider';
import { CommandTerminal } from './CommandTerminal';
import s from './TopBar.module.css';

/* The shared shell: one top bar in every room. Same layout and links everywhere;
   colours follow the room (data-tone). Transparent at the top, solid once you scroll.
   Home is always in the links; the Simple/Advanced switch (and sound) only shows on the home
   page, the one place it changes anything. */

const ROOMS = [
  { href: '/', label: 'Home', match: (p: string) => p === '/' },
  { href: '/work', label: 'Work', match: (p: string) => p.startsWith('/work') },
  { href: '/writing', label: 'Writing', match: (p: string) => p.startsWith('/writing') },
  { href: '/photography', label: 'Photography', match: (p: string) => p.startsWith('/photography') },
  { href: '/resume', label: 'Resume', match: (p: string) => p.startsWith('/resume') },
];

function toneFor(path: string, mode: string) {
  if (path === '/') return mode === 'advanced' ? 'overdrive' : 'monograph';
  if (path.startsWith('/writing')) return 'press';
  if (path.startsWith('/photography')) return 'darkroom';
  if (path.startsWith('/archive')) return 'lost'; // the record crate is dark: the bar's dark defaults
  if (path.startsWith('/work')) return 'blueprint';
  if (path.startsWith('/resume')) return 'sheet';
  if (path.startsWith('/arcade/')) return 'game'; // each game sets its own colours
  if (path.startsWith('/arcade')) return 'arcade';
  return 'lost'; // any other address is the 404 page, which is dark: the bar's own dark defaults
}

export function TopBar() {
  const path = usePathname() ?? '/';
  const { config, setMode, setSound } = useExperience();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState(false);
  const [mac, setMac] = useState(false); // the shortcut hint says ⌘K on a Mac, Ctrl K elsewhere
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMac(/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent));
  }, []);
  const advanced = config.mode === 'advanced';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close the phone menu on navigation and on Escape; lock scroll while open
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    document.documentElement.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.documentElement.style.overflow = '';
    };
  }, [open]);

  const contactHref = path === '/' ? '#contact' : '/#contact';

  const home = path === '/';
  const modeSwitch = home && (
    <div className={s.modes} role="radiogroup" aria-label="Experience">
      {(['simple', 'advanced'] as const).map((m) => (
        <button key={m} type="button" role="radio" aria-checked={config.mode === m} className={s.mode} onClick={() => setMode(m)}>
          {m === 'simple' ? 'Simple' : 'Advanced'}
        </button>
      ))}
    </div>
  );

  const soundButton = advanced && (
    <button type="button" className={s.sound} aria-pressed={config.sound} onClick={() => setSound(!config.sound)} aria-label={config.sound ? 'Mute sound' : 'Turn sound on'} title={config.sound ? 'Mute sound' : 'Turn sound on'}>
      <span className={s.bars} data-on={config.sound ? '' : undefined} aria-hidden>
        <i />
        <i />
        <i />
      </span>
    </button>
  );

  return (
    <header className={s.bar} data-tone={toneFor(path, config.mode)} data-scrolled={scrolled || open ? '' : undefined}>
      <Link href="/" className={s.name}>
        Adarsh Setty
      </Link>

      <nav className={s.rooms} aria-label="Rooms">
        {ROOMS.map((r) => (
          <Link key={r.href} href={r.href} className={s.room} aria-current={r.match(path) ? 'page' : undefined}>
            {r.label}
          </Link>
        ))}
      </nav>

      <div className={s.right}>
        <button type="button" className={s.term} onClick={() => setTerm(true)} aria-label="Open the site terminal" title={`Site terminal (${mac ? '⌘K' : 'Ctrl+K'})`}>
          <span aria-hidden>&gt;_</span>
          <kbd>{mac ? '⌘K' : 'Ctrl K'}</kbd>
        </button>
        {modeSwitch}
        {home && soundButton}
        <a href={contactHref} className={s.contact}>
          Contact
        </a>
        <button type="button" className={s.menuButton} aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen((o) => !o)}>
          {open ? 'Close' : 'Menu'}
        </button>
      </div>

      {open && (
        <div id="site-menu" className={s.sheet}>
          <nav aria-label="Rooms" className={s.sheetRooms}>
            {ROOMS.map((r) => (
              <Link key={r.href} href={r.href} aria-current={r.match(path) ? 'page' : undefined}>
                {r.label}
              </Link>
            ))}
            <a href={contactHref} onClick={() => setOpen(false)}>
              Contact
            </a>
          </nav>
          {home && (
            <div className={s.sheetControls}>
              {modeSwitch}
              {soundButton}
            </div>
          )}
        </div>
      )}
      <CommandTerminal open={term} setOpen={setTerm} />
    </header>
  );
}
