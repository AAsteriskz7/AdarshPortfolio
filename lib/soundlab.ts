/* Sound lab engine: Sonar. Raw Web Audio, no files, no libraries.

   Deep water: a low ocean rumble that swells like slow waves and opens up when you move, a sub
   underneath, sonar pings that echo away (now and then on their own, and on section changes),
   soft bubbly ticks as you scroll, and a deep drop with a big ping when you let go of a hold.

   Every number that shapes it lives in `Settings`, so the lab panel can tune it live.
   Everything starts after a click (browsers only allow audio after a gesture). */

export type Layer = 'ambient' | 'scroll' | 'pointer' | 'hold' | 'sections';

export const DEFAULTS = {
  volume: 0.8, // master, 0–1.5
  reverbSize: 8, // seconds of tail, 2–14
  reverbMix: 0.6, // how much goes into the reverb, 0–1
  oceanLevel: 0.05, // rumble loudness, 0–0.4
  oceanTone: 320, // rumble brightness (low-pass Hz), 120–1200
  waveSpeed: 0.09, // swells per second, 0.02–0.3
  reactivity: 220, // how much moving the mouse opens the rumble (Hz), 0–2500
  subLevel: 0.1, // 0–0.3
  subPitch: 36.7, // Hz, 25–60
  pitch: 0, // semitones, shifts every ping, -12–12
  ring: 2.2, // seconds a ping rings, 0.5–5
  echoes: 3, // 0–6
  echoGap: 0.42, // seconds between echoes, 0.15–0.9
  farPings: 0.25, // loudness of the distant pings on their own, 0–1 (0 = off)
  farEvery: 9.5, // seconds between distant pings, 3–30
  scrollLevel: 0.2, // 0–2
  tickEvery: 90, // px of scroll per tick, 12–80
  pointerLevel: 1, // hover and click, 0–2
  releaseLevel: 1, // the let-go drop, 0–2
  sectionLevel: 0.8, // ping on entering a section, 0–2
};
export type Settings = typeof DEFAULTS;

const S: Settings = { ...DEFAULTS };
const layers: Record<Layer, boolean> = { ambient: true, scroll: true, pointer: true, hold: true, sections: true };

/* ------------------------------------------------------------------ */
/* Shared graph                                                        */
/* ------------------------------------------------------------------ */

type Graph = {
  ctx: AudioContext;
  master: GainNode;
  out: GainNode;
  send: GainNode;
  verb: ConvolverNode;
  pans: StereoPannerNode[];
  noise: AudioBuffer;
};
let G: Graph | null = null;
let voices = 0;
const MAX_VOICES = 80;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const live = () => !!G && G.ctx.state === 'running';
const tune = (hz: number) => hz * Math.pow(2, S.pitch / 12);

// pings come from an A-minor pentatonic, low to high
const NOTES = [440, 523.25, 587.33, 659.25, 783.99, 880];
const HOVER = [659.25, 880, 987.77, 1318.5];

function room(ctx: AudioContext, seconds: number) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const b = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  }
  return b;
}

/** Unlock audio and build the graph: master → limiter, a dry bus with five pan positions, a long reverb. */
export async function ready() {
  if (G) {
    if (G.ctx.state !== 'running') await G.ctx.resume();
    if (!bed) startBed();
    return;
  }
  const ctx = new AudioContext({ latencyHint: 'playback' });
  await ctx.resume();
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -6;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.25;
  limiter.connect(ctx.destination);
  const master = ctx.createGain();
  master.gain.value = S.volume;
  master.connect(limiter);
  const verb = ctx.createConvolver();
  verb.buffer = room(ctx, S.reverbSize);
  verb.connect(master);
  const send = ctx.createGain();
  send.gain.value = S.reverbMix;
  send.connect(verb);
  const out = ctx.createGain();
  out.connect(master);
  out.connect(send);
  const pans = [-1, -0.5, 0, 0.5, 1].map((v) => {
    const p = ctx.createStereoPanner();
    p.pan.value = v;
    p.connect(out);
    return p;
  });
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  G = { ctx, master, out, send, verb, pans, noise };
  listen();
  startBed();
}

/* ------------------------------------------------------------------ */
/* Settings and layers                                                 */
/* ------------------------------------------------------------------ */

