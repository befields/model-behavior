// The learning standard, checked on the real rooms (run by Node: node tests/learning-test.ts; part of
// npm run validate, after the solver has written levels/solutions.json).
//  - Every floor's rooms carry that floor's rule in the mechanics.
//  - Following the on-screen prompts alone does not win: a player who ignores the evidence (takes every
//    commit, treats every vault as the release, walks straight to the gate) is refused by the real rules.
//  - The floor-5 policy: only the right policy admits exactly your release, in every room.
//  - Digests: a tampered digest never matches a reviewed one, and starts like one (a real comparison).
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeRoom } from '../src/game/schema.ts';
import { loadLevel, step } from '../src/game/sim.ts';
import { solve } from '../src/game/solve.ts';
import type { Action, RoomSpec } from '../src/game/types.ts';
import { commitDigest, tamperedDigest } from '../src/content/digests.ts';
import { arrivals, decide, policyIsRight, type Policy } from '../src/content/policy.ts';

let fails = 0;
function check(ok: boolean, msg: string) { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) fails++; }

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const files: string[] = [];
const walk = (d: string) => { for (const f of readdirSync(d).sort()) { const p = path.join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f.endsWith('.json') && f !== 'solutions.json') files.push(p); } };
walk(path.join(ROOT, 'levels'));
const raws = files.map((f) => JSON.parse(readFileSync(f, 'utf8')) as RoomSpec).filter((r) => r.floor >= 1);
const SOL = JSON.parse(readFileSync(path.join(ROOT, 'levels/solutions.json'), 'utf8')) as { booth: string[]; rooms: Record<string, { solution: string }> };

// ---- each floor's rule is in its rooms
const RULE: Record<number, { letter: RegExp; name: string }> = {
  1: { letter: /T/, name: 'a tampered commit (T)' },
  2: { letter: /Y/, name: 'a laptop build (Y)' },
  3: { letter: /t/, name: 'tamper relays (t)' },
  4: { letter: /S/, name: 'a swapped image (S)' },
  6: { letter: /F/, name: 'a fix commit (F) that forces a re-sign' },
};
for (const r of raws) {
  const rule = RULE[r.floor];
  if (!rule) continue;
  check(!!r.map && r.map.some((row) => rule.letter.test(row)), `${r.id}: has ${rule.name}`);
}

// ---- following the prompts alone does not win
for (const raw of raws) {
  const map = raw.map ?? [];
  const has = (re: RegExp) => map.some((row) => re.test(row));
  if (!has(/[TYSt]/)) continue;
  // the blind player: every commit counts (T becomes C), decoys are taken as the release, relays are floor
  const blindSpec = normalizeRoom({ ...raw, map: map.map((row) => row.replace(/T/g, 'C')) } as RoomSpec);
  const b = loadLevel(blindSpec); b.level.blind = true;
  const res = solve(b.level, b.state, { maxStates: 1_500_000 });
  const real = loadLevel(normalizeRoom(raw));
  let s = real.state;
  for (const a of res.path) { s = step(real.level, s, a as Action); if (s.status !== 'play') break; }
  const refused = s.status === 'caught' && ['tampered-commit', 'laptop-build', 'swapped-image', 'tamper-relay'].includes(s.caughtBy);
  check(res.solved && refused, `${raw.id}: ignoring the evidence is refused (${res.solved ? s.caughtBy || s.status : 'blind route not found'})`);
  if (has(/[YSt]/) && !has(/T/)) {
    const par = SOL.rooms[raw.id]?.solution.length ?? 0;
    check(par > res.path.length, `${raw.id}: every shortest route that ignores the rule breaks it (real par ${par} > blind ${res.path.length})`);
  }
}
// the booth run keeps every floor's rule
for (const id of SOL.booth) {
  const r = raws.find((x) => x.id === id)!;
  const rule = RULE[r.floor];
  check(!rule || r.map!.some((row) => rule.letter.test(row)), `booth room ${id} keeps floor ${r.floor}'s rule`);
}
check(new Set(SOL.booth.map((id) => raws.find((x) => x.id === id)!.floor)).size === 5, 'the booth run visits all five floors');

// ---- floor 5: the policy
const RIGHT: Policy = { sig: 'ours', cve: 'critical', latestOnly: false, trustRegistry: false };
const WRONG: [string, Policy][] = [
  ['no signature check', { ...RIGHT, sig: 'none' }],
  ['any signature', { ...RIGHT, sig: 'any' }],
  ['ignore CVEs', { ...RIGHT, cve: 'ignore' }],
  ['block every CVE', { ...RIGHT, cve: 'all' }],
  ['latest only', { ...RIGHT, latestOnly: true }],
  ['trust our registry', { ...RIGHT, trustRegistry: true }],
];
for (let room = 1; room <= 5; room++) {
  check(policyIsRight(RIGHT, room), `floor 5 room ${room}: the right policy admits only your release`);
  check(arrivals(room).filter((a) => decide(RIGHT, a).admit).length === 1, `floor 5 room ${room}: exactly one image admitted`);
  for (const [name, p] of WRONG) check(!policyIsRight(p, room), `floor 5 room ${room}: "${name}" gets something wrong`);
}

// ---- digests need a real comparison
for (const raw of raws) {
  const spec = normalizeRoom(raw);
  const { level } = loadLevel(spec);
  const reviewed = level.commitCells.map((_, k) => commitDigest(spec.id, k)).filter((_, k) => !(level.lateMask & (1 << k)));
  check(new Set(reviewed.map((d) => d[0])).size === reviewed.length, `${spec.id}: reviewed digests each start with a different digit (${reviewed.join(' ')})`);
  level.tamperedCells.forEach((_, j) => {
    const d = tamperedDigest(spec.id, j, reviewed);
    check(!reviewed.includes(d) && reviewed.some((x) => x.slice(0, 2) === d.slice(0, 2)), `${spec.id}: tampered digest ${d} is not reviewed but starts like one`);
  });
}

console.log(fails ? `${fails} check(s) failed` : 'all checks passed');
if (fails) process.exitCode = 1;
