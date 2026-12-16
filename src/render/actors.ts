// Models added after the reference scene: the remaining enemies, terrain pieces and FX meshes.
// Each enemy has its own silhouette AND colour (colourblind-safe pairs).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { std, glow, shadowAll } from './materials';
import { canvasTex } from './textures';

/** Patrol Daemon: tall lime sentinel with a sweeping yellow visor band (looks along +z). */
export function buildDaemon() {
  const g = new THREE.Group();
  const lime = std('#8fd12a', { roughness: 0.35, metalness: 0.3, emissive: '#2b4a06', emissiveIntensity: 0.5 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.14, 24), std('#20262f', { metalness: 0.7 })); base.position.y = 0.07; g.add(base);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.5, 8, 20), lime); body.position.y = 0.6; g.add(body);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.255, 0.1, 24, 1, true, -0.9, 1.8), glow('#ffe14a', 3)); band.position.y = 0.78; g.add(band);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.25, 8), std('#c8d0d8', { metalness: 0.8 })); ant.position.y = 1.18; g.add(ant);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), glow('#ffe14a', 3)); tip.position.y = 1.31; g.add(tip);
  band.rotation.y = 0; // the open band faces +z
  shadowAll(g);
  return { root: g, tip };
}

/** Legacy Monolith: heavy slate block with an orange eye slit. */
export function buildMonolith() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.88, 0.9, 0.88, 3, 0.06), std('#56636f', { roughness: 0.75, metalness: 0.25 })); body.position.y = 0.45; g.add(body);
  const slit = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.07, 0.02), glow('#ff8a1f', 2.6)); slit.position.set(0, 0.62, 0.445); g.add(slit);
  for (const y of [0.25, 0.4]) { const crack = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.015, 0.02), glow('#ff8a1f', 0.8)); crack.position.set(0, y, 0.445); g.add(crack); }
  shadowAll(g);
  return { root: g };
}

/** Runaway Process: yellow-and-black hazard wheel. */
export function buildRunaway() {
  const g = new THREE.Group();
  const wheel = new THREE.Group();
  const yellow = std('#ffd21f', { roughness: 0.35, metalness: 0.2, emissive: '#4a3a00', emissiveIntensity: 0.5 });
  const black = std('#15171c', { roughness: 0.5 });
  const tire = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.1, 12, 28), black); wheel.add(tire);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 24), yellow); hub.rotation.x = Math.PI / 2; wheel.add(hub);
  for (let i = 0; i < 4; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.18), black); sp.rotation.z = (i * Math.PI) / 4; wheel.add(sp); }
  for (const s of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), glow('#ff3030', 2.5)); eye.position.set(s * 0.08, 0.05, 0.09); wheel.add(eye); }
  wheel.rotation.y = Math.PI / 2; // rolls along +z
  wheel.position.y = 0.42;
  g.add(wheel);
  shadowAll(g);
  return { root: g, wheel };
}

/** Rootkit: low dark dome on spider legs with magenta eyes. */
export function buildRootkit() {
  const g = new THREE.Group();
  const shell = std('#2a1020', { roughness: 0.3, metalness: 0.5, emissive: '#3a0a2a', emissiveIntensity: 0.4 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), shell); dome.position.y = 0.22; dome.scale.set(1.15, 0.8, 1); g.add(dome);
  const belly = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.28, 0.08, 24), std('#16070f')); belly.position.y = 0.2; g.add(belly);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.38, 6), std('#16070f'));
    leg.position.set(Math.cos(a) * 0.36, 0.12, Math.sin(a) * 0.36); leg.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9); g.add(leg);
  }
  for (const s of [-1, 1]) for (const y of [0.32, 0.4]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(y > 0.35 ? 0.035 : 0.05, 12, 8), glow('#ff2fb0', 3)); eye.position.set(s * (y > 0.35 ? 0.06 : 0.11), y, 0.24); g.add(eye);
  }
  shadowAll(g);
  return { root: g };
}

