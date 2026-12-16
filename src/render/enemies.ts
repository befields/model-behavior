import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { std, glow, shadowAll } from './materials';
import type { Textures } from './textures';

/** Zero-Day Eye. The model looks along -x (west); rotate the group for other facings. */
export function buildEye(purple: THREE.Material) {
  const g = new THREE.Group();
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, 0.25, 24), std('#232b38', { metalness: 0.6 })); ped.position.y = 0.125; g.add(ped);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.38, 32, 24), purple); ball.position.y = 0.6; g.add(ball);
  const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.24, 32, 16), std('#f6f7fb', { roughness: 0.2 })); sclera.scale.set(0.5, 1, 1); sclera.position.set(-0.27, 0.62, 0); g.add(sclera);
  const iris = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 16), glow('#ff2020', 2.4)); iris.scale.set(0.4, 1, 1); iris.position.set(-0.37, 0.62, 0); g.add(iris);
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), std('#050505')); pupil.position.set(-0.41, 0.62, 0); g.add(pupil);
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 10), purple);
    const a = -0.9 + i * 0.45;
    s.position.set(Math.sin(a) * 0.1, 0.95, Math.cos(a) * 0.3); s.rotation.x = Math.cos(a) * 0.5; g.add(s);
  }
  shadowAll(g);
  return g;
}

/** Zombie Process: purple gear monster (base size; the room scales it to 1.25). */
export function buildZombie(purple: THREE.Material, angry = true) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.26, 32), purple); body.rotation.x = Math.PI / 2; body.position.y = 0.48; g.add(body);
  const tooth = new RoundedBoxGeometry(0.14, 0.16, 0.22, 2, 0.03);
  for (let i = 0; i < 8; i++) {
    const t = new THREE.Mesh(tooth, purple); const a = (i / 8) * Math.PI * 2;
    t.position.set(Math.cos(a) * 0.38, 0.48 + Math.sin(a) * 0.38, 0); t.rotation.z = a; g.add(t);
  }
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), std('#ffffff', { roughness: 0.2 })); eye.position.set(s * 0.11, 0.53, 0.15); g.add(eye);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), std('#120626')); p.position.set(s * 0.1, 0.52, 0.215); g.add(p);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), std('#3b1670')); foot.scale.set(1, 0.6, 1.3); foot.position.set(s * 0.14, 0.06, 0.02); g.add(foot);
    if (angry) {
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.03), std('#120626'));
      brow.position.set(s * 0.11, 0.62, 0.19); brow.rotation.z = s * -0.45; g.add(brow);
    }
  }
  shadowAll(g);
  return g;
}

/** Cron Job (shown asleep in the reference: closed eyelids, floating Zz). */
export function buildCron(tex: Textures, asleep = true) {
  const root = new THREE.Group();
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.32, 32, 24), std('#6d86b8', { roughness: 0.4, emissive: '#18244a', emissiveIntensity: 0.4 })); b.scale.set(1.1, 0.78, 1); b.position.y = 0.26; g.add(b);
  for (const s of [-1, 1]) {
    const lid = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 8, 16, Math.PI), std('#0b1020'));
    lid.rotation.z = Math.PI; lid.position.set(s * 0.11, 0.34, 0.27); g.add(lid);
  }
  const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 24), glow('#9fd2ff', 1.2)); clock.rotation.x = Math.PI / 2; clock.position.set(0, 0.62, 0); g.add(clock);
  shadowAll(g);
  root.add(g);
  let zs: THREE.Sprite | null = null;
  if (asleep) {
    zs = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.zTex, transparent: true }));
    zs.scale.set(0.55, 0.55, 1); zs.position.set(0.35, 1.0, -0.1); root.add(zs);
  }
  return { root, body: g, zs };
}

/** Logic Bomb (dormant). */
export function buildBomb() {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.33, 32, 24), std('#1b1e26', { metalness: 0.6, roughness: 0.28 })); b.position.y = 0.36; g.add(b);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.1, 16), std('#5a6372', { metalness: 0.7 })); cap.position.y = 0.72; g.add(cap);
  const fuse = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 8, 16, Math.PI * 0.8), std('#c9b38a')); fuse.position.set(0.12, 0.78, 0); g.add(fuse);
  const spark = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), glow('#ffb02e', 3)); spark.position.set(0.27, 0.8, 0); g.add(spark);
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.02), glow('#ff3030', 1.5)); e.position.set(s * 0.1, 0.42, 0.32); g.add(e);
  }
  shadowAll(g);
  return { root: g, spark };
}

/** Capsule (a captured enemy in a glass pod). Lying along x, as on the reference raft. */
export function buildCapsule(inner: THREE.Object3D) {
  const root = new THREE.Group();
  const shell = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.3, 0.42, 8, 24),
    new THREE.MeshStandardMaterial({ color: '#9fe8ff', emissive: '#29c8ff', emissiveIntensity: 0.35, transparent: true, opacity: 0.5, roughness: 0.05, metalness: 0.1 }),
  );
  shell.position.y = 0.32; shell.rotation.z = Math.PI / 2; shell.receiveShadow = true;
  root.add(shell);
  inner.scale.setScalar(0.55); inner.position.y = 0.06; inner.rotation.z = 0.4;
  root.add(inner);
  const hl = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.012, 8, 40), glow('#d8f7ff', 2)); hl.position.set(0, 0.32, 0.28);
  root.add(hl);
  return { root, shell, inner };
}
