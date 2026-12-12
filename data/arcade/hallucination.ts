/* Hallucination Hunt: statements about Adarsh, made fresh each game from the site's own data.
   True ones are read straight from data/profile.ts and data/photos.ts. False ones swap in a real
   detail from somewhere else (another project's tool, another role, the wrong year), the way a
   model blends facts that sit near each other. Every reveal shows the true fact. */

import { awards, certifications, education, experience, projects } from '@/data/profile';
import { photos } from '@/data/photos';
import { shuffle } from '@/lib/arcade';

/** "a Volunteer", "an Engineer", "an ML Engineer", "a VP of …": acronyms go by how the letter sounds */
const withArticle = (role: string) => {
  const first = role.split(/\s/)[0];
  const acronym = first.length > 1 && first === first.toUpperCase();
  const vowel = acronym ? /^[AEFHILMNORSX]/.test(first) : /^[aeiou]/i.test(first);
  return `${vowel ? 'an' : 'a'} ${role}`;
};

export interface Claim {
  text: string;
  truth: boolean;
  /** the real fact, shown after answering */
  fact: string;
  topic: 'Projects' | 'Work' | 'Awards' | 'Certificates' | 'School' | 'Photos';
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const when = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
const year = (ym: string) => ym.slice(0, 4);
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
const coin = () => Math.random() < 0.5;
/** tools too general to make a clearly false claim ("built with JavaScript" is true of most web apps) */
const GENERIC = new Set(['JavaScript', 'TypeScript', 'Python', 'Node.js', 'React', 'NLP', 'Regex', 'SQLite', 'PostgreSQL']);
const title = (id: string) => projects.find((p) => p.id === id)?.title ?? id;

/* each maker returns one claim, true or false as asked, or null if it can't make that kind */
type Maker = (truth: boolean) => Claim | null;

const makers: Maker[] = [
  // a project and a tool in its stack
  (truth) => {
    const p = pick(projects.filter((x) => x.stack.length && x.tier <= 2));
    const real = pick(p.stack);
    // a fake tool must be clearly not part of it: no general languages, nothing sharing a name with its stack
    const first = (t: string) => t.toLowerCase().split(/[\s.]/)[0];
    const others = [...new Set(projects.flatMap((x) => x.stack))].filter((t) => !GENERIC.has(t) && !p.stack.some((u) => first(u) === first(t)));
    const tool = truth ? real : pick(others);
    return {
      topic: 'Projects',
      truth,
      text: `${p.title} is built with ${tool}.`,
      fact: `${p.title}’s stack: ${p.stack.join(', ')}.`,
    };
  },
  // a project and what it does
  (truth) => {
    const p = pick(projects.filter((x) => x.tier <= 2));
    const other = pick(projects.filter((x) => x.id !== p.id && x.tier <= 2));
    const what = (truth ? p : other).summary.replace(/\.$/, '');
    return {
      topic: 'Projects',
      truth,
      text: `${p.title}: ${/^[A-Z][a-z]/.test(what) ? what[0].toLowerCase() + what.slice(1) : what}.`,
      fact: `${p.title}: ${p.summary}`,
    };
  },
  // a project's year
  (truth) => {
    const p = pick(projects.filter((x) => x.date && !x.end && x.tier <= 2));
    const y = Number(year(p.date!));
    const shown = truth ? y : y + (coin() ? 1 : -1);
    return { topic: 'Projects', truth, text: `I shipped ${p.title} in ${shown}.`, fact: `${p.title} is from ${when(p.date!)}.` };
  },
  // a hackathon win and the project behind it
  (truth) => {
    const a = pick(awards);
    const other = pick(awards.filter((x) => x.project !== a.project));
    const proj = title(truth ? a.project! : other.project!);
    return {
      topic: 'Awards',
      truth,
      text: `I won ${a.title} at ${a.event} with ${proj}.`,
      fact: `${a.title} at ${a.event} (${when(a.date)}) went to ${title(a.project!)}.`,
    };
  },
  // a hackathon's year
  (truth) => {
    const a = pick(awards);
    const y = Number(year(a.date));
    const shown = truth ? y : y + (coin() ? 1 : -1);
    return { topic: 'Awards', truth, text: `${a.event} was in ${shown}.`, fact: `${a.event} was in ${when(a.date)}.` };
  },
  // a role at an organization
  (truth) => {
    const e = pick(experience);
    const roles = experience.filter((x) => x.org !== e.org && !experience.some((y) => y.org === e.org && y.role === x.role));
    const role = truth ? e.role : pick(roles).role;
    return { topic: 'Work', truth, text: `I was ${withArticle(role)} at ${e.org}.`, fact: `At ${e.org}: ${experience.filter((x) => x.org === e.org).map((x) => x.role).join(' and ')}.` };
  },
  // when a role started
  (truth) => {
    const e = pick(experience);
    const y = Number(year(e.start));
    const shown = truth ? year(e.start) : String(y + (coin() ? 1 : -1));
    return { topic: 'Work', truth, text: `I started at ${e.org} in ${shown}.`, fact: `${e.role} at ${e.org} started in ${when(e.start)}.` };
  },
  // a certificate and who issued it
  (truth) => {
    const c = pick(certifications);
    const issuers = [...new Set(certifications.map((x) => x.issuer))].filter((i) => i !== c.issuer);
    const issuer = truth ? c.issuer : pick(issuers);
    return { topic: 'Certificates', truth, text: `I have the “${c.title}” certificate from ${issuer}.`, fact: `“${c.title}” is from ${c.issuer} (${when(c.date)}).` };
  },
  // school facts
  (truth) => {
    const concentrations = education.concentrations ?? [];
    const facts: [string, string][] = [
      [`My minor is ${education.minor}.`, `My minor is Mathematics.`],
      [`My concentrations are ${concentrations.join(' and ')}.`, `My concentrations are Artificial Intelligence and Robotics.`],
      [`I graduate in ${year(education.graduation)}.`, `I graduate in ${Number(year(education.graduation)) - 1}.`],
      [`I study ${education.degree} at Georgia Tech.`, `I study B.S. Computer Engineering at Georgia Tech.`],
    ];
    const [real, fake] = pick(facts);
    return {
      topic: 'School',
      truth,
      text: truth ? real : fake,
      fact: `${education.degree} at Georgia Tech, minor in ${education.minor}, concentrations in ${concentrations.join(' and ')}, graduating ${when(education.graduation)}.`,
    };
  },
  // where a photograph was taken
  (truth) => {
    const withPlace = photos.filter((p) => p.place);
    const p = pick(withPlace);
    const places = [...new Set(withPlace.map((x) => x.place!))].filter((x) => x !== p.place);
    if (!truth && !places.length) return null;
    return { topic: 'Photos', truth, text: `I took “${p.title}” in ${truth ? p.place : pick(places)}.`, fact: `“${p.title}” was taken in ${p.place}.` };
  },
];

/** a fresh round: `n` statements, about half true, from a mix of topics, no repeats */
export function makeRound(n: number): Claim[] {
  const truths = shuffle(Array.from({ length: n }, (_, i) => i < Math.ceil(n / 2) - (coin() ? 1 : 0)));
  const out: Claim[] = [];
  const seen = new Set<string>();
  const order = shuffle(makers);
  for (let i = 0, tries = 0; out.length < n && tries < n * 40; tries++, i++) {
    const c = order[i % order.length](truths[out.length]);
    if (!c || seen.has(c.text)) continue;
    seen.add(c.text);
    out.push(c);
  }
  return out;
}
