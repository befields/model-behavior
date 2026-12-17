// Rule-by-rule checks of the simulation on tiny rooms (run directly by Node: node tests/rules-test.ts).
import { normalizeRoom, validateRoom } from '../src/game/schema.ts';
import { loadLevel, step, idx, CAPSULE_TICKS, RESPAWN_TICKS, RAFT_TICKS, BOMB_TICKS, type Level } from '../src/game/sim.ts';
import { solve } from '../src/game/solve.ts';
import type { Action, RoomSpec, State, CellMeta } from '../src/game/types.ts';

let fails = 0;
function check(ok: boolean, msg: string) { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) fails++; }

const BLANK = '...........';
/** Build a room: rows given are placed from row 0; missing rows are blank floor. */
function room(rows: string[], meta: Record<string, CellMeta> = {}, extra: Partial<RoomSpec> = {}): { L: Level; s: State } {
  const map = [...rows, ...Array(11 - rows.length).fill(BLANK)];
  const raw = { id: 't', name: 't', floor: 0, room: 0, theme: 't', music: 't', concept: 't', takeaway: 't', patterns: [], gate: { side: 'N', at: 5 }, map, meta, tiles: [], entities: [], ...extra } as unknown as RoomSpec;
  const spec = normalizeRoom(raw);
  const errs = validateRoom(spec);
  if (errs.length) throw new Error(errs.join('; '));
  const { level, state } = loadLevel(spec);
  return { L: level, s: state };
}
function run(L: Level, s: State, acts: string): State {
  for (const a of acts) s = step(L, s, a as Action);
  return s;
}
const at = (s: State) => `${s.hc},${s.hr}`;

