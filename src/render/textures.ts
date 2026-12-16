import * as THREE from 'three';
import { mulberry32, type Rng } from './rng';

type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

export function canvasTex(w: number, h: number, draw: Draw, repeat?: [number, number]) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

/** All procedural textures of the series look, from the reference scene. */
export function makeTextures(seed = 20261215, look: { grid?: string; led?: string; ledAlt?: string } = {}) {
  const rnd: Rng = mulberry32(seed);
  const floorTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#1c2533'; g.fillRect(0, 0, w, h);
    const grd = g.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, 'rgba(255,255,255,0.05)'); grd.addColorStop(1, 'rgba(0,0,0,0.12)');
    g.fillStyle = grd; g.fillRect(6, 6, w - 12, h - 12);
    g.strokeStyle = '#2f3e57'; g.lineWidth = 3; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#3b4a63';
    for (const [x, y] of [[22, 22], [w - 22, 22], [22, h - 22], [w - 22, h - 22]]) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
  }, [11, 11]);
  const floorEmis = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    g.strokeStyle = look.grid ?? '#1e6f8a'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3);
  }, [11, 11]);
  const rackTex = canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#0e141e'; g.fillRect(0, 0, w, h);
    for (let y = 8; y < h; y += 14) { g.fillStyle = '#17202d'; g.fillRect(8, y, w - 16, 10); }
  });
  const rackEmis = canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (let y = 12; y < h; y += 14) for (let i = 0; i < 6; i++) if (rnd() > 0.35) {
      g.fillStyle = rnd() > 0.9 ? (look.ledAlt ?? '#ff3030') : (look.led ?? '#36ff7a'); g.fillRect(14 + i * 9, y, 4, 3);
    }
  });
  const streamTex = canvasTex(512, 64, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#0b4f8f'); grd.addColorStop(0.5, '#1179c9'); grd.addColorStop(1, '#0b4f8f');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(160,230,255,0.55)'; g.lineWidth = 2;
    for (let i = 0; i < 26; i++) {
      const x = rnd() * w, y = 8 + rnd() * (h - 16);
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 10, y - 4, x + 22, y); g.stroke();
    }
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(200,245,255,0.8)'; g.fillRect(rnd() * w, rnd() * h, 3, 3); }
  }, [3, 1]);
  const mudTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#4a3a2a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${120 + rnd() * 60},${90 + rnd() * 40},50,0.5)`; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
    g.strokeStyle = 'rgba(30,20,10,0.6)'; g.lineWidth = 2;
    for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(rnd() * w, rnd() * h, 8 + rnd() * 14, 0, 7); g.stroke(); }
  });
  const glyphTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#0f5f5c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#7ff7e6'; g.font = 'bold 64px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('{ }', w / 2, h / 2 + 4);
  });
  const arrowTex = canvasTex(128, 128, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#ffb02e';
    g.beginPath(); g.moveTo(64, 14); g.lineTo(108, 62); g.lineTo(80, 62); g.lineTo(80, 112); g.lineTo(48, 112); g.lineTo(48, 62); g.lineTo(20, 62); g.closePath(); g.fill();
  });
  const zTex = canvasTex(128, 128, (c) => {
    c.fillStyle = '#cfe6ff'; c.font = 'bold 54px sans-serif'; c.fillText('z', 18, 96);
    c.font = 'bold 74px sans-serif'; c.fillText('Z', 62, 70);
  });
  return { rnd, floorTex, floorEmis, rackTex, rackEmis, streamTex, mudTex, glyphTex, arrowTex, zTex };
}
export type Textures = ReturnType<typeof makeTextures>;
