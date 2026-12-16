// Menu screens (HTML overlay). Every screen is keyboard, gamepad and touch navigable; text only
// ever goes through textContent.
import { el } from './dom';
import { createLogo } from './logo';
import { star, fedora } from './icons';
import { GAME, UI, HOW_TO_PLAY, CREDITS, FLOORS } from '../content/content';
import type { Dir } from '../game/types';
import { loadSettings } from '../store';
import type { ScoreRecord, Mode, Settings } from '../store';
import type { RoomScore } from '../play/session';
import type { LicenseEntry } from '../audio/pack';

export interface Screen {
  root: HTMLElement;
  /** Arrow / D-pad navigation. Return true if handled. */
  nav?(d: Dir): boolean;
  confirm?(): void;
  back?(): void;
  /** Any key/tap (for "press any key" screens). */
  any?(): void;
  dispose?(): void;
}

function button(label: string, fn: () => void, cls = 'mbtn') {
  const b = el('button', cls, label);
  b.type = 'button';
  b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
  return b;
}

/** Vertical/grid focus navigation over the screen's buttons and inputs. */
function focusNav(root: HTMLElement, d: Dir): boolean {
  const items = [...root.querySelectorAll<HTMLElement>('button:not([disabled]), input, select')].filter((e) => e.offsetParent !== null);
  if (!items.length) return false;
  const cur = document.activeElement as HTMLElement | null;
  const i = cur ? items.indexOf(cur) : -1;
  if (cur && (cur.tagName === 'INPUT' || cur.tagName === 'SELECT') && (d === 'W' || d === 'E')) {
    if ((cur as HTMLInputElement).type === 'range') { const r = cur as HTMLInputElement; r.value = String(Number(r.value) + (d === 'E' ? 5 : -5)); r.dispatchEvent(new Event('input', { bubbles: true })); return true; }
    if (cur.tagName === 'SELECT') { const s = cur as HTMLSelectElement; s.selectedIndex = (s.selectedIndex + (d === 'E' ? 1 : s.options.length - 1)) % s.options.length; s.dispatchEvent(new Event('change', { bubbles: true })); return true; }
    return false;
  }
  if (i < 0) { items[0].focus({ preventScroll: false }); return true; }
  // pick the nearest item in the pressed direction
  const r0 = items[i].getBoundingClientRect();
  const cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
  let best = -1, bestScore = Infinity;
  items.forEach((e, j) => {
    if (j === i) return;
    const r = e.getBoundingClientRect();
    const x = r.left + r.width / 2 - cx, y = r.top + r.height / 2 - cy;
    const along = d === 'N' ? -y : d === 'S' ? y : d === 'W' ? -x : x;
    const across = d === 'N' || d === 'S' ? Math.abs(x) : Math.abs(y);
    if (along <= 4) return;
    const s = along + across * 2.5;
    if (s < bestScore) { bestScore = s; best = j; }
  });
  if (best < 0) best = d === 'N' || d === 'W' ? (i - 1 + items.length) % items.length : (i + 1) % items.length;
  items[best].focus();
  items[best].scrollIntoView?.({ block: 'nearest' });
  return true;
}
/** Enter / A: the focused button, or the screen's primary button if nothing is focused yet. */
function clickFocused(root: HTMLElement) {
  const a = document.activeElement as HTMLElement | null;
  if (a && a.tagName === 'BUTTON' && root.contains(a)) a.click();
  else root.querySelector<HTMLElement>('button.primary')?.click();
}
const std = (root: HTMLElement, back?: () => void): Screen => ({ root, nav: (d) => focusNav(root, d), confirm: () => clickFocused(root), back });
export function focusFirst(s: Screen) {
  requestAnimationFrame(() => {
    // name entry: keys type letters; nothing is focused until the player tabs or arrows to a button
    if (s.root.querySelector('.name-entry')) { (document.activeElement as HTMLElement | null)?.blur?.(); return; }
    (s.root.querySelector<HTMLElement>('.primary') ?? s.root.querySelector<HTMLElement>('button'))?.focus({ preventScroll: true });
  });
}

