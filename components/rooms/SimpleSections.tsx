'use client';

/* Simple mode, everything after the hero and principles. The same sections, in the same order, as
   Advanced, built from the same data, in the hero's scrapbook language (paper, tape, the three inks):
   What brings you here (colour bands) · Now (taped notes) · Experience (parallel tracks) ·
   Projects (posters) · Certifications (a stamp album) · Skills (a keyboard) · Contact (a postcard). */

import { useMemo, useState, type CSSProperties } from 'react';
import { experience, profile, projects } from '@/data/profile';
import type { Project } from '@/data/types';
import { INK, tricolour } from './SimpleHero';
import { CertMarquee, NowTickets, ProjShelf } from './SimpleOptions';
import { ExpPile } from './SimpleExperience';
import { SkillSwatches } from './SimpleOptions2';
import { Honeypot } from './ContactSection';
import { sendNote } from '@/app/actions/contact';
import { CARD, Head, PERF, PILLARS, Reveal, SERIF, Section, Tape, tint, type Lane, type Lens } from './SimpleKit';


/* ------------------------------------------------------------------ */
/* 01 What brings you here: three bands of colour that open up         */
/* ------------------------------------------------------------------ */

function Picker({ lens, setLens }: { lens: Lens; setLens: (l: Lens) => void }) {
  const [hover, setHover] = useState<Lane | null>(null);
  const stats = useMemo(
    () =>
      Object.fromEntries(
        PILLARS.map((p) => {
          const ps = projects.filter((x) => x.tier <= 2 && x.lenses.includes(p.id));
          const es = experience.filter((e) => e.tier <= 2 && e.lenses.includes(p.id));
          const topProjects = [...ps]
            .sort((a, b) => a.tier - b.tier || (b.date ?? '').localeCompare(a.date ?? ''))
            .map((x) => ({ id: x.id, meta: `${x.kind} · ${x.date?.slice(0, 4) ?? ''}`, title: x.title, summary: x.summary }));
          const topRoles = [...es]
            .sort((a, b) => a.tier - b.tier || (b.start ?? '').localeCompare(a.start ?? ''))
            .map((e) => ({ id: e.id, meta: `role · ${e.start.slice(0, 4)}`, title: e.org.replace(' at Georgia Tech', ''), summary: e.summary }));
          const top = [...topProjects, ...topRoles].slice(0, 3);
          return [p.id, { n: ps.length, roles: es.length, top }];
        }),
      ) as Record<Lane, { n: number; roles: number; top: { id: string; meta: string; title: string; summary: string }[] }>,
    [],
  );
  return (
    <Section id="s-pick">
      <Head n="01" title="What brings you here?" line="Pick one and the rest of the page re-sorts around it: the work, the roles and the skills for that side of me come first." />
      <div role="radiogroup" aria-label="What brings you here?" className="flex flex-col gap-4">
        {PILLARS.map((p, i) => {
          const picked = lens === p.id;
          const open = picked || hover === p.id;
          const s = stats[p.id];
          return (
            <Reveal key={p.id} delay={i * 100} className="relative">
              {picked && <Tape className="-top-3 left-[8%] -rotate-[5deg]" />}
              <button
                type="button"
                role="radio"
                aria-checked={picked}
                onClick={() => setLens(picked ? 'all' : p.id)}
                onMouseEnter={() => setHover(p.id)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(p.id)}
                onBlur={() => setHover(null)}
                className="block w-full overflow-hidden rounded-[8px] text-left text-[#fbf8f1] transition-[opacity,transform,box-shadow] duration-500"
                style={{
                  background: p.color,
                  opacity: lens !== 'all' && !picked && !open ? 0.42 : 1,
                  transform: picked ? 'rotate(-0.6deg)' : 'none',
                  boxShadow: open ? '0 24px 50px rgba(20,19,26,.22)' : '0 2px 0 rgba(20,19,26,.06)',
                }}
              >
                <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2 px-[clamp(20px,3vw,48px)] pb-5 pt-6">
                  <div className="flex items-baseline gap-5">
                    <span className="font-mono text-[13px] tracking-[0.2em] opacity-80">0{i + 1}</span>
                    <span className={`${SERIF} text-[clamp(52px,8.4vw,140px)] leading-[0.88] tracking-[-0.025em]`}>{p.label}</span>
                  </div>
                  <span className="flex items-center gap-4 text-lg sm:text-xl">
                    {p.line}
                    <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/50 text-xl transition-transform duration-500 ${open ? 'rotate-45' : ''}`}>{picked ? '✓' : '+'}</span>
                  </span>
                </div>
                <div className="grid transition-[grid-template-rows] duration-500 ease-out" style={{ gridTemplateRows: open ? '1fr' : '0fr' }}>
                  <div className="overflow-hidden">
                    <div className="mx-[clamp(20px,3vw,48px)] grid gap-6 border-t border-white/25 pb-8 pt-6 md:grid-cols-12">
                      <div className="flex gap-8 md:col-span-3 md:flex-col md:gap-4">
                        <p>
                          <span className={`${SERIF} block text-[64px] leading-none`}>{s.n}</span>
                          <span className="font-mono text-[12px] uppercase tracking-[0.18em] opacity-80">projects</span>
                        </p>
                        <p>
                          <span className={`${SERIF} block text-[64px] leading-none`}>{s.roles}</span>
                          <span className="font-mono text-[12px] uppercase tracking-[0.18em] opacity-80">roles</span>
                        </p>
                      </div>
                      <ul className="grid gap-3 sm:grid-cols-3 md:col-span-9">
                        {s.top.map((t) => (
                          <li key={t.id} className="rounded-[6px] bg-white/[0.13] p-5">
                            <p className="font-mono text-[11px] uppercase tracking-[0.16em] opacity-75">
                              {t.meta}
                            </p>
                            <p className={`${SERIF} mt-3 text-[30px] leading-[0.95]`}>{t.title}</p>
                            <p className="mt-3 line-clamp-3 text-[15px] leading-snug opacity-90">{t.summary}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <p className="px-[clamp(20px,3vw,48px)] pb-6 font-mono text-[12px] uppercase tracking-[0.18em] opacity-90">
                      {picked ? '✓ Picked. Everything below now leads with this. Click again to clear.' : 'Click to pick this one →'}
                    </p>
                  </div>
                </div>
              </button>
            </Reveal>
          );
        })}
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/* 07 Contact: a postcard on the dark closing page                     */
/* ------------------------------------------------------------------ */

const RULE = 44; // px between the postcard's ruled lines; text sits on them
const ruled: CSSProperties = {
  backgroundImage: `linear-gradient(transparent ${RULE - 1}px, rgba(20,19,26,.22) ${RULE - 1}px, rgba(20,19,26,.22) ${RULE}px)`,
  backgroundSize: `100% ${RULE}px`,
  backgroundAttachment: 'local',
  backgroundPosition: '0 -12px', // lift the rules up under the baseline, so the writing sits on them
  lineHeight: `${RULE}px`,
};
function Contact({ onSent }: { onSent?: () => void }) {
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [err, setErr] = useState('');
  const line = `w-full bg-transparent text-[18px] text-[#14131a] outline-none placeholder:text-[#14131a]/45`;
  return (
    <section id="contact" className="relative overflow-hidden bg-[#14131a] px-[var(--pad)] pb-10 pt-[clamp(72px,10vw,140px)] text-[#fbf8f1]">
      <div className="mx-auto max-w-[1400px]">
        <Reveal className="grid gap-3 md:grid-cols-12">
          <span className="font-mono text-[13px] tracking-[0.2em] opacity-60 md:col-span-2">07</span>
          <div className="md:col-span-10">
            <h2 className={`${SERIF} text-[clamp(72px,13vw,240px)] leading-[0.85] tracking-[-0.035em]`}>
              Let’s <em style={tricolour}>talk.</em>
            </h2>
            <p className="mt-6 max-w-[50ch] text-xl opacity-80">Internships, research, a project, or just hello. Write it on the card; I read every one.</p>
          </div>
        </Reveal>

        <div className="mt-16 grid items-start gap-12 lg:grid-cols-12">
          <Reveal className="lg:col-span-8" delay={100}>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (status === 'sending') return;
                const form = e.currentTarget;
                const f = new FormData(form);
                const get = (k: string) => String(f.get(k) ?? '');
                setErr('');
                setStatus('sending');
                const res = await sendNote({ name: get('name'), email: get('email'), company: get('company'), message: get('message'), website: get('website') }).catch(() => ({
                  ok: false as const,
                  error: 'Something went wrong sending that. Please try again.',
                }));
                if (!res.ok) {
                  setStatus('idle');
                  setErr(res.error);
                  return;
                }
                setStatus('sent');
                form.reset();
                onSent?.();
              }}
              onChange={() => status === 'sent' && setStatus('idle')}
              className="relative grid gap-8 rounded-[4px] p-[clamp(20px,3vw,40px)] text-[#14131a] shadow-[0_40px_80px_rgba(0,0,0,.45)] md:grid-cols-[1.25fr_1fr]"
              style={{ background: CARD, rotate: '-1deg' }}
            >
              <Tape className="-top-3 left-12 -rotate-[6deg]" />
              <Tape className="-top-3 right-12 rotate-[5deg]" />
              <div className="md:border-r md:border-[#14131a]/15 md:pr-8">
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] opacity-55">Message</p>
                <textarea required name="message" maxLength={2000} rows={6} aria-label="Your message" placeholder="Hi Adarsh, …" className={`${line} mt-2 resize-none`} style={{ ...ruled, height: RULE * 6, scrollbarWidth: 'thin', scrollbarColor: 'rgba(20,19,26,.3) transparent' }} />
              </div>
              <div className="flex flex-col">
                <div className="flex items-start justify-between gap-4">
                  <p className="font-mono text-[11px] uppercase tracking-[0.2em] opacity-55">From</p>
                  {/* the stamp */}
                  <span className="grid h-[86px] w-[72px] shrink-0 rotate-[4deg] place-items-center p-[5px]" style={PERF}>
                    <span className="grid h-full w-full place-items-center border-2 text-center" style={{ borderColor: INK.safety, background: tint(INK.safety, 10) }}>
                      <span className={`${SERIF} text-[22px] leading-none`} style={{ color: INK.safety }}>
                        AS
                        <span className="mt-1 block font-mono text-[8px] tracking-[0.16em]">ATL · GT</span>
                      </span>
                    </span>
                  </span>
                </div>
                <div className="mt-2" style={ruled}>
                  <input required name="name" maxLength={100} placeholder="Your name" autoComplete="name" aria-label="Your name" className={line} style={{ lineHeight: `${RULE}px`, height: RULE }} />
                  <input required name="email" maxLength={200} type="email" placeholder="your@email.com" autoComplete="email" aria-label="Your email" className={line} style={{ lineHeight: `${RULE}px`, height: RULE }} />
                  <input name="company" maxLength={120} placeholder="Company or school (optional)" aria-label="Your company or school" className={line} style={{ lineHeight: `${RULE}px`, height: RULE }} />
                </div>
                <Honeypot name="website" />
                <button type="submit" disabled={status === 'sending'} className="mt-8 self-stretch rounded-full bg-[#14131a] px-8 py-4 font-mono text-[13px] uppercase tracking-[0.2em] text-[#fbf8f1] transition-transform hover:scale-[1.02] disabled:opacity-60">
                  {status === 'sending' ? 'Sending…' : status === 'sent' ? 'Sent ✓ Thanks!' : 'Send the card →'}
                </button>
                <p role="status" className={`mt-3 min-h-[1.2em] text-[14px] ${err ? 'text-[#b3261e]' : 'text-[#2f7a4f]'}`}>
                  {err || (status === 'sent' ? 'Got it. I’ll get back to you soon.' : '')}
                </p>
              </div>
            </form>
          </Reveal>
          <Reveal className="lg:col-span-4" delay={200}>
            <p className="font-mono text-[12px] uppercase tracking-[0.2em] opacity-60">Or find me on</p>
            <div className="mt-4">
              {profile.socials.map((s, i) => (
                <a key={s.label} href={s.url} target="_blank" rel="noreferrer" className="group flex items-center justify-between border-b border-white/15 py-5">
                  <span className={`${SERIF} text-[clamp(36px,3.6vw,56px)] leading-none transition-transform duration-300 group-hover:translate-x-2`} style={{ color: [INK.swe, INK.safety, INK.product][i % 3] }}>
                    {s.label}
                  </span>
                  <span className="grid h-11 w-11 place-items-center rounded-full border border-white/30 transition-colors group-hover:bg-[#fbf8f1] group-hover:text-[#14131a]">↗</span>
                </a>
              ))}
            </div>
            <p className="mt-8 font-mono text-[12px] uppercase leading-relaxed tracking-[0.16em] opacity-60">Atlanta · Georgia Tech, class of 2028 · remote anywhere</p>
          </Reveal>
        </div>

        <div className="mt-28 flex flex-col gap-4 border-t border-white/15 pt-8 font-mono text-[12px] uppercase tracking-[0.16em] opacity-60 sm:flex-row sm:justify-between">
          <span>© {new Date().getFullYear()} Adarsh Setty</span>
          <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="self-start uppercase hover:opacity-100">
            Back to top ↑
          </button>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* All of it, in order                                                 */
/* ------------------------------------------------------------------ */

export function SimpleSections({ onSent }: { onSent?: () => void }) {
  const [lens, setLensState] = useState<Lens>(() => {
    if (typeof window === 'undefined') return 'all';
    const q = new URLSearchParams(window.location.search).get('lens');
    return q === 'swe' || q === 'safety' || q === 'product' ? q : 'all';
  });
  const setLens = (l: Lens) => {
    setLensState(l);
    const u = new URL(window.location.href);
    if (l === 'all') u.searchParams.delete('lens');
    else u.searchParams.set('lens', l);
    window.history.replaceState(null, '', u);
  };
  return (
    <>
      <Picker lens={lens} setLens={setLens} />
      <NowTickets lens={lens} />
      <ExpPile lens={lens} />
      <ProjShelf lens={lens} />
      <CertMarquee />
      <SkillSwatches lens={lens} />
      <Contact onSent={onSent} />
    </>
  );
}
