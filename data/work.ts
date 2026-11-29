/* The Work room's drawing register: deep dives, as engineering drawing sets.
   - Case studies: a whole project, sheet by sheet (spec, architecture, decisions, figures).
   - Concepts: one idea explained around one diagram.
   Only `Issued` sets have a page (/work/<slug>); the rest show in the register as planned.

   To issue a new set: give it a `sheet` (the page's content, below) and set status to 'Issued'.
   The page template (components/rooms/Blueprint.tsx) draws everything from `sheet`. Its
   architecture diagram is either a hand-drawn one registered in components/rooms/diagrams, or,
   if there isn't one, drawn automatically from `sheet.stages`.
   `stages` (top level) is only for the little preview of sets that have no `sheet` yet. */

import { projects } from './profile';

export type SetKind = 'Case study' | 'Concept';
export type SetStatus = 'Issued' | 'In progress' | 'Planned';

/** Everything on a drawing set's page. */
export interface Sheet {
  /** the big title, one entry per line */
  titleLines: string[];
  /** the measurement line under the title */
  dimension: string;
  /** title block: what it is, and its status (live shows green) */
  type: string;
  status: string;
  live?: boolean;
  /** sheet 02: key / value rows */
  spec: [string, string][];
  /** sheet 03: the architecture, stage by stage */
  stages: { title: string; text: string }[];
  /** a small note drawn on the diagram's frame */
  diagramNote?: string;
  /** sheet 04: the decisions */
  notes: { label: string; text: string }[];
  /** sheet 05: numbers that count up */
  figures: { n: number; suffix?: string; label: string; decimals?: number }[];
}

export interface DrawingSet {
  slug: string;
  /** register number, e.g. CS-01 for case studies, CN-01 for concepts */
  no: string;
  title: string;
  kind: SetKind;
  status: SetStatus;
  /** YYYY-MM it was issued */
  date?: string;
  summary: string;
  /** the page's content; issued sets need one */
  sheet?: Sheet;
  /** preview stages for sets without a sheet; leave out until the diagram is actually known */
  stages?: string[];
  /** the project it's about, so the archive can link to it */
  projectId?: string;
}

const project = (id: string) => projects.find((p) => p.id === id);
const summaryOf = (id: string) => project(id)?.summary ?? '';
/** design notes straight from a project's resume bullets, by their labels */
const notesFrom = (id: string, labels: string[]) =>
  labels.map((label) => {
    const b = project(id)?.bullets.find((x) => x.label === label);
    return { label, text: b?.text ?? '' };
  });

export const drawingSets: DrawingSet[] = [
  {
    slug: 'autotrade-v4',
    no: 'CS-01',
    title: 'AutoTrade V4',
    kind: 'Case study',
    status: 'Issued',
    date: '2026-11',
    summary: summaryOf('autotrade-v4'),
    projectId: 'autotrade-v4',
    sheet: {
      titleLines: ['AutoTrade', 'V4'],
      dimension: 'Paper → live capital in 5 weeks',
      type: 'Trading system',
      status: '● Live',
      live: true,
      spec: [
        ['Language', 'Python 3.11, vanilla JavaScript'],
        ['Concurrency', 'asyncio'],
        ['Models', 'Gemini API + open-weight models'],
        ['Deploy', 'Railway · 4 isolated containers'],
        ['Assets', 'Equities · leveraged ETFs · spot crypto'],
        ['Testing', 'pytest, 1,400+ cases'],
        ['Auth', 'WebAuthn passkeys'],
        ['Account', '$500 live cash account'],
      ],
      stages: [
        { title: 'Market data', text: 'Multi-asset execution across equities, leveraged ETFs and spot crypto, deployed on Railway across 4 isolated containers.' },
        { title: 'Agent layer', text: 'Paper-trading bots route to free open-weight models; paid models are reserved for live multi-agent consensus checks. Monthly LLM costs down 92%.' },
        { title: 'Risk core', text: 'A synchronous pre-trade engine enforcing 9 gates, including Quarter-Kelly CVaR sizing and wash-sale checks. Single-trade exposure capped at 1.5%.' },
        { title: 'Settlement & execution', text: 'Tracks SEC Reg-T T+1 settled cash, maps signals to whole-share leveraged ETFs, and syncs broker OTO bracket orders with automated stop validation.' },
        { title: 'Monitoring', text: 'A live dashboard over Server-Sent Events behind WebAuthn passkeys. Live anomalies became automated circuit breakers and market-open blackouts.' },
      ],
      diagramNote: '×4 isolated containers · Railway',
      notes: notesFrom('autotrade-v4', ['Settlement & Execution Logic', 'LLM Cost Optimization', 'Order Execution & Testing', 'Real-Time Frontend & Auth', 'Operational Risk & Incident Response', 'Automated Compliance']),
      figures: [
        { n: 9, label: 'Pre-trade risk gates' },
        { n: 1.5, suffix: '%', label: 'Max exposure per trade', decimals: 1 },
        { n: 92, suffix: '%', label: 'Lower monthly LLM cost' },
        { n: 1400, suffix: '+', label: 'pytest cases' },
        { n: 5, suffix: ' wk', label: 'Paper to live capital' },
        { n: 4, label: 'Isolated containers' },
      ],
    },
  },
  {
    slug: 'pre-trade-risk-gates',
    no: 'CN-01',
    title: 'Gates before a trade',
    kind: 'Concept',
    status: 'Planned',
    summary: 'How AutoTrade’s pre-trade risk core checks every order before it goes out: sizing, exposure, wash-sale and settled-cash gates.',
    stages: ['Signal', 'CVaR sizing', 'Exposure cap', 'Wash-sale', 'Settled cash', 'Order'],
    projectId: 'autotrade-v4',
  },
  {
    slug: 'multi-agent-consensus',
    no: 'CN-02',
    title: 'Cheap models, paid checks',
    kind: 'Concept',
    status: 'Planned',
    summary: 'Why paper-trading bots run on free open-weight models, and paid models are kept for the live multi-agent consensus check.',
    stages: ['Signal', 'Open-weight bots', 'Consensus check', 'Execute'],
    projectId: 'autotrade-v4',
  },
  { slug: 'opencal', no: 'CS-02', title: 'OpenCal', kind: 'Case study', status: 'Planned', summary: summaryOf('opencal'), projectId: 'opencal' },
  { slug: 'buzzsort', no: 'CS-03', title: 'BuzzSort', kind: 'Case study', status: 'Planned', summary: summaryOf('buzzsort'), projectId: 'buzzsort' },
];

/** a set's preview stages: its sheet's stages, or the planned list */
export const previewStages = (d: DrawingSet) => d.sheet?.stages.map((s) => s.title) ?? d.stages;
/** how many sheets its page has (title, spec, architecture, notes, figures) */
export const sheetCount = (d: DrawingSet) => (d.sheet ? 5 : undefined);

export const issued = drawingSets.filter((d) => d.status === 'Issued' && d.sheet);
export const setBySlug = (slug: string) => issued.find((d) => d.slug === slug);
/** the issued set after this one, for "Next drawing set" (undefined if it's the only one) */
export const nextIssued = (slug: string) => {
  if (issued.length < 2) return undefined;
  const i = issued.findIndex((d) => d.slug === slug);
  return issued[(i + 1) % issued.length];
};