// ---------------- title ----------------
export interface TitleActions { booth(): void; full(): void; continueFull: (() => void) | null; how(): void; scores(): void; options(): void; credits(): void; logoTap(): void }
export function titleScreen(a: TitleActions, hi: number, attract: boolean): Screen {
  const root = el('div', 'screen title-screen');
  const head = el('header', 'title-head');
  const logo = createLogo('reverse', 'logo-title');
  let taps = 0, tapT = 0;
  logo.addEventListener('pointerdown', () => { const now = performance.now(); taps = now - tapT < 600 ? taps + 1 : 1; tapT = now; if (taps >= 5) { taps = 0; a.logoTap(); } });
  head.append(logo, el('h1', 'title-name', GAME.title), el('p', 'title-sub', GAME.subtitle));
  const foot = el('footer', 'title-foot');
  const menu = el('nav', 'title-menu');
  const booth = button(UI.boothRun, a.booth, 'btn-start primary');
  menu.append(booth);
  const row = el('div', 'title-row');
  if (a.continueFull) row.append(button(UI.continueRun, a.continueFull, 'mbtn'));
  row.append(button(UI.fullRun, a.full, 'mbtn'), button(UI.howToPlay, a.how, 'mbtn'), button(UI.highScores, a.scores, 'mbtn'), button(UI.options, a.options, 'mbtn'), button(UI.credits, a.credits, 'mbtn'));
  menu.append(el('p', 'title-hint', `${UI.boothRunNote} · ${UI.startHint}`), row);
  foot.append(menu);
  if (hi > 0) foot.append(el('p', 'title-hi', `${UI.hi} ${hi.toLocaleString('en-US')}`));
  if (attract) foot.append(el('p', 'title-hint attract-blink', UI.attractPress));
  root.append(head, foot);
  return std(root);
}

// ---------------- intro card ----------------
export function introCard(floor: number, room: number, name: string, concept: string, onDone: () => void, ms: number): Screen {
  const root = el('div', 'screen intro');
  const card = el('div', 'glass intro-card');
  const label = floor === 6 ? 'FINAL ROOM' : `FLOOR ${floor} | ROOM ${room}`;
  card.append(el('div', 'pill-red intro-pill', label), el('div', 'intro-name', name), el('div', 'intro-concept', concept));
  if (room === 1 || floor === 6) { const f = FLOORS.find((x) => x.floor === floor); if (f) card.prepend(el('div', 'intro-floor', f.name.toUpperCase())); }
  root.append(card);
  let done = false;
  const finish = () => { if (!done) { done = true; clearTimeout(timer); onDone(); } };
  const timer = window.setTimeout(finish, ms);
  root.addEventListener('pointerdown', finish);
  return { root, any: finish, confirm: finish, back: finish, nav: () => { finish(); return true; }, dispose: () => clearTimeout(timer) };
}

// ---------------- pause ----------------
export function pauseScreen(a: { resume(): void; restart(): void; options(): void; quit(): void }): Screen {
  const root = el('div', 'screen modal');
  const p = el('div', 'glass panel pause');
  p.append(el('h2', 'panel-title', UI.paused), button(UI.resume, a.resume, 'mbtn primary'), button(UI.restart, a.restart), button(UI.options, a.options), button(UI.quit, a.quit));
  const foot = el('div', 'panel-foot'); foot.append(createLogo('reverse', 'logo-small'));
  p.append(foot);
  root.append(p);
  return std(root, a.resume);
}

// ---------------- room clear ----------------
export function resultsScreen(o: { name: string; takeaway: string; score: RoomScore; total: number; extraLife: boolean; next: () => void; nextLabel: string }): Screen {
  const root = el('div', 'screen modal');
  const p = el('div', 'glass panel results');
  const stars = el('div', 'stars');
  for (let i = 0; i < 3; i++) { const s = star(`ico ico-star${i < o.score.stars ? ' on' : ''}`); s.style.animationDelay = `${0.15 + i * 0.28}s`; stars.append(s); }
  const rows = el('div', 'score-rows');
  const line = (label: string, v: number, neg = false) => { if (!v) return; rows.append(el('div', 'score-row', '', el('span', '', label), el('span', `hud-mono${neg ? ' neg' : ''}`, `${neg ? '−' : '+'}${v.toLocaleString('en-US')}`))); };
  const s = o.score;
  line('Room clear', s.base); line('Moves vs par', s.movesBonus); line('Time vs par', s.timeBonus); line('No undo', s.noUndo); line('No hint', s.noHint); line('Rays left', s.rays);
  line('Undo', s.undoPenalty, true); line('Hints', s.hintPenalty, true);
  rows.append(el('div', 'score-row total', '', el('span', '', 'Room score'), el('span', 'hud-mono', s.total.toLocaleString('en-US'))));
  rows.append(el('div', 'score-row total', '', el('span', '', UI.score), el('span', 'hud-mono hi', o.total.toLocaleString('en-US'))));
  const head = el('div', 'panel-head'); head.append(createLogo('reverse', 'logo-small'), el('h2', 'panel-title', UI.roomClear));
  p.append(head, el('div', 'results-name', o.name), stars, el('p', 'takeaway', o.takeaway), rows);
  if (o.extraLife) p.append(el('div', 'extra-life', '', fedora(), el('span', '', ' Extra life! (3 three-star rooms)')));
  p.append(button(o.nextLabel, o.next, 'mbtn primary'));
  root.append(p);
  return std(root);
}

