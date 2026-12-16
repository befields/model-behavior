import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const W = 1600, H = 900;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H);
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.22;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#060a12');
scene.fog = new THREE.FogExp2('#060a12', 0.028);

const camera = new THREE.PerspectiveCamera(36, W / H, 0.1, 200);
camera.position.set(0, 13.6, 15.2);
camera.lookAt(0, -0.6, -0.35);

// ---------- helpers ----------
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.2, ...o });
const glow = (color, intensity = 2) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.4 });
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
function add(mesh, x, y, z, shadows = true) {
  mesh.position.set(x, y, z);
  if (shadows) { mesh.castShadow = true; mesh.receiveShadow = true; }
  scene.add(mesh); return mesh;
}
const T = (x, z) => [x, z]; // tile coords: x -5..5, z -5..5

// ---------- lights ----------
scene.add(new THREE.HemisphereLight('#a8ccff', '#1a1020', 1.15));
const sun = new THREE.DirectionalLight('#fff2e6', 2.2);
sun.position.set(-6, 14, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
sun.shadow.bias = -0.0005;
scene.add(sun);
const rim = new THREE.DirectionalLight('#5fd0ff', 0.8); rim.position.set(8, 6, -10); scene.add(rim);

// ---------- textures ----------
const floorTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#1c2533'; g.fillRect(0, 0, w, h);
  const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, 'rgba(255,255,255,0.05)'); grd.addColorStop(1, 'rgba(0,0,0,0.12)');
  g.fillStyle = grd; g.fillRect(6, 6, w - 12, h - 12);
  g.strokeStyle = '#2f3e57'; g.lineWidth = 3; g.strokeRect(10, 10, w - 20, h - 20);
  g.fillStyle = '#3b4a63'; [[22, 22], [w - 22, 22], [22, h - 22], [w - 22, h - 22]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); });
}, [11, 11]);
const floorEmis = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#1e6f8a'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3);
}, [11, 11]);
const rackTex = canvasTex(128, 256, (g, w, h) => {
  g.fillStyle = '#0e141e'; g.fillRect(0, 0, w, h);
  for (let y = 8; y < h; y += 14) { g.fillStyle = '#17202d'; g.fillRect(8, y, w - 16, 10); }
});
const rackEmis = canvasTex(128, 256, (g, w, h) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  for (let y = 12; y < h; y += 14) for (let i = 0; i < 6; i++) if (Math.random() > 0.35) {
    g.fillStyle = Math.random() > 0.9 ? '#ff3030' : '#36ff7a'; g.fillRect(14 + i * 9, y, 4, 3);
  }
});
const streamTex = canvasTex(512, 64, (g, w, h) => {
  const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#0b4f8f'); grd.addColorStop(0.5, '#1179c9'); grd.addColorStop(1, '#0b4f8f');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(160,230,255,0.55)'; g.lineWidth = 2;
  for (let i = 0; i < 26; i++) { const x = Math.random() * w, y = 8 + Math.random() * (h - 16); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 10, y - 4, x + 22, y); g.stroke(); }
  for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(200,245,255,0.8)'; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
}, [3, 1]);
const mudTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#4a3a2a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${120 + Math.random() * 60},${90 + Math.random() * 40},${50},0.5)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  g.strokeStyle = 'rgba(30,20,10,0.6)'; g.lineWidth = 2;
  for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 8 + Math.random() * 14, 0, 7); g.stroke(); }
});
const glyphTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#0f5f5c'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#7ff7e6'; g.font = 'bold 64px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('{ }', w / 2, h / 2 + 4);
});
const arrowTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffb02e';
  g.beginPath(); g.moveTo(64, 14); g.lineTo(108, 62); g.lineTo(80, 62); g.lineTo(80, 112); g.lineTo(48, 112); g.lineTo(48, 62); g.lineTo(20, 62); g.closePath(); g.fill();
});

