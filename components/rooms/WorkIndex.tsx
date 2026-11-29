'use client';

/* The Work room's front page, on the same blueprint as the case studies: a grid of drawing sheets,
   one per drawing set. Issued sets span the full width and open; planned ones are smaller and faint.
   Data: data/work.ts. */

import { useRef } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { drawingSets, previewStages, type DrawingSet } from '@/data/work';
import bp from './Blueprint.module.css';
import s from './WorkIndex.module.css';

gsap.registerPlugin(useGSAP);


/** the set's diagram: its stages as numbered boxes joined by arrows (wraps on small screens) */
function Flow({ set, size = 'md' }: { set: DrawingSet; size?: 'sm' | 'md' | 'lg' }) {
  const stages = previewStages(set);
  if (!stages?.length)
    return (
      <div className={`${s.flowBlank} ${s[size]}`}>
        <span>Not yet drawn</span>
      </div>
    );
  return (
    <ol className={`${s.flow} ${s[size]}`}>
      {stages.map((label, i) => (
        <li key={label} data-node className={s.node}>
          <span className={s.nodeNo}>{String(i + 1).padStart(2, '0')}</span>
          <span className={s.nodeLabel}>{label}</span>
        </li>
      ))}
    </ol>
  );
}

const Tag = ({ d }: { d: DrawingSet }) => (
  <span className={s.tag}>
    {d.no} · {d.kind}
  </span>
);
/* ---------- the register: a grid of framed drawing sheets ---------- */
function Sheets() {
  return (
    <div className={s.sheetGrid}>
      {drawingSets.map((d) => {
        const open = d.status === 'Issued';
        const inner = (
          <>
            {['tl', 'tr', 'bl', 'br'].map((p) => (
              <i key={p} className={`${s.tick} ${s[p]}`} aria-hidden />
            ))}
            <div className={s.sheetTop}>
              <Tag d={d} />
              <span className={open ? s.issued : s.plannedTag}>{open ? '● Issued' : '○ Planned'}</span>
            </div>
            <div className={s.sheetArt}>
              <Flow set={d} size={open ? 'lg' : 'sm'} />
            </div>
            <div>
              <h2 className={open ? s.bigTitle : s.midTitle}>{d.title}</h2>
              <p className={s.small}>{d.summary}</p>
              {open && (
                <span className={s.open}>
                  Open the drawing set <span aria-hidden>→</span>
                </span>
              )}
            </div>
          </>
        );
        return open ? (
          <Link key={d.slug} href={`/work/${d.slug}`} data-in className={`${s.sheet} ${s.sheetWide}`}>
            {inner}
          </Link>
        ) : (
          <div key={d.slug} data-in className={`${s.sheet} ${s.sheetDim}`}>
            {inner}
          </div>
        );
      })}
    </div>
  );
}

export function WorkIndex() {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo('[data-title]', { color: 'rgba(214,230,255,0)' }, { color: 'rgba(214,230,255,1)', duration: 1.6, ease: 'power2.inOut', delay: 0.3 });
        gsap.from('[data-hero-in]', { opacity: 0, y: 14, duration: 0.8, ease: 'power2.out', stagger: 0.08, delay: 0.5 });
        gsap.from('[data-in]', { opacity: 0, y: 30, duration: 0.9, ease: 'power3.out', stagger: 0.1, delay: 0.7 });
        gsap.from('[data-node]', { opacity: 0, x: -14, duration: 0.6, ease: 'power3.out', stagger: 0.07, delay: 1 });
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} className={bp.root}>
      <div className={bp.gridMinor} aria-hidden />
      <div className={bp.gridMajor} aria-hidden />

      <header className={s.hero}>
        <p data-hero-in className={bp.kicker}>
          Drawing register
        </p>
        <h1 data-title className={`${bp.title} ${s.heroTitle}`}>
          Work
        </h1>
        <p data-hero-in className={s.heroLine}>
          Deep dives into how things are built. Case studies take one project apart; concept sheets explain one idea with one diagram.
        </p>
      </header>

      <main className={s.main}>
        <Sheets />
      </main>

      <footer className={s.foot}>
        <Link href="/archive" className={s.archive}>
          <span className={s.archiveSmall}>Looking for everything?</span>
          <span className={s.archiveBig}>
            Every project, role, award and certificate is in the archive <span aria-hidden>→</span>
          </span>
        </Link>
      </footer>

    </div>
  );
}