/** Legacy block: a beige old-server box (breakable with the Refactor Hammer). */
export function makeLegacyFactory() {
  const tex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#9c8a64'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#7d6d4c'; for (let y = 14; y < h; y += 18) g.fillRect(10, y, w - 20, 8);
    g.fillStyle = '#3a3226'; g.fillRect(16, 96, 40, 12);
    g.fillStyle = '#5cff8a'; g.fillRect(100, 100, 8, 6);
  });
  const mat = std('#ffffff', { map: tex, roughness: 0.8, metalness: 0.1 });
  const geo = new RoundedBoxGeometry(0.9, 0.95, 0.9, 2, 0.05);
  return () => { const m = new THREE.Mesh(geo, mat); m.position.y = 0.475; m.castShadow = m.receiveShadow = true; const r = new THREE.Group(); r.add(m); return r; };
}

/** Network fence: glass partition (sight passes, movement does not). */
export function makeFenceFactory() {
  const glass = new THREE.MeshStandardMaterial({ color: '#9fe8ff', transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.1, depthWrite: false });
  const edge = glow('#29c8ff', 1.4);
  const pane = new THREE.BoxGeometry(0.9, 0.9, 0.9);
  const post = new THREE.BoxGeometry(0.05, 0.92, 0.05);
  const rail = new THREE.BoxGeometry(0.92, 0.04, 0.04);
  return () => {
    const g = new THREE.Group();
    const p = new THREE.Mesh(pane, glass); p.position.y = 0.45; g.add(p);
    for (const [x, z] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) { const m = new THREE.Mesh(post, edge); m.position.set(x, 0.46, z); g.add(m); }
    for (const z of [-0.45, 0.45]) for (const y of [0.02, 0.9]) { const m = new THREE.Mesh(rail, edge); m.position.set(0, y, z); g.add(m); }
    for (const x of [-0.45, 0.45]) for (const y of [0.02, 0.9]) { const m = new THREE.Mesh(rail, edge); m.rotation.y = Math.PI / 2; m.position.set(x, y, 0); g.add(m); }
    return g;
  };
}

/** Hot path: overheated node tile. Returns the factory and the shared material (to pulse). */
export function makeHotPathFactory() {
  const tex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#2a0500'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ff5a1f'; g.lineWidth = 6;
    for (let i = -h; i < w; i += 24) { g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke(); }
    g.strokeStyle = '#ffd08a'; g.lineWidth = 3; g.strokeRect(4, 4, w - 8, h - 8);
  });
  const mat = new THREE.MeshStandardMaterial({ color: '#401006', emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 1.4, roughness: 0.6 });
  const geo = new THREE.BoxGeometry(0.98, 0.06, 0.98);
  return { mat, make: () => { const m = new THREE.Mesh(geo, mat); m.position.y = 0.0; m.receiveShadow = true; return m; } };
}

/** Bridge tile (made by the Bridge power). */
export function makeBridgeFactory() {
  const deck = std('#6c7a8c', { metalness: 0.7, roughness: 0.35 });
  const rail = glow('#29c8ff', 1.6);
  return (alongX: boolean) => {
    const g = new THREE.Group();
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.08, 0.98), deck); d.position.y = 0.04; d.receiveShadow = true; g.add(d);
    for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(alongX ? 0.98 : 0.04, 0.04, alongX ? 0.04 : 0.98), rail); r.position.set(alongX ? 0 : s * 0.45, 0.1, alongX ? s * 0.45 : 0); g.add(r); }
    return g;
  };
}

/** Lightning-bolt sprite floating over ray commits. */
export function makeRayIcon() {
  const tex = canvasTex(64, 64, (g) => {
    g.fillStyle = '#7fe0ff'; g.beginPath();
    g.moveTo(36, 4); g.lineTo(14, 36); g.lineTo(30, 36); g.lineTo(24, 60); g.lineTo(50, 24); g.lineTo(34, 24); g.lineTo(42, 4); g.closePath(); g.fill();
  });
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  return () => { const s = new THREE.Sprite(mat); s.scale.set(0.28, 0.28, 1); s.position.y = 0.98; return s; };
}

/** Soft round particle texture (dust, bubbles, sparks). */
export function particleTexture() {
  return canvasTex(64, 64, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.4, 'rgba(255,255,255,0.5)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  });
}