// ---------- the room ----------
const floor = add(new THREE.Mesh(new THREE.PlaneGeometry(11, 11), std('#ffffff', { map: floorTex, emissive: '#ffffff', emissiveMap: floorEmis, emissiveIntensity: 0.9, roughness: 0.35, metalness: 0.35 })), 0, 0, 0);
floor.rotation.x = -Math.PI / 2; floor.castShadow = false;

// base slab under the board
add(new THREE.Mesh(new RoundedBoxGeometry(14.6, 1.2, 14.6, 4, 0.25), std('#121924', { metalness: 0.5, roughness: 0.5 })), 0, -0.62, 0, false).receiveShadow = true;

// walls
const wallMat = std('#2b3445', { metalness: 0.55, roughness: 0.38 });
const wallGeo = new RoundedBoxGeometry(0.96, 0.75, 0.96, 3, 0.1);
for (let i = -6; i <= 6; i++) {
  for (const [x, z] of [[i, -6], [i, 6], [-6, i], [6, i]]) {
    if (x === 0 && z === -6) continue; // gate
    add(new THREE.Mesh(wallGeo, wallMat), x, 0.375, z);
  }
}
// neon trim on walls
const red = glow('#ff1a1a', 2.0);
const cyan = glow('#29c8ff', 1.6);
const trimW = 13.0;
add(new THREE.Mesh(new THREE.BoxGeometry(trimW, 0.05, 0.06), red), 0, 0.78, 6.48, false);
add(new THREE.Mesh(new THREE.BoxGeometry(trimW, 0.05, 0.06), red), 0, 0.78, -6.48, false);
add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, trimW), red), -6.48, 0.78, 0, false);
add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, trimW), red), 6.48, 0.78, 0, false);
add(new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.06, 0.08), cyan), 0, 0.02, 7.32, false);

// deploy gate (locked)
const gate = new THREE.Group();
const pillar = new RoundedBoxGeometry(0.28, 1.7, 0.5, 3, 0.08);
const p1 = new THREE.Mesh(pillar, wallMat); p1.position.set(-0.6, 0.85, 0); gate.add(p1);
const p2 = p1.clone(); p2.position.x = 0.6; gate.add(p2);
const lintel = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.3, 0.55, 3, 0.08), wallMat); lintel.position.set(0, 1.75, 0); gate.add(lintel);
const lintelGlow = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, 0.04), red); lintelGlow.position.set(0, 1.75, 0.29); gate.add(lintelGlow);
const panel = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.55, 0.08), std('#0d1420', { metalness: 0.7, roughness: 0.3 })); panel.position.set(0, 0.8, 0); gate.add(panel);
for (let i = 0; i < 5; i++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.045, 0.05), glow('#ff3b3b', 2.2)); bar.position.set(0, 0.25 + i * 0.3, 0.06); gate.add(bar); }
gate.position.set(0, 0, -6); gate.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
scene.add(gate);
const gateLight = new THREE.PointLight('#ff3030', 6, 4, 2); gateLight.position.set(0, 1.2, -5.3); scene.add(gateLight);

// data stream (row z=-1)
const stream = add(new THREE.Mesh(new THREE.BoxGeometry(11, 0.1, 0.96), std('#ffffff', { map: streamTex, emissive: '#1aa6ff', emissiveMap: streamTex, emissiveIntensity: 0.55, roughness: 0.12, metalness: 0.1 })), 0, -0.02, -1, false);
stream.receiveShadow = true;
for (let i = 0; i < 9; i++) {
  const pk = add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.12), glow('#bff4ff', 3)), -5 + Math.random() * 10, 0.08, -1 + (Math.random() - 0.5) * 0.6, false);
  pk.rotation.y = Math.random() * 3;
}

// latency mud patch
for (const [x, z] of [[-5, 0], [-4, 0], [-5, 1], [-4, 1]]) {
  const m = add(new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.04, 0.98), std('#ffffff', { map: mudTex, roughness: 0.95, metalness: 0 })), x, 0.02, z, false);
  m.receiveShadow = true;
}

