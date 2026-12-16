// Keyboard, gamepad and touch, mapped to one set of commands. Directions are both "pressed" (one
// event per press, buffered by the room) and "held" (continuous movement).
import type { Dir } from '../game/types.ts';

export type Cmd = 'ray' | 'power' | 'undo' | 'reset' | 'hint' | 'pause' | 'music' | 'sfx' | 'fullscreen' | 'confirm' | 'back' | 'admin';
export interface InputEvents { dir(d: Dir): void; cmd(c: Cmd): void; any(): void }

const KEY_DIR: Record<string, Dir> = {
  ArrowUp: 'N', ArrowDown: 'S', ArrowLeft: 'W', ArrowRight: 'E',
  KeyW: 'N', KeyS: 'S', KeyA: 'W', KeyD: 'E',
};
const KEY_CMD: Record<string, Cmd> = {
  Space: 'ray', KeyE: 'power', KeyZ: 'undo', KeyR: 'reset', KeyH: 'hint', KeyP: 'pause', Escape: 'pause',
  KeyM: 'music', KeyN: 'sfx', KeyF: 'fullscreen', Enter: 'confirm', NumpadEnter: 'confirm', Backspace: 'back',
};

export class Input {
  private heldStack: Dir[] = [];
  private touchHeld: Dir | null = null;
  private padHeld: Dir | null = null;
  private padPrev: boolean[] = [];
  private padSelectAt = 0;
  private padRepeatAt = 0;
  /** When false, game keys are ignored (e.g. while typing a name). */
  enabled = true;
  ev: InputEvents;
  lastActivity = performance.now();

  constructor(ev: InputEvents) {
    this.ev = ev;
    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));
    window.addEventListener('blur', () => { this.heldStack = []; this.touchHeld = null; });
    const poke = () => { this.lastActivity = performance.now(); };
    window.addEventListener('pointerdown', poke, { passive: true });
    window.addEventListener('wheel', poke, { passive: true });
  }

  get held(): Dir | null {
    return this.touchHeld ?? this.heldStack[this.heldStack.length - 1] ?? this.padHeld;
  }

  private onKey(e: KeyboardEvent, down: boolean) {
    this.lastActivity = performance.now();
    const t = e.target as HTMLElement | null;
    const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
    if (down && e.ctrlKey && e.shiftKey && e.code === 'KeyA') { e.preventDefault(); this.ev.cmd('admin'); return; }
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
    const d = KEY_DIR[e.code];
    if (d) {
      if (down) {
        if (!this.enabled) return;
        e.preventDefault();
        if (!e.repeat) { this.heldStack = this.heldStack.filter((x) => x !== d); this.heldStack.push(d); this.ev.dir(d); this.ev.any(); }
      } else this.heldStack = this.heldStack.filter((x) => x !== d);
      return;
    }
    if (!down || e.repeat) return;
    const c = KEY_CMD[e.code];
    // Buttons handle their own Enter/Space; don't double-fire.
    if ((c === 'confirm' || c === 'ray') && t?.tagName === 'BUTTON') { this.ev.any(); return; }
    if (c && this.enabled) { if (c !== 'back') e.preventDefault(); this.ev.cmd(c); }
    this.ev.any();
  }

  /** On-screen D-pad / swipe. */
  touchDir(d: Dir | null) {
    this.lastActivity = performance.now();
    if (d && d !== this.touchHeld) this.ev.dir(d);
    this.touchHeld = d;
    if (d) this.ev.any();
  }

  /** Poll gamepads once per frame. A ray, X power, B undo, Y hint, Start pause, Select (hold 1 s) reset. */
  pollGamepad(now: number) {
    let pads: readonly (Gamepad | null)[] = [];
    try {
      pads = navigator.getGamepads?.() ?? [];
    } catch {
      // blocked by a permissions policy (an embed without allow="gamepad", headless Chrome on file://)
    }
    let pad: Gamepad | null = null;
    for (const p of pads) if (p && p.connected) { pad = p; break; }
    if (!pad) { this.padHeld = null; return; }
    const b = (i: number) => !!pad!.buttons[i]?.pressed;
    const ax = pad.axes[0] ?? 0, ay = pad.axes[1] ?? 0;
    let d: Dir | null = null;
    if (b(12) || ay < -0.55) d = 'N'; else if (b(13) || ay > 0.55) d = 'S'; else if (b(14) || ax < -0.55) d = 'W'; else if (b(15) || ax > 0.55) d = 'E';
    if (d && d !== this.padHeld) { this.ev.dir(d); this.ev.any(); this.padRepeatAt = now + 400; this.lastActivity = now; }
    this.padHeld = d;
    void this.padRepeatAt;
    const map: [number, Cmd][] = [[0, 'ray'], [2, 'power'], [1, 'undo'], [3, 'hint'], [9, 'pause']];
    for (const [i, c] of map) {
      if (b(i) && !this.padPrev[i]) { this.lastActivity = now; this.ev.any(); if (this.enabled) this.ev.cmd(c === 'ray' ? 'ray' : c); }
    }
    if (b(8)) {
      if (!this.padPrev[8]) this.padSelectAt = now;
      else if (this.padSelectAt && now - this.padSelectAt > 1000) { this.padSelectAt = 0; if (this.enabled) this.ev.cmd('reset'); }
    }
    for (let i = 0; i < 17; i++) this.padPrev[i] = b(i);
  }
}

/** Swipe on an element: one move per swipe (≥ 24 px), dominant axis. */
export function attachSwipe(elm: HTMLElement, onDir: (d: Dir) => void, onTap?: () => void) {
  let sx = 0, sy = 0, id = -1, t0 = 0;
  elm.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; id = e.pointerId; sx = e.clientX; sy = e.clientY; t0 = performance.now(); });
  elm.addEventListener('pointerup', (e) => {
    if (e.pointerId !== id) return;
    id = -1;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) { if (performance.now() - t0 < 300) onTap?.(); return; }
    onDir(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'E' : 'W') : dy > 0 ? 'S' : 'N');
  });
  elm.addEventListener('pointercancel', () => { id = -1; });
}
