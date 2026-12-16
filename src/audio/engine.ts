// Procedural hip-hop engine (Tier 1) with an optional recorded music pack (Tier 2), stingers,
// adaptive layers and SFX. The AudioContext is created only after the first user input.
import * as S from './synth';
import { TRACKS, type TrackDef, type TrackId, type Stinger } from './tracks';
import { MUSIC_PACK } from './pack';

export interface AudioSettings { music: boolean; sfx: boolean; mute: boolean; musicVol: number; sfxVol: number; masterVol: number }
export type Sfx = 'step' | 'bump' | 'push' | 'ray' | 'rayEmpty' | 'capsule' | 'breakout' | 'splash' | 'sink' | 'commit' | 'commitRay'
  | 'power' | 'powerFail' | 'shot' | 'caught' | 'undo' | 'reset' | 'warn' | 'menu' | 'select' | 'respawn' | 'asleep' | 'charge';

/** Simple seeded PRNG for humanizing (audio only; the game itself never uses randomness). */
function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

interface Layers { idle: boolean; tension: boolean; full: boolean }

/** One track playing through its own buses, so two can crossfade over a bar. */
class Player {
  readonly def: TrackDef;
  readonly out: GainNode;
  readonly buses: S.Buses;
  private duck: GainNode;
  private lofi: BiquadFilterNode;
  private snareLP: BiquadFilterNode;
  private nodes: AudioNode[] = [];
  private crackleSrc: AudioBufferSourceNode | null = null;
  private sample: AudioBufferSourceNode | null = null;
  step = 0;
  nextTime = 0;
  layers: Layers = { idle: false, tension: false, full: false };
  pending: Layers | null = null;
  hush = 0; // bars to stay silent (caught / undo), counted at bar lines
  stopAt = Infinity;
  private rnd = rng(1234);
  private lastBass: number | undefined;

  private eng: AudioEngine;
  private buffer: AudioBuffer | null;

  constructor(eng: AudioEngine, def: TrackDef, startAt: number, buffer: AudioBuffer | null) {
    this.eng = eng; this.buffer = buffer;
    this.def = def;
    const ctx = eng.ctx!;
    this.out = ctx.createGain(); this.out.gain.value = 0;
    this.out.connect(eng.musicBus!);
    this.lofi = ctx.createBiquadFilter(); this.lofi.type = 'lowpass'; this.lofi.frequency.value = def.lofi ?? 18000; this.lofi.Q.value = 0.5;
    this.lofi.connect(this.out);
    // keys: duck (sidechain) -> tremolo -> wow (modulated delay) -> lofi
    this.duck = ctx.createGain();
    const trem = ctx.createGain(); trem.gain.value = 1;
    if (def.tremolo) { const lfo = ctx.createOscillator(); lfo.frequency.value = 4.6; const d = ctx.createGain(); d.gain.value = def.tremolo * 0.5; lfo.connect(d).connect(trem.gain); lfo.start(); this.nodes.push(lfo); }
    const wow = ctx.createDelay(0.05); wow.delayTime.value = 0.012;
    if (def.wow) { const lfo = ctx.createOscillator(); lfo.frequency.value = 0.6; const d = ctx.createGain(); d.gain.value = def.wow; lfo.connect(d).connect(wow.delayTime); lfo.start(); this.nodes.push(lfo); }
    this.duck.connect(trem).connect(wow).connect(this.lofi);
    const drums = ctx.createGain(); drums.gain.value = 0.9;
    this.snareLP = ctx.createBiquadFilter(); this.snareLP.type = 'lowpass'; this.snareLP.frequency.value = 20000;
    drums.connect(this.snareLP).connect(this.lofi);
    const bass = ctx.createGain(); bass.gain.value = 0.85; bass.connect(this.out); // 808 / bass stay clean, outside the lo-fi filter
    const fx = ctx.createGain(); fx.gain.value = 1; fx.connect(this.duck);
    this.buses = { ctx, drums, keys: this.duck, bass, fx, send: eng.reverbIn!, delay: eng.delayIn!, noise: eng.noise! };
    eng.setDelayTime((60 / def.bpm) * (def.bpm > 120 ? 1.5 : 0.75));
    if (def.crackle) this.crackle(def.crackle);
    this.nextTime = startAt;
    if (buffer) {
      const src = ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
      const meta = MUSIC_PACK[def.id];
      if (meta?.loopStart !== undefined) src.loopStart = meta.loopStart;
      if (meta?.loopEnd !== undefined) src.loopEnd = meta.loopEnd;
      src.connect(this.out); src.start(startAt); this.sample = src;
    }
  }

