// The deterministic puzzle simulation. One call to step() = one tick (TICK_MS). The game runs it
// in real time; the solver runs it as fast as it can. No randomness anywhere.
import type { Action, Cell, DecoyKind, Dir, EnemyKind, GameEvent, Mob, PowerType, Refusal, RoomSpec, Shot, State } from './types.ts';
import { REFUSALS } from './types.ts';

export const N = 11;
export const TICK_MS = 140;
const sec = (s: number) => Math.round((s * 1000) / TICK_MS);
export const CAPSULE_TICKS = sec(8); // 57
export const BLINK_TICKS = sec(2); // 14
export const RESPAWN_TICKS = sec(4); // 29
export const RAFT_TICKS = sec(3); // 21
export const BOMB_TICKS = sec(1.5); // 11
export const ENEMY_STEP = 2; // enemies move every 2 ticks (half Hatbot's speed); mud doubles it
export const RAFT_STEP = 2;

export const DV: Record<Dir, [number, number]> = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
export const OPP: Record<Dir, Dir> = { N: 'S', S: 'N', E: 'W', W: 'E' };
export const DIRS: Dir[] = ['N', 'E', 'S', 'W'];
const ARROW: Record<string, Dir> = { '^': 'N', '>': 'E', v: 'S', '<': 'W' };
const ARROW_OF: Record<Dir, string> = { N: '^', E: '>', S: 'v', W: '<' };

export const CAPTURABLE: Record<EnemyKind, boolean> = { zombie: true, eye: true, daemon: false, cron: true, monolith: true, runaway: true, rootkit: true, bomb: true };
export const LETHAL: Record<EnemyKind, boolean> = { zombie: false, eye: false, daemon: true, cron: false, monolith: false, runaway: true, rootkit: true, bomb: false };
const DORMANT: Record<EnemyKind, boolean> = { zombie: false, eye: false, daemon: false, cron: false, monolith: false, runaway: false, rootkit: true, bomb: true };

export const idx = (c: number, r: number) => r * N + c;
export const col = (i: number) => i % N;
export const row = (i: number) => (i / N) | 0;
const inside = (c: number, r: number) => c >= 0 && r >= 0 && c < N && r < N;

/** Static, per-room data the simulation needs (not part of the state). */
export interface Level {
  spec: RoomSpec;
  commitCells: number[];
  commitRay: boolean[];
  vaultCells: number[];
  flowAt: Dir[]; // per cell, stream direction
  gateCell: number; // board cell next to the gate
  gateDir: Dir; // direction to walk through it
  cronLoops: Record<number, number[]>; // mob id -> loop cell indices
  eyeDirs: Record<number, Dir[]>;
  power: { type: PowerType; after: number } | null;
  /** Tampered commits: digest not on the reviewed list. Stepping onto one is refused. */
  tamperedCells: number[];
  /** Decoy vaults and what is wrong with each. */
  decoyCells: number[];
  decoyKind: DecoyKind[];
  /** Commit bits that appear only after the first release (the fix that forces a re-sign). */
  lateMask: number;
  /** Tests only: a player who ignores the labels (decoys count as real vaults, relays as floor). */
  blind?: boolean;
}

export const isRefusal = (by: string): by is Refusal => (REFUSALS as readonly string[]).includes(by);

