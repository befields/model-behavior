import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { std, glow, shadowAll } from './materials';

/** Hatbot: the hero, from the reference scene. The red fedora is an original prop, not the logo. */
export interface Hatbot {
  root: THREE.Group;   // sits on the tile centre (y = 0); move this
  model: THREE.Group;  // the robot itself (bob, squash, yaw)
  hat: THREE.Group;
  head: THREE.Mesh;
  eyes: THREE.Mesh[];
  jet: THREE.Mesh;
  jetLight: THREE.PointLight;
  shadow: THREE.Mesh;
  /** Idle animation; t in seconds, amount 0..1 (0 = the still reference pose). */
  animate(t: number, amount: number): void;
}

export function buildHatbot(): Hatbot {
  const root = new THREE.Group();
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
  const eyes: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), glow('#7fe0ff', 3.2)); eye.scale.set(0.9, 1.25, 0.4); eye.position.set(s * 0.13, 1.08, 0.31); g.add(eye); eyes.push(eye);
    const sparkle = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), glow('#ffffff', 4)); sparkle.position.set(s * 0.13 - 0.025, 1.12, 0.33); g.add(sparkle);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), new THREE.MeshBasicMaterial({ color: '#ff8fb0', transparent: true, opacity: 0.7 })); cheek.scale.set(1.4, 0.7, 0.3); cheek.position.set(s * 0.21, 0.99, 0.3); g.add(cheek);
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.08, 20), metal); ear.rotation.z = Math.PI / 2; ear.position.set(s * 0.41, 1.07, 0); g.add(ear);
    const earCap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.09, 12), glow('#ff2020', 2)); earCap.rotation.z = Math.PI / 2; earCap.position.set(s * 0.45, 1.07, 0); g.add(earCap);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 8, 16, Math.PI), glow('#7fe0ff', 2.5)); smile.rotation.z = Math.PI; smile.position.set(0, 0.99, 0.31); g.add(smile);
  // blaster arm (container ray)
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
  g.position.y = 0.12; g.rotation.y = 0.15; g.scale.setScalar(1.18);
  shadowAll(g);
  root.add(g);
  const jetLight = new THREE.PointLight('#7fe0ff', 3, 2.5, 2); jetLight.position.set(0, 0.25, 0); root.add(jetLight);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.34, 24), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.4 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.016; root.add(shadow);

  const base = { y: g.position.y, yaw: g.rotation.y, hatZ: hat.rotation.z, hatY: hat.position.y, eyeY: eyes[0].scale.y };
  function animate(t: number, a: number) {
    const bob = Math.sin(t * 2.4) * 0.05 * a;
    g.position.y = base.y + bob;
    g.rotation.y = base.yaw + Math.sin(t * 0.7) * 0.12 * a;
    hat.rotation.z = base.hatZ + Math.sin(t * 1.3 + 1) * 0.05 * a;
    hat.position.y = base.hatY + Math.max(0, Math.sin(t * 2.4 - 0.6)) * 0.02 * a;
    // blink every ~3.7 s for 0.12 s
    const blink = a > 0 && (t % 3.7) < 0.12 ? 0.12 : 1;
    for (const e of eyes) e.scale.y = base.eyeY * blink;
    const flick = 1 + Math.sin(t * 31) * 0.08 * a;
    jet.scale.set(flick, 0.35 * flick, flick);
    jetLight.intensity = 3 * flick;
    (shadow.material as THREE.MeshBasicMaterial).opacity = 0.4 - bob * 1.2;
  }
  return { root, model: g, hat, head, eyes, jet, jetLight, shadow, animate };
}