let verbTimer = 0;
export function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  S[key] = value;
  if (!G) return;
  const t = G.ctx.currentTime;
  if (key === 'volume') G.master.gain.setTargetAtTime(S.volume, t, 0.05);
  if (key === 'reverbMix') G.send.gain.setTargetAtTime(S.reverbMix, t, 0.05);
  if (key === 'reverbSize') {
    window.clearTimeout(verbTimer);
    verbTimer = window.setTimeout(() => G && (G.verb.buffer = room(G.ctx, S.reverbSize)), 250);
  }
  if (!bed) return;
  if (key === 'oceanLevel') {
    bed.ocean.gain.setTargetAtTime(S.oceanLevel, t, 0.1);
    bed.swell.gain.setTargetAtTime(S.oceanLevel * 0.6, t, 0.1);
  }
  if (key === 'waveSpeed') bed.wave.frequency.setTargetAtTime(S.waveSpeed, t, 0.1);
  if (key === 'subLevel') bed.subBreath.gain.setTargetAtTime(S.subLevel * 0.5, t, 0.1);
  if (key === 'subPitch') bed.subOsc.frequency.setTargetAtTime(S.subPitch, t, 0.1);
}
export function setAll(next: Partial<Settings>) {
  (Object.keys(next) as (keyof Settings)[]).forEach((k) => {
    if (k in DEFAULTS && typeof next[k] === 'number') setSetting(k, next[k] as number);
  });
}
export function getSettings() {
  return { ...S };
}
export function setLayer(l: Layer, on: boolean) {
  layers[l] = on;
  if (l === 'ambient' && bed && G) bed.level.gain.setTargetAtTime(on ? 1 : 0, G.ctx.currentTime, 0.4);
}

/* ------------------------------------------------------------------ */
/* Voices                                                              */
/* ------------------------------------------------------------------ */

const panNode = (p: number) => G!.pans[Math.round(clamp01((p + 1) / 2) * 4)];
function track(src: AudioScheduledSourceNode, ...rest: AudioNode[]) {
  voices++;
  src.onended = () => {
    voices--;
    src.disconnect();
    rest.forEach((n) => n.disconnect());
  };
}
/** A ringing tone with an exponential decay, with optional overtones. */
function ring(t: number, hz: number, decay: number, peak: number, pan = 0, partials: [number, number][] = [[1, 1]]) {
  if (voices > MAX_VOICES || peak <= 0) return;
  const ctx = G!.ctx;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  g.connect(panNode(pan));
  partials.forEach(([mult, amp], k) => {
    const o = ctx.createOscillator();
    o.frequency.value = hz * mult;
    const a = ctx.createGain();
    a.gain.value = amp;
    o.connect(a).connect(g);
    if (k === 0) track(o, a, g);
    else o.onended = () => (o.disconnect(), a.disconnect());
    o.start(t);
    o.stop(t + decay + 0.02);
  });
}
/** A sonar ping and its echoes bouncing back, alternating sides. */
function sonar(t: number, hz: number, k = 1, pan = 0) {
  ring(t, tune(hz), S.ring, 0.09 * k, pan, [
    [1, 1],
    [2.01, 0.12],
  ]);
  const side = Math.max(0.3, Math.abs(pan) || 0.6);
  for (let i = 1; i <= S.echoes; i++) ring(t + i * S.echoGap, tune(hz), S.ring * 0.75, 0.04 * k * Math.pow(0.55, i - 1), (i % 2 ? -1 : 1) * side);
}
/** A bubble: a quick upward sine blip. */
function bubble(t: number, gain: number, pan = 0) {
  if (voices > MAX_VOICES || gain <= 0) return;
  const ctx = G!.ctx;
  const o = ctx.createOscillator();
  o.frequency.setValueAtTime(rnd(260, 420), t);
  o.frequency.exponentialRampToValueAtTime(rnd(900, 1300), t + 0.035);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain * 0.09, t + 0.004);
  g.gain.linearRampToValueAtTime(0, t + 0.04);
  g.connect(panNode(pan));
  o.connect(g);
  track(o, g);
  o.start(t);
  o.stop(t + 0.05);
}
/** A low sine drop, dry to the master so the lows stay tight. */
function drop(t: number, from: number, to: number, dur: number, peak: number) {
  if (peak <= 0) return;
  const ctx = G!.ctx;
  const o = ctx.createOscillator();
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur * 0.8);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(G!.master);
  track(o, g);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function hoverVoice() {
  bubble(G!.ctx.currentTime + 0.005, 0.5 * S.pointerLevel, rnd(-0.3, 0.3));
}
function pressVoice() {
  sonar(G!.ctx.currentTime + 0.005, pick(HOVER), 0.6 * S.pointerLevel);
}
/** Let go of a hold: a deep drop and a big ping. Strength 0–1 from how long it was held. */
function releaseVoice(s: number) {
  const t = G!.ctx.currentTime + 0.01;
  const a = (0.25 + clamp01(s) * 0.75) * S.releaseLevel;
  drop(t, 52 + a * 20, 28, 1.8, 0.4 * a);
  sonar(t + 0.02, 523.25, 0.6 + a * 0.6);
}
/** Entering a section: one ping, higher the deeper the section sits on the page. */
function sectionVoice(i: number) {
  sonar(G!.ctx.currentTime + 0.01, NOTES[i % NOTES.length], S.sectionLevel, 0);
}

