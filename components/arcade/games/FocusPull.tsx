'use client';

/* Focus Pull: a roll of eight of my photographs, seen through a camera's viewfinder, all out of
   focus. Turn the focus ring (drag it, scroll, or hold ← →) until the picture is sharp and press the
   shutter: sharper and quicker scores more. Some frames have a moving subject: keep it sharp for five
   seconds as the focus distance drifts. After each shot, a quick bonus: where was it taken? At the
   end the roll comes back as a contact sheet, each frame as sharp (or soft) as you shot it. */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { photos, type Photo } from '@/data/photos';
import { bringIntoView, getBest, saveBest, setBarColours, shuffle } from '@/lib/arcade';
import { isMuted, setMuted, sfx } from '@/lib/sfx';
import s from './FocusPull.module.css';

const ID = 'focus-pull';
const ROLL = 8;
const PULL_SECONDS = 8;
const FOLLOW_SECONDS = 5;
/** frames with a moving subject */
const FOLLOW = new Set([2, 5, 7]);

/** coarse place names for the bonus question, and believable wrong answers */
const placeOf = (p: Photo) => (p.place?.includes('Smoky') ? 'Great Smoky Mountains' : p.place);
const DECOYS = ['Blue Ridge Parkway, NC', 'Big Sur, CA', 'Yosemite, CA', 'Lake Tahoe', 'Chicago, IL', 'Cabo San Lucas, Mexico', 'Acadia, ME', 'Savannah, GA'];

const blurFor = (err: number) => Math.min(16, err * 55);
const sharpness = (err: number) => Math.max(0, 1 - err / 0.22);
const DIST = ['0.3m', '0.5m', '1m', '2m', '5m', '10m', '∞'];

type Phase = 'intro' | 'aim' | 'shot' | 'over';
type Shot = { photo: Photo; err: number; sharp: number; points: number; follow: boolean; place?: { options: string[]; answer: string; picked?: string } };

const RANKS: [number, string][] = [
  [0, 'Autofocus fan'],
  [3000, 'Weekend shooter'],
  [5000, 'Focus puller'],
  [6800, '1st AC'],
  [8200, 'Tack sharp'],
];
const rankFor = (n: number) => [...RANKS].reverse().find(([min]) => n >= min)![1];

