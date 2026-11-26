'use client';

/* Overdrive — the dark, kinetic world. Ported from Adarsh's starter (7 "acts",
   Three.js chrome sculpture, procedural canvases, one rAF choreography loop)
   with real content, the purple/blue/green palette, and fixes noted inline. */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import * as THREE from 'three';
import { awards, profile, projects } from '@/data/profile';
import type { Project } from '@/data/types';
import { byTier, formatMonth, upToTier } from '@/lib/content';
import s from './Overdrive.module.css';

/* ------------------------------------------------------------------ */
/* Content                                                             */
/* ------------------------------------------------------------------ */

type Art = 'monolith' | 'moire' | 'contours' | 'mercury' | 'kinetic-type' | 'prism';
const ARTS: Art[] = ['monolith', 'moire', 'contours', 'mercury', 'kinetic-type', 'prism'];
const ACC = '125,255,179'; // acid green
const ACC2 = '110,139,255'; // electric blue
const ACC3 = '167,139,250'; // violet

const flagships = byTier(upToTier(projects, 1));
const corridor = flagships.slice(0, 5);
const reel = byTier(projects.filter((p) => p.tier === 2)).slice(0, 5);
const ticks = projects.filter((p) => p.date).map((p) => p.date!.replace('-', '.'));
const awardFor = (id: string) => awards.find((a) => a.project === id);
const pad2 = (n: number) => String(n).padStart(2, '0');
const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

/** Projects with a Blueprint case study at /work/[id]. */
const CASE_STUDIES = ['autotrade-v4'];

const CHAPTERS = ['I. Aperture', 'II. Practice', 'III. Corridor', 'IV. Counterflow', 'V. Reel', 'VI. Anatomy', 'VII. Contact'];

/* ------------------------------------------------------------------ */
/* Procedural art (canvas 2D), recoloured to the Overdrive palette     */
/* ------------------------------------------------------------------ */