// one-way route tile
const arrow = add(new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.86), new THREE.MeshStandardMaterial({ color: '#2a2214', emissive: '#ffffff', emissiveMap: arrowTex, emissiveIntensity: 1.6, roughness: 0.5 })), 3, 0.012, 1, false);
arrow.rotation.x = -Math.PI / 2; arrow.receiveShadow = true;

// in-room obstacles: mini racks
const rackMat = std('#ffffff', { map: rackTex, emissive: '#ffffff', emissiveMap: rackEmis, emissiveIntensity: 1.8, metalness: 0.5, roughness: 0.45 });
const miniRack = new RoundedBoxGeometry(0.82, 1.05, 0.82, 3, 0.07);
for (const [x, z] of [[-2, -5], [2, -5], [-5, -3], [5, -3], [4, 4], [4, 5], [-5, 5], [-1, -3]]) add(new THREE.Mesh(miniRack, rackMat), x, 0.525, z);

// config blocks (pushable)
const cfgSide = std('#18a99b', { metalness: 0.3, roughness: 0.3, emissive: '#0b5c55', emissiveIntensity: 0.4 });
const cfgTop = new THREE.MeshStandardMaterial({ map: glyphTex, emissive: '#ffffff', emissiveMap: glyphTex, emissiveIntensity: 0.9, roughness: 0.3 });
function configBlock(x, z) {
  const b = add(new THREE.Mesh(new RoundedBoxGeometry(0.86, 0.86, 0.86, 4, 0.12), cfgSide), x, 0.43, z);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.66), cfgTop); top.rotation.x = -Math.PI / 2; top.position.set(x, 0.865, z); scene.add(top);
}
configBlock(1, 2); configBlock(-1, 0); configBlock(2, 4);

// commits (heart equivalents)
function commit(x, z) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.1, 6), std('#f4f6f8', { metalness: 0.8, roughness: 0.2 }));
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.12, 6), glow('#ff2a2a', 2.6));
  ring.rotation.x = core.rotation.x = Math.PI / 2;
  g.add(ring, core);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 12), glow('#ffffff', 3)); dot.position.z = 0.07; g.add(dot);
  g.position.set(x, 0.55, z); g.rotation.y = 0.35; g.rotation.x = -0.35;
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  scene.add(g);
  const shadowDisc = add(new THREE.Mesh(new THREE.CircleGeometry(0.22, 24), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.35 })), x, 0.015, z, false); shadowDisc.rotation.x = -Math.PI / 2;
  const l = new THREE.PointLight('#ff3a3a', 2.2, 2.2, 2); l.position.set(x, 0.7, z); scene.add(l);
}
commit(4, -2); commit(-4, 1); commit(-2, 2); commit(2, 0);

// pipeline vault (chest, locked)
const vault = new THREE.Group();
const vbase = new THREE.Mesh(new RoundedBoxGeometry(0.98, 0.56, 0.74, 4, 0.08), std('#3a4458', { metalness: 0.75, roughness: 0.3 }));
vbase.position.y = 0.3; vault.add(vbase);
const vlid = new THREE.Mesh(new RoundedBoxGeometry(1.04, 0.24, 0.8, 4, 0.1), std('#c8102e', { metalness: 0.5, roughness: 0.35 }));
vlid.position.y = 0.66; vault.add(vlid);
const vtrim = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.04, 0.82), glow('#ffcc4d', 1.8)); vtrim.position.y = 0.55; vault.add(vtrim);
const lockPlate = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.26, 0.06, 3, 0.03), glow('#ffcc4d', 1.5)); lockPlate.position.set(0, 0.42, 0.39); vault.add(lockPlate);
const lockHole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.07, 12), std('#2a1a00')); lockHole.rotation.x = Math.PI / 2; lockHole.position.set(0, 0.42, 0.42); vault.add(lockHole);
vault.position.set(0, 0, -4); vault.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
scene.add(vault);

