// Strict schema checks for room files (build time) and anything imported at run time.
import type { Dir, EntitySpec, RoomSpec } from './types.ts';
import { PATTERNS } from './types.ts';

const DIR = new Set(['N', 'E', 'S', 'W']);
const TILE = /^[.#~mfxtL^>v<=]{11}$/;
const MAPROW = /^[.#~mfxtL^>v<=HVBCRZEDJMUKOTFYS]{11}$/;
const LETTER: Record<string, EntitySpec['type']> = { H: 'hatbot', V: 'vault', B: 'block', C: 'commit', R: 'commit', Z: 'zombie', E: 'eye', D: 'daemon', J: 'cron', M: 'monolith', U: 'runaway', K: 'rootkit', O: 'bomb', T: 'commit', F: 'commit', Y: 'vault', S: 'vault' };

const KINDS = new Set(['hatbot', 'vault', 'block', 'commit', 'zombie', 'eye', 'daemon', 'cron', 'monolith', 'runaway', 'rootkit', 'bomb']);
const isCell = (v: unknown): v is [number, number] => Array.isArray(v) && v.length === 2 && v.every((n) => Number.isInteger(n) && n >= 0 && n <= 10);
const isStr = (v: unknown, max = 200) => typeof v === 'string' && v.length > 0 && v.length <= max;

/** Expand the compact `map` + `meta` form into tiles + entities. Throws on malformed maps. */
export function normalizeRoom(raw: RoomSpec): RoomSpec {
  if (!raw.map) return raw;
  if (!Array.isArray(raw.map) || raw.map.length !== 11 || !raw.map.every((m) => typeof m === 'string' && MAPROW.test(m))) throw new Error('map: 11 rows of 11 map characters');
  const meta = raw.meta ?? {};
  const tiles: string[] = [];
  const ents: EntitySpec[] = [];
  raw.map.forEach((line, r) => {
    let t = '';
    for (let c = 0; c < 11; c++) {
      const ch = line[c];
      const m = meta[`${c},${r}`] ?? {};
      const type = LETTER[ch];
      if (!type) { t += ch; continue; }
      t += m.tile ?? '.';
      const at: [number, number] = [c, r];
      let e: EntitySpec;
      switch (type) {
        case 'commit': e = { type, at, ray: ch === 'R', ...(ch === 'T' ? { tampered: true } : {}), ...(ch === 'F' ? { late: true } : {}) }; break;
        case 'vault': e = ch === 'Y' ? { type, at, decoy: 'laptop' } : ch === 'S' ? { type, at, decoy: 'swap' } : { type, at }; break;
        case 'daemon': e = { type, at, facing: m.facing ?? 'E' }; break;
        case 'runaway': e = { type, at, facing: m.facing ?? 'E', state: m.state }; break;
        case 'bomb': e = { type, at, facing: m.facing ?? 'S', state: m.state }; break;
        case 'cron': e = { type, at, loop: m.loop ?? [], state: m.state }; break;
        case 'eye': e = { type, at, dirs: m.dirs, facing: m.facing, state: m.state }; break;
        case 'hatbot': e = { type, at, facing: m.facing ?? 'N' }; break;
        case 'zombie': case 'monolith': case 'rootkit': e = { type, at, state: m.state }; break;
        default: e = { type, at } as EntitySpec;
      }
      ents.push(e);
    }
    tiles.push(t);
  });
  const { map: _m, meta: _x, ...rest } = raw;
  return { ...rest, tiles, entities: [...ents, ...(raw.entities ?? [])] };
}

export function validateRoom(x: unknown): string[] {
  const e: string[] = [];
  const r = x as RoomSpec;
  if (!r || typeof r !== 'object') return ['not an object'];
  const allowed = new Set(['map', 'meta', 'id', 'name', 'floor', 'room', 'theme', 'music', 'concept', 'takeaway', 'patterns', 'tiles', 'flow', 'flowAt', 'gate', 'rays', 'power', 'vaultsInOrder', 'solve', 'entities', 'decor']);
  for (const k of Object.keys(r)) if (!allowed.has(k)) e.push(`unknown field ${k}`);
  if (!isStr(r.id, 40) || !/^[a-z0-9-]+$/.test(r.id)) e.push('id must be lowercase letters, digits, hyphens');
  for (const k of ['name', 'theme', 'music', 'concept', 'takeaway'] as const) if (!isStr(r[k], 160)) e.push(`${k} missing or too long`);
  if (!Number.isInteger(r.floor) || r.floor < 0 || r.floor > 6) e.push('floor 0..6');
  if (!Number.isInteger(r.room) || r.room < 0 || r.room > 9) e.push('room 0..9');
  if (!Array.isArray(r.patterns) || r.patterns.length > 4 || !r.patterns.every((p) => (PATTERNS as readonly string[]).includes(p))) e.push('patterns: up to 4 of P1..P12');
  if (!Array.isArray(r.tiles) || r.tiles.length !== 11 || !r.tiles.every((t) => typeof t === 'string' && TILE.test(t))) e.push('tiles: 11 rows of 11 tile characters');
  if (r.flow !== undefined && !DIR.has(r.flow)) e.push('flow must be N/E/S/W');
  if (r.flowAt !== undefined) for (const [k, d] of Object.entries(r.flowAt)) if (!/^\d+,\d+$/.test(k) || !DIR.has(d as Dir)) e.push(`flowAt ${k}`);
  if (!r.gate || !DIR.has(r.gate.side) || !Number.isInteger(r.gate.at) || r.gate.at < 0 || r.gate.at > 10) e.push('gate {side, at}');
  if (r.rays !== undefined && (!Number.isInteger(r.rays) || r.rays < 0 || r.rays > 9)) e.push('rays 0..9');
  if (r.power !== undefined && (!['bridge', 'hammer', 'rewrite'].includes(r.power.type) || !Number.isInteger(r.power.after) || r.power.after < 1)) e.push('power {type, after}');
  if (r.solve !== undefined && (r.solve !== false || r.floor !== 0)) e.push('solve: false is only for floor 0 visual test rooms');
  if (!Array.isArray(r.entities) || r.entities.length > 60) { e.push('entities'); return e; }
  const seen = new Map<string, string>();
  let hatbots = 0, vaults = 0, commits = 0, enemies = 0, decoys = 0, genuine = 0;
  for (const en of r.entities) {
    if (!en || !KINDS.has(en.type) || !isCell(en.at)) { e.push(`bad entity ${JSON.stringify(en).slice(0, 60)}`); continue; }
    const k = en.at.join(',');
    const solidHere = en.type !== 'commit';
    if (solidHere && seen.has(k) && seen.get(k) !== 'commit') e.push(`two things on ${k}`);
    if (solidHere || !seen.has(k)) seen.set(k, en.type);
    const tile = r.tiles?.[en.at[1]]?.[en.at[0]];
    if (tile && '#Lx~f'.includes(tile) && !(tile === '~' && 'state' in en && en.state === 'raft')) e.push(`${en.type} on blocked tile ${k}`);
    if (en.type === 'hatbot') hatbots++;
    else if (en.type === 'vault') { if (en.decoy) { decoys++; if (en.decoy !== 'laptop' && en.decoy !== 'swap') e.push('vault decoy: laptop or swap'); } else vaults++; }
    else if (en.type === 'commit') { commits++; if (!en.tampered && !en.late) genuine++; if (en.tampered && (en.late || en.ray)) e.push('a tampered commit is never late or a ray commit'); }
    else if (en.type !== 'block') enemies++;
    if ('facing' in en && en.facing !== undefined && !DIR.has(en.facing)) e.push(`${en.type} facing`);
    if (en.type === 'eye' && en.dirs && (!Array.isArray(en.dirs) || !en.dirs.every((d) => DIR.has(d)))) e.push('eye dirs');
    if (en.type === 'cron') {
      if (!Array.isArray(en.loop) || en.loop.length < 2 || !en.loop.every(isCell)) e.push('cron loop');
      else {
        if (en.loop[0].join(',') !== k) e.push('cron loop must start at the cron');
        for (let i = 0; i < en.loop.length; i++) {
          const a = en.loop[i], b = en.loop[(i + 1) % en.loop.length];
          if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) !== 1) e.push(`cron loop step ${i} not adjacent`);
        }
      }
    }
  }
  if (hatbots !== 1) e.push('exactly one hatbot');
  if (vaults < 1 || vaults > 3) e.push('1..3 vaults');
  if (commits < 1 || commits > 20) e.push('1..20 commits');
  if (genuine < 1) e.push('at least one reviewed (not tampered, not late) commit');
  if (decoys > 2) e.push('at most 2 decoy vaults');
  if (r.entities.some((x) => x.type === 'commit' && x.late) && vaults < 2) e.push('fix commits (F) need a second vault to re-sign at');
  if (enemies > 8) e.push('at most 8 enemies');
  return e;
}
