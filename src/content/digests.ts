// Short, stable fake digests shown in the game (pure functions: the game, the tests and the docs use them).
/** Short, stable fake digests (4 hex digits) for the commits and releases of a room. */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
const hex4 = (n: number) => (n & 0xffff).toString(16).padStart(4, '0');

/**
 * Digests shown on the reviewed commits of a room. Each starts with a different digit, so the list
 * is easy to scan; a tampered commit then matches one of them only in its first two digits.
 */
export function commitDigests(roomId: string, n: number): string[] {
  const out: string[] = [];
  for (let k = 0; k < n; k++) {
    for (let t = 0; ; t++) {
      const d = hex4(hash(`${roomId}/c${k}${t ? `/${t}` : ''}`));
      if (out.length >= 16 || !out.some((o) => o[0] === d[0])) { out.push(d); break; }
    }
  }
  return out;
}
/** Digest shown on reviewed commit k of a room. */
export function commitDigest(roomId: string, k: number): string { return commitDigests(roomId, k + 1)[k]; }
/**
 * Digest shown on tampered commit j: it starts like a reviewed one (the same first two digits) but
 * ends differently, so only a real comparison catches it.
 */
export function tamperedDigest(roomId: string, j: number, reviewed: string[]): string {
  const like = reviewed[j % Math.max(1, reviewed.length)] ?? '0000';
  for (let n = 0; ; n++) {
    const tail = hex4(hash(`${roomId}/t${j}/${n}`)).slice(2);
    const d = like.slice(0, 2) + tail;
    if (!reviewed.includes(d)) return d;
  }
}
/** Digest of the signed release (stage 0, or 1 after the fix in the final room) and of an altered copy. */
export function releaseDigest(roomId: string, stage = 0): string { return hex4(hash(`${roomId}/release${stage}`)); }
export function alteredDigest(roomId: string): string {
  const r = releaseDigest(roomId);
  for (let n = 0; ; n++) { const d = r.slice(0, 1) + hex4(hash(`${roomId}/alt${n}`)).slice(1); if (d !== r) return d; }
}
export const IMAGE_TAG = 'app:1.4';
export const SIGNING_KEY = 'release-key';

