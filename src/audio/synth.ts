// Synth voices for the procedural hip-hop engine. Every voice is plain Web Audio nodes scheduled
// at an exact time `t`; nothing is sampled from any recording.

export const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export interface Buses {
  ctx: AudioContext;
  drums: AudioNode; // dry drum bus (kick/808 stay out of the reverb)
  keys: AudioNode; // ducked by the kick, tremolo, tape wow
  bass: AudioNode; // mono, clean
  fx: AudioNode; // pads / leads / bells
  send: AudioNode; // reverb send (high-passed)
  delay: AudioNode; // tempo-synced delay send
  noise: AudioBuffer;
}

function env(g: GainNode, t: number, a: number, peak: number, d: number, s = 0, rel = 0.05, hold = 0) {
  const p = g.gain;
  p.cancelScheduledValues(t);
  p.setValueAtTime(0.0001, t);
  p.linearRampToValueAtTime(peak, t + a);
  if (hold > 0) {
    p.setTargetAtTime(Math.max(0.0001, peak * s), t + a, d / 3);
    p.setTargetAtTime(0.0001, t + a + hold, rel / 3);
  } else p.exponentialRampToValueAtTime(Math.max(0.0001, peak * s || 0.0001), t + a + d);
}

function osc(ctx: AudioContext, type: OscillatorType, f: number, t: number, dur: number) {
  const o = ctx.createOscillator();
  o.type = type; o.frequency.setValueAtTime(f, t);
  o.start(t); o.stop(t + dur + 0.05);
  return o;
}
function noiseSrc(b: Buses, t: number, dur: number, rate = 1) {
  const s = b.ctx.createBufferSource();
  s.buffer = b.noise; s.playbackRate.value = rate;
  s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  return s;
}
function gain(ctx: AudioContext, v = 0) { const g = ctx.createGain(); g.gain.value = v; return g; }
function filt(ctx: AudioContext, type: BiquadFilterType, f: number, q = 0.7) { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; }
let softClipCurve: Float32Array<ArrayBuffer> | null = null;
function softClip(ctx: AudioContext, amount = 2.5) {
  if (!softClipCurve) {
    const n = 1024; softClipCurve = new Float32Array(new ArrayBuffer(n * 4));
    for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; softClipCurve[i] = Math.tanh(x * amount) / Math.tanh(amount); }
  }
  const w = ctx.createWaveShaper(); w.curve = softClipCurve; w.oversample = '2x'; return w;
}

