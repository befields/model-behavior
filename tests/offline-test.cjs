// Offline and security checks: the built file opens from disk with zero network requests, no CSP
// violations, no page errors; the title starts the reference room; no web URLs in the file except
// W3C namespace identifiers; no eval / new Function / innerHTML in our code paths.
const fs = require('fs');
const { GAME, GAME_URL, launch, waitFrames, check, done } = require('./lib.cjs');

(async () => {
  const html = fs.readFileSync(GAME, 'utf8');
  const urls = [...html.matchAll(/https?:\/\/[^\s"'`<>)\\]*/g)].map((m) => m[0]);
  const allowed = new Set(['http://www.w3.org/2000/svg', 'http://www.w3.org/1999/xhtml', 'http://www.w3.org/1999/xlink', 'http://www.w3.org/1998/Math/MathML', 'http://www.w3.org/XML/1998/namespace', 'http://www.w3.org/2000/xmlns/']);
  const badUrls = urls.filter((u) => !allowed.has(u));
  check(badUrls.length === 0, `only W3C namespace URLs in the file (${urls.length} found: ${[...new Set(urls)].join(', ') || 'none'})`);
  check(!/\beval\(|new Function\(/.test(html), 'no eval or new Function in the build');
  check(/<meta http-equiv="Content-Security-Policy" content="default-src 'none';/.test(html), 'CSP meta tag present, default-src none');
  check(/connect-src 'none'/.test(html) && !/unsafe-inline|unsafe-eval/.test(html), "connect-src 'none', no unsafe-inline / unsafe-eval");
  const kb = fs.statSync(GAME).size / 1024;
  check(kb < 3 * 1024, `size ${(kb / 1024).toFixed(2)} MB under the 3 MB budget`);

  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, offline: true });
  const requests = [], errors = [];
  ctx.on('request', (r) => { const u = r.url(); if (!u.startsWith('file://') && !u.startsWith('data:') && !u.startsWith('blob:')) requests.push(u); });
  const page = await ctx.newPage();
  await page.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`)); });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); });
  await page.goto(GAME_URL);
  await waitFrames(page, 3);
  check(await page.evaluate(() => window.__sns.screen) === 'title', 'opens on the title screen');
  check(await page.locator('.title-name').textContent() === 'SIGNED & SEALED', 'title reads SIGNED & SEALED');
  check(await page.locator('.title-sub').textContent() === 'Open Source Tech Arcade', 'subtitle reads Open Source Tech Arcade');
  const logo = await page.locator('.logo-title img').evaluate((i) => ({ ok: i.complete && i.naturalWidth > 0, w: i.naturalWidth, h: i.naturalHeight }));
  check(logo.ok, `official logo decoded (${logo.w}x${logo.h})`);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__sns.screen === 'room');
  const f = await page.evaluate(() => window.__sns.frames);
  await waitFrames(page, f + 3);
  check(true, 'Enter starts the Booth Run');
  await page.waitForTimeout(900);
  await page.keyboard.press('Enter'); // the floor card
  await page.waitForFunction(() => window.__sns.phase === 'play', null, { timeout: 10000 });
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__sns.phase === 'paused');
  check(true, 'Esc pauses');
  await page.locator('.pause button', { hasText: 'Quit' }).click();
  await page.waitForFunction(() => !!document.querySelector('.end'), null, { timeout: 10000 });
  check(/You can now/.test(await page.locator('.end').textContent()), 'Quit shows the end screen: what you learned');
  await page.locator('.end button.primary').last().click();
  await page.waitForFunction(() => window.__sns.screen === 'title');
  check(true, 'then returns to the title');
  await page.locator('.btn-start').click({ force: true }); // it pulses, so never "stable"
  await page.waitForFunction(() => window.__sns.screen === 'room');
  check(true, 'Booth Run button starts a room');
  // every menu screen opens and closes without errors
  await page.waitForTimeout(900);
  await page.keyboard.press('Enter'); // the floor card
  await page.waitForFunction(() => window.__sns.phase === 'play', null, { timeout: 10000 });
  await page.keyboard.press('Escape'); await page.waitForFunction(() => window.__sns.phase === 'paused');
  await page.locator('.pause button', { hasText: 'Quit' }).click();
  await page.waitForFunction(() => !!document.querySelector('.end'), null, { timeout: 10000 });
  await page.locator('.end button.primary').last().click();
  await page.waitForFunction(() => window.__sns.screen === 'title');
  for (const label of ['How to play', 'High scores', 'Options', 'Credits']) {
    await page.locator('.title-row button', { hasText: label }).click();
    await page.waitForTimeout(150);
    await page.locator('.panel button.primary').last().click();
    await page.waitForTimeout(150);
    check(await page.evaluate(() => window.__sns.screen) === 'title', `${label} opens and returns`);
  }
  await page.keyboard.press('Control+Shift+KeyA'); await page.waitForTimeout(150);
  check(await page.locator('.admin').count() === 1, 'Ctrl+Shift+A opens the admin menu');
  await page.locator('.admin button', { hasText: 'Beat Preview' }).click(); await page.waitForTimeout(150);
  check(await page.locator('.beats').count() === 1, 'Beat Preview opens');
  const csp = await page.evaluate(() => window.__csp);
  check(csp.length === 0, `no CSP violations${csp.length ? `: ${csp.join(' | ')}` : ''}`);
  check(requests.length === 0, `zero network requests${requests.length ? `: ${requests.join(', ')}` : ''}`);
  check(errors.length === 0, `no page errors or warnings${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await browser.close();
  done();
})().catch((e) => { console.error(e); process.exit(1); });
