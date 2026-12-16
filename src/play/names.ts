// Name checks for the leaderboard. The built-in list is short on purpose; event staff can add
// words in the admin menu (stored in settings.blocklist).
import { NAME_RE } from '../store';
import { UI } from '../content/content';

// Stored lightly obfuscated (reversed) so the source does not read as a list of slurs.
const BUILT_IN = ['KCUF', 'TIHS', 'HCTIB', 'TNUC', 'KCID', 'YSSUP', 'GGIN', 'TOGGAF', 'ELOHSSA', 'EROHW', 'TULS'].map((w) => [...w].reverse().join(''));

/** Returns an error message, or null if the name is allowed. */
export function checkName(name: string, extra: string[]): string | null {
  if (!NAME_RE.test(name)) return UI.nameRules;
  const squashed = name.replace(/[\s-]/g, '').replace(/0/g, 'O').replace(/1/g, 'I').replace(/3/g, 'E').replace(/4/g, 'A').replace(/5/g, 'S').replace(/7/g, 'T');
  const words = [...BUILT_IN, ...extra];
  for (const w of words) { const k = w.replace(/[\s-]/g, ''); if (k.length >= 3 && squashed.includes(k)) return UI.nameTaken; }
  return null;
}
