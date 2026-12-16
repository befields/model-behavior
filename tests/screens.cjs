// One screenshot per floor (room 1 of each floor, plus the final room) at 1600×900 with the HUD,
// saved to docs/screens/ for review. Run after npm run build: node tests/screens.cjs
const { ROOT, GAME_URL, launch, waitFrames } = require('./lib.cjs');
const fs = require('fs');
const path = require('path');

(async () => {
  const browser = await launch();
  const dir = path.join(ROOT, 'docs/screens'); fs.mkdirSync(dir, { recursive: true });
  const page0 = await browser.newPage();
  await page0.goto(GAME_URL); await waitFrames(page0, 2);
  const rooms = await page0.evaluate(() => __sns.rooms().full);
  await page0.close();
  const picks = [];
  for (let f = 1; f <= 6; f++) { const id = rooms.find((r) => r.startsWith(f === 6 ? 'final' : `f${f}-`)); if (id) picks.push([f, id]); }
  for (const [f, id] of picks) {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    await page.goto(`${GAME_URL}#room=${id}&intro=0`);
    await waitFrames(page, 4, 120000);
    const n = await page.evaluate(() => __sns.frames);
    await waitFrames(page, n + 12, 120000); // let the camera and juice settle
    const file = path.join(dir, `${f === 6 ? 'final' : `floor-${f}`}.jpg`);
    await page.screenshot({ path: file, type: 'jpeg', quality: 85, timeout: 240000 });
    console.log(`saved ${path.relative(ROOT, file)} (${id})`);
    await page.close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