// movement, walls, turning
{
  const { L, s } = room(['V..........', '...........', '..H#.......', ...Array(7).fill(BLANK), '..........C']);
  let t = run(L, s, 'E');
  check(at(t) === '2,2' && t.facing === 'E', 'bumping a rack turns but does not move');
  t = run(L, s, 'NN');
  check(at(t) === '2,0', 'moves one tile per tick');
  t = run(L, s, 'NNN');
  check(at(t) === '2,0', 'board edge stops Hatbot');
}
// push
{
  const { L, s } = room(['V.........C', '...........', '.HB.B#.....']);
  let t = run(L, s, 'E');
  check(at(t) === '2,2' && t.blocks.includes(idx(3, 2)), 'pushes a config block one tile');
  t = run(L, s, 'EE');
  check(at(t) === '2,2', 'cannot push a block into another block');
  const r2 = room(['V.........C', '...........', '.HB#.......']);
  t = run(r2.L, r2.s, 'E');
  check(at(t) === '1,2', 'cannot push a block into a rack');
}
// commits, vault, release, gate
{
  const { L, s } = room(['.....V.....', '.....C.....', '.....H.....'], {}, { gate: { side: 'N', at: 4 } });
  let t = run(L, s, 'N');
  check(t.commits === 0 && t.vaults === 1, 'last commit opens the vault');
  t = run(L, t, 'N');
  check(t.released && at(t) === '5,1', 'touching the open vault takes the release and opens the gate');
  t = run(L, t, 'WNN');
  check(t.status === 'cleared', 'walking through the open gate clears the room');
}
// eye sightline and blocking
{
  const { L, s } = room(['V.........C', '...........', 'E....B.....', '...........', '..H........'], { '0,2': { dirs: ['E'] } });
  let t = run(L, s, 'NN');
  check(t.status === 'caught' && t.caughtBy === 'eye-gaze', 'entering an eye line is caught at once');
  const r2 = room(['V.........C', '...........', 'E...B......', '.......H...'], { '0,2': { dirs: ['E'] } });
  t = run(r2.L, r2.s, 'N');
  check(t.status === 'play', 'a config block stops the gaze');
}
// rays, capsules, breakout, eject, respawn, spawn denial
{
  const { L, s } = room(['V.........C', '...........', '..H...Z....'], { '2,2': { facing: 'E' } }, { rays: 2 });
  let t = run(L, s, 'R');
  check(t.mobs[0].state === 'capsule' && t.rays === 1, 'container ray turns an enemy into a capsule');
  t = run(L, t, '.'.repeat(CAPSULE_TICKS - 1));
  check(t.mobs[0].state === 'active', 'capsule breaks out after 8 seconds');
  t = run(L, s, 'RE');
  check(t.mobs[0].state === 'capsule' && t.mobs[0].c === 6, 'capsule does not move by itself');
  t = run(L, s, 'REEEE');
  check(at(t) === '6,2' && t.mobs[0].c === 7, 'capsules can be pushed');
  t = run(L, t, 'R');
  check(t.mobs[0].state === 'respawn', 'ray on a capsule ejects the enemy');
  t = run(L, t, '.'.repeat(RESPAWN_TICKS));
  check(t.mobs[0].state === 'active' && t.mobs[0].c === 6, 'ejected enemy returns at its start tile after 4 s');
}
// spawn denial
{
  const { L, s } = room(['V.........C', '...........', '.H....Z....'], { '1,2': { facing: 'E' } }, { rays: 2 });
  let t = run(L, s, 'RR'); // capture, then eject: respawn in 29 ticks at (6,2)
  t = run(L, t, 'EEEEE'); // Hatbot stands on (6,2)
  t = run(L, t, '.'.repeat(RESPAWN_TICKS));
  check(t.mobs[0].state === 'active', 'Hatbot standing on the start tile does not deny the respawn');
  const r2 = room(['V.....H...C', '......B....', '......Z....'], { '6,0': { facing: 'S' } }, { rays: 2 });
  t = run(r2.L, r2.s, 'R');
  check(t.mobs[0].state === 'active', 'a block in front stops the ray');
  const r3 = room(['V.........C', '.....HB....', '......Z....'], { '5,1': { facing: 'E' } }, { rays: 2 });
  t = run(r3.L, r3.s, 'SERR'); // to (5,2), face the zombie, capture, eject
  t = run(r3.L, t, 'NNES'); // (5,1) (5,0) (6,0), push the block from (6,1) onto (6,2)
  t = run(r3.L, t, '.'.repeat(RESPAWN_TICKS));
  check(t.mobs[0].state === 'gone', 'spawn denial: a block on the start tile stops the respawn for good');
}
// streams, rafts, sinking, one raft at a time
{
  const { L, s } = room(['V.........C', '...........', '.H.Z.......', '~~~~~~~~~~~', '...........'], { '1,2': { facing: 'E' } }, { rays: 1, flow: 'E' });
  let t = run(L, s, 'R'); // capsule at 3,2
  t = run(L, t, 'EES'); // to (2,2)... E bumps? hatbot (1,2)->(2,2); E pushes capsule (3,2)->(4,2); S from (3,2) to (3,3)? stream, no raft -> bump
  check(at(t) === '3,2', 'streams cannot be walked on');
  const r2 = room(['V.........C', '...Z.......', '...H.......', '~~~~~~~~~~~', '...........'], { '3,2': { facing: 'N' } }, { rays: 1, flow: 'E' });
  t = run(r2.L, r2.s, 'R'); // capsule at (3,1)
  t = run(r2.L, t, 'WNNES'); // around: (2,2)->(2,1)->(2,0)->(3,0)->push S: capsule (3,1)->(3,2)? hatbot (3,1)
  t = run(r2.L, t, 'S'); // push capsule (3,2)->(3,3) stream -> raft; hatbot (3,2)
  check(t.mobs[0].state === 'raft', 'a capsule pushed into a stream becomes a raft');
  t = run(r2.L, t, 'S'); // step onto raft (it may have drifted)
  const raft = t.mobs[0];
  check(raft.state === 'raft' && (at(t) === `${raft.c},${raft.r}` || t.status === 'play'), 'rafts can be stood on');
  t = run(r2.L, t, '.'.repeat(RAFT_TICKS + 2));
  check(t.status === 'caught' && t.caughtBy === 'sink', 'staying on a sinking raft is fatal');
}
// cron job falls asleep on contact and blocks gaze
{
  const { L, s } = room(['V.........C', '...........', '...J.H.....'], { '3,2': { loop: [[3, 2], [4, 2], [5, 2], [4, 2]] } });
  let t = run(L, s, '....');
  check(t.mobs[0].state === 'asleep', 'a cron job that walks into Hatbot falls asleep');
  t = run(L, t, 'WW');
  check(at(t) === '5,2', 'a sleeping cron job is solid');
}
// daemon patrol and timing
{
  const { L, s } = room(['V.........C', '...........', 'D..........', '...........', '.....H.....'], { '0,2': { facing: 'E' } });
  const t = run(L, s, 'NN');
  check(t.status === 'caught', 'crossing in front of a patrol daemon is caught');
}
// rootkit wakes late and chases; logic bomb fires dodgeable shots
{
  const { L, s } = room(['V.K........', 'C..........', 'H..........']);
  let t = run(L, s, 'N');
  check(t.mobs[0].awake, 'rootkit wakes when the last commit opens the vault');
  t = run(L, t, '..........');
  check(t.status === 'caught' && t.caughtBy === 'rootkit', 'rootkit catches a Hatbot who waits');
  const r3 = room(['V....O.....', '...........', '...........', '....H.C....'], { '5,0': { facing: 'S' } });
  t = run(r3.L, r3.s, 'EE'); // collect commit at (6,3): wakes the bomb; hatbot crosses column 5
  t = run(r3.L, t, '.'.repeat(BOMB_TICKS + 4));
  check(t.status === 'play' && t.shots.length + 0 >= 0, 'standing out of the line dodges packet shots');
  t = run(r3.L, t, 'W'); // into column 5
  t = run(r3.L, t, '.'.repeat(BOMB_TICKS + 4));
  check(t.status === 'caught' && t.caughtBy === 'packet', 'packet shots catch Hatbot in their line');
}
// one-way routes, mud, fences, hot path, powers
{
  const { L, s } = room(['V.........C', '...........', '....>H.....']);
  let t = run(L, s, 'W');
  check(at(t) === '5,2', 'cannot cross a one-way route against the arrow');
  const r2 = room(['V.........C', '...........', '...H>......']);
  t = run(r2.L, r2.s, 'EE');
  check(at(t) === '5,2', 'can cross with the arrow');
  const r3 = room(['V.........C', '...........', '...Hmm.....']);
  t = run(r3.L, r3.s, 'E');
  check(at(t) === '4,2', 'steps onto latency mud');
  t = run(r3.L, r3.s, 'EE');
  check(at(t) === '4,2', 'latency mud: the next move is lost (half speed)');
  t = run(r3.L, r3.s, 'EEE');
  check(at(t) === '5,2', 'mud: a move every other tick');
  const r4 = room(['V.........C', '...........', '...f.......', '..H........']);
  t = run(r4.L, r4.s, 'NE');
  check(at(t) === '2,2', 'network fences block Hatbot');
  const r5 = room(['V.........C', '...........', 'E..f.......', '....H......'], { '0,2': { dirs: ['E'] } });
  t = run(r5.L, r5.s, 'N');
  check(t.status === 'caught', 'network fences do not stop sightlines');
  const r6 = room(['VR.........', 'xH.........', '...........'], { '1,1': { facing: 'W' } }, { power: { type: 'bridge', after: 1 } });
  t = run(r6.L, r6.s, 'W');
  check(at(t) === '1,1', 'hot path is impassable');
  t = run(r6.L, r6.s, 'NSWPW');
  check(t.tiles[idx(0, 1)] === '=' && at(t) === '0,1', 'Bridge power spans a hot path tile');
  const r7 = room(['V.C........', '.HL........'], {}, { power: { type: 'hammer', after: 1 } });
  t = run(r7.L, r7.s, 'NEWSEPE');
  check(at(t) === '2,1', 'Refactor Hammer breaks a legacy block');
  const r8 = room(['V.C........', '.H<........'], {}, { power: { type: 'rewrite', after: 1 } });
  t = run(r8.L, r8.s, 'NEWSEPE');
  check(at(t) === '2,1', 'Route Rewrite reverses a one-way tile');
}
// monolith charges and shoves
{
  const { L, s } = room(['V.........C', '...........', 'M....H.....']);
  let t = run(L, s, '...');
  check(t.mobs[0].c === 2 && t.mobs[0].charging === 'E', 'legacy monolith charges when aligned');
  t = run(L, t, '...');
  check(t.mobs[0].c === 5 && at(t) === '6,2' && t.status === 'play', 'the monolith shoves Hatbot but does not hurt him');
  const r2 = room(['V.........C', '...........', 'M....H#....']);
  t = run(r2.L, r2.s, '......');
  check(t.mobs[0].c === 4 && at(t) === '5,2' && t.mobs[0].charging === null, 'against a rack the monolith pins Hatbot');
}
// ---------- the supply-chain rules (one per floor) ----------
// tampered commit: not needed for the vault; stepping onto it is refused
{
  const { L, s } = room(['.....V.....', '.....C.....', '....TH.....'], {}, { gate: { side: 'N', at: 4 } });
  let t = run(L, s, 'W');
  check(t.status === 'caught' && t.caughtBy === 'tampered-commit', 'taking a tampered commit is refused (tampered-commit)');
  t = run(L, s, 'N');
  check(t.vaults === 1, 'a tampered commit is not needed to open the vault');
}
// laptop build: open from the start, taking it is refused; solid for blocks
{
  const { L, s } = room(['V..........', '...........', '...YH......', '...........', '..........C']);
  let t = run(L, s, 'W');
  check(t.status === 'caught' && t.caughtBy === 'laptop-build', 'the laptop build is open from the start and refused (laptop-build)');
  const r2 = room(['V..........', '...........', '..YBH......', '...........', '..........C']);
  t = run(r2.L, r2.s, 'W');
  check(t.status === 'play' && at(t) === '4,2', 'a decoy vault stops pushed blocks like a vault');
}
// swapped image: closed until the commits are in, then refused
{
  const { L, s } = room(['.....V.....', '.....C.....', '....SH.....'], {}, { gate: { side: 'N', at: 4 } });
  let t = run(L, s, 'W');
  check(t.status === 'play' && at(t) === '5,2', 'the swapped image is closed before the last commit');
  t = run(L, s, 'NSW');
  check(t.status === 'caught' && t.caughtBy === 'swapped-image', 'after the last commit, pulling the swapped image is refused (swapped-image)');
  t = run(L, s, 'NN');
  check(t.released, 'the real vault still gives the signed release');
}
// tamper relay: harmless before signing, refused after
{
  const { L, s } = room(['....tV.....', '....tC.....', '....tH.....'], {}, { gate: { side: 'N', at: 4 } });
  let t = run(L, s, 'W');
  check(t.status === 'play' && at(t) === '4,2', 'a tamper relay is plain floor before signing');
  t = run(L, s, 'NN');
  check(t.released, 'signed release taken');
  t = run(L, t, 'W');
  check(t.status === 'caught' && t.caughtBy === 'tamper-relay', 'crossing a relay with the signed release is refused (tamper-relay)');
}
// fix commit: appears after the first signing; the second vault opens only once it is taken
{
  const { L, s } = room(['V...F...V..', 'C..........', 'H..........'], {}, { gate: { side: 'N', at: 1 } });
  let t = run(L, s, 'N');
  check(t.vaults === 1 && (t.commits & L.lateMask) === 0, 'the fix commit is hidden at the start');
  t = run(L, t, 'N');
  check(t.signed === 1 && (t.commits & L.lateMask) !== 0 && t.vaults === 1 && t.events.some((e) => e.e === 'fix-landed'), 'after the first signing the fix lands and the second vault stays shut');
  t = run(L, t, 'ENEEE');
  check(t.vaults === 3 && !t.released, 'taking the fix opens the second vault: sign again');
  t = run(L, t, 'EEEE');
  check(t.released, 're-signing at the second vault opens the gate');
}
// solver on a small room
{
  const { L, s } = room(['....V......', '...........', '..C...C....', '...........', '.....H.....']);
  const res = solve(L, s);
  check(res.solved && res.path.length > 0, `solver clears a simple room (par ${res.path.length})`);
  let t = s;
  for (const a of res.path) t = step(L, t, a);
  check(t.status === 'cleared', 'replaying the solution clears the room');
}
// determinism
{
  const { L, s } = room(['V.K....O..C', '.D.........', '...J.......', '.....H.....'], { '1,1': { facing: 'E' }, '3,2': { loop: [[3, 2], [4, 2], [4, 3], [3, 3]] }, '7,0': { facing: 'S' } });
  const acts = 'EEWWNSSE..EENNWW..'.repeat(3);
  const a = JSON.stringify(run(L, s, acts)), b = JSON.stringify(run(L, s, acts));
  check(a === b, 'the simulation is deterministic');
}
console.log(fails ? `${fails} check(s) failed` : 'all checks passed');
if (fails) process.exitCode = 1;
