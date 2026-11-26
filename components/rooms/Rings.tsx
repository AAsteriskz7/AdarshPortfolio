'use client';

/* The lines around the Overdrive knot. Several styles to compare; preview with ?rings=<id>
   (the picker reloads the page because the 3D scene is built once). */

import * as THREE from 'three';

export type RingsId = 'classic' | 'comets' | 'fade' | 'dashed' | 'halo' | 'none';

export const RINGS_OPTIONS: { id: RingsId; label: string; note: string }[] = [
  { id: 'classic', label: 'Current · Four hoops', note: 'Solid thin rings in cream, green and blue.' },
  { id: 'comets', label: '1 · Orbits with comets (chosen)', note: 'Green, purple and blue orbits, each with a glowing comet and tail.' },
  { id: 'fade', label: '2 · Fading arcs', note: 'Each ring glows brightest at one point and fades to nothing around its length.' },
  { id: 'dashed', label: '3 · Dashed trajectories', note: 'Dotted orbit lines, like flight paths on a radar.' },
  { id: 'halo', label: '4 · Single halo', note: 'One soft glowing ring behind the knot, like an eclipse.' },
  { id: 'none', label: '5 · No lines', note: 'Just the knot and the dot field.' },
];

const GREEN = 0x7dffb3;
const BLUE = 0x6e8bff;
const VIOLET = 0xa78bfa;
const PURPLE = 0xb26bff; // distinct from blue on the dark ground
const CREAM = 0xf1f0ea;
const BG = new THREE.Color(0x08090d);

export function readRingsVariant(): RingsId {
  const q = new URLSearchParams(window.location.search).get('rings') as RingsId | null;
  return q && RINGS_OPTIONS.some((o) => o.id === q) ? q : 'comets';
}

const tilt = (o: THREE.Object3D, i: number) => {
  o.rotation.x = Math.PI * 0.32 + i * 0.35;
  o.rotation.y = i * 0.42;
};

/** Points around a circle of radius r in the XY plane. */
const circle = (r: number, n = 240) => Array.from({ length: n + 1 }, (_, k) => new THREE.Vector3(Math.cos((k / n) * Math.PI * 2) * r, Math.sin((k / n) * Math.PI * 2) * r, 0));

