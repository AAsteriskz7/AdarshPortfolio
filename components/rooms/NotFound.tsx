'use client';

/* The 404 page. It reads like a request log: the request, the 404, and the retry, which is the
   game. Lost Packet is the page; the routes underneath are the way out without playing. */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { LostPacket } from './LostPacket';
import s from './NotFound.module.css';

const ROUTES = [
  { href: '/', label: '/', name: 'home' },
  { href: '/work', label: '/work', name: 'case studies' },
  { href: '/writing', label: '/writing', name: 'essays' },
  { href: '/photography', label: '/photography', name: 'photos' },
  { href: '/arcade', label: '/arcade', name: 'more games' },
];

export function NotFound() {
  // read in the browser, so the server render and the first client render agree
  const [path, setPath] = useState('');
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPath(window.location.pathname);
  }, []);

  return (
    <main className={s.lost}>
      <h1 className={s.srOnly}>Page not found</h1>
      <ol className={s.log} aria-label="What happened">
        <li>
          <span className={s.dim}>GET</span> {path || '/'}
        </li>
        <li className={s.err}>
          <b>404</b> no page lives here
        </li>
        <li className={s.ok}>
          <b>↻</b> resending as a packet. Get it 200 hops home.
        </li>
      </ol>
      <LostPacket path={path} />
      <nav className={s.routes} aria-label="Pages">
        <p>or take a known route</p>
        <ul>
          {ROUTES.map((r) => (
            <li key={r.href}>
              <Link href={r.href}>
                <code>{r.label}</code>
                <span>{r.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </main>
  );
}
