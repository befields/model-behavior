// The app: screens, runs (Booth / Full), rooms, audio, input, attract mode, admin.
import './ui/style.css';
import * as THREE from 'three';
import { Stage, type View } from './render/stage';
import { buildTitleView } from './render/titleScene';
import { frameRoom, REF } from './render/camera';
import { RoomView } from './render/roomView';
import { HintGhost } from './render/hintGhost';
import { theme as themeOf } from './render/themes';
import { normalizeRoom, validateRoom } from './game/schema';
import { watchedCells, idx, col, row, DIRS, TICK_MS, loadLevel, step as stepSim, isRefusal } from './game/sim';
import type { Action, Dir, RoomSpec, State, GameEvent } from './game/types';
import { RoomSession, scoreRoom, type Par, type RoomScore } from './play/session';
import { Input, attachSwipe, type Cmd } from './play/input';
import { checkName } from './play/names';
import { AudioEngine } from './audio/engine';
import type { TrackId } from './audio/tracks';
import { LICENSES } from './audio/pack';
import { Hud } from './ui/hud';
import { buildTouchControls } from './ui/touch';
import * as SC from './ui/screens';
import { adminScreen, beatPreviewScreen } from './ui/admin';
import { el } from './ui/dom';
import { UI, FLOORS, GAME } from './content/content';
import { lessonFor, refusalWhy, CAUGHT_WHY, dataCards, badCard, oneLine, MODEL_LABEL, DOCS_LABEL, DEFAULT_POLICY, NEXT_STEP, LESSONS, type Policy, type Question } from './content/learning';
import type { RoomLabels } from './render/roomView';
import * as store from './store';

