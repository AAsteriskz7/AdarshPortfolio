'use client';

/* Overdrive's custom cursor: a comet. A dot with a fading tail of dots behind it, each one
   drifting through the brand colours (green → blue → purple → green, .cur-fill in globals.css)
   a little behind the one ahead, so the colours ripple down the tail.
   Hidden on touch screens and for reduced motion. */

import { useEffect, useRef } from 'react';

const TRAIL = 14;

export function CustomCursor() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (window.matchMedia('(hover: none)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const parts = Array.from(el.querySelectorAll<HTMLElement>('[data-follow]'));
    const pos = parts.map(() => ({ x: -100, y: -100 }));
    const glow = el.querySelector<HTMLElement>('[data-glow]');
    const g = { x: -100, y: -100 };
    const mouse = { x: -100, y: -100, seen: false };
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      if (!mouse.seen) {
        mouse.seen = true;
        pos.forEach((p) => ((p.x = mouse.x), (p.y = mouse.y)));
        g.x = mouse.x;
        g.y = mouse.y;
        el.style.opacity = '1';
      }
    };
    const onLeave = () => (el.style.opacity = '0');
    const tick = () => {
      raf = requestAnimationFrame(tick);
      // a faint torch glow drifts a little behind the head
      g.x += (mouse.x - g.x) * 0.14;
      g.y += (mouse.y - g.y) * 0.14;
      if (glow) glow.style.transform = `translate3d(${g.x.toFixed(1)}px, ${g.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      // the head follows the mouse; every tail dot follows the dot ahead of it
      parts.forEach((part, i) => {
        const lead = i === 0 ? mouse : pos[i - 1];
        const k = i === 0 ? 0.45 : 0.42;
        pos[i].x += (lead.x - pos[i].x) * k;
        pos[i].y += (lead.y - pos[i].y) * k;
        part.style.transform = `translate3d(${pos[i].x.toFixed(1)}px, ${pos[i].y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      });
    };
    tick();
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  return (
    <div ref={root} aria-hidden className="pointer-events-none fixed inset-0 z-[130] opacity-0 transition-opacity duration-200 [@media(hover:none)]:hidden">
      <span data-glow className="cur-fill pointer-events-none fixed left-0 top-0 h-40 w-40 rounded-full opacity-[0.09] blur-2xl will-change-transform" />
      {Array.from({ length: TRAIL }, (_, i) => (
        <span
          key={i}
          data-follow
          className="cur-fill pointer-events-none fixed left-0 top-0 rounded-full will-change-transform"
          style={{ width: 12 - i * 0.6, height: 12 - i * 0.6, opacity: 1 - i / TRAIL, animationDelay: `${-i * 0.18}s` }}
        />
      ))}
    </div>
  );
}