// ---------------- drums ----------------
/** 808 kick: sine with a pitch drop, soft-clipped. */
export function kick808(b: Buses, t: number, v: number, len = 0.55) {
  const { ctx } = b;
  const o = osc(ctx, 'sine', 160, t, len);
  o.frequency.exponentialRampToValueAtTime(48, t + 0.09);
  const g = gain(ctx); env(g, t, 0.002, v, len, 0.0001);
  const c = softClip(ctx, 2);
  o.connect(g).connect(c).connect(b.drums);
}
/** Boom-bap kick: punchier, shorter, with a click. */
export function kickBoom(b: Buses, t: number, v: number) {
  const { ctx } = b;
  const o = osc(ctx, 'sine', 120, t, 0.35);
  o.frequency.exponentialRampToValueAtTime(52, t + 0.06);
  const g = gain(ctx); env(g, t, 0.002, v * 1.1, 0.32);
  const c = softClip(ctx, 3);
  o.connect(g).connect(c).connect(b.drums);
  const n = noiseSrc(b, t, 0.02); const ng = gain(ctx); env(ng, t, 0.001, v * 0.35, 0.015);
  n.connect(filt(ctx, 'highpass', 2500)).connect(ng).connect(b.drums);
}
/** Snare: noise + tone body, optional clap layer. */
export function snare(b: Buses, t: number, v: number, opts: { clap?: boolean; tone?: number; lofi?: number; send?: number } = {}) {
  const { ctx } = b;
  const body = osc(ctx, 'triangle', opts.tone ?? 190, t, 0.15);
  body.frequency.exponentialRampToValueAtTime((opts.tone ?? 190) * 0.75, t + 0.08);
  const bg = gain(ctx); env(bg, t, 0.001, v * 0.5, 0.11);
  const n = noiseSrc(b, t, 0.25);
  const ng = gain(ctx); env(ng, t, 0.001, v * 0.55, 0.19);
  const hp = filt(ctx, 'highpass', 900);
  const lp = filt(ctx, 'lowpass', opts.lofi ?? 9000);
  const out = gain(ctx, 1);
  body.connect(bg).connect(out);
  n.connect(hp).connect(ng).connect(lp).connect(out);
  out.connect(b.drums);
  const s = gain(ctx, opts.send ?? 0.25); out.connect(s).connect(b.send);
  if (opts.clap) clap(b, t, v * 0.6);
}
export function clap(b: Buses, t: number, v: number) {
  const { ctx } = b;
  const bp = filt(ctx, 'bandpass', 1300, 1.2);
  const g = gain(ctx);
  const p = g.gain; p.setValueAtTime(0.0001, t);
  for (let i = 0; i < 3; i++) { const tt = t + i * 0.011; p.setValueAtTime(v, tt); p.exponentialRampToValueAtTime(v * 0.2, tt + 0.009); }
  p.setValueAtTime(v * 0.8, t + 0.034); p.exponentialRampToValueAtTime(0.0001, t + 0.2);
  const n = noiseSrc(b, t, 0.25);
  n.connect(bp).connect(g).connect(b.drums);
  const s = gain(ctx, 0.35); g.connect(s).connect(b.send);
}
export function rim(b: Buses, t: number, v: number) {
  const { ctx } = b;
  const o = osc(ctx, 'square', 1700, t, 0.04);
  const g = gain(ctx); env(g, t, 0.001, v * 0.25, 0.03);
  o.connect(filt(ctx, 'bandpass', 1800, 4)).connect(g).connect(b.drums);
  const o2 = osc(ctx, 'triangle', 480, t, 0.04); const g2 = gain(ctx); env(g2, t, 0.001, v * 0.3, 0.025); o2.connect(g2).connect(b.drums);
}
export function hat(b: Buses, t: number, v: number, open = false, tone = 8000) {
  const { ctx } = b;
  const n = noiseSrc(b, t, open ? 0.4 : 0.06);
  const hp = filt(ctx, 'highpass', tone); const bp = filt(ctx, 'bandpass', tone * 1.3, 0.8);
  const g = gain(ctx); env(g, t, 0.001, v * 0.32, open ? 0.32 : 0.04);
  n.connect(hp).connect(bp).connect(g).connect(b.drums);
}
export function shaker(b: Buses, t: number, v: number) {
  const { ctx } = b;
  const n = noiseSrc(b, t, 0.08);
  const g = gain(ctx); const p = g.gain; p.setValueAtTime(0.0001, t); p.linearRampToValueAtTime(v * 0.16, t + 0.025); p.exponentialRampToValueAtTime(0.0001, t + 0.07);
  n.connect(filt(ctx, 'bandpass', 6000, 1.5)).connect(g).connect(b.drums);
}
export function crash(b: Buses, t: number, v: number) {
  const { ctx } = b;
  const n = noiseSrc(b, t, 1.8);
  const g = gain(ctx); env(g, t, 0.002, v * 0.25, 1.6);
  n.connect(filt(ctx, 'highpass', 4500)).connect(g).connect(b.drums);
  const s = gain(ctx, 0.3); g.connect(s).connect(b.send);
}
/** Reverse cymbal swell ending exactly at t + len. */
export function revCymbal(b: Buses, t: number, v: number, len: number) {
  const { ctx } = b;
  const n = noiseSrc(b, t, len);
  const g = gain(ctx); const p = g.gain; p.setValueAtTime(0.0001, t); p.exponentialRampToValueAtTime(v * 0.25, t + len); p.linearRampToValueAtTime(0.0001, t + len + 0.02);
  n.connect(filt(ctx, 'highpass', 5000)).connect(g).connect(b.fx);
}
/** Industrial hit (Floor 2): metallic ring + noise thump. */
export function metal(b: Buses, t: number, v: number) {
  const { ctx } = b;
  for (const f of [523, 1187, 1693]) { const o = osc(ctx, 'square', f, t, 0.25); const g = gain(ctx); env(g, t, 0.001, v * 0.05, 0.2); o.connect(filt(ctx, 'bandpass', f, 8)).connect(g).connect(b.drums); }
  const n = noiseSrc(b, t, 0.1, 0.5); const ng = gain(ctx); env(ng, t, 0.001, v * 0.3, 0.08); n.connect(filt(ctx, 'lowpass', 900)).connect(ng).connect(b.drums);
  const s = gain(ctx, 0.2); ng.connect(s).connect(b.send);
}