export function buildRings(variant: RingsId): { group: THREE.Group; update: (t: number) => void; dispose: () => void } {
  const group = new THREE.Group();
  const disp: { dispose: () => void }[] = [];
  let update: (t: number) => void = () => {};
  const COLORS = [CREAM, GREEN, VIOLET, BLUE];

  if (variant === 'classic') {
    for (let i = 0; i < 4; i++) {
      const g = new THREE.TorusGeometry(4.4 + i * 0.95, 0.018, 12, 120);
      const m = new THREE.MeshBasicMaterial({ color: i === 1 ? GREEN : i === 3 ? BLUE : CREAM, transparent: true, opacity: i === 1 || i === 3 ? 0.55 : 0.18 });
      const ring = new THREE.Mesh(g, m);
      tilt(ring, i);
      group.add(ring);
      disp.push(g, m);
    }
  }

  if (variant === 'comets') {
    const comets: { head: THREE.Mesh; tail: THREE.Line; r: number; speed: number; phase: number; pos: Float32Array }[] = [];
    const ORBIT = [GREEN, PURPLE, BLUE];
    for (let i = 0; i < ORBIT.length; i++) {
      const r = 4.5 + i * 1.15;
      const holder = new THREE.Group();
      tilt(holder, i);
      const pathG = new THREE.BufferGeometry().setFromPoints(circle(r));
      const pathM = new THREE.LineBasicMaterial({ color: ORBIT[i], transparent: true, opacity: 0.12 });
      holder.add(new THREE.Line(pathG, pathM));
      const headG = new THREE.SphereGeometry(0.07, 12, 12);
      const headM = new THREE.MeshBasicMaterial({ color: ORBIT[i] });
      const head = new THREE.Mesh(headG, headM);
      holder.add(head);
      // tail: 40 points behind the head, fading to the background colour
      const N = 40;
      const pos = new Float32Array(N * 3);
      const col = new Float32Array(N * 3);
      const c = new THREE.Color(ORBIT[i]);
      for (let k = 0; k < N; k++) {
        const mix = c.clone().lerp(BG, k / N);
        col.set([mix.r, mix.g, mix.b], k * 3);
      }
      const tailG = new THREE.BufferGeometry();
      tailG.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      tailG.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const tailM = new THREE.LineBasicMaterial({ vertexColors: true });
      const tail = new THREE.Line(tailG, tailM);
      holder.add(tail);
      group.add(holder);
      comets.push({ head, tail, r, speed: 0.34 - i * 0.06, phase: i * 2.1, pos });
      disp.push(pathG, pathM, headG, headM, tailG, tailM);
    }
    update = (t) => {
      for (const cm of comets) {
        const a = t * cm.speed + cm.phase;
        cm.head.position.set(Math.cos(a) * cm.r, Math.sin(a) * cm.r, 0);
        for (let k = 0; k < 40; k++) {
          const b = a - k * 0.025;
          cm.pos.set([Math.cos(b) * cm.r, Math.sin(b) * cm.r, 0], k * 3);
        }
        cm.tail.geometry.attributes.position.needsUpdate = true;
      }
    };
  }

  if (variant === 'fade') {
    for (let i = 0; i < 4; i++) {
      const r = 4.4 + i * 0.95;
      const pts = circle(r);
      const g = new THREE.BufferGeometry().setFromPoints(pts);
      const col = new Float32Array(pts.length * 3);
      const c = new THREE.Color(COLORS[i]);
      pts.forEach((_, k) => {
        // brightest at one point, fading away around the circle
        const u = k / (pts.length - 1);
        const f = Math.pow(Math.max(0, Math.cos((u - 0.25) * Math.PI * 2)), 3);
        const mix = BG.clone().lerp(c, f * 0.9);
        col.set([mix.r, mix.g, mix.b], k * 3);
      });
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const m = new THREE.LineBasicMaterial({ vertexColors: true });
      const line = new THREE.Line(g, m);
      const holder = new THREE.Group();
      tilt(holder, i);
      holder.add(line);
      group.add(holder);
      disp.push(g, m);
    }
    const holders = group.children;
    update = (t) => holders.forEach((h, i) => (h.children[0].rotation.z = t * (0.18 + i * 0.05)));
  }

  if (variant === 'dashed') {
    for (let i = 0; i < 4; i++) {
      const g = new THREE.BufferGeometry().setFromPoints(circle(4.4 + i * 0.95, 360));
      const m = new THREE.LineDashedMaterial({ color: COLORS[i], dashSize: 0.12, gapSize: 0.18, transparent: true, opacity: i % 2 ? 0.55 : 0.3 });
      const line = new THREE.Line(g, m);
      line.computeLineDistances();
      const holder = new THREE.Group();
      tilt(holder, i);
      holder.add(line);
      group.add(holder);
      disp.push(g, m);
    }
    const holders = group.children;
    update = (t) => holders.forEach((h, i) => (h.children[0].rotation.z = t * (i % 2 ? 0.12 : -0.09)));
  }

  if (variant === 'halo') {
    const layers: [number, number, number][] = [
      [0.02, 0.85, GREEN],
      [0.09, 0.12, GREEN],
      [0.28, 0.04, BLUE],
    ];
    for (const [tube, opacity, color] of layers) {
      const g = new THREE.TorusGeometry(5.2, tube, 16, 200);
      const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
      const ring = new THREE.Mesh(g, m);
      ring.rotation.x = 0.12;
      group.add(ring);
      disp.push(g, m);
    }
    group.position.z = -1.5;
  }

  return { group, update: (t) => update(t), dispose: () => disp.forEach((d) => d.dispose()) };
}

export function RingsPicker({ current }: { current: RingsId }) {
  return (
    <nav
      aria-label="Ring style options"
      style={{ position: 'fixed', left: 16, top: 80, zIndex: 250, display: 'grid', gap: 4, width: 270, padding: 8, borderRadius: 14, background: 'rgba(14,13,18,.92)', border: '1px solid rgba(255,255,255,.08)', color: '#f1f0ea', font: '500 13px/1.3 var(--font-geist-sans), system-ui' }}
    >
      <span style={{ padding: '4px 8px', opacity: 0.6 }}>Lines around the knot · preview</span>
      {RINGS_OPTIONS.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={current === o.id}
          onClick={() => {
            const url = new URL(window.location.href);
            url.searchParams.set('rings', o.id);
            window.location.href = url.toString();
          }}
          style={{ all: 'unset', cursor: 'pointer', padding: '8px 10px', borderRadius: 10, background: current === o.id ? 'rgba(125,255,179,.14)' : 'transparent', outline: current === o.id ? '1px solid rgba(125,255,179,.5)' : 'none' }}
        >
          <b style={{ display: 'block', fontWeight: 600 }}>{o.label}</b>
          {current === o.id && <span style={{ display: 'block', marginTop: 2, opacity: 0.7 }}>{o.note}</span>}
        </button>
      ))}
    </nav>
  );
}
