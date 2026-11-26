import type { Mode } from './experience';

/* Synthesized audio, no files. Only call after a user gesture (browsers block autoplay). */
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function playTone(mode: Mode, kind: 'select' | 'enter' = 'select') {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  if (mode === 'simple') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(kind === 'enter' ? 523.25 : 880, t);
    osc.frequency.exponentialRampToValueAtTime(kind === 'enter' ? 261.63 : 659.25, t + 0.28);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.1, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  } else {
    osc.type = 'square';
    osc.frequency.setValueAtTime(kind === 'enter' ? 220 : 1320, t);
    osc.frequency.exponentialRampToValueAtTime(kind === 'enter' ? 55 : 990, t + 0.09);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.045, t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 'enter' ? 0.3 : 0.1));
  }
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(t);
  osc.stop(t + 0.45);
}

/* ---------- ambient pad for advanced mode ---------- */
let ambient: { master: GainNode; sources: OscillatorNode[] } | null = null;

export function isAmbientPlaying() {
  return ambient !== null;
}

/** Slow, dark A-minor pad through a breathing low-pass filter. Placeholder until a real track exists. */
export function startAmbient() {
  const c = audio();
  if (!c || ambient) return;
  const master = c.createGain();
  master.gain.value = 0;
  master.connect(c.destination);

  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 700;
  filter.Q.value = 0.8;
  filter.connect(master);

  const notes = [55, 110, 164.81, 261.63, 329.63]; // A1 A2 E3 C4 E4
  const sources = notes.map((f, i) => {
    const o = c.createOscillator();
    o.type = i < 2 ? 'sine' : 'triangle';
    o.frequency.value = f;
    o.detune.value = (i - 2) * 5;
    const g = c.createGain();
    g.gain.value = i < 2 ? 0.35 : 0.12;
    o.connect(g);
    g.connect(filter);
    o.start();
    return o;
  });

  const lfo = c.createOscillator();
  lfo.frequency.value = 0.04;
  const lfoGain = c.createGain();
  lfoGain.gain.value = 450;
  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);
  lfo.start();
  sources.push(lfo);

  master.gain.linearRampToValueAtTime(0.06, c.currentTime + 4);
  ambient = { master, sources };
}

export function stopAmbient() {
  if (!ambient || !ctx) return;
  const a = ambient;
  ambient = null;
  a.master.gain.cancelScheduledValues(ctx.currentTime);
  a.master.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
  setTimeout(() => a.sources.forEach((o) => o.stop()), 2500);
}
