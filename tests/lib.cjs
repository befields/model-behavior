// Shared helpers for the headless checks (Playwright + headless Chromium, software WebGL).
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const GAME = path.join(ROOT, process.env.SNS_EDITION === 'open' ? 'signed-and-sealed-open.html' : 'signed-and-sealed.html');
const GAME_URL = `file://${GAME}`;
const SHOTS = path.join(ROOT, 'shots');

// Every uncaught error on any page of any context fails the group in done(), on top of the
// per-test checks, so a page a test opens without its own listener is covered too.
const pageErrors = [];
const watched = new WeakSet();
function watch(context) {
  if (!watched.has(context)) { watched.add(context); context.on('weberror', (e) => pageErrors.push(String(e.error()))); }
  return context;
}

// CHROME_PATH: use an installed Chrome (as in CI) instead of Playwright's downloaded Chromium.
async function launch() {
  if (!fs.existsSync(GAME)) throw new Error('signed-and-sealed.html missing: run npm run build first');
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROME_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-vsync'],
  });
  const newContext = browser.newContext.bind(browser), newPage = browser.newPage.bind(browser);
  browser.newContext = async (o) => watch(await newContext(o));
  browser.newPage = async (o) => { const page = await newPage(o); watch(page.context()); return page; };
  return browser;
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
  check(pageErrors.length === 0, `no uncaught errors on any page${pageErrors.length ? `: ${pageErrors.slice(0, 3).join(' | ')}` : ''}`);
  if (failures) { console.log(`${failures} check(s) failed`); process.exitCode = 1; } else console.log('all checks passed');
}

module.exports = { ROOT, GAME, GAME_URL, SHOTS, launch, waitFrames, check, done };