  private crackle(level: number) {
    const ctx = this.eng.ctx!;
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    const r = rng(99);
    for (let i = 0; i < len; i++) {
      d[i] = (r() * 2 - 1) * 0.012;
      if (r() < 0.0007) { const amp = 0.2 + r() * 0.6; for (let j = 0; j < 40 && i + j < len; j++) d[i + j] += amp * Math.exp(-j / 6) * (r() * 2 - 1); }
    }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    const g = ctx.createGain(); g.gain.value = level * 0.5;
    src.connect(hp).connect(g).connect(this.out); src.start();
    this.crackleSrc = src;
  }

  get stepDur() { return 60 / this.def.bpm / 4; }

  fadeIn(t: number, dur: number) { const g = this.out.gain; g.cancelScheduledValues(t); g.setValueAtTime(0.0001, t); g.linearRampToValueAtTime(1, t + dur); }
  fadeOut(t: number, dur: number) { const g = this.out.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0.0001, t + dur); this.stopAt = t + dur + 0.1; }

  /** Time of the next bar line / beat at or after `t`. */
  nextBar(t: number) { const sd = this.stepDur; let st = this.step, tt = this.nextTime; while (st % 16 !== 0 || tt < t) { st++; tt += sd; } return tt; }
  nextBeat(t: number) { const sd = this.stepDur; let st = this.step, tt = this.nextTime; while (st % 4 !== 0 || tt < t) { st++; tt += sd; } return tt; }

  dispose() {
    for (const n of this.nodes) { try { (n as OscillatorNode).stop(); } catch { /* */ } }
    try { this.crackleSrc?.stop(); } catch { /* */ }
    try { this.sample?.stop(); } catch { /* */ }
    this.out.disconnect();
  }

  /** Schedule every step that starts before `until`. */
  schedule(until: number) {
    const def = this.def;
    while (this.nextTime < until) {
      const st = this.step;
      const inBar = st % 16;
      const bar = Math.floor(st / 16);
      if (inBar === 0) {
        if (this.pending) { this.layers = this.pending; this.pending = null; }
        if (this.hush > 0) this.hush--;
        this.snareLP.frequency.setValueAtTime(this.layers.tension ? 1400 : 20000, this.nextTime);
      }
      // swing: delay odd 16ths
      const sd = this.stepDur;
      const swingOff = inBar % 2 === 1 ? (def.swing - 0.5) * 2 * sd : 0;
      const t = this.nextTime + swingOff + (this.rnd() - 0.5) * 0.008;
      if (!this.buffer && this.hush === 0) this.playStep(t, st, inBar, bar);
      this.nextTime += sd;
      this.step++;
    }
  }

  private playStep(t: number, st: number, i: number, bar: number) {
    const def = this.def, b = this.buses, L = this.layers;
    const phraseBar = bar % 8, phrase = Math.floor(bar / 8);
    const fill = phraseBar === 7 && phrase % 2 === 0;
    const drop = phraseBar === 7 && phrase % 2 === 1;
    const v = (base: number) => base * (0.86 + this.rnd() * 0.18);
    const at = (p: string | undefined) => (p ? p[i % p.length] : '-');
    const chordIdx = bar % def.chords.length;
    const root = def.roots[chordIdx];
    const sd = this.stepDur;
    const eng = this.eng;

    // ---- drums
    const kc = at(def.drums.k);
    const kickOn = (kc === 'x' || kc === 'o') && !(drop && i >= 8);
    if (kickOn) {
      if (def.kick === '808') S.kick808(b, t, v(kc === 'o' ? 0.5 : 0.95), 0.4); else S.kickBoom(b, t, v(kc === 'o' ? 0.5 : 0.9));
      // sidechain: duck keys/pads under the kick
      const g = this.duck.gain; g.cancelScheduledValues(t); g.setValueAtTime(0.5, t); g.linearRampToValueAtTime(1, t + 0.2);
      eng.notes++;
    }
    let sc = at(def.drums.s);
    if (fill && i >= 12) sc = 'x';
    if (sc === 'x' || sc === 'o') {
      const vel = sc === 'o' ? 0.25 : fill && i >= 12 ? 0.4 + (i - 12) * 0.15 : 0.8;
      if (L.idle && sc === 'x') S.rim(b, t, v(0.9));
      else if (!L.idle) S.snare(b, t, v(vel), { clap: def.clap && sc === 'x' && !fill, tone: def.snareTone, lofi: def.lofi });
      eng.notes++;
    }
    if (!L.idle) {
      const hc = at(def.drums.h);
      if (hc === 'x' || hc === 'o') S.hat(b, t, v(hc === 'o' ? 0.4 : (i % 4 === 0 ? 0.85 : 0.6)));
      else if (hc === 'r') { S.hat(b, t, v(0.6)); S.hat(b, t + sd / 2, v(0.5)); }
      else if (hc === 't') { for (let k = 0; k < 3; k++) S.hat(b, t + (sd * 2 * k) / 3, v(0.45 + k * 0.1)); }
      if (at(def.drums.oh) === 'x' || (L.full && i === 14)) S.hat(b, t, v(0.6), true);
      if (at(def.drums.rim) !== '-') S.rim(b, t, v(0.6));
      if (at(def.drums.shk) !== '-' || (L.full && i % 2 === 1)) S.shaker(b, t, v(0.8));
      if (def.perc === 'metal' && at(def.drums.perc) === 'x') S.metal(b, t, v(0.7));
      if (L.tension && i >= 12) { S.hat(b, t, v(0.35), false, 9500); S.hat(b, t + sd / 2, v(0.3), false, 9500); }
      if (L.full && (i === 6 || i === 10)) S.rim(b, t, v(0.5));
    }
    if (phraseBar === 0 && i === 0 && bar > 0 && (def.kick === '808' || L.full)) S.crash(b, t, v(0.6));
    if (drop && i === 8) S.revCymbal(b, t, 0.8, sd * 8);
    if (L.tension && i === 0) S.drone(b, t, 0.9, root - 12, sd * 16);

    // ---- bass
    const bc = at(def.bass);
    if (bc !== '-' && !(drop && i >= 8)) {
      const off: Record<string, number> = { x: 0, '3': 3, '4': 5, '5': 7, '7': 10, '8': 12, '^': 12, v: 0 };
      const m = root + (off[bc] ?? 0);
      const len = sd * (def.bassLen ?? 2);
      if (def.bassType === '808') S.bass808(b, t, v(0.9), m, len, bc === '^' || bc === 'v' ? this.lastBass : undefined);
      else S.pluckBass(b, t, v(0.8), m, len, def.bassType === 'upright');
      this.lastBass = m;
    }

    // ---- keys
    for (const k of def.keys) {
      if (at(k.rhythm) !== 'x') continue;
      const notes = def.chords[chordIdx];
      const len = sd * (k.len ?? 4);
      if (k.inst === 'rhodes') notes.forEach((m, j) => S.rhodes(b, t + j * 0.012, v(0.75), m, len));
      else if (k.inst === 'pad') notes.forEach((m) => S.pad(b, t, 1, m, len, def.id === 'floor5' ? 700 : 1400));
      else if (k.inst === 'gtr') S.gtr(b, t, v(1), notes[(i / 3) % notes.length | 0] + 12);
      else if (k.inst === 'stab' && bar % 2 === 0) S.stab(b, t, v(1), notes, len);
      eng.notes++;
    }

    // ---- melody: every other 8-bar phrase (variation), always in the title track
    const mel = def.melody;
    if (mel && (phrase % 2 === 1 || def.id === 'title')) {
      const pos = st % 128;
      for (const [s, m, l] of mel.notes) {
        if (s !== pos) continue;
        if (mel.inst === 'bell') S.bell(b, t, v(0.9), m); else S.lead(b, t, v(0.9), m, sd * l, mel.inst);
      }
    }
  }
}

