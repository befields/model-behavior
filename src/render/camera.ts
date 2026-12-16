import * as THREE from 'three';

/** The reference camera (vault-scene.js): exact at 16:9, the parity aspect. */
export const REF = {
  fov: 36,
  aspect: 16 / 9,
  pos: new THREE.Vector3(0, 13.6, 15.2),
  target: new THREE.Vector3(0, -0.6, -0.35),
};

// Points that must stay on screen: base slab corners (top and bottom), the wall-top trims,
// the gate lintel and the cyan front strip.
const FIT_POINTS: THREE.Vector3[] = (() => {
  const p: THREE.Vector3[] = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    p.push(new THREE.Vector3(sx * 7.3, -0.02, sz * 7.3), new THREE.Vector3(sx * 7.3, -1.22, sz * 7.3), new THREE.Vector3(sx * 6.5, 0.8, sz * 6.5));
  }
  p.push(new THREE.Vector3(0, 1.95, -6.3), new THREE.Vector3(-7.2, 0.05, 7.36), new THREE.Vector3(7.2, 0.05, 7.36));
  return p;
})();

const tmpCam = new THREE.PerspectiveCamera();

/** Largest |NDC| over the fit points, with the camera pulled back by `scale` along the view ray,
 *  inside a viewport with insets (fractions of the screen kept free for HUD panels). */
function overflow(aspect: number, scale: number, inset: Insets) {
  tmpCam.fov = REF.fov; tmpCam.aspect = aspect; tmpCam.near = 0.1; tmpCam.far = 200;
  tmpCam.position.copy(REF.target).addScaledVector(REF.pos.clone().sub(REF.target), scale);
  tmpCam.lookAt(REF.target);
  tmpCam.updateProjectionMatrix(); tmpCam.updateMatrixWorld();
  let worst = 0;
  const v = new THREE.Vector3();
  for (const p of FIT_POINTS) {
    v.copy(p).project(tmpCam);
    // map NDC to the free area between insets
    const x = v.x >= 0 ? v.x / (1 - 2 * inset.right) : -v.x / (1 - 2 * inset.left);
    const y = v.y >= 0 ? v.y / (1 - 2 * inset.top) : -v.y / (1 - 2 * inset.bottom);
    worst = Math.max(worst, x, y);
  }
  return worst;
}

export interface Insets { top: number; bottom: number; left: number; right: number }
const NO_INSET: Insets = { top: 0, bottom: 0, left: 0, right: 0 };

function scaleToFit(aspect: number, inset: Insets, limit: number) {
  let lo = 0.3, hi = 6;
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (overflow(aspect, mid, inset) > limit) lo = mid; else hi = mid; }
  return hi;
}

let refLimit = -1;
/**
 * Frame the whole room for any aspect ratio. At 16:9 with no insets this returns the exact
 * reference camera; narrower screens (and portrait) pull the camera back along the same view
 * ray, never closer than the reference.
 */
export function frameRoom(camera: THREE.PerspectiveCamera, aspect: number, inset: Insets = NO_INSET) {
  if (refLimit < 0) refLimit = overflow(REF.aspect, 1, NO_INSET);
  const s = Math.max(1, scaleToFit(aspect, inset, refLimit));
  camera.fov = REF.fov; camera.aspect = aspect;
  camera.position.copy(REF.target).addScaledVector(REF.pos.clone().sub(REF.target), s);
  camera.lookAt(REF.target);
  camera.updateProjectionMatrix();
  return s;
}
