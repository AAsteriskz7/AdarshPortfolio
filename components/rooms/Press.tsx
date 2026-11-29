'use client';

import { useRef } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { useGSAP } from '@gsap/react';
import { profile } from '@/data/profile';
import { Plate } from './Plate';
import type { Latest, Post } from '@/lib/feeds';
import s from './Press.module.css';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Jul 14" from an ISO date */
const shortDate = (iso: string) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}`;

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);

/* B · Botanical Press — a magazine issue: sage paper, forest-green ink, violet accents,
   soft wonky serif masthead, table of contents, feature spread with a drop cap. */

const P = { bg: '#D9CCF5', fg: '#1D3328', accent: '#6A4DD6', accent2: '#3E7A57' };

/* The Feature: one piece, chosen by hand. Everything below is quoted from the article itself. */
const FEATURE = {
  platform: 'Substack',
  date: 'Jul 2026',
  minutes: 8,
  url: 'https://aasteriskz.substack.com/p/the-era-of-chatbots-is-over-why-ai',
  titleStart: 'The Era of Chatbots is Over: Why AI is Now a ',
  titleEm: 'Cybersecurity Problem',
  deck: 'Instead of a 100-hour lecture on AI Safety and alignment theory, here is a quick breakdown of the core concepts driving AI Safety today, why they matter, and the vulnerabilities everyone needs to know about.',
  paragraphs: [
    'As a startup enthusiast, Co-Founder and CPO of GiftSpark, and a full-time Georgia Tech student working a part-time job, I have very busy days. Between studying, working, and running a business, I’m constantly on the move. My day-to-day also involves a lot of work with AI applications, including finding and developing tools to optimize business workflows and scale AI agents.',
    'But last semester, everything changed. I joined the AISI GT Fellowship, where I learned about the importance of AI Safety. Learning about the alignment problem made me realize I need to slow down on shipping AI product features before understanding how to monitor and control agents. It shifted my understanding of what AI is truly capable of and what it actually means to use AI Safely.',
    'To most people, AI is still just a fancy new tool that you use to write emails or generate boilerplate code. I used to think the same way. But once you start building and look under the surface of these models, the reality changes drastically.',
  ],
  quote: 'I need to slow down on shipping AI product features before understanding how to monitor and control agents.',
};

export function Press({ latest, posts }: { latest: Latest[]; posts: Post[] }) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        // Masthead letters settle in like type being set
        const mast = SplitText.create('[data-mast]', { type: 'chars' });
        gsap.from(mast.chars, {
          yPercent: 60,
          rotate: (i) => (i % 2 ? 6 : -6),
          opacity: 0,
          duration: 1.2,
          ease: 'power4.out',
          stagger: 0.06,
        });
        gsap.from('[data-cover-in]', { opacity: 0, y: 20, duration: 1, ease: 'power2.out', stagger: 0.08, delay: 0.5 });

        // Headlines reveal line by line as they enter
        gsap.utils.toArray<HTMLElement>('[data-lines]').forEach((el) => {
          SplitText.create(el, {
            type: 'lines',
            mask: 'lines',
            autoSplit: true,
            onSplit: (self) =>
              gsap.from(self.lines, {
                yPercent: 105,
                duration: 1.1,
                ease: 'power4.out',
                stagger: 0.09,
                scrollTrigger: { trigger: el, start: 'top 88%' },
              }),
          });
        });

        // Plates drift at different speeds
        gsap.utils.toArray<HTMLElement>('[data-speed]').forEach((el) => {
          const speed = Number(el.dataset.speed);
          gsap.to(el, {
            yPercent: speed * 100,
            ease: 'none',
            scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true },
          });
        });
        // Artwork pans inside its frame
        gsap.utils.toArray<HTMLElement>('[data-inner]').forEach((el) => {
          gsap.fromTo(
            el,
            { yPercent: -8 },
            { yPercent: 8, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } },
          );
        });

        // Pull-quote number counts up
        const n = { v: 0 };
        gsap.to(n, {
          v: 92,
          duration: 1.6,
          ease: 'power3.out',
          scrollTrigger: { trigger: '[data-count]', start: 'top 80%' },
          onUpdate: () => {
            const el = root.current?.querySelector('[data-count]');
            if (el) el.textContent = `${Math.round(n.v)}%`;
          },
        });

        gsap.from('[data-brief]', {
          opacity: 0,
          y: 30,
          duration: 0.9,
          ease: 'power3.out',
          stagger: 0.07,
          scrollTrigger: { trigger: '[data-briefs]', start: 'top 75%' },
        });
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} className={s.root}>

      {/* ---------- Cover ---------- */}
      <section className={s.cover}>
        <h1 className={s.masthead} aria-label="Adarsh Setty">
          <span data-mast>Adarsh</span> <span data-mast>Setty</span>
        </h1>
        <div data-cover-in className={s.dateline}>
          <span>Writing</span>
          <span>{profile.location}</span>
          <span>Engineering · Product · AI Safety</span>
          <span>4 Platforms</span>
        </div>

        <div className={s.coverGrid}>
          <figure className={s.coverPlate} data-speed="-0.08">
            <div className={s.plateFrame}>
              <div data-inner className={s.inner}>
                <Plate seed="cover" variant="blobs" {...P} />
              </div>
            </div>
            <figcaption>Fig. 1 — On the cover: systems that run on their own.</figcaption>
          </figure>

          <div className={s.coverLede}>
            <p data-cover-in className={s.dek}>
              I’m curious about <em>how the world works</em>, and I write to find out: engineering, product, business and AI safety.
              Each kind of piece gets its own home, so you can follow just the part you care about.
            </p>

            <div data-cover-in className={s.toc}>
              <h2>In this issue</h2>
              <ol>
                {latest.map((p) => (
                  <li key={p.platform}>
                    <a href={p.url} target="_blank" rel="noreferrer" className={s.tocLink}>
                      <span className={s.page}>{p.date ? shortDate(p.date) : 'New'}</span>
                      <span className={s.tocTitle}>{p.title ?? `Read on ${p.platform}`}</span>
                      <span className={s.tocKind}>{p.platform}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Feature ---------- */}
      <section id="feature" className={s.feature}>
        <header className={s.featureHead}>
          <span className={s.label}>
            The Feature · {FEATURE.date} · {FEATURE.platform}
          </span>
          <h2 data-lines className={s.featureTitle}>
            {FEATURE.titleStart}
            <em>{FEATURE.titleEm}</em>
          </h2>
          <p className={s.deck}>{FEATURE.deck}</p>
        </header>

        <div className={s.featureBody}>
          <div className={s.columns}>
            {FEATURE.paragraphs.map((text, i) => (
              <p key={i} className={i === 0 ? s.dropcap : undefined}>
                {text}
              </p>
            ))}
            <a href={FEATURE.url} target="_blank" rel="noreferrer" className={s.keepReading}>
              Keep reading on {FEATURE.platform} <span aria-hidden>→</span>
            </a>
          </div>

          <aside className={s.side}>
            <div className={s.pull}>
              <span className={s.pullNum} aria-hidden>
                “
              </span>
              <span className={s.pullText}>{FEATURE.quote}</span>
            </div>
            {/* the piece's first big idea, drawn: where an AI's goal can drift from ours */}
            <figure className={s.featureFig}>
              <div className={s.featurePlate}>
                <svg viewBox="0 0 400 500" role="img" aria-label="Diagram: what you intended, the goal you wrote, and what the model learned, with the outer and inner alignment gaps between them" className={s.diagram}>
                  <text x="40" y="44" className={s.dgTitle}>
                    OUTER VS INNER ALIGNMENT
                  </text>
                  {[
                    { y: 70, t: 'What you intended' },
                    { y: 190, t: 'The goal you wrote' },
                    { y: 310, t: 'What the model learned' },
                  ].map((b) => (
                    <g key={b.t}>
                      <rect x="40" y={b.y} width="220" height="58" rx="10" className={s.dgBox} />
                      <text x="58" y={b.y + 36} className={s.dgText}>
                        {b.t}
                      </text>
                    </g>
                  ))}
                  {[
                    { y: 128, a: 'OUTER GAP', b: 'reward hacking' },
                    { y: 248, a: 'INNER GAP', b: 'hidden goals' },
                  ].map((g) => (
                    <g key={g.a}>
                      <path d={`M150,${g.y + 4} L150,${g.y + 56}`} className={s.dgArrow} markerEnd="url(#press-arrow)" />
                      <path d={`M168,${g.y + 30} L268,${g.y + 30}`} className={s.dgDash} />
                      <text x="276" y={g.y + 26} className={s.dgGap}>
                        {g.a}
                      </text>
                      <text x="276" y={g.y + 44} className={s.dgNote}>
                        {g.b}
                      </text>
                    </g>
                  ))}
                  <defs>
                    <marker id="press-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                      <path d="M0,0 L10,5 L0,10 z" fill="#d9ccf5" />
                    </marker>
                  </defs>
                </svg>
              </div>
              <figcaption className={s.stack}>Fig. 2 — Outer vs inner alignment, the first idea in the piece.</figcaption>
            </figure>
            <p className={s.stack}>
              {FEATURE.platform} · about {FEATURE.minutes} min read
            </p>
          </aside>
        </div>
      </section>

      <Briefs posts={posts} />

      {/* ---------- Colophon ---------- */}
      <footer id="contact" className={s.foot}>
        <p data-lines className={s.footBig}>
          Write to the{' '}
          <span style={{ whiteSpace: 'nowrap' }}>
            <em>editor</em>.
          </span>
        </p>
        <div className={s.footRow}>
          <Link href="/#contact" className={s.footNote}>
            Send a note <span aria-hidden>→</span>
          </Link>
          {profile.socials.map((x) => (
            <a key={x.label} href={x.url} target="_blank" rel="noreferrer">
              {x.label} ↗
            </a>
          ))}
        </div>
      </footer>
    </div>
  );
}

/* ---------- Briefs: the four desks, each with every post on it ---------- */

const mon = (iso: string) => (iso ? `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}` : '');
const DESK_INFO = [
  { id: 'substack', name: 'Substack', angle: 'The who & the safeties', about: 'Personal essays on balancing Georgia Tech with building companies, and deep dives into AI safety.', url: 'https://substack.com/@aasteriskz' },
  { id: 'medium', name: 'Medium', angle: 'The what & the strategy', about: 'Product strategy, where tech is heading, and what building an early startup really takes.', url: 'https://medium.com/@aasteriskz' },
  { id: 'hashnode', name: 'Hashnode', angle: 'The how', about: 'Engineering deep dives: system design, architecture and code-heavy walkthroughs.', url: 'https://aasteriskz.hashnode.dev/' },
  { id: 'devto', name: 'dev.to', angle: 'The quick fix', about: 'Short, tactical posts: quick fixes, today-I-learned notes and handy snippets.', url: 'https://dev.to/aasteriskz' },
];

function Briefs({ posts }: { posts: Post[] }) {
  return (
    <section id="briefs" className={s.briefs}>
      <div className={s.briefsHead}>
        <h2 className={s.briefsTitle}>Briefs</h2>
        <span className={s.label}>{posts.length} posts · By platform</span>
      </div>
      <div className={s.deskGrid}>
        {DESK_INFO.map((d) => {
          const list = posts.filter((x) => x.platformId === d.id);
          return (
            <article key={d.id} className={s.deskCard}>
              <span className={s.label}>{d.angle}</span>
              <h3>{d.name}</h3>
              <p>{d.about}</p>
              <ul className={s.topicList}>
                {list.map((x) => (
                  <li key={x.url}>
                    <a href={x.url} target="_blank" rel="noreferrer">
                      <span className={s.topicTitle}>{x.title}</span>
                      <span className={s.topicOpening}>{x.excerpt}</span>
                      <span className={s.topicDate}>{mon(x.date)}</span>
                    </a>
                  </li>
                ))}
              </ul>
              <a href={d.url} target="_blank" rel="noreferrer" className={s.deskFollow}>
                {list.length ? `${list.length} posts · ` : ''}Follow on {d.name} <span aria-hidden>→</span>
              </a>
            </article>
          );
        })}
      </div>
    </section>
  );
}
