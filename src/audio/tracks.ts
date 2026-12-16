// The seven procedural tracks. Patterns are 16 steps per bar (16th notes); "half-time" tracks run
// their 16ths at the double tempo (e.g. 140) with the backbeat on beat 3, so they feel like 70.
// Drum strings: x hit, o ghost (soft), r 32nd roll, t triplet roll, - rest.
// Bass strings: x root, 3 minor third, 4 fourth, 5 fifth, 7 minor seventh, 8 octave,
// ^ octave up with glide, v back down with glide, - rest/hold.
import type { LeadStyle } from './synth';

export type TrackId = 'title' | 'floor1' | 'floor2' | 'floor3' | 'floor4' | 'floor5' | 'final';
export type KeysInst = 'rhodes' | 'pad' | 'gtr' | 'stab';
export type MelInst = 'bell' | LeadStyle;

export interface TrackDef {
  id: TrackId; name: string; style: string; bpm: number; tempoLabel: string; swing: number;
  kick: 'boom' | '808'; clap?: boolean; snareTone?: number;
  roots: number[]; chords: number[][]; // one per bar, cycled
  drums: { k: string; s: string; h: string; oh?: string; rim?: string; shk?: string; perc?: string };
  bass: string; bassType: '808' | 'pluck' | 'upright'; bassLen?: number;
  keys: { inst: KeysInst; rhythm: string; len?: number }[];
  melody?: { inst: MelInst; notes: [number, number, number][] }; // [step within 8 bars, midi, length in steps]
  lofi?: number; crackle?: number; tremolo?: number; wow?: number; perc?: 'metal';
  keyRoot: number; // for melodic SFX
}

const M = (s: string) => s.replace(/\s+/g, '');

