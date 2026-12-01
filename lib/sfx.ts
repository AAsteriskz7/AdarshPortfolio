/* Tiny synthesized sound effects for the arcade games: no audio files, just WebAudio blips.
   Sound is off until a visitor turns it on; the choice is remembered (localStorage 'arcade-muted').
   Sounds only start after the
   player has interacted with the page, as browsers require. */

export type Sfx = 'shoot' | 'hit' | 'kill' | 'boom' | 'bad' | 'coin' | 'power' | 'wave' | 'zap' | 'build' | 'click' | 'win';

let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;
const lastAt: Partial<Record<Sfx, number>> = {};

export function isMuted(): boolean {
  try {
    // off until the visitor turns it on
    return localStorage.getItem('arcade-muted') !== '0';
  } catch {
    return true;
  }
}
export function setMuted(m: boolean) {
  try {
    localStorage.setItem('arcade-muted', m ? '1' : '0');
  } catch {}
}

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(a: AudioContext, type: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0) {
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}
function hiss(a: AudioContext, dur: number, vol: number, cutoff: number) {
  if (!noise) return;
  const t = a.currentTime;
  const src = a.createBufferSource();
  src.buffer = noise;
  const f = a.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(cutoff, t);
  f.frequency.exponentialRampToValueAtTime(80, t + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(a.destination);
  src.start(t);
  src.stop(t + dur);
}

/** plays a sound; `pitch` nudges it up (1 = normal), used for rising combo sounds */
export function sfx(kind: Sfx, pitch = 1) {
  if (isMuted()) return;
  const now = performance.now();
  const gap = kind === 'shoot' || kind === 'hit' ? 45 : 70;
  if (now - (lastAt[kind] ?? 0) < gap) return; // don't stack the same sound into a roar
  lastAt[kind] = now;
  const a = audio();
  if (!a) return;
  const p = pitch;
  switch (kind) {
    case 'shoot':
      tone(a, 'square', 880 * p, 440 * p, 0.07, 0.035);
      break;
    case 'hit':
      tone(a, 'triangle', 300 * p, 180 * p, 0.06, 0.06);
      break;
    case 'kill':
      tone(a, 'square', 520 * p, 1040 * p, 0.09, 0.05);
      hiss(a, 0.12, 0.08, 3000);
      break;
    case 'boom':
      hiss(a, 0.45, 0.22, 1400);
      tone(a, 'sine', 140, 40, 0.4, 0.2);
      break;
    case 'bad':
      tone(a, 'sawtooth', 220, 70, 0.35, 0.09);
      tone(a, 'square', 160, 60, 0.35, 0.05, 0.05);
      break;
    case 'coin':
      tone(a, 'square', 988 * p, 988 * p, 0.05, 0.035);
      tone(a, 'square', 1319 * p, 1319 * p, 0.12, 0.035, 0.05);
      break;
    case 'power':
      [523, 659, 784, 1047].forEach((f, i) => tone(a, 'triangle', f, f, 0.1, 0.06, i * 0.06));
      break;
    case 'wave':
      tone(a, 'sawtooth', 110, 220, 0.5, 0.05);
      tone(a, 'square', 220, 440, 0.5, 0.03, 0.1);
      break;
    case 'zap':
      tone(a, 'sawtooth', 1800, 200, 0.25, 0.06);
      hiss(a, 0.25, 0.07, 6000);
      break;
    case 'build':
      tone(a, 'triangle', 330, 660, 0.12, 0.08);
      break;
    case 'click':
      tone(a, 'square', 660, 660, 0.03, 0.03);
      break;
    case 'win':
      [523, 659, 784, 1047, 1319].forEach((f, i) => tone(a, 'square', f, f, 0.14, 0.05, i * 0.09));
      break;
  }
}