// ---------------------------------------------------------------- rooms
const files = import.meta.glob('../levels/**/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;
const solFiles = import.meta.glob('../levels/solutions.json', { eager: true, import: 'default' }) as Record<string, { booth?: string[]; rooms?: Record<string, { par: number; parTime: number; difficulty: number; solution: string }> }>;
const SOL = Object.values(solFiles)[0] ?? { booth: [], rooms: {} };
const ROOMS = new Map<string, RoomSpec>();
for (const [path, raw] of Object.entries(files)) {
  if (path.endsWith('solutions.json')) continue;
  try {
    const spec = normalizeRoom(raw as RoomSpec);
    if (validateRoom(spec).length) continue; // the build gate rejects these; never play a malformed room
    ROOMS.set(spec.id, spec);
  } catch { /* malformed room file: skipped (the build gate fails on it) */ }
}
const playable = [...ROOMS.values()].filter((r) => r.floor >= 1 && r.solve !== false && SOL.rooms?.[r.id]);
const FULL_ORDER = playable.slice().sort((a, b) => a.floor - b.floor || a.room - b.room).map((r) => r.id);
const BOOTH_ORDER = (SOL.booth ?? []).filter((id) => ROOMS.has(id));
if (!BOOTH_ORDER.length) for (let f = 1; f <= 5; f++) { const r = FULL_ORDER.find((id) => ROOMS.get(id)!.floor === f); if (r) BOOTH_ORDER.push(r); }

function parOf(id: string): Par {
  const s = SOL.rooms?.[id];
  if (!s) return { moves: 30, seconds: 30, solution: '' };
  return { moves: s.solution.replace(/\./g, '').length, seconds: s.parTime, solution: s.solution };
}

/** The labels printed on the board: a fact over each data card, a model or docs label over each lab. */
function labelsFor(L: ReturnType<typeof loadLevel>['level'], reviewed: string[], tampered: string[]): RoomLabels {
  const hasLaptop = L.decoyKind.includes('laptop'), hasSwap = L.decoyKind.includes('swap');
  const vaults = L.vaultCells.map(() => (hasSwap ? DOCS_LABEL.current : hasLaptop ? MODEL_LABEL.open : ''));
  const decoys = L.decoyKind.map((k) => (k === 'swap' ? DOCS_LABEL.outdated : MODEL_LABEL.mystery));
  return { commits: reviewed, tampered, vaults, decoys };
}

// ---------------------------------------------------------------- setup
const params = new URLSearchParams(location.hash.slice(1));
const settings = store.loadSettings();
if (params.get('kiosk') === '1') settings.kiosk = true; // booth launcher; not saved
const mql = window.matchMedia?.('(prefers-reduced-motion: reduce)');
const reducedMotion = () => (settings.reducedMotion === 'on' ? true : settings.reducedMotion === 'off' ? false : !!mql?.matches);
const forcedLow = params.get('q') === 'low';
const initialQuality = forcedLow || settings.quality === 'low' ? 'low' : 'high';

const canvas = document.getElementById('stage') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLElement;
if (params.get('hud') === '0') ui.classList.add('hidden');
const stage = new Stage(canvas, initialQuality);
stage.frozen = params.get('still') === '1';
const audio = new AudioEngine(settings);

const hudLayer = el('div', 'layer');
const touchLayer = el('div', 'layer touch-layer');
const screenLayer = el('div', 'layer');
ui.append(hudLayer, touchLayer, screenLayer);

type AppScreen = 'title' | 'menu' | 'room' | 'attract' | 'demo' | 'still';
let mode: AppScreen = 'title';
let screen: SC.Screen | null = null;
let titleView: (View & { dispose(): void }) | null = null;
let isTouch = matchMedia?.('(pointer: coarse)').matches ?? false;

function showScreen(s: SC.Screen | null, focus = true) {
  screen?.dispose?.();
  screen = s;
  screenLayer.replaceChildren(...(s ? [s.root] : []));
  syncLabels();
  if (s && focus) SC.focusFirst(s);
}
/** Board labels are 3D, drawn under the HTML panels: hide them while a panel (.modal) covers the board. */
function syncLabels() { play?.view.setLabelsVisible(!screen?.root.classList.contains('modal')); }
function saveSettings() { store.saveSettings(settings); audio.settings = settings; audio.applySettings(); }

// ---------------------------------------------------------------- run state
interface Run {
  mode: store.Mode; rooms: string[]; index: number; score: number; lives: number; stars: number[];
  hints: number; undos: number; runId: string; started: number; secondsBefore: number; threeStars: number; practice: boolean;
  seenTips: Set<string>;
  /** Supply-chain mistakes and missed questions, for the why cards, the comeback and the end screen. */
  misses: MissRec[];
  /** Missed questions waiting for their second try. */
  retry: Question[];
  policy: Policy | null;
  floorsSeen: Set<number>;
}
interface MissRec { key: string; floor: number; what: string; answer: string; why: string; fixed: boolean }
let run: Run | null = null;

function newRun(m: store.Mode, rooms: string[], practice = false): Run {
  return { mode: m, rooms, index: 0, score: 0, lives: 3, stars: [], hints: 0, undos: 0, runId: store.uuid(), started: performance.now(), secondsBefore: 0, threeStars: 0, practice, seenTips: new Set(), misses: [], retry: [], policy: null, floorsSeen: new Set() };
}

// ---------------------------------------------------------------- room play
interface Play {
  spec: RoomSpec; session: RoomSession; view: RoomView; ghost: HintGhost; camera: THREE.PerspectiveCamera;
  phase: 'intro' | 'play' | 'caught' | 'cleared' | 'paused' | 'done' | 'lesson';
  /** Labels of the good data cards (by commit index) and of the false ones (by tampered index). */
  reviewed: string[]; tampered: string[];
  /** Labels over commits and vaults (also read out in the HUD when Hatbot is next to one). */
  labels: RoomLabels;
  phaseT: number; fly: number; tension: boolean; demo: Action[] | null; demoI: number; tips: string[]; tipT: number;
  /** Scripted input that still counts as normal play (tests). */
  scripted?: boolean;
  onDemoEnd?: () => void;
}
let play: Play | null = null;
const hud = new Hud({
  pause: () => pauseGame(), undo: () => doCmd('undo'), reset: () => doCmd('reset'), hint: () => doCmd('hint'),
  music: () => doCmd('music'), sfx: () => doCmd('sfx'), logoTap: () => openAdmin(),
});
const touch = buildTouchControls({
  dir: (d) => input.touchDir(d), ray: () => doCmd('ray'), power: () => doCmd('power'), undo: () => doCmd('undo'),
  reset: () => doCmd('reset'), hint: () => doCmd('hint'), pause: () => pauseGame(),
});

const amount = () => (stage.frozen ? 0 : reducedMotion() ? 0.3 : 1);

function roomViewOpts() {
  return { shadows: stage.quality === 'high', shadowMapSize: stage.quality === 'low' ? 512 : 2048, reducedMotion: reducedMotion(), classic: settings.classic };
}

function startRoom(id: string, opts: { intro?: boolean; demo?: Action[]; onDemoEnd?: () => void } = {}) {
  const spec = ROOMS.get(id);
  if (!spec) { goTitle(); return; }
  disposePlay();
  const session = new RoomSession(spec, parOf(id));
  const reviewed = dataCards(spec.id, session.L.commitCells.length);
  const tampered = session.L.tamperedCells.map((_, j) => badCard(spec.id, j, reviewed));
  const labels = labelsFor(session.L, reviewed, tampered);
  const view = new RoomView(session.L, session.cur, { ...roomViewOpts(), labels });
  const ghost = new HintGhost(view.scene);
  const camera = new THREE.PerspectiveCamera(REF.fov, 16 / 9, 0.1, 200);
  const intro = opts.intro !== false && !opts.demo;
  const p: Play = { spec, session, view, ghost, camera, reviewed, tampered, labels, phase: intro ? 'intro' : 'play', phaseT: 0, fly: intro && !reducedMotion() ? 0 : 1, tension: false, demo: opts.demo ?? null, demoI: 0, tips: [], tipT: 0, onDemoEnd: opts.onDemoEnd };
  play = p; syncLabels();
  session.onTick = (prev, cur) => onTick(p, prev, cur);
  mode = opts.demo ? 'demo' : 'room';
  stage.setExposure(themeOf(spec.theme).exposure);
  stage.setView(roomViewFor(p));
  hudLayer.replaceChildren(hud.root);
  touchLayer.replaceChildren(...(isTouch && !opts.demo ? [touch] : []));
  hud.setTouch(isTouch && !opts.demo);
  hud.root.classList.toggle('demo', !!opts.demo);
  hud.clearTip();
  audio.playTrack(trackFor(spec));
  audio.setLayers({ idle: false, tension: false, full: false });
  const newFloor = !!run && !run.floorsSeen.has(spec.floor) && !opts.demo;
  if (run && !opts.demo) run.floorsSeen.add(spec.floor);
  const begin = () => { if (play === p && p.phase === 'intro') beginPlay(p); };
  const label = spec.floor === 6 ? 'FINAL ROOM' : `FLOOR ${spec.floor} | ROOM ${spec.room}`;
  const floorName = FLOORS.find((x) => x.floor === spec.floor)?.name ?? '';
  // floor 5: the player writes the admission policy before the first room of the floor
  const afterCard = () => { if (spec.floor === 5 && run && !run.policy && !opts.demo) editPolicy(p, DEFAULT_POLICY, '', begin); else begin(); };
  if (newFloor && opts.intro !== false) showScreen(SC.floorCard(lessonFor(spec.floor), label, floorName, afterCard));
  else if (intro) showScreen(SC.introCard(spec.floor, spec.room, spec.name, spec.concept, afterCard, 2600), false);
  else if (spec.floor === 5 && run && !run.policy && !opts.demo) afterCard();
  else { showScreen(null); beginPlay(p); }
  if (opts.demo && adminDemo) hud.toast('DEMO · press any key', 4000);
  requestAnimationFrame(() => stage.resize());
}

function beginPlay(p: Play) {
  p.phase = 'play'; p.fly = 1; showScreen(null);
  if (!p.demo && run && !run.practice) queueTips(p);
}

function trackFor(spec: RoomSpec): TrackId {
  const m = spec.music as TrackId;
  if (['floor1', 'floor2', 'floor3', 'floor4', 'floor5', 'final'].includes(m)) return m;
  return spec.floor >= 6 ? 'final' : (`floor${Math.max(1, Math.min(5, spec.floor))}` as TrackId);
}

function roomViewFor(p: Play): View {
  return {
    scene: p.view.scene, camera: p.camera,
    layout(w, h) {
      const portrait = h > w * 1.05;
      let inset = { top: 0, bottom: 0, left: 0, right: 0 };
      if (!ui.classList.contains('hidden') && hud.root.isConnected) {
        const px = hud.insets(w, h);
        let bottom = px.bottom;
        if (portrait && touch.isConnected) { const tr = touch.getBoundingClientRect(); if (tr.height) bottom = Math.max(bottom, h - tr.top); }
        inset = { top: Math.min(0.3, px.top / h), bottom: Math.min(0.3, bottom / h), left: 0, right: 0 };
      }
      frameRoom(p.camera, w / h, inset);
      baseCam.copy(p.camera.position);
    },
    update(t, dt) { frame(p, t, dt); },
  };
}
const baseCam = new THREE.Vector3();
const ease = (x: number) => x * x * (3 - 2 * x);

function frame(p: Play, t: number, dt: number) {
  const now = performance.now();
  input.pollGamepad(now);
  const s = p.session;
  // fly-in: ≤ 1.2 s, skippable
  if (p.fly < 1) {
    p.fly = Math.min(1, p.fly + dt / 1.2);
    const e = ease(p.fly);
    const off = baseCam.clone().sub(REF.target);
    off.applyAxisAngle(new THREE.Vector3(0, 1, 0), (1 - e) * 0.6).multiplyScalar(1 + (1 - e) * 0.7);
    p.camera.position.copy(REF.target).add(off).add(new THREE.Vector3(0, (1 - e) * 3, 0));
    p.camera.lookAt(REF.target);
  } else if (!p.camera.position.equals(baseCam)) { p.camera.position.copy(baseCam); p.camera.lookAt(REF.target); }

  if (p.phase === 'play' && !contextLost) {
    if (p.demo) {
      s.acc += dt * 1000;
      while (s.acc >= TICK_MS && s.playing) { s.acc -= TICK_MS; s.tick(p.demo[p.demoI++] ?? '.'); }
    } else s.advance(dt * 1000, input.held);
  } else if (p.phase === 'caught' || p.phase === 'cleared') s.advance(dt * 1000, null);

  p.phaseT += dt;
  if (p.phase === 'caught' && p.phaseT > 0.7) afterCaught(p);
  if (p.phase === 'cleared' && p.phaseT > 1.1) afterCleared(p);

  p.view.update(s.prev, s.cur, s.alpha, t, dt, amount());
  p.ghost.update(dt, t);

  // tech tips: one at a time, ~4.5 s each, any key dismisses
  if (p.tips.length || hud.tipShowing) {
    p.tipT -= dt;
    if (p.tipT <= 0) { if (p.tips.length) showTip(p, p.tips.shift()!); else hud.clearTip(); }
  }

  // adaptive music
  const idle = now - input.lastActivity > 5000 && !p.demo;
  audio.setLayers({ idle, tension: p.tension && p.phase === 'play', full: s.cur.taken === p.session.L.commitCells.length && s.cur.taken > 0 });

  // HUD
  const c = s.cur;
  const lesson = lessonFor(p.spec.floor);
  const objective = c.released ? UI.objectiveReleased : c.vaults ? UI.objectiveVaultOpen : lesson.objective;
  const pw = p.session.L.power;
  hud.update({
    score: run?.score ?? 0, hi: store.hiScore(run?.mode ?? 'booth'), floor: p.spec.floor, room: p.spec.room, name: p.spec.name, objective,
    lives: run?.lives ?? 3, commitsTaken: c.taken, commitsTotal: p.session.L.commitCells.length, rays: c.rays, power: c.power,
    powerArmed: !!pw && !c.powerGiven && c.taken === pw.after - 1,
    moves: s.stats.moves, par: s.par.moves, seconds: s.seconds, parSeconds: s.par.seconds,
    music: audio.settings.music && !audio.settings.mute, sfx: audio.settings.sfx && !audio.settings.mute, mode: run?.mode ?? 'booth',
    reviewed: [],
    release: releaseLine(p, c),
    near: nearLabel(p, c),
  });
  fpsWatch(dt);
}

/** What the gate will check, in words (the evidence for this floor's decision). */
/** What stands next to Hatbot, read out in the HUD so it can be compared with the list (no verdict). */
function nearCells(c: State): number[] {
  const out: number[] = [];
  for (const [dc, dr] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { const x = c.hc + dc, y = c.hr + dr; if (x >= 0 && y >= 0 && x < 11 && y < 11) out.push(idx(x, y)); }
  return out;
}
function nearLabel(p: Play, c: State): string {
  const L = p.session.L, around = nearCells(c);
  for (const i of around) {
    const k = L.commitCells.indexOf(i);
    if (k >= 0 && c.commits & (1 << k)) return `Next to you: “${oneLine(p.reviewed[k])}”`;
    const j = L.tamperedCells.indexOf(i);
    if (j >= 0) return `Next to you: “${oneLine(p.tampered[j])}”`;
    const v = L.vaultCells.indexOf(i);
    if (v >= 0 && p.labels.vaults[v]) return `Next to you: ${oneLine(p.labels.vaults[v])}`;
    const d = L.decoyCells.indexOf(i);
    if (d >= 0 && p.labels.decoys[d]) return `Next to you: ${oneLine(p.labels.decoys[d])}`;
  }
  return '';
}

/** First floor-1 room of a run: the first time Hatbot stands next to a true data card, show the check once. */
function guideCheck(p: Play, c: State) {
  if (p.demo || !run || p.spec.floor !== 1 || run.seenTips.has('guide') || p.phase !== 'play') return;
  const L = p.session.L;
  const k = L.commitCells.findIndex((cell, k) => c.commits & (1 << k) && !(L.lateMask & (1 << k)) && nearCells(c).includes(cell));
  if (k < 0) return;
  run.seenTips.add('guide');
  showTipText(p, L.commitCells[k], `Read it like this: this card says “${oneLine(p.reviewed[k])}”. That is true, so it is good training data: collect it. Read every card: one is false.`);
}

function releaseLine(p: Play, c: State): string {
  const L = p.session.L;
  if (L.lateMask && c.signed && !c.released) return c.commits ? 'New data arrived: collect it' : 'Fine-tune the model at the second lab';
  if (c.released) return p.spec.floor === 3 ? 'Model ready · walk around the TRICK tiles' : 'Model ready · take it to the gate';
  if (L.decoyKind.includes('swap')) return 'Gate checks: the model looks up current docs';
  if (L.decoyKind.includes('laptop')) return 'Gate checks: you can see where the model came from';
  if (p.spec.floor === 5) return 'Gate checks: your guardrails';
  return 'Gate checks: the model learned only true data';
}

function onTick(p: Play, prev: State, cur: State) {
  p.view.onTick(prev, cur);
  for (const e of cur.events) onEvent(p, e, cur);
  // tension: Hatbot next to a watched line
  const watched = new Set<number>();
  for (const m of cur.mobs) if ((m.kind === 'eye' || m.kind === 'daemon') && m.state === 'active') for (const i of watchedCells(p.session.L, cur, m)) watched.add(i);
  p.tension = false;
  for (const d of DIRS) { const dc = d === 'E' ? 1 : d === 'W' ? -1 : 0, dr = d === 'S' ? 1 : d === 'N' ? -1 : 0; const c = cur.hc + dc, r = cur.hr + dr; if (c >= 0 && r >= 0 && c < 11 && r < 11 && watched.has(idx(c, r))) p.tension = true; }
  if (cur.status === 'caught' && prev.status === 'play') { p.phase = 'caught'; p.phaseT = 0; p.ghost.hide(); }
  if (cur.events.some((e) => e.e === 'fix-landed') && !p.demo) {
    p.phase = 'lesson';
    const l = lessonFor(6);
    showScreen(SC.whyCard({ title: 'New data arrived', what: 'Your model is trained, but there is something new it should know. You do not need a new model: train this one a little further.', answer: 'Collect the new data cards, then fine-tune the model at the second lab.', refused: false, note: l.rule }, () => { if (play === p) { p.phase = 'play'; showScreen(null); } }));
  }
  if (cur.status === 'cleared' && prev.status === 'play') { p.phase = 'cleared'; p.phaseT = 0; p.ghost.hide(); }
  guideCheck(p, cur);
}

function onEvent(p: Play, e: GameEvent, cur: State) {
  switch (e.e) {
    case 'move': audio.sfx('step'); break;
    case 'bump': audio.sfx('bump'); break;
    case 'push': audio.sfx('push'); break;
    case 'commit':
      audio.sfx(e.ray ? 'commitRay' : 'commit'); audio.stinger(e.ray ? 'commitRay' : 'commit');
      if (e.ray) hud.toast('+2 container rays', 1400, 'ray');
      break;
    case 'power-armed': hud.toast('Next data card awards a power', 1600); break;
    case 'power-ready': {
      const name = e.power === 'bridge' ? 'Bridge' : e.power === 'hammer' ? 'Hammer' : 'Flip';
      hud.toast(`${name} ready: face a target and press E`, 2600, 'power');
      if (run && !run.seenTips.has(e.power)) { run.seenTips.add(e.power); p.tips.unshift(e.power); p.tipT = 0; }
      break;
    }
    case 'vault-open': audio.stinger('vault'); break;
    case 'release': audio.stinger('release'); break;
    case 'gate-open': audio.stinger('gate'); break;
    case 'ray': audio.sfx('ray'); if (e.hit === 'capture') audio.sfx('capsule'); break;
    case 'ray-empty': audio.sfx('rayEmpty'); hud.toast('No container rays left', 1200); break;
    case 'power-use': audio.sfx(e.ok ? 'power' : 'powerFail'); if (!e.ok) hud.toast('Nothing to use the power on there', 1400); break;
    case 'breakout': audio.sfx('breakout'); break;
    case 'raft': audio.sfx('splash'); break;
    case 'sink': audio.sfx('sink'); break;
    case 'respawn': audio.sfx('respawn'); break;
    case 'denied': hud.toast('Spawn denied: it is not coming back', 1600); break;
    case 'asleep': audio.sfx('asleep'); break;
    case 'charge': audio.sfx('charge'); break;
    case 'shot': audio.sfx('shot'); break;
    case 'wake': hud.toast('The lab is open, and late threats are awake!', 1800, 'warn'); break;
    case 'caught': audio.sfx(isRefusal(e.by) ? 'bump' : 'caught'); if (!isRefusal(e.by)) audio.stinger('caught'); hud.toast(isRefusal(e.by) ? 'Refused' : UI.caught, 1000, 'warn'); break;
    case 'cleared': audio.stinger('clear'); break;
  }
  void cur;
}

function afterCaught(p: Play) {
  if (p.demo && !p.scripted) { p.session.reset(); p.demoI = 0; p.phase = 'play'; return; }
  const by = p.session.cur.caughtBy;
  p.phase = 'lesson';
  if (isRefusal(by)) {
    // a supply-chain mistake: explain it, step back one move, no life lost (the trap is still there: try again)
    const ti = p.session.L.tamperedCells.indexOf(idx(p.session.cur.hc, p.session.cur.hr));
    const w = refusalWhy(by, { bad: ti >= 0 ? p.tampered[ti] : undefined });
    if (run) {
      const key = `room:${by}`;
      const old = run.misses.find((m) => m.key === key);
      if (old) old.fixed = false;
      else run.misses.push({ key, floor: w.floor, what: `${w.title}: ${w.what}`, answer: w.answer, why: lessonFor(w.floor).rule, fixed: false });
    }
    showScreen(SC.whyCard({ title: w.title, what: w.what, answer: w.answer, refused: true, note: `Back one step. −${300} points.`, compare: w.compare }, () => {
      if (play !== p) return;
      p.session.rewind(); p.view.onTick(p.session.cur, p.session.cur);
      showScreen(null); p.phase = 'play';
    }));
    return;
  }
  const w = CAUGHT_WHY[by] ?? { title: UI.caught, what: 'A threat caught you.', answer: 'Watch the threats and plan your route.' };
  const lastLife = !!run && !run.practice && run.lives <= 1;
  showScreen(SC.whyCard({ title: w.title, what: w.what, answer: w.answer, refused: false, note: run && !run.practice ? (lastLife ? 'That was your last life.' : `The room restarts. ${run.lives - 1} ${run.lives - 1 === 1 ? 'life' : 'lives'} left.`) : 'The room restarts.' }, () => {
    if (play !== p) return;
    showScreen(null);
    if (run && !run.practice) {
      run.lives--;
      if (run.lives <= 0) { p.phase = 'done'; endRun(false); return; }
    }
    p.session.reset(); p.view.onTick(p.session.cur, p.session.cur);
    audio.sfx('reset');
    p.phase = 'play';
  }));
}

/** Floor 5: edit the policy (again), then carry on. */
function editPolicy(p: Play, start: Policy, note: string, then: () => void) {
  p.phase = 'lesson';
  showScreen(SC.policyScreen(start, p.spec.room, (pol) => { if (run) run.policy = pol; if (play !== p) return; p.phase = 'intro'; then(); }, note));
}

/** Floor 5, at the gate: run the player's policy on the arrivals; a wrong call is a miss and the policy is fixed until it is right. */
function admissionCheck(p: Play, then: () => void) {
  const r = run!;
  const pol = r.policy ?? DEFAULT_POLICY;
  showScreen(SC.admissionScreen(pol, p.spec.room, reducedMotion(), (right) => {
    const key = 'policy';
    const old = r.misses.find((m) => m.key === key);
    if (right) { if (old) old.fixed = true; then(); return; }
    if (!old) r.misses.push({ key, floor: 5, what: 'Guardrails: the assistant answered a request it should block, or blocked a good one.', answer: 'Block private data and harmful requests, answer long requests, and check requests from inside the company too.', why: 'A request can be harmful or try to trick the assistant wherever it comes from, and a long request can still be a good one.', fixed: false });
    else old.fixed = false;
    showScreen(SC.policyScreen(pol, p.spec.room, (np) => { r.policy = np; admissionCheck(p, then); }, 'Change the guardrails so the assistant answers only the good request, then the gate checks again.'));
  }));
}

function afterCleared(p: Play) {
  p.phase = 'done';
  if (p.demo && !p.scripted) { const f = p.onDemoEnd; f ? f() : goTitle(); return; }
  if (!run) { goTitle(); return; }
  // the rule broken earlier in this room (or floor) was applied this time: mark it fixed
  for (const m of run.misses) if (m.key.startsWith('room:') && m.floor === lessonFor(p.spec.floor).floor) m.fixed = true;
  if (p.spec.floor === 5 && !run.practice) { mode = 'menu'; touchLayer.replaceChildren(); admissionCheck(p, () => finishClear(p)); return; }
  finishClear(p);
}

function finishClear(p: Play) {
  if (!run) { goTitle(); return; }
  const st = p.session.stats;
  const sc = scoreRoom(st, p.session.cur.rays, p.session.par);
  run.score += sc.total;
  run.stars[run.index] = sc.stars;
  run.hints += st.hints; run.undos += st.undos;
  let extraLife = false;
  if (sc.stars === 3) { run.threeStars++; if (run.threeStars % 3 === 0) { run.lives++; extraLife = true; } }
  run.index++;
  run.secondsBefore += p.session.seconds;
  const last = run.index >= run.rooms.length;
  if (run.mode === 'full' && !run.practice) store.saveProgress(last ? null : progressOf(run));
  setTimeout(() => audio.stinger('star', sc.stars), 600);
  showResults(p, sc, extraLife, last);
}

function showResults(p: Play, sc: RoomScore, extraLife: boolean, last: boolean) {
  mode = 'menu';
  touchLayer.replaceChildren();
  showScreen(SC.resultsScreen({
    name: p.spec.name, takeaway: `AI terms: ${lessonFor(p.spec.floor).terms.join(', ')}`, rule: lessonFor(p.spec.floor).rule, score: sc, total: run!.score, extraLife,
    nextLabel: last ? 'Finish' : 'Next room',
    next: () => {
      const r = run!;
      const nextFloor = last ? -1 : ROOMS.get(r.rooms[r.index])?.floor ?? -1;
      const go = () => { if (last) endRun(true); else startRoom(r.rooms[r.index]); };
      if (nextFloor !== p.spec.floor && !r.practice) floorReview(p.spec.floor, go); else go();
    },
  }));
}

/** After a floor: what the real tool does, then the check (missed questions from earlier come back first). */
function floorReview(floor: number, then: () => void) {
  const r = run!;
  const l = lessonFor(floor);
  const fresh = r.mode === 'booth' ? l.questions.slice(0, 1) : l.questions.slice(0, 2);
  const qs = [...r.retry.splice(0), ...fresh];
  showScreen(SC.productCard(l, () => askQuestions(qs, then)));
}
// The run is passed along the whole sequence: endRun() clears the global run before the retries are answered.
function askQuestions(qs: Question[], then: () => void, label = 'Check', r: Run = run!) {
  const q = qs.shift();
  if (!q) { then(); return; }
  const second = r.misses.some((m) => m.key === `q:${q.id}`);
  showScreen(SC.questionScreen(q, second ? 'Second try' : label, (right) => {
    const key = `q:${q.id}`;
    const old = r.misses.find((m) => m.key === key);
    if (right) { if (old) old.fixed = true; }
    else {
      if (!old) r.misses.push({ key, floor: LESSONS.find((x) => x.questions.includes(q))?.floor ?? 1, what: q.q, answer: q.right, why: q.why, fixed: false });
      if (!old) r.retry.push(q); // comes back once, at the next check or before the end screen
    }
    askQuestions(qs, then, label, r);
  }));
}

function progressOf(r: Run): store.Progress {
  return { room: r.index, score: r.score, lives: r.lives, stars: r.stars.map((x) => x ?? 0), hints: r.hints, undos: r.undos, startedISO: new Date().toISOString(), runId: r.runId, seconds: Math.round(r.secondsBefore), threeStarStreak: r.threeStars };
}

function disposePlay() {
  if (!play) return;
  play.session.onTick = null;
  play.view.dispose();
  play = null;
}

// ---------------------------------------------------------------- tips
function queueTips(p: Play) {
  const L = p.session.L, s = p.session.start, r = run!;
  const want: string[] = [];
  const add = (id: string) => { if (!r.seenTips.has(id) && !want.includes(id)) want.push(id); };
  add('commit'); add('vault'); add('gate');
  if (s.blocks.length) add('block');
  for (const m of s.mobs) add(m.kind);
  if (s.mobs.some((m) => m.state === 'capsule' || m.state === 'raft') || s.rays > 0) add('capsule');
  if (L.commitRay.some(Boolean)) add('ray');
  const tiles = s.tiles;
  if (tiles.includes('~')) add('stream');
  if (tiles.includes('m')) add('mud');
  if (tiles.includes('f')) add('fence');
  if (tiles.includes('x')) add('hot');
  if (/[\^><v]/.test(tiles)) add('oneway');
  if (tiles.includes('L')) add('legacy');
  // first room of a run: introduce the basics only; the rest appear as rooms bring them in
  const firstRoom = r.index === 0;
  const pick = firstRoom ? want.slice(0, 4) : want.slice(0, 3);
  for (const id of pick) r.seenTips.add(id);
  p.tips = pick; p.tipT = 0.4;
}

function tipCell(p: Play, id: string): number | null {
  const L = p.session.L, s = p.session.cur;
  const mob = s.mobs.find((m) => m.kind === id);
  if (mob) return idx(mob.c, mob.r);
  const tileChar: Record<string, RegExp> = { stream: /~/, mud: /m/, fence: /f/, hot: /x/, oneway: /[\^><v]/, legacy: /L/ };
  if (tileChar[id]) { const i = s.tiles.search(tileChar[id]); return i >= 0 ? i : null; }
  switch (id) {
    case 'commit': { const i = L.commitCells.findIndex((_, k) => s.commits & (1 << k)); return i >= 0 ? L.commitCells[i] : null; }
    case 'ray': { const i = L.commitRay.findIndex((x, k) => x && s.commits & (1 << k)); return i >= 0 ? L.commitCells[i] : null; }
    case 'vault': return L.vaultCells[0] ?? null;
    case 'gate': return L.gateCell;
    case 'block': return s.blocks[0] ?? null;
    case 'capsule': { const m = s.mobs.find((x) => x.state === 'capsule' || x.state === 'raft'); return m ? idx(m.c, m.r) : idx(s.hc, s.hr); }
    default: return idx(s.hc, s.hr);
  }
}

function showTipText(p: Play, cell: number, text: string) {
  const v = p.view.cellWorld(cell, 0.6).project(p.camera);
  const r = canvas.getBoundingClientRect();
  hud.tip('', { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height }, text, 'CHECK');
  p.tipT = 10;
}

function showTip(p: Play, id: string) {
  const i = tipCell(p, id);
  let target: { x: number; y: number } | null = null;
  if (i !== null) {
    const v = p.view.cellWorld(i, id === 'gate' ? 1.2 : 0.6).project(p.camera);
    const r = canvas.getBoundingClientRect();
    target = { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
  }
  hud.tip(id, target);
  p.tipT = 8;
}

// ---------------------------------------------------------------- hints
function doHint(p: Play) {
  if (p.phase !== 'play' || !p.session.playing) return;
  hud.toast('Finding a hint…', 600);
  setTimeout(() => {
    if (play !== p || !p.session.playing) return;
    const h = p.session.hint(1500);
    if (run && !run.seenTips.has('hint')) { run.seenTips.add('hint'); p.tips.unshift('hint'); p.tipT = 0; }
    if (!h.ok || !h.action || !h.at) { hud.toast(h.capped ? 'No hint found from here in time. Try Undo (Z) or Reset (R), then ask again. (No charge)' : 'No winning move from here. Undo (Z) or Reset (R). (No charge)', 2800, 'warn'); return; }
    const a = h.action;
    const dir: Dir = a === 'N' || a === 'E' || a === 'S' || a === 'W' ? a : p.session.cur.facing;
    p.ghost.show(h.at, dir, a);
    const what = a === 'R' ? 'Fire a container ray' : a === 'P' ? 'Use your power (E)' : a === '.' ? 'Wait' : 'Move';
    const wait = h.waits ? `Wait ${(h.waits * TICK_MS / 1000).toFixed(1)} s, then: ` : '';
    hud.toast(`${wait}${what} (−500)`, 2000);
  }, 30);
}

// ---------------------------------------------------------------- input
function doCmd(c: Cmd) {
  audio.unlock();
  switch (c) {
    case 'fullscreen':
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); else void document.documentElement.requestFullscreen?.().catch(() => {});
      return;
    case 'music': settings.music = !settings.music; saveSettings(); hud.toast(`${UI.music} ${settings.music ? 'ON' : 'OFF'}`, 900); return;
    case 'sfx': settings.sfx = !settings.sfx; saveSettings(); hud.toast(`${UI.sound} ${settings.sfx ? 'ON' : 'OFF'}`, 900); return;
    case 'admin': openAdmin(); return;
  }
  if (mode === 'attract' || mode === 'demo') { if (play?.onDemoEnd && mode === 'demo' && adminDemo) { stopAdminDemo(); return; } demoLoop = false; goTitle(); return; }
  if (screen) {
    if (c === 'confirm' || c === 'ray') screen.confirm?.();
    else if (c === 'pause' || c === 'back' || c === 'undo') screen.back?.(); // gamepad B = back in menus
    return;
  }
  const p = play;
  if (!p || mode !== 'room') return;
  if (p.phase === 'intro') { beginPlay(p); return; }
  if (p.phase !== 'play') return;
  if (hud.tipShowing) { hud.clearTip(); p.tipT = 0.2; }
  switch (c) {
    case 'ray': p.session.press('R'); break;
    case 'power': p.session.press('P'); break;
    case 'undo': if (p.session.undo()) { audio.sfx('undo'); p.ghost.hide(); p.view.onTick(p.session.cur, p.session.cur); } break;
    case 'reset': p.session.reset(); audio.sfx('reset'); p.ghost.hide(); p.view.onTick(p.session.cur, p.session.cur); break;
    case 'hint': doHint(p); break;
    case 'pause': pauseGame(); break;
  }
}

const input = new Input({
  dir(d) {
    audio.unlock();
    if (mode === 'attract' || mode === 'demo') { doCmd('back'); return; }
    if (screen) { if (screen.nav?.(d)) audio.sfx('menu'); return; }
    const p = play;
    if (!p || mode !== 'room') return;
    if (p.phase === 'intro') { beginPlay(p); }
    if (p.fly < 1) p.fly = 1;
    // tips stay up for their full time while you move; any other key dismisses them
    if (p.phase === 'play') p.session.press(d);
  },
  cmd: doCmd,
  any() {
    audio.unlock();
    screen?.any?.();
    if (mode === 'title') { titleIdleSince = performance.now(); demoLoop = false; }
  },
});

window.addEventListener('pointerdown', (e) => {
  audio.unlock();
  if (e.pointerType === 'touch' && !isTouch) { isTouch = true; if (mode === 'room' && play) { touchLayer.replaceChildren(touch); hud.setTouch(true); stage.resize(); } }
}, { capture: true });
attachSwipe(canvas, (d) => { if (mode === 'room' && play?.phase === 'play') { input.touchDir(null); play.session.press(d); } }, () => { if (mode === 'title') startBooth(); });

// ---------------------------------------------------------------- pause, idle, visibility
let pausedAt = 0;
function pauseGame() {
  const p = play;
  if (!p || mode !== 'room' || p.phase === 'done') return;
  if (p.phase !== 'play' && p.phase !== 'intro') return;
  p.phase = 'paused';
  pausedAt = performance.now();
  audio.setLayers({ idle: true });
  showScreen(SC.pauseScreen({
    resume: () => { p.phase = 'play'; showScreen(null); input.lastActivity = performance.now(); },
    restart: () => { p.session.reset(); p.phase = 'play'; showScreen(null); p.view.onTick(p.session.cur, p.session.cur); },
    how: () => showScreen(SC.howScreen(() => pauseGameAgain(p))),
    options: () => showOptions(() => pauseGameAgain(p)),
    rule: lessonFor(p.spec.floor).rule,
    quit: () => {
      const r = run;
      if (r?.mode === 'full' && !r.practice) store.saveProgress(progressOf(r));
      if (!r || r.practice) { goTitle(); return; }
      // quitting still ends on the teaching screen
      disposePlay(); mode = 'menu'; hudLayer.replaceChildren(); touchLayer.replaceChildren(); setTitleView(); audio.playTrack('title');
      run = null;
      showScreen(SC.endScreen(endInfo(r, 'You quit the run. Here is what it covered.'), goTitle));
    },
  }));
}
function pauseGameAgain(p: Play) { p.phase = 'play'; pauseGame(); }

let titleIdleSince = performance.now();
setInterval(() => {
  const now = performance.now();
  const idle = now - input.lastActivity;
  if (mode === 'room' && play) {
    if (play.phase === 'play' && idle > 90_000) pauseGame();
    else if (play.phase === 'lesson' && idle > 120_000) goTitle();
    else if (play.phase === 'paused' && now - Math.max(pausedAt, input.lastActivity) > 30_000) goTitle();
  } else if (mode === 'menu' && idle > 60_000) goTitle();
  else if (mode === 'title' && !screen?.root.classList.contains('modal') && now - Math.max(titleIdleSince, input.lastActivity) > (demoLoop ? 2000 : 20_000) && (demoLoop || !reducedMotion())) startAttract();
}, 250);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { pauseGame(); audio.suspend(); } else audio.resume();
});

