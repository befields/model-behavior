// Fails (exit 1) if any file in assets/music lacks a complete LICENSES.json entry.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../assets/music');
const IDS = ['title', 'floor1', 'floor2', 'floor3', 'floor4', 'floor5', 'final'];
const FIELDS: [string, string][] = [['trackId', 'string'], ['title', 'string'], ['artist', 'string'], ['source', 'string'], ['license', 'string'], ['licenseUrl', 'string'], ['attributionRequired', 'boolean'], ['bpm', 'number']];
const errors: string[] = [];
const files = existsSync(DIR) ? readdirSync(DIR).filter((f) => /\.(mp3|m4a)$/.test(f)) : [];
let lic: unknown = [];
try { lic = JSON.parse(readFileSync(path.join(DIR, 'LICENSES.json'), 'utf8')); } catch (e) { if (files.length) errors.push(`LICENSES.json unreadable: ${(e as Error).message}`); }
if (!Array.isArray(lic)) errors.push('LICENSES.json must be an array');
const list = Array.isArray(lic) ? lic : [];
for (const e of list) {
  if (!e || typeof e !== 'object') { errors.push('LICENSES.json: entry is not an object'); continue; }
  for (const [k, t] of FIELDS) if (typeof (e as Record<string, unknown>)[k] !== t) errors.push(`LICENSES.json ${(e as { trackId?: string }).trackId ?? '?'}: ${k} must be a ${t}`);
  if (!IDS.includes((e as { trackId: string }).trackId)) errors.push(`LICENSES.json: unknown trackId ${(e as { trackId: string }).trackId}`);
}
for (const f of files) {
  const id = f.replace(/\.(mp3|m4a)$/, '');
  if (!IDS.includes(id)) errors.push(`${f}: file name must be a track id (${IDS.join(', ')})`);
  if (!list.some((e) => e && (e as { trackId: string }).trackId === id)) errors.push(`${f}: no LICENSES.json entry`);
}
const size = files.reduce((a, f) => a + readFileSync(path.join(DIR, f)).length, 0);
if (errors.length) { console.error('Music pack check FAILED:\n  ' + errors.join('\n  ')); process.exit(1); }
console.log(`Music pack: ${files.length} track(s), ${(size / 1048576).toFixed(2)} MB, licenses OK`);
