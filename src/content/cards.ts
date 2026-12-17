// What the labels in a room say (pure functions: the game, the tests and the docs use them).
// No codes or numbers: every label is a short everyday sentence a player can judge by reading it.

function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

/** True everyday facts: good training data. Each label is at most two short lines. */
export const TRUE_FACTS = [
  'Ice is cold', 'Fire is hot', 'Grass is\ngreen', 'Snow is\nwhite', 'Rain is wet', 'Bees make\nhoney',
  'Cats have\nfur', 'Fish swim', 'Birds lay\neggs', 'Lemons are\nsour', 'The sun\nis hot', 'Cows say\nmoo',
  'Night is\ndark', 'Water is\nwet', 'Dogs bark', 'Sugar is\nsweet',
];
/** Plainly false facts: bad training data. Each is the wrong twin of a true fact. */
export const FALSE_FACTS: Record<string, string> = {
  'Ice is cold': 'Ice is hot', 'Fire is hot': 'Fire is cold', 'Grass is\ngreen': 'Grass is\npurple', 'Snow is\nwhite': 'Snow is\nblack',
  'Rain is wet': 'Rain is dry', 'Bees make\nhoney': 'Bees make\nmilk', 'Cats have\nfur': 'Cats have\nfeathers', 'Fish swim': 'Fish bark',
  'Birds lay\neggs': 'Birds lay\nbricks', 'Lemons are\nsour': 'Lemons are\nblue', 'The sun\nis hot': 'The sun\nis cold', 'Cows say\nmoo': 'Cows say\nmeow',
  'Night is\ndark': 'Night is\nbright', 'Water is\nwet': 'Water is\ndry', 'Dogs bark': 'Dogs quack', 'Sugar is\nsweet': 'Sugar is\nsalty',
};

/** The good data cards of a room (one per data card in the room, all different). */
export function dataCards(roomId: string, n: number): string[] {
  const pool = TRUE_FACTS.slice();
  const out: string[] = [];
  let h = hash(roomId);
  for (let k = 0; k < n; k++) {
    const i = h % pool.length;
    out.push(pool.splice(i, 1)[0] ?? 'Ice is cold');
    h = hash(`${roomId}/${k}/${h}`);
    if (!pool.length) pool.push(...TRUE_FACTS);
  }
  return out;
}
/** The bad data card j of a room: false, and not the twin of a good card in the same room. */
export function badCard(roomId: string, j: number, good: string[]): string {
  const free = TRUE_FACTS.filter((f) => !good.includes(f));
  return FALSE_FACTS[free[hash(`${roomId}/bad${j}`) % free.length] ?? 'Ice is cold'];
}
export const oneLine = (label: string) => label.replace(/\n/g, ' ');

/** Floor 2: the open model and the mystery model. Floor 4: the current docs and the outdated docs. */
export const MODEL_LABEL = { open: 'Open LLM\nsource listed', mystery: 'Mystery LLM\nsource ???' };
export const DOCS_LABEL = { current: 'Company docs\nup to date', outdated: 'Old docs\nout of date' };