export function loadLevel(spec: RoomSpec): { level: Level; state: State } {
  const flowAt: Dir[] = new Array(N * N).fill(spec.flow ?? 'E');
  for (const [k, d] of Object.entries(spec.flowAt ?? {})) { const [c, r] = k.split(',').map(Number); flowAt[idx(c, r)] = d; }
  const level: Level = {
    spec, commitCells: [], commitRay: [], vaultCells: [], flowAt,
    gateCell: 0, gateDir: spec.gate.side, cronLoops: {}, eyeDirs: {}, power: spec.power ?? null,
    tamperedCells: [], decoyCells: [], decoyKind: [], lateMask: 0,
  };
  const g = spec.gate;
  level.gateCell = g.side === 'N' ? idx(g.at, 0) : g.side === 'S' ? idx(g.at, N - 1) : g.side === 'E' ? idx(N - 1, g.at) : idx(0, g.at);
  const state: State = {
    tick: 0, hc: 5, hr: 5, facing: 'S', slow: 0, rays: spec.rays ?? 0, power: null, powerGiven: false,
    commits: 0, taken: 0, blocks: [], mobs: [], shots: [], vaults: 0, signed: 0, released: false,
    tiles: spec.tiles.join(''), status: 'play', caughtBy: '', events: [],
  };
  let id = 0;
  for (const e of spec.entities) {
    const i = idx(e.at[0], e.at[1]);
    switch (e.type) {
      case 'hatbot': state.hc = e.at[0]; state.hr = e.at[1]; state.facing = e.facing ?? 'S'; break;
      case 'vault': if (e.decoy) { level.decoyCells.push(i); level.decoyKind.push(e.decoy); } else level.vaultCells.push(i); break;
      case 'block': state.blocks.push(i); break;
      case 'commit':
        if (e.tampered) { level.tamperedCells.push(i); break; }
        if (e.late) level.lateMask |= 1 << level.commitCells.length;
        else state.commits |= 1 << level.commitCells.length;
        level.commitCells.push(i); level.commitRay.push(!!e.ray);
        break;
      default: {
        const m: Mob = {
          id: id++, kind: e.type, c: e.at[0], r: e.at[1], sc: e.at[0], sr: e.at[1],
          facing: 'facing' in e && e.facing ? e.facing : 'S', state: 'active', t: 0, step: 0, li: 0, charging: null,
          awake: !DORMANT[e.type],
        };
        if ('state' in e && e.state) { m.state = e.state; m.t = e.state === 'capsule' ? CAPSULE_TICKS : e.state === 'raft' ? RAFT_TICKS : 0; }
        if (e.type === 'cron') level.cronLoops[m.id] = e.loop.map(([c, r]) => idx(c, r));
        if (e.type === 'eye') { level.eyeDirs[m.id] = e.dirs ?? DIRS; if (!e.facing) m.facing = (e.dirs ?? ['S'])[0]; }
        state.mobs.push(m);
      }
    }
  }
  return { level, state };
}

export function cloneState(s: State): State {
  return {
    ...s, blocks: s.blocks.slice(), mobs: s.mobs.map((m) => ({ ...m })), shots: s.shots.map((x) => ({ ...x })), events: [],
  };
}

// ---------- queries ----------
const present = (m: Mob) => m.state === 'active' || m.state === 'capsule' || m.state === 'raft' || m.state === 'asleep';
export function mobAt(s: State, i: number): Mob | undefined {
  for (const m of s.mobs) if (present(m) && idx(m.c, m.r) === i) return m;
  return undefined;
}
export const blockAt = (s: State, i: number) => s.blocks.indexOf(i);
export const vaultIndexAt = (L: Level, i: number) => L.vaultCells.indexOf(i);
/** Real or decoy vault on cell i (both are solid for everything but Hatbot's hand). */
export const isVaultCell = (L: Level, i: number) => L.vaultCells.includes(i) || L.decoyCells.includes(i);
/** A laptop build sits open from the start; a swapped image opens with the real vault. */
export function decoyOpen(L: Level, s: State, d: number): boolean { return L.decoyKind[d] === 'laptop' || !!(s.vaults & 1); }
export const raftOf = (s: State) => s.mobs.find((m) => m.state === 'raft');
export const tileAt = (s: State, c: number, r: number) => (inside(c, r) ? s.tiles[idx(c, r)] : 'W');
const vaultClosed = (s: State, v: number) => !(s.vaults & (1 << v));
export const isStream = (ch: string) => ch === '~';

/** Does something at cell i stop sightlines, packet shots and rays-as-sight? */
export function blocksSight(L: Level, s: State, c: number, r: number): boolean {
  const ch = tileAt(s, c, r);
  if (ch === 'W' || ch === '#' || ch === 'L') return true;
  const i = idx(c, r);
  if (s.blocks.includes(i)) return true;
  const v = vaultIndexAt(L, i);
  if (v >= 0 && vaultClosed(s, v)) return true;
  const d = L.decoyCells.indexOf(i);
  if (d >= 0 && !decoyOpen(L, s, d)) return true;
  const m = mobAt(s, i);
  return !!m && (m.state === 'capsule' || m.state === 'raft' || m.state === 'asleep');
}