let contextLost = false;
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); contextLost = true; pauseGame(); });
canvas.addEventListener('webglcontextrestored', () => {
  contextLost = false;
  if (play) { const p = play; p.view.dispose(); p.view = new RoomView(p.session.L, p.session.cur, { ...roomViewOpts(), labels: p.labels }); syncLabels(); p.ghost = new HintGhost(p.view.scene); stage.setView(roomViewFor(p)); }
  else if (mode === 'title' || mode === 'attract') { titleView = buildTitleView({ reducedMotion: reducedMotion() }); stage.setView(titleView); }
  hud.toast('Graphics restarted', 1500);
});

// auto quality: drop to Low if under 40 FPS for 3 seconds
let fpsAcc = 0, fpsFrames = 0, slowSecs = 0, fpsGrace = 2;
function fpsWatch(dt: number) {
  if (settings.quality !== 'auto' || stage.quality === 'low' || stage.frozen) return;
  if (fpsGrace > 0) { fpsGrace -= dt; return; }
  fpsAcc += dt; fpsFrames++;
  if (fpsAcc >= 1) {
    const fps = fpsFrames / fpsAcc;
    slowSecs = fps < 40 ? slowSecs + 1 : 0;
    fpsAcc = 0; fpsFrames = 0;
    if (slowSecs >= 3) { stage.setQuality('low'); hud.toast('Quality set to Low for smoother play', 2000); }
  }
}
function applyQuality() {
  const q = forcedLow || settings.quality === 'low' ? 'low' : 'high';
  stage.setQuality(q); slowSecs = 0; fpsGrace = 2;
}

