'use client';

/* Contact, the last section: a postcard. It arrives picture side up ("Greetings from Atlanta")
   and flips over to its writing side, where the message goes on the lines and your name and email
   go in the From box. Dark around it, so the AS monogram in the background dots shows through.
   No email address on the page: the form posts to a server action that forwards the note to
   Adarsh's Discord (app/actions/contact.ts). */

import { useEffect, useRef, useState } from 'react';
import { profile } from '@/data/profile';
import { sendNote } from '@/app/actions/contact';

type Draft = { name: string; email: string; message: string; website: string };
type Status = 'idle' | 'sending' | 'sent';
const okEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

function Socials({ className = '', big = false }: { className?: string; big?: boolean }) {
  return (
    <div className={className}>
      {profile.socials.map((s) => (
        <a key={s.label} href={s.url} target="_blank" rel="noreferrer" className={`group flex items-center justify-between border-b border-paper/10 transition-colors hover:text-[#7dffb3] ${big ? 'py-5 font-display text-4xl font-bold sm:text-6xl' : 'py-3 font-mono text-sm uppercase tracking-[0.18em]'}`}>
          {s.label}
          <span className="transition-transform group-hover:translate-x-1 group-hover:-translate-y-1">↗</span>
        </a>
      ))}
    </div>
  );
}
const Where = () => <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-paper/45">Atlanta · Georgia Tech, class of 2028 · remote anywhere</p>;

/* ------------------------------------------------------------------ */
/* Shared form (letter, postcard, sonar, simple)                       */
/* ------------------------------------------------------------------ */

const EMPTY: Draft = { name: '', email: '', message: '', website: '' };

function useForm(onSent?: () => void) {
  const [d, setD] = useState<Draft>(EMPTY);
  const [err, setErr] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const set = (k: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setD((x) => ({ ...x, [k]: e.target.value }));
    if (status === 'sent') setStatus('idle');
  };
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === 'sending') return;
    if (!d.name.trim() || !d.message.trim()) return setErr('Add your name and a message.');
    if (!okEmail(d.email)) return setErr('That email doesn’t look right.');
    setErr('');
    setStatus('sending');
    const res = await sendNote(d).catch(() => ({ ok: false as const, error: 'Something went wrong sending that. Please try again.' }));
    if (!res.ok) {
      setStatus('idle');
      return setErr(res.error);
    }
    setStatus('sent');
    setD(EMPTY);
    onSent?.();
  };
  return { d, set, send, err, status };
}

/* a field people never see or reach; bots that fill in every input fill this one too */
export function Honeypot({ value, onChange, name }: { value?: string; onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void; name?: string }) {
  return (
    <input
      type="text"
      name={name}
      value={value}
      onChange={onChange}
      tabIndex={-1}
      autoComplete="off"
      aria-hidden
      className="pointer-events-none absolute -left-[9999px] h-px w-px opacity-0"
    />
  );
}

/* ------------------------------------------------------------------ */
/* 3 · Postcard                                                        */
/* ------------------------------------------------------------------ */