// ---------- enemies ----------
const purple = std('#7a3df0', { roughness: 0.35, metalness: 0.15, emissive: '#2a0a66', emissiveIntensity: 0.4 });
// Zero-Day Eye at (5,2) staring west
{
  const g = new THREE.Group();
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, 0.25, 24), std('#232b38', { metalness: 0.6 })); ped.position.y = 0.125; g.add(ped);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.38, 32, 24), purple); ball.position.y = 0.6; g.add(ball);
  const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.24, 32, 16), std('#f6f7fb', { roughness: 0.2 })); sclera.scale.set(0.5, 1, 1); sclera.position.set(-0.27, 0.62, 0); g.add(sclera);
  const iris = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 16), glow('#ff2020', 2.4)); iris.scale.set(0.4, 1, 1); iris.position.set(-0.37, 0.62, 0); g.add(iris);
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), std('#050505')); pupil.position.set(-0.41, 0.62, 0); g.add(pupil);
  for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 10), purple); const a = -0.9 + i * 0.45; s.position.set(Math.sin(a) * 0.1, 0.95, Math.cos(a) * 0.3); s.rotation.x = Math.cos(a) * 0.5; g.add(s); }
  g.position.set(5, 0, 2); g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(g);
  // sightline beam blocked by config block at x=1
  const beam = add(new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.04, 0.1), new THREE.MeshStandardMaterial({ color: '#ff2020', emissive: '#ff2020', emissiveIntensity: 3, transparent: true, opacity: 0.75 })), 3.0, 0.62, 2, false);
  for (let x = 2; x <= 4; x++) { const d = add(new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.94), new THREE.MeshBasicMaterial({ color: '#ff1a1a', transparent: true, opacity: 0.16 })), x, 0.014, 2, false); d.rotation.x = -Math.PI / 2; }
  const l = new THREE.PointLight('#ff2a2a', 4, 3.5, 2); l.position.set(4.2, 0.8, 2); scene.add(l);
  const spark = add(new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), glow('#ffd0d0', 4)), 1.47, 0.62, 2, false);
}
// gear monster (Zombie Process) at (-4,-4)
function gear(x, z, angry = true) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.26, 32), purple); body.rotation.x = Math.PI / 2; body.position.y = 0.48; g.add(body);
  for (let i = 0; i < 8; i++) { const t = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.16, 0.22, 2, 0.03), purple); const a = i / 8 * Math.PI * 2; t.position.set(Math.cos(a) * 0.38, 0.48 + Math.sin(a) * 0.38, 0); t.rotation.z = a; g.add(t); }
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), std('#ffffff', { roughness: 0.2 })); eye.position.set(s * 0.11, 0.53, 0.15); g.add(eye);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), std('#120626')); p.position.set(s * 0.1, 0.52, 0.215); g.add(p);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), std('#3b1670')); foot.scale.set(1, 0.6, 1.3); foot.position.set(s * 0.14, 0.06, 0.02); g.add(foot);
    if (angry) { const brow = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.03), std('#120626')); brow.position.set(s * 0.11, 0.62, 0.19); brow.rotation.z = s * -0.45; g.add(brow); }
  }
  g.position.set(x, 0, z); g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(g); return g;
}
gear(-4, -4).scale.setScalar(1.25);
// Cron Job (sleeping) at (-3,-2)
{
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.32, 32, 24), std('#6d86b8', { roughness: 0.4, emissive: '#18244a', emissiveIntensity: 0.4 })); b.scale.set(1.1, 0.78, 1); b.position.y = 0.26; g.add(b);
  for (const s of [-1, 1]) { const lid = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 8, 16, Math.PI), std('#0b1020')); lid.rotation.z = Math.PI; lid.position.set(s * 0.11, 0.34, 0.27); g.add(lid); }
  const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 24), glow('#9fd2ff', 1.2)); clock.rotation.x = Math.PI / 2; clock.position.set(0, 0.62, 0); g.add(clock);
  g.position.set(-3, 0, -2); g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(g);
  const zTex = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#cfe6ff'; c.font = 'bold 54px sans-serif'; c.fillText('z', 18, 96); c.font = 'bold 74px sans-serif'; c.fillText('Z', 62, 70); });
  const zs = new THREE.Sprite(new THREE.SpriteMaterial({ map: zTex, transparent: true })); zs.scale.set(0.55, 0.55, 1); zs.position.set(-2.65, 1.0, -2.1); scene.add(zs);
}
// Logic Bomb (dormant) at (3,-4)
{
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.33, 32, 24), std('#1b1e26', { metalness: 0.6, roughness: 0.28 })); b.position.y = 0.36; g.add(b);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.1, 16), std('#5a6372', { metalness: 0.7 })); cap.position.y = 0.72; g.add(cap);
  const fuse = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 8, 16, Math.PI * 0.8), std('#c9b38a')); fuse.position.set(0.12, 0.78, 0); g.add(fuse);
  const sp = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), glow('#ffb02e', 3)); sp.position.set(0.27, 0.8, 0); g.add(sp);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.02), glow('#ff3030', 1.5)); e.position.set(s * 0.1, 0.42, 0.32); g.add(e); }
  g.position.set(3, 0, -4); g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(g);
}
// capsule raft on the stream with a trapped gear
{
  const cap = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.42, 8, 24), new THREE.MeshStandardMaterial({ color: '#9fe8ff', emissive: '#29c8ff', emissiveIntensity: 0.35, transparent: true, opacity: 0.5, roughness: 0.05, metalness: 0.1 })), 1, 0.32, -1);
  cap.rotation.z = Math.PI / 2; cap.castShadow = false;
  const inner = gear(1, -1, false); inner.scale.setScalar(0.55); inner.position.y = 0.06; inner.rotation.z = 0.4;
  const hl = add(new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.012, 8, 40), glow('#d8f7ff', 2)), 1, 0.32, -0.72, false);
}