// ---------------------------------------------------------------- screens
function setTitleView() {
  if (!titleView) titleView = buildTitleView({ reducedMotion: reducedMotion() });
  stage.setExposure(1.22);
  stage.setView({ scene: titleView.scene, camera: titleView.camera, layout: (w, h) => titleView!.layout(w, h), update: (t, dt) => { input.pollGamepad(performance.now()); titleView!.update(t, dt); fpsWatch(dt); } });
}

function goTitle() {
  adminDemo = false;
  if (attractOn) stopAttract();
  disposePlay();
  mode = 'title';
  attractStep = 0;
  titleIdleSince = performance.now();
  hudLayer.replaceChildren(); touchLayer.replaceChildren();
  setTitleView();
  audio.playTrack('title');
  audio.setLayers({ idle: false, tension: false, full: false });
  const prog = store.loadProgress();
  showScreen(SC.titleScreen({
    booth: startBooth, full: startFull, continueFull: prog && prog.room < FULL_ORDER.length ? () => continueFull(prog) : null,
    how: () => menu(SC.howScreen(goTitle)), scores: () => showScores(settings.defaultMode, goTitle), options: () => showOptions(goTitle), credits: () => menu(SC.creditsScreen(goTitle, LICENSES)),
    logoTap: openAdmin,
  }, Math.max(store.hiScore('booth'), store.hiScore('full')), false));
}

