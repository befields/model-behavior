// All player-facing text. Anything that names a product or describes what it does is tagged
// TODO-VERIFY until checked against docs.redhat.com in a real browser (list in docs/facts.md).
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
  hint: 'Lightspeed hint',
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
  objective: 'Collect every commit, take the signed release, exit through the deploy gate.',
  objectiveReleased: 'Release signed. Walk out through the deploy gate.',
  objectiveVaultOpen: 'Vault open. Take the signed release.',
  caught: 'Caught!',
  logoPlaceholder: 'LOGO PLACEHOLDER',
  whatYouSecured: 'What you secured today',
  boothCta: 'Want the real thing? Ask us for a demo at the booth. [placeholder: booth call to action]',
  tapToContinue: 'Press any key or tap to continue',
  attractPress: 'Press Start to play',
} as const;

export interface Tip { id: string; text: string; verify?: 'TODO-VERIFY' }

/** One-line tech tips (≤ 14 words) shown the first time each enemy, tile or power appears. */
export const TIPS: Record<string, Tip> = {
  commit: { id: 'commit', text: 'Every change starts as a commit. Collect them all to open the vault.' },
  vault: { id: 'vault', text: 'The pipeline vault holds the signed release. Your commits unlock it.' },
  gate: { id: 'gate', text: 'Only a signed release may pass the deploy gate.' },
  block: { id: 'block', text: 'Config blocks can be pushed. Use them to block a line of sight.' },
  zombie: { id: 'zombie', text: 'Zombie processes linger after their parent exits. Contain them or work around them.' },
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
  fence: { id: 'fence', text: 'Segmentation stops movement, not visibility. Gazes pass through network fences.' },
  hot: { id: 'hot', text: 'Overheated nodes are off limits. Only a bridge gets you across.' },
  oneway: { id: 'oneway', text: 'One-way routes are hard to undo. Push with care.' },
  legacy: { id: 'legacy', text: 'Legacy blocks bar the way. One refactor can open the right path.' },
  ray: { id: 'ray', text: 'Ray commits add two container rays. Spend them wisely.' },
  bridge: { id: 'bridge', text: 'Service Mesh Bridge: span one data stream or hot path tile.' },
  hammer: { id: 'hammer', text: 'Refactor Hammer: break one legacy block. Only one is the right one.' },
  rewrite: { id: 'rewrite', text: 'Route Rewrite: reverse the direction of one one-way tile.' },
  hint: { id: 'hint', text: 'Red Hat Lightspeed hint: here is a next move that still wins.', verify: 'TODO-VERIFY' },
};

export interface FloorInfo { floor: number; name: string; product: string; takeaway: string; verify: 'TODO-VERIFY' }
/** Floor names and the product area each floor nods to (intro cards, end screen). */
export const FLOORS: FloorInfo[] = [
  { floor: 1, name: 'Source Repo', product: 'Source control', takeaway: 'Every change starts as a commit you can trace.', verify: 'TODO-VERIFY' },
  { floor: 2, name: 'Build Pipeline', product: 'Red Hat OpenShift Pipelines', takeaway: 'Pipelines turn commits into builds, step by step.', verify: 'TODO-VERIFY' },
  { floor: 3, name: 'Signing Vault', product: 'Red Hat Trusted Artifact Signer', takeaway: 'Signing shows who built a release and that it was not changed.', verify: 'TODO-VERIFY' },
  { floor: 4, name: 'Image Registry', product: 'Red Hat Quay', takeaway: 'A registry stores the images you deploy; keep them trusted.', verify: 'TODO-VERIFY' },
  { floor: 5, name: 'Cluster Admission', product: 'Red Hat Advanced Cluster Security for Kubernetes', takeaway: 'Admission checks decide what is allowed to run.', verify: 'TODO-VERIFY' },
  { floor: 6, name: 'The Tampered Build', product: 'Software supply chain security', takeaway: 'A release must be re-signed whenever the build changes.', verify: 'TODO-VERIFY' },
];

export const HOW_TO_PLAY = [
  { title: 'Move', text: 'Arrows / WASD, D-pad or swipe. One tile at a time.' },
  { title: 'Push', text: 'Walk into config blocks and capsules to push them. No pulling.' },
  { title: 'Ray', text: 'Space / A fires a container ray: capture an enemy for 8 seconds.' },
  { title: 'Commits → vault → gate', text: 'Collect every commit, take the signed release, exit through the gate.' },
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
  undoPenalty: 25, hintPenalty: 500,
} as const;
