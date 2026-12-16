// Lightspeed hint: a translucent ghost Hatbot on the target cell plus an arrow, shown for 2 s.
import * as THREE from 'three';
import { buildHatbot } from './hatbot';
import type { Dir } from '../game/types';

const YAW: Record<Dir, number> = { S: 0, E: Math.PI / 2, N: Math.PI, W: -Math.PI / 2 };
const DV: Record<Dir, [number, number]> = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };

export class HintGhost {
  readonly root = new THREE.Group();
  private ghost: THREE.Group;
  private arrow: THREE.Mesh;
  private mat = new THREE.MeshBasicMaterial({ color: '#7fe0ff', transparent: true, opacity: 0.4, depthWrite: false });
  private arrowMat = new THREE.MeshBasicMaterial({ color: '#29c8ff', transparent: true, opacity: 0.9, depthWrite: false });
  private life = 0;

  constructor(scene: THREE.Scene) {
    this.ghost = buildHatbot().root;
    this.ghost.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = this.mat; m.castShadow = false; m.receiveShadow = false; } if ((o as THREE.Light).isLight) o.visible = false; });
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.42); shape.lineTo(0.3, 0.05); shape.lineTo(0.12, 0.05); shape.lineTo(0.12, -0.36); shape.lineTo(-0.12, -0.36); shape.lineTo(-0.12, 0.05); shape.lineTo(-0.3, 0.05); shape.closePath();
    this.arrow = new THREE.Mesh(new THREE.ShapeGeometry(shape), this.arrowMat);
    this.arrow.rotation.x = -Math.PI / 2;
    this.root.add(this.ghost, this.arrow);
    this.root.visible = false;
    scene.add(this.root);
  }

  /** from = Hatbot's cell; dir = the move (or the facing for a ray / power). */
  show(from: [number, number], dir: Dir, action: string, seconds = 2) {
    const [dx, dz] = DV[dir];
    const moving = action === 'N' || action === 'E' || action === 'S' || action === 'W';
    const tc = from[0] + (moving ? dx : 0), tr = from[1] + (moving ? dz : 0);
    this.ghost.position.set(tc - 5, 0, tr - 5);
    this.ghost.rotation.y = YAW[dir];
    this.arrow.position.set(from[0] - 5 + dx * 0.55, 0.08, from[1] - 5 + dz * 0.55);
    this.arrow.rotation.z = -YAW[dir] + Math.PI; // arrow shape points along -z (north) at rotation 0
    this.arrow.rotation.z = { N: 0, W: Math.PI / 2, S: Math.PI, E: -Math.PI / 2 }[dir];
    this.ghost.visible = true;
    this.life = seconds;
    this.root.visible = true;
  }

  hide() { this.life = 0; this.root.visible = false; }

  update(dt: number, t: number) {
    if (this.life <= 0) return;
    this.life -= dt;
    const k = Math.min(1, this.life / 0.3);
    this.mat.opacity = 0.42 * k * (0.75 + 0.25 * Math.sin(t * 10));
    this.arrowMat.opacity = 0.9 * k;
    if (this.life <= 0) this.root.visible = false;
  }
}