// ---------- Hatbot ----------
function hatbot(x, z) {
  const g = new THREE.Group();
  const white = std('#eef2f6', { roughness: 0.28, metalness: 0.1 });
  const metal = std('#8f9bab', { metalness: 0.8, roughness: 0.25 });
  const jet = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), glow('#7fe0ff', 3.5)); jet.scale.set(1, 0.35, 1); jet.position.y = 0.1; g.add(jet);
  const thr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.17, 0.12, 20), metal); thr.position.y = 0.2; g.add(thr);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.3, 32, 24), white); body.scale.set(1, 1.05, 0.92); body.position.y = 0.48; g.add(body);
  const belly = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.18, 0.06, 3, 0.04), std('#0b1220', { roughness: 0.15 })); belly.position.set(0, 0.47, 0.26); g.add(belly);
  const heart = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8), glow('#ff1a1a', 3)); heart.scale.set(1.3, 1, 0.5); heart.position.set(0, 0.47, 0.3); g.add(heart);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.1, 12), metal); neck.position.y = 0.8; g.add(neck);
  const head = new THREE.Mesh(new RoundedBoxGeometry(0.78, 0.5, 0.56, 6, 0.22), white); head.position.y = 1.07; g.add(head);
  const visor = new THREE.Mesh(new RoundedBoxGeometry(0.6, 0.32, 0.06, 5, 0.14), std('#0a1222', { roughness: 0.08, metalness: 0.3 })); visor.position.set(0, 1.06, 0.27); g.add(visor);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), glow('#7fe0ff', 3.2)); eye.scale.set(0.9, 1.25, 0.4); eye.position.set(s * 0.13, 1.08, 0.31); g.add(eye);
    const sparkle = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), glow('#ffffff', 4)); sparkle.position.set(s * 0.13 - 0.025, 1.12, 0.33); g.add(sparkle);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), new THREE.MeshBasicMaterial({ color: '#ff8fb0', transparent: true, opacity: 0.7 })); cheek.scale.set(1.4, 0.7, 0.3); cheek.position.set(s * 0.21, 0.99, 0.3); g.add(cheek);
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.08, 20), metal); ear.rotation.z = Math.PI / 2; ear.position.set(s * 0.41, 1.07, 0); g.add(ear);
    const earCap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.09, 12), glow('#ff2020', 2)); earCap.rotation.z = Math.PI / 2; earCap.position.set(s * 0.45, 1.07, 0); g.add(earCap);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 8, 16, Math.PI), glow('#7fe0ff', 2.5)); smile.rotation.z = Math.PI; smile.position.set(0, 0.99, 0.31); g.add(smile);
  // blaster arm
  const arm = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.16, 0.36, 3, 0.06), metal); arm.position.set(0.34, 0.5, 0.12); g.add(arm);
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.17, 0.05), glow('#ff1a1a', 1.5)); band.position.set(0.34, 0.5, 0.17); g.add(band);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), glow('#7fe0ff', 3)); muzzle.position.set(0.34, 0.5, 0.31); g.add(muzzle);
  // fedora
  const hat = new THREE.Group();
  const redHat = std('#e00000', { roughness: 0.55, metalness: 0.05 });
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.5, 0.045, 40), redHat); hat.add(brim);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.3, 32), redHat); crown.position.y = 0.17; hat.add(crown);
  const dent = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 12), std('#a80000', { roughness: 0.6 })); dent.scale.set(1, 0.25, 0.7); dent.position.y = 0.32; hat.add(dent);
  const hband = new THREE.Mesh(new THREE.CylinderGeometry(0.305, 0.305, 0.07, 32), std('#111111', { roughness: 0.4 })); hband.position.y = 0.06; hat.add(hband);
  hat.position.y = 1.35; hat.rotation.z = -0.12; hat.rotation.x = -0.08; g.add(hat);
  g.position.set(x, 0.12, z); g.rotation.y = 0.15; g.scale.setScalar(1.18);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(g);
  const jl = new THREE.PointLight('#7fe0ff', 3, 2.5, 2); jl.position.set(x, 0.25, z); scene.add(jl);
  const sh = add(new THREE.Mesh(new THREE.CircleGeometry(0.34, 24), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.4 })), x, 0.016, z, false); sh.rotation.x = -Math.PI / 2;
}
hatbot(0, 4);

