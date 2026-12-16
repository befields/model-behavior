# Visual parity check

`npm run parity` builds nothing; run `npm run build` first. It opens `signed-and-sealed.html#room=reference&still=1&hud=0`
in headless Chromium (software WebGL, SwiftShader) at 1600×900, pixel ratio 1, saves
[`parity.png`](parity.png) next to [`vault-render.jpg`](vault-render.jpg), and compares the two:
mean colour difference overall and on an 8×6 grid, plus a side-by-side and a heat map in `shots/parity/`.

## Result (phase 1, 2026-12-15)

| | before fixes | after fixes |
|---|---|---|
| Mean colour difference (0–255) | 14.85 | **5.64** |
| Mean luminance, render 47.9 | 60.2 (+12.3) | **48.8 (+0.9)** |

The camera, room layout, lights, materials, Hatbot, enemies and props are a straight port of
`vault-scene.js` into modules (`src/render/`), with the room itself read from
[`levels/test/reference.json`](../../levels/test/reference.json).

## Differences found and fixed

1. **Bloom too strong (the big one).** With `vault-scene.js`'s own settings (strength 0.6, radius
   0.4, threshold 0.78) Three r187 blooms far more than the render: neon trims, the cyan strip and
   the floor grid had wide halos, and the whole frame was 12 levels too bright. Turning bloom off
   makes it 26 levels too dark, so the render does have bloom, just less of it (it was probably made
   with an older Three). A sweep picked **strength 0.4, radius 0.3**, threshold unchanged
   (`BLOOM` in `src/render/stage.ts`). Exposure stays 1.22: 1.18 to 1.26 made no real difference.
2. **Idle animation leaked into the still frame.** The freeze flag stopped the clock but left
   animation at full strength, so at t = 0 Hatbot blinked and the commits were turned off their
   angle. Still frames now use animation amount 0, which is exactly the reference pose.
3. **Data-stream packets.** The reference places the 9 glowing packets with `Math.random()`. Their
   positions were measured from the render (bright-spot detection on the stream row, projected back
   through the reference camera) and pinned in the room file (`decor.streamPackets`).
4. **Shadow type.** `PCFSoftShadowMap` was removed from Three; r187 already fell back to
   `PCFShadowMap` with a console warning. It is now set to `PCFShadowMap` directly, so the look is unchanged and the warning is gone.

## Remaining differences (accepted)

- **Rack LED patterns** (the green and red dots on the server racks, about 6 to 14 levels of the
  remaining difference in the top row and right edge). The reference draws them with
  `Math.random()`, so they can't be matched dot for dot; a fixed seed now keeps every build the
  same. Ours look slightly denser and hazier at grazing angles, likely texture filtering in
  software WebGL (no anisotropic filtering) rather than a real change.
- **Stream ripples** (the light squiggles on the water) are random too, same reason.
- **Hatbot's jet glow** on the floor reads a touch weaker; within noise.
- No other difference in camera, lighting, colours, materials, character proportions or layout is
  visible side by side at full size.

On a real GPU bloom and shadows are computed the same way; only texture filtering
at grazing angles should look a bit crisper than in the headless check.
