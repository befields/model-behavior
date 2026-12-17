# Security review: Model Behavior 1.0

Reviewed 2026-12-15 against the OWASP Top 10:2025 and ASVS 5.0, for a single offline HTML game.

## What the game is

One HTML file (`model-behavior.html`), built from `src/` by Vite and checked by `tools/postbuild.mjs`. It runs from `file://` or any static host. There is no server, no account and no network call. It keeps settings, Full Run progress and two local top-10 boards in `localStorage` under the `mb.` prefix (an earlier version's `sns.` keys are copied over once).

## Findings and controls

| Area | What could go wrong | Control |
| --- | --- | --- |
| A01 Broken access control | A visitor opens the admin menu at a booth and clears the boards. | The admin menu is hidden (Ctrl+Shift+A, or 5 taps on the logo). Clearing the boards needs a second confirming click. It has no PIN: anyone with the device's browser tools can clear `localStorage` anyway. The README says this plainly. If a PIN is wanted for events, it is a small addition. |
| A02 Security misconfiguration | The page loads or sends something over the network. | A Content-Security-Policy meta tag: `default-src 'none'`; `script-src` and `style-src` use only the sha256 hashes of the inlined bundle (no `'unsafe-inline'`); `img-src data: blob:`; `font-src data:`; `media-src 'none'` (music is decoded with Web Audio, not a media element); `connect-src 'none'`; `worker-src 'none'`; `base-uri 'none'`; `form-action 'none'`. `tools/postbuild.mjs` fails the build if any `http(s)://` URL other than the W3C SVG/XHTML namespaces is in the output. The `offline` test fails on any request that isn't `file:`, `data:` or `blob:`, and on any CSP violation. |
| A03 Software supply chain | A dependency changes the game. | One runtime dependency, `three` 0.187.0, pinned exactly. Build and test tools (Vite, vite-plugin-singlefile, TypeScript, playwright-core) are dev dependencies, pinned in `package-lock.json`. `npm audit` reports 0 vulnerabilities (2026-12-15). Recorded music is optional: `tools/check-music.ts` fails the build if any track in `assets/music/` has no complete license entry. |
| A05 Injection (XSS) | Names, imported scores or room files inject markup or code. | There is no `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval` or `new Function` anywhere in `src/`. All text goes in through `textContent` (the `el()` helper in `src/ui/dom.ts`). Icons are built with `createElementNS`. The logo SVGs are sanitized at build time by `tools/sanitize-svg.ts`: scripts, event handlers, `foreignObject` and external references are stripped. The logo is shown only as a data-URI `<img>`, which cannot run script. |
| A06 Insecure design | Personal data collected at a booth. | Only a 3–12 character name made of A–Z, 0–9, space and hyphen is kept, with the score and stats. Names are checked against a short built-in blocklist plus an admin-editable one. Exports hold only the score records. |
| A07 Authentication failures | n/a | No accounts. |
| A08 Software and data integrity | Tampered `localStorage`, an imported score file, a bad room file or a bad license file. | Every `localStorage` read is in `try/catch` with a validating fallback (`src/store.ts`). Score records are validated field by field: exact key set, types, ranges, `NAME_RE`, ISO date, UUID-shaped run id, and the checksum. Import is strict: the file is size-capped at 1 MB, needs the right `gameId`, at most 100 records per board, and every record must validate; duplicates by `runId` are dropped. The checksum (FNV-1a with a salt) only deters casual edits. Any future server must re-validate everything. Room JSON is schema-checked at build time (`validateRoom`) and again when the game loads, and every room must be solved by the solver or the build fails. CSV export guards against spreadsheet formula injection: cells starting with `= + - @` get a leading quote. |
| A09 Logging and alerting | n/a | No server, nothing to log. |
| A10 Exceptional conditions | Audio blocked, WebGL lost, storage full, tab hidden. | `AudioContext` is created only after the first user input, inside `try`; without it the game runs silently. WebGL context loss is handled: the game pauses, and on restore the room is rebuilt from the simulation state. Storage writes are in `try`. Switching tabs auto-pauses and suspends audio. |
| Online leaderboard | Scores leave the device. | `uploadScores(endpointUrl)` is a stub that returns "disabled". `UPLOAD_ENABLED = false`, it is never called, and `connect-src 'none'` would block it anyway. An online board would need its own design and security review first. |
| Downloads | Admin export creates files. | Exports use a `Blob` object URL and an `<a download>` click, revoked after a second. Nothing is fetched. |

## Checked by tests

- `offline`: zero network requests, zero CSP violations, no console errors or warnings, every menu opens and closes.
- `play`: input, audio unlock, undo/reset/hint/pause and a full room clear, with no page errors.
- `rules-test.ts`: 47 rule checks on the simulation.
- `npm run validate`: schema and solvability of every room; music license check.