/** Cells watched by a gazer (eye: its directions; daemon: straight ahead), stopping at blockers. */
export function watchedCells(L: Level, s: State, m: Mob): number[] {
  if (m.state !== 'active') return [];
  const dirs = m.kind === 'eye' ? L.eyeDirs[m.id] ?? DIRS : m.kind === 'daemon' ? [m.facing] : [];
  const out: number[] = [];
  const h = idx(s.hc, s.hr);
  for (const d of dirs) {
    const [dx, dy] = DV[d];
    let c = m.c + dx, r = m.r + dy;
    while (inside(c, r) && (idx(c, r) === h || !blocksSight(L, s, c, r))) {
      out.push(idx(c, r));
      if (idx(c, r) === h) break;
      c += dx; r += dy;
    }
  }
  return out;
}

/** Can a pushed block or capsule enter cell (c, r) moving in d? (capsules may also enter streams) */
function pushTarget(L: Level, s: State, c: number, r: number, d: Dir, capsule: boolean): 'ok' | 'stream' | 'no' {
  if (!inside(c, r)) return 'no';
  const ch = s.tiles[idx(c, r)];
  const i = idx(c, r);
  if (s.blocks.includes(i) || mobAt(s, i) || isVaultCell(L, i)) return 'no';
  if (i === idx(s.hc, s.hr)) return 'no';
  if (ARROW[ch] && ARROW[ch] !== d) return 'no';
  if (ch === '.' || ch === 'm' || ch === '=' || ch === 't' || ARROW[ch]) return 'ok';
  if (ch === '~' && capsule) return 'stream';
  return 'no';
}

/** Can an enemy step from its cell into (c, r) moving d? Hatbot's cell counts as free (callers decide). */
function enemyCanEnter(L: Level, s: State, from: number, c: number, r: number, d: Dir): boolean {
  if (!inside(c, r)) return false;
  const here = s.tiles[from];
  if (ARROW[here] && ARROW[here] !== d) return false;
  const ch = s.tiles[idx(c, r)];
  if (!(ch === '.' || ch === 'm' || ch === '=' || ch === 't' || ARROW[ch])) return false;
  if (ARROW[ch] && ARROW[ch] !== d) return false;
  const i = idx(c, r);
  if (s.blocks.includes(i) || mobAt(s, i) || isVaultCell(L, i)) return false;
  return true;
}

function emit(s: State, e: GameEvent) { s.events.push(e); }
/** Refused: the gate or the vault rejected what Hatbot did (a supply-chain mistake). */
function refuse(s: State, by: Refusal) { catchHatbot(s, by); }
function catchHatbot(s: State, by: string) {
  if (s.status !== 'play') return;
  s.status = 'caught'; s.caughtBy = by; emit(s, { e: 'caught', by });
}

// ---------- one tick ----------
export function step(L: Level, prev: State, a: Action): State {
  const s = cloneState(prev);
  if (s.status !== 'play') return s;
  s.tick++;
  const h0 = idx(s.hc, s.hr);
  const stuck = s.slow > 0;
  if (stuck) s.slow--;
  if (stuck && a !== '.' && a !== 'R' && a !== 'P') a = '.'; // latency mud: every other tick
  hatbotAct(L, s, a);
  if (s.status === 'play') world(L, s, h0);
  return s;
}

