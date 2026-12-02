// Starlight Salvage — deterministic random numbers. The live game seeds
// from the clock; screenshot mode seeds from the URL so a shot can be
// reproduced exactly. Nothing here touches the DOM.

/** Mulberry32: a small fast seeded PRNG. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick a value in [min, max). */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one element of an array. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

/** A point just outside one edge of the playfield, for spawning. */
export function edgePoint(rng, width, height, margin) {
  const side = Math.floor(rng() * 4);
  if (side === 0) return { x: range(rng, -margin, width + margin), y: -margin };
  if (side === 1) return { x: range(rng, -margin, width + margin), y: height + margin };
  if (side === 2) return { x: -margin, y: range(rng, -margin, height + margin) };
  return { x: width + margin, y: range(rng, -margin, height + margin) };
}