export class AudioEngine {
  ctx: AudioContext | null = null;
  musicBus: GainNode | null = null;
  sfxBus: GainNode | null = null;
  master: GainNode | null = null;
  reverbIn: GainNode | null = null;
  delayIn: GainNode | null = null;
  noise: AudioBuffer | null = null;
  private delay: DelayNode | null = null;
  private analyser: AnalyserNode | null = null;
  private players: Player[] = [];
  private current: TrackId | null = null;
  private wanted: TrackId | null = null;
  private timer = 0;
  private warnGain: GainNode | null = null;
  private packBuffers: Partial<Record<TrackId, AudioBuffer>> = {};
  private layers: Layers = { idle: false, tension: false, full: false };
  settings: AudioSettings;
  /** Test/diagnostic counters. */
  notes = 0;
  sfxCount = 0;
  lastSfx = '';

  constructor(settings: AudioSettings) { this.settings = settings; }

  get state(): string { return this.ctx?.state ?? 'none'; }
  /** Output level (RMS of the final mix) for tests and diagnostics. */
  level(): number {
    if (!this.analyser) return 0;
    const d = new Float32Array(this.analyser.fftSize); this.analyser.getFloatTimeDomainData(d);
    let s = 0; for (const x of d) s += x * x;
    return Math.sqrt(s / d.length);
  }
  get track(): TrackId | null { return this.current; }