function hatbotAct(L: Level, s: State, a: Action) {
  if (a === '.') return;
  if (a === 'R') { fireRay(L, s); return; }
  if (a === 'P') { usePower(L, s); return; }
  const d = a as Dir;
  s.facing = d;
  const from = idx(s.hc, s.hr);
  const here = s.tiles[from];
  // through the open deploy gate
  if (from === L.gateCell && d === L.gateDir) {
    if (s.released) { s.status = 'cleared'; emit(s, { e: 'cleared' }); }
    else emit(s, { e: 'bump', dir: d });
    return;
  }
  const [dx, dy] = DV[d];
  const c = s.hc + dx, r = s.hr + dy;
  const bump = () => emit(s, { e: 'bump', dir: d });
  if (!inside(c, r)) return bump();
  if (ARROW[here] && ARROW[here] !== d) return bump();
  const i = idx(c, r);
  const ch = s.tiles[i];
  if (ARROW[ch] && ARROW[ch] !== d) return bump();
  if (ch === '#' || ch === 'L' || ch === 'x' || ch === 'f') return bump();
  // vault
  const v = vaultIndexAt(L, i);
  if (v >= 0) {
    if (!vaultClosed(s, v) && !(s.signed & (1 << v))) takeRelease(L, s, v);
    else bump();
    return;
  }
  const dv = L.decoyCells.indexOf(i);
  if (dv >= 0) {
    if (!decoyOpen(L, s, dv) || s.released) return bump();
    if (L.blind) { if (!(s.signed & 1)) takeRelease(L, s, 0); else bump(); return; }
    return refuse(s, L.decoyKind[dv] === 'laptop' ? 'laptop-build' : 'swapped-image');
  }
  // block
  const b = s.blocks.indexOf(i);
  if (b >= 0) {
    if (ARROW[ch] && ARROW[ch] !== d) return bump();
    const t = pushTarget(L, s, c + dx, r + dy, d, false);
    if (t !== 'ok') return bump();
    s.blocks[b] = idx(c + dx, r + dy);
    emit(s, { e: 'push', what: 'block', from: i, to: s.blocks[b] });
    return moveHatbot(L, s, from, i);
  }
  const m = mobAt(s, i);
  if (m) {
    if (m.state === 'raft') return moveHatbot(L, s, from, i); // step onto the raft
    if (m.state === 'capsule') {
      const t = pushTarget(L, s, c + dx, r + dy, d, true);
      if (t === 'no' || (t === 'stream' && raftOf(s))) return bump();
      m.c += dx; m.r += dy;
      emit(s, { e: 'push', what: 'capsule', from: i, to: idx(m.c, m.r) });
      if (t === 'stream') { m.state = 'raft'; m.t = RAFT_TICKS; m.step = 0; emit(s, { e: 'raft', mob: m.id }); }
      return moveHatbot(L, s, from, i);
    }
    if (m.state === 'active') {
      if (LETHAL[m.kind]) { s.hc = c; s.hr = r; return catchHatbot(s, m.kind); }
      if (m.kind === 'cron') { m.state = 'asleep'; emit(s, { e: 'asleep', mob: m.id }); }
    }
    return bump();
  }
  if (ch === '~') return bump(); // no raft here
  moveHatbot(L, s, from, i);
}

function moveHatbot(L: Level, s: State, from: number, to: number) {
  s.hc = col(to); s.hr = row(to);
  const mud = s.tiles[to] === 'm';
  if (mud) s.slow = 1;
  emit(s, { e: 'move', from, to, mud });
  if (L.tamperedCells.includes(to)) return refuse(s, 'tampered-commit');
  if (s.tiles[to] === 't' && s.signed && !L.blind) return refuse(s, 'tamper-relay');
  const k = L.commitCells.indexOf(to);
  if (k >= 0 && s.commits & (1 << k)) collect(L, s, k);
}

function collect(L: Level, s: State, k: number) {
  s.commits &= ~(1 << k);
  s.taken++;
  const ray = L.commitRay[k];
  if (ray) s.rays += 2;
  emit(s, { e: 'commit', i: k, ray, at: L.commitCells[k] });
  if (L.power && !s.powerGiven && s.taken >= L.power.after) {
    s.power = L.power.type; s.powerGiven = true; emit(s, { e: 'power-ready', power: L.power.type });
  } else if (L.power && !s.powerGiven && s.taken === L.power.after - 1 && s.commits) emit(s, { e: 'power-armed' });
  if (s.commits === 0) openVault(L, s, popcount(s.signed));
}
const popcount = (x: number) => { let n = 0; while (x) { n += x & 1; x >>>= 1; } return n; };

function openVault(L: Level, s: State, v: number) {
  if (v >= L.vaultCells.length) return;
  s.vaults |= 1 << v;
  emit(s, { e: 'vault-open', v });
  let woke = false;
  for (const m of s.mobs) if (!m.awake) { m.awake = true; m.step = 0; woke = true; }
  if (woke) emit(s, { e: 'wake' });
}

function takeRelease(L: Level, s: State, v: number) {
  s.signed |= 1 << v;
  const last = v === L.vaultCells.length - 1;
  emit(s, { e: 'release', v, final: last });
  if (!last) {
    // a fix lands after the first signing: the build changes, so it must be signed again
    if (v === 0 && L.lateMask) { s.commits |= L.lateMask; emit(s, { e: 'fix-landed' }); return; }
    openVault(L, s, v + 1); return;
  }
  s.released = true;
  for (const m of s.mobs) if (m.state !== 'gone') m.state = 'gone';
  s.shots = [];
  emit(s, { e: 'gate-open' });
}

