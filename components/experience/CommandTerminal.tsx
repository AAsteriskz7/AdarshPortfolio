'use client';

/* The site terminal: ⌘K / Ctrl+K (or the >_ button in the top bar) opens a small shell window.
   Type a command (help, ls, projects, skills, whoami, contact…), or just start typing to search
   pages, projects and links; matches show under the prompt and Enter opens the highlighted one.
   Everything it lists comes from the site's own data. */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { usePathname, useRouter } from 'next/navigation';
import { education, profile, projects, skills } from '@/data/profile';
import { issued } from '@/data/work';
import { PLATFORMS } from '@/lib/feeds';
import { useExperience } from './ExperienceProvider';
import s from './CommandTerminal.module.css';

type Item = { id: string; label: string; hint: string; keywords: string; run: () => void };
type Line = { id: number; cmd?: string; out?: ReactNode };

const PAGES = [
  { href: '/', label: 'Home' },
  { href: '/work', label: 'Work' },
  { href: '/writing', label: 'Writing' },
  { href: '/photography', label: 'Photography' },
  { href: '/archive', label: 'Archive' },
];
const COMMANDS: [string, string][] = [
  ['help', 'list these commands'],
  ['ls', 'list the pages'],
  ['cd <page>', 'go to a page, e.g. cd work'],
  ['projects', 'the main projects'],
  ['skills', 'what I work with most'],
  ['whoami', 'who I am'],
  ['socials', 'where to find me'],
  ['contact', 'send me a note'],
  ['mode <simple|advanced>', 'switch the home page’s look'],
  ['sound <on|off>', 'music in Advanced'],
  ['clear', 'clear the screen'],
  ['exit', 'close the terminal'],
];
const GROUP_NAMES: Record<string, string> = { language: 'Languages', frontend: 'Frontend', backend: 'Backend', data: 'Data', ai: 'AI', devops: 'DevOps', product: 'Product', design: 'Design' };

