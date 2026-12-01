/* Small synthesized sound effects for the arcade games: no audio files, just WebAudio. Everything is
   soft on purpose: sine and triangle tones with gentle attacks, through a low-pass filter and a
   compressor, so nothing beeps or buzzes. A visitor can mute it; the choice is remembered
   (localStorage 'arcade-muted'). Sounds only start after the player has interacted with the page,
   as browsers require. */

export type Sfx = 'shoot' | 'hit' | 'kill' | 'boom' | 'bad' | 'coin' | 'power' | 'wave' | 'zap' | 'build' | 'click' | 'win';

let ctx: AudioContext | null = null;
let out: AudioNode | null = null;
let noise: AudioBuffer | null = null;
const lastAt: Partial<Record<Sfx, number>> = {};

export function isMuted(): boolean {
  try {
    return localStorage.getItem('arcade-muted') === '1';
  } catch {
    return false;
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
    // one gentle chain for everything: quieter, darker, never clipping
    const master = ctx.createGain();
    master.gain.value = 0.55;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 4200;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.ratio.value = 4;
    master.connect(tone).connect(comp).connect(ctx.destination);
    out = master;
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** a soft plucked note: quick fade-in (no click), smooth exponential fade-out */
function pluck(a: AudioContext, freq: number, dur: number, vol: number, delay = 0, type: OscillatorType = 'sine', glideTo?: number) {
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out!);
  o.start(t);
  o.stop(t + dur + 0.05);
}
/** a breath of filtered noise: soft ticks, whooshes and rumbles */
function puff(a: AudioContext, dur: number, vol: number, freq: number, type: BiquadFilterType = 'lowpass', delay = 0) {
  if (!noise) return;
  const t = a.currentTime + delay;
  const src = a.createBufferSource();
  src.buffer = noise;
  const f = a.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = type === 'bandpass' ? 1.2 : 0.7;
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(out!);
  src.start(t);
  src.stop(t + dur + 0.05);
}

/** plays a sound; `pitch` nudges it up (1 = normal), used for rising combo sounds */
export function sfx(kind: Sfx, pitch = 1) {
  if (isMuted()) return;
  const now = performance.now();
  const gap = kind === 'shoot' || kind === 'hit' || kind === 'click' ? 55 : 90;
  if (now - (lastAt[kind] ?? 0) < gap) return; // never stack the same sound into a roar
  lastAt[kind] = now;
  const a = audio();
  if (!a || !out) return;
  const p = Math.min(1.6, pitch);
  switch (kind) {
    case 'click': // a soft tick, like a good keyboard
      puff(a, 0.035, 0.05, 2400 * p, 'bandpass');
      break;
    case 'shoot': // a small, round "pip"
      pluck(a, 620 * p, 0.07, 0.035, 0, 'sine', 420 * p);
      break;
    case 'hit': // a muted wood knock
      pluck(a, 300 * p, 0.06, 0.06, 0, 'triangle', 220 * p);
      puff(a, 0.03, 0.025, 1800, 'bandpass');
      break;
    case 'kill': // a bright two-note pluck that climbs with a streak
      pluck(a, 660 * p, 0.12, 0.045);
      pluck(a, 990 * p, 0.16, 0.035, 0.045);
      break;
    case 'coin': // a little marimba ding
      pluck(a, 880 * p, 0.25, 0.05);
      pluck(a, 1760 * p, 0.12, 0.012);
      break;
    case 'build': // a gentle two-step
      pluck(a, 392, 0.12, 0.05, 0, 'triangle');
      pluck(a, 587, 0.16, 0.04, 0.06, 'triangle');
      break;
    case 'power': // a soft rising arpeggio
      [523, 659, 784, 1047].forEach((f, i) => pluck(a, f, 0.22, 0.035, i * 0.055));
      break;
    case 'win': // a warm major chord, rolled
      [392, 494, 587, 784, 988].forEach((f, i) => pluck(a, f, 0.6, 0.035, i * 0.07));
      break;
    case 'wave': // a low swell
      pluck(a, 196, 0.5, 0.05, 0, 'sine', 262);
      pluck(a, 294, 0.5, 0.03, 0.08, 'sine', 392);
      break;
    case 'zap': // a soft downward sweep
      pluck(a, 900, 0.18, 0.03, 0, 'sine', 300);
      puff(a, 0.15, 0.02, 3000, 'bandpass');
      break;
    case 'bad': // a low, muffled "dun"
      pluck(a, 180, 0.28, 0.08, 0, 'sine', 110);
      pluck(a, 135, 0.32, 0.05, 0.06, 'sine', 90);
      break;
    case 'boom': // a soft thump with a little rumble
      pluck(a, 110, 0.35, 0.12, 0, 'sine', 45);
      puff(a, 0.3, 0.06, 500);
      break;
  }
}
