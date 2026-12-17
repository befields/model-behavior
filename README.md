<div align="center">

<img src="docs/screenshots/title.webp" alt="Signed & Sealed title screen: Hatbot, a small robot in a red fedora, floats above a glowing grid between green-LED server racks, with the Booth Run button below" width="800">

<h1><img src="icon/signed-and-sealed-512.png" alt="" width="40" align="center"> Signed &amp; Sealed</h1>

**Hatbot collects every commit, opens the pipeline vault and walks the signed release out through the deploy gate. 25 rooms, each proven solvable.**

[![Play in your browser](https://img.shields.io/badge/play-in%20your%20browser-ee0000)](https://befields.github.io/arcade-remix/#play=signed-and-sealed)
[![Licence: Apache-2.0](https://img.shields.io/badge/licence-Apache--2.0-blue)](LICENSE)
[![One HTML file](https://img.shields.io/badge/one-HTML%20file-c9190b)](#run-it-build-it-test-it)
[![Works offline](https://img.shields.io/badge/works-offline-2e7d32)](#run-it-build-it-test-it)
[![CI](https://github.com/befields/signed-and-sealed/actions/workflows/ci.yml/badge.svg)](https://github.com/befields/signed-and-sealed/actions/workflows/ci.yml)
[![CodeQL](https://github.com/befields/signed-and-sealed/actions/workflows/codeql.yml/badge.svg)](https://github.com/befields/signed-and-sealed/actions/workflows/codeql.yml)
[![Security](https://github.com/befields/signed-and-sealed/actions/workflows/security.yml/badge.svg)](https://github.com/befields/signed-and-sealed/actions/workflows/security.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/befields/signed-and-sealed/badge)](https://scorecard.dev/viewer/?uri=github.com/befields/signed-and-sealed)

### [▶ Play now](https://befields.github.io/arcade-remix/#play=signed-and-sealed)

</div>

## What it is

*Signed & Sealed: Open Source Tech Arcade* is a 3D block-pushing puzzle game that teaches how software is signed and verified, built as one offline HTML file. In each room Hatbot, a small robot in a red fedora, collects every reviewed commit. The last commit opens the pipeline vault; taking the signed release clears every threat and opens the deploy gate; walking out through the gate clears the room. A Booth Run is 5 rooms (about 5 minutes of play, plus the floor cards and checks); the Full Run is 25 rooms over five floors plus a final room.

The rules are exact and deterministic, and every room is proven solvable by a breadth-first solver that runs the same simulation as the game. Design notes: [`docs/design.md`](docs/design.md). Exact rules: [`docs/rules.md`](docs/rules.md).

## 🎓 What you'll learn

How software is signed and checked before it runs: digests, provenance, signatures, and what a deploy gate verifies. Each floor puts one real rule into the puzzles, so you can only clear its rooms by applying it. Break the rule and the gate stops you, shows why, and puts you back one step to try again. In the first room, a short check walks you through comparing one commit with the list, and the HUD always reads out the fingerprint of whatever is next to Hatbot.

| Floor | The rule you apply | How the rooms enforce it | Real tool (Red Hat edition / general edition) |
| --- | --- | --- | --- |
| 1 Source Repo | Only take code your team reviewed. Every commit has a fingerprint (digest) computed from its content. | One commit was changed after review. It looks like the others; only its fingerprint, shown over it, is missing from the reviewed list in the HUD. | Git and container digests |
| 2 Build Pipeline | Only ship what the pipeline built: it records how each build was made (provenance). | A laptop build sits open and closer than the pipeline vault. It has no provenance, so the gate refuses it. | Red Hat OpenShift Pipelines with Tekton Chains / Tekton Chains |
| 3 Signing Vault | Once the release is signed, keep it unchanged: a signature fits one exact fingerprint. | Tamper relays sit on the short way to the gate. Carry the signed release across one and its signature breaks. | Red Hat Trusted Artifact Signer / Sigstore cosign |
| 4 Image Registry | Pick the image by its fingerprint, not its name (tag): a name can be moved. | Two vaults hold an image tagged `app:1.4`. Only one digest was signed. | Red Hat Quay / Project Quay and OCI registries |
| 5 Cluster Admission | You decide what is allowed to run: the gate checks every image against your rules (admission policy). | You set the policy (require a signature from your key, block critical CVEs) and watch it decide on four arriving images. | Red Hat Advanced Cluster Security for Kubernetes / Sigstore policy-controller |
| Final | The build changed, so sign it again. | A security fix lands after the first signing. Take it, then sign again at the second vault. | Red Hat Trusted Artifact Signer / Sigstore cosign |

After each floor a "What the real tool does" card names the tool, says in one line what it does, and points to its docs. Then a short check asks two questions (one in a Booth Run); a missed question comes back at the next check. The end screen, win or lose, says what you can now do, what to look at again, and where to go next (Gatekeeper, in the arcade, covers deploy policy decisions).

Every technical line is checked against official documentation, with sources, in [`docs/facts.md`](docs/facts.md), which also lists what the game simplifies (short 4-digit digests, for example).

## 🎮 How to play

Open `signed-and-sealed.html` by double-clicking it. It needs no network.

**Goal:** collect every reviewed commit (its fingerprint must be on the reviewed list), take the signed release from the right vault, and walk out through the deploy gate without getting caught. Push config blocks to block lines of sight, use container rays to trap threats in capsules (push a capsule into a data stream and it becomes a raft you can ride), and spend the room's power when you earn it: *Service Mesh Bridge*, *Refactor Hammer* or *Route Rewrite*. Each room has a par in moves and time; beating it, keeping rays and skipping undos and hints all raise the score. A refusal at the gate costs no life but takes 300 points and caps the room at 2 stars.

| | Keyboard | Gamepad | Touch |
| --- | --- | --- | --- |
| Move | Arrows / WASD (hold to keep moving) | D-pad / left stick | D-pad, or swipe |
| Container ray | Space | A | RAY |
| Use power | E | X | POWER |
| Undo | Z | B | UNDO |
| Reset room | R | hold Select 1 s | RESET |
| Hint (−500) | H | Y | HINT |
| Pause | P / Esc | Start | ❚❚ |
| Music / sound | M / N | | |
| Fullscreen | F | | |

### Modes

- **Booth Run:** 5 rooms, one per floor, with a floor card and one check question per floor.
- **Full Run:** 25 rooms plus the final room.

Progress is saved in this browser.

## 📸 Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/floor-1.webp" alt="Floor 1, room 1, First Commit: Hatbot on a green-lit board of server racks with commits to collect and a watching Zero-Day Eye"></td>
    <td width="50%"><img src="docs/screenshots/floor-3.webp" alt="Floor 3, room 1, Rounds: yellow lines of sight cross a blue-lit board while Hatbot waits below"></td>
  </tr>
  <tr>
    <td align="center">Floor 1: First Commit</td>
    <td align="center">Floor 3: Rounds</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/floor-5.webp" alt="Floor 5, room 1, Admission Hall: a red-lit board with striped hot-path tiles around Hatbot"></td>
    <td width="50%"><img src="docs/screenshots/final.webp" alt="The final room, The Tampered Build: two vaults, one-way arrows, hot-path tiles and a laser line of sight on a magenta-lit board"></td>
  </tr>
  <tr>
    <td align="center">Floor 5: Admission Hall</td>
    <td align="center">Final room: The Tampered Build</td>
  </tr>
</table>

## Two editions

Two editions come from the same code. `src/brand.ts` holds the switch; `npm run build:both` builds both.

| File | Edition | What's different |
| --- | --- | --- |
| `signed-and-sealed.html` | Red Hat edition | Shows the official Red Hat logo. |
| `signed-and-sealed-open.html` | General edition (`vite build --mode open`) | The arcade's name in type instead of the logo, and neutral credits. Hatbot keeps its red fedora and the facts are the same. |

<p align="center"><img src="docs/screenshots/title-general-edition.webp" alt="Title screen of the general edition: the words Open Source Arcade in place of the logo" width="480"></p>

## 🏟️ Booth and kiosk

**Admin menu:** Ctrl+Shift+A, or tap the logo 5 times. It has event ID, score export (JSON/CSV) and strict import, clear boards, kiosk mode, default mode, quality, level select, Classic mode, Beat Preview, the solver demo, and the name blocklist. It has no PIN: anyone with browser tools can clear `localStorage` anyway.

**Kiosk:** `signed-and-sealed.html#kiosk=1`, or turn on kiosk mode in admin. Attract mode cycles through a solver demo, high scores, how to play and the title. Idle rules: menus go back to the title after 60 s; a room pauses after 90 s idle and quits to the title 30 s later.

## Run it, build it, test it

To play, open `signed-and-sealed.html` (or `signed-and-sealed-open.html`) in a browser. To work on it:

```bash
npm ci
npm run dev        # Vite dev server
npm run build      # validate (solver + music licenses + rule tests), typecheck, single-file build, CSP + URL + size check
npm run validate   # solve every room -> levels/solutions.json, docs/solver-report.md
npm test           # play, parity, offline and responsive checks (headless Chromium, software WebGL)
npm run parity     # only the visual parity check -> docs/reference/parity.png
npm run build:open # the general edition -> signed-and-sealed-open.html
npm run build:both # both editions
```

Test groups (`node tests/run-all.cjs <group>` runs only some): `play`, `parity`, `offline`, `learning`, `sizes-a`, `sizes-b`.

The browser checks use Playwright's Chromium; set `CHROME_PATH` to use an installed Chrome instead. Any uncaught error on any page fails the group.

CI runs all of it on every pull request and every push to main: both builds (with the solver, music licence check and rule tests) plus a check that the committed HTML files match, and every browser group as its own job in headless Chrome. CodeQL, a gitleaks secret scan and a dependency review run alongside, and an OWASP ZAP scan of the built game runs on pushes to main and weekly.

Hash options for testing: `#room=<id>` (straight into a room; `intro=0` skips the card), `room=reference&still=1&hud=0` (parity still), `q=low` (no shadows, no bloom, pixel ratio 1), `kiosk=1`.

Install on Linux: `tools/install-linux.sh` copies the file to `~/Games/SignedAndSealed` and adds two launchers, one normal and one kiosk.

### Music pack (optional)

Put `assets/music/<trackId>.mp3` (or `.m4a`) in place, with track ids `title floor1 floor2 floor3 floor4 floor5 final`, and give each an entry in `assets/music/LICENSES.json`:
`{ trackId, title, artist, source, license, licenseUrl, attributionRequired, bpm, loopStart?, loopEnd? }`.
The build fails if any track lacks an entry. The size budget rises from 3 MB to 12 MB. Without a pack, the built-in procedural hip-hop engine plays everything.

## How it's made

TypeScript, Three.js and Web Audio only, bundled by Vite (with `vite-plugin-singlefile`) into one self-contained HTML file with no network requests. The look is a dark server-room diorama floating in space: green-LED racks around an 11×11 board, red neon edges, a glowing cyan grid floor, a fixed tilted 3/4 camera, bloom and soft shadows, and a theme and colour grade per floor. The 3D models are built from primitives and the textures are drawn in code. All music and sound effects are synthesized live in the browser. Everything runs in deterministic 140 ms ticks, so the solver can play the exact same rules as fast as it can and prove every room solvable ([`docs/solver-report.md`](docs/solver-report.md)).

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
- `tools/`: solver/validator, music license check, logo sanitizer, post-build CSP/URL/size check, Linux installer
- `tests/`: rule tests and Playwright checks, run as parallel groups by `tests/run-all.cjs`
- `docs/`: design notes, rules, solver report, security review, facts, screenshots

## 🤝 Contribute

Contributions are welcome. Read [`CONTRIBUTING.md`](CONTRIBUTING.md) first: small pull requests, one idea each, original work only, and both editions kept working.

**Help wanted:**

- New rooms (the solver checks them)
- Music pack
- Tech tips

**Found a bug?** Open an issue on GitHub with the room (floor and room number, or its `#room=<id>`), what you did, what you expected and what happened, plus your browser and which edition. A screenshot helps.

## Part of the Red Hat Arcade Remix

Signed & Sealed is one of the games in the [Red Hat Arcade Remix](https://befields.github.io/arcade-remix/), a collection of small games that run in the browser. The arcade's source is at [github.com/befields/arcade-remix](https://github.com/befields/arcade-remix).

## Licence and credits

Apache License 2.0 for the code and original content (see [`LICENSE`](LICENSE)); the exceptions are listed in [`NOTICE.md`](NOTICE.md). These are not covered by it and keep their own terms:

- the official Red Hat logo in `assets/brand/` (a Red Hat trademark);
- the Red Hat fonts (SIL Open Font License 1.1);
- three.js (MIT License).

The game code, the 3D models (built from primitives in code), the interface, the textures (drawn in code) and the music and sound effects (synthesized in the browser) are original work made for this game. Hatbot's red fedora is an original prop, not the Red Hat logo. The mechanics are inspired by classic room-clearing puzzle games; no characters, names, music, art or room layouts from any existing game are used.