function menu(s: SC.Screen) { mode = mode === 'room' ? 'room' : 'menu'; showScreen(s); }

function showScores(m: store.Mode, back: () => void, highlight?: string, backLabel?: string) {
  menu(SC.scoresScreen({ boards: { booth: store.loadBoard('booth'), full: store.loadBoard('full') }, mode: m, highlight, back, backLabel }));
}
function showOptions(back: () => void) {
  const prevMode = mode;
  showScreen(SC.optionsScreen(settings, (s) => { Object.assign(settings, s); saveSettings(); applyQuality(); }, back));
  if (prevMode !== 'room') mode = 'menu';
}

function startBooth() { audio.unlock(); store.saveProgress(store.loadProgress()); run = newRun('booth', BOOTH_ORDER.slice()); startRoom(run.rooms[0]); }
function startFull() { audio.unlock(); store.saveProgress(null); run = newRun('full', FULL_ORDER.slice()); startRoom(run.rooms[0]); }
function continueFull(pr: store.Progress) {
  audio.unlock();
  run = newRun('full', FULL_ORDER.slice());
  Object.assign(run, { index: pr.room, score: pr.score, lives: Math.max(1, pr.lives), stars: pr.stars, hints: pr.hints, undos: pr.undos, runId: pr.runId, secondsBefore: pr.seconds, threeStars: pr.threeStarStreak });
  startRoom(run.rooms[run.index]);
}

