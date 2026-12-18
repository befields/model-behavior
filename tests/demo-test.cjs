// Attract (demo) mode: ?demo=1 plays real rooms within a few seconds with the DEMO label, label=0
// hides it, any key or click goes back to the title without starting a run, nothing is saved,
// the sound stays off, 20 s idle on the title starts it, and reduced motion keeps it from starting
// by itself (demo=1 still works).
const { GAME_URL, launch, waitFrames, check, done } = require('./lib.cjs');

const SEED = { 'mb.settings': JSON.stringify({ music: true, sfx: true, eventId: 'demo-check' }), 'mb.example': 'kept' };
const dump = (page) => page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]])); });
const A = (page) => page.evaluate(() => ({ screen: __sns.screen, run: __sns.run, state: __sns.state, attract: __sns.attract }));

async function openPage(browser, query = '', opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...opts });
  const page = await ctx.newPage();
  await page.addInitScript((seed) => { if (!sessionStorage.getItem('seeded')) { for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, SEED);
  await page.goto(`${GAME_URL}${query}`);
  await waitFrames(page, 3);
  return { ctx, page };
}

(async () => {
  const browser = await launch();

  // ---------------------------------------------------------------- ?demo=1
  {
    const { ctx, page } = await openPage(browser, '?demo=1');
    const before = await dump(page);
    await page.waitForFunction(() => __sns.screen === 'demo' && __sns.attract.on, null, { timeout: 15000 });
    let a = await A(page);
    check(a.attract.startedAt >= 1900, `demo=1 shows the title for about 2 s first (demo started at ${Math.round(a.attract.startedAt)} ms)`);
    check(!!a.attract.room && a.attract.loop, `gameplay starts within a few seconds (room ${a.attract.room}, looping)`);
    const m0 = a.state ? a.state.moves : 0;
    await page.waitForFunction((m) => __sns.state && __sns.state.moves > m + 3, m0, { timeout: 20000 }).catch(() => {});
    a = await A(page);
    check(a.state && a.state.moves > m0 + 3, `Hatbot makes real moves (${m0} → ${a.state && a.state.moves})`);
    const tag = await page.evaluate(() => { const e = document.querySelector('.demo-tag'); if (!e) return null; const r = e.getBoundingClientRect(); return { text: e.textContent, shown: !e.hidden && getComputedStyle(e).display !== 'none' && r.width > 0, inside: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, color: getComputedStyle(e).color, bg: getComputedStyle(e).backgroundColor }; });
    check(tag && tag.shown && /DEMO/.test(tag.text) && /press any key/i.test(tag.text), `the DEMO label shows ("${tag && tag.text}")`);
    check(tag && tag.inside, 'the label sits inside the window');
    check(a.attract.label && a.attract.locked && a.attract.muted, 'storage locked and sound off while it plays');
    check(a.run === null, 'the demo is not a run (no score kept)');
    // it moves on to the next room by itself
    const first = a.attract.room;
    await page.waitForFunction((r) => __sns.attract.room && __sns.attract.room !== r, first, { timeout: 90000 }).catch(() => {});
    a = await A(page);
    check(a.attract.on && a.attract.room !== first, `the solver clears ${first} and plays the next room (${a.attract.room})`);
    // Enter would start the Booth Run on the title: during the demo it only ends the demo
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    a = await A(page);
    check(a.screen === 'title' && !a.attract.on, `a key press returns to the title at once (${a.screen})`);
    await page.waitForTimeout(700);
    a = await A(page);
    check(a.screen === 'title' && a.run === null, `that key does not also start a run (${a.screen})`);
    check(!a.attract.label, 'the label is gone on the title');
    await page.waitForTimeout(3000);
    check((await A(page)).screen === 'title', 'after an input the loop stops (still on the title 3 s later)');
    check(await dump(page) === before, 'localStorage is unchanged after the demo');
    await ctx.close();
  }

  // ---------------------------------------------------------------- ?demo=1&label=0, and the hash form
  {
    const { ctx, page } = await openPage(browser, '?demo=1&label=0');
    await page.waitForFunction(() => __sns.screen === 'demo', null, { timeout: 15000 });
    check(await page.locator('.demo-tag').count() === 0, 'label=0 hides the label');
    await ctx.close();
    const h = await openPage(browser, '#demo=1');
    await h.page.waitForFunction(() => __sns.screen === 'demo', null, { timeout: 15000 }).catch(() => {});
    check((await A(h.page)).screen === 'demo', 'the hash form #demo=1 works too');
    await h.ctx.close();
  }

  // ---------------------------------------------------------------- idle on the title
  {
    const { ctx, page } = await openPage(browser);
    const before = await dump(page);
    await page.waitForTimeout(1500);
    check((await A(page)).screen === 'title' && !(await A(page)).attract.locked, 'a normal page stays on the title and is not locked');
    await page.mouse.move(20, 20); await page.mouse.move(40, 30); // a pointer move restarts the idle clock
    await page.evaluate(() => __sns.demoIdle(18500));
    await page.waitForTimeout(400);
    check((await A(page)).screen === 'title', 'not yet after 19 s idle');
    await page.evaluate(() => __sns.demoIdle(2000));
    await page.waitForFunction(() => __sns.screen === 'demo', null, { timeout: 5000 }).catch(() => {});
    let a = await A(page);
    check(a.screen === 'demo' && !a.attract.loop, `20 s idle on the title starts the demo (${a.screen}, not looping)`);
    await page.waitForTimeout(800);
    await page.mouse.click(640, 360);
    await page.waitForTimeout(150);
    a = await A(page);
    check(a.screen === 'title' && !a.attract.on, `a click returns to the title (${a.screen})`);
    await page.waitForTimeout(700);
    a = await A(page);
    check(a.screen === 'title' && a.run === null, 'that click does not also press a title button');
    check(!a.attract.locked && !a.attract.muted, 'storage and sound settings are back after the demo');
    check(await dump(page) === before, 'localStorage is unchanged after an idle demo');
    // a key starts the game as usual once the demo is over
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => __sns.screen === 'room', null, { timeout: 5000 }).catch(() => {});
    check((await A(page)).screen === 'room', 'the next key press starts the Booth Run as usual');
    await ctx.close();
  }

  // ---------------------------------------------------------------- reduced motion
  {
    const { ctx, page } = await openPage(browser, '', { reducedMotion: 'reduce' });
    await page.evaluate(() => __sns.demoIdle(60000));
    await page.waitForTimeout(1200);
    check((await A(page)).screen === 'title', 'with reduced motion the idle demo does not start by itself');
    await ctx.close();
    const r = await openPage(browser, '?demo=1', { reducedMotion: 'reduce' });
    await r.page.waitForFunction(() => __sns.screen === 'demo', null, { timeout: 15000 }).catch(() => {});
    check((await A(r.page)).screen === 'demo', 'demo=1 still works with reduced motion');
    await r.ctx.close();
  }

  await browser.close();
  done();
})().catch((e) => { console.error(e); process.exit(1); });