export function FocusPull() {
  const [phase, setPhase] = useState<Phase>('intro');
  const [roll, setRoll] = useState<Photo[]>([]);
  const [i, setI] = useState(0);
  const [ring, setRing] = useState(0);
  const [target, setTarget] = useState(0.5);
  const [clock, setClock] = useState(0);
  const [shots, setShots] = useState<Shot[]>([]);
  const [best, setBest] = useState(0);
  const [record, setRecord] = useState(false);
  const [muted, setMute] = useState(false);
  const run = useRef({ ring: 0, target: 0.5, t: 0, last: 0, keys: { left: false, right: false }, sumSharp: 0, n: 0, wasSharp: false, seed: 0 });
  const board = useRef<HTMLElement>(null);
  const ringEl = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; ring: number } | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBest(getBest(ID));
    setMute(isMuted());
    return setBarColours({ bg: '#0b0b0c', ink: '#efece6', soft: 'rgba(239,236,230,0.08)', accent: '#e9b949', accentInk: '#111111' });
  }, []);

  const photo = roll[i];
  const follow = FOLLOW.has(i);
  const total = shots.reduce((n, x) => n + x.points, 0);

  const load = (at: number) => {
    const start = Math.random() < 0.5 ? 0.02 : 0.98;
    const tgt = 0.18 + Math.random() * 0.64;
    run.current = { ...run.current, ring: start, target: tgt, t: 0, last: performance.now(), sumSharp: 0, n: 0, wasSharp: false, seed: Math.random() * 10 };
    setRing(start);
    setTarget(tgt);
    setClock(0);
    setI(at);
    setPhase('aim');
  };
  const start = () => {
    setRoll(shuffle(photos).slice(0, ROLL));
    setShots([]);
    setRecord(false);
    load(0);
    sfx('click');
  };

  /* the shutter */
  const shoot = useCallback(() => {
    if (phase !== 'aim' || !photo) return;
    const r = run.current;
    const err = Math.abs(r.ring - r.target);
    let sharp: number;
    let points: number;
    if (follow) {
      sharp = r.n ? r.sumSharp / r.n : 0;
      points = Math.round(sharp * sharp * 1200);
    } else {
      sharp = sharpness(err);
      const quick = Math.max(0, 1 - r.t / PULL_SECONDS);
      points = Math.round(sharp * sharp * 800 + (sharp > 0.85 ? quick * 300 : 0));
    }
    const answer = placeOf(photo);
    const place = answer
      ? { options: shuffle([answer, ...shuffle(DECOYS.filter((d) => d !== answer)).slice(0, 2)]), answer }
      : undefined;
    setShots((l) => [...l, { photo, err: follow ? (1 - sharp) * 0.22 : err, sharp, points, follow, place }]);
    setPhase('shot');
    sfx('hit', 0.7);
    sfx(sharp > 0.85 ? 'coin' : 'click');
  }, [phase, photo, follow]);

  const guess = (opt: string) => {
    setShots((l) => {
      const c = [...l];
      const last = c[c.length - 1];
      if (!last.place || last.place.picked) return l;
      const right = opt === last.place.answer;
      c[c.length - 1] = { ...last, place: { ...last.place, picked: opt }, points: last.points + (right ? 300 : 0) };
      sfx(right ? 'coin' : 'bad', right ? 1.3 : 1);
      return c;
    });
  };

  const next = () => {
    if (i + 1 >= roll.length) {
      const r = saveBest(ID, total);
      setBest(r.best);
      setRecord(r.record);
      setPhase('over');
      sfx('win');
    } else load(i + 1);
  };

  /* the clock, the subject moving, and keys turning the ring */
  useEffect(() => {
    if (phase !== 'aim') return;
    let raf = 0;
    const tick = (now: number) => {
      const r = run.current;
      const dt = Math.max(0, Math.min(0.1, (now - r.last) / 1000));
      r.last = now;
      r.t += dt;
      if (r.keys.left) r.ring = Math.max(0, r.ring - dt * 0.45);
      if (r.keys.right) r.ring = Math.min(1, r.ring + dt * 0.45);
      if (follow) {
        // the subject walks toward and away from you; give the player a second to find it first
        const t = Math.max(0, r.t - 1.2);
        r.target = 0.5 + Math.sin(t * (0.9 + (r.seed % 0.6)) + r.seed) * 0.26 + Math.sin(t * 2.3 + r.seed * 2) * 0.06;
        if (r.t > 1.2) {
          r.sumSharp += sharpness(Math.abs(r.ring - r.target));
          r.n += 1;
        }
      }
      const sharpNow = Math.abs(r.ring - r.target) < 0.025;
      if (sharpNow && !r.wasSharp) sfx('click', 1.6);
      r.wasSharp = sharpNow;
      setRing(r.ring);
      setTarget(r.target);
      setClock(r.t);
      const limit = follow ? FOLLOW_SECONDS + 1.2 : PULL_SECONDS;
      if (r.t >= limit) shoot();
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, follow, shoot]);

  useEffect(() => {
    if (phase !== 'intro') bringIntoView(board.current);
  }, [phase, i]);

  /* keys: ← → turn the ring, Space shoots / moves on */
  useEffect(() => {
    const set = (e: KeyboardEvent, down: boolean) => {
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea')) return;
      const k = e.key;
      if (k === 'ArrowLeft' || k === 'a') {
        run.current.keys.left = down;
        e.preventDefault();
        return;
      }
      if (k === 'ArrowRight' || k === 'd') {
        run.current.keys.right = down;
        e.preventDefault();
        return;
      }
      if (!down || e.repeat || (k !== ' ' && k !== 'Enter') || e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      if (phase === 'intro' || phase === 'over') start();
      else if (phase === 'aim' && !follow) shoot();
      else if (phase === 'shot') {
        const l = shots[shots.length - 1];
        if (!l?.place || l.place.picked) next(); // answer the bonus first
      }
    };
    const dn = (e: KeyboardEvent) => set(e, true);
    const up = (e: KeyboardEvent) => set(e, false);
    window.addEventListener('keydown', dn);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', dn);
      window.removeEventListener('keyup', up);
    };
  });

  /* dragging and scrolling the ring */
  const onRingDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, ring: run.current.ring };
  };
  const onRingMove = (e: React.PointerEvent) => {
    if (!drag.current || !ringEl.current) return;
    const w = ringEl.current.clientWidth;
    run.current.ring = Math.max(0, Math.min(1, drag.current.ring + (e.clientX - drag.current.x) / (w * 1.1)));
  };
  const onRingUp = () => (drag.current = null);
  const onWheel = (e: React.WheelEvent) => {
    run.current.ring = Math.max(0, Math.min(1, run.current.ring + (e.deltaY + e.deltaX) * 0.0007));
  };

  const err = Math.abs(ring - target);
  const last = shots[shots.length - 1];

  return (
    <div className={s.room}>
      <header className={s.top}>
        <Link href="/arcade" className={s.back}>
          ← Arcade
        </Link>
        <h1 className={s.title}>Focus Pull</h1>
        <dl className={s.readout}>
          <div>
            <dt>Frame</dt>
            <dd>{phase === 'intro' ? '–' : `${Math.min(i + 1, ROLL)}/${ROLL}`}</dd>
          </div>
          <div>
            <dt>Score</dt>
            <dd>{total.toLocaleString()}</dd>
          </div>
          <div>
            <dt>Best</dt>
            <dd>{best.toLocaleString()}</dd>
          </div>
        </dl>
        <button
          type="button"
          className={s.mute}
          aria-pressed={muted}
          onClick={() => {
            setMuted(!muted);
            setMute(!muted);
          }}
        >
          {muted ? 'Sound off' : 'Sound on'}
        </button>
      </header>

      <main ref={board} className={s.body}>
        {phase === 'intro' && (
          <section className={s.intro}>
            <h2>Eight of my photos, all out of focus. Pull them sharp.</h2>
            <ol className={s.steps}>
              <li>Turn the focus ring until the picture is sharp</li>
              <li>Press the shutter: sharper and faster scores more</li>
              <li>Some subjects move. Keep them sharp.</li>
            </ol>
            <button type="button" className={s.go} onClick={start}>
              Load the roll
            </button>
            <p className={s.small}>Drag the ring, scroll, or hold ← →{best > 0 ? ` · your best ${best.toLocaleString()}` : ''}</p>
          </section>
        )}

        {(phase === 'aim' || phase === 'shot') && photo && (
          <section className={s.camera}>
            <div className={s.finder} data-sharp={phase === 'aim' && err < 0.025 ? '' : undefined}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/photos/${photo.slug}.jpg`}
                alt=""
                draggable={false}
                style={{
                  filter: `blur(${phase === 'shot' ? blurFor(last?.err ?? 0) : blurFor(err)}px)`,
                  transform: `scale(${1.04 + (ring - 0.5) * 0.04})`,
                }}
              />
              <span className={s.corners} aria-hidden />
              <span className={s.af} aria-hidden />
              <div className={s.strip} aria-hidden>
                <span>{follow ? 'AF-C · tracking' : 'MF'}</span>
                <span>{photo.exif?.split('·').slice(1, 4).join(' ') || 'f/1.7 1/250 ISO 100'}</span>
                <span>{phase === 'aim' ? `${Math.max(0, Math.ceil((follow ? FOLLOW_SECONDS + 1.2 : PULL_SECONDS) - clock))}s` : ''}</span>
              </div>
              {phase === 'aim' && follow && clock < 1.2 && <div className={s.cue}>The subject is moving. Keep it sharp.</div>}
              {phase === 'shot' && last && (
                <div className={s.result} data-grade={last.sharp > 0.85 ? 'sharp' : last.sharp > 0.5 ? 'soft' : 'miss'}>
                  <b>{last.sharp > 0.95 ? 'Tack sharp' : last.sharp > 0.85 ? 'Sharp' : last.sharp > 0.5 ? 'A little soft' : 'Missed focus'}</b>
                  <span>
                    {Math.round(last.sharp * 100)}% sharp · +{last.points.toLocaleString()}
                  </span>
                </div>
              )}
            </div>

            {phase === 'aim' && (
              <>
                <div
                  ref={ringEl}
                  className={s.ring}
                  onPointerDown={onRingDown}
                  onPointerMove={onRingMove}
                  onPointerUp={onRingUp}
                  onPointerCancel={onRingUp}
                  onWheel={onWheel}
                  role="slider"
                  aria-label="Focus ring"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(ring * 100)}
                  tabIndex={0}
                >
                  <div className={s.grip} style={{ backgroundPositionX: `${-ring * 600}px` }} />
                  <div className={s.scale}>
                    {DIST.map((d, k) => (
                      <span key={d} style={{ left: `${(k / (DIST.length - 1)) * 100}%` }}>
                        {d}
                      </span>
                    ))}
                    <i style={{ left: `${ring * 100}%` }} />
                  </div>
                </div>
                {!follow && (
                  <button type="button" className={s.shutter} onClick={shoot}>
                    Shoot <kbd>Space</kbd>
                  </button>
                )}
              </>
            )}

            {phase === 'shot' && last && (
              <div className={s.after}>
                {last.place && (
                  <div className={s.where}>
                    <p>Bonus: where was this taken?</p>
                    <div>
                      {last.place.options.map((o) => (
                        <button
                          key={o}
                          type="button"
                          onClick={() => guess(o)}
                          disabled={!!last.place!.picked}
                          data-state={last.place!.picked ? (o === last.place!.answer ? 'right' : o === last.place!.picked ? 'wrong' : undefined) : undefined}
                        >
                          {o}
                        </button>
                      ))}
                    </div>
                    {last.place.picked && <p className={s.caption}>“{last.photo.title}”, {last.photo.place}{last.place.picked === last.place.answer ? ' · +300' : ''}</p>}
                  </div>
                )}
                {!last.place && <p className={s.caption}>“{last.photo.title}”</p>}
                <button type="button" className={s.go} onClick={next} disabled={!!last.place && !last.place.picked}>
                  {i + 1 >= ROLL ? 'See the contact sheet' : 'Next frame'}
                </button>
              </div>
            )}
          </section>
        )}

        {phase === 'over' && (
          <section className={s.sheet}>
            <p className={s.kicker}>Contact sheet</p>
            <h2>{rankFor(total)}</h2>
            <p className={s.big}>
              {total.toLocaleString()}
              {record && <em>New best</em>}
            </p>
            <ol className={s.frames}>
              {shots.map((x, k) => (
                <li key={k}>
                  <span className={s.thumb}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/photos/thumb/${x.photo.slug}.jpg`} alt={x.photo.title} style={{ filter: `blur(${blurFor(x.err) / 3}px)` }} />
                  </span>
                  <span>
                    {k + 1}. {Math.round(x.sharp * 100)}%{x.follow ? ' · moving' : ''}
                  </span>
                </li>
              ))}
            </ol>
            <button type="button" className={s.go} onClick={start}>
              Load another roll
            </button>
          </section>
        )}
      </main>
    </div>
  );
}