function endRun(complete: boolean) {
  const r = run;
  disposePlay();
  mode = 'menu';
  hudLayer.replaceChildren(); touchLayer.replaceChildren();
  setTitleView();
  audio.playTrack('title');
  if (!r) { goTitle(); return; }
  if (r.mode === 'full' && !r.practice) store.saveProgress(null);
  const roomsCleared = r.stars.filter((x) => x).length;
  const stars = r.stars.reduce((a, b) => a + (b || 0), 0);
  const record = (name: string): store.ScoreRecord => {
    const base = { gameId: GAME.id, gameVersion: GAME.version, eventId: settings.eventId, mode: r.mode, playerName: name, score: r.score, roomsCleared, stars, hintsUsed: r.hints, undos: r.undos, durationSec: Math.round(r.secondsBefore), timestampISO: new Date().toISOString(), runId: r.runId };
    return { ...base, checksum: store.checksum(base) };
  };
  const toEnd = () => showScreen(SC.endScreen(endInfo(r, complete ? 'Run complete: every model trained, checked and safe.' : 'Game over. You still learned something:'), goTitle));
  const afterName = (saved: boolean) => showScores(r.mode, toEnd, saved ? r.runId : undefined, 'Continue');
  const next = () => {
    if (!r.practice && store.qualifies(r.mode, r.score)) {
      audio.stinger('highscore');
      showScreen(SC.nameEntryScreen({ score: r.score, check: (n) => checkName(n, settings.blocklist), save: (n) => { store.addScore(record(n)); afterName(true); }, skip: () => afterName(false) }));
    } else afterName(false);
  };
  const over = () => showScreen(SC.runOverScreen({ complete, score: r.score, rooms: roomsCleared, stars, next }));
  // missed questions come back before the run ends
  if (r.retry.length && !r.practice) { const qs = r.retry.splice(0); askQuestions(qs, over, 'Second try', r); }
  else over();
  run = null;
}

