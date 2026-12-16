// On-screen controls for touch screens: D-pad (left thumb) and action buttons (right thumb).
import { el } from './dom';
import type { Dir } from '../game/types';

export interface TouchActions { dir(d: Dir | null): void; ray(): void; power(): void; undo(): void; reset(): void; hint(): void; pause(): void }

export function buildTouchControls(a: TouchActions): HTMLElement {
  const root = el('div', 'touch');
  const pad = el('div', 'dpad');
  let active: { id: number; d: Dir } | null = null;
  const arrows: Record<Dir, string> = { N: '▲', S: '▼', W: '◀', E: '▶' };
  for (const d of ['N', 'W', 'E', 'S'] as Dir[]) {
    const b = el('button', `dpad-btn dpad-${d}`, arrows[d]);
    b.type = 'button';
    b.setAttribute('aria-label', { N: 'Up', S: 'Down', W: 'Left', E: 'Right' }[d]);
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); active = { id: e.pointerId, d }; a.dir(d); });
    const up = (e: PointerEvent) => { if (active && active.id === e.pointerId) { active = null; a.dir(null); } };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
    pad.append(b);
  }
  const acts = el('div', 'tacts');
  const btn = (cls: string, label: string, fn: () => void) => {
    const b = el('button', `tbtn ${cls}`, label); b.type = 'button';
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); fn(); });
    b.addEventListener('click', (e) => e.preventDefault());
    return b;
  };
  acts.append(btn('t-ray', 'RAY', a.ray), btn('t-power', 'POWER', a.power), btn('t-undo', 'UNDO', a.undo), btn('t-reset', 'RESET', a.reset), btn('t-hint', 'HINT', a.hint), btn('t-pause', '❚❚', a.pause));
  root.append(pad, acts);
  return root;
}