function fireRay(L: Level, s: State) {
  if (s.rays <= 0) { emit(s, { e: 'ray-empty' }); return; }
  s.rays--;
  const d = s.facing, [dx, dy] = DV[d];
  const from = idx(s.hc, s.hr);
  let c = s.hc + dx, r = s.hr + dy;
  for (;;) {
    const ch = tileAt(s, c, r);
    const i = idx(c, r);
    const stop = (hit: 'capture' | 'eject' | 'none' | 'block', mob?: number) => emit(s, { e: 'ray', from, to: inside(c, r) ? i : idx(c - dx, r - dy), dir: d, hit, mob });
    if (ch === 'W' || ch === '#' || ch === 'L') return stop('block');
    if (s.blocks.includes(i) || isVaultCell(L, i)) return stop('block');
    const m = mobAt(s, i);
    if (m) {
      if (m.state === 'active' && CAPTURABLE[m.kind]) { m.state = 'capsule'; m.t = CAPSULE_TICKS; m.charging = null; return stop('capture', m.id); }
      if (m.state === 'capsule' || m.state === 'raft') { m.state = 'respawn'; m.t = RESPAWN_TICKS; return stop('eject', m.id); }
      return stop('none', m.id);
    }
    c += dx; r += dy;
  }
}

function usePower(_L: Level, s: State) {
  if (!s.power) return;
  const [dx, dy] = DV[s.facing];
  const c = s.hc + dx, r = s.hr + dy;
  if (!inside(c, r)) { emit(s, { e: 'power-use', power: s.power, at: idx(s.hc, s.hr), ok: false }); return; }
  const i = idx(c, r), ch = s.tiles[i];
  let next: string | null = null;
  if (s.power === 'bridge' && (ch === '~' || ch === 'x') && !mobAt(s, i)) next = '=';
  if (s.power === 'hammer' && ch === 'L') next = '.';
  if (s.power === 'rewrite' && ARROW[ch]) next = ARROW_OF[OPP[ARROW[ch]]];
  emit(s, { e: 'power-use', power: s.power, at: i, ok: !!next });
  if (!next) return;
  s.tiles = s.tiles.slice(0, i) + next + s.tiles.slice(i + 1);
  s.power = null;
}

// ---------- the world reacts ----------
function world(L: Level, s: State, h0: number) {
  const riding = raftOf(s);
  const onRaft = !!riding && idx(riding.c, riding.r) === idx(s.hc, s.hr);
  for (const m of s.mobs) {
    if (s.status !== 'play') return;
    switch (m.state) {
      case 'capsule':
        m.t--;
        if (m.t === BLINK_TICKS) emit(s, { e: 'capsule-blink', mob: m.id });
        if (m.t <= 0) { m.state = 'active'; m.step = 0; emit(s, { e: 'breakout', mob: m.id }); }
        break;
      case 'raft': {
        m.t--;
        if (m.t <= 0) {
          m.state = 'respawn'; m.t = RESPAWN_TICKS; emit(s, { e: 'sink', mob: m.id });
          if (onRaft && s.hc === m.c && s.hr === m.r) catchHatbot(s, 'sink');
          break;
        }
        if (++m.step >= RAFT_STEP) {
          m.step = 0;
          const d = L.flowAt[idx(m.c, m.r)], [dx, dy] = DV[d];
          const c = m.c + dx, r = m.r + dy;
          if (inside(c, r) && s.tiles[idx(c, r)] === '~' && !mobAt(s, idx(c, r))) {
            const carry = onRaft && s.hc === m.c && s.hr === m.r;
            m.c = c; m.r = r;
            if (carry) { s.hc = c; s.hr = r; collectIfAny(L, s); }
          }
        }
        break;
      }
      case 'respawn':
        if (--m.t <= 0) {
          const i = idx(m.sc, m.sr);
          if (s.blocks.includes(i) || mobAt(s, i) || isVaultCell(L, i)) { m.state = 'gone'; emit(s, { e: 'denied', mob: m.id }); break; }
          m.state = 'active'; m.c = m.sc; m.r = m.sr; m.step = 0; m.li = 0; m.charging = null;
          emit(s, { e: 'respawn', mob: m.id });
          if (LETHAL[m.kind] && i === idx(s.hc, s.hr)) catchHatbot(s, m.kind);
        }
        break;
      case 'active':
        enemyAct(L, s, m);
        break;
    }
  }
  if (s.status !== 'play') return;
  moveShots(L, s, h0);
  if (s.status !== 'play') return;
  const h = idx(s.hc, s.hr);
  for (const m of s.mobs) {
    if (m.state !== 'active') continue;
    if (LETHAL[m.kind] && idx(m.c, m.r) === h) return catchHatbot(s, m.kind);
    if (m.kind === 'eye' || m.kind === 'daemon') if (watchedCells(L, s, m).includes(h)) return catchHatbot(s, m.kind === 'eye' ? 'eye-gaze' : 'daemon-gaze');
  }
}

