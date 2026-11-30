'use client';

/* Darkroom Develop: a roll of eight of my photographs, developed by hand under the safelight. Each
   print slowly comes up in the developer tray; pull it when it matches the proof on the wall. Too
   early and it's grey and muddy, too late and it's burnt to black. The roll gets harder: faster
   developer, developer that warms up mid-print, a rippling tray, a flickering safelight, and for the
   last prints the proof comes down and you print from memory. At the end, your eight prints hang on
   the drying line exactly as you pulled them. */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { photos, type Photo } from '@/data/photos';
import { bringIntoView, getBest, saveBest, setBarColours, shuffle } from '@/lib/arcade';
import s from './DarkroomDevelop.module.css';

const ID = 'darkroom-develop';
const ROLL = 8;
/** density at which the paper is fully black: the print is pulled for you */
const BURNT = 1.7;

type Phase = 'intro' | 'load' | 'develop' | 'result' | 'over';
type Grade = 'Perfect' | 'Great' | 'Good' | 'Fair' | 'Muddy' | 'Burnt';
type Print = { photo: Photo; density: number; grade: Grade; points: number; curve: [number, number][]; perfectAt: number };
/** how one print behaves in the tray */
type Bath = { seconds: number; surgeAt: number | null; ripple: boolean; flicker: boolean; blind: boolean };

/** each print in the roll a little harder than the last */
function bathFor(i: number): Bath {
  const r = Math.random();
  const seconds = i < 2 ? 5.5 + r * 2.5 : i < 4 ? 4 + r * 2 : 3.4 + r * 1.8;
  return {
    seconds,
    surgeAt: i >= 3 ? seconds * (0.3 + Math.random() * 0.3) : null,
    ripple: i >= 4,
    flicker: i >= 6,
    blind: i >= 6,
  };
}

const GRADES: { max: number; grade: Grade; points: number }[] = [
  { max: 0.035, grade: 'Perfect', points: 1000 },
  { max: 0.07, grade: 'Great', points: 700 },
  { max: 0.13, grade: 'Good', points: 400 },
  { max: 0.22, grade: 'Fair', points: 150 },
];
function gradeFor(d: number): { grade: Grade; points: number } {
  const err = Math.abs(d - 1);
  const g = GRADES.find((x) => err <= x.max);
  return g ? { grade: g.grade, points: g.points } : { grade: d < 1 ? 'Muddy' : 'Burnt', points: 0 };
}
const NOTES: Record<Grade, string> = {
  Perfect: 'Spot on. Deep blacks, clean highlights: frame it.',
  Great: 'Very close to the proof. A printer would keep this one.',
  Good: 'Close, but the tones are off if you hold it next to the proof.',
  Fair: 'Usable, barely. The contrast went the wrong way.',
  Muddy: 'Pulled too early: the paper never got its blacks, so everything is grey and flat.',
  Burnt: 'Left in too long: the shadows swallowed the picture.',
};
const RANKS: [number, string][] = [
  [0, 'Fogged the paper'],
  [1800, 'Darkroom assistant'],
  [3500, 'Printer'],
  [5200, 'Master printer'],
  [6800, 'Gallery-ready'],
];
const rankFor = (n: number) => [...RANKS].reverse().find(([min]) => n >= min)![1];

/** how a print looks at a density: 1 is the proof, below is washed out, above is burnt */
export function look(d: number): { photo: React.CSSProperties; paper: number } {
  if (d <= 1) {
    const under = 1 - Math.max(0, d);
    return { photo: { filter: `grayscale(1) contrast(${1.08 - under * 0.5})` }, paper: Math.pow(under, 1.25) };
  }
  const over = Math.min(d - 1, 1);
  return { photo: { filter: `grayscale(1) brightness(${Math.max(0.12, 1 - over * 1.15)}) contrast(${1.08 + over * 0.9})` }, paper: 0 };
}

const src = (p: Photo) => `/photos/${p.slug}.jpg`;
/** photographs that suit a tray: no wide panoramas */
const TRAYABLE = photos.filter((p) => p.w / p.h <= 1.4);

