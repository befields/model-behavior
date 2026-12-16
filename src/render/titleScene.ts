import * as THREE from 'three';
import { std, glow, sharedMaterials } from './materials';
import { makeTextures } from './textures';
import { addLights } from './lights';
import { addEnvironment } from './environment';
import { buildHatbot } from './hatbot';
import { buildCommit } from './props';
import type { View } from './stage';

/** Title screen: Hatbot hovering on a glowing hex pad, commits orbiting, server racks behind. */
export function buildTitleView(opts: { reducedMotion: boolean }): View & { dispose(): void } {
  const scene = new THREE.Scene();
  const tex = makeTextures(7);
  const m = sharedMaterials();
  addLights(scene, 1024);
  addEnvironment(scene, tex, m, { backGuide: false }); // the back neon line would cut through the title
  const fill = new THREE.SpotLight('#ffffff', 18, 14, 0.5, 0.6, 1.6);
  fill.position.set(1.5, 4, 6); fill.target.position.set(0, 1, 0); scene.add(fill, fill.target);

  // floor grid under the pad
  const grid = new THREE.Mesh(new THREE.PlaneGeometry(13, 13), std('#ffffff', { map: tex.floorTex, emissive: '#ffffff', emissiveMap: tex.floorEmis, emissiveIntensity: 0.6, roughness: 0.35, metalness: 0.35 }));
  tex.floorTex.repeat.set(13, 13); tex.floorEmis.repeat.set(13, 13);
  grid.rotation.x = -Math.PI / 2; grid.position.y = -0.62; grid.receiveShadow = true; scene.add(grid);

  // hex pad
  const pad = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 0.32, 6), std('#2b3445', { metalness: 0.55, roughness: 0.38 }));
  top.position.y = -0.16; top.receiveShadow = true; top.castShadow = true; pad.add(top);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.17, 0.025, 8, 6), glow('#29c8ff', 1.8));
  ring.rotation.x = Math.PI / 2; ring.rotation.z = Math.PI / 6; ring.position.y = 0.005; pad.add(ring);
  const redRing = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.02, 8, 6), glow('#ff1a1a', 2));
  redRing.rotation.x = Math.PI / 2; redRing.rotation.z = Math.PI / 6; redRing.position.y = -0.31; pad.add(redRing);
  scene.add(pad);

  const hb = buildHatbot();
  scene.add(hb.root);

  const commits = [0, 1, 2, 3].map(() => { const c = buildCommit(); c.root.remove(c.root.children[1]); scene.add(c.root); return c; });

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 200);
  const amount = opts.reducedMotion ? 0.25 : 1;

  return {
    scene, camera,
    layout(w, h) {
      const aspect = w / h;
      camera.aspect = aspect;
      // Hatbot (about 2.2 units tall) fills ~36% of the height in landscape; in portrait the
      // width decides, keeping the orbit (diameter ~3.6) inside ~80% of the width.
      const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const byHeight = 2.4 / (0.32 * 2 * tan);
      const byWidth = 3.8 / (0.8 * 2 * tan * aspect);
      const d = Math.max(byHeight, byWidth);
      // look a little above Hatbot so he sits below the title text
      camera.position.set(0, 1.1 + d * 0.12, d);
      camera.lookAt(0, 1.1 + d * 0.035, 0);
      camera.updateProjectionMatrix();
    },
    update(t) {
      const a = amount;
      hb.animate(t, a);
      hb.root.position.y = 0.18 + Math.sin(t * 1.6) * 0.08 * a;
      hb.root.rotation.y = Math.sin(t * 0.5) * 0.35 * a;
      // hat tip every 6 s
      const k = (t % 6) / 6;
      if (a > 0 && k > 0.82) {
        const s = Math.sin(((k - 0.82) / 0.18) * Math.PI);
        hb.hat.position.y = 1.35 + s * 0.22; hb.hat.rotation.z = -0.12 + s * 0.35;
      }
      commits.forEach((c, i) => {
        const ang = t * 0.6 * a + (i * Math.PI) / 2;
        c.root.position.set(Math.cos(ang) * 1.8, 0.55 + Math.sin(t * 1.4 + i) * 0.12 * a, Math.sin(ang) * 1.8);
        c.gem.rotation.y = t * 1.2 * a + i;
      });
      ring.rotation.z = Math.PI / 6 + t * 0.2 * a;
    },
    dispose() { /* single title scene; kept for reuse */ },
  };
}
