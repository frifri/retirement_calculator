// src/engine/returns.ts
// ============================================================================
// Seeded deterministic PRNG + REAL annual return sampling.
// Same seed => bit-identical matrices, which the solver relies on (R9).
// ============================================================================
import type { Rate } from '../types';

/**
 * mulberry32: a tiny, fast, fully deterministic 32-bit PRNG.
 * Returns a function producing uniform values in [0, 1).
 * The internal state is seeded from `seed` (coerced to a uint32).
 */
export function mulberry32(seed: number): () => number {
  // Coerce to an unsigned 32-bit integer so identical seeds always agree,
  // and a 0 seed still advances (mulberry32 with 0 is fine).
  let a = seed >>> 0;
  return function next(): number {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * boxMuller: standard normal (mean 0, sd 1) sampler built on a uniform RNG.
 * Uses the polar/basic Box–Muller transform and caches the paired z so two
 * normals are produced per pair of uniforms (no draws wasted).
 */
export function boxMuller(rng: () => number): () => number {
  let cached: number | null = null;
  return function nextNormal(): number {
    if (cached !== null) {
      const z = cached;
      cached = null;
      return z;
    }
    // Guard u1 away from 0 so Math.log is finite.
    let u1 = rng();
    const u2 = rng();
    if (u1 < 1e-12) u1 = 1e-12;
    const r = Math.sqrt(-2 * Math.log(u1));
    const theta = 2 * Math.PI * u2;
    cached = r * Math.sin(theta);
    return r * Math.cos(theta);
  };
}

/**
 * Sample a [numTrials][numYears] matrix of REAL annual returns.
 *   r = mean + sd * z,  guarded so r >= -0.99 (a year cannot lose >99%).
 *
 * Determinism: a single PRNG stream seeded by `seed` feeds every draw, walking
 * trial-major then year-minor, so the matrix is reproducible for a given seed.
 */
export function sampleReturns(
  seed: number,
  numYears: number,
  numTrials: number,
  mean: Rate,
  sd: Rate,
): number[][] {
  const rng = mulberry32(seed);
  const normal = boxMuller(rng);
  const years = Math.max(0, Math.floor(numYears));
  const trials = Math.max(0, Math.floor(numTrials));

  const matrix: number[][] = new Array(trials);
  for (let i = 0; i < trials; i++) {
    const row = new Array<number>(years);
    for (let y = 0; y < years; y++) {
      const z = normal();
      const r = mean + sd * z;
      row[y] = r < -0.99 ? -0.99 : r;
    }
    matrix[i] = row;
  }
  return matrix;
}
