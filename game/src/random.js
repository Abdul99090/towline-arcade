// Seeded randomness for Towline: one tiny generator, so a shot scene can be
// rebuilt from a seed and a wave can be seeded the same way every run.
// mulberry32 is small, fast and good enough for drift headings and spawns.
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

// A float in [min, max).
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

// An integer in [min, max] inclusive.
export function intRange(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// One element of an array, picked by the seeded stream.
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

// A heading in radians, uniform over the full circle.
export function heading(rng) {
  return rng() * Math.PI * 2;
}
