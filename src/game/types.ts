// Room format and simulation state. Shared by the game (browser) and the solver (Node runs this
// TypeScript directly), so: no enums, no namespaces, `.ts` import extensions.

export type Dir = 'N' | 'E' | 'S' | 'W';
export type Cell = [number, number]; // [col, row], 0..10
export type PowerType = 'bridge' | 'hammer' | 'rewrite';
export type EnemyKind = 'zombie' | 'eye' | 'daemon' | 'cron' | 'monolith' | 'runaway' | 'rootkit' | 'bomb';

/**
 * Tile characters (11 rows north to south, 11 columns west to east):
 *   .  floor            #  server rack (solid)      L  legacy block (solid, Refactor Hammer breaks it)
 *   ~  data stream      m  latency mud (half speed) f  network fence (blocks movement, not sight)
 *   x  hot path (deadly, impassable; Bridge spans it)
 *   ^ > v <  one-way route (cross only in the arrow's direction)
 *   =  bridge (made by the Bridge power; plain floor)
 */
export type EntitySpec =
  | { type: 'hatbot'; at: Cell; facing?: Dir }
  | { type: 'vault'; at: Cell }
  | { type: 'block'; at: Cell }
  | { type: 'commit'; at: Cell; ray?: boolean }
  | { type: 'zombie'; at: Cell; state?: StartState }
  | { type: 'eye'; at: Cell; dirs?: Dir[]; facing?: Dir; state?: StartState }
  | { type: 'daemon'; at: Cell; facing: Dir }
  | { type: 'cron'; at: Cell; loop: Cell[]; state?: StartState }
  | { type: 'monolith'; at: Cell; state?: StartState }
  | { type: 'runaway'; at: Cell; facing: Dir; state?: StartState }
  | { type: 'rootkit'; at: Cell; state?: StartState }
  | { type: 'bomb'; at: Cell; facing: Dir; state?: StartState };

/** Optional start state (the reference room starts with a sleeping Cron Job and a raft). */
export type StartState = 'capsule' | 'raft' | 'asleep';

/** Per-cell extras for the compact `map` form, keyed "c,r". */
export interface CellMeta { facing?: Dir; dirs?: Dir[]; loop?: Cell[]; tile?: string; state?: StartState }

export const PATTERNS = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P9', 'P10', 'P11', 'P12'] as const;
export type Pattern = (typeof PATTERNS)[number];

export interface RoomSpec {
  id: string;
  name: string;
  floor: number; // 0 = test rooms, 1..5 floors, 6 = final room
  room: number;
  theme: string;
  music: string;
  concept: string;
  takeaway: string;
  patterns: Pattern[];
  /** Terrain rows; or use `map` (terrain with entity letters on top) + `meta`. */
  tiles: string[];
  map?: string[];
  meta?: Record<string, CellMeta>;
  flow?: Dir; // data stream direction (default E)
  flowAt?: Record<string, Dir>; // per-tile overrides, key "c,r"
  gate: { side: Dir; at: number };
  rays?: number; // container rays at the start
  power?: { type: PowerType; after: number };
  /** Final room: the release must be re-signed at every vault, in order, before the gate opens. */
  vaultsInOrder?: boolean;
  /** Visual test rooms only (floor 0): schema-checked but not solved or played. */
  solve?: false;
  entities: EntitySpec[];
  decor?: { streamPackets?: [number, number][] };
}

export type MobState = 'active' | 'capsule' | 'raft' | 'respawn' | 'gone' | 'asleep';

export interface Mob {
  id: number;
  kind: EnemyKind;
  c: number; r: number; // current cell
  sc: number; sr: number; // start cell (respawn point)
  facing: Dir;
  state: MobState;
  t: number; // capsule / raft / respawn timer (ticks)
  step: number; // movement or fire cadence counter
  li: number; // cron loop index
  charging: Dir | null; // monolith / runaway charge direction
  awake: boolean; // rootkit / logic bomb: false until the vault opens
}

export interface Shot { c: number; r: number; d: Dir; fresh?: boolean }

export type Status = 'play' | 'caught' | 'cleared';

export interface State {
  tick: number;
  hc: number; hr: number; facing: Dir;
  slow: number; // ticks of mud slowdown left
  rays: number;
  power: PowerType | null; // held, not yet used
  powerGiven: boolean;
  commits: number; // bitmask of commits still on the board
  taken: number; // commits collected
  blocks: number[]; // cell index per block (order is identity)
  mobs: Mob[];
  shots: Shot[];
  vaults: number; // vaults opened (bit per vault)
  signed: number; // vaults whose release has been taken (bit per vault)
  released: boolean; // gate open
  tiles: string; // 121 chars, current terrain (powers change it)
  status: Status;
  caughtBy: string;
  events: GameEvent[]; // what happened this tick (audio, juice, tips); not part of the solver key
}

export type GameEvent =
  | { e: 'move'; from: number; to: number; mud: boolean }
  | { e: 'bump'; dir: Dir }
  | { e: 'push'; what: 'block' | 'capsule'; from: number; to: number }
  | { e: 'commit'; i: number; ray: boolean; at: number }
  | { e: 'power-ready'; power: PowerType }
  | { e: 'power-armed' } // next commit awards the power
  | { e: 'vault-open'; v: number }
  | { e: 'release'; v: number; final: boolean }
  | { e: 'gate-open' }
  | { e: 'ray'; from: number; to: number; dir: Dir; hit: 'capture' | 'eject' | 'none' | 'block'; mob?: number }
  | { e: 'ray-empty' }
  | { e: 'power-use'; power: PowerType; at: number; ok: boolean }
  | { e: 'capsule-blink'; mob: number }
  | { e: 'breakout'; mob: number }
  | { e: 'raft'; mob: number }
  | { e: 'sink'; mob: number }
  | { e: 'respawn'; mob: number }
  | { e: 'denied'; mob: number }
  | { e: 'asleep'; mob: number }
  | { e: 'charge'; mob: number }
  | { e: 'shot'; mob: number }
  | { e: 'wake' }
  | { e: 'caught'; by: string }
  | { e: 'cleared' };

export type Action = 'N' | 'E' | 'S' | 'W' | '.' | 'R' | 'P';
