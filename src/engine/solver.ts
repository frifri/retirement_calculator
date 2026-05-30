// src/engine/solver.ts
// ============================================================================
// Earliest JOINT retirement solver (R9). Linear sweep over offsets 0..maxOffset
// where both persons retire in the same calendar year (currentYear + offset).
// The SAME seed (inputs.market.seed) is used for every candidate so the success
// curve is monotone-comparable. Returns the earliest offset meeting the target
// plus the full sweep for the UI.
// ============================================================================
import type {
  EngineConfig,
  RetirementInputs,
  SolverResult,
  SolverSweepPoint,
} from '../types';
import { DEFAULT_ENGINE_CONFIG, RETIREMENT_AGE_CAP } from './constants';
import { buildReturnsMatrix, runMonteCarlo } from './montecarlo';

/**
 * Find the earliest joint retirement offset whose Monte Carlo success
 * probability >= config.targetSuccessProbability.
 *
 * Sweep range: offsets 0..maxOffset, where
 *   maxOffset = min(RETIREMENT_AGE_CAP - p1.currentAge,
 *                   RETIREMENT_AGE_CAP - p2.currentAge)
 * For each offset both persons' retirementAge is set to currentAge + offset and
 * a full MC is run with the unchanged seed. We never sweep an offset that would
 * push either person below their current age (offset >= 0) or above the cap.
 */
export function earliestRetirementAge(
  inputs: RetirementInputs,
  config: EngineConfig = DEFAULT_ENGINE_CONFIG,
): SolverResult {
  const cfg = config;
  const target = cfg.targetSuccessProbability;

  const maxOffset = Math.min(
    RETIREMENT_AGE_CAP - inputs.p1.currentAge,
    RETIREMENT_AGE_CAP - inputs.p2.currentAge,
  );

  const sweep: SolverSweepPoint[] = [];

  // Degenerate: someone is already past the cap -> no feasible sweep.
  if (maxOffset < 0) {
    return {
      feasible: false,
      retirementYear: null,
      p1RetirementAge: null,
      p2RetirementAge: null,
      successProbability: 0,
      sweep,
      bestAchievable: 0,
    };
  }

  let earliest: SolverSweepPoint | null = null;
  let best: SolverSweepPoint | null = null;

  // Varying retirementAge changes neither the seed nor the horizon length, so
  // every offset shares one bit-identical returns matrix (same seed = apples to
  // apples, per R9) instead of resampling it on each iteration.
  const returnsMatrix = buildReturnsMatrix(inputs);

  for (let offset = 0; offset <= maxOffset; offset++) {
    const retirementYear = inputs.currentYear + offset;
    const p1RetirementAge = inputs.p1.currentAge + offset;
    const p2RetirementAge = inputs.p2.currentAge + offset;

    const candidate: RetirementInputs = {
      ...inputs,
      // Same seed (inputs.market is reused unchanged) — apples-to-apples.
      p1: { ...inputs.p1, retirementAge: p1RetirementAge },
      p2: { ...inputs.p2, retirementAge: p2RetirementAge },
    };

    // The solver only needs successProbability for each offset; skip the
    // sustainable-spend binary search and per-year band/histogram aggregation
    // (which together dominate runMonteCarlo's cost) so the sweep stays fast.
    const mc = runMonteCarlo(candidate, cfg, {
      skipSustainableSpend: true,
      skipBands: true,
      returnsMatrix,
    });
    const point: SolverSweepPoint = {
      offset,
      retirementYear,
      p1RetirementAge,
      p2RetirementAge,
      successProbability: mc.successProbability,
    };
    sweep.push(point);

    // Keep the LATEST offset achieving the maximum success probability (>=),
    // matching the infeasible-branch comment: with a flat/plateaued success
    // curve we report the latest best, since success generally rises with
    // later retirement.
    if (best === null || point.successProbability >= best.successProbability) {
      best = point;
    }
    if (earliest === null && point.successProbability >= target) {
      earliest = point;
    }
  }

  const bestAchievable = best ? best.successProbability : 0;

  if (earliest) {
    return {
      feasible: true,
      retirementYear: earliest.retirementYear,
      p1RetirementAge: earliest.p1RetirementAge,
      p2RetirementAge: earliest.p2RetirementAge,
      successProbability: earliest.successProbability,
      sweep,
      bestAchievable,
    };
  }

  // No offset met the target. Report the best achievable point (latest, since
  // success generally rises with later retirement) for actionable UI.
  return {
    feasible: false,
    retirementYear: best ? best.retirementYear : null,
    p1RetirementAge: best ? best.p1RetirementAge : null,
    p2RetirementAge: best ? best.p2RetirementAge : null,
    successProbability: bestAchievable,
    sweep,
    bestAchievable,
  };
}
