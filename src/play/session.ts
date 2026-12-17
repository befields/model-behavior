// One room being played: runs the simulation in real time (one tick every 140 ms), buffers input,
// keeps undo snapshots, and works out the score when the room is cleared.
import { loadLevel, step, cloneState, stateKey, TICK_MS, type Level } from '../game/sim.ts';
import { solve } from '../game/solve.ts';
import type { Action, Dir, RoomSpec, State } from '../game/types.ts';
import { SCORE } from '../content/content.ts';

export interface RoomStats { moves: number; ticks: number; undos: number; hints: number; resets: number; mistakes: number }
export interface RoomScore {
  base: number; movesBonus: number; timeBonus: number; noUndo: number; noHint: number; rays: number;
  undoPenalty: number; hintPenalty: number; mistakePenalty: number; total: number; stars: number;
}

/** Par in moves (hint-free solver solution without waits) and par time in seconds. */
export interface Par { moves: number; seconds: number; solution: string }

export function scoreRoom(st: RoomStats, raysLeft: number, par: Par): RoomScore {
  const secs = (st.ticks * TICK_MS) / 1000;
  const k = (x: number) => Math.max(0, Math.min(1, x));
  const movesBonus = Math.round(SCORE.parMoves * k(2 - st.moves / Math.max(1, par.moves)));
  const timeBonus = Math.round(SCORE.parTime * k(2 - secs / Math.max(1, par.seconds)));
  const noUndo = st.undos === 0 ? SCORE.noUndo : 0;
  const noHint = st.hints === 0 ? SCORE.noHint : 0;
  const rays = raysLeft * SCORE.rayLeft;
  const undoPenalty = st.undos * SCORE.undoPenalty;
  const hintPenalty = st.hints * SCORE.hintPenalty;
  const mistakePenalty = st.mistakes * SCORE.mistakePenalty;
  const total = Math.max(0, SCORE.clear + movesBonus + timeBonus + noUndo + noHint + rays - undoPenalty - hintPenalty - mistakePenalty);
  let stars = st.hints === 0 && st.moves <= Math.ceil(par.moves * 1.25) ? 3 : st.hints <= 1 && st.moves <= par.moves * 2 ? 2 : 1;
  if (st.mistakes) stars = Math.min(stars, 2); // refused by the gate: no perfect room
  return { base: SCORE.clear, movesBonus, timeBonus, noUndo, noHint, rays, undoPenalty, hintPenalty, mistakePenalty, total, stars };
}

export interface HintResult { ok: boolean; capped?: boolean; action?: Action; waits?: number; at?: [number, number] }

export class RoomSession {
  readonly spec: RoomSpec;
  readonly L: Level;
  readonly start: State;
  readonly par: Par;
  prev: State;
  cur: State;
  /** ms accumulated towards the next tick. */
  acc = 0;
  stats: RoomStats = { moves: 0, ticks: 0, undos: 0, hints: 0, resets: 0, mistakes: 0 };
  private history: { s: State; moves: number }[] = [];
  private queue: Action[] = [];
  private lastWasWait = true;
  /** Called after every tick with the previous and the new state. */
  onTick: ((prev: State, cur: State) => void) | null = null;

  constructor(spec: RoomSpec, par: Par) {
    this.spec = spec;
    const { level, state } = loadLevel(spec);
    this.L = level; this.start = state; this.par = par;
    this.prev = cloneState(state); this.cur = cloneState(state);
  }

  get playing() { return this.cur.status === 'play'; }
  get alpha() { return Math.min(1, this.acc / TICK_MS); }
  get seconds() { return (this.stats.ticks * TICK_MS) / 1000; }

  /** A key press (not a held key): buffered so a quick tap between ticks still counts. */
  press(a: Action) {
    if (!this.playing) return;
    if (this.queue.length < 2) this.queue.push(a);
  }

