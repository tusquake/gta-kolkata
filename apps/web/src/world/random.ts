/** Small deterministic PRNG (mulberry32) so a chunk always builds identically. */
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

/** Stable seed from chunk coordinates. */
export const chunkSeed = (cx: number, cz: number): number =>
  (Math.imul(cx + 1000, 73856093) ^ Math.imul(cz + 1000, 19349663)) >>> 0;
