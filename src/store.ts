// Everything kept in localStorage, under the "mb." prefix ("sns." before the rename; copied over once). Every access is in try/catch and
// tolerant of missing, corrupt or hand-edited data (private mode, kiosk lockdowns, quota).
import { GAME } from './content/content';

const P = GAME.storagePrefix;
/** Attract (demo) mode never writes: on while the demo plays, and for the whole page when opened with demo=1. */
const demoPage = () => { try { return new URLSearchParams(location.search).get('demo') === '1' || new URLSearchParams(location.hash.slice(1)).get('demo') === '1'; } catch { return false; } };
export const storageLock = { on: demoPage() };
/** Once: copy data saved under the game's old name, so scores and settings survive the rename. */
(function migrate() {
  if (storageLock.on) return;
  try {
    const old = GAME.oldStoragePrefix;
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith(old)) keys.push(k); }
    for (const k of keys) { const nk = P + k.slice(old.length); const v = localStorage.getItem(k); if (v !== null && localStorage.getItem(nk) === null) localStorage.setItem(nk, v); }
  } catch { /* storage unavailable */ }
})();
const knownId = (id: unknown) => id === GAME.id || (GAME.oldIds as readonly unknown[]).includes(id);
function read<T>(key: string, fallback: T, check: (v: unknown) => v is T): T {
  try {
    const raw = localStorage.getItem(P + key);
    if (raw === null) return fallback;
    const v: unknown = JSON.parse(raw);
    return check(v) ? v : fallback;
  } catch { return fallback; }
}
function write(key: string, v: unknown) { if (storageLock.on) return; try { localStorage.setItem(P + key, JSON.stringify(v)); } catch { /* storage unavailable */ } }
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

// ---------- settings ----------
export type Mode = 'booth' | 'full';
export interface Settings {
  music: boolean; sfx: boolean; mute: boolean;
  musicVol: number; sfxVol: number; masterVol: number;
  quality: 'auto' | 'high' | 'low';
  reducedMotion: 'system' | 'on' | 'off';
  classic: boolean; // ray commits look like normal commits
  kiosk: boolean;
  defaultMode: Mode;
  eventId: string;
  blocklist: string[];
}
export const DEFAULT_SETTINGS: Settings = {
  music: true, sfx: true, mute: false, musicVol: 0.7, sfxVol: 0.8, masterVol: 0.9,
  quality: 'auto', reducedMotion: 'system', classic: false, kiosk: false, defaultMode: 'booth', eventId: 'local',
  blocklist: [],
};
const clamp01 = (n: unknown, d: number) => (typeof n === 'number' && n >= 0 && n <= 1 ? n : d);
export function loadSettings(): Settings {
  const v = read<Record<string, unknown>>('settings', {}, isObj);
  const d = DEFAULT_SETTINGS;
  const bool = (k: keyof Settings) => (typeof v[k] === 'boolean' ? (v[k] as boolean) : (d[k] as boolean));
  return {
    music: bool('music'), sfx: bool('sfx'), mute: bool('mute'),
    musicVol: clamp01(v.musicVol, d.musicVol), sfxVol: clamp01(v.sfxVol, d.sfxVol), masterVol: clamp01(v.masterVol, d.masterVol),
    quality: v.quality === 'high' || v.quality === 'low' ? v.quality : 'auto',
    reducedMotion: v.reducedMotion === 'on' || v.reducedMotion === 'off' ? v.reducedMotion : 'system',
    classic: bool('classic'), kiosk: bool('kiosk'),
    defaultMode: v.defaultMode === 'full' ? 'full' : 'booth',
    eventId: typeof v.eventId === 'string' && /^[A-Za-z0-9 _-]{1,32}$/.test(v.eventId) ? v.eventId : d.eventId,
    blocklist: Array.isArray(v.blocklist) ? v.blocklist.filter((w): w is string => typeof w === 'string' && /^[A-Z0-9 -]{2,12}$/.test(w)).slice(0, 500) : [],
  };
}
export function saveSettings(s: Settings) { write('settings', s); }

// ---------- full-run progress ----------
export interface Progress { room: number; score: number; lives: number; stars: number[]; hints: number; undos: number; startedISO: string; runId: string; seconds: number; threeStarStreak: number }
export function loadProgress(): Progress | null {
  const v = read<Record<string, unknown> | null>('progress', null, (x): x is Record<string, unknown> | null => x === null || isObj(x));
  if (!v) return null;
  const n = (k: string) => (typeof v[k] === 'number' && Number.isFinite(v[k]) && (v[k] as number) >= 0 ? (v[k] as number) : -1);
  if (n('room') < 0 || n('score') < 0 || n('lives') < 0 || !Array.isArray(v.stars) || typeof v.runId !== 'string') return null;
  return {
    room: n('room'), score: n('score'), lives: Math.min(9, n('lives')), stars: (v.stars as unknown[]).map((x) => (typeof x === 'number' && x >= 0 && x <= 3 ? x : 0)),
    hints: Math.max(0, n('hints')), undos: Math.max(0, n('undos')), startedISO: typeof v.startedISO === 'string' ? v.startedISO : new Date().toISOString(),
    runId: v.runId.slice(0, 64), seconds: Math.max(0, n('seconds')), threeStarStreak: Math.max(0, n('threeStarStreak')),
  };
}
export function saveProgress(p: Progress | null) { if (p) write('progress', p); else if (!storageLock.on) try { localStorage.removeItem(P + 'progress'); } catch { /* */ } }

