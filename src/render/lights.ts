import * as THREE from 'three';

/** Key, fill and rim lights of the series look (from the reference scene). */
export function addLights(scene: THREE.Scene, shadowMapSize = 2048, look: { sky?: string; ground?: string; rim?: string; shadows?: boolean } = {}) {
  const hemi = new THREE.HemisphereLight(look.sky ?? '#a8ccff', look.ground ?? '#1a1020', 1.15);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff2e6', 2.2);
  sun.position.set(-6, 14, 8);
  sun.castShadow = look.shadows ?? true;
  sun.shadow.mapSize.set(shadowMapSize, shadowMapSize);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  const rim = new THREE.DirectionalLight(look.rim ?? '#5fd0ff', 0.8);
  rim.position.set(8, 6, -10);
  scene.add(rim);
  return { hemi, sun, rim };
}
