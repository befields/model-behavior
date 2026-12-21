// The learning standard in the built game: the why card after a refusal (held, no life lost, the trap
// stays for a second try), a missed question comes back, and losing on purpose in the first room still
// ends on a teaching screen. Runs on both editions (the general edition shows no Red Hat product names).
const { GAME_URL, launch, waitFrames, check, done } = require('./lib.cjs');

async function room1(page) {
  await page.goto(GAME_URL, { timeout: 120000 }); // a second page in the same browser can take over 30 s to load on a busy CI runner
  await waitFrames(page, 3);
  // on a slow runner the title can miss an Enter pressed while it's still settling: press again, up to three times
  for (let i = 0; ; i++) {
    await page.keyboard.press('Enter');
    try { await page.waitForFunction(() => __sns.screen === 'room', null, { timeout: 10000 }); break; } catch (e) { if (i === 2) throw e; }
  }
  await page.waitForTimeout(900);
  await page.keyboard.press('Enter'); // floor card
  await page.waitForFunction(() => __sns.phase === 'play', null, { timeout: 5000 });
}
const S = (page) => page.evaluate(() => ({ phase: __sns.phase, state: __sns.state, run: __sns.run, ev: __sns.evidence, screen: __sns.screen }));

(async () => {
  const browser = await launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await room1(page);
  let s = await S(page);
  const id = await page.evaluate(() => __sns.rooms().booth[0]);
  check(s.ev && s.ev.tamperedCells.length >= 1, `booth room 1 (${id}) has a false data card (${s.ev && s.ev.tampered.join(',')})`);
  const one = (x) => x.replace(/\n/g, ' ');
  const hud = await page.evaluate(() => document.querySelector('.hud-tr .hud-count')?.textContent || '');
  check(/^0\/\d+$/.test(hud) && !/\d{3}/.test(await page.evaluate(() => document.querySelector('.hud-tr')?.textContent || '')), `the HUD counts data cards and shows no codes ("${hud}")`);

  // walk onto the false data card (booth room 1: Hatbot at 5,10, false card at 6,9)
  const t = s.ev.tamperedCells[0], tc = t % 11, tr = Math.floor(t / 11);
  const route = 'N'.repeat(s.state.hr - tr) + (tc > s.state.hc ? 'E' : 'W').repeat(Math.abs(tc - s.state.hc));
  const lives0 = s.run.lives;
  await page.evaluate((r) => __sns.feed(r), route);
  await page.waitForFunction(() => !!document.querySelector('.why-card'), null, { timeout: 15000 }).catch(() => {});
  const why = await page.evaluate(() => document.querySelector('.why-card')?.textContent || '');
  check(/Stopped: that card is false/.test(why) && /model/.test(why), `a refusal shows a why card in plain words ("${why.slice(0, 90)}…")`);
  check(await page.locator('.why-card .compare.bad .compare-value').textContent() === one(s.ev.tampered[0]), 'the why card shows what the false card says');
  await page.waitForTimeout(5200);
  s = await S(page);
  check(s.phase === 'lesson' && (await page.locator('.why-card').count()) === 1, 'the why card is still up after 5 s (play paused)');
  const under = await page.evaluate(() => __sns.labels);
  check(under && under.all > 0 && under.shown === 0, `board labels are hidden under the why card (${JSON.stringify(under)})`);
  check(s.run.misses.some((m) => m.key === 'room:tampered-commit'), 'the refusal is recorded as a miss');
  await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  s = await S(page);
  check(s.phase === 'play' && s.state.status === 'play' && s.run.lives === lives0, `play resumes one step back, no life lost (lives ${s.run.lives})`);
  check(s.ev.tamperedCells.includes(t), 'the false card is still there: the same check comes back');
  const back = await page.evaluate(() => __sns.labels);
  check(back && back.all > 0 && back.shown === back.all, `board labels show again once play resumes (${JSON.stringify(back)})`);
  // the HUD fills this line on its next frame; on a slow software-rendered CI runner that can take a moment
  await page.waitForFunction(() => (document.querySelector('.hud-near')?.textContent || '') !== '', null, { timeout: 15000 }).catch(() => {});
  const near = await page.evaluate(() => document.querySelector('.hud-near')?.textContent || '');
  check(near === `Next to you: “${one(s.ev.tampered[0])}”`, `the HUD reads out the card next to Hatbot ("${near}")`);

  // a missed question comes back at the next check
  await page.evaluate(() => __sns.review(1));
  await page.waitForTimeout(900); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
  const q1 = await page.evaluate(() => document.querySelector('.q-text')?.textContent || '');
  // pick a wrong option: the buttons' text is "n. option"
  const wrongIdx = await page.evaluate(() => [...document.querySelectorAll('.q-opt')].findIndex((b) => !/examples an AI model learns from|repeats those mistakes/.test(b.textContent)));
  await page.keyboard.press(String(wrongIdx + 1)); await page.waitForTimeout(800);
  const fb = await page.evaluate(() => document.querySelector('.q-feedback')?.textContent || '');
  check(/Not quite/.test(fb) && /comes back/.test(fb), 'a wrong answer shows the right one, why, and that it comes back');
  await page.keyboard.press('Enter'); await page.waitForTimeout(800);
  s = await S(page);
  check(s.run.retry.length === 1, `the missed question is queued (${s.run.retry.join(',')})`);
  await page.evaluate(() => __sns.review(2));
  await page.waitForTimeout(900); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
  const label = await page.evaluate(() => document.querySelector('.question .hud-label')?.textContent || '');
  const q2 = await page.evaluate(() => document.querySelector('.q-text')?.textContent || '');
  check(label === 'Second try' && q2 === q1, `it comes back first at the next check ("${label}": ${q2.slice(0, 50)})`);

  // lose on purpose in the first room: the end screen still teaches
  await page.close(); // the first page's game would keep rendering and slow the next one down
  const p2 = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await room1(p2);
  for (let i = 0; i < 3; i++) {
    await p2.evaluate(() => __sns.feed('NNNNN')); // into the Watcher Eye's line of sight
    await p2.waitForFunction(() => !!document.querySelector('.why-card'), null, { timeout: 15000 }).catch(() => {});
    const w = await p2.evaluate(() => document.querySelector('.why-card')?.textContent || '');
    if (i === 0) check(/Watcher Eye/.test(w), `getting caught explains what happened ("${w.slice(0, 60)}…")`);
    await p2.waitForTimeout(1000); await p2.keyboard.press('Enter'); await p2.waitForTimeout(500);
  }
  for (let i = 0; i < 6 && !(await p2.locator('.end').count()); i++) {
    if (await p2.locator('.name-entry').count()) await p2.keyboard.press('Escape'); else await p2.keyboard.press('Enter');
    await p2.waitForTimeout(500);
  }
  const open = process.env.SNS_EDITION === 'open';
  const end = await p2.evaluate(() => document.querySelector('.end')?.textContent || '');
  check(/Game over/.test(end) && /You can now/.test(end) && /training data/.test(end), 'after a loss the end screen says what you can now do');
  check(/Next step/.test(end) && (open ? /open source AI/ : /Red Hat AI/).test(end) && /docs/.test(end), 'and names the next step and the docs');
  check(!open || !/Red Hat/.test(end), 'the general edition names no Red Hat product');
  // data saved under the game's old name (Signed & Sealed, prefix "sns.") is copied to "mb." once
  const p3 = await browser.newPage();
  await p3.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('sns.settings', '{"eventId":"OLDSAVE"}'); sessionStorage.setItem('seeded', '1'); } });
  await p3.goto(GAME_URL, { timeout: 120000 }); await p3.waitForTimeout(800);
  const moved = await p3.evaluate(() => localStorage.getItem('mb.settings') || '');
  check(/OLDSAVE/.test(moved), `old saved data is copied to the new name (${moved.slice(0, 40)})`);
  await browser.close();
  done();
})().catch((e) => { console.error(e); process.exit(1); });
