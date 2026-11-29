'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import 'lenis/dist/lenis.css';

gsap.registerPlugin(ScrollTrigger);

/**
 * Lenis momentum scrolling driven by GSAP's ticker so ScrollTrigger stays in sync.
 * Disabled where a room runs its own scroll engine (Overdrive) and for reduced motion.
 */
export function SmoothScroll({ enabled }: { enabled: boolean }) {
  const pathname = usePathname();

  useEffect(() => {
    // A link to a section (e.g. /#contact) should land on that section. The page's pinned,
    // animated sections change its height as they set up, so jump once it has laid out, and
    // again a moment later in case it grew. Otherwise, start each page at the top.
    const hash = window.location.hash;
    if (!hash) window.scrollTo(0, 0);
    let lenis: Lenis | null = null;
    const timers: number[] = [];
    const goToHash = () => {
      const el = hash ? document.querySelector(hash) : null;
      if (!el) return;
      ScrollTrigger.refresh();
      const y = el.getBoundingClientRect().top + window.scrollY;
      if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
      else window.scrollTo(0, y);
    };
    if (hash) timers.push(window.setTimeout(goToHash, 500), window.setTimeout(goToHash, 1500));

    if (enabled && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      lenis = new Lenis({ lerp: 0.09 });
      lenis.on('scroll', ScrollTrigger.update);
    }
    const l = lenis;
    const tick = (time: number) => l?.raf(time * 1000);
    if (l) {
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
      requestAnimationFrame(() => ScrollTrigger.refresh());
    }
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      if (l) {
        gsap.ticker.remove(tick);
        l.destroy();
      }
    };
  }, [pathname, enabled]);

  return null;
}
