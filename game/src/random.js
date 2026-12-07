// A tiny seeded random generator (mulberry32) so a match can be replayed exactly
// from its seed: the world takes one of these at creation and never calls
// Math.random, so the same seed plus the same inputs always gives the same match.

/** Build a generator from any integer seed. Returns a function giving [0, 1). */
export function createRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function random() {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** A float in [min, max). */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one element of an array. */
export function pick(random, items) {
  return items[Math.floor(random() * items.length)];
}
