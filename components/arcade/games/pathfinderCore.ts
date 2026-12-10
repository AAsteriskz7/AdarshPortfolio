/* Pathfinder's rules, with no React in them: the levels, the grid, and the bots' search algorithms.
   The grid is always stored in landscape terms (COLS × ROWS); on a phone it is only drawn rotated. */

export const COLS = 17;
export const ROWS = 11;
export const EMPTY = 0;
export const WALL = 1;
export const ROCK = 2; // fixed, part of the level
export const MUD = 3; // costs MUD_COST to step into (Dijkstra levels)
export const MUD_COST = 5;

export type Algo = 'bfs' | 'greedy' | 'dijkstra' | 'astar-key' | 'astar-diag' | 'dfs';
export type Pt = [number, number];

export interface Level {
  name: string;
  algo: Algo;
  bot: string; // the algorithm's name, as shown
  how: string; // one line on how the bot thinks, which is the hint for how to beat it
  walls: number;
  mud: number;
  start: Pt;
  goal: Pt;
  key?: Pt;
  rocks: Pt[];
  /** route lengths for one, two and three stars */
  stars: [number, number, number];
}

const line = (c0: number, r0: number, c1: number, r1: number): Pt[] => {
  const out: Pt[] = [];
  for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) out.push([c, r]);
  return out;
};

export const LEVELS: Level[] = [
  {
    name: 'Breadth-first',
    algo: 'bfs',
    bot: 'BFS',
    how: 'Floods outward evenly and always finds the shortest route. Make the shortest route long.',
    walls: 26,
    mud: 0,
    start: [1, 5],
    goal: [15, 5],
    rocks: [],
    stars: [28, 40, 50],
  },
  {
    name: 'Greedy',
    algo: 'greedy',
    bot: 'Greedy best-first',
    how: 'Always steps toward wherever looks closest to the goal. It never looks back. Bait it into a dead end.',
    walls: 22,
    mud: 0,
    start: [1, 5],
    goal: [15, 5],
    rocks: [...line(8, 0, 8, 2), ...line(8, 8, 8, 10)],
    stars: [32, 46, 60],
  },
  {
    name: 'Weighted',
    algo: 'dijkstra',
    bot: 'Dijkstra',
    how: `Counts cost, not steps. Mud costs ${MUD_COST} to cross, so it will walk around it if it's cheaper. Use both.`,
    walls: 18,
    mud: 14,
    start: [1, 1],
    goal: [15, 9],
    rocks: [...line(5, 3, 5, 7), ...line(11, 3, 11, 7)],
    stars: [50, 75, 100],
  },
  {
    name: 'Fetch the key',
    algo: 'astar-key',
    bot: 'A* (twice)',
    how: 'Has to grab the key before the goal, taking the shortest route each time. Stretch both legs.',
    walls: 24,
    mud: 0,
    start: [1, 9],
    goal: [15, 9],
    key: [8, 1],
    rocks: [],
    stars: [56, 80, 100],
  },
  {
    name: 'Eight ways',
    algo: 'astar-diag',
    bot: 'A* with diagonals',
    how: 'Moves diagonally too, so a gap in a corner is enough. It can’t squeeze between two diagonal walls.',
    walls: 30,
    mud: 0,
    start: [1, 1],
    goal: [15, 9],
    rocks: [],
    stars: [26, 38, 50],
  },
  {
    name: 'Depth-first',
    algo: 'dfs',
    bot: 'DFS',
    how: 'Tries right, then down, then left, then up, and commits to the first way that works. Its route is whatever it stumbles into.',
    walls: 20,
    mud: 0,
    start: [1, 5],
    goal: [15, 5],
    rocks: [],
    stars: [80, 125, 170],
  },
];

export const idx = (c: number, r: number) => r * COLS + c;
export const col = (i: number) => i % COLS;
export const row = (i: number) => Math.floor(i / COLS);

export function blankGrid(lv: Level): Uint8Array {
  const g = new Uint8Array(COLS * ROWS);
  for (const [c, r] of lv.rocks) g[idx(c, r)] = ROCK;
  return g;
}

const D4: Pt[] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
const D8: Pt[] = [...D4, [1, 1], [-1, 1], [-1, -1], [1, -1]];

const solid = (g: Uint8Array, c: number, r: number) => c < 0 || r < 0 || c >= COLS || r >= ROWS || g[idx(c, r)] === WALL || g[idx(c, r)] === ROCK;

/** the cells reachable from i, in the bot's fixed order; diagonals can't cut a corner */
function neighbours(g: Uint8Array, i: number, diag: boolean): number[] {
  const c = col(i);
  const r = row(i);
  const out: number[] = [];
  for (const [dc, dr] of diag ? D8 : D4) {
    const nc = c + dc;
    const nr = r + dr;
    if (solid(g, nc, nr)) continue;
    if (dc && dr && (solid(g, c + dc, r) || solid(g, c, r + dr))) continue;
    out.push(idx(nc, nr));
  }
  return out;
}

const stepCost = (g: Uint8Array, to: number, weighted: boolean) => (weighted && g[to] === MUD ? MUD_COST : 1);

export interface Search {
  /** cells in the order the bot looked at them */
  order: number[];
  /** the route, start to goal (a key level's two legs joined) */
  path: number[];
  /** the route's length, or its cost on a weighted level */
  cost: number;
}

