import * as THREE from 'three';
import { std, type SharedMaterials } from './materials';
import type { Textures } from './textures';

/** Space backdrop, fog, green-LED server rack walls, the dark outer floor and red neon guides. */
export function addEnvironment(scene: THREE.Scene, tex: Textures, m: SharedMaterials, opts: { backGuide?: boolean; bg?: string; fog?: number } = {}) {
  scene.background = new THREE.Color(opts.bg ?? '#060a12');
  scene.fog = new THREE.FogExp2(opts.bg ?? '#060a12', opts.fog ?? 0.028);
  const bigRack = new THREE.BoxGeometry(1.5, 4.5, 1.4);
  const rackMat = std('#ffffff', { map: tex.rackTex, emissive: '#ffffff', emissiveMap: tex.rackEmis, emissiveIntensity: 2.2, metalness: 0.5, roughness: 0.5 });
  const racks = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    for (const side of [-1, 1]) {
      const r = new THREE.Mesh(bigRack, rackMat);
      r.position.set(side * (10 + (i % 2) * 0.2), 2.25, -12 + i * 1.6); r.rotation.y = side * -0.05; racks.add(r);
    }
    const back = new THREE.Mesh(bigRack, rackMat); back.position.set(-9.5 + i * 1.75, 2.25, -11.5); racks.add(back);
  }
  scene.add(racks);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), std('#0a0f17', { roughness: 0.6, metalness: 0.4 }));
  outer.rotation.x = -Math.PI / 2; outer.position.y = -1.25; outer.receiveShadow = true; scene.add(outer);
  const guide = (geo: THREE.BufferGeometry, x: number, y: number, z: number) => { const g = new THREE.Mesh(geo, m.red); g.position.set(x, y, z); scene.add(g); };
  guide(new THREE.BoxGeometry(0.05, 0.05, 30), -8.2, -1.2, -3);
  guide(new THREE.BoxGeometry(0.05, 0.05, 30), 8.2, -1.2, -3);
  if (opts.backGuide !== false) guide(new THREE.BoxGeometry(17, 0.05, 0.05), 0, 3.6, -11.0);
  return { racks, rackMat };
}
