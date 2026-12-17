# Rules as implemented (src/game/sim.ts)

Internal names in the code and room files still use the game's first theme. On screen they read:
commit = data card, vault = lab, release = trained model, tampered commit = false data card,
laptop-build vault = mystery model, swapped-image vault = old docs, tamper relay = TRICK tile,
fix commit = new data (fine-tuning). Threats: Zombie Process = Stuck Process, Zero-Day Eye = Watcher
Eye, Patrol Daemon = Patrol Bot, Cron Job = Clockwork Bot, Legacy Monolith = Monolith, Runaway Process
= Runaway Bot, Rootkit = Lurker, Logic Bomb = Turret. Powers: rewrite = Flip.

Everything runs in **ticks of 140 ms**. Each tick Hatbot takes one action, then the world reacts.
The game runs ticks in real time (holding a direction = one tile per tick; no input = wait); the
solver runs the same code as fast as it can. No randomness.

## Actions
`N E S W` move (or turn, if the move is blocked), `.` wait, `R` container ray, `P` use power.

## Board
11×11 cells `[col,row]`, row 0 is north (the far side). Gate: `gate.side` + `gate.at`; the board
cell next to the gate is the exit cell; walking out through the gate from it clears the room once
the release is taken.

Tiles: `.` floor · `#` server rack (solid, blocks sight) · `L` legacy block (like a rack; Refactor
Hammer breaks it) · `~` data stream (not walkable; capsules become rafts) · `m` latency mud ·
`f` network fence (blocks movement of everyone and pushes; sight, shots and rays pass) ·
`x` hot path (impassable; Bridge spans it) · `^ > v <` one-way (enter and leave only moving with
the arrow; applies to Hatbot, enemies, blocks, capsules) · `=` bridge · `t` tamper relay (plain
floor for everything; Hatbot stepping on it while carrying a signed release is refused).

## Map form (room files)
`map`: 11 strings, terrain plus entity letters: `H` Hatbot · `V` vault · `B` config block ·
`C` commit · `R` ray commit (+2 rays) · `Z` Zombie Process · `E` Zero-Day Eye · `D` Patrol Daemon ·
`J` Cron Job · `M` Legacy Monolith · `U` Runaway Process · `K` Rootkit · `O` Logic Bomb ·
`T` tampered commit · `F` fix commit (appears after the first release is taken) · `Y` laptop-build
vault (open from the start) · `S` swapped-image vault (opens with the real vault 0).
`meta` keyed `"c,r"`: `facing`, `dirs` (eye), `loop` (cron; list of adjacent cells starting at the
cron), `tile` (terrain under an entity, e.g. `m`), `state` (`capsule`/`raft`/`asleep`).
Room fields: `rays` (start), `power {type: bridge|hammer|rewrite, after: N commits}`, `flow`
(stream direction, default E) and `flowAt {"c,r": dir}`.

## Hatbot
- Moving into a config block pushes it one cell if the next cell is free floor (`.` `m` `=` or a
  one-way with the push direction): not walls, racks, legacy, fences, streams, hot path, vault,
  blocks, capsules, enemies. No pulling.
- Capsules push the same way, and may also be pushed into a data stream (becomes a raft) if no
  raft exists anywhere.
- Mud: after stepping onto mud the next move is lost (half speed).
- Commits are collected by walking onto them. Ray commits give +2 rays. A room power is awarded
  when `after` commits are taken. The last commit opens vault 0 and wakes Rootkits and Logic Bombs.
- Walking into the open vault takes the signed release (Hatbot does not move). With several
  vaults, each release opens the next vault; the last one dissolves every enemy and opens the gate.

## Ray (R)
Costs 1 ray. Travels from Hatbot in the facing direction until it hits: wall/rack/legacy/block/
vault → nothing; a capturable active enemy → CAPSULE for 57 ticks (8 s; blinks the last 14),
then it breaks out where the capsule is; a capsule or raft → the enemy is ejected and respawns at
its start cell after 29 ticks (4 s); a Patrol Daemon or sleeping Cron Job → stops, no effect.
Rays pass over streams, mud, fences, hot path.

