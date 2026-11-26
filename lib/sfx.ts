import type { World } from './experience';

/** Tiny synthesized UI sounds — no audio files. Only call after a user gesture. */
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

export function playTone(world: World, kind: 'select' | 'enter' = 'select') {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();

  if (world === 'atelier') {
    // soft glassy pluck
    osc.type = 'sine';
    osc.frequency.setValueAtTime(kind === 'enter' ? 523.25 : 880, t);
    osc.frequency.exponentialRampToValueAtTime(kind === 'enter' ? 261.63 : 659.25, t + 0.28);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.12, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  } else {
    // short synthetic blip
    osc.type = 'square';
    osc.frequency.setValueAtTime(kind === 'enter' ? 220 : 1320, t);
    osc.frequency.exponentialRampToValueAtTime(kind === 'enter' ? 55 : 990, t + 0.09);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.05, t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 'enter' ? 0.3 : 0.1));
  }

  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(t);
  osc.stop(t + 0.45);
}