/** End screen content: what the player can now do, every miss with its answer, where to go next. */
function endInfo(r: Run, outcome: string) {
  const reached = [...r.floorsSeen].filter((f) => f >= 1).sort((a, b) => a - b);
  const floors = reached.length ? reached : [1];
  const youCan = floors.slice(-3).map((f) => `You can now ${lessonFor(f).youCan}`);
  const docs = [...new Set([...floors.flatMap((f) => lessonFor(f).product.docs), ...NEXT_STEP.docs])].slice(0, 5);
  return { outcome, youCan, misses: r.misses.map(({ what, answer, why, fixed }) => ({ what, answer, why, fixed })), docs };
}

// ---------------------------------------------------------------- attract mode
// After 20 s on the title with no input (not with reduced motion on, system or Options), the solver
// plays the first booth rooms with their stored winning moves, through the real simulation, then
// the title comes back. Kiosk mode adds the high scores and how to play. While it runs nothing is
// saved and the sound is off. Any key, click, tap or gamepad button ends it at once, and that input
// does nothing else. demo=1 in the query (or the hash) starts it after 2 s on the title and loops
// it until the first input; label=0 hides the DEMO label (for recording clips).
const demoQuery = new URLSearchParams(location.search);
const demoOpt = (k: string) => demoQuery.get(k) ?? params.get(k);
const DEMO_URL = demoOpt('demo') === '1';
let demoLoop = DEMO_URL;
const DEMO_ROOMS = BOOTH_ORDER.slice(0, 3).filter((id) => parOf(id).solution);
const demoTag = el('div', 'demo-tag glass', 'DEMO · press any key');
demoTag.hidden = true;
demoTag.setAttribute('aria-hidden', 'true');
if (demoOpt('label') !== '0') document.body.append(demoTag);
let attractOn = false;
let attractStartedAt = 0;
let attractStep = 0;
let attractTimer = 0;
const attractActive = () => attractOn && !adminDemo && (mode === 'attract' || mode === 'demo');
function startAttract() {
  if (mode !== 'title') return;
  attractOn = true;
  attractStartedAt = performance.now();
  store.storageLock.on = true;
  audio.settings = { ...settings, mute: true }; audio.applySettings();
  demoTag.hidden = false;
  demoTag.classList.toggle('still', reducedMotion());
  mode = 'attract';
  attractStep = 0;
  nextAttract();
}
function stopAttract() {
  attractOn = false;
  clearTimeout(attractTimer);
  store.storageLock.on = DEMO_URL;
  audio.settings = settings; audio.applySettings();
  demoTag.hidden = true;
}
function nextAttract() {
  clearTimeout(attractTimer);
  if (!attractOn || (mode !== 'attract' && mode !== 'demo')) return;
  const step = attractStep++;
  if (step < DEMO_ROOMS.length) {
    const id = DEMO_ROOMS[step];
    startRoom(id, { demo: [...parOf(id).solution] as Action[], onDemoEnd: () => { mode = 'attract'; attractTimer = window.setTimeout(nextAttract, 900); } });
    mode = 'demo';
    return;
  }
  const extra = step - DEMO_ROOMS.length;
  if (!settings.kiosk || demoLoop || extra > 1) { goTitle(); return; }
  disposePlay(); hudLayer.replaceChildren(); touchLayer.replaceChildren(); setTitleView(); mode = 'attract';
  audio.playTrack('title');
  if (extra === 0) showScreen(SC.scoresScreen({ boards: { booth: store.loadBoard('booth'), full: store.loadBoard('full') }, mode: settings.defaultMode, back: goTitle, backLabel: UI.attractPress }), false);
  else showScreen(SC.howScreen(goTitle, UI.attractPress), false);
  attractTimer = window.setTimeout(nextAttract, 9000);
}
// Ends the demo on the first real key, click or tap and swallows it (and its keyup or click), so it
// does not also press a title button. Pointer moves and the wheel only restart the idle clock.
let swallowKey: string | null = null;
let swallowPointerUntil = 0;
const DEMO_STARTS = new Set(['keydown', 'pointerdown', 'mousedown', 'touchstart', 'contextmenu']);
function onDemoInput(e: Event) {
  if (!e.isTrusted) return;
  const t = e.type, now = performance.now();
  const stop = () => { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); };
  if (t === 'keyup') { if (swallowKey === (e as KeyboardEvent).code) { swallowKey = null; stop(); } return; }
  if (t !== 'keydown' && t !== 'pointermove' && t !== 'wheel' && now < swallowPointerUntil) { if (t === 'click') swallowPointerUntil = 0; stop(); return; }
  if (!DEMO_STARTS.has(t)) { if (mode === 'title') titleIdleSince = now; return; }
  demoLoop = false;
  if (mode === 'title') titleIdleSince = now;
  if (!attractActive()) return;
  stop();
  if (t === 'keydown') swallowKey = (e as KeyboardEvent).code; else swallowPointerUntil = now + 1000;
  goTitle();
}
for (const t of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click', 'contextmenu', 'wheel', 'pointermove']) window.addEventListener(t, onDemoInput, { capture: true, passive: false });

// ---------------------------------------------------------------- admin
let adminDemo = false;
function stopAdminDemo() { adminDemo = false; goTitle(); openAdmin(); }
function openAdmin() {
  if (play && mode === 'room') pauseGame();
  const back = () => { if (play && mode === 'room') pauseGame(); else goTitle(); };
  const roomsList = [...ROOMS.values()].filter((r) => r.solve !== false).sort((a, b) => a.floor - b.floor || a.room - b.room).map((r) => ({ id: r.id, label: `${r.floor === 6 ? 'Final' : r.floor === 0 ? 'Test' : `F${r.floor} R${r.room}`} · ${r.name}${BOOTH_ORDER.includes(r.id) ? ' (booth)' : ''}` }));
  const prevMode = mode;
  showScreen(adminScreen({
    settings, change: (s) => { Object.assign(settings, s); saveSettings(); applyQuality(); },
    rooms: roomsList,
    playRoom: (id) => { run = newRun('booth', [id], true); startRoom(id); },
    demoRoom: (id) => { const sol = parOf(id).solution; if (!sol) { hud.toast('No stored solution for that room', 1500); return; } adminDemo = true; startRoom(id, { demo: [...sol] as Action[], onDemoEnd: () => setTimeout(stopAdminDemo, 1200) }); },
    exportJSON: store.exportJSON, exportCSV: store.exportCSV, importJSON: store.importJSON, clearBoards: store.clearBoards,
    beatPreview: () => showScreen(beatPreviewScreen({
      play: (id) => { audio.unlock(); audio.playTrack(id, { restart: true }); },
      stop: () => audio.stopMusic(), sting: (s) => { audio.unlock(); audio.stinger(s, 3); }, layers: (l) => audio.setLayers(l),
      back: () => { audio.setLayers({ idle: false, tension: false, full: false }); openAdmin(); },
    })),
    back,
  }));
  if (prevMode !== 'room') mode = 'menu';
}

// ---------------------------------------------------------------- test hooks
let frames = 0;
stage.onFrame = () => { frames++; };
const fitProbe = new THREE.Vector3();
// Only in an automated browser (navigator.webdriver: Playwright): a player at a booth gets no console API
// that could feed moves, skip rooms or post scores.
if (navigator.webdriver) (window as unknown as { __sns: unknown }).__sns = {
  get frames() { return frames; },
  /** Tests: attract mode state. */
  get attract() { return { on: attractOn, startedAt: attractStartedAt, loop: demoLoop, url: DEMO_URL, label: !demoTag.hidden && demoTag.isConnected, locked: store.storageLock.on, muted: audio.settings.mute, room: play?.spec.id ?? null }; },
  /** Tests: pretend the title has been idle for ms. */
  demoIdle: (ms: number) => { titleIdleSince -= ms; input.lastActivity -= ms; },
  get screen() { return mode; },
  get phase() { return play?.phase ?? null; },
  get state() { const s = play?.session.cur; return s ? { hints: play!.session.stats.hints, hc: s.hc, hr: s.hr, facing: s.facing, status: s.status, taken: s.taken, rays: s.rays, vaults: s.vaults, released: s.released, tick: s.tick, blocks: s.blocks.slice(), moves: play!.session.stats.moves, undos: play!.session.stats.undos } : null; },
  get run() { return run ? { mode: run.mode, index: run.index, score: run.score, lives: run.lives, rooms: run.rooms.length, misses: run.misses.map((m) => ({ key: m.key, fixed: m.fixed })), retry: run.retry.map((q) => q.id), policy: run.policy } : null; },
  /** Tests: the room's card labels and trap cells. */
  get evidence() { return play ? { reviewed: play.reviewed, tampered: play.tampered, tamperedCells: play.session.L.tamperedCells.slice(), decoys: play.session.L.decoyCells.slice() } : null; },
  /** Tests: jump to the review after a floor (product card + check). */
  review: (floor: number) => floorReview(floor, goTitle),
  get audio() { return { level: audio.level(), state: audio.state, notes: audio.notes, sfx: audio.sfxCount, lastSfx: audio.lastSfx, track: audio.track }; },
  get labels() { return play ? play.view.labelCount : null; },
  get quality() { return stage.quality; },
  rooms: () => ({ full: FULL_ORDER, booth: BOOTH_ORDER, all: [...ROOMS.keys()] }),
  solution: (id: string) => parOf(id).solution,
  play: (id: string) => { run = newRun('booth', [id], true); startRoom(id, { intro: false }); },
  /** Tests: feed the stored solution from the current state as if typed (counts as normal play). */
  feed: (actions: string) => { if (play) { play.session.reset(); play.demo = [...actions] as Action[]; play.demoI = 0; play.scripted = true; } },
  demo: (id: string) => { const sol = parOf(id).solution; startRoom(id, { demo: [...sol] as Action[] }); },
  startBooth: () => startBooth(),
  finishRun: () => endRun(true),
  boards: () => ({ booth: store.loadBoard('booth'), full: store.loadBoard('full') }),
  /** Tests: replay every stored solution through the bundled simulation; returns failures. */
  verifyAll: () => {
    const bad: string[] = [];
    for (const id of FULL_ORDER) {
      const { level, state } = loadLevel(ROOMS.get(id)!);
      let st = state;
      for (const a of parOf(id).solution) st = stepSim(level, st, a as Action);
      if (st.status !== 'cleared') bad.push(id);
    }
    return { checked: FULL_ORDER.length, bad };
  },
  tune: (o: Parameters<Stage['tune']>[0]) => stage.tune(o),
  boardOverflow() {
    const cam = play?.camera ?? stillCam;
    if (!cam) return null;
    let worst = 0;
    const pts: [number, number, number][] = [[0, 1.95, -6.3]];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0, 0.8]) pts.push([sx * 6.5, y, sz * 6.5]);
    for (const [x, y, z] of pts) { fitProbe.set(x, y, z).project(cam); worst = Math.max(worst, Math.abs(fitProbe.x), Math.abs(fitProbe.y)); }
    return worst;
  },
};

