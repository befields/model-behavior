# Developing Model Behavior

How the game is built, tested and set up for events. The README has the short version.

## Commands

```bash
npm ci
npm run dev        # Vite dev server
npm run build      # validate (solver + music licences + rule tests), typecheck, single-file build, CSP + URL + size check
npm run validate   # solve every room -> levels/solutions.json, docs/solver-report.md
npm test           # play, parity, offline and responsive checks (headless Chromium, software WebGL)
npm run parity     # only the visual parity check -> docs/reference/parity.png
npm run build:open # the general edition -> model-behavior-open.html
npm run build:both # both editions
```

Test groups (`node tests/run-all.cjs <group>` runs only some): `play`, `parity`, `offline`, `learning`, `sizes-a`, `sizes-b`, `demo` (attract mode: `?demo=1` plays rooms within seconds with the DEMO label, `label=0` hides it, a key or a click returns to the title without starting a run, nothing is saved, the sound stays off, 20 s idle starts it, reduced motion keeps it from starting by itself).

The browser checks use Playwright's Chromium; set `CHROME_PATH` to use an installed Chrome instead. Any uncaught error on any page fails the group.

CI runs all of it on every pull request and every push to main: both builds (with the solver, music licence check and rule tests) plus a check that the committed HTML files match, and every browser group as its own job in headless Chrome. CodeQL, a gitleaks secret scan and a dependency review run alongside, and an OWASP ZAP scan of the built game runs on pushes to main and weekly.

Hash options for testing: `#room=<id>` (straight into a room; `intro=0` skips the card), `room=reference&still=1&hud=0` (parity still), `q=low` (no shadows, no bloom, pixel ratio 1), `kiosk=1`, `demo=1` and `label=0` (also as `?demo=1&label=0`, see Attract mode).

Install on Linux: `tools/install-linux.sh` copies the file to `~/Games/ModelBehavior` and adds two launchers, one normal and one kiosk.

## Two editions

Two editions come from the same code. `src/brand.ts` holds the switch; `npm run build:both` builds both.

| File | Edition | What's different |
| --- | --- | --- |
| `model-behavior.html` | Red Hat edition | Shows the official Red Hat logo. |
| `model-behavior-open.html` | General edition (`vite build --mode open`) | The arcade's name in type instead of the logo, and neutral credits. Hatbot keeps its red fedora and the facts are the same. |

## Booth and kiosk

**Admin menu:** Ctrl+Shift+A, or tap the logo 5 times. It has event ID, score export (JSON/CSV) and strict import, clear boards, kiosk mode, default mode, quality, level select, Classic mode, Beat Preview, the solver demo, and the name blocklist. It has no PIN: anyone with browser tools can clear `localStorage` anyway.

**Attract mode:** after 20 s on the title with no input (and not with reduced motion on, from the system or Options), the solver plays the first three Booth rooms with their stored solutions through the real simulation, then the title comes back. Nothing is saved while it runs (`store.storageLock`) and the sound is off. Any key, click, tap or gamepad button ends it, and that input does nothing else. `?demo=1` starts it after 2 s and loops it until the first input (and saves nothing on that page at all); `label=0` hides the DEMO label for recordings.

**Kiosk:** `model-behavior.html#kiosk=1`, or turn on kiosk mode in admin. In kiosk mode attract mode also shows the high scores and how to play before the title. Idle rules: menus go back to the title after 60 s; a room pauses after 90 s idle and quits to the title 30 s later.

## Music pack (optional)

Put `assets/music/<trackId>.mp3` (or `.m4a`) in place, with track ids `title floor1 floor2 floor3 floor4 floor5 final`, and give each an entry in `assets/music/LICENSES.json`:
`{ trackId, title, artist, source, license, licenseUrl, attributionRequired, bpm, loopStart?, loopEnd? }`.
The build fails if any track lacks an entry. The size budget rises from 3 MB to 12 MB. Without a pack, the built-in procedural hip-hop engine plays everything.

## How it's made

TypeScript, Three.js and Web Audio only, bundled by Vite (with `vite-plugin-singlefile`) into one self-contained HTML file with no network requests. The look is a dark server-room diorama floating in space: green-LED racks around an 11×11 board, red neon edges, a glowing cyan grid floor, a fixed tilted 3/4 camera, bloom and soft shadows, and a theme and colour grade per floor. The 3D models are built from primitives and the textures are drawn in code. All music and sound effects are synthesized live in the browser. Everything runs in deterministic 140 ms ticks, so the solver can play the exact same rules as fast as it can and prove every room solvable ([`solver-report.md`](solver-report.md)).

- `src/game/`: the deterministic simulation (`sim.ts`), room schema, and BFS solver (shared with the build)
- `src/play/`: the room session (real-time ticks, undo, hints, scoring), input, name checks
- `src/render/`: Three.js scene (reference look from `docs/reference/vault-scene.js`), room view, floor themes, camera framing
- `src/audio/`: procedural hip-hop engine (synth voices, 7 tracks, stingers, SFX, adaptive layers) and the optional music pack
- `src/ui/`: HTML/CSS overlay (HUD, menus, admin, touch controls, official logo)
- `src/content/content.ts`: player-facing text (tips, menus)
- `src/content/learning.ts`: what the game teaches: floor rules, product cards, check questions, why cards, the floor 5 policy (sources in `docs/facts.md`)
- `src/store.ts`: settings, progress, leaderboards, export/import, disabled upload stub
- `src/brand.ts`: the switch between the Red Hat and general editions
- `levels/`: room files and `solutions.json` (written by the solver)
- `tools/`: solver/validator, music licence check, logo sanitizer, post-build CSP/URL/size check, Linux installer
- `tests/`: rule tests and Playwright checks, run as parallel groups by `tests/run-all.cjs`
- `docs/`: design notes, rules, solver report, security review, facts, screenshots

## Reporting a bug

Open an issue on GitHub with the room (floor and room number, or its `#room=<id>`), what you did, what you expected and what happened, plus your browser and which edition. A screenshot helps.