/* ------------------------------------------------------------------ */
/* The bed: ocean rumble, sub, distant pings                           */
/* ------------------------------------------------------------------ */

type Bed = {
  level: GainNode;
  ocean: GainNode;
  swell: GainNode;
  wave: OscillatorNode;
  tone: BiquadFilterNode;
  sub: GainNode;
  subBreath: GainNode;
  subOsc: OscillatorNode;
  timer: number;
  stop: () => void;
};
let bed: Bed | null = null;

function startBed() {
  const g = G!;
  const ctx = g.ctx;
  const t = ctx.currentTime;
  const level = ctx.createGain();
  level.gain.setValueAtTime(0, t);
  level.gain.linearRampToValueAtTime(layers.ambient ? 1 : 0, t + 3);
  level.connect(g.out);

  // the ocean: looping noise through a low-pass, its loudness rising and falling like waves
  const src = ctx.createBufferSource();
  src.buffer = g.noise;
  src.loop = true;
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = S.oceanTone;
  tone.Q.value = 0.4;
  const ocean = ctx.createGain();
  ocean.gain.value = S.oceanLevel;
  const wave = ctx.createOscillator();
  wave.frequency.value = S.waveSpeed;
  const swell = ctx.createGain();
  swell.gain.value = S.oceanLevel * 0.6;
  wave.connect(swell).connect(ocean.gain);
  src.connect(tone).connect(ocean).connect(level);

  // the sub, breathing slowly
  const subOsc = ctx.createOscillator();
  subOsc.frequency.value = S.subPitch;
  const sub = ctx.createGain();
  sub.gain.value = S.subLevel;
  const breath = ctx.createOscillator();
  breath.frequency.value = 0.04;
  const subBreath = ctx.createGain();
  subBreath.gain.value = S.subLevel * 0.5;
  breath.connect(subBreath).connect(sub.gain);
  subOsc.connect(sub).connect(level);

  const sources = [src, wave, subOsc, breath];
  sources.forEach((s) => s.start(t));

  const b: Bed = { level, ocean, swell, wave, tone, sub, subBreath, subOsc, timer: 0, stop: () => {} };
  // a distant ping now and then
  const far = () => {
    if (layers.ambient && live() && S.farPings > 0) sonar(ctx.currentTime + 0.05, pick([587.33, 659.25, 783.99]), S.farPings, rnd(-0.6, 0.6));
    b.timer = window.setTimeout(far, S.farEvery * 1000 * rnd(0.75, 1.25));
  };
  b.timer = window.setTimeout(far, 2500);
  b.stop = () => {
    const now = ctx.currentTime;
    window.clearTimeout(b.timer);
    level.gain.cancelScheduledValues(now);
    level.gain.setTargetAtTime(0, now, 0.3);
    window.setTimeout(() => {
      sources.forEach((s) => {
        try {
          s.stop();
        } catch {}
      });
      [level, tone, ocean, swell, sub, subBreath].forEach((n) => n.disconnect());
    }, 1800);
  };
  bed = b;
}

/* ------------------------------------------------------------------ */
/* Listening to the page                                               */
/* ------------------------------------------------------------------ */

const motion = { mouse: 0, hold: 0 };
let holdStart = 0;
let listening = false;