// ---------------------------------------------------------------- still / test rooms (parity)
let stillCam: THREE.PerspectiveCamera | null = null;
function showStill(id: string) {
  const spec = ROOMS.get(id)!;
  const { level, state } = loadLevel(spec);
  const view = new RoomView(level, state, roomViewOpts());
  const cam = (stillCam = new THREE.PerspectiveCamera(REF.fov, 16 / 9, 0.1, 200));
  mode = 'still';
  stage.setExposure(themeOf(spec.theme).exposure);
  stage.setView({ scene: view.scene, camera: cam, layout: (w, h) => frameRoom(cam, w / h), update: (t, dt) => view.update(state, state, 1, t, dt, amount()) });
  const pill = el('div', 'glass room-pill', '', el('span', 'pill-red', 'REFERENCE ROOM'), el('span', 'pill-text', `${spec.name} · visual test room`));
  const back = SC.button('Back to title (Esc)', goTitle, 'mbtn btn-back');
  hudLayer.replaceChildren(pill, back);
  showScreen({ root: el('div'), back: goTitle, confirm: goTitle });
}

// ---------------------------------------------------------------- boot
const startId = params.get('room');
if (startId && ROOMS.get(startId)?.solve === false) showStill(startId);
else if (startId && ROOMS.has(startId)) { run = newRun('booth', [startId], true); startRoom(startId, { intro: params.get('intro') !== '0' }); }
else goTitle();
void col; void row;