// ---------------- game over / run complete ----------------
export function runOverScreen(o: { complete: boolean; score: number; rooms: number; stars: number; next: () => void }): Screen {
  const root = el('div', 'screen modal');
  const p = el('div', 'glass panel results');
  const head = el('div', 'panel-head'); head.append(createLogo('reverse', 'logo-small'), el('h2', 'panel-title', o.complete ? UI.runComplete : UI.gameOver));
  p.append(head, el('div', 'big-score hud-mono', o.score.toLocaleString('en-US')), el('div', 'run-stats', `${o.rooms} room${o.rooms === 1 ? '' : 's'} cleared · ${o.stars} stars`), button('Continue', o.next, 'mbtn primary'));
  root.append(p);
  return std(root);
}

// ---------------- name entry ----------------
const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 -';
export function nameEntryScreen(o: { score: number; check(name: string): string | null; save(name: string): void; skip(): void }): Screen {
  const root = el('div', 'screen modal');
  const p = el('div', 'glass panel name-entry');
  const head = el('div', 'panel-head'); head.append(createLogo('reverse', 'logo-small'), el('h2', 'panel-title', UI.newHigh));
  const slots = el('div', 'name-slots');
  const chars: string[] = ['A', 'A', 'A'];
  let cur = 0;
  const msg = el('div', 'name-msg', UI.nameRules);
  // hidden text field so phone keyboards and physical keyboards can type directly
  const input = el('input', 'name-input') as HTMLInputElement;
  input.maxLength = 12; input.autocomplete = 'off'; input.spellcheck = false; input.setAttribute('aria-label', UI.enterName); input.setAttribute('autocapitalize', 'characters');
  const render = () => {
    slots.replaceChildren(...chars.map((c, i) => { const s = el('span', `name-slot${i === cur ? ' cur' : ''}`, c === ' ' ? '␣' : c); s.addEventListener('pointerdown', () => { cur = i; render(); }); return s; }));
    if (input.value !== chars.join('').trimEnd()) input.value = chars.join('').trimEnd();
  };
  input.addEventListener('input', () => {
    const v = input.value.toUpperCase().replace(/[^A-Z0-9 -]/g, '').slice(0, 12);
    chars.length = 0; chars.push(...(v.padEnd(3, 'A').split('')));
    cur = Math.min(v.length, chars.length - 1); render();
  });
  const cycle = (k: number) => { const i = CHARS.indexOf(chars[cur]); chars[cur] = CHARS[(i + k + CHARS.length) % CHARS.length]; render(); };
  const move = (k: number) => { cur = Math.max(0, Math.min(11, cur + k)); while (chars.length <= cur) chars.push(' '); render(); };
  const del = () => { if (chars.length > 3) { chars.splice(cur, 1); cur = Math.min(cur, chars.length - 1); } else chars[cur] = ' '; render(); };
  const done = () => {
    const name = chars.join('').trim().replace(/\s+/g, ' ');
    const err = o.check(name);
    if (err) { msg.textContent = err; msg.classList.add('err'); return; }
    o.save(name);
  };
  const ctrls = el('div', 'name-ctrls');
  ctrls.append(button('◀', () => move(-1), 'mbtn sq'), button('▲', () => cycle(1), 'mbtn sq'), button('▼', () => cycle(-1), 'mbtn sq'), button('▶', () => move(1), 'mbtn sq'), button('DEL', del, 'mbtn sq'));
  const typeBtn = button('⌨ Type', () => input.focus(), 'mbtn');
  const acts = el('div', 'name-acts'); acts.append(button(UI.save, done, 'mbtn primary'), typeBtn, button(UI.skip, o.skip, 'mbtn'));
  p.append(head, el('div', 'big-score hud-mono', o.score.toLocaleString('en-US')), el('div', 'hud-label', UI.enterName), slots, input, msg, ctrls, acts);
  root.append(p);
  render();
  // Letter keys type the name; they must not also trigger game shortcuts (Z undo, P pause, M music…).
  const onKey = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.activeElement === input) { e.stopImmediatePropagation(); if (e.key === 'Enter') { e.preventDefault(); done(); } return; }
    if (/^[a-zA-Z0-9]$/.test(e.key) || e.key === ' ' || e.key === '-') {
      if (e.key === ' ' && (document.activeElement as HTMLElement)?.tagName === 'BUTTON') return;
      e.preventDefault(); e.stopImmediatePropagation(); chars[cur] = e.key.toUpperCase(); if (cur < 11) move(1); else render();
    } else if (e.key === 'Backspace') { e.preventDefault(); e.stopImmediatePropagation(); if (cur > 0 && chars[cur] === ' ') move(-1); del(); }
  };
  window.addEventListener('keydown', onKey, true);
  return {
    root,
    nav: (d) => { if ((document.activeElement as HTMLElement)?.tagName === 'BUTTON' && document.activeElement !== null && !(document.activeElement as HTMLElement).classList.contains('sq')) return focusNav(root, d); if (d === 'N') cycle(1); else if (d === 'S') cycle(-1); else move(d === 'E' ? 1 : -1); return true; },
    confirm: () => { const a = document.activeElement as HTMLElement | null; if (a && a.tagName === 'BUTTON' && !a.classList.contains('sq')) a.click(); else done(); },
    back: o.skip,
    dispose: () => window.removeEventListener('keydown', onKey, true),
  };
}

