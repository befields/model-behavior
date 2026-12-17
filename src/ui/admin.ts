// Hidden admin menu (Ctrl+Shift+A, or 5 taps on the logo) and the Beat Preview screen.
import { el } from './dom';
import { button, std, type Screen } from './screens';
import type { Settings, Mode } from '../store';
import { TRACKS, TRACK_ORDER, STINGERS, type TrackId, type Stinger } from '../audio/tracks';

export interface AdminActions {
  settings: Settings;
  change(s: Settings): void;
  rooms: { id: string; label: string }[];
  playRoom(id: string): void;
  demoRoom(id: string): void;
  exportJSON(): string; exportCSV(): string;
  importJSON(text: string): { added: number; rejected: number };
  clearBoards(): void;
  beatPreview(): void;
  back(): void;
}

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.rel = 'noopener';
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function adminScreen(a: AdminActions): Screen {
  const s = a.settings;
  const root = el('div', 'screen modal');
  const p = el('div', 'glass panel admin');
  p.append(el('h2', 'panel-title', 'Admin'));
  const msg = el('div', 'admin-msg');
  const sec = (title: string) => { const d = el('section', 'admin-sec'); d.append(el('h3', '', title)); p.append(d); return d; };

  // event + modes
  const ev = sec('Event');
  const evIn = el('input', 'admin-input') as HTMLInputElement; evIn.value = s.eventId; evIn.maxLength = 32; evIn.setAttribute('aria-label', 'Event ID');
  evIn.addEventListener('change', () => { if (/^[A-Za-z0-9 _-]{1,32}$/.test(evIn.value)) { s.eventId = evIn.value; a.change(s); msg.textContent = 'Event ID saved.'; } else msg.textContent = 'Event ID: 1–32 letters, digits, space, _ or -.'; });
  const t = (label: string, get: () => string, fn: () => void) => { const b = button('', () => { fn(); a.change(s); b.textContent = `${label}: ${get()}`; }, 'mbtn'); b.textContent = `${label}: ${get()}`; return b; };
  ev.append(el('label', 'admin-label', 'Event ID', evIn),
    t('Kiosk mode', () => (s.kiosk ? 'ON' : 'OFF'), () => { s.kiosk = !s.kiosk; }),
    t('Default mode', () => (s.defaultMode === 'booth' ? 'Booth Run' : 'Full Run'), () => { s.defaultMode = (s.defaultMode === 'booth' ? 'full' : 'booth') as Mode; }),
    t('Quality', () => s.quality, () => { s.quality = s.quality === 'auto' ? 'high' : s.quality === 'high' ? 'low' : 'auto'; }),
    t('Classic mode (ray cards look normal)', () => (s.classic ? 'ON' : 'OFF'), () => { s.classic = !s.classic; }));

  // scores
  const sc = sec('Scores');
  const file = el('input') as HTMLInputElement; file.type = 'file'; file.accept = 'application/json,.json'; file.className = 'admin-file';
  file.addEventListener('change', () => {
    const f = file.files?.[0]; if (!f) return;
    if (f.size > 1_000_000) { msg.textContent = 'File too large.'; return; }
    void f.text().then((txt) => { const r = a.importJSON(txt); msg.textContent = r.rejected < 0 ? 'Import failed: not a Model Behavior score file.' : `Imported ${r.added}, rejected ${r.rejected}.`; });
  });
  let confirmClear = false;
  const clear = button('Clear boards', () => {
    if (!confirmClear) { confirmClear = true; clear.textContent = 'Really clear both boards? Click again'; return; }
    a.clearBoards(); confirmClear = false; clear.textContent = 'Clear boards'; msg.textContent = 'Boards cleared.';
  }, 'mbtn danger');
  sc.append(button('Export JSON', () => download(`model-behavior-scores-${s.eventId}.json`, a.exportJSON(), 'application/json'), 'mbtn'),
    button('Export CSV', () => download(`model-behavior-scores-${s.eventId}.csv`, a.exportCSV(), 'text/csv'), 'mbtn'),
    el('label', 'admin-label', 'Import JSON', file), clear);

  // name blocklist (one word per line)
  const bl = sec('Name blocklist');
  const ta = el('textarea', 'admin-ta') as HTMLTextAreaElement; ta.rows = 3; ta.value = s.blocklist.join('\n'); ta.setAttribute('aria-label', 'Blocked words');
  ta.addEventListener('change', () => { s.blocklist = ta.value.toUpperCase().split(/[\n,]+/).map((w) => w.trim()).filter((w) => /^[A-Z0-9 -]{2,12}$/.test(w)).slice(0, 500); a.change(s); msg.textContent = `Blocklist: ${s.blocklist.length} extra words.`; });
  bl.append(ta);

  // level select + solver demo
  const lv = sec('Level select');
  const sel = el('select', 'admin-select') as HTMLSelectElement;
  for (const r of a.rooms) { const o = el('option', '', r.label) as HTMLOptionElement; o.value = r.id; sel.append(o); }
  lv.append(sel, button('Play room', () => a.playRoom(sel.value), 'mbtn'), button('Show solver solution (demo)', () => a.demoRoom(sel.value), 'mbtn'));

  const au = sec('Audio');
  au.append(button('Beat Preview', a.beatPreview, 'mbtn'));
  p.append(msg, button('Close', a.back, 'mbtn primary'));
  root.append(p);
  return std(root, a.back);
}

export function beatPreviewScreen(o: { play(id: TrackId): void; stop(): void; sting(s: Stinger): void; layers(l: { idle?: boolean; tension?: boolean; full?: boolean }): void; back(): void }): Screen {
  const root = el('div', 'screen modal');
  const p = el('div', 'glass panel beats');
  p.append(el('h2', 'panel-title', 'Beat Preview'));
  const now = el('div', 'admin-msg', 'Pick a track.');
  const tracks = el('div', 'beat-grid');
  for (const id of TRACK_ORDER) {
    const d = TRACKS[id];
    tracks.append(button(`${d.name} · ${d.tempoLabel}`, () => { o.play(id); now.textContent = `Now playing: ${d.name}: ${d.style}`; }, 'mbtn beat'));
  }
  const st = el('div', 'beat-grid');
  for (const s of STINGERS) st.append(button(s, () => o.sting(s), 'mbtn sq'));
  const lay = el('div', 'beat-grid');
  const state = { idle: false, tension: false, full: false };
  for (const k of ['idle', 'tension', 'full'] as const) {
    const b = button(`${k}: off`, () => { state[k] = !state[k]; b.textContent = `${k}: ${state[k] ? 'on' : 'off'}`; o.layers({ [k]: state[k] }); }, 'mbtn');
    lay.append(b);
  }
  p.append(now, el('h3', '', 'Tracks'), tracks, el('h3', '', 'Stingers'), st, el('h3', '', 'Adaptive layers (switch on the next bar)'), lay, button('Stop', o.stop, 'mbtn'), button('Back', o.back, 'mbtn primary'));
  root.append(p);
  return std(root, o.back);
}