function collectIfAny(L: Level, s: State) {
  const k = L.commitCells.indexOf(idx(s.hc, s.hr));
  if (k >= 0 && s.commits & (1 << k)) collect(L, s, k);
}

function cadence(s: State, m: Mob) {
  const mud = s.tiles[idx(m.c, m.r)] === 'm';
  return ++m.step >= (mud ? ENEMY_STEP * 2 : ENEMY_STEP) ? ((m.step = 0), true) : false;
}

/** Clear straight line (for movement) from mob to Hatbot? Returns the direction or null. */
function alignedDir(L: Level, s: State, m: Mob): Dir | null {
  let d: Dir | null = null;
  if (m.c === s.hc) d = s.hr < m.r ? 'N' : 'S';
  else if (m.r === s.hr) d = s.hc < m.c ? 'W' : 'E';
  if (!d) return null;
  const [dx, dy] = DV[d];
  let c = m.c + dx, r = m.r + dy, from = idx(m.c, m.r);
  while (!(c === s.hc && r === s.hr)) {
    if (!enemyCanEnter(L, s, from, c, r, d)) return null;
    from = idx(c, r); c += dx; r += dy;
  }
  return d;
}

function enemyAct(L: Level, s: State, m: Mob) {
  const h = idx(s.hc, s.hr);
  const here = idx(m.c, m.r);
  const tryMove = (d: Dir): 'moved' | 'hatbot' | 'blocked' => {
    const [dx, dy] = DV[d];
    const c = m.c + dx, r = m.r + dy;
    if (idx(c, r) === h && inside(c, r)) return 'hatbot';
    if (!enemyCanEnter(L, s, idx(m.c, m.r), c, r, d)) return 'blocked';
    m.c = c; m.r = r;
    return 'moved';
  };
  switch (m.kind) {
    case 'daemon': {
      if (!cadence(s, m)) return;
      const res = tryMove(m.facing);
      if (res === 'hatbot') { m.c = s.hc; m.r = s.hr; catchHatbot(s, 'daemon'); }
      else if (res === 'blocked') m.facing = OPP[m.facing];
      return;
    }
    case 'cron': {
      if (!cadence(s, m)) return;
      const loop = L.cronLoops[m.id];
      if (!loop || loop.length < 2) return;
      const next = loop[(m.li + 1) % loop.length];
      if (next === h) { m.state = 'asleep'; emit(s, { e: 'asleep', mob: m.id }); return; }
      const d = dirBetween(here, next);
      if (!d) return;
      m.facing = d;
      if (enemyCanEnter(L, s, here, col(next), row(next), d)) { m.c = col(next); m.r = row(next); m.li = (m.li + 1) % loop.length; }
      return;
    }
    case 'monolith':
    case 'runaway': {
      if (m.charging) {
        const d = m.charging;
        const res = tryMove(d);
        if (res === 'moved') return;
        if (res === 'hatbot') {
          if (m.kind === 'runaway') { m.c = s.hc; m.r = s.hr; catchHatbot(s, 'runaway'); return; }
          // the monolith shoves Hatbot one tile if it can, else pins him
          const [dx, dy] = DV[d];
          const c = s.hc + dx, r = s.hr + dy;
          const ch = tileAt(s, c, r);
          if (ch === 'x') { s.hc = c; s.hr = r; m.c += dx; m.r += dy; catchHatbot(s, 'hot-path'); return; }
          if (enemyCanEnter(L, s, h, c, r, d) && !isVaultCell(L, idx(c, r))) { s.hc = c; s.hr = r; m.c += dx; m.r += dy; collectIfAny(L, s); return; }
        }
        m.charging = null; m.step = 0;
        return;
      }
      const d = alignedDir(L, s, m);
      if (d) { m.charging = d; m.facing = d; emit(s, { e: 'charge', mob: m.id }); return; }
      if (m.kind === 'runaway' && cadence(s, m)) {
        const res = tryMove(m.facing);
        if (res === 'hatbot') { m.c = s.hc; m.r = s.hr; catchHatbot(s, 'runaway'); }
        else if (res === 'blocked') m.facing = OPP[m.facing];
      }
      return;
    }
    case 'rootkit': {
      if (!m.awake || !cadence(s, m)) return;
      const gx = s.hc - m.c, gy = s.hr - m.r;
      const hx: Dir | null = gx > 0 ? 'E' : gx < 0 ? 'W' : null;
      const vy: Dir | null = gy > 0 ? 'S' : gy < 0 ? 'N' : null;
      const order = Math.abs(gx) >= Math.abs(gy) ? [hx, vy] : [vy, hx];
      for (const d of order) {
        if (!d) continue;
        m.facing = d;
        const res = tryMove(d);
        if (res === 'hatbot') { m.c = s.hc; m.r = s.hr; catchHatbot(s, 'rootkit'); return; }
        if (res === 'moved') return;
      }
      return;
    }
    case 'bomb': {
      if (!m.awake) return;
      if (++m.step < BOMB_TICKS) return;
      m.step = 0;
      const [dx, dy] = DV[m.facing];
      const c = m.c + dx, r = m.r + dy;
      emit(s, { e: 'shot', mob: m.id });
      if (blocksSight(L, s, c, r)) return;
      if (idx(c, r) === h) { catchHatbot(s, 'packet'); return; }
      s.shots.push({ c, r, d: m.facing, fresh: true });
      return;
    }
    default:
      return;
  }
}

