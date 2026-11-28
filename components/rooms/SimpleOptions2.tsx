'use client';

/* Simple's Skills: paint-sample strips, one per area. */

import { skills } from '@/data/profile';
import type { Skill } from '@/data/types';
import { INK } from './SimpleHero';
import { AREAS, Head, RANK, Reveal, SERIF, Section, on, tint, type Lens } from './SimpleKit';

const PAPER = '#fbf8f1';
const INKD = '#14131a';
/* each area of skills gets its own paint */
const AREA_INK: Record<Skill['group'], string> = {
  language: INK.swe,
  ai: INK.safety,
  frontend: '#e0663f',
  backend: '#1f8a8a',
  data: '#e8b931',
  devops: INKD,
  product: INK.product,
  design: '#d94f8a',
};
const darkOn = (c: string) => c === '#e8b931'; // yellow takes dark text
const areaList = (id: Skill['group']) => skills.filter((s) => s.group === id).sort((x, y) => RANK[y.level] - RANK[x.level]);

/** Paint-sample strips, one per area; the deeper the shade, the more I lean on it. */
export function SkillSwatches({ lens }: { lens: Lens }) {
  return (
    <Section id="s-skills">
      <Head n="06" title="Skills" line="A paint strip for each area. Deepest shade at the top: what I reach for first." />
      <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
        {AREAS.map((a, ai) => {
          const list = areaList(a.id);
          if (!list.length) return null;
          const c = AREA_INK[a.id];
          return (
            <Reveal key={a.id} delay={(ai % 4) * 80}>
              <div className="rounded-[8px] bg-[#fbf8f1] p-2.5 pb-5 shadow-[0_18px_36px_rgba(20,19,26,.12)] transition-transform duration-500 hover:-translate-y-1 hover:rotate-0" style={{ rotate: `${[-1.5, 1, -0.6, 1.4][ai % 4]}deg` }}>
                <div className="overflow-hidden rounded-[4px]">
                  {list.map((s, i) => {
                    const pct = s.level === 'core' ? 100 : s.level === 'strong' ? 52 : 24;
                    const dark = s.level === 'core' && !darkOn(c);
                    return (
                      <div key={s.name} className="flex h-[58px] items-end justify-between gap-3 px-3.5 pb-2" style={{ background: tint(c, pct), color: dark ? PAPER : INKD, opacity: on(s.lenses, lens) ? 1 : 0.4 }}>
                        <span className={s.level === 'core' ? `${SERIF} text-[22px] leading-none` : 'text-[15px] font-medium leading-tight'}>{s.name}</span>
                        <span className="shrink-0 font-mono text-[10px] tracking-[0.1em] opacity-70">
                          {a.id.slice(0, 2).toUpperCase()}-{100 + i * 10}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <p className={`${SERIF} mt-4 px-1 text-[30px] leading-none text-[var(--ink)]`}>{a.label}</p>
                <p className="mt-1.5 px-1 font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--mute)]">{list.length} shades</p>
              </div>
            </Reveal>
          );
        })}
      </div>
    </Section>
  );
}