// ---------- leaderboards ----------
export interface ScoreRecord {
  gameId: string; gameVersion: string; eventId: string; mode: Mode; playerName: string; score: number;
  roomsCleared: number; stars: number; hintsUsed: number; undos: number; durationSec: number;
  timestampISO: string; runId: string; checksum: string;
}
/** FNV-1a over the record fields. Only deters casual edits; a server must re-validate everything. */
export function checksum(r: Omit<ScoreRecord, 'checksum'>): string {
  const s = [r.gameId, r.gameVersion, r.eventId, r.mode, r.playerName, r.score, r.roomsCleared, r.stars, r.hintsUsed, r.undos, r.durationSec, r.timestampISO, r.runId, 'sns-salt-1'].join('|');
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
export const NAME_RE = /^[A-Z0-9 -]{3,12}$/;
export function validRecord(x: unknown): x is ScoreRecord {
  if (!isObj(x)) return false;
  const r = x as unknown as ScoreRecord;
  const int = (n: unknown, max: number) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= max;
  const keys = ['gameId', 'gameVersion', 'eventId', 'mode', 'playerName', 'score', 'roomsCleared', 'stars', 'hintsUsed', 'undos', 'durationSec', 'timestampISO', 'runId', 'checksum'];
  if (Object.keys(x).some((k) => !keys.includes(k))) return false;
  return knownId(r.gameId) && typeof r.gameVersion === 'string' && r.gameVersion.length <= 20
    && typeof r.eventId === 'string' && /^[A-Za-z0-9 _-]{1,32}$/.test(r.eventId)
    && (r.mode === 'booth' || r.mode === 'full') && typeof r.playerName === 'string' && NAME_RE.test(r.playerName)
    && int(r.score, 99_999_999) && int(r.roomsCleared, 30) && int(r.stars, 90) && int(r.hintsUsed, 9999) && int(r.undos, 99999) && int(r.durationSec, 86400 * 7)
    && typeof r.timestampISO === 'string' && r.timestampISO.length <= 40 && !Number.isNaN(Date.parse(r.timestampISO))
    && typeof r.runId === 'string' && /^[0-9a-f-]{8,64}$/.test(r.runId)
    && typeof r.checksum === 'string' && r.checksum === checksum(r);
}
export function loadBoard(mode: Mode): ScoreRecord[] {
  return read<unknown[]>(`board.${mode}`, [], Array.isArray).filter(validRecord).filter((r) => r.mode === mode).sort((a, b) => b.score - a.score).slice(0, 10);
}
export function saveBoard(mode: Mode, list: ScoreRecord[]) { write(`board.${mode}`, list.slice(0, 10)); }
export function qualifies(mode: Mode, score: number) { const b = loadBoard(mode); return score > 0 && (b.length < 10 || score > b[b.length - 1].score); }
export function addScore(r: ScoreRecord) { const b = loadBoard(r.mode); b.push(r); b.sort((a, c) => c.score - a.score); saveBoard(r.mode, b); return b.indexOf(r); }
export function hiScore(mode: Mode) { return loadBoard(mode)[0]?.score ?? 0; }
export function clearBoards() { saveBoard('booth', []); saveBoard('full', []); }

export function uuid(): string {
  try { if (crypto.randomUUID) return crypto.randomUUID(); } catch { /* */ }
  const b = new Uint8Array(16); crypto.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

// ---------- export / import (admin) ----------
export function exportJSON(): string { return JSON.stringify({ gameId: GAME.id, exported: new Date().toISOString(), booth: loadBoard('booth'), full: loadBoard('full') }, null, 2); }
export function exportCSV(): string {
  const cols: (keyof ScoreRecord)[] = ['mode', 'playerName', 'score', 'roomsCleared', 'stars', 'hintsUsed', 'undos', 'durationSec', 'timestampISO', 'eventId', 'runId', 'gameVersion', 'checksum'];
  const esc = (v: unknown) => { const s = String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : /^[=+\-@]/.test(s) ? `'${s}` : s; };
  const rows = [...loadBoard('booth'), ...loadBoard('full')].map((r) => cols.map((c) => esc(r[c])).join(','));
  return [cols.join(','), ...rows].join('\n');
}
/** Strict import: every record must validate (schema + checksum). Returns counts. */
export function importJSON(text: string): { added: number; rejected: number } {
  let data: unknown;
  try { data = JSON.parse(text); } catch { return { added: 0, rejected: -1 }; }
  if (!isObj(data) || !knownId(data.gameId)) return { added: 0, rejected: -1 };
  let added = 0, rejected = 0;
  for (const mode of ['booth', 'full'] as const) {
    const list = data[mode];
    if (!Array.isArray(list) || list.length > 100) { if (list !== undefined) rejected++; continue; }
    const board = loadBoard(mode);
    for (const r of list) {
      if (validRecord(r) && r.mode === mode && !board.some((b) => b.runId === r.runId)) { board.push(r); added++; } else rejected++;
    }
    board.sort((a, b) => b.score - a.score); saveBoard(mode, board);
  }
  return { added, rejected };
}

/**
 * Upload stub. DISABLED by default and never called automatically: an online leaderboard would need
 * its own design and security review first, and the Content Security Policy (connect-src 'none') would block it anyway.
 */
export const UPLOAD_ENABLED = false;
export async function uploadScores(endpointUrl: string): Promise<{ ok: false; reason: string }> {
  void endpointUrl;
  return { ok: false, reason: 'Uploading is disabled in this build.' };
}
