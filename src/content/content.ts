// All player-facing text. Every line that names a product or describes what it does is listed,
// with its source, in docs/facts.md.
// Room names, concept lines and takeaways live in the room files (levels/); they name no products.
import { OPEN_EDITION } from '../brand';

export const GAME = {
  id: 'signed-and-sealed',
  version: '1.0.0',
  storagePrefix: 'sns.',
  title: 'SIGNED & SEALED',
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
  commits: 'Commits',
  rays: 'Container rays',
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
  objective: 'Collect every reviewed commit, take the signed release, exit through the deploy gate.',
  objectiveReleased: 'Release signed. Walk out through the deploy gate.',
  objectiveVaultOpen: 'Vault open. Take the signed release.',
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
  commit: { id: 'commit', text: 'Each commit has a fingerprint over it. Take only the ones on the reviewed list (top right) to open the vault.' },
  vault: { id: 'vault', text: 'The vault builds from your commits and signs the release.' },
  gate: { id: 'gate', text: 'The deploy gate verifies the release before it lets it out.' },
  relay: { id: 'relay', text: 'Orange RELAY tiles change whatever crosses them. Once you carry the signed release, walk around them.' },
  block: { id: 'block', text: 'Config blocks can be pushed. Use them to block a line of sight.' },
  zombie: { id: 'zombie', text: 'A zombie process has exited, but its parent hasn’t collected it yet. Here it blocks the way.' },
  eye: { id: 'eye', text: 'A zero-day is a flaw nobody has patched yet. Limit its exposure.' },
  daemon: { id: 'daemon', text: 'Patrol daemons watch straight ahead. Cross while their back is turned.' },
  cron: { id: 'cron', text: 'Cron jobs run on a schedule. Make one stall where it shields you.' },
  monolith: { id: 'monolith', text: 'Legacy monoliths resist change, but you can steer where they land.' },
  runaway: { id: 'runaway', text: 'Runaway processes charge anything in line. Stay out of their path.' },
  rootkit: { id: 'rootkit', text: 'Rootkits hide until the end. Plan your last commit before they wake.' },
  bomb: { id: 'bomb', text: 'Logic bombs fire on a trigger. Block their line before the last commit.' },
  capsule: { id: 'capsule', text: 'Containers isolate workloads: a captured process is harmless for eight seconds.' },
  stream: { id: 'stream', text: 'Data streams flow one way. A capsule makes a short-lived raft.' },
  mud: { id: 'mud', text: 'Latency slows everyone down. Allow extra time when you cross.' },
  fence: { id: 'fence', text: 'Glass fences stop movement, not sight: gazes, rays and shots pass through.' },
  hot: { id: 'hot', text: 'Overheated nodes are off limits. Only a bridge gets you across.' },
  oneway: { id: 'oneway', text: 'One-way routes are hard to undo. Push with care.' },
  legacy: { id: 'legacy', text: 'Legacy blocks bar the way. One refactor can open the right path.' },
  ray: { id: 'ray', text: 'Ray commits add two container rays. Spend them wisely.' },
  bridge: { id: 'bridge', text: 'Service Mesh Bridge: span one data stream or hot path tile.' },
  hammer: { id: 'hammer', text: 'Refactor Hammer: break one legacy block. Only one is the right one.' },
  rewrite: { id: 'rewrite', text: 'Route Rewrite: reverse the direction of one one-way tile.' },
  hint: { id: 'hint', text: 'Hint: here is a next move that still wins.' },
};

export interface FloorInfo { floor: number; name: string }
/** Floor names (intro and floor cards). What each floor teaches, and the real tools, are in learning.ts. */
export const FLOORS: FloorInfo[] = [
  { floor: 1, name: 'Source Repo' },
  { floor: 2, name: 'Build Pipeline' },
  { floor: 3, name: 'Signing Vault' },
  { floor: 4, name: 'Image Registry' },
  { floor: 5, name: 'Cluster Admission' },
  { floor: 6, name: 'The Tampered Build' },
];

export const HOW_TO_PLAY = [
  { title: 'Move', text: 'Arrows / WASD, D-pad or swipe. One tile at a time.' },
  { title: 'Push', text: 'Walk into config blocks and capsules to push them. No pulling.' },
  { title: 'Ray', text: 'Space / A fires a container ray: capture an enemy for 8 seconds.' },
  { title: 'Commits → vault → gate', text: 'Collect every reviewed commit, take the signed release, exit through the gate.' },
  { title: 'Check before you take', text: 'Read the label over a commit or a vault (its fingerprint, its builder) and compare it with the HUD. The gate checks it too, and stops a wrong one.' },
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
