import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export type Quality = 'high' | 'low';

/**
 * Bloom. vault-scene.js uses strength 0.6, radius 0.4, threshold 0.78; with Three r187 that
 * blooms visibly more than docs/reference/vault-render.jpg (+12 mean luminance). 0.4 / 0.3 matches
 * the render best (see docs/reference/PARITY.md).
 */
export const BLOOM = { strength: 0.4, radius: 0.3, threshold: 0.78 };

export interface View {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  /** Called on every resize with the CSS pixel size of the canvas. */
  layout(w: number, h: number): void;
  update(t: number, dt: number): void;
}

/** One WebGL renderer + bloom composer for the whole game; views (title, room) swap in and out. */
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private renderPass: RenderPass;
  private bloom: UnrealBloomPass;
  private view: View | null = null;
  private timer = new THREE.Timer();
  private t = 0;
  frozen = false; // still frames for the parity check
  onFrame: (() => void) | null = null;

  readonly canvas: HTMLCanvasElement;
  quality: Quality;

  constructor(canvas: HTMLCanvasElement, quality: Quality = 'high') {
    this.canvas = canvas; this.quality = quality;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    const r = this.renderer;
    r.shadowMap.enabled = quality === 'high';
    r.shadowMap.type = THREE.PCFShadowMap; // vault-scene.js asks for PCFSoftShadowMap, which r187 maps to PCF
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.22;
    this.composer = new EffectComposer(r);
    this.renderPass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
    this.composer.addPass(this.renderPass);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), BLOOM.strength, BLOOM.radius, BLOOM.threshold);
    this.bloom.enabled = quality === 'high';
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    const onResize = () => this.resize();
    window.addEventListener('resize', onResize);
    window.visualViewport?.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    this.resize();
    r.setAnimationLoop(() => this.frame());
  }

  /** Parity tuning hook (tests only). */
  tune(o: { exposure?: number; strength?: number; radius?: number; threshold?: number; bloom?: boolean }) {
    if (o.exposure !== undefined) this.renderer.toneMappingExposure = o.exposure;
    if (o.strength !== undefined) this.bloom.strength = o.strength;
    if (o.radius !== undefined) this.bloom.radius = o.radius;
    if (o.threshold !== undefined) this.bloom.threshold = o.threshold;
    if (o.bloom !== undefined) this.bloom.enabled = o.bloom;
  }

  /** Switch quality live: Low = no shadows, no bloom, pixel ratio 1. */
  setQuality(q: Quality) {
    if (q === this.quality) return;
    this.quality = q;
    this.renderer.shadowMap.enabled = q === 'high';
    this.renderer.shadowMap.needsUpdate = true;
    this.bloom.enabled = q === 'high';
    // materials compiled with/without shadow maps must be rebuilt
    this.view?.scene.traverse((o) => { const m = (o as THREE.Mesh).material; if (m) for (const x of Array.isArray(m) ? m : [m]) x.needsUpdate = true; });
    this.resize();
  }

  setExposure(e: number) { this.renderer.toneMappingExposure = e; }

  setView(v: View) {
    this.view = v;
    this.renderPass.scene = v.scene;
    this.renderPass.camera = v.camera;
    this.t = 0;
    this.resize();
  }

  resize() {
    const w = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const h = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    const pr = this.quality === 'low' ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    this.view?.layout(w, h);
  }

  private frame() {
    this.timer.update();
    const dt = Math.min(this.timer.getDelta(), 0.25); // slow machines keep real-time speed; longer gaps (tab asleep) are dropped
    if (!this.view) return;
    if (!this.frozen) this.t += dt;
    this.view.update(this.frozen ? 0 : this.t, this.frozen ? 0 : dt);
    this.composer.render();
    this.onFrame?.();
  }
}
