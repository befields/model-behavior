// In-room HUD (HTML overlay): score, floor/room, lives/commits/rays/power, bottom bar, tech tips.
import { el } from './dom';
import { createLogo } from './logo';
import { fedora, bolt, powerIcon, svg, node } from './icons';
import { UI, TIPS } from '../content/content';

export interface HudData {
  score: number; hi: number; floor: number; room: number; name: string; objective: string;
  lives: number; commitsTaken: number; commitsTotal: number; rays: number; power: string | null; powerArmed: boolean;
  moves: number; par: number; seconds: number; parSeconds: number; music: boolean; sfx: boolean; mode: string;
  /** Reviewed commit digests (the list the player checks against) and which are taken. */
  reviewed: { d: string; taken: boolean }[];
  /** The release line: what the gate will check (signed digest, key, builder). */
  release: string;
  /** What is next to Hatbot (a commit's fingerprint, a vault's label), so it can be compared with the list. */
  near: string;
}

export interface HudActions { pause(): void; undo(): void; reset(): void; hint(): void; music(): void; sfx(): void; logoTap(): void }

export class Hud {
  readonly root: HTMLElement;
  readonly logo: HTMLElement;
  private v: Partial<Record<string, string>> = {};
  private els: Record<string, HTMLElement> = {};
  private tipLayer: HTMLElement;
  private toastEl: HTMLElement;
  private toastTimer = 0;
  private panels: HTMLElement[] = [];

  constructor(act: HudActions) {
    const root = (this.root = el('div', 'screen hud'));
    this.logo = createLogo('reverse', 'logo-hud');
    let taps = 0, tapT = 0;
    this.logo.addEventListener('pointerdown', () => { const now = performance.now(); taps = now - tapT < 600 ? taps + 1 : 1; tapT = now; if (taps >= 5) { taps = 0; act.logoTap(); } });

    // top-left: logo + score
    const tl = el('div', 'hud-tl');
    const score = el('div', 'glass hud-panel hud-score');
    score.append(el('div', 'hud-label', UI.score), this.ref('score', el('div', 'hud-num')), this.ref('hiwrap', el('div', 'hud-hi', '', el('span', 'hud-hi-l', UI.hi + ' '), this.ref('hi', el('span', 'hud-hi-v')))));
    tl.append(this.logo, score);

    // top-centre: floor/room, name, objective
    const tc = el('div', 'glass hud-panel hud-tc');
    tc.append(this.ref('pill', el('div', 'pill-red hud-pill')), this.ref('name', el('div', 'hud-name')), this.ref('obj', el('div', 'hud-obj')));

    // top-right: lives, commits, rays, power
    const tr = el('div', 'glass hud-panel hud-tr');
    const row = (label: string, key: string) => { const r = el('div', 'hud-row'); r.append(el('div', 'hud-label', label), this.ref(key, el('div', 'hud-icons'))); return r; };
    tr.append(row(UI.lives, 'lives'), row(UI.commits, 'commits'), this.ref('near', el('div', 'hud-near hud-mono')), row(UI.rays, 'rays'), row(UI.power, 'power'), this.ref('release', el('div', 'hud-release hud-mono')));

    // bottom bar
    const bb = el('div', 'glass hud-bottom');
    const keyBtn = (k: string, label: string, fn: () => void, key: string) => {
      const b = el('button', 'hud-key', '', el('kbd', '', k), this.ref(key, el('span', '', label)));
      b.type = 'button'; b.addEventListener('click', (e) => { e.stopPropagation(); fn(); (b as HTMLButtonElement).blur(); });
      return b;
    };
    const audio = el('div', 'hud-audio');
    audio.append(keyBtn('M', UI.music, act.music, 'music'), keyBtn('N', UI.sound, act.sfx, 'sfx'));
    const moves = el('div', 'hud-moves', '', el('span', 'hud-label', UI.moves + ' '), this.ref('moves', el('span', 'hud-mono')), el('span', 'hud-dim', ' / ' + UI.par + ' '), this.ref('par', el('span', 'hud-mono hud-dim')));
    const time = el('div', 'hud-time');
    const bar = el('div', 'hud-bar'); bar.append(this.ref('barFill', el('div', 'hud-bar-fill')));
    time.append(bar, this.ref('secs', el('span', 'hud-mono hud-secs')));
    const keys = el('div', 'hud-keys');
    keys.append(keyBtn('R', UI.reset, act.reset, 'kReset'), keyBtn('Z', UI.undo, act.undo, 'kUndo'), keyBtn('H', `${UI.hint} (−500)`, act.hint, 'kHint'), keyBtn('P', UI.paused === 'Paused' ? 'Pause' : 'Pause', act.pause, 'kPause'));
    bb.append(audio, moves, time, keys);

    this.tipLayer = el('div', 'tip-layer');
    this.toastEl = el('div', 'hud-toast');
    root.append(tl, tc, tr, bb, this.tipLayer, this.toastEl);
    this.panels = [tl, tc, tr, bb];
  }

  private ref<T extends HTMLElement>(k: string, e: T): T { this.els[k] = e; return e; }
  private set(k: string, text: string) { if (this.v[k] !== text) { this.v[k] = text; this.els[k].textContent = text; } }