/** a tiny binary heap keyed by [priority, insertion order], so ties break the same way every time */
class Heap {
  private a: [number, number, number][] = [];
  private n = 0;
  get size() {
    return this.a.length;
  }
  push(item: number, p: number) {
    const a = this.a;
    a.push([p, this.n++, item]);
    let i = a.length - 1;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (this.less(a[i], a[up])) {
        [a[i], a[up]] = [a[up], a[i]];
        i = up;
      } else break;
    }
  }
  pop(): number {
    const a = this.a;
    const top = a[0];
    const last = a.pop()!;
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && this.less(a[l], a[m])) m = l;
        if (r < a.length && this.less(a[r], a[m])) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m], a[i]];
        i = m;
      }
    }
    return top[2];
  }
  private less(x: [number, number, number], y: [number, number, number]) {
    return x[0] < y[0] || (x[0] === y[0] && x[1] < y[1]);
  }
}

const back = (parent: Int32Array, from: number, to: number) => {
  const path = [to];
  while (path[path.length - 1] !== from) path.push(parent[path[path.length - 1]]);
  return path.reverse();
};

/** best-first search: Dijkstra (h = 0), A* (h = distance) or greedy (only h) */
function bestFirst(g: Uint8Array, s: number, t: number, mode: 'dijkstra' | 'astar' | 'greedy', diag: boolean, weighted: boolean): Search | null {
  const tc = col(t);
  const tr = row(t);
  const h = (i: number) => {
    const dc = Math.abs(col(i) - tc);
    const dr = Math.abs(row(i) - tr);
    return diag ? Math.max(dc, dr) : dc + dr;
  };
  const dist = new Float64Array(g.length).fill(Infinity);
  const parent = new Int32Array(g.length).fill(-1);
  const closed = new Uint8Array(g.length);
  const order: number[] = [];
  const heap = new Heap();
  dist[s] = 0;
  heap.push(s, mode === 'dijkstra' ? 0 : h(s));
  while (heap.size) {
    const i = heap.pop();
    if (closed[i]) continue;
    closed[i] = 1;
    order.push(i);
    if (i === t) {
      const path = back(parent, s, t);
      return { order, path, cost: dist[t] };
    }
    for (const n of neighbours(g, i, diag)) {
      if (closed[n]) continue;
      const d = dist[i] + stepCost(g, n, weighted);
      if (mode === 'greedy') {
        if (parent[n] !== -1 || n === s) continue; // greedy keeps the first way it found
        dist[n] = d;
        parent[n] = i;
        heap.push(n, h(n));
      } else if (d < dist[n]) {
        dist[n] = d;
        parent[n] = i;
        heap.push(n, mode === 'dijkstra' ? d : d + h(n));
      }
    }
  }
  return null;
}

function bfs(g: Uint8Array, s: number, t: number): Search | null {
  const parent = new Int32Array(g.length).fill(-1);
  const seen = new Uint8Array(g.length);
  const order: number[] = [];
  const q = [s];
  seen[s] = 1;
  for (let k = 0; k < q.length; k++) {
    const i = q[k];
    order.push(i);
    if (i === t) {
      const path = back(parent, s, t);
      return { order, path, cost: path.length - 1 };
    }
    for (const n of neighbours(g, i, false)) {
      if (seen[n]) continue;
      seen[n] = 1;
      parent[n] = i;
      q.push(n);
    }
  }
  return null;
}

function dfs(g: Uint8Array, s: number, t: number): Search | null {
  const seen = new Uint8Array(g.length);
  const order: number[] = [s];
  const stack: { i: number; k: number; ns: number[] }[] = [{ i: s, k: 0, ns: neighbours(g, s, false) }];
  seen[s] = 1;
  while (stack.length) {
    const top = stack[stack.length - 1];
    if (top.i === t) {
      const path = stack.map((f) => f.i);
      return { order, path, cost: path.length - 1 };
    }
    if (top.k >= top.ns.length) {
      stack.pop();
      continue;
    }
    const n = top.ns[top.k++];
    if (seen[n]) continue;
    seen[n] = 1;
    order.push(n);
    stack.push({ i: n, k: 0, ns: neighbours(g, n, false) });
  }
  return null;
}

/** what this level's bot does on this grid; null if it can't reach the goal */
export function solve(lv: Level, g: Uint8Array): Search | null {
  const s = idx(...lv.start);
  const t = idx(...lv.goal);
  switch (lv.algo) {
    case 'bfs':
      return bfs(g, s, t);
    case 'dfs':
      return dfs(g, s, t);
    case 'greedy':
      return bestFirst(g, s, t, 'greedy', false, false);
    case 'dijkstra':
      return bestFirst(g, s, t, 'dijkstra', false, true);
    case 'astar-diag':
      return bestFirst(g, s, t, 'astar', true, false);
    case 'astar-key': {
      const k = idx(...lv.key!);
      const a = bestFirst(g, s, k, 'astar', false, false);
      const b = a && bestFirst(g, k, t, 'astar', false, false);
      if (!a || !b) return null;
      return { order: [...a.order, ...b.order], path: [...a.path, ...b.path.slice(1)], cost: a.cost + b.cost };
    }
  }
}

/** which cells the player may not build on */
export function reserved(lv: Level, i: number) {
  return i === idx(...lv.start) || i === idx(...lv.goal) || (!!lv.key && i === idx(...lv.key));
}

export function starsFor(lv: Level, cost: number) {
  return lv.stars.filter((n) => cost >= n).length;
}