export function DarkroomDevelop() {
  const [phase, setPhase] = useState<Phase>('intro');
  const [roll, setRoll] = useState<Photo[]>([]);
  const [i, setI] = useState(0);
  const [bath, setBath] = useState<Bath>(bathFor(0));
  const [density, setDensity] = useState(0);
  const [prints, setPrints] = useState<Print[]>([]);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [record, setRecord] = useState(false);
  const [rollNo, setRollNo] = useState(1);
  const run = useRef({ d: 0, t: 0, last: 0, curve: [] as [number, number][], perfectAt: 0 });
  const board = useRef<HTMLElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBest(getBest(ID));
    return setBarColours({ bg: '#0b0706', ink: '#ffb9ad', soft: 'rgba(255,90,70,0.12)', accent: '#e8382b', accentInk: '#ffffff' });
  }, []);

  const total = prints.reduce((n, p) => n + p.points, 0);
  const photo = roll[i];

  const load = (at: number) => {
    setI(at);
    setBath(bathFor(at));
    setDensity(0);
    setPhase('load');
  };
  const start = () => {
    if (phase === 'over') setRollNo((n) => n + 1);
    setRoll(shuffle(TRAYABLE).slice(0, ROLL));
    setPrints([]);
    setStreak(0);
    setRecord(false);
    load(0);
  };
  const develop = () => {
    run.current = { d: 0, t: 0, last: performance.now(), curve: [[0, 0]], perfectAt: 0 };
    setDensity(0);
    setPhase('develop');
  };

  const pull = useCallback(() => {
    if (phase !== 'develop') return;
    const d = run.current.d;
    const { grade, points: base } = gradeFor(d);
    const good = grade === 'Perfect' || grade === 'Great';
    const mult = good ? 1 + Math.min(streak, 4) * 0.25 : 1;
    const points = Math.round(base * mult);
    setStreak((n) => (good ? n + 1 : 0));
    setPrints((ps) => [...ps, { photo, density: d, grade, points, curve: run.current.curve, perfectAt: run.current.perfectAt }]);
    setPhase('result');
  }, [phase, photo, streak]);

  const next = () => {
    if (i + 1 >= roll.length) {
      const r = saveBest(ID, total);
      setBest(r.best);
      setRecord(r.record);
      setPhase('over');
    } else load(i + 1);
  };

  /* the developer at work: density climbs, faster once the bath warms up */
  useEffect(() => {
    if (phase !== 'develop') return;
    let raf = 0;
    const tick = (now: number) => {
      const r = run.current;
      const dt = Math.min(0.1, (now - r.last) / 1000);
      r.last = now;
      r.t += dt;
      const surge = bath.surgeAt !== null && r.t > bath.surgeAt ? 1.7 : 1;
      const prev = r.d;
      r.d += (dt / bath.seconds) * surge;
      if (prev < 1 && r.d >= 1) r.perfectAt = r.t;
      if (r.curve.length === 0 || r.t - r.curve[r.curve.length - 1][0] > 0.08) r.curve.push([r.t, r.d]);
      setDensity(r.d);
      if (r.d >= BURNT) pull();
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, bath, pull]);

  useEffect(() => {
    if (phase !== 'intro') bringIntoView(board.current);
  }, [phase, i]);

  /* Space or Enter does the next thing: slide the paper in, pull it, next print */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, [role="dialog"]')) return;
      const k = e.key;
      if (k !== ' ' && k !== 'Enter') return;
      if (e.target instanceof HTMLButtonElement) return; // a focused button clicks itself
      e.preventDefault();
      if (phase === 'intro' || phase === 'over') start();
      else if (phase === 'load') develop();
      else if (phase === 'develop') pull();
      else if (phase === 'result') next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const last = prints[prints.length - 1];

  return (
    <div className={s.room}>
      <div className={s.lamp} aria-hidden />
      <header className={s.top}>
        <Link href="/arcade" className={s.back}>
          ← Arcade
        </Link>
        <h1 className={s.title}>Darkroom Develop</h1>
        <dl className={s.readout}>
          <div>
            <dt>Roll</dt>
            <dd>{rollNo}</dd>
          </div>
          <div>
            <dt>Print</dt>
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
      </header>

      <main ref={board} className={s.bench}>
        {phase === 'intro' && <Intro best={best} onStart={start} />}
        {phase === 'over' && <DryingLine prints={prints} total={total} best={best} record={record} onAgain={start} />}

        {(phase === 'load' || phase === 'develop') && photo && (
          <div className={s.station}>
            <div
              className={s.tray}
              data-ripple={phase === 'develop' && bath.ripple ? '' : undefined}
              data-flicker={phase === 'develop' && bath.flicker ? '' : undefined}
              onPointerDown={() => (phase === 'develop' ? pull() : develop())}
              role="button"
              tabIndex={-1}
              aria-label={phase === 'develop' ? 'Pull the print' : 'Slide the paper into the developer'}
            >
              <div className={s.liquid}>
                <Paper photo={photo} density={phase === 'develop' ? density : 0} />
              </div>
              <div className={s.safelight} aria-hidden />
              {phase === 'load' && <p className={s.trayHint}>Paper ready. Tap the tray or press Space to slide it in.</p>}
            </div>

            <aside className={s.wall}>
              <figure className={s.proof} data-blind={bath.blind && phase === 'develop' ? '' : undefined}>
                <span className={s.pin} aria-hidden />
                <div className={s.proofFrame}>
                  <Paper photo={photo} density={1} />
                  <div className={s.safelight} aria-hidden />
                  {bath.blind && phase === 'develop' && <span className={s.down}>Proof taken down. Print from memory.</span>}
                </div>
                <figcaption>
                  Proof · “{photo.title}”{photo.place ? `, ${photo.place}` : ''}
                </figcaption>
              </figure>
              <ul className={s.notes}>
                <li>Developer {bath.surgeAt !== null ? 'warming up' : 'steady, 20°C'}</li>
                {bath.ripple && <li>Tray agitating</li>}
                {bath.flicker && <li>Safelight flickering</li>}
                {bath.blind && <li>Proof comes down when the paper goes in</li>}
                {streak > 1 && <li className={s.hot}>Streak ×{1 + Math.min(streak, 4) * 0.25}</li>}
              </ul>
              {phase === 'load' ? (
                <button type="button" className={s.action} onClick={develop} autoFocus>
                  Slide paper in <kbd>Space</kbd>
                </button>
              ) : (
                <button type="button" className={s.pull} onClick={pull} autoFocus>
                  Pull the print <kbd>Space</kbd>
                </button>
              )}
            </aside>
          </div>
        )}

        {phase === 'result' && last && <Result print={last} n={i + 1} final={i + 1 >= ROLL} onNext={next} />}

        {phase !== 'intro' && phase !== 'over' && (
          <ol className={s.strip} aria-label="Prints so far">
            {Array.from({ length: ROLL }, (_, k) => {
              const p = prints[k];
              return (
                <li key={k} data-now={k === i && !p ? '' : undefined}>
                  {p ? (
                    <>
                      <Paper photo={p.photo} density={p.density} thumb />
                      <span data-grade={p.grade}>{p.grade}</span>
                    </>
                  ) : (
                    <i>{k + 1}</i>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </main>
    </div>
  );
}

/** a sheet of photo paper showing a photograph at a given density */
function Paper({ photo, density, thumb }: { photo: Photo; density: number; thumb?: boolean }) {
  const l = look(density);
  return (
    <span className={s.paper} style={{ aspectRatio: `${photo.w} / ${photo.h}` }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={thumb ? `/photos/thumb/${photo.slug}.jpg` : src(photo)} alt="" style={l.photo} draggable={false} />
      <span className={s.white} style={{ opacity: l.paper }} />
    </span>
  );
}

function Result({ print, n, final, onNext }: { print: Print; n: number; final: boolean; onNext: () => void }) {
  const pct = Math.round(print.density * 100);
  const bad = print.grade === 'Muddy' || print.grade === 'Burnt';
  return (
    <section className={s.lights}>
      <p className={s.lightsOn}>Lights on · print {n}</p>
      <div className={s.compare}>
        <figure>
          <Paper photo={print.photo} density={print.density} />
          <figcaption>Your print</figcaption>
        </figure>
        <figure>
          <Paper photo={print.photo} density={1} />
          <figcaption>The proof</figcaption>
        </figure>
      </div>
      <div className={s.verdict}>
        <p className={s.grade} data-grade={print.grade}>
          {print.grade}
          {print.points > 0 && <b>+{print.points.toLocaleString()}</b>}
        </p>
        <p>{NOTES[print.grade]}</p>
        <p className={s.small}>
          {bad && print.grade === 'Burnt' && print.density >= BURNT
            ? 'The paper went fully black before you pulled it.'
            : `You pulled at ${pct}% of the proof’s density${pct === 100 ? '.' : pct < 100 ? ', a touch early.' : ', a touch late.'}`}
        </p>
        <Curve print={print} />
        <button type="button" className={s.action} onClick={onNext} autoFocus>
          {final ? 'Hang the roll to dry' : 'Next sheet'} <kbd>Space</kbd>
        </button>
      </div>
    </section>
  );
}

/** the print's density over time, the proof's density, and where you pulled */
function Curve({ print }: { print: Print }) {
  const W = 260;
  const H = 80;
  const tMax = Math.max(print.curve[print.curve.length - 1]?.[0] ?? 1, print.perfectAt || 0, 1);
  const x = (t: number) => (t / tMax) * W;
  const y = (d: number) => H - (Math.min(d, BURNT) / BURNT) * H;
  const pts = print.curve.map(([t, d]) => `${x(t).toFixed(1)},${y(d).toFixed(1)}`).join(' ');
  const end = print.curve[print.curve.length - 1] ?? [0, 0];
  return (
    <svg className={s.curve} viewBox={`-4 -4 ${W + 8} ${H + 22}`} role="img" aria-label="Density over time">
      <line x1="0" x2={W} y1={y(1)} y2={y(1)} className={s.target} />
      <text x={W} y={y(1) - 4} textAnchor="end" className={s.curveLabel}>
        proof
      </text>
      <polyline points={pts} className={s.line} />
      <circle cx={x(end[0])} cy={y(end[1])} r="4" className={s.dot} />
      <text x="0" y={H + 16} className={s.curveLabel}>
        density over time · ● where you pulled
      </text>
    </svg>
  );
}

function Intro({ best, onStart }: { best: number; onStart: () => void }) {
  return (
    <section className={s.intro}>
      <div>
        <p className={s.kicker}>Under the safelight</p>
        <h2>Develop a roll of my photographs by hand.</h2>
        <p>
          In a darkroom, a print comes up slowly in the developer tray: first nothing, then grey ghosts, then the picture, then too much. You get one chance to
          pull it.
        </p>
        <ol className={s.steps}>
          <li>
            <b>Slide the paper in.</b> The image starts to appear.
          </li>
          <li>
            <b>Watch the proof on the wall.</b> That’s how the print should look.
          </li>
          <li>
            <b>Pull it the moment it matches.</b> Early is muddy and grey; late is burnt black.
          </li>
        </ol>
        <p>
          Eight prints a roll, and the roll fights back: faster developer, a bath that warms up halfway, a rippling tray, a flickering safelight, and for the last
          prints the proof comes down. Perfect and Great pulls in a row build a streak.
        </p>
      </div>
      <div className={s.introSide}>
        <button type="button" className={s.action} onClick={onStart} autoFocus>
          Turn off the lights <kbd>Space</kbd>
        </button>
        <p className={s.small}>Space, or tap the tray, does everything: slide in, pull, next.</p>
        {best > 0 && <p className={s.small}>Your best roll: {best.toLocaleString()}</p>}
      </div>
    </section>
  );
}

function DryingLine({ prints, total, best, record, onAgain }: { prints: Print[]; total: number; best: number; record: boolean; onAgain: () => void }) {
  const perfect = prints.filter((p) => p.grade === 'Perfect').length;
  const keepers = prints.filter((p) => p.grade === 'Perfect' || p.grade === 'Great').length;
  return (
    <section className={s.dry}>
      <div className={s.dryHead}>
        <div>
          <p className={s.kicker}>The roll is drying</p>
          <h2>{total.toLocaleString()} points</h2>
          <p>
            {record ? 'A new best roll. ' : best > 0 ? `Your best: ${best.toLocaleString()}. ` : ''}
            {keepers} keeper{keepers === 1 ? '' : 's'}, {perfect} perfect. Printer’s grade: <b>{rankFor(total)}</b>.
          </p>
        </div>
        <div className={s.dryActions}>
          <button type="button" className={s.action} onClick={onAgain} autoFocus>
            Develop another roll <kbd>Space</kbd>
          </button>
          <Link href="/arcade" className={s.ghost}>
            Back to the arcade
          </Link>
          <Link href="/photography" className={s.ghost}>
            See the real prints →
          </Link>
        </div>
      </div>
      <ul className={s.line2}>
        {prints.map((p, k) => (
          <li key={k} style={{ ['--tilt' as string]: `${((k * 37) % 7) - 3}deg` }}>
            <span className={s.clip} aria-hidden />
            <Paper photo={p.photo} density={p.density} />
            <p>
              <span data-grade={p.grade}>{p.grade}</span> {p.photo.title}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