  update(d: HudData) {
    this.set('score', d.score.toLocaleString('en-US'));
    this.set('hi', Math.max(d.hi, d.score).toLocaleString('en-US'));
    this.set('pill', d.floor === 6 ? 'FINAL ROOM' : `FLOOR ${d.floor} | ROOM ${d.room}`);
    this.set('name', d.name);
    this.set('obj', d.objective);
    this.set('moves', String(d.moves));
    this.set('par', String(d.par));
    this.set('secs', `${Math.floor(d.seconds)} s`);
    const frac = Math.max(0, Math.min(1, 1 - d.seconds / Math.max(1, d.parSeconds * 2)));
    const w = `${(frac * 100).toFixed(1)}%`;
    if (this.v.bar !== w) { this.v.bar = w; this.els.barFill.style.width = w; }
    this.set('music', `${UI.music} ${d.music ? 'ON' : 'OFF'}`);
    this.set('sfx', `${UI.sound} ${d.sfx ? 'ON' : 'OFF'}`);
    this.icons('lives', `${d.lives}`, () => { const out: Element[] = []; for (let i = 0; i < Math.min(d.lives, 6); i++) out.push(fedora()); if (d.lives > 6) out.push(el('span', 'hud-mono', `×${d.lives}`)); return out; });
    // the cache key includes the count, so taking a data card always updates it (also across rooms)
    this.icons('commits', `${d.reviewed.map((x) => x.d + (x.taken ? '+' : '-')).join()}/${d.powerArmed}/${d.commitsTaken}/${d.commitsTotal}`, () => {
      const out: Element[] = [];
      for (const x of d.reviewed) out.push(el('span', `hud-digest hud-mono${x.taken ? ' on' : ''}${d.powerArmed && !x.taken ? ' armed' : ''}`, x.taken ? `${x.d} ✓` : x.d));
      out.push(el('span', 'hud-mono hud-count', `${d.commitsTaken}/${d.commitsTotal}`));
      return out;
    });
    this.set('release', d.release);
    this.set('near', d.near);
    this.icons('rays', `${d.rays}`, () => { const out: Element[] = []; for (let i = 0; i < Math.min(d.rays, 8); i++) out.push(bolt()); if (!d.rays) out.push(el('span', 'hud-dim hud-mono', '0')); else if (d.rays > 8) out.push(el('span', 'hud-mono', `×${d.rays}`)); return out; });
    this.icons('power', `${d.power}`, () => (d.power ? [powerIcon(d.power), el('span', 'hud-power-name', d.power === 'bridge' ? 'Bridge' : d.power === 'hammer' ? 'Hammer' : 'Flip'), el('kbd', 'hud-power-key', 'E')] : [el('span', 'hud-dim', '—')]));
  }

  private icons(k: string, key: string, make: () => Element[]) {
    if (this.v[k] === key) return;
    this.v[k] = key;
    this.els[k].replaceChildren(...make());
  }

  /** Portrait: stack the centre panel under the corner panels. */
  layout(w: number, h: number) {
    const [tl, tc, tr] = this.panels;
    tr.style.top = '';
    const short = h <= 500 && w >= h; // short landscape: CSS moves the stats under the logo
    if (short || tl.getBoundingClientRect().right + 8 > tr.getBoundingClientRect().left) tr.style.top = `${Math.round(tl.getBoundingClientRect().bottom + 8)}px`; // narrow phone: own row
    if (h > w * 1.05) {
      const bottom = Math.max(tl.getBoundingClientRect().bottom, tr.getBoundingClientRect().bottom);
      tc.style.top = `${Math.round(bottom + 8)}px`;
    } else tc.style.top = '';
  }

  setTouch(on: boolean) { this.root.classList.toggle('touch-on', on); }

  /** Space the HUD takes at each edge (CSS px), so the camera can keep the board clear of it. */
  insets(w: number, h: number) {
    this.layout(w, h);
    const [tl, tc, tr, bb] = this.panels.map((p) => p.getBoundingClientRect());
    const portrait = h > w * 1.05;
    const top = portrait ? Math.max(tl.bottom, tc.bottom, tr.bottom) : Math.max(tc.bottom * 0.6, 0);
    const bottom = h - bb.top;
    return { top: Math.max(0, top), bottom: Math.max(0, bottom), left: 0, right: 0 };
  }

  toast(text: string, ms = 1600, cls = '') {
    this.toastEl.textContent = text;
    this.toastEl.className = `hud-toast show ${cls}`;
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => { this.toastEl.className = 'hud-toast'; }, ms);
  }

  /** Tech tip callout with a dashed pointer to a screen point (target may be null). */
  tip(id: string, target: { x: number; y: number } | null, text?: string, pill = 'TECH TIP') {
    const t = text ?? TIPS[id]?.text;
    if (!t) return;
    this.clearTip();
    const box = el('div', 'glass tip', '', el('span', 'pill-red tip-pill', pill), el('span', 'tip-text', t));
    this.tipLayer.append(box);
    if (target) {
      requestAnimationFrame(() => {
        const r = box.getBoundingClientRect();
        const W = window.innerWidth, H = window.innerHeight;
        const sx = Math.max(r.left, Math.min(r.right, target.x));
        const sy = target.y < r.top ? r.top : r.bottom;
        const line = node('line', { x1: sx, y1: sy, x2: target.x, y2: target.y, class: 'tip-line' });
        const dot = node('circle', { cx: target.x, cy: target.y, r: 6, class: 'tip-dot' });
        const s = svg(`0 0 ${W} ${H}`, 'tip-svg', line, dot);
        this.tipLayer.prepend(s);
      });
    }
  }
  clearTip() { this.tipLayer.replaceChildren(); }
  get tipShowing() { return this.tipLayer.childElementCount > 0; }
}
