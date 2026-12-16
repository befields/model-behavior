// Shared helpers for the headless checks (Playwright + headless Chromium, software WebGL).
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const GAME = path.join(ROOT, 'signed-and-sealed.html');
const GAME_URL = `file://${GAME}`;
const SHOTS = path.join(ROOT, 'shots');

async function launch() {
  if (!fs.existsSync(GAME)) throw new Error('signed-and-sealed.html missing: run npm run build first');
  return chromium.launch({
    headless: true,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-vsync'],
  });
}

/** Wait until the game has drawn at least `n` frames. */
async function waitFrames(page, n = 4, timeout = 60000) {
  await page.waitForFunction((k) => window.__sns && window.__sns.frames >= k, n, { timeout, polling: 100 });
}

let failures = 0;
function check(ok, msg) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`);
  if (!ok) failures++;
}
function done() {
  if (failures) { console.log(`${failures} check(s) failed`); process.exitCode = 1; } else console.log('all checks passed');
}

module.exports = { ROOT, GAME, GAME_URL, SHOTS, launch, waitFrames, check, done };