// ---------------- bass ----------------
/** Long 808 bass with an optional glide from the previous note. */
export function bass808(b: Buses, t: number, v: number, m: number, len: number, glideFrom?: number) {
  const { ctx } = b;
  const o = osc(ctx, 'sine', mtof(glideFrom ?? m), t, len);
  if (glideFrom !== undefined) o.frequency.exponentialRampToValueAtTime(mtof(m), t + 0.09);
  const g = gain(ctx); env(g, t, 0.004, v, len, 0.6, 0.12, len - 0.1);
  const c = softClip(ctx, 1.6);
  const lp = filt(ctx, 'lowpass', 900);
  o.connect(g).connect(c).connect(lp).connect(b.bass);
}
/** Plucked / upright-style bass. */
export function pluckBass(b: Buses, t: number, v: number, m: number, len: number, upright = false) {
  const { ctx } = b;
  const o = osc(ctx, upright ? 'triangle' : 'sawtooth', mtof(m), t, len);
  const lp = filt(ctx, 'lowpass', upright ? 700 : 500, upright ? 2 : 4);
  lp.frequency.setValueAtTime(upright ? 1800 : 1400, t); lp.frequency.exponentialRampToValueAtTime(upright ? 350 : 260, t + 0.18);
  const g = gain(ctx); env(g, t, 0.004, v * (upright ? 0.9 : 0.55), len, 0.35, 0.08, len * 0.8);
  o.connect(lp).connect(g).connect(b.bass);
  if (upright) { const n = noiseSrc(b, t, 0.03); const ng = gain(ctx); env(ng, t, 0.001, v * 0.08, 0.02); n.connect(filt(ctx, 'bandpass', 900, 2)).connect(ng).connect(b.bass); }
}

