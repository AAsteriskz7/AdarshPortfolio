'use client';

/* gc: the terminal's own game. Everything that was on the terminal screen becomes the heap, and you
   steer the garbage collector (a snake) through it. Each character it eats is freed and joins its body.
   The ~ $ prompts are live objects: touch one and it's a use-after-free. Your own tail crashes it too; the edges wrap.
   Characters from commands the visitor typed are worth double. When it ends, the terminal keeps only
   what the collector left behind. */

import { useEffect, useRef, useState } from 'react';
import s from './CommandTerminal.module.css';

/** one character on the heap: kind 0 = garbage, 1 = the visitor's own command (worth 2), 2 = live (deadly) */
export type HeapCell = { ch: string; kind: 0 | 1 | 2 };
export type Heap = (HeapCell | null)[][];
export type GcResult = {
  freed: number;
  left: string;
  reason: string;
  best: number;
  record: boolean;
};

type Dir = { x: number; y: number };
const DIRS: Record<string, Dir> = {
  ArrowUp: { x: 0, y: -1 },
  w: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  s: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  a: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  d: { x: 1, y: 0 },
};
const HEAD: Record<string, string> = {
  '0,-1': '^',
  '0,1': 'v',
  '-1,0': '<',
  '1,0': '>',
};
const DEATHS = {
  self: 'Cycle detected: the collector collected itself.',
  live: 'Use-after-free: that was a live object. (core dumped)',
};

/** turns the terminal's text into a heap that fits `cols` × `rows` cells, keeping the newest lines */
export function buildHeap(blocks: { text: string; kind: 0 | 1 }[], cols: number, rows: number, filler: string[]): Heap {
  const out: Heap = [];
  const push = (line: string, kind: 0 | 1) => {
    for (let i = 0; i < Math.max(1, Math.ceil(line.length / cols)); i++) {
      const part = line.slice(i * cols, (i + 1) * cols);
      const row: Heap[number] = Array(cols).fill(null);
      [...part].forEach((ch, x) => {
        if (ch.trim()) row[x] = { ch, kind };
      });
      out.push(row);
    }
  };
  for (const b of blocks) {
    for (const raw of b.text.replace(/\t/g, '  ').split('\n')) {
      // the prompt in front of a typed command is live; the command itself is the visitor's
      if (b.kind === 1) {
        const line = `~ $ ${raw}`;
        push(line, 1);
        const row = out[out.length - Math.max(1, Math.ceil(line.length / cols))];
        [0, 2].forEach((x) => row[x] && (row[x] = { ...row[x]!, kind: 2 }));
      } else push(raw, 0);
    }
  }
  const heap = out.slice(-(rows - 2));
  while (heap.length < rows) heap.push(Array(cols).fill(null));

  // a sparse screen gets leftovers scattered over the empty space, different every time
  const count = () => heap.flat().filter((c) => c && c.kind !== 2).length;
  const room = cols * (rows - 2);
  const pool = [...filler].sort(() => Math.random() - 0.5);
  const free = (x: number, y: number) => y < 0 || y >= rows || x < 0 || x >= cols || !heap[y][x];
  for (let tries = 0; tries < 400 && count() < room * 0.35 && pool.length; tries++) {
    const word = pool[tries % pool.length].slice(0, cols);
    const y = Math.floor(Math.random() * (rows - 2)); // the bottom rows stay clear for the start
    const x = Math.floor(Math.random() * (cols - word.length + 1));
    let fits = true;
    for (let dx = -1; dx <= word.length && fits; dx++) for (let dy = -1; dy <= 1 && fits; dy++) fits = free(x + dx, y + dy);
    if (!fits) continue;
    [...word].forEach((ch, i) => ch.trim() && (heap[y][x + i] = { ch, kind: 0 }));
    pool.splice(tries % pool.length, 1);
  }
  return heap;
}

const readBest = () => {
  try {
    return Number(localStorage.getItem('gc-best')) || 0;
  } catch {
    return 0;
  }
};

