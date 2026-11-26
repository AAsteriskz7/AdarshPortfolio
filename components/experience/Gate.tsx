'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import type { ExperienceConfig } from '@/lib/experience';
import { playTone } from '@/lib/sfx';
import styles from './Gate.module.css';

gsap.registerPlugin(useGSAP);

type Key = keyof ExperienceConfig;

const ROWS: {
  key: Key;
  no: string;
  label: string;
  note: string;
  options: { value: string; name: string; sub: string }[];
}[] = [
  {
    key: 'world',
    no: '01',
    label: 'Aesthetic',
    note: 'Two different sites, not a colour swap.',
    options: [
      { value: 'atelier', name: 'Atelier', sub: 'Editorial · paper · quiet' },
      { value: 'overdrive', name: 'Overdrive', sub: 'Dark · kinetic · loud' },
    ],
  },
  {
    key: 'motion',
    no: '02',
    label: 'Motion',
    note: 'Minimal stays fast on any laptop.',
    options: [
      { value: 'cinematic', name: 'Cinematic', sub: 'Full parallax' },
      { value: 'minimal', name: 'Minimal', sub: 'Fast & light' },
    ],
  },
  {
    key: 'sound',
    no: '03',
    label: 'Sound',
    note: 'Reactive clicks and ambience.',
    options: [
      { value: 'off', name: 'Muted', sub: 'Silence' },
      { value: 'on', name: 'On', sub: 'Reactive audio' },
    ],
  },
];

const BOOT_LINES: [number, string][] = [
  [2, 'handshake · edge node'],
  [16, 'mounting lenses — swe / safety / product'],
  [32, 'indexing projects'],
  [50, 'warming shaders'],
  [68, 'syncing archive'],
  [84, 'calibrating parallax'],
  [98, 'all systems nominal'],
];

interface GateProps {
  config: ExperienceConfig;
  phase: 'config' | 'loading';
  hint: string | null;
  onChange: (c: ExperienceConfig) => void;
  onEnter: () => void;
  onReveal: () => void;
  onDone: () => void;
}

const delay = (i: number) => ({ '--i': i }) as React.CSSProperties;