// ---------------- keys and leads ----------------
/** FM electric piano (Rhodes-like). Tremolo and tape wow live on the keys bus. */
export function rhodes(b: Buses, t: number, v: number, m: number, len: number) {
  const { ctx } = b;
  const f = mtof(m);
  const car = osc(ctx, 'sine', f, t, len + 0.6);
  const mod = osc(ctx, 'sine', f, t, len + 0.6);
  const mg = gain(ctx); const p = mg.gain; p.setValueAtTime(f * 1.6 * v, t); p.exponentialRampToValueAtTime(f * 0.15, t + 0.6);
  mod.connect(mg).connect(car.frequency);
  const tine = osc(ctx, 'sine', f * 14, t, 0.2); const tg = gain(ctx); env(tg, t, 0.001, v * 0.03, 0.12); tine.connect(tg).connect(b.keys);
  const g = gain(ctx); env(g, t, 0.005, v * 0.22, 1.2, 0.35, 0.35, len);
  car.connect(g).connect(b.keys);
  const s = gain(ctx, 0.3); g.connect(s).connect(b.send);
}
export function pad(b: Buses, t: number, v: number, m: number, len: number, bright = 1200) {
  const { ctx } = b;
  const g = gain(ctx); const p = g.gain; p.setValueAtTime(0.0001, t); p.linearRampToValueAtTime(v * 0.07, t + len * 0.35); p.setValueAtTime(v * 0.07, t + len * 0.7); p.linearRampToValueAtTime(0.0001, t + len + 0.4);
  const lp = filt(ctx, 'lowpass', bright, 0.5);
  for (const d of [-7, 7]) { const o = osc(ctx, 'sawtooth', mtof(m), t, len + 0.5); o.detune.value = d; o.connect(lp); }
  lp.connect(g).connect(b.keys);
  const s = gain(ctx, 0.5); g.connect(s).connect(b.send);
}
export function bell(b: Buses, t: number, v: number, m: number) {
  const { ctx } = b;
  const f = mtof(m);
  const car = osc(ctx, 'sine', f, t, 1.6);
  const mod = osc(ctx, 'sine', f * 3.5, t, 1.6);
  const mg = gain(ctx); mg.gain.setValueAtTime(f * 2.2, t); mg.gain.exponentialRampToValueAtTime(f * 0.05, t + 1.2);
  mod.connect(mg).connect(car.frequency);
  const g = gain(ctx); env(g, t, 0.002, v * 0.14, 1.4);
  car.connect(g).connect(b.fx);
  const s = gain(ctx, 0.45); g.connect(s).connect(b.send);
  const dl = gain(ctx, 0.3); g.connect(dl).connect(b.delay);
}
/** Muted guitar-like pluck (filtered square, very short). */
export function gtr(b: Buses, t: number, v: number, m: number) {
  const { ctx } = b;
  const o = osc(ctx, 'square', mtof(m), t, 0.2);
  const lp = filt(ctx, 'lowpass', 2200, 1.5); lp.frequency.setValueAtTime(2600, t); lp.frequency.exponentialRampToValueAtTime(500, t + 0.12);
  const g = gain(ctx); env(g, t, 0.002, v * 0.08, 0.14);
  o.connect(lp).connect(g).connect(b.keys);
}
/** Warm synth lead. style: 'saw' warm lead, 'whistle' sine with vibrato, 'talk' formant-ish. */
export type LeadStyle = 'saw' | 'whistle' | 'talk';
export function lead(b: Buses, t: number, v: number, m: number, len: number, style: LeadStyle = 'saw', glideFrom?: number) {
  const { ctx } = b;
  const o = osc(ctx, style === 'whistle' ? 'sine' : 'sawtooth', mtof(glideFrom ?? m), t, len + 0.2);
  if (glideFrom !== undefined) o.frequency.exponentialRampToValueAtTime(mtof(m), t + 0.08);
  const vib = osc(ctx, 'sine', 5.5, t, len + 0.2); const vg = gain(ctx, style === 'whistle' ? 9 : 4); vib.connect(vg).connect(o.detune);
  const g = gain(ctx); env(g, t, style === 'whistle' ? 0.03 : 0.01, v * (style === 'whistle' ? 0.12 : 0.07), 0.3, 0.7, 0.12, len);
  let node: AudioNode = o;
  if (style === 'talk') {
    const f1 = filt(ctx, 'bandpass', 700, 5); f1.frequency.setValueAtTime(500, t); f1.frequency.linearRampToValueAtTime(1300, t + len * 0.5); f1.frequency.linearRampToValueAtTime(650, t + len);
    node = node.connect(f1);
  } else if (style === 'saw') node = node.connect(filt(ctx, 'lowpass', 2400, 1));
  node.connect(g).connect(b.fx);
  const s = gain(ctx, 0.25); g.connect(s).connect(b.delay);
  const r = gain(ctx, 0.3); g.connect(r).connect(b.send);
}
/** Orchestral synth stab (cinematic). */
export function stab(b: Buses, t: number, v: number, notes: number[], len = 0.35) {
  const { ctx } = b;
  const lp = filt(ctx, 'lowpass', 3000, 0.8); lp.frequency.setValueAtTime(4200, t); lp.frequency.exponentialRampToValueAtTime(900, t + len);
  const g = gain(ctx); env(g, t, 0.006, v * 0.07, len, 0.0001);
  for (const m of notes) for (const d of [-9, 0, 9]) { const o = osc(ctx, 'sawtooth', mtof(m), t, len + 0.1); o.detune.value = d; o.connect(lp); }
  lp.connect(g).connect(b.fx);
  const s = gain(ctx, 0.6); g.connect(s).connect(b.send);
}
/** Synthesized record scratch: band-passed noise + saw with a back-and-forth pitch sweep. */
export function scratch(b: Buses, t: number, v: number, len = 0.32) {
  const { ctx } = b;
  const o = osc(ctx, 'sawtooth', 300, t, len);
  const f = o.frequency;
  f.setValueAtTime(220, t); f.exponentialRampToValueAtTime(1100, t + len * 0.3); f.exponentialRampToValueAtTime(180, t + len * 0.55); f.exponentialRampToValueAtTime(900, t + len * 0.8); f.exponentialRampToValueAtTime(260, t + len);
  const bp = filt(ctx, 'bandpass', 1200, 2);
  const g = gain(ctx); env(g, t, 0.005, v * 0.12, len, 0.0001);
  o.connect(bp).connect(g).connect(b.fx);
  const n = noiseSrc(b, t, len); const nb = filt(ctx, 'bandpass', 2000, 3);
  nb.frequency.setValueAtTime(800, t); nb.frequency.exponentialRampToValueAtTime(3500, t + len * 0.3); nb.frequency.exponentialRampToValueAtTime(700, t + len * 0.6); nb.frequency.exponentialRampToValueAtTime(3000, t + len);
  const ng = gain(ctx); env(ng, t, 0.005, v * 0.25, len, 0.0001);
  n.connect(nb).connect(ng).connect(b.fx);
}
/** Low tension drone (sightline nearby). */
export function drone(b: Buses, t: number, v: number, m: number, len: number) {
  const { ctx } = b;
  const lp = filt(ctx, 'lowpass', 300, 3);
  const g = gain(ctx); const p = g.gain; p.setValueAtTime(0.0001, t); p.linearRampToValueAtTime(v * 0.08, t + len * 0.3); p.linearRampToValueAtTime(0.0001, t + len);
  for (const d of [0, 12.1]) { const o = osc(ctx, 'sawtooth', mtof(m + (d > 12 ? 12 : 0)), t, len); o.detune.value = d > 12 ? 9 : 0; o.connect(lp); }
  lp.connect(g).connect(b.fx);
}