export function GarbageCollector({ heap: start, onExit }: { heap: Heap; onExit: (r: GcResult) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<'ready' | 'play' | 'over'>('ready');
  const [freed, setFreed] = useState(0);
  const [reason, setReason] = useState('');
  const game = useRef({
    heap: start.map((r) => r.slice()),
    snake: [] as { x: number; y: number }[],
    /** the letters along the body, head first; they travel with it */
    body: [] as string[],
    dir: { x: 1, y: 0 } as Dir,
    queue: [] as Dir[],
    freed: 0,
    left: 0,
    over: false,
  });
  const rows = start.length;
  const cols = start[0]?.length ?? 0;

  /* place the collector on the bottom row, clearing a little room for it */
  useEffect(() => {
    const g = game.current;
    const y = rows - 1;
    for (let x = 0; x < Math.min(cols, 10); x++) g.heap[y][x] = null;
    g.snake = [5, 4, 3].map((x) => ({ x, y }));
    g.body = ['', '=', '='];
    g.left = g.heap.flat().filter((c) => c && c.kind !== 2).length;
  }, [rows, cols]);

  /* drawing */
  const draw = () => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d')!;
    const css = getComputedStyle(cv);
    const acc = css.getPropertyValue('--acc').trim() || '#7dffb3';
    const font = `${css.fontSize} ${css.fontFamily}`;
    const dpr = window.devicePixelRatio || 1;
    const w = cv.clientWidth;
    const h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const cw = w / cols;
    const ch = h / rows;
    ctx.font = font;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    const g = game.current;
    g.heap.forEach((row, y) =>
      row.forEach((c, x) => {
        const cx = x * cw + cw / 2;
        const cy = y * ch + ch / 2;
        if (!c) {
          // a faint dot marks each empty cell, so the lanes are easy to read
          ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
          ctx.fillRect(cx - 1, cy - 1, 2, 2);
          return;
        }
        if (c.kind === 2) {
          ctx.fillStyle = '#ff5f57';
          ctx.fillRect(x * cw + 1, y * ch + 2, cw - 2, ch - 4);
          ctx.fillStyle = '#0d0e14';
        } else ctx.fillStyle = c.kind === 1 ? acc : 'rgba(236, 236, 236, 0.88)';
        ctx.fillText(c.ch, cx, cy + 1);
      }),
    );
    g.snake.forEach((p, i) => {
      const head = i === 0;
      ctx.shadowColor = acc;
      ctx.shadowBlur = head ? 14 : 0;
      ctx.fillStyle = head ? '#ffffff' : acc;
      ctx.globalAlpha = head ? 1 : Math.max(0.6, 1 - i * 0.012);
      ctx.fillRect(p.x * cw + 1, p.y * ch + 2, cw - 2, ch - 4);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#0d0e14';
      ctx.fillText(head ? HEAD[`${g.dir.x},${g.dir.y}`] : g.body[i], p.x * cw + cw / 2, p.y * ch + ch / 2 + 1);
    });
    ctx.globalAlpha = 1;
  };

  const finish = (why: string) => {
    const g = game.current;
    g.over = true;
    setReason(why);
    setPhase('over');
  };

  const step = () => {
    const g = game.current;
    if (g.over) return;
    const next = g.queue.shift();
    if (next && !(next.x === -g.dir.x && next.y === -g.dir.y)) g.dir = next;
    const head = g.snake[0];
    // the edges wrap around, like memory addresses
    const x = (head.x + g.dir.x + cols) % cols;
    const y = (head.y + g.dir.y + rows) % rows;
    if (g.snake.slice(0, -1).some((p) => p.x === x && p.y === y)) return finish(DEATHS.self);
    const cell = g.heap[y][x];
    if (cell?.kind === 2) return finish(DEATHS.live);
    g.snake.unshift({ x, y });
    if (cell) {
      // the eaten character joins the body, right behind the head
      g.body.splice(1, 0, cell.ch);
      g.heap[y][x] = null;
      g.freed += cell.kind === 1 ? 2 : 1;
      g.left -= 1;
      setFreed(g.freed);
      if (g.left <= 0) return finish('Heap clean. Nothing left to collect.');
    } else g.snake.pop();
  };

  /* the loop: a little faster as the collector grows */
  useEffect(() => {
    draw();
    if (phase !== 'play') return;
    let raf = 0;
    let last = performance.now();
    const tick = (t: number) => {
      const g = game.current;
      const every = Math.max(80, 160 - g.snake.length * 0.8);
      // catch up on missed steps (slow frames), but never more than a few at once
      if (t - last > every * 4) last = t - every;
      if (t - last >= every) {
        while (t - last >= every && !g.over) {
          last += every;
          step();
        }
        draw();
      }
      if (!g.over) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const exit = () => {
    const g = game.current;
    const best = readBest();
    const record = g.freed > best;
    try {
      if (record) localStorage.setItem('gc-best', String(g.freed));
    } catch {}
    const left = g.heap
      .map((r) =>
        r
          .map((c) => c?.ch ?? ' ')
          .join('')
          .trimEnd(),
      )
      .join('\n')
      .replace(/^\n+|\n+$/g, '');
    onExit({
      freed: g.freed,
      left,
      reason: g.over ? reason : 'Stopped by the user.',
      best: Math.max(best, g.freed),
      record,
    });
  };

  const turn = (d: Dir) => {
    const g = game.current;
    if (phase === 'ready') setPhase('play');
    if (phase === 'over') return;
    const lastDir = g.queue[g.queue.length - 1] ?? g.dir;
    if ((d.x !== lastDir.x || d.y !== lastDir.y) && g.queue.length < 3) g.queue.push(d);
  };

  /* keys: arrows / WASD to steer, Esc or q to stop, Enter to go back after a crash */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (DIRS[k]) {
        e.preventDefault();
        turn(DIRS[k]);
      } else if (k === 'Escape' || k === 'q' || (phase === 'over' && (k === 'Enter' || k === ' '))) {
        e.preventDefault();
        e.stopPropagation();
        exit();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  /* swipes anywhere on the screen steer it on a phone; one long drag can make several turns */
  useEffect(() => {
    let from: { x: number; y: number } | null = null;
    const start = (e: TouchEvent) => {
      if ((e.target as Element).closest('button')) return;
      from = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };
    const move = (e: TouchEvent) => {
      if (!from) return;
      e.preventDefault(); // no page scroll or pull-to-refresh while steering
      const t = e.touches[0];
      const dx = t.clientX - from.x;
      const dy = t.clientY - from.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
      turn(Math.abs(dx) > Math.abs(dy) ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) });
      from = { x: t.clientX, y: t.clientY };
    };
    const end = () => (from = null);
    document.addEventListener('touchstart', start, { passive: true });
    document.addEventListener('touchmove', move, { passive: false });
    document.addEventListener('touchend', end);
    return () => {
      document.removeEventListener('touchstart', start);
      document.removeEventListener('touchmove', move);
      document.removeEventListener('touchend', end);
    };
  });

  useEffect(() => {
    const onResize = () => draw();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  });

  return (
    <div ref={wrapRef} className={s.gc}>
      <div className={s.gcHud}>
        <span>
          gc · freed <b>{freed}</b> B
        </span>
        <span className={s.gcLegend}>
          <i className={s.gcYours}>your commands ×2</i> <i className={s.gcLive}>~ $ live</i>
        </span>
      </div>
      <div className={s.gcField} style={{ ['--gc-h' as string]: `${rows * 24}px` }}>
        <canvas ref={canvasRef} className={s.gcCanvas} aria-label="Garbage collector game board" />
        {phase === 'ready' && (
          <div className={s.gcCard}>
            <p className={s.gcTitle}>gc — the garbage collector</p>
            <p>Everything on your screen is garbage now. Eat it to free memory.</p>
            <p>
              Don’t touch the <span className={s.gcLive}>~ $</span> prompts (they’re still in use) or your own tail. The edges wrap around.
            </p>
            <p className={s.dim}>Arrow keys or WASD to start, or swipe anywhere on a phone · Esc to stop</p>
          </div>
        )}
        {phase === 'over' && (
          <div className={s.gcCard}>
            <p className={`${s.gcTitle} ${reason.startsWith('Heap clean') ? '' : s.err}`}>{reason}</p>
            <p>
              Freed <b>{freed}</b> bytes
              {freed > readBest() ? ' — a new record.' : '.'}
            </p>
            <button type="button" className={s.gcBtn} onClick={exit}>
              Back to the terminal ↵
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
