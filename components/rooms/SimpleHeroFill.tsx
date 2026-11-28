'use client';

/* The Simple hero's numbers: projects, certificates and roles, counted from the data and ticking
   up once when the page loads, each in its pillar colour. */

import { useEffect, useRef, useState } from 'react';
import { certifications, experience, projects } from '@/data/profile';
import { INK } from './SimpleHero';

/** 3: three counts from the data, ticking up once when the page loads. */
function useCount(to: number, ms = 1400) {
  const [n, setN] = useState(0);
  const start = useRef(0);
  useEffect(() => {
    let raf = 0;
    const tick = (t: number) => {
      if (!start.current) start.current = t;
      const k = Math.min(1, (t - start.current) / ms);
      setN(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, ms]);
  return n;
}
export function Numbers({ className = '' }: { className?: string }) {
  const stats = [
    { n: useCount(projects.length), label: 'projects', color: INK.swe },
    { n: useCount(certifications.length), label: 'certificates', color: INK.safety },
    { n: useCount(experience.length), label: 'roles', color: INK.product },
  ];
  return (
    <div className={`flex gap-[clamp(20px,3vw,48px)] ${className}`}>
      {stats.map((s) => (
        <div key={s.label}>
          <p className="font-[family-name:var(--serif)] text-[clamp(40px,5.8vw,96px)] leading-none" style={{ color: s.color }}>
            {s.n}
          </p>
          <p className="mt-1 font-mono text-[11px] uppercase md:mt-2 md:text-[13px] tracking-[0.18em] text-[var(--ink)] opacity-75">{s.label}</p>
        </div>
      ))}
    </div>
  );
}