export const TRACKS: Record<TrackId, TrackDef> = {
  title: {
    id: 'title', name: 'Title', style: 'Classic boom bap, dusty keys, scratch intro', bpm: 90, tempoLabel: '90 BPM', swing: 0.56,
    kick: 'boom', snareTone: 200,
    roots: [45, 41, 38, 40],
    chords: [[57, 60, 64, 67, 71], [53, 57, 60, 64], [53, 57, 60, 62, 65], [52, 56, 59, 62, 67]],
    drums: { k: M('x-------x-x---x-'), s: M('----x-------x--o'), h: M('x-x-x-x-x-x-x-xx'), oh: M('--------------x-') },
    bass: M('x-------x-x---5-'), bassType: 'pluck', bassLen: 2,
    keys: [{ inst: 'rhodes', rhythm: M('x------x--x-----'), len: 6 }],
    melody: { inst: 'bell', notes: [[0, 76, 4], [6, 74, 2], [8, 72, 6], [32, 72, 4], [38, 69, 2], [40, 71, 8], [64, 76, 4], [70, 79, 2], [72, 76, 6], [96, 74, 4], [102, 72, 2], [104, 71, 8]] },
    lofi: 7000, crackle: 0.25, tremolo: 0.25, wow: 0.0006, keyRoot: 57,
  },
  floor1: {
    id: 'floor1', name: 'Source Repo', style: 'Lo-fi hip hop, Rhodes chords, vinyl crackle', bpm: 82, tempoLabel: '82 BPM', swing: 0.6,
    kick: 'boom', snareTone: 180,
    roots: [41, 40, 38, 43],
    chords: [[53, 57, 60, 64, 67], [52, 55, 59, 62], [50, 53, 57, 60, 64], [55, 59, 60, 64]],
    drums: { k: M('x-----x---x-x---'), s: M('----x--o----x---'), h: M('x-x-x-xox-x-x-xo'), rim: M('-------------o--') },
    bass: M('x-----x---5-x---'), bassType: 'pluck', bassLen: 3,
    keys: [{ inst: 'rhodes', rhythm: M('x-------x-----x-'), len: 7 }],
    melody: { inst: 'bell', notes: [[4, 72, 2], [6, 74, 2], [8, 76, 6], [20, 74, 2], [22, 72, 6], [36, 69, 2], [38, 72, 2], [40, 74, 8], [52, 71, 2], [54, 72, 8], [68, 76, 2], [70, 79, 2], [72, 77, 6], [84, 76, 2], [86, 74, 6], [100, 72, 2], [102, 74, 2], [104, 71, 10]] },
    lofi: 3400, crackle: 0.55, tremolo: 0.3, wow: 0.0009, keyRoot: 53,
  },
  floor2: {
    id: 'floor2', name: 'Build Pipeline', style: 'Boom bap with industrial percussion', bpm: 88, tempoLabel: '88 BPM', swing: 0.55,
    kick: 'boom', clap: true, snareTone: 210, perc: 'metal',
    roots: [36, 44, 41, 43],
    chords: [[55, 58, 62, 63], [55, 56, 60, 63], [53, 56, 60, 63, 67], [55, 59, 62, 65]],
    drums: { k: M('x--x----x-x-----'), s: M('----x-------x---'), h: M('x-xxx-x-x-xxx-x-'), perc: M('--x-------x---x-'), oh: M('------x---------') },
    bass: M('x--x----x-x---7-'), bassType: 'pluck', bassLen: 2,
    keys: [{ inst: 'gtr', rhythm: M('x--x--x---x--x--') }, { inst: 'pad', rhythm: M('x---------------'), len: 16 }],
    melody: { inst: 'saw', notes: [[64, 67, 3], [67, 70, 3], [70, 72, 6], [96, 70, 3], [99, 67, 3], [102, 63, 8]] },
    lofi: 9000, crackle: 0.1, tremolo: 0, wow: 0.0003, keyRoot: 48,
  },
  floor3: {
    id: 'floor3', name: 'Signing Vault', style: 'Jazz-hop, upright-bass-style plucks, bell motifs', bpm: 86, tempoLabel: '86 BPM', swing: 0.62,
    kick: 'boom', snareTone: 170,
    roots: [38, 43, 36, 45],
    chords: [[53, 57, 60, 64], [53, 57, 59, 64], [52, 55, 59, 62], [55, 58, 61, 65]],
    drums: { k: M('x-----x---x-----'), s: M('----x--o----x-o-'), h: M('x--xx--xx--xx--x'), shk: M('-x-x-x-x-x-x-x-x') },
    bass: M('x---5---8---7---'), bassType: 'upright', bassLen: 3,
    keys: [{ inst: 'rhodes', rhythm: M('x------x--x-----'), len: 5 }],
    melody: { inst: 'bell', notes: [[0, 81, 2], [2, 79, 2], [4, 77, 2], [6, 76, 6], [16, 74, 2], [18, 76, 2], [20, 77, 8], [32, 81, 2], [34, 84, 2], [36, 81, 2], [38, 79, 6], [48, 77, 2], [50, 76, 2], [52, 73, 8], [64, 74, 4], [72, 77, 4], [80, 76, 4], [88, 72, 4], [96, 73, 4], [100, 76, 4], [104, 79, 8]] },
    lofi: 6000, crackle: 0.3, tremolo: 0.35, wow: 0.0006, keyRoot: 50,
  },
  floor4: {
    id: 'floor4', name: 'Image Registry', style: 'West Coast synth funk, whistle and talkbox-style leads (no vocals)', bpm: 92, tempoLabel: '92 BPM', swing: 0.57,
    kick: 'boom', clap: true, snareTone: 220,
    roots: [40, 45, 36, 35],
    chords: [[55, 59, 62, 66], [57, 60, 64, 67], [55, 59, 60, 64], [54, 57, 59, 63]],
    drums: { k: M('x-----x-x-----x-'), s: M('----x-------x---'), h: M('x-x-x-x-x-x-x-x-'), oh: M('-------x-------x') },
    bass: M('x--x--^-v-x--5--'), bassType: 'pluck', bassLen: 2,
    keys: [{ inst: 'pad', rhythm: M('x---------------'), len: 16 }, { inst: 'rhodes', rhythm: M('----x-------x---'), len: 3 }],
    melody: { inst: 'whistle', notes: [[0, 79, 6], [6, 78, 2], [8, 76, 8], [24, 74, 2], [26, 76, 6], [32, 79, 4], [36, 81, 4], [40, 79, 8], [56, 76, 8], [64, 83, 6], [70, 81, 2], [72, 79, 8], [88, 78, 2], [90, 76, 6], [96, 74, 4], [100, 76, 4], [104, 75, 8], [120, 71, 8]] },
    lofi: 12000, crackle: 0, tremolo: 0.2, wow: 0.0004, keyRoot: 52,
  },
  floor5: {
    id: 'floor5', name: 'Cluster Admission', style: 'Dark minimal trap, half-time, 808 glides, sparse hi-hat rolls', bpm: 140, tempoLabel: '70/140 BPM half-time', swing: 0.5,
    kick: '808', clap: true, snareTone: 230,
    roots: [36, 32, 34, 31],
    chords: [[60, 63, 67], [60, 63, 68], [58, 62, 65], [59, 62, 67]],
    drums: { k: M('x-------------x-'), s: M('--------x-------'), h: M('x---x---x-r-x---'), oh: M('------------x---') },
    bass: M('x---------^-v---'), bassType: '808', bassLen: 10,
    keys: [{ inst: 'pad', rhythm: M('x---------------'), len: 16 }],
    melody: { inst: 'bell', notes: [[0, 75, 4], [8, 74, 4], [12, 72, 4], [32, 72, 4], [40, 71, 8], [64, 75, 4], [72, 79, 4], [76, 78, 4], [96, 77, 4], [104, 74, 12]] },
    lofi: 14000, crackle: 0, tremolo: 0, wow: 0, keyRoot: 48,
  },
  final: {
    id: 'final', name: 'The Tampered Build', style: 'Cinematic trap, half-time, orchestral synth stabs, big 808s', bpm: 150, tempoLabel: '75/150 BPM half-time', swing: 0.5,
    kick: '808', clap: true, snareTone: 240,
    roots: [38, 34, 31, 33],
    chords: [[62, 65, 69], [62, 65, 70], [62, 67, 70], [61, 64, 69]],
    drums: { k: M('x-----x-------x-'), s: M('--------x-------'), h: M('x-x-x-x-x-x-t-x-'), oh: M('----x-----------') },
    bass: M('x-----x-------^-'), bassType: '808', bassLen: 6,
    keys: [{ inst: 'stab', rhythm: M('x-----x---x-----'), len: 2 }, { inst: 'pad', rhythm: M('x---------------'), len: 16 }],
    melody: { inst: 'saw', notes: [[0, 74, 6], [8, 77, 6], [16, 76, 4], [20, 74, 4], [24, 73, 8], [64, 74, 6], [72, 81, 6], [80, 79, 4], [84, 77, 4], [88, 76, 8], [96, 74, 16]] },
    lofi: 16000, crackle: 0, tremolo: 0, wow: 0, keyRoot: 50,
  },
};

export const TRACK_ORDER: TrackId[] = ['title', 'floor1', 'floor2', 'floor3', 'floor4', 'floor5', 'final'];
export type Stinger = 'commit' | 'commitRay' | 'vault' | 'release' | 'gate' | 'caught' | 'clear' | 'star' | 'highscore';
export const STINGERS: Stinger[] = ['commit', 'commitRay', 'vault', 'release', 'gate', 'caught', 'clear', 'star', 'highscore'];
