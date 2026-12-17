// Per-floor environment themes and colour grades. "signing-vault" is the reference look, exactly.
import * as THREE from 'three';
import { canvasTex } from './textures';
import type { Rng } from './rng';

export interface Theme {
  id: string;
  grid: string; // floor grid emissive line colour
  led: string; ledAlt: string; // rack LEDs
  bg: string; fogDensity: number;
  hemiSky: string; hemiGround: string;
  rim: string;
  neon: string; // edge lines
  strip: string; // front strip
  exposure: number;
  backdrop: 'none' | 'code' | 'pipes' | 'crates' | 'datacenter' | 'glitch';
  accent: string; // UI accent for intro cards
}

export const THEMES: Record<string, Theme> = {
  'signing-vault': { id: 'signing-vault', grid: '#1e6f8a', led: '#36ff7a', ledAlt: '#ff3030', bg: '#060a12', fogDensity: 0.028, hemiSky: '#a8ccff', hemiGround: '#1a1020', rim: '#5fd0ff', neon: '#ff1a1a', strip: '#29c8ff', exposure: 1.22, backdrop: 'none', accent: '#29c8ff' },
  'source-repo': { id: 'source-repo', grid: '#2f9a56', led: '#5dff8f', ledAlt: '#ffcf4a', bg: '#050b07', fogDensity: 0.026, hemiSky: '#c8ffd8', hemiGround: '#1a1408', rim: '#9dffb8', neon: '#ff2a1a', strip: '#3dff8a', exposure: 1.2, backdrop: 'code', accent: '#5dff8f' },
  'build-pipeline': { id: 'build-pipeline', grid: '#9a6418', led: '#ffb43a', ledAlt: '#ff4a2a', bg: '#0c0804', fogDensity: 0.026, hemiSky: '#ffe0b0', hemiGround: '#20120a', rim: '#ffb347', neon: '#ff3a1a', strip: '#ffb43a', exposure: 1.2, backdrop: 'pipes', accent: '#ffb43a' },
  'image-registry': { id: 'image-registry', grid: '#6a46c4', led: '#b98cff', ledAlt: '#4ad8ff', bg: '#08050f', fogDensity: 0.027, hemiSky: '#d8c4ff', hemiGround: '#140a20', rim: '#b58cff', neon: '#ff1a4a', strip: '#a77bff', exposure: 1.22, backdrop: 'crates', accent: '#b98cff' },
  'cluster-admission': { id: 'cluster-admission', grid: '#8a2638', led: '#ff4a5a', ledAlt: '#36ff7a', bg: '#0c0406', fogDensity: 0.028, hemiSky: '#ffc4cc', hemiGround: '#200a10', rim: '#ff6a7a', neon: '#ff1a1a', strip: '#ff3b4b', exposure: 1.18, backdrop: 'datacenter', accent: '#ff4a5a' },
  'tampered-build': { id: 'tampered-build', grid: '#a0206a', led: '#ff3fb0', ledAlt: '#36ff7a', bg: '#0b040a', fogDensity: 0.03, hemiSky: '#ffc4ec', hemiGround: '#1a0818', rim: '#ff5ad0', neon: '#ff1a1a', strip: '#ff3fb0', exposure: 1.2, backdrop: 'glitch', accent: '#ff3fb0' },
};
export const theme = (id: string) => THEMES[id] ?? THEMES['signing-vault'];

/** Backdrop wall behind the back rack row; returns an updater for animated themes. */
export function addBackdrop(scene: THREE.Scene, th: Theme, rnd: Rng): ((t: number) => void) | null {
  if (th.backdrop === 'none') return null;
  const draw: Record<Exclude<Theme['backdrop'], 'none'>, (g: CanvasRenderingContext2D, w: number, h: number) => void> = {
    code: (g, w, h) => {
      g.fillStyle = '#020604'; g.fillRect(0, 0, w, h);
      g.font = '14px monospace';
      const words = ['data', 'model', 'train', 'prompt', 'answer', 'LLM', 'RAG', 'facts', 'func', 'if', 'return', '{', '}', 'import', 'label', 'v1.2.0'];
      for (let x = 0; x < w; x += 70) for (let y = 14; y < h; y += 18) if (rnd() > 0.25) {
        g.fillStyle = rnd() > 0.85 ? '#b8ffcc' : `rgba(60,${150 + rnd() * 100},90,${0.35 + rnd() * 0.5})`;
        g.fillText(words[Math.floor(rnd() * words.length)], x + rnd() * 10, y);
      }
    },
    pipes: (g, w, h) => {
      g.fillStyle = '#0a0602'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9; i++) {
        const y = 20 + i * 56 + rnd() * 10;
        const grd = g.createLinearGradient(0, y, 0, y + 22); grd.addColorStop(0, '#6b4210'); grd.addColorStop(0.5, '#d18a2a'); grd.addColorStop(1, '#4a2c08');
        g.fillStyle = grd; g.fillRect(0, y, w, 22);
        for (let x = rnd() * 80; x < w; x += 90 + rnd() * 80) { g.fillStyle = '#2a1a06'; g.fillRect(x, y - 4, 10, 30); }
      }
      for (let i = 0; i < 14; i++) { const x = rnd() * w, y = rnd() * h; g.fillStyle = '#ffb43a'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
    },
    crates: (g, w, h) => {
      g.fillStyle = '#07040d'; g.fillRect(0, 0, w, h);
      for (let y = 10; y < h; y += 64) {
        g.fillStyle = '#2a1d44'; g.fillRect(0, y + 52, w, 6);
        for (let x = 6; x < w; x += 46) if (rnd() > 0.2) {
          const ch = 30 + rnd() * 18;
          g.fillStyle = `hsl(${260 + rnd() * 40},45%,${22 + rnd() * 18}%)`; g.fillRect(x, y + 52 - ch, 40, ch);
          g.strokeStyle = 'rgba(200,170,255,0.35)'; g.strokeRect(x + 2, y + 54 - ch, 36, ch - 4);
        }
      }
    },
    datacenter: (g, w, h) => {
      g.fillStyle = '#080204'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 40) {
        g.fillStyle = '#16060a'; g.fillRect(x + 4, 0, 32, h);
        for (let y = 6; y < h; y += 8) if (rnd() > 0.5) { g.fillStyle = rnd() > 0.8 ? '#ff4a5a' : '#5a1a22'; g.fillRect(x + 8 + rnd() * 20, y, 3, 2); }
      }
    },
    glitch: (g, w, h) => {
      g.fillStyle = '#070206'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) { g.fillStyle = rnd() > 0.5 ? 'rgba(255,63,176,0.35)' : 'rgba(54,255,122,0.25)'; g.fillRect(rnd() * w, rnd() * h, 20 + rnd() * 160, 2 + rnd() * 8); }
      g.font = 'bold 22px monospace';
      for (let i = 0; i < 16; i++) { g.fillStyle = 'rgba(255,90,208,0.55)'; g.fillText(rnd() > 0.5 ? 'TAMPERED' : '0xDEADBEEF', rnd() * w, rnd() * h); }
    },
  };
  const tex = canvasTex(1024, 512, draw[th.backdrop]);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: '#9a9a9a', fog: true });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 16), mat);
  wall.position.set(0, 3, -13.2);
  scene.add(wall);
  if (th.backdrop === 'code') return (t) => { tex.offset.y = -t * 0.03; };
  if (th.backdrop === 'glitch') return (t) => { tex.offset.x = Math.floor(t * 4) % 2 ? 0.003 : 0; };
  return null;
}
