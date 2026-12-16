// npm run validate: schema-check and solve every room, then write levels/solutions.json (used by
// the game for hints, par and the attract-mode demo) and docs/solver-report.md. Exits non-zero on
// any invalid or unsolvable room, which also fails npm run build.
//   node tools/solver/validate.ts [room-id ...]   (only some rooms; does not rewrite outputs)
import { readFileSync, readdirSync, writeFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateRoom, normalizeRoom } from '../../src/game/schema.ts';
import { loadLevel, TICK_MS } from '../../src/game/sim.ts';
import { solve, GOAL, CAUGHT, UNSEEN, type Graph } from '../../src/game/solve.ts';
import type { RoomSpec } from '../../src/game/types.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const LEVELS = path.join(ROOT, 'levels');
const MAX_STATES = Number(process.env.SNS_MAX_STATES || 1_500_000);

function roomFiles(): string[] {
  const out: string[] = [];
  const walk = (d: string) => {
    for (const f of readdirSync(d).sort()) {
      const p = path.join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (f.endsWith('.json') && f !== 'solutions.json') out.push(p);
    }
  };
  walk(LEVELS);
  return out;
}

interface Report {
  id: string; file: string; floor: number; room: number; name: string; patterns: string[];
  solvable: boolean; par: number; parTime: number; difficulty: number; states: number; capped: boolean;
  deadEnds: number; firstDeadEnd: string; deadEndWithin5: boolean; solution: string; enemies: number; ms: number;
}

/** Which explored states can still reach the goal? */
function winnable(g: Graph): Uint8Array {
  const n = g.count, A = g.A;
  const win = new Uint8Array(n); // 1 = winnable
  // reverse adjacency
  const deg = new Int32Array(n + 1);
  for (let i = 0; i < n; i++) for (let k = 0; k < A; k++) { const c = g.child[i * A + k]; if (c >= 0) deg[c + 1]++; }
  for (let i = 0; i < n; i++) deg[i + 1] += deg[i];
  const rev = new Int32Array(deg[n]);
  const fill = deg.slice();
  for (let i = 0; i < n; i++) for (let k = 0; k < A; k++) { const c = g.child[i * A + k]; if (c >= 0) rev[fill[c]++] = i; }
  const q: number[] = [];
  for (let i = 0; i < n; i++) {
    let w = false;
    for (let k = 0; k < A; k++) if (g.child[i * A + k] === GOAL) w = true;
    // unexpanded (capped) states are unknown: count them as winnable so we never report a false dead end
    if (!g.expanded[i]) w = true;
    if (w) { win[i] = 1; q.push(i); }
  }
  while (q.length) {
    const c = q.pop()!;
    for (let j = deg[c]; j < deg[c + 1]; j++) { const p = rev[j]; if (!win[p]) { win[p] = 1; q.push(p); } }
  }
  return win;
}

function pathTo(g: Graph, node: number): string {
  const acts: string[] = [];
  for (let n = node; n > 0; n = g.parent[n]) acts.push(g.actions[g.parent[n]][g.via[n]]);
  return acts.reverse().join('');
}

function analyse(spec: RoomSpec, file: string): Report {
  const t0 = Date.now();
  const { level, state } = loadLevel(spec);
  const res = solve(level, state, { full: true, maxStates: MAX_STATES });
  const g = res.graph!;
  let deadEnds = 0, first = -1, within5 = false;
  if (res.solved) {
    const win = winnable(g);
    for (let i = 0; i < g.count; i++) {
      if (win[i]) continue;
      // a dead end: alive, fully explored, cannot win any more (getting caught is not a dead end)
      let alive = false;
      for (let k = 0; k < g.A; k++) { const c = g.child[i * g.A + k]; if (c !== CAUGHT && c !== UNSEEN) alive = true; }
      if (!alive) continue;
      deadEnds++;
      if (first < 0 || g.depth[i] < g.depth[first]) first = i;
      if (g.depth[i] <= 5) within5 = true;
    }
  }
  const par = res.path.length;
  const enemies = spec.entities.filter((e) => !['hatbot', 'vault', 'block', 'commit'].includes(e.type)).length;
  const difficulty = res.solved ? Math.round(par * 0.6 + Math.log2(Math.max(2, res.states)) * 3 + (deadEnds / Math.max(1, g.count)) * 40 + enemies * 2 + spec.patterns.length * 3) : 0;
  return {
    id: spec.id, file: path.relative(ROOT, file), floor: spec.floor, room: spec.room, name: spec.name, patterns: spec.patterns,
    solvable: res.solved, par, parTime: Math.ceil((par * TICK_MS) / 1000 * 2.5) + 10, difficulty, states: res.states, capped: res.capped,
    deadEnds, firstDeadEnd: first >= 0 ? pathTo(g, first) : '', deadEndWithin5: within5, solution: res.path.join(''), enemies, ms: Date.now() - t0,
  };
}

