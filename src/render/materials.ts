import * as THREE from 'three';

export const std = (color: THREE.ColorRepresentation, o: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.2, ...o });

export const glow = (color: THREE.ColorRepresentation, intensity = 2) =>
  new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.4 });

/** Shared materials, created once per scene build. */
export function sharedMaterials(look: { neon?: string; strip?: string } = {}) {
  return {
    wall: std('#2b3445', { metalness: 0.55, roughness: 0.38 }),
    red: glow(look.neon ?? '#ff1a1a', 2.0),
    cyan: glow(look.strip ?? '#29c8ff', 1.6),
    purple: std('#7a3df0', { roughness: 0.35, metalness: 0.15, emissive: '#2a0a66', emissiveIntensity: 0.4 }),
  };
}
export type SharedMaterials = ReturnType<typeof sharedMaterials>;

/** Enable shadows on every mesh under `root`. */
export function shadowAll(root: THREE.Object3D, cast = true, receive = true) {
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) { o.castShadow = cast; o.receiveShadow = receive; }
  });
}
