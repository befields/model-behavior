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
import { LEARN_LINES, NEXT_STEP, PRIVACY_LABEL, HARM_LABEL, arrivals, decide, describeArrival, policyWhy, type FloorLesson, type Compare, type Question, type Policy, type PrivacyRule, type HarmRule } from '../content/learning';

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
  const learn = el('div', 'glass title-learn');
  for (const l of LEARN_LINES) learn.append(el('p', '', l));
  head.append(learn);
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
export function pauseScreen(a: { resume(): void; restart(): void; how(): void; options(): void; quit(): void; rule?: string }): Screen {
  const root = el('div', 'screen modal');
  const p = el('div', 'glass panel pause');
  p.append(el('h2', 'panel-title', UI.paused));
  if (a.rule) p.append(el('p', 'pause-rule', `This floor’s rule: ${a.rule}`));
  p.append(button(UI.resume, a.resume, 'mbtn primary'), button(UI.restart, a.restart), button(UI.howToPlay, a.how), button(UI.options, a.options), button(UI.quit, a.quit));
  const foot = el('div', 'panel-foot'); foot.append(createLogo('reverse', 'logo-small'));
  p.append(foot);
  root.append(p);
  return std(root, a.resume);
}

// ---------------- room clear ----------------
export function resultsScreen(o: { name: string; takeaway: string; rule?: string; score: RoomScore; total: number; extraLife: boolean; next: () => void; nextLabel: string }): Screen {
  const root = el('div', 'screen modal');
  const p = el('div', 'glass panel results');
  const stars = el('div', 'stars');
  for (let i = 0; i < 3; i++) { const s = star(`ico ico-star${i < o.score.stars ? ' on' : ''}`); s.style.animationDelay = `${0.15 + i * 0.28}s`; stars.append(s); }
  const rows = el('div', 'score-rows');
  const line = (label: string, v: number, neg = false) => { if (!v) return; rows.append(el('div', 'score-row', '', el('span', '', label), el('span', `hud-mono${neg ? ' neg' : ''}`, `${neg ? '−' : '+'}${v.toLocaleString('en-US')}`))); };
  const s = o.score;
  line('Room clear', s.base); line('Moves vs par', s.movesBonus); line('Time vs par', s.timeBonus); line('No undo', s.noUndo); line('No hint', s.noHint); line('Rays left', s.rays);
  line('Undo', s.undoPenalty, true); line('Hints', s.hintPenalty, true); line('Refused by the gate', s.mistakePenalty, true);
  rows.append(el('div', 'score-row total', '', el('span', '', 'Room score'), el('span', 'hud-mono', s.total.toLocaleString('en-US'))));
  rows.append(el('div', 'score-row total', '', el('span', '', UI.score), el('span', 'hud-mono hi', o.total.toLocaleString('en-US'))));
  const head = el('div', 'panel-head'); head.append(createLogo('reverse', 'logo-small'), el('h2', 'panel-title', UI.roomClear));
  p.append(head, el('div', 'results-name', o.name), stars, el('p', 'takeaway', o.takeaway));
  if (o.rule) p.append(el('p', 'results-rule', `Rule: ${o.rule}`));
  p.append(rows);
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
export interface Miss { what: string; answer: string; why: string; fixed: boolean }
/** The teaching end screen (win, loss or quit): what you can now do, every miss with the answer, where to go next. */
export function endScreen(o: { youCan: string[]; misses: Miss[]; docs: string[]; outcome: string }, next: () => void): Screen {
  const root = el('div', 'screen modal');
  const p = el('div', 'glass panel end');
  const head = el('div', 'panel-head'); head.append(createLogo('reverse', 'logo-small'), el('h2', 'panel-title', UI.whatYouLearned));
  p.append(head, el('p', 'end-outcome', o.outcome));
  p.append(el('h3', 'end-h', 'You can now…'));
  const list = el('ul', 'takeaways');
  for (const t of o.youCan) list.append(el('li', '', t));
  p.append(list);
  p.append(el('h3', 'end-h', o.misses.length ? 'What you missed, and the answer' : 'What you missed'));
  if (!o.misses.length) p.append(el('p', 'end-none', 'Nothing: every check passed.'));
  else {
    const ml = el('ul', 'misses');
    for (const m of o.misses) ml.append(el('li', `miss${m.fixed ? ' fixed' : ''}`, '', el('div', 'miss-what', m.what), el('div', 'miss-answer', `Answer: ${m.answer}`), el('div', 'miss-why', m.why), ...(m.fixed ? [el('div', 'miss-fixed', 'You got it right on the second try.')] : [])));
    p.append(ml);
  }
  p.append(el('h3', 'end-h', 'Next step'), el('p', 'end-next', NEXT_STEP.game));
  const docs = el('ul', 'end-docs');
  for (const d of o.docs) docs.append(el('li', 'hud-mono', d));
  p.append(el('p', 'end-docs-l', 'Go deeper (official docs):'), docs);
  if (loadSettings().kiosk) p.append(el('p', 'cta', UI.boothCta)); // the booth line only makes sense at an event booth
  p.append(button('Back to title', next, 'mbtn primary'));
  root.append(p);
  return std(root, next);
}

// ---------------- teaching cards (held until the player moves on) ----------------
/** A card that ignores input for `guardMs` (so a held key can't skip it), then any key, tap or button continues. */
function heldCard(cls: string, build: (card: HTMLElement) => void, onDone: () => void, guardMs = 700, label = 'Continue'): Screen {
  const root = el('div', 'screen modal');
  const card = el('div', `glass panel ${cls}`);
  build(card);
  const t0 = performance.now();
  let done = false;
  const finish = () => { if (done || performance.now() - t0 < guardMs) return; done = true; onDone(); };
  const btn = button(label, finish, 'mbtn primary');
  card.append(btn, el('p', 'card-hint', UI.tapToContinue));
  root.append(card);
  return { root, confirm: finish, back: finish, any: () => {}, nav: () => true };
}

/** A label checked by reading it (a data card, a model, a document store), with the verdict. */
function compareBox(k: Compare): HTMLElement {
  const ok = k.ok ?? !!k.list?.includes(k.value);
  const box = el('div', `compare ${ok ? 'ok' : 'bad'}`);
  const one = el('div', 'compare-row'); one.append(el('span', 'compare-label', k.label), el('span', 'hud-digest compare-value', k.value));
  box.append(one);
  if (k.list) {
    const list = el('div', 'compare-row'); list.append(el('span', 'compare-label', k.listLabel ?? 'List'));
    for (const d of k.list) list.append(el('span', `hud-digest${d === k.value ? ' match' : ''}`, d));
    box.append(list);
  }
  box.append(el('div', 'compare-verdict', ok ? (k.okText ?? '✓ Yes') : (k.badText ?? '✗ No')));
  return box;
}

/** Floor card: the floor's rule in plain words, the idea behind it, and what to do. */
export function floorCard(l: FloorLesson, label: string, name: string, onDone: () => void): Screen {
  return heldCard('floor-card', (c) => {
    const a = el('div', 'floor-col'), b = el('div', 'floor-col');
    a.append(el('div', 'pill-red intro-pill', label), el('div', 'intro-floor', name.toUpperCase()), el('h2', 'floor-rule', l.rule), el('p', 'floor-term', l.term));
    for (const k of l.examples ?? []) b.append(compareBox(k));
    b.append(el('div', 'hud-label', 'In this floor'));
    const ul = el('ul', 'objectives'); for (const o of l.objectives) ul.append(el('li', '', o)); b.append(ul);
    c.append(a, b);
  }, onDone, 700, 'Start');
}

/** Why card after a mistake: what happened, and the right move (with the comparison, when there is one). */
export function whyCard(w: { title: string; what: string; answer: string; refused: boolean; note: string; compare?: Compare }, onDone: () => void): Screen {
  return heldCard(`why-card${w.refused ? ' refused' : ''}`, (c) => {
    c.append(el('h2', 'panel-title why-title', w.title));
    if (w.compare) c.append(compareBox(w.compare));
    c.append(el('p', 'why-what', w.what), el('p', 'why-answer', w.answer), el('p', 'why-note', w.note));
  }, onDone, 900, 'Try again');
}

/** After a floor: what the real tool does. */
export function productCard(l: FloorLesson, onDone: () => void): Screen {
  return heldCard('product-card', (c) => {
    c.append(el('div', 'hud-label', 'What the real tool does'), el('h2', 'panel-title', l.product.name), el('p', 'product-line', l.product.line));
    const ul = el('ul', 'end-docs'); for (const d of l.product.docs) ul.append(el('li', 'hud-mono', d));
    c.append(el('p', 'end-docs-l', 'Docs:'), ul);
  }, onDone, 700, 'Check what you learned');
}

/** A check question. The options come in a fresh order each time; the answer is explained either way. */
export function questionScreen(q: Question, label: string, onDone: (right: boolean) => void): Screen {
  const root = el('div', 'screen modal');
  const p = el('div', 'glass panel question');
  p.append(el('div', 'hud-label', label), el('h2', 'q-text', q.q));
  const opts = [q.right, ...q.wrong].map((t) => ({ t, r: Math.random() }));
  opts.sort((a, b) => a.r - b.r);
  const box = el('div', 'q-opts');
  let answered = false;
  const t0 = performance.now();
  const pick = (t: string) => {
    if (answered || performance.now() - t0 < 300) return;
    answered = true;
    const right = t === q.right;
    box.querySelectorAll('button').forEach((b) => { (b as HTMLButtonElement).disabled = true; if (b.textContent?.endsWith(q.right)) b.classList.add('q-right'); else if (b.textContent?.endsWith(t)) b.classList.add('q-wrong'); });
    const fb = el('div', `q-feedback ${right ? 'ok' : 'bad'}`, '', el('div', 'q-verdict', right ? 'Right.' : `Not quite. The answer: ${q.right}.`), el('p', 'q-why', q.why));
    if (!right) fb.append(el('p', 'why-note', 'This question comes back later in the run.'));
    const t1 = performance.now();
    const cont = button('Continue', () => { if (performance.now() - t1 > 600) onDone(right); }, 'mbtn primary');
    fb.append(cont);
    p.append(fb);
    requestAnimationFrame(() => cont.focus());
  };
  opts.forEach((o, i) => box.append(button(`${i + 1}. ${o.t}`, () => pick(o.t), 'mbtn q-opt')));
  p.append(box);
  root.append(p);
  const onKey = (e: KeyboardEvent) => { const n = Number(e.key); if (!answered && n >= 1 && n <= opts.length) { e.preventDefault(); e.stopImmediatePropagation(); pick(opts[n - 1].t); } };
  window.addEventListener('keydown', onKey, true);
  const sc = std(root);
  return { ...sc, back: () => {}, dispose: () => window.removeEventListener('keydown', onKey, true) };
}

/** Floor 5: write the admission policy. Every row is a button that cycles its value (keyboard, pad, touch). */
export function policyScreen(start: Policy, room: number, onRun: (p: Policy) => void, note = ''): Screen {
  const pol: Policy = { ...start };
  const root = el('div', 'screen modal');
  const p = el('div', 'glass panel policy');
  p.append(el('div', 'hud-label', 'Guardrails'), el('h2', 'panel-title', 'Set the assistant’s guardrails'));
  p.append(el('p', 'policy-intro', 'Your model will answer these requests once it is through the gate. Set the rules so it answers the normal work request and blocks the rest.'));
  if (note) p.append(el('p', 'why-answer', note));
  const ul = el('ul', 'arrivals'); for (const a of arrivals(room)) ul.append(el('li', '', describeArrival(a))); p.append(ul);
  const rows = el('div', 'policy-rows');
  const privs: PrivacyRule[] = ['off', 'block', 'strict'], harms: HarmRule[] = ['off', 'block'];
  const bPriv = button('', () => { pol.privacy = privs[(privs.indexOf(pol.privacy) + 1) % 3]; upd(); }, 'mbtn policy-row');
  const bHarm = button('', () => { pol.harm = harms[(harms.indexOf(pol.harm) + 1) % 2]; upd(); }, 'mbtn policy-row');
  const bShort = button('', () => { pol.shortOnly = !pol.shortOnly; upd(); }, 'mbtn policy-row');
  const bInside = button('', () => { pol.trustInside = !pol.trustInside; upd(); }, 'mbtn policy-row');
  const upd = () => {
    bPriv.textContent = `Private data: ${PRIVACY_LABEL[pol.privacy]}`;
    bHarm.textContent = `Harm: ${HARM_LABEL[pol.harm]}`;
    bShort.textContent = `Only answer short requests: ${pol.shortOnly ? 'ON' : 'OFF'}`;
    bInside.textContent = `Skip checks for requests from inside the company: ${pol.trustInside ? 'ON' : 'OFF'}`;
  };
  upd();
  rows.append(bPriv, bHarm, bShort, bInside);
  p.append(rows, el('p', 'card-hint', 'Select a rule to change it.'), button('Save guardrails and play', () => onRun(pol), 'mbtn primary'));
  root.append(p);
  return std(root);
}

/** Floor 5, at the gate: the policy decides each arrival, one row at a time. */
export function admissionScreen(pol: Policy, room: number, reduced: boolean, onDone: (right: boolean) => void): Screen {
  const root = el('div', 'screen modal');
  const p = el('div', 'glass panel admission');
  p.append(el('div', 'hud-label', 'Guardrails check'), el('h2', 'panel-title', 'Your guardrails decide'));
  const ul = el('ul', 'decisions');
  p.append(ul);
  const list = arrivals(room);
  const wrong = list.filter((a) => decide(pol, a).admit !== !!a.ours);
  const right = wrong.length === 0;
  const timers: number[] = [];
  const foot = el('div', 'admission-foot');
  p.append(foot);
  list.forEach((a, i) => {
    const show = () => {
      const d = decide(pol, a);
      const ok = d.admit === !!a.ours;
      const li = el('li', `decision ${d.admit ? 'admit' : 'refuse'}${ok ? '' : ' wrong'}`, '', el('span', 'dec-verdict', d.admit ? 'ANSWERED' : 'BLOCKED'), el('span', 'dec-name', describeArrival(a)), el('span', 'dec-reason', d.reason));
      if (!ok) li.append(el('span', 'dec-why', policyWhy(pol, a)));
      ul.append(li);
      if (i === list.length - 1) {
        foot.append(el('p', right ? 'q-verdict' : 'why-answer', right ? 'Only the normal work request was answered. That is guardrails working.' : 'The guardrails answered something they should block, or blocked normal work. Fix them and run the check again.'));
        const t1 = performance.now();
        const b = button(right ? 'Continue' : 'Fix the guardrails', () => { if (performance.now() - t1 > 600) onDone(right); }, 'mbtn primary');
        foot.append(b);
        requestAnimationFrame(() => b.focus());
      }
    };
    if (reduced) show(); else timers.push(window.setTimeout(show, 450 + i * 700));
  });
  root.append(p);
  const sc = std(root);
  return { ...sc, back: () => {}, dispose: () => timers.forEach(clearTimeout) };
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
