// All player-facing text. Every line that names a product or describes what it does is listed,
// with its source, in docs/facts.md.
// Room names, concept lines and takeaways live in the room files (levels/); they name no products.
import { OPEN_EDITION } from '../brand';

export const GAME = {
  id: 'model-behavior',
  /** Names this game had before; their saved data and score files still load. */
  oldIds: ['signed-and-sealed'],
  version: '1.0.0',
  storagePrefix: 'mb.',
  oldStoragePrefix: 'sns.',
  title: 'MODEL BEHAVIOR',
  subtitle: 'Open Source Tech Arcade',
} as const;

export const UI = {
  start: 'Press Start',
  startHint: 'Enter, Space, A or tap',
  boothRun: 'Booth Run',
  boothRunNote: '5 rooms · about 5 minutes',
  fullRun: 'Full Run',
  fullRunNote: '25 rooms + the final room',
  continueRun: 'Continue Full Run',
  howToPlay: 'How to play',
  highScores: 'High scores',
  options: 'Options',
  credits: 'Credits',
  resume: 'Resume',
  restart: 'Restart room',
  quit: 'Quit to title',
  paused: 'Paused',
  score: 'Score',
  hi: 'HI',
  lives: 'Lives',
  commits: 'Data cards',
  rays: 'Capture rays',
  power: 'Power',
  moves: 'Moves',
  par: 'Par',
  time: 'Time',
  music: 'Music',
  sound: 'Sound',
  reset: 'Reset',
  undo: 'Undo',
  hint: 'Hint',
  roomClear: 'Room clear',
  gameOver: 'Game over',
  runComplete: 'Run complete',
  enterName: 'Enter your name',
  nameRules: '3–12 letters, digits, spaces or hyphens',
  nameTaken: 'Please choose a different name',
  newHigh: 'New high score!',
  save: 'Save',
  skip: 'Skip',
  back: 'Back',
  objective: 'Collect the true data cards, train the model in the lab, leave through the gate.',
  objectiveReleased: 'Model ready. Take it out through the gate.',
  objectiveVaultOpen: 'Lab open. Walk in to train the model.',
  caught: 'Caught!',
  logoPlaceholder: 'LOGO PLACEHOLDER',
  whatYouLearned: 'What you learned',
  boothCta: 'Want the real thing? Ask us for a demo at the booth.',
  tapToContinue: 'Press any key or tap to continue',
  attractPress: 'Press Start to play',
} as const;

export interface Tip { id: string; text: string }

/** One-line tech tips (≤ 14 words) shown the first time each enemy, tile or power appears. */
export const TIPS: Record<string, Tip> = {
  commit: { id: 'commit', text: 'Each data card says something. Collect the true ones: the model learns from them.' },
  vault: { id: 'vault', text: 'The lab opens when you have the data. Walk in to train the model.' },
  gate: { id: 'gate', text: 'Take the trained model out through the gate. There it starts answering people.' },
  relay: { id: 'relay', text: 'Orange TRICK tiles slip hidden instructions into the model. Carry it around them.' },
  block: { id: 'block', text: 'Crates can be pushed. Use them to block a line of sight.' },
  zombie: { id: 'zombie', text: 'A Stuck Process has frozen in place. It just blocks the way.' },
  eye: { id: 'eye', text: 'Watcher Eyes see along their lines. Block their view with a crate.' },
  daemon: { id: 'daemon', text: 'Patrol Bots watch straight ahead. Cross while their back is turned.' },
  cron: { id: 'cron', text: 'Clockwork Bots walk the same loop on a timer. Make one stop where it shields you.' },
  monolith: { id: 'monolith', text: 'Monoliths are big and slow, but you can steer where they land.' },
  runaway: { id: 'runaway', text: 'Runaway Bots charge anything in line. Stay out of their path.' },
  rootkit: { id: 'rootkit', text: 'Lurkers hide until the end. Plan which data card you pick up last.' },
  bomb: { id: 'bomb', text: 'Turrets fire once the lab opens. Block their line before the last card.' },
  capsule: { id: 'capsule', text: 'A capture ray locks a bot in a capsule for eight seconds.' },
  stream: { id: 'stream', text: 'Data streams flow one way. A capsule makes a short-lived raft.' },
  mud: { id: 'mud', text: 'Slow tiles slow everyone down. Allow extra time when you cross.' },
  fence: { id: 'fence', text: 'Glass fences stop movement, not sight: gazes, rays and shots pass through.' },
  hot: { id: 'hot', text: 'Overheated tiles are off limits. Only a bridge gets you across.' },
  oneway: { id: 'oneway', text: 'One-way tiles only go with the arrow. Push with care.' },
  legacy: { id: 'legacy', text: 'Old blocks bar the way. One hammer hit can open the right path.' },
  ray: { id: 'ray', text: 'Blue data cards also give two capture rays. Spend them wisely.' },
  bridge: { id: 'bridge', text: 'Bridge: span one data stream or hot tile.' },
  hammer: { id: 'hammer', text: 'Hammer: break one old block. Only one is the right one.' },
  rewrite: { id: 'rewrite', text: 'Flip: reverse the direction of one one-way tile.' },
  hint: { id: 'hint', text: 'Hint: here is a next move that still wins.' },
};

export interface FloorInfo { floor: number; name: string }
/** Floor names (intro and floor cards). What each floor teaches, and the real tools, are in learning.ts. */
export const FLOORS: FloorInfo[] = [
  { floor: 1, name: 'Training Data' },
  { floor: 2, name: 'The LLM' },
  { floor: 3, name: 'Inference' },
  { floor: 4, name: 'Hallucinations & RAG' },
  { floor: 5, name: 'Guardrails' },
  { floor: 6, name: 'Fine-Tuning' },
];

export const HOW_TO_PLAY = [
  { title: 'Move', text: 'Arrows / WASD, D-pad or swipe. One tile at a time.' },
  { title: 'Push', text: 'Walk into crates and capsules to push them. No pulling.' },
  { title: 'Ray', text: 'Space / A fires a capture ray: lock a bot in a capsule for 8 seconds.' },
  { title: 'Data → lab → gate', text: 'Collect the data cards, walk into the lab to train the model, take it out through the gate.' },
  { title: 'Read before you take', text: 'Every card, model and document store has a label. Read it: the gate stops a false card, a mystery model or old documents.' },
] as const;

export const CREDITS: readonly string[] = OPEN_EDITION ? [
  'Game design, code, 3D models and procedural music: Benny Fields.',
  'Red Hat Display, Red Hat Text and Red Hat Mono fonts: SIL Open Font License 1.1.',
  'three.js (MIT License).',
  'An independent project, not affiliated with or endorsed by Red Hat, Inc. Red Hat and its product names are trademarks of Red Hat, Inc.',
  'Mechanics inspired by classic room-clearing puzzle games. No characters, art, music or rooms from any existing game.',
] : [
  'Game design, code, 3D models and procedural music: made for Red Hat by Benny Fields.',
  'Red Hat Display, Red Hat Text and Red Hat Mono fonts: SIL Open Font License 1.1.',
  'three.js (MIT License).',
  'The Red Hat logo is a trademark of Red Hat, Inc.',
  'Mechanics inspired by classic room-clearing puzzle games. No characters, art, music or rooms from any existing game.',
];

/** Room score: clear + up to parMoves / parTime (full at or under par, zero at 2× par) + bonuses. */
export const SCORE = {
  clear: 1000, parMoves: 500, parTime: 500, noUndo: 300, noHint: 300, rayLeft: 100,
  undoPenalty: 25, hintPenalty: 500, mistakePenalty: 300,
} as const;