export function Gate({ config, phase, hint, onChange, onEnter, onReveal, onDone }: GateProps) {
  const root = useRef<HTMLDivElement>(null);
  const configRef = useRef<HTMLDivElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);
  const fillRef = useRef<HTMLElement>(null);
  const leaving = useRef(false);
  const overdrive = config.world === 'overdrive';

  const select = (key: Key, value: string) => {
    if (config[key] === value) return;
    const next = { ...config, [key]: value } as ExperienceConfig;
    onChange(next);
    if (next.sound === 'on') playTone(next.world, 'select');
  };

  const enter = () => {
    if (leaving.current) return;
    leaving.current = true;
    if (config.sound === 'on') playTone(config.world, 'enter');
    const el = configRef.current;
    if (config.motion === 'minimal' || !el) return onEnter();
    gsap.to(el.querySelectorAll('[data-reveal]'), {
      y: -16,
      opacity: 0,
      duration: 0.35,
      stagger: 0.03,
      ease: 'power2.in',
      onComplete: onEnter,
    });
  };

  // Enter key anywhere (buttons handle their own Enter).
  useEffect(() => {
    if (phase !== 'config') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        enter();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Loader: counter 000→100, then exit transition per world.
  useGSAP(
    () => {
      if (phase !== 'loading') return;
      const el = root.current!;

      if (config.motion === 'minimal') {
        onReveal();
        gsap.to(el, { opacity: 0, duration: 0.25, ease: 'power1.out', onComplete: onDone });
        return;
      }

      const lines = gsap.utils.toArray<HTMLElement>('[data-line]', el);
      const fonts = document.fonts?.ready ?? Promise.resolve();
      const state = { v: 0 };

      gsap.from('[data-loader-in]', { opacity: 0, y: 14, duration: 0.7, stagger: 0.08, ease: 'power2.out' });
      gsap.to(state, {
        v: 100,
        duration: 2.3,
        delay: 0.2,
        ease: 'power2.inOut',
        onUpdate() {
          const v = Math.round(state.v);
          if (countRef.current) countRef.current.textContent = String(v).padStart(3, '0');
          if (fillRef.current) fillRef.current.style.transform = `scaleX(${state.v / 100})`;
          for (const l of lines) if (v >= Number(l.dataset.at)) l.dataset.on = '';
        },
        onComplete() {
          fonts.then(exit);
        },
      });

      function exit() {
        onReveal();
        if (overdrive) {
          // CRT power-off: collapse to a line, then to a point
          gsap
            .timeline({ onComplete: onDone })
            .to(el, { scaleY: 0.004, duration: 0.28, ease: 'power3.in' }, '+=0.15')
            .to(el, { scaleX: 0, duration: 0.2, ease: 'power3.in' });
        } else {
          // Paper lifts away
          gsap
            .timeline({ onComplete: onDone })
            .to('[data-loader-in]', { y: -28, opacity: 0, duration: 0.5, stagger: 0.05, ease: 'power2.in' }, '+=0.25')
            .to(el, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.95, ease: 'power4.inOut' }, '-=0.25');
        }
      }
    },
    { dependencies: [phase], scope: root },
  );

  return (
    <div
      ref={root}
      className={styles.gate}
      data-world={config.world}
      data-phase={phase}
      role="dialog"
      aria-modal="true"
      aria-label="Choose how to view this portfolio"
    >
      <header className={styles.top}>
        <span className={styles.mark}>
          <i className={styles.dot} aria-hidden />
          Adarsh Setty
        </span>
        <span>{phase === 'config' ? 'Setup · 01—03' : overdrive ? 'Boot sequence' : 'Edition 2026'}</span>
      </header>

      {phase === 'config' && (
        <div ref={configRef} className={styles.config}>
          <h1 data-reveal className={`${styles.title} ${styles.reveal}`} style={delay(0)}>
            {overdrive ? (
              <>
                Configure
                <br />
                <em>the session_</em>
              </>
            ) : (
              <>
                Before you <em>enter</em>,
                <br />
                set the room.
              </>
            )}
          </h1>
          <p data-reveal className={`${styles.lede} ${styles.reveal}`} style={delay(1)}>
            Three choices. You can change any of them later.
          </p>

          <ol className={styles.rows}>
            {ROWS.map((row, i) => (
              <li key={row.key} data-reveal className={`${styles.row} ${styles.reveal}`} style={delay(i + 2)}>
                <span className={styles.no}>{row.no}</span>
                <div className={styles.rowLabel}>
                  <span id={`gate-${row.key}`}>{row.label}</span>
                  <small>{row.note}</small>
                </div>
                <div role="radiogroup" aria-labelledby={`gate-${row.key}`} className={styles.options}>
                  {row.options.map((o) => {
                    const checked = config[row.key] === o.value;
                    return (
                      <button
                        key={o.value}
                        type="button"
                        role="radio"
                        aria-checked={checked}
                        tabIndex={checked ? 0 : -1}
                        className={styles.option}
                        onClick={() => select(row.key, o.value)}
                        onKeyDown={(e) => {
                          if (e.key.startsWith('Arrow')) {
                            e.preventDefault();
                            const other = row.options.find((x) => x.value !== config[row.key])!;
                            select(row.key, other.value);
                            const group = e.currentTarget.parentElement!;
                            requestAnimationFrame(() =>
                              group.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus(),
                            );
                          }
                        }}
                      >
                        <b>{o.name}</b>
                        <small>{o.sub}</small>
                      </button>
                    );
                  })}
                </div>
              </li>
            ))}
          </ol>

          {hint && (
            <p data-reveal className={`${styles.hint} ${styles.reveal}`} style={delay(5)}>
              <i aria-hidden />
              {hint}
            </p>
          )}

          <div data-reveal className={`${styles.actions} ${styles.reveal}`} style={delay(6)}>
            <button type="button" className={styles.enter} onClick={enter}>
              Enter <span aria-hidden>→</span>
            </button>
            <span className={styles.kbd}>or press ↵ Enter</span>
          </div>
        </div>
      )}

      {phase === 'loading' && config.motion === 'cinematic' && (
        <div className={styles.loader} aria-live="polite">
          {overdrive ? (
            <ul data-loader-in className={styles.log}>
              {BOOT_LINES.map(([at, text]) => (
                <li key={text} data-line data-at={at}>
                  <span>&gt;</span> {text} <b>ok</b>
                </li>
              ))}
            </ul>
          ) : (
            <p data-loader-in className={styles.quote}>
              <small>Automation · Efficiency</small>
              Built to run <em>unattended.</em>
            </p>
          )}
          <div data-loader-in className={styles.rule}>
            <i ref={fillRef} />
          </div>
          <div data-loader-in className={styles.count}>
            <span ref={countRef}>000</span>
          </div>
          <div data-loader-in className={styles.countMeta}>
            {overdrive ? 'Overdrive // v0.1' : 'Opening the atelier'}
          </div>
        </div>
      )}
    </div>
  );
}