// ---------------- leaderboards ----------------
export function scoresScreen(o: { boards: Record<Mode, ScoreRecord[]>; mode: Mode; highlight?: string; back(): void; backLabel?: string }): Screen {
  const root = el('div', 'screen modal');
  const p = el('div', 'glass panel scores');
  const head = el('div', 'panel-head'); head.append(createLogo('reverse', 'logo-small'), el('h2', 'panel-title', UI.highScores));
  const tabs = el('div', 'tabs');
  const table = el('div', 'board');
  let mode = o.mode;
  const render = () => {
    tabs.replaceChildren(...(['booth', 'full'] as Mode[]).map((m) => { const b = button(m === 'booth' ? UI.boothRun : UI.fullRun, () => { mode = m; render(); }, `tab${m === mode ? ' on' : ''}`); return b; }));
    const list = o.boards[mode];
    if (!list.length) { table.replaceChildren(el('div', 'board-empty', 'No scores yet. Be the first!')); return; }
    table.replaceChildren(...list.map((r, i) => el('div', `board-row${r.runId === o.highlight ? ' me' : ''}`, '', el('span', 'b-rank hud-mono', String(i + 1).padStart(2, ' ')), el('span', 'b-name', r.playerName), el('span', 'b-stars', `★${r.stars}`), el('span', 'b-score hud-mono', r.score.toLocaleString('en-US')))));
  };
  render();
  p.append(head, tabs, table, button(o.backLabel ?? UI.back, o.back, 'mbtn primary'));
  root.append(p);
  return std(root, o.back);
}

// ---------------- how to play ----------------
export function howScreen(back: () => void, label: string = UI.back): Screen {
  const root = el('div', 'screen modal');
  const p = el('div', 'glass panel how');
  p.append(el('h2', 'panel-title', UI.howToPlay));
  const grid = el('div', 'how-grid');
  HOW_TO_PLAY.forEach((h, i) => grid.append(el('div', 'how-card', '', el('div', 'how-num', String(i + 1)), el('div', 'how-title', h.title), el('div', 'how-text', h.text))));
  p.append(grid, el('p', 'how-keys', 'E power · Z undo · R reset · H hint · P pause · M music · N sound · F fullscreen'), button(label, back, 'mbtn primary'));
  root.append(p);
  return std(root, back);
}

