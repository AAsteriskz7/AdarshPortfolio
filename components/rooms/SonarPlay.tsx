'use client';

/* Sonar, live: the sound you can play with in Advanced mode (when sound is on).
   - Depth charge: hold anywhere (not on something clickable) to charge, let go to fire; the dots
     ripple out from where you let go. On phones, a still long-press charges it, with a buzz on release.
   - Surfacing: near the bottom of the page the water brightens and bubbles rise
   - Float: as you surface, the text in the last section loses its weight and drifts
   - Idle deep: leave it alone ~20s; the screen sinks into deep blue and something far off calls
   - Keyboard: P pings, the home row (A to ;) plays notes (Space is left alone so it still scrolls)
   The sound itself (ocean bed, scroll ticks, hover, section pings) lives in lib/soundlab. */

import { useEffect, useRef } from 'react';
import * as lab from '@/lib/soundlab';

const GREEN = '#7dffb3';
const COLORS = ['#b26bff', '#6e8bff', '#7dffb3'];
const IDLE_AFTER = 20000;

/** A short-lived fixed element, removed when its animation ends. */
function flash(host: HTMLElement, style: Partial<CSSStyleDeclaration>, frames: Keyframe[], ms: number, easing = 'ease-out') {
  const el = document.createElement('span');
  Object.assign(el.style, { position: 'fixed', pointerEvents: 'none', borderRadius: '50%', ...style });
  host.appendChild(el);
  el.animate(frames, { duration: ms, easing, fill: 'forwards' }).finished.then(() => el.remove(), () => el.remove());
  return el;
}

/** Surfacing only starts in the last stretch of the page (the final ~250px) and is full at the very bottom. */
const surfaceAmount = (max: number) => (max > 0 ? Math.min(1, Math.max(0, (window.scrollY - (max - 250)) / 240)) : 0);

