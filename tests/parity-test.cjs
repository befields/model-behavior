// VISUAL PARITY CHECK: screenshot the reference room at 1600x900 to docs/reference/parity.png and
// compare it with docs/reference/vault-render.jpg (mean colour difference overall and per region,
// plus a side-by-side and a heat map in shots/parity/).
const path = require('path');
const fs = require('fs');
const { ROOT, GAME_URL, SHOTS, launch, waitFrames, check, done } = require('./lib.cjs');

(async () => {
  const browser = await launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${GAME_URL}#room=reference&still=1&hud=0`);
  await waitFrames(page, 6);
  const out = path.join(ROOT, 'docs/reference/parity.png');
  await page.screenshot({ path: out });
  check(errors.length === 0, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);

  // compare in a blank page with two canvases
  const dir = path.join(SHOTS, 'parity'); fs.mkdirSync(dir, { recursive: true });
  const ref = fs.readFileSync(path.join(ROOT, 'docs/reference/vault-render.jpg')).toString('base64');
  const got = fs.readFileSync(out).toString('base64');
  const cmp = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  const res = await cmp.evaluate(async ({ ref, got }) => {
    const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = src; });
    const [a, b] = await Promise.all([load(`data:image/jpeg;base64,${ref}`), load(`data:image/png;base64,${got}`)]);
    const W = 1600, H = 900;
    const px = (img) => { const c = new OffscreenCanvas(W, H); const g = c.getContext('2d'); g.drawImage(img, 0, 0, W, H); return g.getImageData(0, 0, W, H).data; };
    const A = px(a), B = px(b);
    const GX = 8, GY = 6, cells = Array.from({ length: GX * GY }, () => ({ d: 0, la: 0, lb: 0, n: 0 }));
    const heat = new OffscreenCanvas(W, H), hg = heat.getContext('2d'), hd = hg.createImageData(W, H);
    let tot = 0, la = 0, lb = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const d = (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2])) / 3;
      const lumA = 0.2126 * A[i] + 0.7152 * A[i + 1] + 0.0722 * A[i + 2], lumB = 0.2126 * B[i] + 0.7152 * B[i + 1] + 0.0722 * B[i + 2];
      tot += d; la += lumA; lb += lumB;
      const c = cells[Math.floor((y * GY) / H) * GX + Math.floor((x * GX) / W)]; c.d += d; c.la += lumA; c.lb += lumB; c.n++;
      const v = Math.min(255, d * 3); hd.data[i] = v; hd.data[i + 1] = v * 0.3; hd.data[i + 2] = 0; hd.data[i + 3] = 255;
    }
    hg.putImageData(hd, 0, 0);
    const side = new OffscreenCanvas(W, H / 2), sg = side.getContext('2d'); sg.drawImage(a, 0, 0, W / 2, H / 2); sg.drawImage(b, W / 2, 0, W / 2, H / 2);
    const toUrl = async (c) => { const blob = await c.convertToBlob({ type: 'image/jpeg', quality: 0.85 }); const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (const x of buf) s += String.fromCharCode(x); return btoa(s); };
    const N = W * H;
    return {
      mean: tot / N, lumRef: la / N, lumGot: lb / N,
      grid: cells.map((c) => ({ d: +(c.d / c.n).toFixed(1), dl: +((c.lb - c.la) / c.n).toFixed(1) })),
      heat: await toUrl(heat), side: await toUrl(side),
    };
  }, { ref, got });
  fs.writeFileSync(path.join(dir, 'heat.jpg'), Buffer.from(res.heat, 'base64'));
  fs.writeFileSync(path.join(dir, 'side-by-side.jpg'), Buffer.from(res.side, 'base64'));
  console.log(`mean abs colour difference: ${res.mean.toFixed(2)} / 255`);
  console.log(`mean luminance: reference ${res.lumRef.toFixed(1)}, parity ${res.lumGot.toFixed(1)}`);
  console.log('per-region difference (8x6 grid, d = mean abs diff, dl = luminance parity minus reference):');
  for (let r = 0; r < 6; r++) console.log('  ' + res.grid.slice(r * 8, r * 8 + 8).map((c) => `${String(c.d).padStart(5)}/${String(c.dl).padStart(6)}`).join(' '));
  check(res.mean < 20, `mean difference under 20 (${res.mean.toFixed(2)})`);
  check(Math.abs(res.lumRef - res.lumGot) < 6, `overall brightness within 6 levels (${(res.lumGot - res.lumRef).toFixed(1)})`);
  await browser.close();
  done();
})().catch((e) => { console.error(e); process.exit(1); });