  /** Advance real time. held = direction currently held down (continuous movement). */
  advance(dtMs: number, held: Dir | null) {
    if (!this.playing) { this.acc = Math.min(TICK_MS, this.acc + dtMs); return; }
    this.acc += dtMs;
    // Responsiveness: after a wait tick, a fresh press fires early instead of waiting out the tick.
    if (this.queue.length && this.lastWasWait && this.acc >= TICK_MS * 0.3) this.acc = Math.max(this.acc, TICK_MS);
    let guard = 0;
    while (this.acc >= TICK_MS && this.playing && guard++ < 8) {
      this.acc -= TICK_MS;
      this.tick(this.queue.shift() ?? held ?? '.');
    }
    if (guard >= 8) this.acc = 0; // tab was asleep: drop the backlog instead of fast-forwarding
  }

  tick(a: Action) {
    if (a !== '.') this.history.push({ s: this.cur, moves: this.stats.moves });
    if (this.history.length > 5000) this.history.shift();
    const next = step(this.L, this.cur, a);
    if (a !== '.') this.stats.moves++;
    this.stats.ticks++;
    this.lastWasWait = a === '.';
    this.prev = this.cur; this.cur = next;
    this.onTick?.(this.prev, this.cur);
  }

  canUndo() { return this.history.length > 0 && this.cur.status !== 'cleared'; }

  /** Back to the state before the last move (the world rewinds with it). */
  undo(): boolean {
    const h = this.history.pop();
    if (!h || this.cur.status === 'cleared') return false;
    this.cur = cloneState(h.s); this.cur.events = [];
    this.prev = this.cur;
    this.stats.moves = h.moves;
    this.stats.undos++;
    this.queue = []; this.acc = 0; this.lastWasWait = true;
    return true;
  }

  /** Refused by the gate: step back to just before the move that broke the rule (not counted as an undo). */
  rewind(): boolean {
    const h = this.history.pop();
    if (!h) return false;
    this.cur = cloneState(h.s); this.cur.events = [];
    this.prev = this.cur;
    this.stats.moves = h.moves;
    this.stats.mistakes++;
    this.queue = []; this.acc = 0; this.lastWasWait = true;
    return true;
  }

  /** Restart the room (caught, or the player pressed Reset). Undo and hint counts stay. */
  reset() {
    this.cur = cloneState(this.start); this.prev = this.cur;
    this.history = []; this.queue = []; this.acc = 0; this.lastWasWait = true;
    this.stats.moves = 0; this.stats.ticks = 0; this.stats.resets++;
  }

  /**
   * Hint: the next move of a shortest win from the current state. Solves from scratch
   * with a time cap (rooms are small, usually well under a second).
   */
  private onPath: Map<string, number> | null = null;

  /** States along the stored winning line, keyed by stateKey -> index of the next action. */
  private pathMap() {
    if (this.onPath) return this.onPath;
    const m = new Map<string, number>();
    let s = this.start;
    const sol = this.par.solution;
    for (let i = 0; i < sol.length && s.status === 'play'; i++) { if (!m.has(stateKey(s))) m.set(stateKey(s), i); s = step(this.L, s, sol[i] as Action); }
    return (this.onPath = m);
  }

  /**
   * Hint: the next move of a winning line from the current state. On the stored
   * solution's line it answers at once; otherwise a capped search looks for the quickest way back
   * onto that line (or straight to a win). Only a hint that was actually shown is counted.
   */
  hint(maxMs = 1500): HintResult {
    if (!this.playing) return { ok: false };
    const map = this.pathMap();
    const sol = this.par.solution;
    let path: Action[] = [];
    const at = map.get(stateKey(this.cur));
    if (at !== undefined) path = [...sol.slice(at)] as Action[];
    else {
      const r = solve(this.L, this.cur, { maxMs, maxStates: 600_000, goalKeys: new Set(map.keys()) });
      if (!r.solved) return { ok: false, capped: r.capped };
      path = r.path;
    }
    this.stats.hints++;
    let waits = 0;
    for (const a of path) {
      if (a === '.') { waits++; continue; }
      return { ok: true, action: a, waits, at: [this.cur.hc, this.cur.hr] };
    }
    return { ok: true, action: '.', waits, at: [this.cur.hc, this.cur.hr] };
  }
}
