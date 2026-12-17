// Plays the built game the way a person would: keys move Hatbot, push, undo, reset, hint, pause,
// audio starts on the first key, a full room clears to the results screen, then the next room.
const { GAME_URL, SHOTS, launch, waitFrames, check, done } = require('./lib.cjs');
const fs = require('fs');
const path = require('path');

(async () => {
  const browser = await launch();
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(GAME_URL);
  await waitFrames(page, 3);
  const S = () => page.evaluate(() => ({ screen: __sns.screen, phase: __sns.phase, state: __sns.state, audio: __sns.audio, run: __sns.run }));
  let s = await S();
  check(s.screen === 'title', `title screen first (${s.screen})`);
  check(s.audio.state === 'none', `no audio before any input (${s.audio.state})`);
  const v = await page.evaluate(() => __sns.verifyAll());
  check(v.checked >= 1 && v.bad.length === 0, `every bundled solution clears its room in the game build (${v.checked} rooms, bad: ${v.bad.join(',') || 'none'})`);

  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  s = await S();
  check(s.screen === 'room' && s.run && s.run.mode === 'booth', `Enter starts the Booth Run (${s.screen}, ${s.run && s.run.mode}, ${s.run && s.run.rooms} rooms)`);
  check(s.run && s.run.rooms === 5, `Booth Run has 5 rooms (${s.run && s.run.rooms})`);
  await page.waitForFunction(() => __sns.audio.state === 'running', null, { timeout: 5000 }).catch(() => {});
  s = await S();
  check(s.audio.state === 'running', `AudioContext running after the first key (${s.audio.state})`);
  check(/^(?:floor\d|final$)/.test(s.audio.track || ''), `room music playing (${s.audio.track})`);
  const n0 = s.audio.notes;
  await page.waitForTimeout(2000);
  s = await S();
  check(s.audio.notes > n0 + 4, `beat is being scheduled (${s.audio.notes - n0} notes in 2 s)`);
  let peak = 0;
  for (let i = 0; i < 20; i++) { peak = Math.max(peak, await page.evaluate(() => __sns.audio.level)); await page.waitForTimeout(50); }
  check(peak > 0.005, `music is audible at the output (peak RMS ${peak.toFixed(4)})`);
  // the floor card holds until the player moves on (it teaches the floor's rule)
  await page.waitForTimeout(1500);
  s = await S();
  const floorCard = await page.evaluate(() => document.querySelector('.floor-card')?.textContent || '');
  check(s.phase === 'intro' && /training data/i.test(floorCard) && /AI model/i.test(floorCard), `the floor card states the rule and objectives and waits (${s.phase})`);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => __sns.phase === 'play', null, { timeout: 4000 }).catch(() => {});
  check((await S()).phase === 'play', 'Enter on the floor card begins play');

  // movement: try each direction until Hatbot moves
  const start = (await S()).state;
  let moved = null;
  for (const [key, d] of [['ArrowUp', 'N'], ['ArrowLeft', 'W'], ['ArrowRight', 'E'], ['ArrowDown', 'S']]) {
    const before = (await S()).state;
    const sfx0 = (await S()).audio.sfx;
    await page.keyboard.press(key);
    await page.waitForFunction((a) => __sns.state.tick > a.tick + 1, before, { timeout: 5000 }).catch(() => {});
    const after = (await S()).state;
    if (after.hc !== before.hc || after.hr !== before.hr) { moved = { key, before, after, sfx: (await S()).audio.sfx - sfx0 }; break; }
  }
  check(!!moved, `arrow keys move Hatbot${moved ? ` (${moved.key}: ${moved.before.hc},${moved.before.hr} → ${moved.after.hc},${moved.after.hr})` : ''}`);
  check(moved && moved.sfx > 0, `footstep sound played (${moved && moved.sfx} sfx)`);
  check(moved && moved.after.moves === 1, `move counter = 1 (${moved && moved.after.moves})`);
  // WASD too
  await page.keyboard.press('KeyZ'); await page.waitForTimeout(250);
  let st = (await S()).state;
  check(st.hc === start.hc && st.hr === start.hr && st.undos === 1, `Z undoes the move (${st.hc},${st.hr}; undos ${st.undos})`);
  const wasd = { ArrowUp: 'KeyW', ArrowLeft: 'KeyA', ArrowRight: 'KeyD', ArrowDown: 'KeyS' }[moved ? moved.key : 'ArrowUp'];
  await page.keyboard.press(wasd);
  await page.waitForFunction((a) => __sns.state.hc !== a.hc || __sns.state.hr !== a.hr, start, { timeout: 5000 }).catch(() => {});
  st = (await S()).state;
  check(st.hc !== start.hc || st.hr !== start.hr, `WASD moves Hatbot too (${wasd})`);
  // hold to move continuously
  await page.keyboard.press('KeyR'); await page.waitForTimeout(250);
  st = (await S()).state;
  check(st.hc === start.hc && st.hr === start.hr && st.moves === 0, `R resets the room (${st.hc},${st.hr}; moves ${st.moves})`);
  await page.keyboard.down(moved ? moved.key : 'ArrowUp');
  await page.waitForFunction(() => __sns.state.moves >= 2, null, { timeout: 8000 }).catch(() => {});
  await page.keyboard.up(moved ? moved.key : 'ArrowUp');
  st = (await S()).state;
  check(st.moves >= 2, `holding a direction keeps moving (${st.moves} moves from one key press)`);
  await page.keyboard.press('KeyR'); await page.waitForTimeout(200);

  // hint
  await page.keyboard.press('KeyH');
  await page.waitForFunction(() => __sns.state.hints >= 1, null, { timeout: 8000 }).catch(() => {});
  st = (await S()).state;
  const toast = await page.evaluate(() => document.querySelector('.hud-toast')?.textContent || '');
  check(st.hints === 1, `H uses a hint (hints ${st.hints}; "${toast}")`);

  // pause
  await page.keyboard.press('KeyP'); await page.waitForTimeout(200);
  s = await S();
  const pauseShown = await page.evaluate(() => !!document.querySelector('.pause'));
  check(s.phase === 'paused' && pauseShown, `P pauses (${s.phase})`);
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  check((await S()).phase === 'play', 'Esc resumes');

  // HUD present
  const hud = await page.evaluate(() => ({ score: !!document.querySelector('.hud-score'), pill: document.querySelector('.hud-pill')?.textContent, lives: document.querySelectorAll('.ico-life').length, commits: document.querySelector('.hud-count')?.textContent, moves: !!document.querySelector('.hud-moves') }));
  check(hud.score && hud.moves && /FLOOR \d \| ROOM \d/.test(hud.pill || ''), `HUD shows score, "${hud.pill}", moves`);
  check(hud.lives === 3, `3 lives shown (${hud.lives})`);
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, 'play-room.png') });

  // play the room to the end with the stored solution (through the real game loop)
  const id = await page.evaluate(() => __sns.rooms().booth[0]);
  const sol = await page.evaluate((i) => __sns.solution(i), id);
  await page.evaluate((x) => __sns.feed(x), sol);
  await page.waitForFunction(() => !!document.querySelector('.results'), null, { timeout: 150000 }).catch(() => {});
  const res = await page.evaluate(() => ({ results: !!document.querySelector('.results'), stars: document.querySelectorAll('.ico-star.on').length, score: __sns.run && __sns.run.score }));
  check(res.results, `room clears and shows the results screen (${id}, ${sol.length} ticks)`);
  check(res.score > 0, `score added (${res.score}, ${res.stars} stars)`);
  await page.screenshot({ path: path.join(SHOTS, 'play-results.png') });
  await page.keyboard.press('Enter'); await page.waitForTimeout(500);
  // end of floor 1: what the real tool does, then one check question
  const prod = await page.evaluate(() => document.querySelector('.product-card')?.textContent || '');
  check(/What the real tool does/.test(prod) && /docs/i.test(prod), 'after the floor: the "what the real tool does" card with docs');
  await page.waitForTimeout(800); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
  check(await page.locator('.question').count() === 1, 'then a check question');
  await page.keyboard.press('1'); await page.waitForTimeout(900);
  check(await page.locator('.q-feedback .q-why').count() === 1, 'the answer is explained, right or wrong');
  await page.keyboard.press('Enter'); await page.waitForTimeout(900);
  s = await S();
  if (s.screen !== 'room' || s.phase === 'intro') { await page.keyboard.press('Enter'); await page.waitForTimeout(600); s = await S(); }
  check(s.screen === 'room' && s.run && s.run.index === 1, `then room 2 of the Booth Run (index ${s.run && s.run.index})`);

  // music and sound toggles
  await page.keyboard.press('KeyM'); await page.keyboard.press('KeyN'); await page.waitForTimeout(700);
  let quiet = 1;
  for (let i = 0; i < 10; i++) { quiet = Math.min(quiet, await page.evaluate(() => __sns.audio.level)); await page.waitForTimeout(40); }
  const musicOff = await page.evaluate(() => JSON.parse(localStorage.getItem('mb.settings') || '{}').music);
  await page.keyboard.press('KeyM'); await page.keyboard.press('KeyN');
  check(musicOff === false, 'M toggles music and the setting persists');
  check(quiet < 0.003, `music and sound off is silent (RMS ${quiet.toFixed(4)})`);

  // end the run: name entry with the keyboard (letters must not trigger shortcuts), then the board
  await page.evaluate(() => __sns.finishRun());
  await page.waitForTimeout(400);
  // a question missed earlier in this run comes back once before the run is over
  if (await page.locator('.question').count()) {
    check(/Second try/.test(await page.locator('.question').textContent()), 'a missed question comes back before the run ends');
    await page.keyboard.press('1'); await page.waitForTimeout(900);
    await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  }
  await page.keyboard.press('Enter'); // Continue on the run-over screen
  await page.waitForTimeout(300);
  check(await page.locator('.name-entry').count() === 1, 'a qualifying score asks for a name');
  await page.keyboard.type('ZAP MR-7');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  const board = await page.evaluate(() => __sns.boards().booth.map((r) => r.playerName));
  check(board.includes('ZAP MR-7'), `name saved to the Booth board, letters typed without triggering shortcuts (${board.join(', ')})`);
  check(await page.locator('.board-row.me').count() === 1, 'the new score is highlighted on the board');
  await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  check(await page.locator('.end').count() === 1, 'end screen "What you learned" follows');
  const youCan = await page.locator('.takeaways li').count();
  check(youCan >= 2 && youCan <= 3, `2–3 "You can now" lines (${youCan})`);
  check(/Next step: (see these ideas at work in Red Hat AI|try the open source AI projects)/.test(await page.locator('.end').textContent()), 'the end screen names the next step');

  check(errors.length === 0, `no page errors (${errors.slice(0, 3).join(' | ')})`);
  await browser.close();
  done();
})().catch((e) => { console.error(e); process.exit(1); });
