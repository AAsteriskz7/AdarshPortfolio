'use client';

/* The 404 page. Each visit gets one of three looks at random, each borrowed from a room of the site:
   a film frame that never developed, a drawing sheet that was never issued, and a postcard returned
   to sender. Every one names the broken link and offers the way back. ?v=a|b|c forces one. */

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import s from './NotFound.module.css';

const ROOMS = [
  { href: '/', label: 'Home' },
  { href: '/work', label: 'Work' },
  { href: '/writing', label: 'Writing' },
  { href: '/photography', label: 'Photography' },
];
const LOOKS = ['a', 'b', 'c'] as const;
type Look = (typeof LOOKS)[number];

export function NotFound() {
  // picked in the browser after load, so the server and browser agree; until then, a plain dark screen
  const [v, setV] = useState<Look | null>(null);
  const [path, setPath] = useState('');
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('v') as Look | null;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setV(q && LOOKS.includes(q) ? q : LOOKS[Math.floor(Math.random() * LOOKS.length)]);
    setPath(window.location.pathname);
  }, []);

  if (v === 'a') return <Frame path={path} />;
  if (v === 'b') return <Sheet path={path} />;
  if (v === 'c') return <Postcard path={path} />;
  return <main className={s.waiting} aria-busy />;
}

function Rooms({ className }: { className: string }) {
  return (
    <nav className={className} aria-label="Pages">
      {ROOMS.map((r) => (
        <Link key={r.href} href={r.href}>
          {r.label} <span aria-hidden>→</span>
        </Link>
      ))}
    </nav>
  );
}

/* ---------- A · a frame on the roll that never developed ---------- */
function Frame({ path }: { path: string }) {
  const side = ['tallulah-gorge', 'smokies-last-light', 'moon-through-canopy', 'pacific-after-sunset'];
  return (
    <main className={s.dark}>
      <div className={s.safelight} aria-hidden />
      <div className={s.stripWrap}>
        <div className={s.strip} aria-hidden>
          {side.slice(0, 2).map((p, i) => (
            <div key={p} className={s.frame}>
              <Image src={`/photos/thumb/${p}.jpg`} alt="" fill unoptimized className="object-cover" />
              <span className={s.frameNo}>{402 + i}</span>
            </div>
          ))}
          <div className={`${s.frame} ${s.blank}`}>
            <span className={s.blankMark}>404</span>
            <svg className={s.circle} viewBox="0 0 200 140" preserveAspectRatio="none">
              <path d="M18,70 C10,24 70,6 112,10 C168,14 196,44 188,78 C180,118 120,134 74,128 C30,122 8,98 22,62 C30,44 54,30 80,26" />
            </svg>
            <span className={s.frameNo}>404</span>
          </div>
          {side.slice(2).map((p, i) => (
            <div key={p} className={s.frame}>
              <Image src={`/photos/thumb/${p}.jpg`} alt="" fill unoptimized className="object-cover" />
              <span className={s.frameNo}>{405 + i}</span>
            </div>
          ))}
        </div>
      </div>
      <div className={s.darkText}>
        <h1 className={s.darkTitle}>
          This frame never <em>developed</em>.
        </h1>
        <p className={s.darkLede}>
          There’s nothing on the roll at <code>{path || 'this address'}</code>. The link may have a typo, or the page has moved.
        </p>
        <Rooms className={s.darkRooms} />
      </div>
    </main>
  );
}

/* ---------- B · a drawing sheet that was never issued ---------- */
function Sheet({ path }: { path: string }) {
  return (
    <main className={s.blue}>
      <div className={s.sheet}>
        <div className={s.sheetDraw}>
          <span className={s.stamp}>Not issued</span>
          <span className={s.big}>404</span>
          <span className={s.dims} aria-hidden>
            ← nothing drawn here →
          </span>
        </div>
        <div className={s.titleBlock}>
          <div>
            <span>Sheet</span>
            <strong>404</strong>
          </div>
          <div>
            <span>Title</span>
            <strong>Page not found</strong>
          </div>
          <div>
            <span>Requested</span>
            <strong className={s.mono}>{path || '—'}</strong>
          </div>
          <div>
            <span>Status</span>
            <strong className={s.red}>Not issued</strong>
          </div>
        </div>
      </div>
      <div className={s.blueText}>
        <h1 className={s.blueTitle}>This sheet was never issued.</h1>
        <p>The link may have a typo, or the page has moved. Here’s the sheet index:</p>
        <Rooms className={s.blueRooms} />
      </div>
    </main>
  );
}

/* ---------- C · a postcard returned to sender ---------- */
function Postcard({ path }: { path: string }) {
  return (
    <main className={s.paperBg}>
      <div className={s.card}>
        <div className={s.cardLeft}>
          <p className={s.cardLabel}>Message</p>
          <h1 className={s.cardTitle}>
            Sorry, this page isn’t <em>here</em>.
          </h1>
          <p className={s.cardBody}>The link may have a typo, or the page has moved. Try one of these instead:</p>
          <Rooms className={s.cardRooms} />
        </div>
        <div className={s.cardRight}>
          <span className={s.postStamp} aria-hidden>
            AS
            <small>ATL · GT</small>
          </span>
          <p className={s.cardLabel}>To</p>
          <p className={s.addr}>
            <s>adarshsetty{path || '/…'}</s>
          </p>
          <span className={s.rts} aria-hidden>
            Return to sender
            <small>Address unknown · 404</small>
          </span>
        </div>
      </div>
    </main>
  );
}