function renderArt(ctx: CanvasRenderingContext2D, w: number, h: number, type: Art, t: number, vel: number) {
  if (type === 'monolith') {
    ctx.fillStyle = '#0C0D12';
    ctx.fillRect(0, 0, w, h);
    const shift = Math.sin(t * 0.45) * 28 + vel * 0.8;
    const grad = ctx.createLinearGradient(w * 0.1 + shift, 0, w * 0.85 + shift, h);
    grad.addColorStop(0, 'rgba(241,240,234,0.26)');
    grad.addColorStop(0.5, `rgba(${ACC3},0.26)`);
    grad.addColorStop(1, 'rgba(8,9,13,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(w * 0.2 + shift, 0);
    ctx.lineTo(w * 0.72 + shift, 0);
    ctx.lineTo(w * 0.98 + shift, h);
    ctx.lineTo(w * 0.42 + shift, h);
    ctx.closePath();
    ctx.fill();
    const cols = 14;
    const step = w / cols;
    for (let i = 0; i < cols; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(8,9,13,0.58)' : 'rgba(241,240,234,0.06)';
      ctx.fillRect(i * step, h * 0.12, step * 0.52, h * 0.76);
    }
    ctx.beginPath();
    ctx.arc(w * 0.5 + shift * 0.25, h * 0.48, Math.min(w, h) * 0.17, 0, Math.PI * 2);
    ctx.fillStyle = `rgb(${ACC})`;
    ctx.fill();
  } else if (type === 'moire') {
    ctx.fillStyle = '#0A0B10';
    ctx.fillRect(0, 0, w, h);
    const cx1 = w * 0.5 + Math.cos(t * 0.55) * w * 0.14;
    const cy1 = h * 0.5 + Math.sin(t * 0.4) * h * 0.1;
    const cx2 = w * 0.5 - Math.cos(t * 0.55) * w * 0.14 + vel * 0.6;
    const cy2 = h * 0.5 - Math.sin(t * 0.4) * h * 0.1;
    const maxR = Math.max(w, h) * 0.85;
    ctx.lineWidth = 1;
    for (let r = 8; r < maxR; r += 8.5) {
      ctx.strokeStyle = 'rgba(241,240,234,0.3)';
      ctx.beginPath();
      ctx.arc(cx1, cy1, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = r % 34 < 8.5 ? `rgba(${ACC2},0.75)` : 'rgba(241,240,234,0.2)';
      ctx.beginPath();
      ctx.arc(cx2, cy2, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (type === 'contours') {
    ctx.fillStyle = '#101218';
    ctx.fillRect(0, 0, w, h);
    const lines = 22;
    for (let i = 0; i < lines; i++) {
      const ratio = i / lines;
      const yBase = h * (0.1 + ratio * 0.82);
      ctx.beginPath();
      for (let x = 0; x <= w; x += 12) {
        const y = yBase + Math.sin(x * 0.014 + t * 0.5 + i * 0.35) * 18 + Math.cos(x * 0.028 - i * 0.5 + vel * 0.03) * 11;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = i === 10 ? `rgb(${ACC})` : `rgba(241,240,234,${0.14 + ratio * 0.4})`;
      ctx.lineWidth = i === 10 ? 1.8 : 1;
      ctx.stroke();
    }
  } else if (type === 'mercury') {
    ctx.fillStyle = '#09090C';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) {
      const p = i / 16;
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, 'rgba(241,240,234,0.05)');
      grad.addColorStop(0.5, i % 5 === 0 ? `rgba(${ACC3},0.8)` : 'rgba(241,240,234,0.5)');
      grad.addColorStop(1, `rgba(${ACC2},0.1)`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.5 + Math.sin(p * Math.PI) * 5;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 10) {
        const wave = Math.sin(x * 0.015 + t * 0.85 + p * 3.2) * (h * 0.16) + Math.cos(x * 0.008 - t * 0.5 + vel * 0.04) * (h * 0.12);
        const y = h * 0.5 + wave + (p - 0.5) * h * 0.4;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (type === 'kinetic-type') {
    ctx.fillStyle = '#E8E7E0';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(8,9,13,0.14)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += w / 6) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += h / 6) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    const slide = Math.sin(t * 0.7) * (w * 0.08) + vel * 0.5;
    ctx.fillStyle = '#08090D';
    ctx.fillRect(w * 0.12 + slide, h * 0.16, w * 0.42, h * 0.34);
    ctx.fillStyle = '#3B2FC9';
    ctx.beginPath();
    ctx.arc(w * 0.68 - slide * 0.8, h * 0.58, Math.min(w, h) * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgb(${ACC})`;
    ctx.font = `700 ${Math.round(Math.min(w, h) * 0.18)}px ${getComputedStyle(ctx.canvas).getPropertyValue('--font-syne') || 'sans-serif'}, sans-serif`;
    ctx.fillText('AS-26', w * 0.16 + slide, h * 0.39);
  } else {
    ctx.fillStyle = '#0B0B0E';
    ctx.fillRect(0, 0, w, h);
    const bars = 18;
    const bw = w / bars;
    for (let i = 0; i < bars; i++) {
      const phase = Math.sin(t * 0.9 + i * 0.45 + vel * 0.03);
      const barH = h * (0.38 + (phase * 0.5 + 0.5) * 0.5);
      const y = (h - barH) * 0.5;
      const g = ctx.createLinearGradient(0, y, 0, y + barH);
      const c = i === 7 ? ACC : i === 11 ? ACC2 : '241,240,234';
      const peak = i === 7 || i === 11 ? 0.92 : 0.5;
      g.addColorStop(0, `rgba(${c},0.03)`);
      g.addColorStop(0.5, `rgba(${c},${peak})`);
      g.addColorStop(1, `rgba(${c},0.03)`);
      ctx.fillStyle = g;
      ctx.fillRect(i * bw + 2, y, bw - 4, barH);
    }
  }
}

const ArtCanvas = ({ art }: { art: Art }) => <canvas className="art-canvas block h-full w-full" data-art={art} />;

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

export function Overdrive() {
  const root = useRef<HTMLDivElement>(null);
  const multRef = useRef(1);
  const [insane, setInsane] = useState(false);
  const [open, setOpen] = useState<Project | null>(null);
  const [drawerIn, setDrawerIn] = useState(false);
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([]);

  const toast = useCallback((text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2800);
  }, []);

  const openCase = (p: Project) => {
    setOpen(p);
    requestAnimationFrame(() => requestAnimationFrame(() => setDrawerIn(true)));
  };
  const closeCase = useCallback(() => {
    setDrawerIn(false);
    setTimeout(() => setOpen(null), 300);
  }, []);

  const toggleInsane = () => {
    const next = !insane;
    setInsane(next);
    multRef.current = next ? 1.95 : 1;
    toast(next ? '2.0× physics engaged' : '1.0× calibrated physics');
  };

  // Cursor label + click for every project card
  const cursor = useRef<{ dot: HTMLElement | null; label: HTMLElement | null }>({ dot: null, label: null });
  const card = (p: Project) => ({
    onClick: () => openCase(p),
    onMouseEnter: () => {
      if (cursor.current.label) cursor.current.label.style.opacity = '1';
      if (cursor.current.dot) cursor.current.dot.style.opacity = '0';
    },
    onMouseLeave: () => {
      if (cursor.current.label) cursor.current.label.style.opacity = '0';
      if (cursor.current.dot) cursor.current.dot.style.opacity = '1';
    },
    role: 'button' as const,
    tabIndex: 0,
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openCase(p);
      }
    },
    'aria-label': `Open ${p.title}`,
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeCase();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closeCase]);

  /* ------------------------------ engine ------------------------------ */
  useEffect(() => {
    const el = root.current!;
    const $ = (id: string) => el.querySelector<HTMLElement>(`#${id}`);
    const $$ = (sel: string) => Array.from(el.querySelectorAll<HTMLElement>(sel));
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b);

    const st = {
      target: window.scrollY,
      smooth: window.scrollY,
      last: window.scrollY,
      vel: 0,
      smoothVel: 0,
      progress: 0,
      mx: 0,
      my: 0,
      smx: 0,
      smy: 0,
      rawX: window.innerWidth / 2,
      rawY: window.innerHeight / 2,
      dotX: window.innerWidth / 2,
      dotY: window.innerHeight / 2,
    };

    cursor.current = { dot: $('cursor-dot'), label: $('cursor-label') };

    /* --- Three.js chrome sculpture --- */
    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    let sculpture: THREE.Mesh | null = null;
    let rings: THREE.Group | null = null;
    let slabs: THREE.Group | null = null;
    const disposables: { dispose: () => void }[] = [];

    // Fix: skip WebGL entirely on reduced motion / tiny screens (big battery + GPU saving)
    if (!reduced && window.innerWidth >= 640) {
      try {
        const canvas = $('three-canvas') as HTMLCanvasElement;
        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 160);
        camera.position.set(0, 0, 14);
        renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));

        // Modern three.js uses physical light units: scale the starter's values by π, decay 1.
        scene.add(new THREE.AmbientLight(0xffffff, 0.32 * Math.PI));
        const key = new THREE.DirectionalLight(0xf1f0ea, 2.2 * Math.PI);
        key.position.set(6, 10, 9);
        scene.add(key);
        const rim = new THREE.PointLight(0x7dffb3, 4.2 * Math.PI, 42, 1);
        rim.position.set(-8, -4, 7);
        scene.add(rim);
        const fill = new THREE.PointLight(0x6e8bff, 3 * Math.PI, 48, 1);
        fill.position.set(9, 4, 8);
        scene.add(fill);
        const back = new THREE.PointLight(0xa78bfa, 2.4 * Math.PI, 40, 1);
        back.position.set(0, 6, -6);
        scene.add(back);

        const group = new THREE.Group();
        const knotGeo = new THREE.TorusKnotGeometry(2.75, 0.72, 180, 32, 2, 3);
        const chrome = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.96, roughness: 0.16 });
        sculpture = new THREE.Mesh(knotGeo, chrome);
        group.add(sculpture);
        disposables.push(knotGeo, chrome);

        rings = new THREE.Group();
        for (let i = 0; i < 4; i++) {
          const g = new THREE.TorusGeometry(4.4 + i * 0.95, 0.018, 12, 120);
          const m = new THREE.MeshBasicMaterial({
            color: i === 1 ? 0x7dffb3 : i === 3 ? 0x6e8bff : 0xf1f0ea,
            transparent: true,
            opacity: i === 1 || i === 3 ? 0.55 : 0.18,
          });
          const ring = new THREE.Mesh(g, m);
          ring.rotation.x = Math.PI * 0.32 + i * 0.35;
          ring.rotation.y = i * 0.42;
          rings.add(ring);
          disposables.push(g, m);
        }
        group.add(rings);
        scene.add(group);

        slabs = new THREE.Group();
        const slabGeo = new THREE.BoxGeometry(1, 2.4, 0.14);
        const slabMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.85, roughness: 0.25 });
        disposables.push(slabGeo, slabMat);
        for (let i = 0; i < 28; i++) {
          const slab = new THREE.Mesh(slabGeo, slabMat);
          const angle = (i / 28) * Math.PI * 2 + Math.random() * 0.4;
          const radius = 6.5 + Math.random() * 11;
          slab.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.85, 6 - i * 3.4);
          slab.rotation.set(Math.random() * 0.6, Math.random() * 1.4, Math.random() * 0.5);
          const sc = 0.5 + Math.random() * 1.1;
          slab.scale.set(sc, sc * 1.4, sc);
          slabs.add(slab);
        }
        scene.add(slabs);
      } catch (err) {
        console.warn('Three.js unavailable, continuing without it:', err);
        renderer = null;
      }
    }

    /* --- procedural canvases --- */
    const arts = $$('.art-canvas').map((canvas) => ({
      canvas: canvas as HTMLCanvasElement,
      ctx: (canvas as HTMLCanvasElement).getContext('2d')!,
      type: (canvas.dataset.art || 'moire') as Art,
      w: 0,
      h: 0,
    }));
    const resizeArts = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      for (const a of arts) {
        const r = a.canvas.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        a.w = Math.round(r.width);
        a.h = Math.round(r.height);
        a.canvas.width = Math.round(a.w * dpr);
        a.canvas.height = Math.round(a.h * dpr);
        a.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };

    /* --- DOM refs --- */
    const nodes = $$('[data-p-y], [data-p-x], [data-p-rot], [data-p-skew]').map((n) => ({
      el: n,
      py: parseFloat(n.dataset.pY || '0'),
      px: parseFloat(n.dataset.pX || '0'),
      pr: parseFloat(n.dataset.pRot || '0'),
      pskew: parseFloat(n.dataset.pSkew || '0'),
    }));
    const act1 = $('act-1')!;
    const heroGrid = $('hero-grid');
    const heroBgNum = $('hero-bg-num');
    const heroAperture = $('hero-aperture');
    const plateL = $('hero-plate-left');
    const plateR = $('hero-plate-right');
    const kicker = $('hero-kicker');
    const word1 = $('hero-word-1');
    const word2 = $('hero-word-2');
    const bottomMeta = $('hero-bottom-meta');
    const reveal = $('hero-reveal-statement');
    const act3 = $('act-3')!;
    const gates = $$('.corridor-gate');
    const items = $$('.corridor-item');
    const zReadout = $('corridor-z-readout');
    const activeIdx = $('corridor-active-idx');
    const act4 = $('act-4')!;
    const cfL = $('cf-col-left');
    const cfC = $('cf-col-center');
    const cfR = $('cf-col-right');
    const pans = $$('.window-pan');
    const act5 = $('act-5')!;
    const reelTrack = $('reel-track');
    const reelBg = $('reel-bg-type');
    const reelTicks = $('reel-ticks');
    const reelCards = $$('.reel-card');
    const reelProgress = $('reel-progress');
    const reelCount = $('reel-count');
    const act6 = $('act-6')!;
    const iso = $('iso-assembly');
    const isoPlanes = $$('.iso-plane');
    const isoSteps = $$('.iso-step');
    const edgeBar = $('edge-bar');
    const edgePct = $('edge-pct');
    const edgeAct = $('edge-act');
    const acts = [1, 2, 3, 4, 5, 6, 7].map((n) => $(`act-${n}`));

    /* --- input --- */
    const onScroll = () => (st.target = window.scrollY);
    const onMouse = (e: MouseEvent) => {
      st.rawX = e.clientX;
      st.rawY = e.clientY;
      st.mx = (e.clientX / window.innerWidth) * 2 - 1;
      st.my = (e.clientY / window.innerHeight) * 2 - 1;
    };
    const onResize = () => {
      resizeArts();
      if (renderer && camera) {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('mousemove', onMouse, { passive: true });
    window.addEventListener('resize', onResize);

    // Fix: offsetTop is relative to the nearest positioned ancestor, not the page.
    const pageTop = (n: HTMLElement) => n.getBoundingClientRect().top + window.scrollY;
    let tops = { a1: 0, a3: 0, a5: 0, a6: 0 };
    const measure = () => (tops = { a1: pageTop(act1), a3: pageTop(act3), a5: pageTop(act5), a6: pageTop(act6) });

    /* --- loop --- */
    let raf = 0;
    let running = true;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!running) return;
      const t = now * 0.001;
      const vh = window.innerHeight;
      const vw = window.innerWidth;
      const desktop = vw >= 768;
      const maxScroll = Math.max(document.documentElement.scrollHeight - vh, 1);
      const mult = multRef.current;

      st.smooth += (st.target - st.smooth) * (reduced ? 1 : 0.088);
      st.vel = st.smooth - st.last;
      st.last = st.smooth;
      st.smoothVel += (st.vel - st.smoothVel) * 0.14;
      st.progress = clamp(st.smooth / maxScroll, 0, 1);
      st.smx += (st.mx - st.smx) * 0.075;
      st.smy += (st.my - st.smy) * 0.075;
      const vel = reduced ? 0 : clamp(st.smoothVel, -85, 85);
      const m = reduced ? 0 : 1; // mouse/velocity extras off for reduced motion

      const { dot, label } = cursor.current;
      if (dot && label) {
        st.dotX += (st.rawX - st.dotX) * 0.22;
        st.dotY += (st.rawY - st.dotY) * 0.22;
        const tr = `translate3d(${st.dotX}px, ${st.dotY}px, 0) translate(-50%, -50%)`;
        dot.style.transform = tr;
        label.style.transform = tr;
      }

      /* ACT I — aperture hero */
      {
        const p1 = clamp((st.smooth - tops.a1) / Math.max(act1.offsetHeight - vh, 1), 0, 1);
        const e = 1 - Math.pow(1 - p1, 2.2);
        if (heroAperture) {
          const k = Math.max(0, 1 - e * 1.45);
          heroAperture.style.clipPath = `inset(${(k * 13).toFixed(2)}% ${(k * (desktop ? 29 : 11)).toFixed(2)}% ${(k * 13).toFixed(2)}% ${(k * (desktop ? 29 : 11)).toFixed(2)}% round ${(k * 16).toFixed(1)}px)`;
        }
        if (heroGrid) heroGrid.style.transform = `translate3d(${(st.smx * -24 * mult * m).toFixed(1)}px, ${(p1 * -140 * mult).toFixed(1)}px, 0) scale(${(1 + p1 * 0.22).toFixed(3)})`;
        if (heroBgNum) {
          heroBgNum.style.transform = `translate3d(${(st.smx * -35 * mult * m).toFixed(1)}px, ${(p1 * 180 * mult).toFixed(1)}px, 0) scale(${(1 + p1 * 0.9 * mult).toFixed(3)})`;
          heroBgNum.style.opacity = clamp(1 - p1 * 1.6, 0, 1).toFixed(3);
        }
        const sx = p1 * vw * 0.62 * mult;
        const sy = p1 * vh * 0.36 * mult;
        const skew = clamp(vel * 0.14 * mult, -10, 10);
        const fade = clamp(1 - p1 * 1.55, 0, 1).toFixed(3);
        if (word1) {
          word1.style.transform = `translate3d(${(-sx + st.smx * -22 * mult * m).toFixed(1)}px, ${(-sy + st.smy * -14 * m).toFixed(1)}px, 0) skewX(${(-skew).toFixed(2)}deg) scale(${(1 + p1 * 0.22).toFixed(3)})`;
          word1.style.opacity = fade;
        }
        if (word2) {
          word2.style.transform = `translate3d(${(sx + st.smx * 26 * mult * m).toFixed(1)}px, ${(sy * 0.85 + st.smy * 14 * m).toFixed(1)}px, 0) skewX(${skew.toFixed(2)}deg) scale(${(1 + p1 * 0.22).toFixed(3)})`;
          word2.style.opacity = fade;
        }
        if (kicker) {
          kicker.style.transform = `translate3d(0, ${(-p1 * 220 * mult).toFixed(1)}px, 0)`;
          kicker.style.opacity = clamp(1 - p1 * 2.4, 0, 1).toFixed(3);
        }
        if (bottomMeta) {
          bottomMeta.style.transform = `translate3d(0, ${(p1 * 160 * mult).toFixed(1)}px, 0)`;
          bottomMeta.style.opacity = clamp(1 - p1 * 2.6, 0, 1).toFixed(3);
        }
        if (plateL) {
          plateL.style.transform = `translate3d(${(-p1 * 420 * mult + st.smx * 32 * mult * m).toFixed(1)}px, ${(-p1 * 340 * mult + st.smy * 22 * m).toFixed(1)}px, ${(p1 * 240).toFixed(1)}px) rotate(${(-p1 * 16 * mult).toFixed(2)}deg)`;
          plateL.style.opacity = clamp(1 - p1 * 1.7, 0, 1).toFixed(3);
        }
        if (plateR) {
          plateR.style.transform = `translate3d(${(p1 * 460 * mult + st.smx * -38 * mult * m).toFixed(1)}px, ${(-p1 * 420 * mult + st.smy * -24 * m).toFixed(1)}px, ${(p1 * 300).toFixed(1)}px) rotate(${(p1 * 18 * mult).toFixed(2)}deg)`;
          plateR.style.opacity = clamp(1 - p1 * 1.7, 0, 1).toFixed(3);
        }
        if (reveal) {
          const o = p1 < 0.42 ? 0 : p1 < 0.78 ? (p1 - 0.42) / 0.36 : 1 - (p1 - 0.78) / 0.22;
          reveal.style.opacity = clamp(o, 0, 1).toFixed(3);
          reveal.style.transform = `translate3d(0, ${((0.72 - p1) * 90).toFixed(1)}px, 0) scale(${(0.88 + clamp((p1 - 0.38) * 0.35, 0, 0.24)).toFixed(3)})`;
        }
      }

      /* ACT II & VII — generic multi-axis nodes */
      for (const n of nodes) {
        const r = n.el.getBoundingClientRect();
        if (r.bottom < -350 || r.top > vh + 350) continue;
        const d = r.top + r.height * 0.5 - vh * 0.5;
        n.el.style.transform = `translate3d(${(d * n.px * mult).toFixed(1)}px, ${(d * n.py * mult).toFixed(1)}px, 0) rotate(${(d * n.pr * mult).toFixed(2)}deg) skewX(${clamp(vel * 0.16 * n.pskew * mult, -12, 12).toFixed(2)}deg)`;
      }

      /* ACT III — Z-axis corridor */
      {
        const cp = clamp((st.smooth - tops.a3) / Math.max(act3.offsetHeight - vh, 1), 0, 1);
        gates.forEach((g, i) => {
          const loop = (cp * 3.5 + i / gates.length) % 1;
          const op = loop < 0.15 ? loop / 0.15 : loop > 0.82 ? (1 - loop) / 0.18 : 1;
          g.style.opacity = (op * 0.35).toFixed(3);
          g.style.transform = `translate3d(${(st.smx * -45 * loop * mult * m).toFixed(1)}px, ${(st.smy * -30 * loop * mult * m).toFixed(1)}px, ${(-2200 + loop * 2700).toFixed(1)}px)`;
        });
        let closest = 0;
        let min = 99;
        items.forEach((c, i) => {
          const side = parseFloat(c.dataset.side || '0');
          const d = (cp - (i + 0.45) / items.length) * items.length;
          if (Math.abs(d) < min) {
            min = Math.abs(d);
            closest = i;
          }
          const z = clamp(d * 1050 * (0.85 + 0.15 * mult), -2600, 1050);
          const tx = side * (desktop ? 210 : 50) * clamp(1 + d * 0.85, 0.35, 2.2) + st.smx * -48 * mult * m;
          const ty = Math.sin(i * 1.7) * 28 + st.smy * -32 * mult * m;
          let o = 1 - Math.abs(d) * 0.92;
          if (d > 0.38) o = 1 - (d - 0.38) * 2.6;
          o = clamp(o, 0, 1);
          c.style.opacity = o.toFixed(3);
          c.style.pointerEvents = o > 0.55 ? 'auto' : 'none';
          c.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${(side * -12 + st.smx * 8 * mult * m).toFixed(2)}deg) rotateZ(${(d * side * 6 * mult).toFixed(2)}deg)`;
        });
        if (zReadout) zReadout.textContent = `-${String(Math.round(cp * 2400)).padStart(4, '0')}M`;
        if (activeIdx) activeIdx.textContent = `${pad2(closest + 1)} / ${pad2(items.length)}`;
      }

      /* ACT IV — counter-flow columns */
      {
        const r4 = act4.getBoundingClientRect();
        if (r4.bottom > -200 && r4.top < vh + 200) {
          const n4 = clamp((vh * 0.5 - (r4.top + r4.height * 0.5)) / (vh + r4.height * 0.5), -1, 1);
          const amp = (desktop ? 165 : 0) * mult; // Fix: no column drift on mobile (single column overlapped)
          const tilt = clamp(vel * 0.08 * mult, -5, 5);
          if (cfL) cfL.style.transform = `translate3d(0, ${(-n4 * amp * 0.85).toFixed(1)}px, 0) skewY(${tilt.toFixed(2)}deg)`;
          if (cfC) cfC.style.transform = `translate3d(0, ${(n4 * amp * 1.15).toFixed(1)}px, 0) skewY(${(-tilt).toFixed(2)}deg)`;
          if (cfR) cfR.style.transform = `translate3d(0, ${(-n4 * amp * 1.35).toFixed(1)}px, 0) skewY(${tilt.toFixed(2)}deg)`;
          for (const p of pans) {
            const pr = p.parentElement!.getBoundingClientRect();
            const pn = clamp((pr.top + pr.height * 0.5 - vh * 0.5) / vh, -1, 1);
            p.style.transform = `translate3d(0, ${(pn * -55 * mult).toFixed(1)}px, 0) scale(1.06)`;
          }
        }
      }

      /* ACT V — curved reel */
      if (reelTrack) {
        const rp = clamp((st.smooth - tops.a5) / Math.max(act5.offsetHeight - vh, 1), 0, 1);
        const maxShift = Math.max(reelTrack.scrollWidth - vw + vw * 0.14, 0);
        reelTrack.style.transform = `translate3d(${(-rp * maxShift).toFixed(1)}px, 0, 0)`;
        if (reelBg) reelBg.style.transform = `translate3d(${(-rp * maxShift * 0.28).toFixed(1)}px, 0, 0)`;
        if (reelTicks) reelTicks.style.transform = `translate3d(${(-rp * maxShift * 0.65).toFixed(1)}px, 0, 0)`;
        if (reelProgress) reelProgress.style.width = `${(rp * 100).toFixed(1)}%`;
        if (reelCount) reelCount.textContent = `${pad2(Math.min(Math.floor(rp * reelCards.length + 0.18), reelCards.length - 1) + 1)}/${pad2(reelCards.length)}`;
        const bank = clamp(-vel * 0.35 * mult, -18, 18);
        for (const c of reelCards) {
          const r = c.getBoundingClientRect();
          const dn = (r.left + r.width * 0.5 - vw * 0.5) / vw;
          c.style.transform = `translate3d(0, ${(Math.abs(dn) * 28).toFixed(1)}px, ${(-Math.abs(dn) * 180 * mult).toFixed(1)}px) rotateY(${(dn * -26 * mult + bank).toFixed(2)}deg)`;
          const inner = c.querySelector<HTMLElement>('.reel-inner-art');
          if (inner) inner.style.transform = `translate3d(${clamp(dn * 78 * mult, -85, 85).toFixed(1)}px, 0, 0) scale(1.1)`;
        }
      }

      /* ACT VI — exploded isometric stack */
      if (iso) {
        const ip = clamp((st.smooth - tops.a6) / Math.max(act6.offsetHeight - vh, 1), 0, 1);
        iso.style.transform = `translate3d(0, ${(ip * 36).toFixed(1)}px, 0) rotateX(${(ip * 56 + st.smy * -10 * mult * m).toFixed(2)}deg) rotateZ(${(ip * -36 + st.smx * 14 * mult * m).toFixed(2)}deg)`;
        const sep = (desktop ? 74 : 48) * ip * (0.85 + 0.25 * mult);
        isoPlanes.forEach((p, i) => (p.style.transform = `translate3d(0, 0, ${(i * sep).toFixed(1)}px)`));
        const active = Math.min(Math.floor(ip * isoSteps.length + 0.08), isoSteps.length - 1);
        isoSteps.forEach((n, i) => (n.dataset.active = i <= active ? 'true' : 'false'));
      }

      /* Three.js camera flight */
      if (renderer && scene && camera) {
        const tx = st.smx * 2.6 * mult + Math.sin(st.progress * Math.PI * 3) * 1.8;
        const ty = -st.smy * 1.8 * mult;
        camera.position.x += (tx - camera.position.x) * 0.06;
        camera.position.y += (ty - camera.position.y) * 0.06;
        camera.position.z += (14 - st.progress * 74 - camera.position.z) * 0.08;
        camera.fov += (48 + clamp(Math.abs(vel) * 0.26 * mult, 0, 18) - camera.fov) * 0.09;
        camera.updateProjectionMatrix();
        camera.lookAt(camera.position.x * 0.2, camera.position.y * 0.2, camera.position.z - 16);
        if (sculpture && rings) {
          sculpture.rotation.x = t * 0.22 + st.progress * 6.5 * mult;
          sculpture.rotation.y = t * 0.3 + st.smx * 1.1;
          sculpture.rotation.z = vel * 0.012 * mult;
          rings.rotation.z = -t * 0.14 - st.progress * 4.2;
          rings.rotation.x = Math.sin(t * 0.3) * 0.25 + st.smy * 0.5;
        }
        if (slabs) slabs.rotation.z = st.progress * 1.6 * mult;
        renderer.render(scene, camera);
      }

      /* Visible procedural canvases only */
      for (const a of arts) {
        if (!a.w) continue;
        const r = a.canvas.getBoundingClientRect();
        if (r.bottom > -120 && r.top < vh + 120 && r.right > -120 && r.left < vw + 120) renderArt(a.ctx, a.w, a.h, a.type, reduced ? 0 : t, vel);
      }

      /* Edge meter */
      if (edgeBar) edgeBar.style.height = `${(st.progress * 100).toFixed(1)}%`;
      if (edgePct) edgePct.textContent = String(Math.round(st.progress * 100)).padStart(3, '0');
      if (edgeAct) {
        let cur = 1;
        acts.forEach((a, i) => {
          if (a && st.smooth >= pageTop(a) - vh * 0.35) cur = i + 1;
        });
        edgeAct.textContent = `ACT ${pad2(cur)}`;
      }
    };

    // Fix: pause everything when the tab is hidden
    const onVis = () => (running = !document.hidden);
    document.addEventListener('visibilitychange', onVis);

    const start = () => {
      measure();
      resizeArts();
      raf = requestAnimationFrame(frame);
    };
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });
    const ro = new ResizeObserver(() => measure());
    ro.observe(el);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('mousemove', onMouse);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('load', start);
      document.removeEventListener('visibilitychange', onVis);
      ro.disconnect();
      disposables.forEach((d) => d.dispose());
      renderer?.dispose();
    };
  }, []);

  /* ------------------------------ markup ------------------------------ */
  const award = open ? awardFor(open.id) : undefined;

  return (
    <div ref={root} className={cx(s.root, 'relative font-sans')}>
      <canvas id="three-canvas" className="pointer-events-none fixed inset-0 z-0 block h-full w-full" aria-hidden />
      <div className={cx(s.grain, 'pointer-events-none fixed inset-0 z-[90] mix-blend-overlay')} aria-hidden />

      <div id="cursor-dot" className={cx(s.cursor, 'pointer-events-none fixed left-0 top-0 z-[120] h-2.5 w-2.5 rounded-full bg-acid transition-opacity duration-150')} aria-hidden />
      <div
        id="cursor-label"
        className={cx(s.cursor, 'pointer-events-none fixed left-0 top-0 z-[120] rounded-full bg-paper px-2.5 py-1 font-mono text-[10px] uppercase tracking-widest text-ink opacity-0 shadow-lg transition-opacity duration-200')}
        aria-hidden
      >
        View
      </div>

      {/* ============================ TOP BAR ============================ */}
      <header className="pointer-events-none fixed left-0 right-0 top-0 z-[70] px-4 py-4 sm:px-8 sm:py-5">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4">
          <a href="#act-1" className="group pointer-events-auto flex items-center gap-3 text-paper mix-blend-difference">
            <span className="h-2.5 w-2.5 rounded-full bg-acid transition-transform group-hover:scale-125" />
            <span className="font-display text-xs font-bold uppercase tracking-[0.2em] sm:text-sm">Adarsh Setty</span>
            <span className="hidden border-l border-paper/25 pl-3 font-mono text-[10px] uppercase tracking-widest text-silver md:inline">ATL / GT</span>
          </a>

          <nav className="pointer-events-auto hidden items-center gap-1 rounded-full border border-paper/15 bg-ink/60 px-2 py-1.5 backdrop-blur-md xl:flex">
            {CHAPTERS.map((c, i) => (
              <a key={c} href={`#act-${i + 1}`} className="rounded-full px-3 py-1 font-mono text-[10px] uppercase tracking-widest text-paper/75 transition-colors hover:bg-paper/10 hover:text-paper">
                {c}
              </a>
            ))}
          </nav>

          <div className="pointer-events-auto flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={toggleInsane}
              aria-pressed={insane}
              title="Double the parallax displacement, tilt and velocity shear"
              className={cx(
                'flex items-center gap-2 rounded-full border bg-ink/75 px-3 py-2 font-mono text-[10px] uppercase tracking-widest backdrop-blur-md transition-all hover:border-acid active:scale-95 sm:px-3.5 sm:text-[11px]',
                insane ? 'border-acid text-acid' : 'border-paper/20 text-paper',
              )}
            >
              <span className={cx('h-1.5 w-1.5 rounded-full', insane ? 'animate-ping bg-acid' : 'bg-paper')} />
              {insane ? '2.0× Insane' : '1.0× Physics'}
            </button>
            <a href="#act-7" className="rounded-full bg-paper px-4 py-2 font-mono text-[10px] font-medium uppercase tracking-widest text-ink transition-colors hover:bg-acid sm:text-[11px]">
              Contact
            </a>
          </div>
        </div>
      </header>

      {/* Right-edge scroll meter */}
      <aside className="pointer-events-none fixed right-3 top-1/2 z-[65] hidden -translate-y-1/2 flex-col items-center gap-3 mix-blend-difference sm:right-6 sm:flex">
        <span id="edge-act" className="rotate-180 font-mono text-[10px] tracking-widest text-paper/80 [writing-mode:vertical-rl]">
          ACT 01
        </span>
        <div className="relative h-28 w-px overflow-hidden bg-paper/25">
          <div id="edge-bar" className="absolute left-0 top-0 h-0 w-full bg-acid" />
        </div>
        <span id="edge-pct" className="font-mono text-[10px] tracking-widest text-paper/80">
          000
        </span>
      </aside>

      <main className="relative z-10 w-full">
        {/* ============================ ACT I ============================ */}
        <section id="act-1" className="relative h-[245vh] w-full">
          <div className="sticky top-0 flex h-screen w-full items-center justify-center overflow-hidden [perspective:1200px]">
            <div id="hero-grid" className={cx(s.gridDark, s.gpu, 'pointer-events-none absolute -inset-24 opacity-70')} />
            <div id="hero-bg-num" className={cx(s.gpu, 'pointer-events-none absolute inset-0 flex select-none items-center justify-center')} aria-hidden>
              <span className={cx(s.strokePaper, 'font-editorial text-[46vw] italic leading-none opacity-35')}>26</span>
            </div>

            <div
              id="hero-aperture"
              className={cx(s.gpu, 'pointer-events-none absolute inset-0 z-10 border border-paper/20')}
              style={{
                clipPath: 'inset(13% 29% 13% 29% round 16px)',
                background: `radial-gradient(circle at 50% 48%, rgba(${ACC2},0.1) 0%, rgba(8,9,13,0.18) 55%, rgba(8,9,13,0.68) 100%)`,
              }}
            >
              <div className="absolute left-6 top-6 font-mono text-[10px] uppercase tracking-[0.25em] text-paper/60">Plate 00 // Autonomy</div>
              <div className="absolute right-6 top-6 font-mono text-[10px] uppercase tracking-[0.25em] text-acid">33.7490° N</div>
              <div className="absolute bottom-6 left-6 font-mono text-[10px] uppercase tracking-[0.25em] text-paper/60">Overdrive Edition</div>
              <div className="absolute bottom-6 right-6 font-mono text-[10px] uppercase tracking-[0.25em] text-paper/60">84.3880° W</div>
            </div>

            <figure id="hero-plate-left" className={cx(s.gpu, 'absolute left-[5%] top-[22%] z-20 hidden aspect-[3/4] w-[18vw] max-w-[230px] overflow-hidden rounded-xl border border-paper/20 bg-charcoal shadow-2xl md:block xl:left-[7%]')}>
              <ArtCanvas art="monolith" />
              <figcaption className="absolute bottom-2.5 left-3 right-3 flex justify-between font-mono text-[9px] uppercase tracking-widest text-paper/80">
                <span>Fig. 01</span>
                <span>Shadow</span>
              </figcaption>
            </figure>
            <figure id="hero-plate-right" className={cx(s.gpu, 'absolute bottom-[16%] right-[5%] z-20 hidden aspect-[4/5] w-[19vw] max-w-[245px] overflow-hidden rounded-xl border border-paper/20 bg-charcoal shadow-2xl md:block xl:right-[7%]')}>
              <ArtCanvas art="moire" />
              <figcaption className="absolute bottom-2.5 left-3 right-3 flex justify-between font-mono text-[9px] uppercase tracking-widest text-paper/80">
                <span>Fig. 02</span>
                <span>Moiré</span>
              </figcaption>
            </figure>

            <div className="pointer-events-none relative z-30 w-full max-w-[1440px] select-none px-5 text-center sm:px-10">
              <div id="hero-kicker" className={cx(s.gpu, 'mb-5 inline-flex items-center gap-3 rounded-full border border-paper/20 bg-ink/50 px-4 py-1.5 backdrop-blur-md')}>
                <span className="h-1.5 w-1.5 rounded-full bg-acid" />
                <span className="font-mono text-[10px] uppercase tracking-[0.28em] text-paper/90 sm:text-xs">Engineer · Product Builder · AI Safety</span>
              </div>
              <h1 className="leading-[0.84] tracking-tight">
                <span id="hero-word-1" className={cx(s.gpu, 'block font-display text-[17vw] font-extrabold uppercase text-paper mix-blend-difference sm:text-[13.5vw] lg:text-[11.2rem]')}>
                  Adarsh
                </span>
                <span id="hero-word-2" className={cx(s.gpu, '-mt-2 block font-editorial text-[17.5vw] font-normal italic text-paper sm:-mt-5 sm:text-[14vw] lg:text-[11.8rem]')}>
                  Setty
                </span>
              </h1>
            </div>

            <div id="hero-bottom-meta" className={cx(s.gpu, 'absolute bottom-7 left-0 right-0 z-30 mx-auto flex max-w-[1440px] items-end justify-between gap-6 px-5 sm:px-10')}>
              <p className="max-w-xs text-xs font-light leading-relaxed text-paper/75 sm:text-sm">{profile.headline.swe} CS at Georgia Tech, Class of 2028.</p>
              <div className="flex shrink-0 items-center gap-3 font-mono text-[10px] uppercase tracking-[0.25em] text-paper/80">
                <span className="hidden sm:inline">Scroll to enter</span>
                <span className="flex h-8 w-8 animate-bounce items-center justify-center rounded-full border border-paper/30 text-acid">↓</span>
              </div>
            </div>

            <div id="hero-reveal-statement" className={cx(s.gpu, 'pointer-events-none absolute inset-0 z-[25] flex flex-col items-center justify-center px-6 text-center opacity-0')}>
              <span className="mb-4 font-mono text-xs uppercase tracking-[0.35em] text-acid">Built to run unattended</span>
              {/* Draft copy, grounded in AutoTrade's kill switch + multi-agent consensus */}
              <p className="max-w-4xl font-editorial text-4xl italic leading-[1.05] text-paper sm:text-6xl lg:text-7xl">
                Every system ships with a kill switch.
                <br />
                Every model gets a second opinion.
              </p>
            </div>
          </div>
        </section>

        {/* ============================ ACT II ============================ */}
        <section id="act-2" className="relative z-20 overflow-hidden border-t border-paper/10 bg-ink py-32 sm:py-48">
          <div className="relative mx-auto max-w-[1480px] px-5 sm:px-10">
            <div className="mb-20 flex items-center justify-between border-b border-paper/15 pb-5 font-mono text-[11px] uppercase tracking-[0.25em] text-silver sm:mb-28">
              <span>02 // Practice</span>
              <span className="hidden sm:inline">Systems · Products · Safety</span>
            </div>

            <div className="relative flex select-none flex-col gap-6 py-12 sm:gap-10 sm:py-24">
              <div className={cx(s.gpu, 'absolute right-[10%] top-[2%] z-10 hidden aspect-[4/3] w-[24vw] max-w-[330px] overflow-hidden rounded-xl border border-paper/20 shadow-2xl md:block')} data-p-y="-0.38" data-p-x="0.08" data-p-rot="0.025" data-p-skew="0.5">
                <ArtCanvas art="contours" />
              </div>
              <div className={cx(s.gpu, 'relative z-20 whitespace-nowrap font-display text-[11.5vw] font-bold uppercase leading-[0.9] tracking-tight text-paper sm:text-[8.8vw] lg:text-[7.5rem]')} data-p-x="-0.32" data-p-skew="0.9">
                Shipping <span className="font-editorial font-normal lowercase italic text-acid">systems</span>
              </div>
              <div className={cx(s.gpu, 'relative z-20 whitespace-nowrap text-right font-editorial text-[12vw] italic leading-[0.9] text-paper/90 sm:text-[9.5vw] lg:text-[8.2rem]')} data-p-x="0.34" data-p-skew="-0.9">
                that run <span className={cx(s.strokePaper, 'font-display text-[0.78em] font-bold uppercase not-italic')}>24/7</span>
              </div>
              <div className={cx(s.gpu, 'relative z-30 my-6 aspect-[16/10] w-full max-w-[360px] overflow-hidden rounded-xl border border-acid/60 shadow-[0_30px_90px_rgba(0,0,0,0.85)] md:absolute md:left-[14%] md:top-[36%] md:my-0 md:w-[26vw]')} data-p-y="-0.58" data-p-rot="-0.03" data-p-skew="-0.4">
                <ArtCanvas art="mercury" />
                <div className="absolute inset-x-0 bottom-0 flex justify-between bg-gradient-to-t from-ink/90 to-transparent p-3 font-mono text-[10px] uppercase tracking-widest text-paper">
                  <span>Plate 04 // Mercury</span>
                  <span className="text-acid">Z+30</span>
                </div>
              </div>
              <div className={cx(s.gpu, 'relative z-20 whitespace-nowrap font-display text-[11vw] font-bold uppercase leading-[0.9] tracking-tight text-paper sm:text-[8.6vw] lg:text-[7.3rem]')} data-p-x="-0.26" data-p-skew="0.8">
                No <span className={s.strokePaper}>baby</span>sitting.
              </div>
              <div className={cx(s.gpu, 'absolute bottom-[4%] right-[18%] z-10 hidden aspect-[3/4] w-[20vw] max-w-[270px] overflow-hidden rounded-xl border border-paper/20 shadow-2xl md:block')} data-p-y="0.28" data-p-x="-0.06" data-p-rot="0.03">
                <ArtCanvas art="prism" />
              </div>
            </div>

            <div className="mt-20 grid grid-cols-1 items-start gap-8 border-t border-paper/15 pt-10 sm:mt-32 md:grid-cols-12">
              <div className="font-mono text-xs uppercase tracking-[0.2em] text-acid md:col-span-4">Practice // 2022–2026</div>
              <div className={cx(s.gpu, 'text-sm font-light leading-relaxed text-paper/80 sm:text-base md:col-span-4')} data-p-y="-0.08">
                {/* Draft copy */}
                I build software the way I’d want to inherit it: automated, observable and safe to leave running. Trading engines with circuit breakers, AI pipelines with second opinions, and products people actually use.
              </div>
              <div className={cx(s.gpu, 'text-sm font-light leading-relaxed text-paper/70 sm:text-base md:col-span-4')} data-p-y="-0.16">
                Recently at <span className="font-medium text-paper">GiftSpark</span>, <span className="font-medium text-paper">SlatePath.ai</span>, <span className="font-medium text-paper">LumaDent</span>,{' '}
                <span className="font-medium text-paper">Georgia Tech OIT</span> and the <span className="font-medium text-paper">AI Safety Initiative at Georgia Tech</span>.
              </div>
            </div>
          </div>
        </section>

        {/* ============================ ACT III ============================ */}
        <section id="act-3" className="relative h-[380vh] w-full bg-ink">
          <div className="sticky top-0 flex h-screen w-full items-center justify-center overflow-hidden [perspective:1100px]">
            <div className={cx(s.preserve, 'pointer-events-none absolute inset-0 flex items-center justify-center')} aria-hidden>
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className={cx(s.gpu, 'corridor-gate absolute h-[68vh] w-[76vw] max-w-[920px] rounded-lg border border-paper/10')} />
              ))}
            </div>
            <div className="pointer-events-none absolute left-5 top-20 z-30 sm:left-10 sm:top-24">
              <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-acid">03 // Z-axis corridor</p>
              <p className="mt-1 font-editorial text-2xl italic text-paper sm:text-3xl">Flagship Works</p>
            </div>
            <div className={cx(s.preserve, 'relative flex h-full w-full items-center justify-center')}>
              {corridor.map((p, i) => (
                <article key={p.id} {...card(p)} data-side={[-1, 1, -1, 1, 0][i]} className={cx(s.gpu, 'corridor-item absolute w-[86vw] cursor-pointer overflow-hidden rounded-2xl border border-paper/20 bg-charcoal/95 shadow-[0_40px_120px_rgba(0,0,0,0.85)] outline-none focus-visible:border-acid sm:w-[520px] md:w-[580px]')}>
                  <div className="relative aspect-[16/10] w-full overflow-hidden">
                    <ArtCanvas art={ARTS[i % ARTS.length]} />
                    <span className="absolute left-4 top-4 rounded-full bg-ink/80 px-2.5 py-1 font-mono text-[10px] uppercase tracking-widest text-paper backdrop-blur-md">
                      {pad2(i + 1)} // {p.kind}
                    </span>
                  </div>
                  <div className="flex items-end justify-between gap-4 border-t border-paper/10 p-6">
                    <div>
                      <h3 className="font-display text-2xl font-bold text-paper sm:text-3xl">{p.title}</h3>
                      <p className="mt-1 text-xs text-silver sm:text-sm">{p.summary}</p>
                    </div>
                    <span className="shrink-0 font-mono text-xs text-acid">{p.date?.slice(0, 4)} ↗</span>
                  </div>
                </article>
              ))}
            </div>
            <div className="absolute bottom-8 left-1/2 z-30 flex -translate-x-1/2 items-center gap-4 rounded-full border border-paper/15 bg-ink/75 px-5 py-2.5 font-mono text-[10px] uppercase tracking-[0.25em] text-paper/80 backdrop-blur-md">
              <span>Corridor Z</span>
              <span id="corridor-z-readout" className="w-16 text-right font-medium text-acid">
                -0000M
              </span>
              <span className="text-paper/25">|</span>
              <span id="corridor-active-idx">01 / 05</span>
            </div>
          </div>
        </section>

        {/* ============================ ACT IV ============================ */}
        <section id="act-4" className={cx(s.gridLight, 'relative z-20 overflow-hidden bg-paper py-28 text-ink sm:py-40')}>
          <div className="mx-auto max-w-[1480px] px-5 sm:px-10">
            <div className="mb-16 flex flex-col justify-between gap-6 border-b border-ink/15 pb-8 sm:mb-24 md:flex-row md:items-end">
              <div>
                <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.3em] text-iris">04 // Opposing gravity</p>
                <h2 className="font-editorial text-5xl italic leading-[0.9] text-ink sm:text-7xl lg:text-8xl">
                  Counter<span className="font-display text-[0.82em] font-extrabold uppercase not-italic tracking-tight">flow</span>
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-relaxed text-ink/70">Numbers that moved. The outer columns climb while the centre sinks against your scroll.</p>
            </div>

            <div className="grid grid-cols-1 items-start gap-7 py-6 sm:py-16 md:grid-cols-3 lg:gap-10">
              <div id="cf-col-left" className={cx(s.gpu, 'flex flex-col gap-8 lg:gap-12')}>
                <CfCard p={flagships[1]} art="moire" badge="Upstream ↑" props={card(flagships[1])} />
                <Metric label="Metric 01" value="92" unit="%" text="Lower monthly LLM costs on AutoTrade V4, by routing paper-trading bots to open-weight models." />
              </div>
              <div id="cf-col-center" className={cx(s.gpu, 'flex flex-col gap-8 md:mt-6 lg:gap-12')}>
                <div className="rounded-2xl bg-ink p-7 text-paper shadow-2xl">
                  <span className="font-mono text-[10px] uppercase tracking-widest text-acid">Reversed vector ↓</span>
                  <h3 className="mt-3 font-editorial text-3xl italic leading-tight sm:text-4xl">“If it needs babysitting, it isn’t finished.”</h3>
                  <p className="mt-5 font-mono text-[10px] uppercase tracking-widest text-silver">— Operating principle</p>
                </div>
                <CfCard p={flagships[3]} art="kinetic-type" badge="Reverse ↓" accent props={card(flagships[3])} />
              </div>
              <div id="cf-col-right" className={cx(s.gpu, 'flex flex-col gap-8 lg:gap-12')}>
                <CfCard p={flagships[2]} art="prism" badge="Fast lane ↑↑" props={card(flagships[2])} />
                <Metric label="Metric 02" value="250K" unit="+" text="Downloads for the Classify student planner while leading growth: 70+ ambassadors across 5 countries." />
              </div>
            </div>
          </div>
        </section>

        {/* ============================ ACT V ============================ */}
        <section id="act-5" className="relative h-[340vh] w-full bg-ink text-paper">
          <div className="sticky top-0 flex h-screen w-full flex-col justify-between overflow-hidden py-20 sm:py-24">
            <div id="reel-bg-type" className={cx(s.gpu, s.strokePaper, 'pointer-events-none absolute inset-y-0 left-0 flex select-none items-center whitespace-nowrap font-display text-[28vh] font-extrabold leading-none opacity-20')} aria-hidden>
              More builds — 2024–2026 — More builds
            </div>
            <div className="relative z-20 mx-auto flex w-full max-w-[1480px] items-end justify-between gap-4 px-5 sm:px-10">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-acid">05 // Horizontal reel</p>
                <h2 className="mt-1 font-editorial text-3xl italic text-paper sm:text-5xl">More Builds</h2>
              </div>
              <div className="flex items-center gap-3 font-mono text-xs">
                <span className="hidden text-silver sm:inline">Reel scrub</span>
                <div className="h-[2px] w-24 overflow-hidden bg-paper/15 sm:w-36">
                  <div id="reel-progress" className="h-full w-0 bg-acid" />
                </div>
                <span id="reel-count" className="font-medium text-paper">
                  01/05
                </span>
              </div>
            </div>
            <div className="relative z-20 flex w-full flex-1 items-center [perspective:1400px]">
              <div id="reel-track" className={cx(s.gpu, 'flex items-center gap-7 px-[8vw] sm:gap-12')}>
                {reel.map((p, i) => (
                  <article key={p.id} {...card(p)} className={cx(s.gpu, 'reel-card w-[82vw] shrink-0 cursor-pointer outline-none sm:w-[480px] lg:w-[560px]')}>
                    <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-paper/20 bg-charcoal shadow-2xl">
                      <div className={cx(s.gpu, 'reel-inner-art absolute -inset-x-16 inset-y-0')}>
                        <ArtCanvas art={ARTS[(i + 2) % ARTS.length]} />
                      </div>
                      <span className="absolute bottom-4 left-4 rounded-full bg-ink/80 px-2.5 py-1 font-mono text-[10px] uppercase tracking-widest text-paper">Frame {String(i + 1).padStart(3, '0')}</span>
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-4">
                      <h3 className="font-display text-xl font-bold sm:text-2xl">{p.title}</h3>
                      <span className="shrink-0 font-mono text-xs uppercase text-acid">{p.stack.slice(0, 2).join(' / ')}</span>
                    </div>
                  </article>
                ))}
              </div>
            </div>
            <div className="relative z-20 w-full overflow-hidden border-t border-paper/15 pt-4">
              <div id="reel-ticks" className={cx(s.gpu, 'flex items-center gap-12 whitespace-nowrap font-mono text-[10px] tracking-[0.3em] text-silver/70')}>
                {ticks.map((d, i) => (
                  <span key={i} className="flex items-center gap-12">
                    <span>{d}</span>
                    <span className="text-acid">|</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ============================ ACT VI ============================ */}
        <section id="act-6" className="relative isolate z-10 h-[250vh] w-full border-t border-paper/10 bg-charcoal">
          <div className="sticky top-0 flex h-screen w-full items-center justify-center overflow-hidden px-5 sm:px-10">
            <div className="grid w-full max-w-[1380px] grid-cols-1 items-center gap-10 lg:grid-cols-12">
              <div className="z-20 lg:col-span-5">
                <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.3em] text-acid">06 // System anatomy · AutoTrade V4</p>
                <h2 className="mb-6 font-editorial text-4xl italic leading-[0.95] text-paper sm:text-6xl">
                  Four layers of <span className="mt-1 block font-display text-[0.78em] font-bold uppercase not-italic">Autonomy</span>
                </h2>
                <ul className="space-y-2.5">
                  {[
                    ['L01 // Execution', 'Z: 000PX', 'Broker bracket orders and a T+1 settled-cash ledger.'],
                    ['L02 // Risk core', 'Z: +070PX', '9 synchronous pre-trade gates with Quarter-Kelly CVaR sizing.'],
                    ['L03 // Agent council', 'Z: +140PX', 'Multi-agent LLM consensus before any live order.'],
                    ['L04 // Interface', 'Z: +210PX', 'Live SSE dashboard behind WebAuthn passkeys.'],
                  ].map(([a, z, d]) => (
                    <li key={a} className="iso-step group rounded-xl border border-paper/10 bg-ink/50 px-4 py-3 opacity-50 transition-all duration-300 data-[active=true]:border-acid/60 data-[active=true]:bg-ink data-[active=true]:opacity-100" data-active="false">
                      <div className="flex items-center justify-between font-mono text-xs">
                        <span className="text-paper group-data-[active=true]:text-acid">{a}</span>
                        <span className="text-silver">{z}</span>
                      </div>
                      <p className="mt-1 text-xs text-paper/75">{d}</p>
                    </li>
                  ))}
                </ul>
              </div>
              <div className={cx(s.isoStage, 'flex h-[42vh] items-center justify-center sm:h-[58vh] lg:col-span-7')}>
                <div id="iso-assembly" className={cx(s.preserve, s.gpu, 'relative aspect-[4/3] w-[68vw] max-w-[390px]')}>
                  <div className={cx(s.gridDark, s.gpu, 'iso-plane absolute inset-0 flex flex-col justify-between rounded-2xl border border-paper/25 bg-ink/90 p-5 shadow-2xl')}>
                    <span className="font-mono text-[10px] uppercase tracking-widest text-silver">01 // Execution</span>
                    <div className="grid h-16 grid-cols-4 gap-2">
                      <div className="rounded border border-paper/15" />
                      <div className="rounded border border-paper/15" />
                      <div className="rounded border border-paper/15" />
                      <div className="rounded border border-acid/40 bg-acid/10" />
                    </div>
                  </div>
                  <div className={cx(s.gpu, 'iso-plane absolute inset-0 flex flex-col justify-between rounded-2xl border border-paper/30 bg-ink/60 p-5 shadow-2xl backdrop-blur-md')}>
                    <span className="font-mono text-[10px] uppercase tracking-widest text-paper">02 // Risk core</span>
                    <svg viewBox="0 0 300 90" className="h-20 w-full" aria-hidden>
                      <path d="M0,45 Q75,5 150,45 T300,45" fill="none" stroke="#F1F0EA" strokeWidth="1.5" strokeOpacity="0.7" />
                      <path d="M0,55 Q75,15 150,55 T300,55" fill="none" stroke="#7DFFB3" strokeWidth="1.5" />
                      <path d="M0,65 Q75,25 150,65 T300,65" fill="none" stroke="#6E8BFF" strokeWidth="1" strokeOpacity="0.7" />
                    </svg>
                  </div>
                  <div className={cx(s.gpu, 'iso-plane absolute inset-0 flex flex-col justify-between rounded-2xl border border-acid/50 bg-acid/10 p-5 shadow-2xl backdrop-blur-sm')}>
                    <span className="font-mono text-[10px] uppercase tracking-widest text-acid">03 // Agent council</span>
                    <div className="flex items-center justify-between font-mono text-xs text-paper">
                      <span>Signal</span>
                      <span>→→→</span>
                      <span>Consensus</span>
                    </div>
                  </div>
                  <div className={cx(s.gpu, 'iso-plane absolute inset-0 flex flex-col justify-between rounded-2xl border border-paper/45 bg-paper/10 p-6 shadow-2xl backdrop-blur-md')}>
                    <div className="flex justify-between font-mono text-[10px] uppercase tracking-widest text-paper">
                      <span>04 // Interface</span>
                      <span className="text-acid">• Live</span>
                    </div>
                    <p className="font-editorial text-4xl italic leading-none text-paper sm:text-5xl">AutoTrade V4</p>
                  </div>
                </div>
              </div>
              <Link href="/work/autotrade-v4" className="z-20 w-fit rounded-full border border-acid/60 px-5 py-3 font-mono text-[11px] uppercase tracking-widest text-acid transition-colors hover:bg-acid hover:text-ink lg:col-span-5">
                Open the blueprint →
              </Link>
            </div>
          </div>
        </section>

        {/* ============================ ACT VII ============================ */}
        <section id="act-7" className="relative z-20 overflow-hidden bg-paper py-24 text-ink sm:py-36">
          <div className="mx-auto max-w-[1440px] px-5 sm:px-10">
            <div className="mb-16 select-none text-center sm:mb-24">
              <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.35em] text-iris">07 // Contact</p>
              <h2 className="leading-[0.88] tracking-tight">
                <span className={cx(s.gpu, 'block font-display text-[13vw] font-extrabold uppercase text-ink sm:text-[9.5vw] lg:text-[8.5rem]')} data-p-x="-0.22">
                  Start a
                </span>
                <span className={cx(s.gpu, 'block font-editorial text-[14vw] italic text-ink sm:text-[10.5vw] lg:text-[9.2rem]')} data-p-x="0.22">
                  Conversation.
                </span>
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-10 border-t border-ink/15 pt-12 lg:grid-cols-12">
              <div className="flex flex-col justify-between gap-8 lg:col-span-5">
                <div>
                  <p className="max-w-md text-base leading-relaxed text-ink/80 sm:text-lg">Open to internships and research roles across software engineering, AI safety and product.</p>
                  {/* Fix: no raw email on the page — socials + a form that will go through a server route */}
                  <div className="mt-8 divide-y divide-ink/10 rounded-2xl border border-ink/10 bg-stone/70">
                    {profile.socials.map((x) => (
                      <a key={x.label} href={x.url} target="_blank" rel="noreferrer" className="flex items-center justify-between px-5 py-4 font-mono text-sm transition-colors hover:text-iris">
                        <span className="uppercase tracking-widest">{x.label}</span>
                        <span>Open ↗</span>
                      </a>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 border-t border-ink/10 pt-6 font-mono text-xs text-ink/70">
                  <div>
                    <p className="text-[10px] uppercase text-ink/40">Atlanta</p>
                    <p className="mt-1">Georgia Tech, Class of 2028</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-ink/40">Remote</p>
                    <p className="mt-1">Anywhere, any timezone</p>
                  </div>
                </div>
              </div>

              <form
                className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:col-span-7"
                onSubmit={(e) => {
                  e.preventDefault();
                  toast('Preview only: the form isn’t connected yet');
                }}
              >
                <Field id="od-name" label="Name" placeholder="Your name" />
                <Field id="od-email" label="Email" type="email" placeholder="you@company.com" />
                <div className="sm:col-span-2">
                  <label htmlFor="od-note" className="mb-2 block font-mono text-[10px] uppercase tracking-widest text-ink/60">
                    Message
                  </label>
                  <textarea id="od-note" rows={4} required placeholder="Role, project, or just hello…" className="w-full resize-none rounded-xl border border-ink/15 bg-stone/60 px-4 py-3.5 text-sm text-ink outline-none transition-colors placeholder:text-ink/35 focus:border-iris" />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-4 pt-2 sm:col-span-2">
                  <span className="font-mono text-[11px] text-ink/55">Your message goes straight to my inbox.</span>
                  <button type="submit" className="rounded-full bg-ink px-8 py-4 font-mono text-xs uppercase tracking-[0.2em] text-paper transition-colors hover:bg-iris active:scale-95">
                    Send →
                  </button>
                </div>
              </form>
            </div>

            <footer className="mt-20 flex flex-col items-center justify-between gap-4 border-t border-ink/15 pt-8 pb-16 font-mono text-[11px] text-ink/60 sm:flex-row">
              <span>© 2026 Adarsh Setty</span>
              <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="rounded-full border border-ink/20 px-5 py-2 uppercase tracking-widest transition-colors hover:bg-ink hover:text-paper">
                Return to Act I ↑
              </button>
            </footer>
          </div>
        </section>
      </main>

      {/* ============================ CASE DRAWER ============================ */}
      {open && (
        <div role="dialog" aria-modal="true" aria-label={open.title} onClick={(e) => e.target === e.currentTarget && closeCase()} className={cx('fixed inset-0 z-[100] flex items-center justify-end bg-ink/75 backdrop-blur-md transition-opacity duration-300', drawerIn ? 'opacity-100' : 'opacity-0')}>
          <div className={cx('relative flex h-full w-full max-w-xl flex-col justify-between overflow-y-auto bg-paper p-7 text-ink transition-transform duration-300 sm:p-12', drawerIn ? 'translate-x-0' : 'translate-x-full')}>
            <div>
              <div className="mb-8 flex items-center justify-between border-b border-ink/15 pb-5">
                <span className="font-mono text-xs uppercase tracking-widest text-iris">
                  Archive // {open.date ? formatMonth(open.date) : '—'}
                </span>
                <button type="button" onClick={closeCase} autoFocus className="rounded-full border border-ink/20 px-4 py-1.5 font-mono text-[11px] uppercase tracking-widest transition-colors hover:bg-ink hover:text-paper">
                  Close [Esc]
                </button>
              </div>
              <h3 className="font-editorial text-5xl italic leading-[0.95] text-ink sm:text-6xl">{open.title}</h3>
              <p className="mt-3 font-mono text-xs uppercase tracking-widest text-ink/55">{open.kind}</p>
              <p className="mt-8 text-sm leading-relaxed text-ink/80 sm:text-base">{open.summary}</p>
              <ul className="mt-6 space-y-3">
                {open.bullets.slice(0, 3).map((b) => (
                  <li key={b.label} className="text-sm leading-relaxed text-ink/75">
                    <span className="font-mono text-[10px] uppercase tracking-widest text-iris">{b.label}</span>
                    <br />
                    {b.text}
                  </li>
                ))}
              </ul>
              <div className="mt-8 grid grid-cols-2 gap-4 border-y border-ink/15 py-6 font-mono text-xs">
                <div>
                  <span className="block text-[10px] uppercase text-ink/45">Stack</span>
                  <span className="mt-1 block font-medium text-ink">{open.stack.slice(0, 3).join(', ')}</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-ink/45">Recognition</span>
                  <span className="mt-1 block font-medium text-iris">{award ? `${award.title}, ${award.event}` : '—'}</span>
                </div>
              </div>
              <div className="mt-6 flex flex-wrap gap-2">
                {open.stack.map((t) => (
                  <span key={t} className="rounded-full border border-ink/15 px-3 py-1.5 font-mono text-[10px] uppercase tracking-widest text-ink/75">
                    {t}
                  </span>
                ))}
              </div>
            </div>
            <div className="mt-10 flex items-center justify-between gap-4 border-t border-ink/15 pt-6">
              {(() => {
                const link = open.links?.store ?? open.links?.repo ?? open.links?.devpost ?? open.links?.demo;
                return link ? (
                  <a href={link} target="_blank" rel="noreferrer" className="rounded-full border border-ink/25 px-5 py-3 font-mono text-[11px] uppercase tracking-widest transition-colors hover:bg-ink hover:text-paper">
                    {open.links?.store ? 'Install' : open.links?.repo ? 'View code' : 'View'} ↗
                  </a>
                ) : (
                  <span className="font-mono text-[11px] uppercase tracking-widest text-ink/40">Private build</span>
                );
              })()}
              {CASE_STUDIES.includes(open.id) ? (
                <Link href={`/work/${open.id}`} className="rounded-full bg-ink px-6 py-3 font-mono text-[11px] uppercase tracking-widest text-paper transition-colors hover:bg-iris">
                  Full case study →
                </Link>
              ) : (
                <a href="#act-7" onClick={closeCase} className="rounded-full bg-ink px-6 py-3 font-mono text-[11px] uppercase tracking-widest text-paper transition-colors hover:bg-iris">
                  Ask about this →
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toasts */}
      <div className="pointer-events-none fixed bottom-20 left-1/2 z-[130] flex -translate-x-1/2 flex-col gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="rounded-full border border-paper/20 bg-ink px-5 py-3 font-mono text-xs uppercase tracking-wider text-paper shadow-2xl">
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

function CfCard({ p, art, badge, accent, props }: { p: Project; art: Art; badge: string; accent?: boolean; props: React.HTMLAttributes<HTMLElement> }) {
  return (
    <article {...props} className="interactive-card group cursor-pointer outline-none">
      <div className="relative aspect-[4/5] overflow-hidden rounded-2xl border border-ink/15 bg-ink shadow-xl group-focus-visible:border-iris">
        <div className={cx(s.gpu, 'window-pan absolute inset-x-0 -inset-y-14')}>
          <ArtCanvas art={art} />
        </div>
        <div className={cx('absolute left-4 top-4 rounded-full px-3 py-1 font-mono text-[10px] uppercase tracking-widest', accent ? 'bg-acid text-ink' : 'bg-paper/90 text-ink')}>{badge}</div>
      </div>
      <div className="mt-4 flex items-baseline justify-between gap-3">
        <h3 className="font-display text-xl font-bold text-ink transition-colors group-hover:text-iris">{p.title}</h3>
        <span className="shrink-0 font-mono text-[11px] uppercase text-ink/60">{p.date?.slice(0, 4)} / {p.kind}</span>
      </div>
    </article>
  );
}

function Metric({ label, value, unit, text }: { label: string; value: string; unit: string; text: string }) {
  return (
    <div className="rounded-2xl border border-ink/10 bg-stone/75 p-7">
      <span className="font-mono text-[10px] uppercase tracking-widest text-iris">{label}</span>
      <p className="mt-2 font-editorial text-5xl italic text-ink sm:text-6xl">
        {value}
        <span className="font-display text-2xl not-italic">{unit}</span>
      </p>
      <p className="mt-2 text-xs leading-relaxed text-ink/70">{text}</p>
    </div>
  );
}

function Field({ id, label, type = 'text', placeholder }: { id: string; label: string; type?: string; placeholder: string }) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block font-mono text-[10px] uppercase tracking-widest text-ink/60">
        {label}
      </label>
      <input id={id} type={type} required placeholder={placeholder} className="w-full rounded-xl border border-ink/15 bg-stone/60 px-4 py-3.5 text-sm text-ink outline-none transition-colors placeholder:text-ink/35 focus:border-iris" />
    </div>
  );
}
