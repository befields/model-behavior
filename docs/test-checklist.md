# Manual test checklist

Automated checks (`npm test`) cover Chromium only: play-through, offline/CSP, parity, and the seven screen sizes. The rest needs a person. Tick each item per browser.

Browsers: Chrome · Edge · Firefox · Safari. Open `model-behavior.html` **by double-clicking it** with Wi-Fi off.

## Start and offline
- [ ] Title shows the official logo, "MODEL BEHAVIOR" and "Open Source Tech Arcade"; Hatbot hovers.
- [ ] No sound before the first key or tap; the first key or tap starts the title beat (with a scratch intro).
- [ ] DevTools Network panel: zero requests. Console: no errors.

## Keyboard
- [ ] Enter starts the Booth Run; the intro card shows "FLOOR n | ROOM n | name" and can be skipped with any key.
- [ ] Arrows and WASD move one tile; holding keeps moving; a quick tap always moves exactly one tile.
- [ ] Walking into a config block pushes it; you can't push it into a wall, enemy, lab or a second block.
- [ ] Space fires a container ray (only with rays); E uses a power when facing a valid target.
- [ ] Z undoes one move (the world rewinds); R restarts the room; H shows a ghost Hatbot and an arrow for 2 s and costs 500.
- [ ] P / Esc pauses; Resume, Restart room, Options and Quit all work.
- [ ] M and N toggle music and sound (the HUD shows ON/OFF); F toggles fullscreen.
- [ ] Getting caught: hat pops, a life is lost, the room restarts at once. At 0 lives: Game over.
- [ ] Clearing a room: walk-out, Room clear screen with takeaway, floor rule, score breakdown and stars.
- [ ] First room of each floor: the floor card stays up at least 0.8 s, then any key continues.
- [ ] Each trap (false data card, mystery model, TRICK tile, old docs) shows a why card, steps back one move and costs no life.
- [ ] After each floor: the "What the real tool does" card (Red Hat product in the Red Hat edition, upstream project in the general edition), then the check; a wrong answer explains the right one and comes back at the next check.
- [ ] Floor 5: the guardrails screen, then the guardrails check after each room; wrong guardrails show why and return to the guardrails screen.
- [ ] End screen after a win, a loss and a quit: "You can now" lines, what to revisit, Gatekeeper and docs.

## Gamepad (Xbox or PlayStation layout)
- [ ] D-pad and left stick move; A ray, X power, B undo, Y hint, Start pause; holding Select for 1 s resets.
- [ ] In menus: D-pad moves focus, A selects, B goes back.

## Touch (phone and tablet, both orientations)
- [ ] D-pad bottom-left; RAY, POWER, UNDO, RESET, HINT and pause bottom-right; all reachable with thumbs.
- [ ] Swipe on the board moves one tile.
- [ ] The whole board stays visible, with HUD panels above and below in portrait.
- [ ] Five taps on the logo open the admin menu.

## Sizes
1920×1080 · 1366×768 · 3840×2160 · 1024×1366 · 1366×1024 · 390×844 · 844×390
- [ ] No scrollbars, no cut-off text, no stretched art; text at least 14 px; buttons at least 44 px.
- [ ] Rotating or resizing mid-room refits without restarting.

## Audio
- [ ] Each floor has its own beat; moving to a new floor crossfades on a bar line; rooms on the same floor keep the loop.
- [ ] Idle 5 s: drums thin out. Standing next to a gaze: tension layer and warning hum. All data cards taken: full beat.
- [ ] Stingers: data card, lab opens, model trained, gate, caught, room clear, stars, new high score.
- [ ] Options: music, effects and mute toggles and three volume sliders, in every combination; settings survive a reload.
- [ ] Admin → Beat Preview plays every track, stinger and layer.

## Scores and kiosk
- [ ] End of run: name entry works with the letter picker (arrows/D-pad) and with typing; blocked words are refused.
- [ ] Booth and Full boards are separate, top 10 each, and survive a reload.
- [ ] Admin: export JSON and CSV download; importing the exported JSON works; importing a hand-edited file is rejected; Clear boards asks twice.
- [ ] After 20 s on the title, attract mode plays three rooms then returns to the title; any key, click or tap returns at once without starting a run; no sound; nothing saved. `?demo=1` loops it; `&label=0` hides the label.
- [ ] Kiosk (`#kiosk=1` or admin): attract mode adds high scores and how to play before the title.
- [ ] Menus return to the title after 60 s idle; a room pauses after 90 s idle and quits 30 s later.
- [ ] Switching tabs pauses the game and silences audio.

## Quality and motion
- [ ] Options → Quality Low: no shadows or bloom, still readable. Auto drops to Low on a slow machine (under 40 FPS for 3 s).
- [ ] Reduced motion (option, or the OS setting): no fly-in, calmer animation, no pulsing UI.