export function CommandTerminal({ open, setOpen }: { open: boolean; setOpen: (v: boolean | ((o: boolean) => boolean)) => void }) {
  const router = useRouter();
  const path = usePathname() ?? '/';
  const { config, setMode, setSound } = useExperience();
  const [input, setInput] = useState('');
  const [sel, setSel] = useState(0);
  const [lines, setLines] = useState<Line[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [hIdx, setHIdx] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const nextId = useRef(1);

  const close = useCallback(() => setOpen(false), [setOpen]);
  const go = useCallback(
    (href: string) => {
      close();
      if (href.startsWith('http')) window.open(href, '_blank', 'noopener,noreferrer');
      else if (href === '/#contact') {
        if (path === '/') document.querySelector('#contact')?.scrollIntoView({ behavior: 'smooth' });
        else window.location.assign('/#contact'); // a full load, so the page lands on the form
      } else router.push(href);
    },
    [close, path, router],
  );
  const switchMode = useCallback(
    (m: 'simple' | 'advanced') => {
      setMode(m);
      if (path !== '/') go('/');
      else close();
    },
    [setMode, path, go, close],
  );

  /* ---------- everything the search can find ---------- */
  const items = useMemo<Item[]>(() => {
    const caseFor = (id: string) => issued.find((d) => d.projectId === id);
    return [
      ...PAGES.map((p) => ({ id: `page-${p.href}`, label: p.label, hint: 'page', keywords: p.href, run: () => go(p.href) })),
      ...issued.map((d) => ({ id: `case-${d.slug}`, label: `${d.title} ${d.kind.toLowerCase()}`, hint: d.no, keywords: d.summary, run: () => go(`/work/${d.slug}`) })),
      ...projects
        .filter((p) => !caseFor(p.id))
        .map((p) => {
          const link = p.links?.demo ?? p.links?.site ?? p.links?.store ?? p.links?.repo;
          return {
            id: `proj-${p.id}`,
            label: p.title,
            hint: 'project',
            keywords: `${p.summary} ${p.stack.join(' ')}`,
            run: () => go(link ?? `/archive?q=${encodeURIComponent(p.title)}`),
          };
        }),
      { id: 'act-contact', label: 'Send a note', hint: 'contact', keywords: 'contact email message hire', run: () => go('/#contact') },
      { id: 'act-simple', label: 'Switch to Simple', hint: 'mode', keywords: 'mode simple light', run: () => switchMode('simple') },
      { id: 'act-advanced', label: 'Switch to Advanced', hint: 'mode', keywords: 'mode advanced dark', run: () => switchMode('advanced') },
      ...profile.socials.map((x) => ({ id: `social-${x.label}`, label: x.label, hint: 'link', keywords: 'social', run: () => go(x.url) })),
      ...PLATFORMS.map((x) => ({ id: `write-${x.id}`, label: `${x.name}`, hint: 'writing', keywords: 'blog posts articles', run: () => go(x.profile) })),
    ];
  }, [go, switchMode]);

  const query = input.trim().toLowerCase();
  const matches = useMemo(() => {
    if (!query) return [];
    const score = (it: Item) => {
      const l = it.label.toLowerCase();
      if (l.startsWith(query)) return 3;
      if (l.split(/\s+/).some((w) => w.startsWith(query))) return 2;
      if (l.includes(query)) return 1;
      if (it.keywords.toLowerCase().includes(query)) return 0.5;
      return 0;
    };
    return items
      .map((it) => ({ it, sc: score(it) }))
      .filter((x) => x.sc > 0)
      .sort((a, b) => b.sc - a.sc)
      .slice(0, 6)
      .map((x) => x.it);
  }, [items, query]);

  /* ---------- output helpers ---------- */
  const print = useCallback((cmd: string | undefined, out?: ReactNode) => {
    setLines((ls) => [...ls, { id: nextId.current++, cmd, out }]);
  }, []);
  const linkList = (list: Item[]) => (
    <ul className={s.list}>
      {list.map((it) => (
        <li key={it.id}>
          <button type="button" onClick={it.run}>
            {it.label}
          </button>
          <span>{it.hint}</span>
        </li>
      ))}
    </ul>
  );
  const find = (q: string) => items.find((it) => it.id.startsWith('page-') && it.label.toLowerCase() === q.replace(/^\//, '').replace(/^$/, 'home'));

  /* ---------- commands ---------- */
  const run = (raw: string) => {
    const text = raw.trim();
    const [cmd = '', ...rest] = text.split(/\s+/);
    const arg = rest.join(' ').toLowerCase();
    switch (cmd.toLowerCase()) {
      case 'help':
        return print(
          text,
          <ul className={s.help}>
            {COMMANDS.map(([c, d]) => (
              <li key={c}>
                <code>{c}</code>
                <span>{d}</span>
              </li>
            ))}
            <li className={s.tip}>Or just start typing to search pages and projects.</li>
          </ul>,
        );
      case 'ls':
        return print(text, linkList(items.filter((it) => it.id.startsWith('page-'))));
      case 'cd':
      case 'open': {
        const page = find(arg || 'home');
        if (page) return page.run();
        return print(text, <span className={s.err}>no such page: {arg}. Try ls.</span>);
      }
      case 'projects': {
        const top = projects.filter((p) => p.tier === 1).map((p) => items.find((it) => it.id === `proj-${p.id}`) ?? items.find((it) => it.id.startsWith('case-') && it.label.startsWith(p.title)));
        return print(text, linkList(top.filter((x): x is Item => Boolean(x))));
      }
      case 'skills': {
        const core = skills.filter((k) => k.level === 'core');
        const groups = Object.keys(GROUP_NAMES).filter((g) => core.some((k) => k.group === g));
        return print(
          text,
          <ul className={s.help}>
            {groups.map((g) => (
              <li key={g}>
                <code>{GROUP_NAMES[g]}</code>
                <span>
                  {core
                    .filter((k) => k.group === g)
                    .map((k) => k.name)
                    .join(', ')}
                </span>
              </li>
            ))}
          </ul>,
        );
      }
      case 'whoami':
        return print(
          text,
          <p>
            {profile.name}. {education.degree} at Georgia Tech, class of {education.graduation.slice(0, 4)}, in {profile.location}. {profile.headline.default}
          </p>,
        );
      case 'socials':
        return print(text, linkList(items.filter((it) => it.id.startsWith('social-') || it.id.startsWith('write-'))));
      case 'contact':
        return go('/#contact');
      case 'mode':
        if (arg === 'simple' || arg === 'advanced') return switchMode(arg);
        return print(text, <span>mode is {config.mode}. Use mode simple or mode advanced.</span>);
      case 'sound':
        if (arg === 'on' || arg === 'off') {
          setSound(arg === 'on');
          return print(text, <span>sound {arg}{arg === 'on' && config.mode !== 'advanced' ? ' (you’ll hear it in Advanced)' : ''}.</span>);
        }
        return print(text, <span>sound is {config.sound ? 'on' : 'off'}. Use sound on or sound off.</span>);
      case 'sudo':
        if (arg === 'hire-adarsh' || arg === 'hire adarsh')
          return print(
            text,
            <div className={s.sudo}>
              <p>[sudo] password for recruiter: ••••••••</p>
              <p className={s.ok}>Access granted. {profile.status}.</p>
              {linkList(items.filter((it) => it.id === 'act-contact' || it.id === 'social-LinkedIn'))}
            </div>,
          );
        return print(text, <span className={s.err}>nice try.</span>);
      case 'clear':
        return setLines([]);
      case 'exit':
      case 'quit':
        return close();
      default:
        return print(text, <span className={s.err}>command not found: {cmd}. Type help, or pick a match below while you type.</span>);
    }
  };

  const isCommand = (t: string) => {
    const c = t.trim().split(/\s+/)[0]?.toLowerCase();
    return ['help', 'ls', 'cd', 'open', 'projects', 'skills', 'whoami', 'socials', 'contact', 'mode', 'sound', 'sudo', 'clear', 'exit', 'quit'].includes(c);
  };

  const submit = () => {
    const text = input.trim();
    if (!text) return;
    setHistory((h) => [...h, text]);
    setHIdx(-1);
    setInput('');
    setSel(0);
    if (isCommand(text)) run(text);
    else if (matches[sel]) {
      print(text);
      matches[sel].run();
    } else run(text);
  };

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submit();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const d = e.key === 'ArrowDown' ? 1 : -1;
      if (matches.length && !isCommand(input)) setSel((i) => (i + d + matches.length) % matches.length);
      else if (history.length) {
        const next = hIdx === -1 ? (d < 0 ? history.length - 1 : -1) : hIdx + d;
        if (next < 0 || next >= history.length) {
          setHIdx(-1);
          setInput('');
        } else {
          setHIdx(next);
          setInput(history[next]);
        }
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const c = COMMANDS.map(([x]) => x.split(' ')[0]).find((x) => x.startsWith(query));
      if (query && c) setInput(`${c} `);
      else if (matches[sel]) setInput(matches[sel].label);
    }
  };

  /* ---------- open, close, keyboard shortcut ---------- */
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setOpen]);

  useEffect(() => {
    if (!open) {
      returnFocus.current?.focus?.();
      return;
    }
    returnFocus.current = document.activeElement as HTMLElement | null;
    setLines((ls) => (ls.length ? ls : [{ id: nextId.current++, out: <p className={s.welcome}>Welcome. Type <code>help</code> for commands, or start typing to search pages and projects.</p> }]));
    const t = setTimeout(() => inputRef.current?.focus(), 30);
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = 'hidden';
    return () => {
      clearTimeout(t);
      html.style.overflow = prev;
    };
  }, [open]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [lines, matches.length]);

  if (!open) return null;
  // drawn on the page's top layer, so no section of any page can sit over it
  return createPortal(
    <div className={s.backdrop} onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className={s.window} role="dialog" aria-modal="true" aria-label="Site terminal">
        <div className={s.chrome}>
          <span className={s.dots} aria-hidden>
            <i />
            <i />
            <i />
          </span>
          <span className={s.title}>adarsh@portfolio: ~</span>
          <button type="button" className={s.esc} onClick={close}>
            esc
          </button>
        </div>
        <div ref={scrollRef} className={s.body} data-lenis-prevent onClick={() => inputRef.current?.focus()}>
          {lines.map((l) => (
            <div key={l.id} className={s.entry}>
              {l.cmd !== undefined && (
                <p className={s.cmd}>
                  <span className={s.prompt}>~ $</span> {l.cmd}
                </p>
              )}
              {l.out && <div className={s.out}>{l.out}</div>}
            </div>
          ))}
          <div className={s.inputRow}>
            <label htmlFor="term-input" className={s.prompt}>
              ~ $
            </label>
            <input
              id="term-input"
              ref={inputRef}
              autoFocus
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                setSel(0);
              }}
              onKeyDown={onKey}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              role="combobox"
              aria-expanded={matches.length > 0}
              aria-controls="term-matches"
              aria-activedescendant={matches[sel] ? `term-${matches[sel].id}` : undefined}
              aria-label="Type a command or search"
              className={s.input}
            />
          </div>
          {matches.length > 0 && !isCommand(input) && (
            <ul id="term-matches" role="listbox" className={s.matches}>
              {matches.map((m, i) => (
                <li
                  key={m.id}
                  id={`term-${m.id}`}
                  role="option"
                  aria-selected={i === sel}
                  onMouseEnter={() => setSel(i)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    print(input.trim());
                    setInput('');
                    m.run();
                  }}
                >
                  <span>{m.label}</span>
                  <em>{m.hint}</em>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className={s.footer} aria-hidden>
          <span>↑↓ choose</span>
          <span>↵ open</span>
          <span>tab complete</span>
          <span>esc close</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
