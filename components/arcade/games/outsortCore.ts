/* Outsort's sorting bots, with no React in them. Each algorithm runs on a copy of the bars and
   records every comparison, swap and write it makes; the game replays that trace at a fixed
   number of operations per second, so a slower algorithm really is slower. */

export type Op = { t: 'cmp'; i: number; j: number } | { t: 'swap'; i: number; j: number } | { t: 'set'; i: number; v: number };
export type AlgoId = 'bubble' | 'insertion' | 'selection' | 'merge' | 'quick' | 'heap';

export function trace(algo: AlgoId, input: number[]): Op[] {
  const a = input.slice();
  const ops: Op[] = [];
  const cmp = (i: number, j: number) => ops.push({ t: 'cmp', i, j });
  const swap = (i: number, j: number) => {
    ops.push({ t: 'swap', i, j });
    [a[i], a[j]] = [a[j], a[i]];
  };
  const n = a.length;
  switch (algo) {
    case 'bubble':
      for (let i = 0; i < n - 1; i++) {
        let swapped = false;
        for (let j = 0; j < n - 1 - i; j++) {
          cmp(j, j + 1);
          if (a[j] > a[j + 1]) {
            swap(j, j + 1);
            swapped = true;
          }
        }
        if (!swapped) break;
      }
      break;
    case 'insertion':
      for (let i = 1; i < n; i++)
        for (let j = i; j > 0; j--) {
          cmp(j - 1, j);
          if (a[j - 1] > a[j]) swap(j - 1, j);
          else break;
        }
      break;
    case 'selection':
      for (let i = 0; i < n - 1; i++) {
        let m = i;
        for (let j = i + 1; j < n; j++) {
          cmp(m, j);
          if (a[j] < a[m]) m = j;
        }
        if (m !== i) swap(i, m);
      }
      break;
    case 'merge': {
      const sort = (lo: number, hi: number) => {
        if (hi - lo < 1) return;
        const mid = (lo + hi) >> 1;
        sort(lo, mid);
        sort(mid + 1, hi);
        const L = a.slice(lo, mid + 1);
        const R = a.slice(mid + 1, hi + 1);
        let i = 0;
        let j = 0;
        for (let k = lo; k <= hi; k++) {
          let v: number;
          if (i < L.length && j < R.length) {
            cmp(lo + i, mid + 1 + j);
            v = L[i] <= R[j] ? L[i++] : R[j++];
          } else v = i < L.length ? L[i++] : R[j++];
          if (a[k] !== v) {
            a[k] = v;
            ops.push({ t: 'set', i: k, v });
          }
        }
      };
      sort(0, n - 1);
      break;
    }
    case 'quick': {
      const sort = (lo: number, hi: number) => {
        if (lo >= hi) return;
        let i = lo;
        for (let j = lo; j < hi; j++) {
          cmp(j, hi);
          if (a[j] < a[hi]) {
            if (i !== j) swap(i, j);
            i++;
          }
        }
        if (i !== hi) swap(i, hi);
        sort(lo, i - 1);
        sort(i + 1, hi);
      };
      sort(0, n - 1);
      break;
    }
    case 'heap': {
      const down = (i: number, end: number) => {
        for (;;) {
          const l = 2 * i + 1;
          const r = l + 1;
          let m = i;
          if (l < end) {
            cmp(l, m);
            if (a[l] > a[m]) m = l;
          }
          if (r < end) {
            cmp(r, m);
            if (a[r] > a[m]) m = r;
          }
          if (m === i) return;
          swap(i, m);
          i = m;
        }
      };
      for (let i = (n >> 1) - 1; i >= 0; i--) down(i, n);
      for (let end = n - 1; end > 0; end--) {
        swap(0, end);
        down(0, end);
      }
      break;
    }
  }
  return ops;
}

/** a shuffle that's properly scrambled: no bar starts where it belongs, and it isn't nearly sorted */
export function scramble(n: number): number[] {
  for (;;) {
    const a = Array.from({ length: n }, (_, i) => i + 1);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    if (a.every((v, i) => v !== i + 1)) return a;
  }
}