// ---------- surroundings: server rack walls ----------
const bigRack = new THREE.BoxGeometry(1.5, 4.5, 1.4);
const rackMat2 = std('#ffffff', { map: rackTex, emissive: '#ffffff', emissiveMap: rackEmis, emissiveIntensity: 2.2, metalness: 0.5, roughness: 0.5 });
for (let i = 0; i < 12; i++) {
  for (const side of [-1, 1]) {
    const m = new THREE.Mesh(bigRack, rackMat2); m.position.set(side * (10 + (i % 2) * 0.2), 2.25, -12 + i * 1.6); m.rotation.y = side * -0.05; scene.add(m);
  }
  const back = new THREE.Mesh(bigRack, rackMat2); back.position.set(-9.5 + i * 1.75, 2.25, -11.5); scene.add(back);
}
// floor around
const outer = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), std('#0a0f17', { roughness: 0.6, metalness: 0.4 })); outer.rotation.x = -Math.PI / 2; outer.position.y = -1.25; outer.receiveShadow = true; scene.add(outer);
// neon guide lines like the arcade series
add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 30), red), -8.2, -1.2, -3, false);
add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 30), red), 8.2, -1.2, -3, false);
add(new THREE.Mesh(new THREE.BoxGeometry(17, 0.05, 0.05), red), 0, 3.6, -11.0, false);

// ---------- post ----------
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), 0.6, 0.4, 0.78));
composer.addPass(new OutputPass());
let frames = 0;
function loop() { composer.render(); frames++; if (frames < 4) requestAnimationFrame(loop); else window.__done = true; }
loop();
