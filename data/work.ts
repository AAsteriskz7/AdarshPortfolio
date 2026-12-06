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
    slug: 'petsez',
    no: 'CS-02',
    title: 'PetsEZ',
    kind: 'Case study',
    status: 'Issued',
    date: '2026-12',
    summary: summaryOf('petsez'),
    projectId: 'petsez',
    sheet: {
      titleLines: ['Pets', 'EZ'],
      dimension: '53.6% → 86.3% verdict agreement · 233 real claims',
      type: 'Coverage intelligence platform',
      status: '● Built',
      spec: [
        ['Language', 'TypeScript · Node 22'],
        ['Frontend', 'React 18, Vite, Tailwind, shadcn/ui'],
        ['API', 'Fastify + Zod'],
        ['Data', 'PostgreSQL / PGlite via Drizzle ORM'],
        ['Surfaces', 'Chrome MV3 extension · Vet Panel · Practice Console · Owner PWA'],
        ['Monorepo', 'pnpm workspaces, 17 packages'],
        ['Testing', 'Vitest (507 tests), Playwright + axe-core'],
        ['Deploy', 'Docker + Caddy on Railway'],
      ],
      stages: [
        { title: 'Trigger', text: 'A vet saves a treatment estimate in their practice software. A read-only Chrome extension or an HMAC-signed webhook sends only the record IDs to the API.' },
        { title: 'Read-only fetch', text: 'The API reads the chart, notes, history and policy through a practice-software adapter that has no write methods at all, using credentials encrypted with AES-256-GCM.' },
        { title: 'Normalize', text: 'A deterministic clinical normalizer handles negation (“no history of vomiting”), laterality (left vs right knee) and 1,397 synonyms across 190 clinical concepts.' },
        { title: 'Rules', text: 'Versioned YAML rulebooks are chosen by carrier, plan, state and date, then a pure evaluate() checks waiting periods, pre-existing lookbacks, bilateral clauses, limits and deductibles.' },
        { title: 'Cited verdict', text: 'A verdict (likely covered, needs attention, high denial risk or not enough info) with policy citations and the out-of-pocket split goes to the Vet Panel, the Practice Console and the Owner PWA.' },
      ],
      diagramNote: 'read-only boundary · 0 writes to clinic software',
      notes: [
        ...notesFrom('petsez', ['Clinical NLP & Rule Engine', 'Model Ablation & Cost Optimization', 'Low-Latency API & PIMS Integration', 'Security & Automated Testing', 'Customer Discovery & Product Pivot']),
        {
          label: 'Known limits',
          text: 'All 24 carrier rules still await a second-person veterinary review, and the false-confident rate on strictly denied claims is 12.2% against a 5% target, mostly from US waiting-period edge cases.',
        },
      ],
      figures: [
        { n: 86.3, suffix: '%', label: 'Verdict agreement (n = 233)', decimals: 1 },
        { n: 1.94, suffix: ' ms', label: 'Median adjudication', decimals: 2 },
        { n: 0, label: 'Invalid citations of 677' },
        { n: 507, label: 'Automated tests' },
        { n: 14, label: 'Vet clinics interviewed' },
        { n: 46, label: 'Pet owners interviewed' },
      ],
    },
  },
  {
    slug: 'aisrl-lab',
    no: 'CS-03',
    title: 'AISRL Lab Course',
    kind: 'Case study',
    status: 'Issued',
    date: '2026-12',
    summary: 'A public, hands-on AI security course: 7 pillars, 37 submodules, built to run on a laptop. I own the roadmap, the platform and the team.',
    sheet: {
      titleLines: ['AISRL', 'Lab'],
      dimension: '7 pillars · 37 hands-on submodules',
      type: 'Public AI security course',
      status: '● In progress',
      live: true,
      spec: [
        ['Role', 'Project lead / technical product manager'],
        ['Lab', 'AI Security Research Lab, Georgia Tech'],
        ['Platform', 'Fumadocs (React / MDX)'],
        ['Site', 'aisrl.github.io/lab'],
        ['Repo', 'github.com/aisrl/lab'],
        ['Runs on', 'Laptop CPU · Docker · free Colab T4'],
        ['Team', '5 contributors; second cohort recruiting'],
        ['Since', 'October 2026'],
      ],
      stages: [
        { title: 'Compute verification', text: 'Chip location checks, remote attestation and TEEs, proof-of-training logs, ZKML circuits (EZKL), confidential inference (Concrete-ML) and GPU side-channels. 6 submodules.' },
        { title: 'Weight security', text: 'Weight exfiltration through covert channels, egress monitoring, pickle exploits and safetensors hardening, model extraction, KV-cache timing and graph-compiler exploits. 6 submodules.' },
        { title: 'Red-teaming & auditing', text: 'Gradient jailbreaks (GCG, AutoDAN), automated red-teaming harnesses, activation steering, deception probes with sparse autoencoders, multimodal attacks and layered guardrails. 6 submodules.' },
        { title: 'Training integrity', text: 'Sleeper agents and LoRA backdoors, backdoor detection, machine unlearning (RMU) and relearning attacks, reward hacking, preference poisoning and RAG poisoning. 6 submodules.' },
        { title: 'Agentic security', text: 'Indirect prompt injection and tool-call privilege separation, agent sandbox escapes, multi-agent collusion, isolated cyber-offense evals and autonomous vulnerability patching. 5 submodules.' },
        { title: 'AI control & oversight', text: 'Trusted monitoring of untrusted coding agents, hidden scheming in chain of thought, sandbagging detection and debate-based oversight. 4 submodules.' },
        { title: 'Technical governance', text: 'Compute accounting at FLOP thresholds, differential privacy and membership inference, logit watermarking, and gated API access. 4 submodules.' },
      ],
      diagramNote: 'every lab runs on a laptop CPU, Docker or a free Colab T4',
      notes: [
        { label: 'Ownership', text: 'Joined as technical PM for the lab’s first public project, co-leading with the lab founder, then took over full ownership of the roadmap, the technical architecture and the contributors.' },
        { label: 'Positioning', text: 'Mapped a multi-semester roadmap that sits between high-level Colab guides (such as UChicago XLab) and graduate hardware courses (such as MIT Secure Hardware Design).' },
        { label: 'Accessible by design', text: 'Every submodule is scoped to run on hardware students already have (a laptop CPU, Docker or a free Colab T4) instead of a GPU cluster.' },
        { label: 'Contributor experience', text: 'Built the documentation platform and repository workflow in Fumadocs, with standard MDX templates and publishing pipelines so contributors can draft, review and ship consistently.' },
        { label: 'Team cadence', text: 'Weekly standups and design reviews for 5 contributors, with the first submodules in progress, including zero-knowledge ML and weight exfiltration.' },
        { label: 'Scaling the team', text: 'Designed a structured application and interview process to bring on a second cohort of builders for the winter sprint.' },
      ],
      figures: [
        { n: 7, label: 'Pillars' },
        { n: 37, label: 'Hands-on submodules' },
        { n: 5, label: 'Contributors' },
        { n: 2, label: 'Builder cohorts' },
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
    slug: 'rules-beat-the-llm',
    no: 'CN-02',
    title: 'Why the rule engine beat the LLM',
    kind: 'Concept',
    status: 'Planned',
    summary: 'In PetsEZ, an LLM second pass made coverage verdicts worse and slower than a deterministic normalizer. What the ablation showed.',
    stages: ['Claim text', 'Deterministic normalizer', 'LLM second pass?', 'Verdict'],
    projectId: 'petsez',
  },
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
