/**
 * Visitor experience: two modes chosen at the setup screen (or via URL).
 *   simple   → Monograph home: light, editorial, no 3D, no music
 *   advanced → Overdrive home: dark, kinetic, three.js, ambient music on by default
 *
 *   ?mode=simple|advanced   (aliases: light/minimal/atelier · dark/overdrive/cinematic)
 *   ?sound=on|off
 * A ?mode in the URL skips the setup screen.
 */
export type Mode = 'simple' | 'advanced';

export interface ExperienceConfig {
  mode: Mode;
  /** Ambient music + UI sounds. Only used in advanced mode. */
  sound: boolean;
}

export const DEFAULT_CONFIG: ExperienceConfig = { mode: 'advanced', sound: true };

const STORAGE_KEY = 'as.experience.v2';
const SIMPLE = ['simple', 'light', 'minimal', 'atelier', 'editorial', 'monograph'];
const ADVANCED = ['advanced', 'dark', 'cinematic', 'overdrive', 'cyber'];

function sanitize(raw: Record<string, unknown>): Partial<ExperienceConfig> {
  const out: Partial<ExperienceConfig> = {};
  const m = String(raw.mode ?? '').toLowerCase();
  if (SIMPLE.includes(m)) out.mode = 'simple';
  else if (ADVANCED.includes(m)) out.mode = 'advanced';
  if (raw.sound === 'on' || raw.sound === true) out.sound = true;
  else if (raw.sound === 'off' || raw.sound === false) out.sound = false;
  return out;
}

export function readUrlConfig(search: string): Partial<ExperienceConfig> | null {
  const out = sanitize(Object.fromEntries(new URLSearchParams(search)));
  return out.mode ? out : null;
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
    /* private mode etc. */
  }
}

/** Which mode to recommend for this device. */
export function recommendMode(): { mode: Mode; reason: string | null } {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const lowPower =
    (nav.hardwareConcurrency !== undefined && nav.hardwareConcurrency <= 4) ||
    (nav.deviceMemory !== undefined && nav.deviceMemory <= 4) ||
    window.matchMedia('(pointer: coarse)').matches;
  if (reducedMotion) return { mode: 'simple', reason: 'Your system prefers reduced motion' };
  if (lowPower) return { mode: 'simple', reason: 'Lighter device detected' };
  return { mode: 'advanced', reason: null };
}