// ---------------- credits ----------------
export function creditsScreen(back: () => void, music: LicenseEntry[]): Screen {
  const root = el('div', 'screen modal');
  const p = el('div', 'glass panel credits');
  p.append(el('h2', 'panel-title', UI.credits));
  const list = el('div', 'credits-list');
  for (const c of CREDITS) list.append(el('p', '', c));
  list.append(el('p', '', 'Music: procedural hip-hop engine, synthesized live in Web Audio. No samples of any recording.'));
  for (const m of music.filter((x) => x.attributionRequired)) list.append(el('p', '', `“${m.title}” by ${m.artist}: ${m.license} (${m.source})`));
  const foot = el('div', 'panel-foot'); foot.append(createLogo('reverse', 'logo-small'));
  p.append(list, button(UI.back, back, 'mbtn primary'), foot);
  root.append(p);
  return std(root, back);
}

// ---------------- options ----------------
export function optionsScreen(s: Settings, change: (s: Settings) => void, back: () => void): Screen {
  const root = el('div', 'screen modal');
  const p = el('div', 'glass panel options');
  p.append(el('h2', 'panel-title', UI.options));
  const grid = el('div', 'opt-grid');
  const toggle = (label: string, key: 'music' | 'sfx' | 'mute' | 'classic') => {
    const b = button('', () => { s[key] = !s[key]; upd(); change(s); }, 'mbtn opt-toggle');
    const upd = () => { b.textContent = `${label}: ${s[key] ? 'ON' : 'OFF'}`; b.setAttribute('aria-pressed', String(s[key])); };
    upd(); grid.append(b);
  };
  const slider = (label: string, key: 'musicVol' | 'sfxVol' | 'masterVol') => {
    const wrap = el('label', 'opt-slider', label);
    const r = el('input') as HTMLInputElement; r.type = 'range'; r.min = '0'; r.max = '100'; r.value = String(Math.round(s[key] * 100));
    r.addEventListener('input', () => { s[key] = Number(r.value) / 100; change(s); });
    wrap.append(r); grid.append(wrap);
  };
  const select = <K extends 'quality' | 'reducedMotion'>(label: string, key: K, opts: [Settings[K], string][]) => {
    const wrap = el('label', 'opt-select', label);
    const sel = el('select') as HTMLSelectElement;
    for (const [v, t] of opts) { const o = el('option', '', t) as HTMLOptionElement; o.value = String(v); sel.append(o); }
    sel.value = String(s[key]);
    sel.addEventListener('change', () => { s[key] = sel.value as Settings[K]; change(s); });
    wrap.append(sel); grid.append(wrap);
  };
  toggle('Music', 'music'); toggle('Sound effects', 'sfx'); toggle('Mute all', 'mute');
  slider('Master volume', 'masterVol'); slider('Music volume', 'musicVol'); slider('Effects volume', 'sfxVol');
  select('Quality', 'quality', [['auto', 'Auto'], ['high', 'High'], ['low', 'Low']]);
  select('Reduced motion', 'reducedMotion', [['system', 'Follow system'], ['on', 'On'], ['off', 'Off']]);
  p.append(grid, button(UI.back, back, 'mbtn primary'));
  root.append(p);
  return std(root, back);
}

// ---------------- end screen ----------------
export function endScreen(takeaways: string[], next: () => void): Screen {
  const root = el('div', 'screen modal');
  const p = el('div', 'glass panel end');
  const head = el('div', 'panel-head'); head.append(createLogo('reverse', 'logo-small'), el('h2', 'panel-title', UI.whatYouSecured));
  const list = el('ol', 'takeaways');
  for (const t of takeaways) list.append(el('li', '', t));
  p.append(head, list);
  if (loadSettings().kiosk) p.append(el('p', 'cta', UI.boothCta)); // the booth line only makes sense at an event booth
  p.append(button('Back to title', next, 'mbtn primary'));
  root.append(p);
  return std(root, next);
}

/** Generic confirm dialog (admin: clear boards). */
export function confirmScreen(text: string, yes: () => void, no: () => void): Screen {
  const root = el('div', 'screen modal');
  const p = el('div', 'glass panel');
  p.append(el('h2', 'panel-title', text), button('Yes', yes, 'mbtn'), button('No', no, 'mbtn primary'));
  root.append(p);
  return std(root, no);
}

export { button, focusNav, std };
