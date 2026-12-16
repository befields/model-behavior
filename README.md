# Signed & Sealed: Open Source Tech Arcade

A 3D block-pushing puzzle game about Red Hat software supply-chain security, built as one offline
HTML file. Hatbot collects every commit, opens the pipeline vault, takes the signed release and
walks out through the deploy gate. Design notes: [`docs/design.md`](docs/design.md). Exact rules:
[`docs/rules.md`](docs/rules.md).

## Play

Open `signed-and-sealed.html` by double-clicking it. It needs no network.

| | Keyboard | Gamepad | Touch |
| --- | --- | --- | --- |
| Move | Arrows / WASD (hold to keep moving) | D-pad / left stick | D-pad, or swipe |
| Container ray | Space | A | RAY |
| Use power | E | X | POWER |
| Undo | Z | B | UNDO |
| Reset room | R | hold Select 1 s | RESET |
| Lightspeed hint (−500) | H | Y | HINT |
| Pause | P / Esc | Start | ❚❚ |
| Music / sound | M / N | | |
| Fullscreen | F | | |

**Booth Run**: 5 rooms, one per floor, about 5 minutes. **Full Run**: 25 rooms plus the final room. Progress is saved in this browser.

**Admin menu**: Ctrl+Shift+A, or tap the logo 5 times. It has event ID, score export (JSON/CSV) and strict import, clear boards, kiosk mode, default mode, quality, level select, Classic mode, Beat Preview, the solver demo, and the name blocklist. It has no PIN: anyone with browser tools can clear `localStorage` anyway.

**Kiosk**: `signed-and-sealed.html#kiosk=1`, or turn on kiosk mode in admin. Attract mode cycles through a solver demo, high scores, how to play and the title. Idle rules: menus go back to the title after 60 s; a room pauses after 90 s idle and quits to the title 30 s later.

## Build and test

```bash
npm ci
npm run build      # validate (solver + music licenses + rule tests), typecheck, single-file build, CSP + URL + size check
npm run validate   # solve every room -> levels/solutions.json, docs/solver-report.md
npm test           # play, parity, offline and responsive checks (headless Chromium, software WebGL)
npm run parity     # only the visual parity check -> docs/reference/parity.png
npm run build:open # the general edition -> signed-and-sealed-open.html
```

Two editions come from the same code. `signed-and-sealed.html` is the Red Hat edition, with the official logo. `signed-and-sealed-open.html` is the general edition (`vite build --mode open`): the arcade's name in type instead of the logo, and neutral credits. Hatbot keeps its red fedora and the facts are the same. `src/brand.ts` holds the switch; `npm run build:both` builds both.

Hash options for testing: `#room=<id>` (straight into a room; `intro=0` skips the card), `room=reference&still=1&hud=0` (parity still), `q=low` (no shadows, no bloom, pixel ratio 1), `kiosk=1`.

Install on Linux (after approval): `tools/install-linux.sh` copies the file to `~/Games/SignedAndSealed` and adds two launchers, one normal and one kiosk.

## Music pack (optional)

Put `assets/music/<trackId>.mp3` (or `.m4a`) in place, with track ids `title floor1 floor2 floor3 floor4 floor5 final`, and give each an entry in `assets/music/LICENSES.json`:
`{ trackId, title, artist, source, license, licenseUrl, attributionRequired, bpm, loopStart?, loopEnd? }`.
The build fails if any track lacks an entry. The size budget rises from 3 MB to 12 MB. Without a pack, the built-in procedural hip-hop engine plays everything.

## Layout

- `src/game/`: the deterministic simulation (`sim.ts`), room schema, and BFS solver (shared with the build)
- `src/play/`: the room session (real-time ticks, undo, hints, scoring), input, name checks
- `src/render/`: Three.js scene (reference look from `docs/reference/vault-scene.js`), room view, floor themes, camera framing
- `src/audio/`: procedural hip-hop engine (synth voices, 7 tracks, stingers, SFX, adaptive layers) and the optional music pack
- `src/ui/`: HTML/CSS overlay (HUD, menus, admin, touch controls, official logo)
- `src/content/content.ts`: all player-facing text (product text tagged TODO-VERIFY; see `docs/facts.md`)
- `src/store.ts`: settings, progress, leaderboards, export/import, disabled upload stub
- `levels/`: room files and `solutions.json` (written by the solver)
- `tools/`: solver/validator, music license check, logo sanitizer, post-build CSP/URL/size check, Linux installer
- `tests/`: rule tests and Playwright checks, run as parallel groups by `tests/run-all.cjs`
- `docs/`: design notes, rules, solver report, security review, facts, screenshots

## Licence

Apache License 2.0 for the code and original content (see `LICENSE`); the exceptions are listed in `NOTICE.md`. To help, see `CONTRIBUTING.md`.