function listen() {
  if (listening) return;
  listening = true;
  // mouse speed
  let lx = 0;
  let ly = 0;
  let lt = 0;
  window.addEventListener(
    'pointermove',
    (e) => {
      const now = performance.now();
      const v = Math.hypot(e.clientX - lx, e.clientY - ly) / Math.max(1, now - lt);
      lx = e.clientX;
      ly = e.clientY;
      lt = now;
      motion.mouse = Math.max(motion.mouse, v / 4);
    },
    { passive: true },
  );
  // scroll: a soft bubble every `tickEvery` px (every 8th a touch louder)
  let line = Math.floor(window.scrollY / S.tickEvery);
  let sy = window.scrollY;
  let st = performance.now();
  let next = 0;
  window.addEventListener(
    'scroll',
    () => {
      const now = performance.now();
      const y = window.scrollY;
      const dy = y - sy;
      const dt = Math.max(8, now - st) / 1000;
      sy = y;
      st = now;
      const prev = line;
      line = Math.floor(y / S.tickEvery);
      if (!layers.scroll || !live() || line === prev || Math.abs(dy) > window.innerHeight || S.scrollLevel <= 0) return;
      const dir = Math.sign(line - prev);
      const steps = Math.min(24, Math.abs(line - prev));
      const gain = Math.max(0.3, clamp01(1.25 - Math.abs(dy) / dt / 4000)) * S.scrollLevel;
      const t0 = G!.ctx.currentTime + 0.01;
      for (let i = 1; i <= steps; i++) {
        const l = dir > 0 ? prev + i : prev - i + 1;
        const t = t0 + (i / steps) * dt;
        const accent = l % 8 === 0;
        if (!accent && t < next) continue;
        bubble(t, gain * (accent ? 1.4 : 0.8), dir * 0.5);
        next = t + 0.02;
      }
    },
    { passive: true },
  );
  // hover and press on anything clickable
  const CLICKABLE = 'a, button, [role="button"], [role="radio"], input, select, label';
  let lastHover = 0;
  let lastPress = 0;
  document.addEventListener('pointerover', (e) => {
    if (!layers.pointer || e.pointerType !== 'mouse' || !live()) return;
    const el = (e.target as Element).closest?.(CLICKABLE);
    if (!el || el.contains(e.relatedTarget as Node) || el.closest('[data-sound-lab]')) return;
    const now = performance.now();
    if (now - lastHover < 40) return;
    lastHover = now;
    hoverVoice();
  });
  document.addEventListener('pointerdown', (e) => {
    if (!layers.pointer || e.button !== 0 || !live()) return;
    const el = (e.target as Element).closest?.(CLICKABLE);
    if (!el || el.closest('[data-sound-lab]')) return;
    const now = performance.now();
    if (now - lastPress < 50) return;
    lastPress = now;
    pressVoice();
  });
  // a pick in Act II gets a small release of its own
  window.addEventListener('lenschange', () => layers.pointer && live() && releaseVoice(0.45));
  // crossing into a new section
  const ids = ['act-1', 'act-2', 'act-3', 'act-exp', 'act-projects', 'act-certs', 'act-skills', 'act-7'];
  let current = -1;
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const i = ids.indexOf(en.target.id);
        if (i === current) return;
        const first = current === -1;
        current = i;
        if (!first && layers.sections && live()) sectionVoice(i);
      });
    },
    { rootMargin: '-50% 0px -50% 0px' },
  );
  ids.forEach((id) => {
    const el = document.getElementById(id);
    if (el) io.observe(el);
  });
  // 20 times a second: the ocean follows your hand, and a hold swells it
  window.setInterval(() => {
    if (!bed || !live()) return;
    const t = G!.ctx.currentTime;
    if (holdStart) motion.hold = clamp01((performance.now() - holdStart) / 2400);
    const m = clamp01(Math.max(motion.mouse, motion.hold));
    bed.tone.frequency.setTargetAtTime(S.oceanTone + S.reactivity * m + 350 * surface, t, 0.12);
    bed.ocean.gain.setTargetAtTime(S.oceanLevel * (1 + surface * 0.2), t, 0.4);
    // surfacing: bubbles stream past, more the closer you are to the top of the water
    if (surface > 0.05 && Math.random() < surface * 0.12) bubble(t + Math.random() * 0.05, 0.1 + surface * 0.12, rnd(-1, 1));
    bed.sub.gain.setTargetAtTime(S.subLevel * (1 + motion.hold * 2.5), t, 0.3);
    motion.mouse *= 0.6; // dies away within about half a second
  }, 50);
}

/* ------------------------------------------------------------------ */
/* Depth charge (hold and let go), and test buttons                                   */
/* ------------------------------------------------------------------ */

/** Depth charge, hold: the ocean swells and opens up, the sub rises. */
export function chargeStart() {
  if (!G || !layers.hold) return;
  holdStart = performance.now();
}
/** Depth charge, let go: the drop. Returns the strength (0–1) so the page can size its ripple. */
export function chargeRelease() {
  if (!G || !holdStart) return 0;
  const s = clamp01((performance.now() - holdStart) / 2400);
  holdStart = 0;
  motion.hold = 0;
  releaseVoice(s);
  return s;
}
export const test = {
  release: () => live() && releaseVoice(1),
  section: () => live() && sectionVoice(Math.floor(Math.random() * NOTES.length)),
  press: () => live() && pressVoice(),
  far: () => live() && sonar(G!.ctx.currentTime + 0.02, pick([587.33, 659.25, 783.99]), Math.max(0.25, S.farPings), rnd(-0.6, 0.6)),
};