  /** Call from a user gesture (key, click, tap). Safe to call repeatedly. */
  unlock() {
    if (!this.ctx) {
      const AC: typeof AudioContext | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      try { this.ctx = new AC({ latencyHint: 'interactive' }); } catch { return; }
      this.build();
      this.timer = window.setInterval(() => this.pump(), 25);
      if (this.wanted) this.playTrack(this.wanted);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
  }

  suspend() { if (this.ctx?.state === 'running') void this.ctx.suspend().catch(() => {}); }
  resume() { if (this.ctx?.state === 'suspended') void this.ctx.resume().catch(() => {}); }

  private build() {
    const ctx = this.ctx!;
    const sr = ctx.sampleRate;
    this.noise = ctx.createBuffer(1, sr * 2, sr);
    const nd = this.noise.getChannelData(0); const r = rng(7);
    for (let i = 0; i < nd.length; i++) nd[i] = r() * 2 - 1;
    // master chain: gentle saturation -> compressor -> limiter
    this.master = ctx.createGain();
    const sat = ctx.createWaveShaper(); const n = 1024; const curve = new Float32Array(new ArrayBuffer(n * 4));
    for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; curve[i] = Math.tanh(x * 1.2) / Math.tanh(1.2); }
    sat.curve = curve;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.2; comp.knee.value = 6;
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -2; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.08; lim.knee.value = 0;
    this.analyser = ctx.createAnalyser(); this.analyser.fftSize = 1024;
    this.master.connect(sat).connect(comp).connect(lim).connect(this.analyser).connect(ctx.destination);
    this.musicBus = ctx.createGain(); this.musicBus.connect(this.master);
    this.sfxBus = ctx.createGain(); this.sfxBus.connect(this.master);
    // generated convolution reverb (high-passed send keeps the low end mono and clean)
    const ir = ctx.createBuffer(2, sr * 2.2, sr);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); const rr = rng(11 + c); for (let i = 0; i < d.length; i++) d[i] = (rr() * 2 - 1) * Math.pow(1 - i / d.length, 3.2); }
    const conv = ctx.createConvolver(); conv.buffer = ir;
    this.reverbIn = ctx.createGain(); this.reverbIn.gain.value = 0.6;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 180;
    const rg = ctx.createGain(); rg.gain.value = 0.35;
    this.reverbIn.connect(hp).connect(conv).connect(rg).connect(this.musicBus);
    // tempo-synced delay
    this.delayIn = ctx.createGain(); this.delayIn.gain.value = 1;
    this.delay = ctx.createDelay(2); this.delay.delayTime.value = 0.5;
    const fb = ctx.createGain(); fb.gain.value = 0.32;
    const dlp = ctx.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 2800;
    const dg = ctx.createGain(); dg.gain.value = 0.3;
    this.delayIn.connect(this.delay).connect(dlp).connect(fb).connect(this.delay);
    dlp.connect(dg).connect(this.musicBus);
    this.applySettings();
    void this.decodePack();
  }

  setDelayTime(s: number) { if (this.delay && this.ctx) this.delay.delayTime.setTargetAtTime(Math.min(1.9, s), this.ctx.currentTime, 0.05); }

  private async decodePack() {
    for (const [id, meta] of Object.entries(MUSIC_PACK)) {
      if (!meta?.data) continue;
      try {
        const bin = atob(meta.data.slice(meta.data.indexOf(',') + 1));
        const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        this.packBuffers[id as TrackId] = await this.ctx!.decodeAudioData(bytes.buffer);
      } catch { /* bad file: fall back to the procedural track */ }
    }
  }

  applySettings() {
    if (!this.ctx) return;
    const s = this.settings, t = this.ctx.currentTime;
    this.master!.gain.setTargetAtTime(s.mute ? 0 : s.masterVol, t, 0.02);
    this.musicBus!.gain.setTargetAtTime(s.music ? s.musicVol * 0.8 : 0, t, 0.05);
    this.sfxBus!.gain.setTargetAtTime(s.sfx ? s.sfxVol : 0, t, 0.02);
  }

  private pump() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const until = ctx.currentTime + 0.15;
    for (const p of this.players) p.schedule(until);
    for (let i = this.players.length - 1; i >= 0; i--) {
      if (ctx.currentTime > this.players[i].stopAt) { this.players[i].dispose(); this.players.splice(i, 1); }
    }
  }

  private get live(): Player | null { return this.players.find((p) => p.def.id === this.current && p.stopAt === Infinity) ?? null; }

  /** Switch tracks, crossfading over one bar on the bar line. Same track = keep the loop going. */
  playTrack(id: TrackId, opts: { restart?: boolean } = {}) {
    this.wanted = id;
    if (!this.ctx) return;
    if (this.current === id && this.live && !opts.restart) return;
    const ctx = this.ctx;
    const old = this.live;
    const now = ctx.currentTime + 0.06;
    const start = old ? old.nextBar(now) : now;
    const barDur = old ? old.stepDur * 16 : 0.3;
    old?.fadeOut(start, barDur);
    const p = new Player(this, TRACKS[id], start, this.packBuffers[id] ?? null);
    p.layers = { ...this.layers };
    p.fadeIn(start, old ? barDur : 0.05);
    this.players.push(p);
    this.current = id;
    if (id === 'title' && !old) S.scratch(p.buses, start, 1, 0.4);
  }

  stopMusic() {
    if (!this.ctx) { this.wanted = null; return; }
    const t = this.ctx.currentTime;
    for (const p of this.players) if (p.stopAt === Infinity) p.fadeOut(t, 0.6);
    this.current = null; this.wanted = null;
  }

  /** Adaptive layers; applied on the next bar line, never mid-bar. */
  setLayers(l: Partial<Layers>) {
    const n = { ...this.layers, ...l };
    if (n.idle === this.layers.idle && n.tension === this.layers.tension && n.full === this.layers.full) return;
    this.layers = n;
    for (const p of this.players) p.pending = { ...n };
    this.warn(n.tension);
  }

  private warn(on: boolean) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    if (!this.warnGain) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 55;
      const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 110.7;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 3; const lg = ctx.createGain(); lg.gain.value = 0.02;
      this.warnGain = ctx.createGain(); this.warnGain.gain.value = 0;
      lfo.connect(lg).connect(this.warnGain.gain);
      o.connect(lp); o2.connect(lp); lp.connect(this.warnGain).connect(this.sfxBus!);
      o.start(); o2.start(); lfo.start();
    }
    this.warnGain.gain.setTargetAtTime(on ? 0.05 : 0, t, 0.12);
  }

  private beatTime(): number {
    const ctx = this.ctx!;
    const p = this.live;
    const now = ctx.currentTime + 0.02;
    if (!p || !this.settings.music || this.settings.mute) return now;
    const t = p.nextBeat(now);
    return t - now > 0.35 ? now : t; // never make the player wait long for feedback
  }

  /** Musical stingers, quantized to the next beat. Routed with the music (they are part of the score). */
  stinger(name: Stinger, n = 1) {
    if (!this.ctx || !this.musicBus) return;
    const t = this.beatTime();
    const p = this.live;
    const def = p?.def ?? TRACKS.title;
    const b = this.stingBuses();
    const key = def.keyRoot + 12;
    const sd = p ? p.stepDur : 0.17;
    switch (name) {
      case 'commit': for (let i = 0; i < 4; i++) S.hat(b, t + i * sd / 2, 0.5 + i * 0.1); S.bell(b, t, 0.9, key + 19); break;
      case 'commitRay': for (let i = 0; i < 6; i++) S.hat(b, t + i * sd / 3, 0.5); S.bell(b, t, 0.9, key + 24); S.bell(b, t + sd, 0.7, key + 31); break;
      case 'vault': S.scratch(b, t, 1, 0.3); S.stab(b, t + 0.3, 1.2, [key, key + 3, key + 7, key + 10], 0.5); break;
      case 'release': {
        const o = b.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(S.mtof(key - 12), t); o.frequency.exponentialRampToValueAtTime(S.mtof(key + 12), t + 0.6);
        const g = b.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.08, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
        const lp = b.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(400, t); lp.frequency.exponentialRampToValueAtTime(5000, t + 0.6);
        o.connect(lp).connect(g).connect(b.fx); o.start(t); o.stop(t + 0.9);
        S.clap(b, t + 0.6, 0.9); break;
      }
      case 'gate': S.kick808(b, t, 1, 0.9); S.bass808(b, t, 0.9, def.roots[0] - 12 < 24 ? def.roots[0] : def.roots[0] - 12, 1.2, def.roots[0] + 12); break;
      case 'caught': {
        // record stop: the beat drops out for a bar while a tape slow-down plays
        for (const pl of this.players) { pl.hush = 2; const g = pl.out.gain; const now = b.ctx.currentTime; g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0.0001, now + 0.35); g.setValueAtTime(0.0001, pl.nextBar(now + 0.4)); g.linearRampToValueAtTime(1, pl.nextBar(now + 0.4) + 0.05); }
        const now = b.ctx.currentTime;
        const o = b.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(S.mtof(key), now); o.frequency.exponentialRampToValueAtTime(30, now + 0.55);
        const g = b.ctx.createGain(); g.gain.setValueAtTime(0.12, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
        const lp = b.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(3000, now); lp.frequency.exponentialRampToValueAtTime(200, now + 0.55);
        o.connect(lp).connect(g).connect(this.sfxBus!); o.start(now); o.stop(now + 0.65);
        break;
      }
      case 'clear': {
        const riff = [0, 3, 7, 10, 12, 10, 7, 12, 15, 14, 12, 19];
        riff.forEach((d, i) => S.rhodes(b, t + i * sd * (32 / riff.length) / 2, 0.9, key + d, sd * 2));
        S.bell(b, t + sd * 16, 0.9, key + 24);
        S.kickBoom(b, t, 0.9); S.snare(b, t + sd * 4, 0.7, { clap: true }); S.kickBoom(b, t + sd * 8, 0.8); S.snare(b, t + sd * 12, 0.7, { clap: true });
        break;
      }
      case 'star': for (let i = 0; i < n; i++) { S.bell(b, t + i * 0.28, 1, key + [12, 16, 19][i % 3]); S.snare(b, t + i * 0.28, 0.4); } break;
      case 'highscore': S.scratch(b, t, 1, 0.3); S.stab(b, t + 0.32, 1.4, [key, key + 4, key + 7, key + 11], 0.6); S.stab(b, t + 0.62, 1.2, [key + 2, key + 5, key + 9, key + 12], 0.7); break;
    }
    this.notes++;
  }

  private stingBuses(): S.Buses {
    const ctx = this.ctx!;
    return { ctx, drums: this.musicBus!, keys: this.musicBus!, bass: this.musicBus!, fx: this.musicBus!, send: this.reverbIn!, delay: this.delayIn!, noise: this.noise! };
  }
  private sfxBuses(): S.Buses {
    const ctx = this.ctx!;
    return { ctx, drums: this.sfxBus!, keys: this.sfxBus!, bass: this.sfxBus!, fx: this.sfxBus!, send: this.reverbIn!, delay: this.delayIn!, noise: this.noise! };
  }

  /** Brief pause in the music until the next bar (undo's tape rewind). */
  private rewindDip() {
    const ctx = this.ctx!; const now = ctx.currentTime;
    for (const p of this.players) {
      if (p.stopAt !== Infinity) continue;
      const g = p.out.gain; const back = p.nextBar(now + 0.2);
      g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0.15, now + 0.08); g.setValueAtTime(0.15, back - 0.02); g.linearRampToValueAtTime(1, back);
    }
  }

  /** Sound effects: immediate, layered, tuned to the current track's key where melodic. */
  sfx(name: Sfx) {
    if (!this.ctx || !this.sfxBus || this.ctx.state !== 'running') return;
    const b = this.sfxBuses(); const ctx = this.ctx; const t = ctx.currentTime + 0.005;
    const key = (this.live?.def.keyRoot ?? 57) + 12;
    this.sfxCount++; this.lastSfx = name;
    const tone = (type: OscillatorType, f0: number, f1: number, dur: number, vol: number, filter?: number) => {
      const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      let n: AudioNode = o;
      if (filter) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filter; n = n.connect(f); }
      n.connect(g).connect(this.sfxBus!); o.start(t); o.stop(t + dur + 0.05);
    };
    const noiseHit = (type: BiquadFilterType, f: number, dur: number, vol: number, q = 1) => {
      const s = ctx.createBufferSource(); s.buffer = this.noise!; s.start(t, Math.random()); s.stop(t + dur + 0.05);
      const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
      const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(fl).connect(g).connect(this.sfxBus!);
      return fl;
    };
    switch (name) {
      case 'step': tone('sine', 140, 60, 0.07, 0.22); noiseHit('highpass', 6000, 0.02, 0.03); break;
      case 'bump': tone('sine', 90, 50, 0.1, 0.25); break;
      case 'push': tone('sine', 70, 38, 0.22, 0.5); noiseHit('lowpass', 500, 0.18, 0.25); break;
      case 'ray': { tone('sawtooth', 1800, 300, 0.25, 0.12, 4000); const f = noiseHit('bandpass', 3000, 0.2, 0.15, 3); f.frequency.exponentialRampToValueAtTime(600, t + 0.2); break; }
      case 'rayEmpty': tone('square', 220, 180, 0.08, 0.06, 1200); tone('square', 180, 150, 0.08, 0.05, 1200); break;
      case 'capsule': tone('sine', 300, 900, 0.12, 0.25); S.snare(b, t + 0.04, 0.25, { send: 0.1 }); break;
      case 'breakout': tone('sine', 900, 200, 0.18, 0.22); noiseHit('bandpass', 1500, 0.12, 0.2, 2); break;
      case 'splash': noiseHit('bandpass', 900, 0.4, 0.35, 0.8); tone('sine', 400, 150, 0.2, 0.12); break;
      case 'sink': for (let i = 0; i < 4; i++) { const o = ctx.createOscillator(); o.frequency.setValueAtTime(500 + i * 120, t + i * 0.09); o.frequency.exponentialRampToValueAtTime(900 + i * 150, t + i * 0.09 + 0.06); const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t + i * 0.09); g.gain.linearRampToValueAtTime(0.12, t + i * 0.09 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 0.08); o.connect(g).connect(this.sfxBus!); o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.1); } break;
      case 'commit': S.bell(b, t, 0.8, key + 12); break;
      case 'commitRay': S.bell(b, t, 0.8, key + 12); S.bell(b, t + 0.07, 0.7, key + 19); tone('square', 1200, 2400, 0.12, 0.04, 5000); break;
      case 'power': { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(200, t); o.frequency.exponentialRampToValueAtTime(1600, t + 0.5); const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(6000, t + 0.5); const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.1, t + 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6); o.connect(f).connect(g).connect(this.sfxBus!); o.start(t); o.stop(t + 0.65); break; }
      case 'powerFail': tone('square', 160, 120, 0.15, 0.06, 900); break;
      case 'shot': tone('square', 900, 400, 0.12, 0.06, 2500); noiseHit('highpass', 3000, 0.06, 0.08); break;
      case 'caught': tone('sawtooth', 600, 80, 0.4, 0.12, 2000); noiseHit('lowpass', 800, 0.3, 0.3); break;
      case 'undo': { this.rewindDip(); const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.22); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1200; f.Q.value = 1.5; const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.08, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25); o.connect(f).connect(g).connect(this.sfxBus!); o.start(t); o.stop(t + 0.3); break; }
      case 'reset': { const f = noiseHit('bandpass', 400, 0.4, 0.3, 1.5); f.frequency.exponentialRampToValueAtTime(4000, t + 0.35); break; }
      case 'warn': tone('sawtooth', 110, 105, 0.3, 0.05, 400); break;
      case 'menu': tone('sine', 880, 880, 0.05, 0.06); break;
      case 'select': S.bell(b, t, 0.6, key + 12); break;
      case 'respawn': tone('sine', 200, 600, 0.2, 0.1); break;
      case 'asleep': tone('sine', 500, 200, 0.4, 0.1); break;
      case 'charge': tone('sawtooth', 80, 160, 0.25, 0.08, 600); break;
    }
  }

  dispose() { clearInterval(this.timer); void this.ctx?.close(); }
}
