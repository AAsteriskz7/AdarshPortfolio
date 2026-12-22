'use client';

/* The site terminal: ⌘K / Ctrl+K (or the >_ button in the top bar) opens a small shell window.
   Type a command (help, ls, projects, skills, whoami, contact…), or just start typing to search
   pages, projects and links; matches show under the prompt and Enter opens the highlighted one.
   Everything it lists comes from the site's own data. */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { usePathname, useRouter } from 'next/navigation';
import { awards, certifications, education, experience, profile, projects, skills } from '@/data/profile';
import { photos } from '@/data/photos';
import { issued } from '@/data/work';
import { PLATFORMS } from '@/lib/feeds';
import { useExperience } from './ExperienceProvider';
import { buildHeap, GarbageCollector, type GcResult, type Heap } from './GarbageCollector';
import s from './CommandTerminal.module.css';

type Item = { id: string; label: string; hint: string; keywords: string; run: () => void };
type Line = { id: number; cmd?: string; out?: ReactNode };

const PAGES = [
  { href: '/', label: 'Home' },
  { href: '/work', label: 'Work' },
  { href: '/writing', label: 'Writing' },
  { href: '/photography', label: 'Photography' },
  { href: '/archive', label: 'Archive' },
  { href: '/arcade', label: 'Arcade' },
];
const COMMANDS: [string, string][] = [
  ['help', 'list these commands'],
  ['ls', 'list the pages'],
  ['cd <page>', 'go to a page, e.g. cd work'],
  ['projects', 'the main projects'],
  ['cat <project>', 'a project’s details, e.g. cat autotrade'],
  ['grep <word>', 'projects that use something, e.g. grep python'],
  ['experience', 'roles, newest first'],
  ['awards', 'awards and honors'],
  ['now', 'what I’m working on & reading'],
  ['certs', 'certificates'],
  ['posts', 'my latest writing'],
  ['photos', 'photographs in the Darkroom'],
  ['skills', 'what I work with most'],
  ['whoami', 'who I am'],
  ['neofetch', 'the system card'],
  ['time', 'what time it is for me'],
  ['games', 'open the arcade'],
  ['gc', 'collect the garbage on screen (a game)'],
  ['socials', 'where to find me'],
  ['contact', 'send me a note'],
  ['mode <simple|advanced>', 'switch the home page’s look'],
  ['sound <on|off>', 'music in Advanced'],
  ['theme <colour>', 'green, amber, violet, blue or white'],
  ['clear', 'clear the screen'],
  ['exit', 'close the terminal'],
];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ym = (d?: string) => (d === 'present' ? 'now' : d ? `${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}` : '');
const THEMES: Record<string, string> = { green: '#7dffb3', amber: '#ffb547', violet: '#b49bff', blue: '#7fb2ff', white: '#f2f2f2' };
const ASCII = String.raw`    _    ____
   / \  / ___|
  / _ \ \___ \
 / ___ \ ___) |
/_/   \_\____/`;
/** every command name the terminal knows, hidden ones included */
const NAMES = new Set([
  'help', 'ls', 'cd', 'open', 'projects', 'cat', 'grep', 'experience', 'awards', 'now', 'certs', 'posts', 'photos', 'skills', 'whoami', 'neofetch', 'time', 'date',
  'socials', 'games', 'arcade', 'gc', 'snake', 'contact', 'mode', 'sound', 'theme', 'sudo', 'clear', 'exit', 'quit',
  'rm', 'vim', 'vi', 'nvim', ':q', ':q!', ':wq', 'nano', 'emacs', 'hello', 'hi', 'hey', 'coffee', 'brew', 'make', 'ping', 'pwd', 'echo', 'history', 'git', 'man',
]);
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
  const [theme, setTheme] = useState('green');
  useEffect(() => {
    try {
      const saved = localStorage.getItem('term-theme');
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved && THEMES[saved]) setTheme(saved);
    } catch {}
  }, []);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const nextId = useRef(1);
  const [heap, setHeap] = useState<Heap | null>(null);
  const playing = useRef(false);
  useEffect(() => {
    playing.current = !!heap;
  }, [heap]);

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
    const id = nextId.current++;
    setLines((ls) => [...ls, { id, cmd, out }]);
    return id;
  }, []);
  // a slow command (posts) prints a placeholder line, then fills it in
  const fill = (id: number, out: ReactNode) => setLines((ls) => ls.map((l) => (l.id === id ? { ...l, out } : l)));
  const findProject = (q: string) => {
    const k = q.toLowerCase().trim();
    if (!k) return undefined;
    return (
      projects.find((p) => p.id === k || p.title.toLowerCase() === k) ??
      projects.find((p) => p.title.toLowerCase().startsWith(k)) ??
      projects.find((p) => p.title.toLowerCase().includes(k) || p.id.includes(k))
    );
  };
  const openProject = (id: string) => {
    const c = issued.find((d) => d.projectId === id);
    const p = projects.find((x) => x.id === id);
    const link = p?.links?.demo ?? p?.links?.site ?? p?.links?.store ?? p?.links?.repo;
    go(c ? `/work/${c.slug}` : (link ?? `/archive?q=${encodeURIComponent(p?.title ?? id)}`));
  };
  const rows = (list: { key: string; label: string; hint: string; run: () => void }[]) => (
    <ul className={s.list}>
      {list.map((r) => (
        <li key={r.key}>
          <button type="button" onClick={r.run}>
            {r.label}
          </button>
          <span>{r.hint}</span>
        </li>
      ))}
    </ul>
  );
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

  /* ---------- gc: the screen becomes the game board ---------- */
  const startGc = () => {
    const body = scrollRef.current;
    if (!body) return;
    // the board's size in cells: big cells (16 × 24px), as many as fit the terminal
    const cols = Math.max(20, Math.floor((body.clientWidth - 36) / 16));
    const phone = window.innerWidth < 600;
    // on a phone the window grows to nearly full height while playing, so the board stands tall (portrait)
    const room = phone ? window.innerHeight - 40 - 124 : Math.min(560, window.innerHeight - 120) - 150;
    const rows = Math.max(9, Math.min(phone ? 30 : 16, Math.floor(room / 24)));
    const blocks: { text: string; kind: 0 | 1 }[] = [];
    for (const l of lines) {
      if (l.cmd !== undefined) blocks.push({ text: l.cmd, kind: 1 });
      const out = body.querySelector<HTMLElement>(`[data-line="${l.id}"] .${s.out}`);
      if (out?.innerText.trim()) blocks.push({ text: out.innerText, kind: 0 });
    }
    // leftovers for a sparse screen: bits of the site and a few classic pieces of garbage
    const filler = [
      ...projects.map((p) => p.title),
      ...skills.filter((k) => k.level === 'core').map((k) => k.name),
      ...awards.map((a) => a.event),
      ...photos.map((p) => p.title),
      ...COMMANDS.map(([c]) => c.split(' ')[0]),
      ...['node_modules', 'TODO: fix later', "console.log('here')", 'undefined', 'NaN', '// legacy', 'final_v2_FINAL', 'tmp.txt', 'null', '[object Object]', 'coffee', '404'],
    ];
    setHeap(buildHeap(blocks, cols, rows, filler));
  };
  const endGc = (r: GcResult) => {
    setHeap(null);
    const id = nextId.current++;
    setLines([
      ...(r.left ? [{ id, out: <pre className={`${s.pre} ${s.dim}`}>{r.left}</pre> }] : []),
      {
        id: nextId.current++,
        cmd: 'gc',
        out: (
          <p>
            <span className={r.reason.startsWith('Heap clean') ? s.ok : s.err}>{r.reason}</span> Freed {r.freed} bytes.{' '}
            {r.record ? <span className={s.acc}>New best.</span> : `Best: ${r.best}.`} Type <code>gc</code> to go again.
          </p>
        ),
      },
    ]);
    setTimeout(() => inputRef.current?.focus(), 30);
  };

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
            <li className={s.tip}>Or just start typing to search pages and projects. (There are a few hidden commands too.)</li>
          </ul>,
        );
      case 'ls':
        if (/-\w*a/.test(arg))
          return print(
            text,
            <pre className={s.pre}>{`drwxr-xr-x  projects/
drwxr-xr-x  writing/
drwxr-xr-x  photos/
-rw-r--r--  about.txt
-rw-------  .secrets
-rw-r--r--  .coffee`}</pre>,
          );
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
      case 'cat': {
        const q = rest.join(' ');
        if (!q) return print(text, <span>usage: cat &lt;project&gt;, e.g. cat autotrade. Try projects for a list.</span>);
        if (q === '.secrets') return print(text, <span>There are no secrets here. Only side projects that shipped.</span>);
        if (q === '.coffee') return print(text, <span>☕ empty. Again.</span>);
        if (q === 'about.txt') return run('whoami');
        const p = findProject(q);
        if (!p) return print(text, <span className={s.err}>cat: {q}: no such project. Try grep {q}, or projects.</span>);
        const c = issued.find((d) => d.projectId === p.id);
        const links = Object.entries(p.links ?? {}).filter(([, u]) => u) as [string, string][];
        const linkName = (k: string) => ({ repo: 'Code', store: 'Store page', devpost: 'Devpost', demo: 'Live demo', site: 'Live site', press: 'In the news' })[k] ?? k;
        return print(
          text,
          <div className={s.card}>
            <p className={s.cardTitle}>
              {p.title} <span>{[ym(p.date), p.status].filter(Boolean).join(' · ')}</span>
            </p>
            <p>{p.summary}</p>
            {p.stack.length > 0 && <p className={s.dim}>stack: {p.stack.join(', ')}</p>}
            {rows([
              ...(c ? [{ key: 'case', label: `Read the ${c.kind.toLowerCase()}`, hint: c.no, run: () => go(`/work/${c.slug}`) }] : []),
              ...links.map(([k, u]) => ({ key: k, label: linkName(k), hint: 'link', run: () => go(u) })),
            ])}
            {(() => {
              // other projects whose names also match, e.g. AutoTrade V4 for "cat autotrade"
              const also = projects.filter((x) => x.id !== p.id && x.title.toLowerCase().includes(q.toLowerCase()));
              return also.length > 0 && (
                <div className={s.also}>
                  <p className={s.dim}>also matches:</p>
                  {rows(also.map((x) => ({ key: x.id, label: x.title, hint: `cat ${x.title.toLowerCase()}`, run: () => run(`cat ${x.title.toLowerCase()}`) })))}
                </div>
              );
            })()}
          </div>,
        );
      }
      case 'grep': {
        const q = rest.join(' ').toLowerCase();
        if (!q) return print(text, <span>usage: grep &lt;word&gt;, e.g. grep python</span>);
        const hits = projects.filter((p) => `${p.title} ${p.summary} ${p.stack.join(' ')}`.toLowerCase().includes(q));
        if (!hits.length) return print(text, <span className={s.err}>no projects match “{q}”.</span>);
        return print(
          text,
          <div>
            <p className={s.dim}>
              {hits.length} project{hits.length === 1 ? '' : 's'} match “{q}”:
            </p>
            {rows(hits.map((p) => ({ key: p.id, label: p.title, hint: p.stack.find((x) => x.toLowerCase().includes(q)) ?? ym(p.date), run: () => openProject(p.id) })))}
          </div>,
        );
      }
      case 'experience':
        return print(
          text,
          rows(
            [...experience]
              .sort((a, b) => b.start.localeCompare(a.start))
              .map((e) => ({ key: e.id, label: `${e.role}, ${e.org}`, hint: `${ym(e.start)} – ${ym(e.end)}`, run: () => go(`/archive?q=${encodeURIComponent(e.org)}`) })),
          ),
        );
      case 'awards':
        return print(
          text,
          rows(awards.map((a) => ({ key: a.id, label: `${a.title}, ${a.event}`, hint: ym(a.date), run: () => (a.project ? openProject(a.project) : go(`/archive?q=${encodeURIComponent(a.event)}`)) }))),
        );
      case 'now':
        return print(
          text,
          rows([
            { key: 'building', label: profile.focus.building, hint: 'building', run: () => go('/#now') },
            { key: 'exploring', label: profile.focus.exploring, hint: 'exploring', run: () => go('/#now') },
            ...(profile.focus.reading ? [{ key: 'reading', label: profile.focus.reading, hint: 'reading', run: () => go('/#now') }] : []),
          ]),
        );
      case 'certs':
        return print(text, rows([...certifications].sort((a, b) => b.date.localeCompare(a.date)).map((c) => ({ key: c.id, label: c.title, hint: c.issuer, run: () => go(c.url) }))));
      case 'photos':
        return print(text, rows(photos.map((ph) => ({ key: ph.slug, label: ph.title, hint: ph.place ?? '', run: () => go('/photography') }))));
      case 'posts': {
        const id = print(text, <span className={s.dim}>fetching the latest from each platform…</span>);
        fetch('/api/posts')
          .then((r) => (r.ok ? r.json() : Promise.reject(new Error('feed'))))
          .then((list: { platform: string; title?: string; url: string; date?: string }[]) =>
            fill(id, rows(list.map((x) => ({ key: x.platform, label: x.title ?? `${x.platform} profile`, hint: `${x.platform}${x.date ? ` · ${ym(x.date)}` : ''}`, run: () => go(x.url) })))),
          )
          .catch(() => fill(id, <span className={s.err}>couldn’t reach the feeds right now. The Writing page has everything: cd writing</span>));
        return;
      }
      case 'time':
      case 'date': {
        const now = new Date();
        const clock = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' }).format(now);
        const hour = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }).format(now));
        return print(
          text,
          <div>
            <p>
              It’s {clock} in Atlanta.{hour < 6 ? ' Adarsh is probably asleep, but leave a note and he’ll see it in the morning.' : ' Leave a note and he’ll get back to you.'}
            </p>
            {linkList(items.filter((it) => it.id === 'act-contact'))}
          </div>,
        );
      }
      case 'neofetch': {
        const stack = skills.filter((k) => k.level === 'core').map((k) => k.name);
        return print(
          text,
          <div className={s.neo}>
            <pre className={s.ascii}>{ASCII}</pre>
            <div>
              <p className={s.acc}>adarsh@portfolio</p>
              <p className={s.dim}>----------------</p>
              <p>
                <b>OS</b> Georgia Tech, {education.degree.replace('B.S. ', '')} ’{education.graduation.slice(2, 4)}
              </p>
              <p>
                <b>Host</b> {profile.location}
              </p>
              <p>
                <b>Focus</b> engineering · product · AI safety
              </p>
              <p>
                <b>Stack</b> {stack.join(', ')}
              </p>
              <p>
                <b>Projects</b> {projects.length} · <b>Roles</b> {experience.length} · <b>Awards</b> {awards.length} · <b>Certs</b> {certifications.length}
              </p>
              <p>
                <b>Status</b> {profile.status}
              </p>
              <p>
                <b>Shell</b> portfolio-sh
              </p>
              <p className={s.swatches} aria-hidden>
                {[...Object.values(THEMES), '#ff5f57', '#febc2e'].map((c) => (
                  <i key={c} style={{ background: c }} />
                ))}
              </p>
            </div>
          </div>,
        );
      }
      case 'theme': {
        if (THEMES[arg]) {
          setTheme(arg);
          try {
            localStorage.setItem('term-theme', arg);
          } catch {}
          return print(text, <span>theme set to {arg}.</span>);
        }
        return print(text, <span>theme is {theme}. Choose one of: {Object.keys(THEMES).join(', ')}.</span>);
      }
      /* ---------- the hidden ones ---------- */
      case 'rm':
        return print(text, <span className={s.err}>rm: permission denied. Nice try; this portfolio is read-only.</span>);
      case 'vim':
      case 'vi':
      case 'nvim':
        return print(text, <span>You’re in vim now. There is no way out. (Kidding. Type :q)</span>);
      case ':q':
      case ':q!':
      case ':wq':
        return print(text, <span className={s.ok}>Freedom. You’ve escaped vim, which puts you ahead of most developers.</span>);
      case 'nano':
        return print(text, <span>nano. Respectable.</span>);
      case 'emacs':
        return print(text, <span>emacs is a great operating system. It just needs a good text editor.</span>);
      case 'hello':
      case 'hi':
      case 'hey':
        return print(text, <span>Hey! Have a look around (try help), or type contact to say hi properly.</span>);
      case 'make':
        if (arg !== 'coffee') return print(text, <span className={s.err}>make: *** No rule to make target ‘{rest.join(' ') || 'anything'}’. Stop.</span>);
        return print(text, <span>Error 418: I’m a teapot.</span>);
      case 'coffee':
      case 'brew':
        return print(text, <span>Error 418: I’m a teapot.</span>);
      case 'ping':
        return print(text, <span>pong</span>);
      case 'pwd':
        return print(text, <span>/home/adarsh/portfolio</span>);
      case 'echo':
        return print(text, <span>{rest.join(' ')}</span>);
      case 'history':
        return print(text, <pre className={s.pre}>{history.map((h, i) => `${String(i + 1).padStart(3)}  ${h}`).join('\n') || '(empty)'}</pre>);
      case 'git':
        if (arg === 'status') return print(text, <span>On branch main. Nothing to commit; everything shipped.</span>);
        if (arg === 'blame') return print(text, <span>It was me. It’s always me.</span>);
        if (arg.startsWith('push')) return print(text, <span className={s.err}>Whoa. Not on main.</span>);
        return print(text, <span>git: try git status or git blame.</span>);
      case 'man':
        if (!arg || arg === 'adarsh')
          return print(
            text,
            <pre className={s.pre}>{`ADARSH(1)                 User Commands                 ADARSH(1)

NAME
     adarsh - engineer, product builder, AI safety

SYNOPSIS
     adarsh [--build] [--write] [--ship]

DESCRIPTION
     ${profile.headline.default}
     ${education.degree}, Georgia Tech, class of ${education.graduation.slice(0, 4)}.

SEE ALSO
     contact(1), projects(1), posts(1)`}</pre>,
          );
        return print(text, <span>No manual entry for {arg}. Try man adarsh.</span>);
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
      case 'games':
      case 'arcade':
        return go('/arcade');
      case 'gc':
      case 'snake':
        return startGc();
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
        return print(text, <span className={s.err}>recruiter is not in the sudoers file. This incident will be reported.</span>);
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
    return NAMES.has(c);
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
      } else if (e.key === 'Escape' && !playing.current) setOpen(false);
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
    setLines((ls) =>
      ls.length
        ? ls
        : [
            {
              id: nextId.current++,
              out: (
                <div>
                  <p className={s.welcome}>
                    Welcome. Type <code>help</code> for commands, or start typing to search pages and projects.
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                    {(['now', 'projects', 'awards', 'neofetch', 'games', 'contact'] as const).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => run(c)}
                        style={{
                          padding: '3px 9px',
                          borderRadius: 999,
                          border: '1px solid rgba(255,255,255,.16)',
                          background: 'rgba(255,255,255,.05)',
                          color: 'inherit',
                          font: 'inherit',
                          fontSize: 12,
                          cursor: 'pointer',
                        }}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
              ),
            },
          ],
    );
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
      <div className={s.window} data-game={heap ? '' : undefined} role="dialog" aria-modal="true" aria-label="Site terminal" style={{ ['--acc' as string]: THEMES[theme] }}>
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
          {heap ? (
            <GarbageCollector heap={heap} onExit={endGc} />
          ) : (
            <>
          {lines.map((l) => (
            <div key={l.id} className={s.entry} data-line={l.id}>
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
            </>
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
