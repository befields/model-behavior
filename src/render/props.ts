import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { std, glow, shadowAll, type SharedMaterials } from './materials';
import type { Textures } from './textures';

/** Deploy gate (locked: five red bars). Faces +z (into the room) when on the north wall. */
export function buildGate(m: SharedMaterials) {
  const gate = new THREE.Group();
  const pillar = new RoundedBoxGeometry(0.28, 1.7, 0.5, 3, 0.08);
  const p1 = new THREE.Mesh(pillar, m.wall); p1.position.set(-0.6, 0.85, 0); gate.add(p1);
  const p2 = p1.clone(); p2.position.x = 0.6; gate.add(p2);
  const lintel = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.3, 0.55, 3, 0.08), m.wall); lintel.position.set(0, 1.75, 0); gate.add(lintel);
  const lintelGlow = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, 0.04), m.red); lintelGlow.position.set(0, 1.75, 0.29); gate.add(lintelGlow);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.55, 0.08), std('#0d1420', { metalness: 0.7, roughness: 0.3 })); panel.position.set(0, 0.8, 0); gate.add(panel);
  const bars: THREE.Mesh[] = [];
  const barMat = glow('#ff3b3b', 2.2);
  for (let i = 0; i < 5; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.045, 0.05), barMat); bar.position.set(0, 0.25 + i * 0.3, 0.06); gate.add(bar); bars.push(bar);
  }
  shadowAll(gate);
  const light = new THREE.PointLight('#ff3030', 6, 4, 2); light.position.set(0, 1.2, 0.7); gate.add(light);
  return { root: gate, bars, barMat, light };
}

/** Pipeline vault (chest, locked). */
export function buildVault() {
  const vault = new THREE.Group();
  const vbase = new THREE.Mesh(new RoundedBoxGeometry(0.98, 0.56, 0.74, 4, 0.08), std('#3a4458', { metalness: 0.75, roughness: 0.3 })); vbase.position.y = 0.3; vault.add(vbase);
  const lid = new THREE.Mesh(new RoundedBoxGeometry(1.04, 0.24, 0.8, 4, 0.1), std('#c8102e', { metalness: 0.5, roughness: 0.35 })); lid.position.y = 0.66; vault.add(lid);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.04, 0.82), glow('#ffcc4d', 1.8)); trim.position.y = 0.55; vault.add(trim);
  const lockPlate = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.26, 0.06, 3, 0.03), glow('#ffcc4d', 1.5)); lockPlate.position.set(0, 0.42, 0.39); vault.add(lockPlate);
  const lockHole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.07, 12), std('#2a1a00')); lockHole.rotation.x = Math.PI / 2; lockHole.position.set(0, 0.42, 0.42); vault.add(lockHole);
  shadowAll(vault);
  return { root: vault, lid };
}

/** Pushable config block with the { } glyph on top. */
export function makeConfigBlockFactory(tex: Textures) {
  const side = std('#18a99b', { metalness: 0.3, roughness: 0.3, emissive: '#0b5c55', emissiveIntensity: 0.4 });
  const top = new THREE.MeshStandardMaterial({ map: tex.glyphTex, emissive: '#ffffff', emissiveMap: tex.glyphTex, emissiveIntensity: 0.9, roughness: 0.3 });
  const geo = new RoundedBoxGeometry(0.86, 0.86, 0.86, 4, 0.12);
  const topGeo = new THREE.PlaneGeometry(0.66, 0.66);
  return () => {
    const root = new THREE.Group();
    const b = new THREE.Mesh(geo, side); b.position.y = 0.43; b.castShadow = b.receiveShadow = true; root.add(b);
    const t = new THREE.Mesh(topGeo, top); t.rotation.x = -Math.PI / 2; t.position.y = 0.865; root.add(t);
    return root;
  };
}

/** Commit: white hex ring with a glowing red core, floating above its tile. */
export function buildCommit() {
  const root = new THREE.Group();
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.1, 6), std('#f4f6f8', { metalness: 0.8, roughness: 0.2 }));
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.12, 6), glow('#ff2a2a', 2.6));
  ring.rotation.x = core.rotation.x = Math.PI / 2;
  g.add(ring, core);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 12), glow('#ffffff', 3)); dot.position.z = 0.07; g.add(dot);
  g.position.y = 0.55; g.rotation.y = 0.35; g.rotation.x = -0.35;
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  root.add(g);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.22, 24), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.35 }));
  disc.rotation.x = -Math.PI / 2; disc.position.y = 0.015; root.add(disc);
  const light = new THREE.PointLight('#ff3a3a', 2.2, 2.2, 2); light.position.y = 0.7; root.add(light);
  return { root, gem: g, light };
}

/** Small server rack (in-room obstacle). */
export function makeMiniRackFactory(tex: Textures) {
  const mat = std('#ffffff', { map: tex.rackTex, emissive: '#ffffff', emissiveMap: tex.rackEmis, emissiveIntensity: 1.8, metalness: 0.5, roughness: 0.45 });
  const geo = new RoundedBoxGeometry(0.82, 1.05, 0.82, 3, 0.07);
  return () => { const m = new THREE.Mesh(geo, mat); m.position.y = 0.525; m.castShadow = m.receiveShadow = true; const r = new THREE.Group(); r.add(m); return r; };
}
