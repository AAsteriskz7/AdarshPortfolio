/**
 * Content model for the whole portfolio. Every section, lens filter,
 * terminal command and tailored CV reads from data/profile.ts using these shapes.
 */

/** The audiences a visitor can switch between. "all" is the unfiltered view. */
export type Lens = 'swe' | 'safety' | 'product' | 'visual';
export type LensOrAll = Lens | 'all';

/**
 * How prominently something is shown.
 * 1 = flagship (homepage spotlight), 2 = notable (filterable grid), 3 = archive only.
 * Under a lens, items are filtered by `lenses` first and then ranked by tier.
 */
export type Tier = 1 | 2 | 3;

/** "2025-08" style month. */
export type YearMonth = `${number}-${number}`;

/** Copy that can be rewritten per lens; lenses without their own version use `default`. */
export type LensCopy = { default: string } & Partial<Record<Lens, string>>;

/**
 * One resume bullet: "Process Automation: Engineered a custom Chrome Extension…".
 * `lenses` says which audiences it's most relevant to; untagged bullets show everywhere.
 */
export interface Bullet {
  label: string;
  text: string;
  lenses?: Lens[];
}

export interface Links {
  repo?: string;
  demo?: string;
  store?: string;
  devpost?: string;
  site?: string;
  /** a news story about it */
  press?: string;
}

export interface Experience {
  id: string;
  org: string;
  role: string;
  kind: 'startup' | 'industry' | 'research' | 'fellowship' | 'campus' | 'community';
  location: string;
  start: YearMonth;
  end: YearMonth | 'present';
  lenses: Lens[];
  tier: Tier;
  /** One line for cards and the archive table. */
  summary: string;
  bullets: Bullet[];
  skills: string[];
  links?: Links;
}

export interface Project {
  id: string;
  title: string;
  kind: 'app' | 'extension' | 'hackathon' | 'tool' | 'research' | 'system';
  /** When it shipped (or started, for long-running ones). Undefined sorts last. */
  date?: YearMonth;
  /** For multi-month projects. */
  end?: YearMonth;
  status?: 'live' | 'beta' | 'archived';
  lenses: Lens[];
  tier: Tier;
  /** One line for cards and the archive table. */
  summary: string;
  bullets: Bullet[];
  stack: string[];
  links?: Links;
}

export interface Award {
  id: string;
  title: string;
  event: string;
  date: YearMonth;
  /** id of the related Project */
  project?: string;
}

export interface Certification {
  id: string;
  title: string;
  issuer: string;
  date: YearMonth;
  url: string;
}

export interface Education {
  school: string;
  location: string;
  degree: string;
  minor?: string;
  concentrations?: string[];
  gpa?: string;
  graduation: YearMonth;
  coursework: string[];
}

export interface Skill {
  name: string;
  group: 'language' | 'frontend' | 'backend' | 'data' | 'ai' | 'devops' | 'product' | 'design';
  lenses: Lens[];
  /** Hand-set strength; drives how big the skill shows on the site. */
  level: 'core' | 'strong' | 'working';
}

export interface Writing {
  id: string;
  title: string;
  platform: 'substack' | 'hashnode' | 'medium' | 'devto';
  url: string;
  date: YearMonth;
  excerpt: string;
  lenses: Lens[];
  readingMinutes?: number;
}

export interface Profile {
  name: string;
  location: string;
  site: string;
  /** Hero line, rewritten per lens. */
  headline: LensCopy;
  /** Small status pill, e.g. availability. */
  status: string;
  /** Low-maintenance "now" radar. */
  focus: { building: string; exploring: string; reading?: string };
  pillars: string[];
  socials: { label: string; url: string }[];
  resume?: string;
}