## Respawn / spawn denial
When the respawn timer ends, if the start cell holds a block, capsule, raft, any enemy or a vault,
the enemy never returns. Hatbot standing there does not deny it (a lethal one catches him).

## Streams and rafts
A raft drifts one cell every 2 ticks along the flow while the next cell is free stream, sinks 21
ticks (3 s) after it was made, and then the enemy respawns (4 s, spawn denial applies). Hatbot may
step onto the raft and rides it; still aboard when it sinks = caught. One raft at a time.

## Enemies (move every 2 ticks; every 4 on mud)
- Zombie Process `Z`: stationary blocker, harmless, capturable.
- Zero-Day Eye `E`: stationary, watches `dirs` (default all four) until a blocker; capturable.
- Patrol Daemon `D`: walks along `facing`, turns around when blocked; watches straight ahead;
  touching it is fatal; NOT capturable.
- Cron Job `J`: walks its `loop` (waits if the next cell is occupied). If its next cell is Hatbot,
  or Hatbot walks into it, it falls asleep there for good: solid, blocks sight, not capturable.
- Legacy Monolith `M`: idle until Hatbot is in its row/column with a clear path; then charges one
  cell per tick until stopped. Reaching Hatbot it shoves him one cell (onto hot path = caught), or
  stops if he cannot move (pinned). Harmless otherwise; capturable.
- Runaway Process `U`: patrols like a daemon; charges one cell per tick when aligned with a clear
  path; touching it is fatal; capturable.
- Rootkit `K`: dormant until the vault opens; then every 2 ticks steps toward Hatbot along the
  axis with the larger gap (ties: horizontal), the other axis if blocked; fatal; capturable.
- Logic Bomb `O`: dormant until the vault opens; then fires a packet shot along `facing` every 11
  ticks (1.5 s). Shots move one cell per tick, stop at the same blockers as sight, can be dodged;
  capturable (dormant or awake).

## Caught (room restarts, a life is lost)
Standing in an active eye's or daemon's line of sight (no blocker), touching a daemon, runaway or
rootkit, a packet shot reaching Hatbot, a monolith shoving him onto hot path, sinking on a raft.

## Refused (the AI rules; Hatbot goes back one step, no life lost)
Each floor adds one rule. Breaking it is a refusal: the simulation reports `caught` with `by` set to
the refusal (so the solver treats it as a dead end), and the game shows why, rewinds one move, adds a
300-point penalty and caps the room at 2 stars. The trap is still there afterwards.
- `tampered-commit` (`T`, a false data card): stepping onto it. It is drawn like a true card; only
  what it says ("Ice is hot") tells them apart. It does not count toward opening the lab.
- `laptop-build` (`Y`, the mystery model): walking into it. It is open from the start; like an open
  lab it blocks movement and pushes but not sight.
- `tamper-relay` (`t`, a TRICK tile): stepping onto one after the model is trained.
- `swapped-image` (`S`, old docs): walking into it once it is open (it opens with the real lab 0, and
  is closed and solid before that).
- Fix commit (`F`, new data for fine-tuning): not a refusal. In a room with one, the first training
  does not open the next lab; it makes the new cards appear, and collecting them opens the next lab
  (fine-tune there).
Floor 5 has no trap in the board; its rule is the guardrails the player sets before the floor
(block private data, block harmful requests), checked on four arriving requests after each room.
In tests, `blind` loads a room as if the rules did not exist (decoys count as the lab, TRICK tiles
are floor, false cards are real) to prove that ignoring the rule does not win.

## Sight blockers
Walls, racks, legacy blocks, config blocks, capsules, rafts, closed vaults (and closed decoy vaults),
sleeping Cron Jobs.
Not: fences, open vaults, other enemies.