function Postcard({ onSent }: { onSent?: () => void }) {
  const { d, set, send, err, status } = useForm(onSent);
  const card = useRef<HTMLDivElement>(null);
  const [flipped, setFlipped] = useState(false);
  useEffect(() => {
    const el = card.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setTimeout(() => setFlipped(true), 500), { threshold: 0.6 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const line = 'w-full border-b border-ink/25 bg-transparent py-1.5 font-serif text-base text-ink outline-none placeholder:text-ink/35 focus:border-ink';
  return (
    <div className="mx-auto w-full max-w-[860px] [perspective:1600px]">
      <div ref={card} className="relative aspect-[9/14] w-full transition-transform sm:aspect-[1.55] duration-[1200ms] [transform-style:preserve-3d]" style={{ transform: flipped ? 'rotateY(180deg)' : 'none' }}>
        {/* the picture side */}
        <div className="absolute inset-0 overflow-hidden rounded-md [backface-visibility:hidden]" style={{ background: 'radial-gradient(circle at 70% 30%, #b26bff66, transparent 50%), radial-gradient(circle at 20% 80%, #6e8bff66, transparent 55%), radial-gradient(circle at 50% 50%, #7dffb333, transparent 60%), #0d0e14' }}>
          <p className="absolute bottom-6 left-8 font-display text-[9vw] font-black uppercase leading-[0.85] tracking-tight text-paper sm:text-7xl">
            Greetings
            <br />
            from Atlanta
          </p>
          <span className="absolute right-6 top-6 font-mono text-[11px] uppercase tracking-[0.25em] text-paper/60">Adarsh Setty · {new Date().getFullYear()}</span>
        </div>
        {/* the writing side */}
        <form onSubmit={send} className="absolute inset-0 grid grid-rows-[1fr_auto] gap-4 rounded-md bg-[#f4f1e8] p-5 text-ink [backface-visibility:hidden] [transform:rotateY(180deg)] sm:grid-cols-2 sm:grid-rows-1 sm:gap-6 sm:p-8">
          <div className="flex min-h-0 flex-col border-b border-ink/20 pb-3 sm:border-b-0 sm:border-r sm:pb-0 sm:pr-6">
            <textarea
              value={d.message}
              onChange={set('message')}
              placeholder="Write something…"
              aria-label="Your message"
              className="flex-1 resize-none bg-transparent p-0 font-serif text-lg leading-8 text-ink outline-none placeholder:text-ink/35"
              style={{ backgroundImage: 'repeating-linear-gradient(180deg, transparent 0 25px, rgba(0,0,0,.14) 25px 26px, transparent 26px 32px)', backgroundAttachment: 'local', scrollbarWidth: 'thin', scrollbarColor: 'rgba(0,0,0,.3) transparent' }}
            />
            <span role="status" className={`mt-2 font-mono text-[11px] ${err ? 'text-[#c0392b]' : 'text-[#2f7a4f]'}`}>
              {err || (status === 'sent' ? 'Posted. Thanks, I’ll get back to you.' : '')}
            </span>
          </div>
          <div className="relative flex flex-col justify-end gap-3">
            <span aria-hidden className="absolute right-0 top-0 hidden h-20 w-16 place-items-center border-2 border-dashed border-[#6e8bff] font-display text-2xl font-black text-[#6e8bff] sm:grid">AS</span>
            <span aria-hidden className="absolute right-12 top-10 hidden h-20 w-20 rounded-full border-2 border-[#b26bff]/60 sm:block" />
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink/50">To</p>
            <p className="font-serif text-xl">Adarsh Setty, Atlanta GA</p>
            <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.2em] text-ink/50">From</p>
            <input value={d.name} onChange={set('name')} placeholder="Your name" autoComplete="name" aria-label="Your name" className={line} />
            <input value={d.email} onChange={set('email')} placeholder="your@email.com" type="email" autoComplete="email" aria-label="Your email" className={line} />
            <Honeypot value={d.website} onChange={set('website')} />
            <button type="submit" disabled={status === 'sending'} className="mt-3 self-start rounded-full bg-ink px-6 py-2.5 font-mono text-[11px] uppercase tracking-[0.2em] text-paper disabled:opacity-60">
              {status === 'sending' ? 'Posting…' : status === 'sent' ? 'Posted ✓' : 'Post it →'}
            </button>
          </div>
        </form>
      </div>
      <button type="button" onClick={() => setFlipped((f) => !f)} className="mt-4 font-mono text-[11px] uppercase tracking-[0.2em] text-paper/50 hover:text-paper">
        ↺ Flip the card
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The section                                                         */
/* ------------------------------------------------------------------ */

export function ContactSection({ onSent }: { onSent?: () => void }) {
  return (
    <div className="relative px-5 pb-10 pt-28 sm:px-10">
      <div className="mx-auto mb-14 max-w-[1200px]">
        <h2 className="font-display text-[15vw] font-extrabold uppercase leading-[0.85] tracking-tight text-paper sm:text-[9vw] lg:text-[8.5rem]">Let’s talk.</h2>
        <p className="mt-4 max-w-[46ch] text-xl font-medium leading-snug text-paper sm:text-2xl">Internships, research, a project, or just hello. I read everything.</p>
      </div>
      <Postcard onSent={onSent} />
      <Socials className="mx-auto mt-12 grid max-w-[860px] sm:grid-cols-3 sm:gap-x-8" />
      <div className="mx-auto mt-20 flex max-w-[1200px] flex-col gap-4 border-t border-paper/10 pt-8 lg:flex-row lg:items-center lg:justify-between">
        <Where />
        <span className="font-mono text-[11px] text-paper/45">© {new Date().getFullYear()} Adarsh Setty</span>
        <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="self-start whitespace-nowrap rounded-full border border-paper/20 px-5 py-2 font-mono text-[11px] uppercase tracking-widest text-paper/70 transition-colors hover:bg-paper hover:text-ink lg:self-auto">
          Back to top ↑
        </button>
      </div>
    </div>
  );
}