export function SonarPlay({ on }: { on: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);

  /* Depth charge --------------------------------------------------- */
  useEffect(() => {
    if (!on) return;
    let pos = { x: 0, y: 0 };
    let k = 0;
    let down = false;
    let touch = false;
    let wait = 0;
    const begin = () => {
      down = true;
      lab.chargeStart();
    };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || !(e.target instanceof Element) || e.target.closest('a, button, input, select, textarea, label, [role="radio"], [role="button"]')) return;
      pos = { x: e.clientX, y: e.clientY };
      touch = e.pointerType !== 'mouse';
      if (!touch) return begin();
      wait = window.setTimeout(begin, 400); // phones: only a still long-press, so swipes still scroll
    };
    const onMove = (e: PointerEvent) => {
      if (touch && !down && wait && Math.hypot(e.clientX - pos.x, e.clientY - pos.y) > 12) {
        window.clearTimeout(wait);
        wait = 0;
      }
      if (down) pos = { x: e.clientX, y: e.clientY };
    };
    const onUp = () => {
      window.clearTimeout(wait);
      wait = 0;
      if (!down) return;
      down = false;
      const strength = lab.chargeRelease();
      if (!strength) return;
      if (touch) navigator.vibrate?.(Math.round(20 + strength * 40));
      const rings = 1 + Math.round(strength * 3);
      for (let i = 0; i < rings; i++) {
        window.setTimeout(() => window.dispatchEvent(new CustomEvent('dotripple', { detail: { ...pos, color: COLORS[k++ % 3] } })), i * 160);
      }
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.clearTimeout(wait);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [on]);

  /* Surfacing ------------------------------------------------------- */
  useEffect(() => {
    if (!on) return;
    const v = veil.current;
    let raf = 0;
    let acc = 0;
    let last = performance.now();
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const now = performance.now();
      const dt = (now - last) / 1000;
      last = now;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const a = surfaceAmount(max);
      lab.setSurface(a);
      v?.style.setProperty('--surface', a.toFixed(3));
      // bubbles rising past you
      acc += dt * a * 7;
      while (acc > 1 && host.current) {
        acc -= 1;
        const s = 4 + Math.random() * 12;
        const sway = (Math.random() - 0.5) * 80;
        flash(host.current, { left: `${Math.random() * 100}vw`, top: '102vh', width: `${s}px`, height: `${s}px`, border: '1.5px solid rgba(110,139,255,.75)', background: 'radial-gradient(circle at 30% 30%, rgba(255,255,255,.7), rgba(110,139,255,.18) 60%)' }, [{ transform: 'translate(0,0)', opacity: 0 }, { opacity: 0.9, offset: 0.15 }, { transform: `translate(${sway}px, -112vh)`, opacity: 0 }], 2500 + Math.random() * 3000, 'cubic-bezier(.3,.1,.6,1)');
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      lab.setSurface(0);
      v?.style.setProperty('--surface', '0');
    };
  }, [on]);

  /* Idle deep ------------------------------------------------------- */
  useEffect(() => {
    if (!on) return;
    const v = veil.current;
    let lastInput = performance.now();
    let deep = false;
    let call = 0;
    const enter = () => {
      if (deep) return;
      deep = true;
      v?.style.setProperty('--deep', '1');
      lab.whale();
      call = window.setInterval(() => lab.whale(), 24000);
    };
    const leave = () => {
      lastInput = performance.now();
      if (!deep) return;
      deep = false;
      window.clearInterval(call);
      v?.style.setProperty('--deep', '0');
    };
    const evs = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'scroll', 'touchstart'] as const;
    evs.forEach((ev) => window.addEventListener(ev, leave, { passive: true }));
    const check = window.setInterval(() => {
      if (!deep && performance.now() - lastInput > IDLE_AFTER) enter();
    }, 1000);
    return () => {
      evs.forEach((ev) => window.removeEventListener(ev, leave));
      window.clearInterval(check);
      window.clearInterval(call);
      v?.style.setProperty('--deep', '0');
    };
  }, [on]);

  /* Keyboard: P pings, the home row plays notes ------------------- */
  useEffect(() => {
    if (!on) return;
    const ROW = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';'];
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      const k = e.key.toLowerCase();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      if (k === 'p') {
        lab.keyPing();
        window.dispatchEvent(new CustomEvent('dotripple', { detail: { x: vw / 2, y: vh / 2, color: GREEN } }));
        return;
      }
      const i = ROW.indexOf(k);
      if (i < 0) return;
      // each key has its own place across the screen, low notes on the left
      lab.note(i, (i / (ROW.length - 1)) * 2 - 1);
      window.dispatchEvent(new CustomEvent('dotripple', { detail: { x: vw * (0.08 + (i / (ROW.length - 1)) * 0.84), y: vh * 0.62, color: COLORS[i % 3] } }));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [on]);

  /* Float: as you surface, things in the last section lose their weight */
  useEffect(() => {
    if (!on) return;
    const sec = document.getElementById('act-7');
    if (!sec) return;
    const els = [...sec.querySelectorAll<HTMLElement>('h2, h3, p, a, span, li, small')].filter((el) => !el.closest('form') || el.tagName === 'P');
    const seeds = els.map(() => [Math.random() * 6.28, 0.6 + Math.random() * 0.8, Math.random() < 0.5 ? -1 : 1] as const);
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const a = surfaceAmount(max);
      const t = performance.now() / 1000;
      els.forEach((el, i) => {
        const [ph, sp, dir] = seeds[i];
        if (a < 0.01) {
          if (el.style.transform) el.style.transform = '';
          return;
        }
        const x = Math.sin(t * 0.7 * sp + ph) * 8 * a;
        const y = Math.cos(t * 0.9 * sp + ph) * 10 * a - 6 * a;
        const r = Math.sin(t * 0.5 * sp + ph) * 2.5 * a * dir;
        el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${r.toFixed(2)}deg)`;
      });
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      els.forEach((el) => (el.style.transform = ''));
    };
  }, [on]);

  return (
    <>
      {/* deep water and surface light, driven by --deep and --surface */}
      <div ref={veil} aria-hidden className="pointer-events-none fixed inset-0 z-[240]">
        <span
          className="absolute inset-0"
          style={{
            background: 'radial-gradient(ellipse 75% 70% at 50% 45%, rgba(10,40,110,.25) 20%, rgba(3,14,48,.92) 100%), linear-gradient(rgba(20,60,160,.32), rgba(8,30,95,.42))',
            opacity: 'var(--deep, 0)',
            transition: 'opacity 2.5s ease',
          }}
        />
        <span className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, rgba(180,230,255,.22), transparent 45%)', opacity: 'var(--surface, 0)' }} />
      </div>
      <div ref={host} aria-hidden className="pointer-events-none fixed inset-0 z-[241] overflow-hidden" />
    </>
  );
}