function moveShots(L: Level, s: State, _h0: number) {
  const h = idx(s.hc, s.hr);
  const keep: Shot[] = [];
  for (const sh of s.shots) {
    if (idx(sh.c, sh.r) === h) { catchHatbot(s, 'packet'); return; } // Hatbot walked into it
    if (sh.fresh) { delete sh.fresh; keep.push(sh); continue; } // fired this tick: moves from the next tick
    const [dx, dy] = DV[sh.d];
    const c = sh.c + dx, r = sh.r + dy;
    if (inside(c, r) && idx(c, r) === h) { catchHatbot(s, 'packet'); return; }
    if (blocksSight(L, s, c, r)) continue;
    sh.c = c; sh.r = r;
    keep.push(sh);
  }
  s.shots = keep;
}

function dirBetween(a: number, b: number): Dir | null {
  const dc = col(b) - col(a), dr = row(b) - row(a);
  if (dc === 1 && dr === 0) return 'E';
  if (dc === -1 && dr === 0) return 'W';
  if (dr === 1 && dc === 0) return 'S';
  if (dr === -1 && dc === 0) return 'N';
  return null;
}

// ---------- solver support ----------
/** Canonical key of everything that affects the future (not tick, not events). */
export function stateKey(s: State): string {
  const parts: (string | number)[] = [s.hc, s.hr, s.slow, s.rays, s.power ?? '-', s.powerGiven ? 1 : 0, s.commits, s.vaults, s.signed, s.released ? 1 : 0];
  if (s.rays > 0 || s.power) parts.push(s.facing);
  parts.push(s.blocks.slice().sort((a, b) => a - b).join('.'));
  for (const m of s.mobs) {
    if (m.state === 'gone') { parts.push('g'); continue; }
    parts.push(`${m.state}:${m.c},${m.r},${m.facing[0]},${m.t},${m.step},${m.li},${m.charging ?? ''},${m.awake ? 1 : 0}`);
  }
  for (const sh of s.shots) parts.push(`s${sh.c},${sh.r},${sh.d}`);
  parts.push(hashTiles(s.tiles));
  return parts.join('|');
}
const tileHashCache = new Map<string, string>();
function hashTiles(t: string) {
  let h = tileHashCache.get(t);
  if (h === undefined) { h = String(tileHashCache.size); tileHashCache.set(t, h); }
  return h;
}

/** Actions worth trying from a state (the solver's branching). */
export function actionsFor(s: State): Action[] {
  const a: Action[] = ['N', 'E', 'S', 'W', '.'];
  if (s.rays > 0) a.push('R');
  if (s.power) a.push('P');
  return a;
}

export const cellOf = (i: number): Cell => [col(i), row(i)];
