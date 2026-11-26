/**
 * Visitor experience settings chosen at the gate (or via URL).
 *   ?mode=atelier|overdrive   (aliases: editorial, cyber)
 *   ?motion=cinematic|minimal
 *   ?sound=on|off
 * Any of these in the URL skips the setup screen.
 */
export type World = 'atelier' | 'overdrive';
export type Motion = 'cinematic' | 'minimal';
export type Sound = 'on' | 'off';

export interface ExperienceConfig {
  world: World;
  motion: Motion;
  sound: Sound;
}

export const DEFAULT_CONFIG: ExperienceConfig = {
  world: 'atelier',
  motion: 'cinematic',
  sound: 'off',
};

const STORAGE_KEY = 'as.experience.v1';

function sanitize(raw: Record<string, unknown>): Partial<ExperienceConfig> {
  const out: Partial<ExperienceConfig> = {};
  const mode = raw.world ?? raw.mode;
  if (mode === 'atelier' || mode === 'editorial') out.world = 'atelier';
  else if (mode === 'overdrive' || mode === 'cyber') out.world = 'overdrive';
  if (raw.motion === 'cinematic' || raw.motion === 'minimal') out.motion = raw.motion;
  if (raw.sound === 'on' || raw.sound === 'off') out.sound = raw.sound;
  return out;
}

export function readUrlConfig(search: string): Partial<ExperienceConfig> | null {
  const out = sanitize(Object.fromEntries(new URLSearchParams(search)));
  return Object.keys(out).length ? out : null;
}

export function readStoredConfig(): Partial<ExperienceConfig> | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? sanitize(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function storeConfig(config: ExperienceConfig) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    /* private mode etc. — fine, the gate just won't remember */
  }
}

/** Heuristics for suggesting Minimal motion. */
export function detectDevice() {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const lowPower =
    (nav.hardwareConcurrency !== undefined && nav.hardwareConcurrency <= 4) ||
    (nav.deviceMemory !== undefined && nav.deviceMemory <= 4) ||
    window.matchMedia('(pointer: coarse)').matches;
  return { reducedMotion, lowPower };
}
