// Responsive checks at the spec's sizes, title and room screens: no scrollbars, canvas fills the
// viewport with DPR capped at 2, UI inside the viewport, text >= 14 px, touch targets >= 44 px,
// logo >= 24 px with clear space, whole board visible. Screenshots go to shots/sizes/.
const path = require('path');
const fs = require('fs');
const { GAME_URL, SHOTS, launch, waitFrames, check, done } = require('./lib.cjs');

const ALL = {
  a: [
    { w: 3840, h: 2160, dpr: 1, name: '4K booth TV' },
    { w: 390, h: 844, dpr: 3, mobile: true, name: 'phone portrait' },
    { w: 1366, h: 768, dpr: 1, name: 'laptop' },
  ],
  b: [
    { w: 1920, h: 1080, dpr: 1, name: 'full HD' },
    { w: 1024, h: 1366, dpr: 2, mobile: true, name: 'tablet portrait' },
    { w: 1366, h: 1024, dpr: 2, mobile: true, name: 'tablet landscape' },
    { w: 844, h: 390, dpr: 3, mobile: true, name: 'phone landscape' },
  ],
};
const sizes = ALL[process.argv[2]] || [...ALL.a, ...ALL.b];

async function layoutChecks(page, label) {
  const r = await page.evaluate(() => {
    const W = innerWidth, H = innerHeight, out = { problems: [] };
    const de = document.documentElement;
    if (de.scrollWidth > W || de.scrollHeight > H) out.problems.push(`scrollable ${de.scrollWidth}x${de.scrollHeight}`);
    const cv = document.getElementById('stage').getBoundingClientRect();
    if (Math.round(cv.width) !== W || Math.round(cv.height) !== H) out.problems.push(`canvas ${cv.width}x${cv.height}`);
    const c = document.getElementById('stage');
    const pr = Math.min(devicePixelRatio, 2);
    if (Math.abs(c.width - Math.round(W * pr)) > 1 || Math.abs(c.height - Math.round(H * pr)) > 1) out.problems.push(`backing ${c.width}x${c.height}, want ${W * pr}x${H * pr}`);
    const ui = document.getElementById('ui');
    const els = [...ui.querySelectorAll('*')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
    for (const e of els) {
      const b = e.getBoundingClientRect();
      if (b.left < -0.5 || b.top < -0.5 || b.right > W + 0.5 || b.bottom > H + 0.5) out.problems.push(`${e.className || e.tagName} outside viewport (${Math.round(b.left)},${Math.round(b.top)},${Math.round(b.right)},${Math.round(b.bottom)})`);
      const hasText = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (hasText && parseFloat(getComputedStyle(e).fontSize) < 14) out.problems.push(`${e.className} text ${getComputedStyle(e).fontSize}`);
      if (e.tagName === 'BUTTON' && (b.width < 44 || b.height < 44)) out.problems.push(`${e.className} target ${Math.round(b.width)}x${Math.round(b.height)}`);
      if (hasText && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).textOverflow !== 'ellipsis') out.problems.push(`${e.className} text clipped`);
    }
    const logo = ui.querySelector('.logo');
    if (logo) {
      const img = logo.querySelector('img').getBoundingClientRect(), wrap = logo.getBoundingClientRect();
      out.logo = `${Math.round(img.width)}x${Math.round(img.height)}`;
      if (img.height < 24) out.problems.push(`logo ${img.height}px tall`);
      const clear = Math.min(img.left - wrap.left, wrap.right - img.right, img.top - wrap.top, wrap.bottom - img.bottom);
      if (clear < img.height - 0.5) out.problems.push(`logo clear space ${clear} < ${img.height}`);
      for (const e of els) {
        if (logo.contains(e) || e.contains(logo)) continue;
        const b = e.getBoundingClientRect();
        if (b.width >= W - 1 && b.height >= H - 1) continue; // full-screen layout layers, not content
        if (b.left < wrap.right && b.right > wrap.left && b.top < wrap.bottom && b.bottom > wrap.top) out.problems.push(`${e.className || e.tagName} inside the logo clear space`);
      }
    }
    out.overflow = window.__sns.boardOverflow();
    return out;
  });
  check(r.problems.length === 0, `${label}: layout ok (logo ${r.logo})${r.problems.length ? `: ${r.problems.join('; ')}` : ''}`);
  return r;
}

(async () => {
  const browser = await launch();
  const dir = path.join(SHOTS, 'sizes'); fs.mkdirSync(dir, { recursive: true });
  for (const s of sizes) {
    const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.dpr, isMobile: !!s.mobile, hasTouch: !!s.mobile });
    const page = await ctx.newPage();
    const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
    const tag = `${s.w}x${s.h}`;
    await page.goto(GAME_URL);
    await waitFrames(page, 4, 120000);
    await page.waitForTimeout(300);
    await layoutChecks(page, `${tag} ${s.name} title`);
    await page.screenshot({ path: path.join(dir, `${tag}-title.png`), timeout: 240000 });
    // a slow 4K screenshot can outlast the 45 s title idle timer; attract mode is correct then,
    // and any key returns to the title, so press Enter until the run starts
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Enter');
      const ok = await page.waitForFunction(() => window.__sns.screen === 'room' || window.__sns.screen === 'title', null, { timeout: 60000 }).then(() => true, () => false);
      if (ok && await page.evaluate(() => window.__sns.screen === 'room')) break;
      await page.waitForTimeout(500);
    }
    await page.waitForFunction(() => window.__sns.screen === 'room', null, { timeout: 180000 }).catch(async (e) => {
      const st = await page.evaluate(() => ({ screen: window.__sns.screen, phase: window.__sns.phase, frames: window.__sns.frames })).catch(() => null);
      throw new Error(`${tag}: room never opened after Enter (${JSON.stringify(st)}): ${e.message}`);
    });
    const f = await page.evaluate(() => window.__sns.frames);
    await waitFrames(page, f + 4, 120000);
    const r = await layoutChecks(page, `${tag} ${s.name} room`);
    check(r.overflow !== null && r.overflow <= 1.0, `${tag} whole board on screen (max |NDC| ${r.overflow && r.overflow.toFixed(3)})`);
    await page.screenshot({ path: path.join(dir, `${tag}-room.png`), timeout: 240000 });
    // resize without restarting: swap orientation, the room must refit
    await page.setViewportSize({ width: s.h, height: s.w });
    const f2 = await page.evaluate(() => window.__sns.frames);
    await waitFrames(page, f2 + 3, 120000);
    const o2 = await page.evaluate(() => ({ o: window.__sns.boardOverflow(), screen: window.__sns.screen }));
    check(o2.screen === 'room' && o2.o <= 1.0, `${tag} rotated to ${s.h}x${s.w}: still in the room, board refit (${o2.o.toFixed(3)})`);
    check(errors.length === 0, `${tag} no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
    await ctx.close();
  }
  await browser.close();
  done();
})().catch((e) => { console.error(e); process.exit(1); });