/** Quiet everything (the lab closing); `ready()` brings it back. */
export function shutdown() {
  bed?.stop();
  bed = null;
  window.setTimeout(() => G?.ctx.suspend(), 1900);
}

/* ------------------------------------------------------------------ */
/* Experiments (each one switchable in the lab)                        */
/* ------------------------------------------------------------------ */

let surface = 0;
/** Surfacing: 0 deep, 1 at the surface (the bottom of the page). */
export function setSurface(a: number) {
  surface = clamp01(a);
}
/** Echolocate: the outgoing ping, panned to where you clicked (-1 left … 1 right). */
export function locate(pan: number) {
  if (!live()) return;
  sonar(G!.ctx.currentTime + 0.01, 783.99, 0.9, pan);
}
/** Echolocate: a contact pinging back; `far` 0–1 makes it quieter and lower. */
export function contact(pan: number, far: number) {
  if (!live()) return;
  const t = G!.ctx.currentTime + 0.01;
  ring(t, tune(NOTES[Math.max(0, NOTES.length - 1 - Math.round(far * 3))] * 2), 0.6, 0.05 * (1 - far * 0.6), pan, [
    [1, 1],
    [3, 0.1],
  ]);
}
/** Sweep: a tone gliding up as the radar line goes round, with a hiss that follows it. */
export function sweep(seconds = 1.2) {
  if (!live()) return;
  const ctx = G!.ctx;
  const t = ctx.currentTime + 0.01;
  const o = ctx.createOscillator();
  o.type = 'triangle';
  o.frequency.setValueAtTime(tune(220), t);
  o.frequency.exponentialRampToValueAtTime(tune(880), t + seconds);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.035, t + 0.15);
  g.gain.exponentialRampToValueAtTime(0.0001, t + seconds + 0.4);
  const p = ctx.createStereoPanner();
  p.pan.setValueAtTime(-0.8, t);
  p.pan.linearRampToValueAtTime(0.8, t + seconds / 2);
  p.pan.linearRampToValueAtTime(-0.8, t + seconds);
  o.connect(g).connect(p).connect(G!.out);
  track(o, g, p);
  o.start(t);
  o.stop(t + seconds + 0.5);
  ring(t + seconds, tune(880), S.ring, 0.05, 0);
}
/** Idle deep: a long, low, wavering glide, like something big far away. */
export function whale() {
  if (!live()) return;
  const ctx = G!.ctx;
  const t = ctx.currentTime + 0.05;
  const o = ctx.createOscillator();
  const curve = [130, 175, 150, 210, 160, 120];
  o.frequency.setValueAtTime(curve[0], t);
  curve.forEach((f, i) => i && o.frequency.exponentialRampToValueAtTime(f, t + i * 1.1));
  const vib = ctx.createOscillator();
  vib.frequency.value = 5;
  const vd = ctx.createGain();
  vd.gain.value = 3;
  vib.connect(vd).connect(o.frequency);
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 700;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.011, t + 1.5);
  g.gain.linearRampToValueAtTime(0.007, t + 4);
  g.gain.linearRampToValueAtTime(0, t + 6.2);
  const p = ctx.createStereoPanner();
  p.pan.setValueAtTime(rnd(-0.7, -0.3), t);
  p.pan.linearRampToValueAtTime(rnd(0.3, 0.7), t + 6);
  o.connect(f).connect(g).connect(p).connect(G!.out);
  track(o, f, g, p, vd);
  o.start(t);
  vib.start(t);
  o.stop(t + 6.3);
  vib.stop(t + 6.3);
}
/** Key ping: one quick ping from the middle. */
export function keyPing() {
  if (!live()) return;
  sonar(G!.ctx.currentTime + 0.01, pick(NOTES), 0.7, 0);
}
/** Keyboard: note i (0 low … 9 high) of a two-octave A-minor pentatonic, panned by `pan`. */
const KEYS = [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99];
export function note(i: number, pan: number) {
  if (!live()) return;
  const t = G!.ctx.currentTime + 0.005;
  const hz = tune(KEYS[Math.max(0, Math.min(KEYS.length - 1, i))]);
  ring(t, hz, Math.min(3, S.ring), 0.07, pan, [
    [1, 1],
    [2.01, 0.15],
    [3, 0.05],
  ]);
  ring(t + S.echoGap, hz, Math.min(2.4, S.ring * 0.75), 0.025, -pan);
}
