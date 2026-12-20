/** Small deterministic PRNG (mulberry32) so runs can be reproduced from a seed. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministic roll for a given state: depends on seed + a salt + how many
 * history entries exist, so the same decisions always give the same outcome.
 */
export function rollFor(seed: number, salt: string, counter: number): number {
  let h = seed >>> 0;
  for (let i = 0; i < salt.length; i++) {
    h = Math.imul(h ^ salt.charCodeAt(i), 2654435761) >>> 0;
  }
  h = (h + counter * 97) >>> 0;
  return mulberry32(h)();
}
