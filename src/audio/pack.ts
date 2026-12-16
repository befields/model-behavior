// Tier 2: optional recorded music pack. Drop assets/music/<trackId>.mp3 (or .m4a) in and add an
// entry to assets/music/LICENSES.json; the build (tools/check-music.ts) fails if any embedded track
// has no license entry. Files are inlined as data URLs and decoded with Web Audio (no fetch).
import type { TrackId } from './tracks';

export interface LicenseEntry {
  trackId: TrackId; title: string; artist: string; source: string; license: string; licenseUrl: string;
  attributionRequired: boolean; bpm: number; loopStart?: number; loopEnd?: number;
}
export interface PackTrack extends Partial<LicenseEntry> { data: string }

const files = import.meta.glob('../../assets/music/*.{mp3,m4a}', { query: '?inline', import: 'default', eager: true }) as Record<string, string>;
const lic = import.meta.glob('../../assets/music/LICENSES.json', { import: 'default', eager: true }) as Record<string, LicenseEntry[]>;
export const LICENSES: LicenseEntry[] = Object.values(lic)[0] ?? [];

export const MUSIC_PACK: Partial<Record<TrackId, PackTrack>> = {};
for (const [path, data] of Object.entries(files)) {
  const id = path.split('/').pop()!.replace(/\.(mp3|m4a)$/, '') as TrackId;
  const entry = LICENSES.find((l) => l.trackId === id);
  if (entry) MUSIC_PACK[id] = { ...entry, data }; // never play an unlicensed file (the build also fails on it)
}