const only = process.argv.slice(2);
const files = roomFiles();
const reports: Report[] = [];
let failed = false;
const ids = new Set<string>();
for (const f of files) {
  let spec: RoomSpec;
  try { spec = normalizeRoom(JSON.parse(readFileSync(f, 'utf8'))); } catch (err) { console.error(`✗ ${f}: ${err}`); failed = true; continue; }
  const errs = validateRoom(spec);
  if (ids.has(spec.id)) errs.push(`duplicate id ${spec.id}`);
  ids.add(spec.id);
  if (errs.length) { console.error(`✗ ${path.relative(ROOT, f)}: ${errs.join('; ')}`); failed = true; continue; }
  if (only.length && !only.includes(spec.id)) continue;
  if (spec.solve === false) { console.log(`· ${spec.id.padEnd(22)} visual test room: schema ok, not solved`); continue; }
  const r = analyse(spec, f);
  reports.push(r);
  const tag = r.solvable ? '✓' : '✗';
  console.log(`${tag} ${r.id.padEnd(22)} par ${String(r.par).padStart(3)}  diff ${String(r.difficulty).padStart(3)}  states ${String(r.states).padStart(8)}${r.capped ? ' (capped)' : ''}  dead ends ${r.deadEnds}${r.deadEndWithin5 ? ' (≤5 moves!)' : ''}  ${r.ms} ms  ${r.patterns.join(',')}`);
  if (!r.solvable) { failed = true; console.error(`  unsolvable${r.capped ? ' within the state cap' : ''}`); }
}

// SNS_PARTIAL=1 (development only): write outputs for the rooms that passed even if others failed.
const partial = !!process.env.SNS_PARTIAL;
if (!only.length && (!failed || partial)) {
  // Booth Run: one room per floor, easy to medium, no dead end within 5 moves of the start
  const booth: string[] = [];
  for (let fl = 1; fl <= 5; fl++) {
    const cands = reports.filter((r) => r.solvable && r.floor === fl && !r.deadEndWithin5).sort((a, b) => a.difficulty - b.difficulty);
    if (!cands.length) { if (!partial) { console.error(`✗ no Booth Run candidate on floor ${fl}`); failed = true; } continue; }
    booth.push(cands[Math.min(1, cands.length - 1)].id); // second easiest: not the tutorial, not a showcase
  }
  const sol: Record<string, { par: number; parTime: number; difficulty: number; solution: string }> = {};
  for (const r of reports) if (r.solvable) sol[r.id] = { par: r.par, parTime: r.parTime, difficulty: r.difficulty, solution: r.solution };
  writeFileSync(path.join(LEVELS, 'solutions.json'), JSON.stringify({ generated: 'npm run validate', booth, rooms: sol }, null, 1) + '\n');
  const lines = [
    '# Solver report', '', 'Generated by `npm run validate` (tools/solver/validate.ts). Every room is proven solvable by',
    'breadth-first search over ticks (140 ms), modelling every rule, timer and enemy pattern. Par = minimum ticks',
    '(moves, waits, rays and powers). Dead ends = reachable states where Hatbot is alive but can no longer clear the room.', '',
    `Booth Run rooms: ${booth.join(', ')}`, '',
    '| Room | Name | Patterns | Solvable | Par | Par time (s) | Difficulty | States | Dead ends | First move into a dead end |',
    '|---|---|---|---|---|---|---|---|---|---|',
    ...reports.map((r) => `| ${r.id} | ${r.name} | ${r.patterns.join(', ')} | ${r.solvable ? 'yes' : 'NO'} | ${r.par} | ${r.parTime} | ${r.difficulty} | ${r.states}${r.capped ? ' (capped)' : ''} | ${r.deadEnds} | ${r.firstDeadEnd ? '`' + r.firstDeadEnd + '`' : '–'} |`),
    '', 'Action letters: N E S W = move or turn, `.` = wait one tick, R = container ray, P = power.', '',
  ];
  writeFileSync(path.join(ROOT, 'docs/solver-report.md'), lines.join('\n'));
  console.log(`\n${reports.length} rooms valid and solvable. Booth Run: ${booth.join(', ')}`);
}
if (failed) { console.error('\nvalidation FAILED'); process.exit(1); }
