// src/engine/montecarlo.ts
// ============================================================================
// Monte Carlo aggregation: per-year percentile bands, success probability,
// ending-balance distribution, depletion histogram, and the sustainable-spend
// binary search. All REAL today-$. Pure (no React/store).
// ============================================================================
import type {
  DepletionBucket,
  EngineConfig,
  MonteCarloResult,
  PercentileBands,
  RetirementInputs,
  USD,
  Year,
} from '../types';
import { DEFAULT_ENGINE_CONFIG, MAX_TRIALS, MIN_TRIALS, PERCENTILE_KEYS } from './constants';
import { sampleReturns } from './returns';
import { horizonYear, resolveRetirementYear, runSinglePath } from './simulation';

/**
 * Percentile of a SORTED ascending numeric array, with linear interpolation
 * between adjacent ranks (the "C = 1" / NumPy-default convention).
 * `p` is a fraction in [0, 1]. Empty -> 0.
 */
export function percentile(sorted: number[], p: number): number {
  const n = sorted.length;
  if (n === 0) return 0;
  if (n === 1) return sorted[0] as number;
  const pp = p < 0 ? 0 : p > 1 ? 1 : p;
  const rank = pp * (n - 1);
  const lo = Math.floor(rank);
  const hi = Math.ceil(rank);
  const loVal = sorted[lo] as number;
  if (lo === hi) return loVal;
  const hiVal = sorted[hi] as number;
  const frac = rank - lo;
  return loVal + (hiVal - loVal) * frac;
}

/**
 * Build per-year percentile bands from a [trial][year] total-balance matrix.
 * Year metadata (calendar year + ages + t) is derived from `inputs`.
 */
export function buildBands(
  totalsByTrialYear: number[][],
  inputs: RetirementInputs,
): PercentileBands[] {
  const trials = totalsByTrialYear.length;
  if (trials === 0) return [];
  const numYears = (totalsByTrialYear[0] as number[]).length;
  const bands: PercentileBands[] = new Array(numYears);

  for (let y = 0; y < numYears; y++) {
    const col = new Array<number>(trials);
    for (let i = 0; i < trials; i++) {
      col[i] = (totalsByTrialYear[i] as number[])[y] as number;
    }
    col.sort((a, b) => a - b);
    const year = inputs.currentYear + y;
    bands[y] = {
      year,
      ageP1: inputs.p1.currentAge + y,
      ageP2: inputs.p2.currentAge + y,
      t: y,
      p10: percentile(col, PERCENTILE_KEYS[0]),
      p25: percentile(col, PERCENTILE_KEYS[1]),
      p50: percentile(col, PERCENTILE_KEYS[2]),
      p75: percentile(col, PERCENTILE_KEYS[3]),
      p90: percentile(col, PERCENTILE_KEYS[4]),
    };
  }
  return bands;
}

/** Clamp the requested trial count into the contract bounds [MIN, MAX]. */
function clampTrials(n: number): number {
  const v = Number.isFinite(n) ? Math.floor(n) : 2000;
  if (v < MIN_TRIALS) return MIN_TRIALS;
  if (v > MAX_TRIALS) return MAX_TRIALS;
  return v;
}

/**
 * Build the [numTrials][numYears] REAL-return matrix for `inputs`. The matrix
 * depends ONLY on seed + trial count + horizon length (currentAge/lifeExpectancy
 * → numYears), none of which change as the solver varies retirementAge or the
 * spend search varies spending — so a single matrix can be shared, bit-for-bit,
 * across the chosen-age MC, the sustainable-spend search, and every solver
 * offset, instead of being rebuilt ~33× per recompute.
 */
export function buildReturnsMatrix(inputs: RetirementInputs): number[][] {
  const numTrials = clampTrials(inputs.market.numTrials);
  const horizon = horizonYear(inputs);
  const numYears = horizon - inputs.currentYear + 1;
  return sampleReturns(
    inputs.market.seed,
    numYears,
    numTrials,
    inputs.market.expectedRealReturn,
    inputs.market.volatility,
  );
}

/**
 * Options to skip the expensive, sometimes-unneeded derived outputs.
 * The solver only reads `successProbability`, so it can skip the
 * sustainable-spend binary search (which itself runs numTrials*~28 paths) and
 * the per-year band/histogram aggregation.
 */
export interface MonteCarloOptions {
  skipSustainableSpend?: boolean;
  skipBands?: boolean;
  /**
   * Precomputed returns matrix to reuse instead of sampling a fresh one. Must
   * match this inputs' [clampTrials(numTrials)][numYears] dimensions (see
   * buildReturnsMatrix). When omitted, a matrix is sampled internally — so
   * standalone callers/tests behave exactly as before.
   */
  returnsMatrix?: number[][];
}

/**
 * Full Monte Carlo at the persons' CHOSEN retirement ages.
 * numTrials is clamped to [MIN_TRIALS, MAX_TRIALS].
 */
export function runMonteCarlo(
  inputs: RetirementInputs,
  config: EngineConfig = DEFAULT_ENGINE_CONFIG,
  options: MonteCarloOptions = {},
): MonteCarloResult {
  const cfg = config;
  const { skipSustainableSpend = false, skipBands = false } = options;
  const numTrials = clampTrials(inputs.market.numTrials);
  const horizon = horizonYear(inputs);
  const numYears = horizon - inputs.currentYear + 1;

  // Reuse a shared matrix when provided; otherwise sample one (unchanged path).
  const returnsMatrix =
    options.returnsMatrix ??
    sampleReturns(
      inputs.market.seed,
      numYears,
      numTrials,
      inputs.market.expectedRealReturn,
      inputs.market.volatility,
    );

  // [trial][year] of end-of-year total balances (clamped >= 0).
  const totalsByTrialYear: number[][] = new Array(numTrials);
  const endingBalances: number[] = new Array(numTrials);
  let successes = 0;
  let estates = 0;

  // Depletion histogram keyed by calendar year (one bucket per year).
  const depletionCounts = new Map<Year, number>();

  for (let i = 0; i < numTrials; i++) {
    const { rows, depleted, depletionYear } = runSinglePath(
      inputs,
      returnsMatrix[i] as number[],
      cfg,
    );
    const totals = new Array<number>(numYears);
    for (let y = 0; y < numYears; y++) {
      const total = (rows[y] as { total: number }).total;
      totals[y] = total > 0 ? total : 0;
    }
    totalsByTrialYear[i] = totals;

    const ending = (totals[numYears - 1] as number) ?? 0;
    endingBalances[i] = ending;

    if (!depleted) successes++;
    if (ending > 0) estates++;
    if (depleted && depletionYear !== null) {
      depletionCounts.set(depletionYear, (depletionCounts.get(depletionYear) ?? 0) + 1);
    }
  }

  const successProbability = numTrials > 0 ? successes / numTrials : 0;
  const estateProbability = numTrials > 0 ? estates / numTrials : 0;

  const bands = skipBands ? [] : buildBands(totalsByTrialYear, inputs);

  const sortedEndings = endingBalances.slice().sort((a, b) => a - b);
  const medianEndingBalance = percentile(sortedEndings, 0.5);
  const p10EndingBalance = percentile(sortedEndings, 0.1);
  const p90EndingBalance = percentile(sortedEndings, 0.9);

  const depletionHistogram = skipBands
    ? []
    : buildDepletionHistogram(depletionCounts, inputs, cfg);

  // Share the same matrix with the spend search (same dims; spending doesn't
  // affect returns) to avoid resampling it.
  const medianSustainableSpend = skipSustainableSpend
    ? 0
    : solveSustainableSpend(inputs, cfg, returnsMatrix);

  return {
    successProbability,
    bands,
    endingBalances,
    medianEndingBalance,
    p10EndingBalance,
    p90EndingBalance,
    estateProbability,
    medianSustainableSpend,
    depletionHistogram,
    numTrials,
  };
}

/**
 * Build a contiguous per-year depletion histogram from the simulated
 * retirement window through the horizon. Buckets with zero depletions are
 * included so charts render a continuous x-axis; bucket width is
 * config.histogramBucketYears (>= 1).
 */
function buildDepletionHistogram(
  counts: Map<Year, number>,
  inputs: RetirementInputs,
  config: EngineConfig,
): DepletionBucket[] {
  const horizon = horizonYear(inputs);
  // Depletion can only occur once spending is active (at/after the retirement
  // year), so start the histogram at the retirement window the comment
  // describes rather than padding leading guaranteed-zero pre-retirement years.
  const start = Math.min(resolveRetirementYear(inputs, config), horizon);
  const width = Math.max(1, Math.floor(config.histogramBucketYears));
  const buckets: DepletionBucket[] = [];

  for (let year = start; year <= horizon; year += width) {
    let count = 0;
    for (let y = year; y < year + width && y <= horizon; y++) {
      count += counts.get(y) ?? 0;
    }
    // Representative older-person age in this bucket's first year.
    const t = year - inputs.currentYear;
    const age = Math.max(inputs.p1.currentAge + t, inputs.p2.currentAge + t);
    buckets.push({ year, age, count });
  }
  return buckets;
}

/**
 * Binary-search the constant real household spend at which the success
 * probability equals targetSuccessProbability for the CHOSEN ages.
 * Uses the SAME seed throughout so each evaluation is comparable.
 * Returns the largest spend whose success probability is still >= target.
 */
export function solveSustainableSpend(
  inputs: RetirementInputs,
  config: EngineConfig,
  precomputedReturns?: number[][],
): USD {
  const target = config.targetSuccessProbability;
  const numTrials = clampTrials(inputs.market.numTrials);
  const horizon = horizonYear(inputs);
  const numYears = horizon - inputs.currentYear + 1;

  // Reuse one returns matrix for every spend evaluation (apples-to-apples).
  // Accept a shared matrix from the caller to avoid resampling; fall back to
  // sampling so standalone callers behave exactly as before.
  const returnsMatrix =
    precomputedReturns ??
    sampleReturns(
      inputs.market.seed,
      numYears,
      numTrials,
      inputs.market.expectedRealReturn,
      inputs.market.volatility,
    );

  const successAt = (spend: number): number => {
    const trial: RetirementInputs = {
      ...inputs,
      spending: { ...inputs.spending, householdRetirementSpending: spend },
    };
    let successes = 0;
    for (let i = 0; i < numTrials; i++) {
      const { depleted } = runSinglePath(trial, returnsMatrix[i] as number[], config);
      if (!depleted) successes++;
    }
    return numTrials > 0 ? successes / numTrials : 0;
  };

  // Bracket: lo always meets target (spend 0 -> portfolio only grows),
  // hi is a generous upper bound based on the starting portfolio.
  let lo = 0;
  // Upper bound: current spend or a multiple of total assets, whichever larger.
  const totalAssets = inputs.accounts.reduce(
    (s, a) => s + (Number.isFinite(a.balance) ? a.balance : 0),
    0,
  );
  let hi = Math.max(
    inputs.spending.householdRetirementSpending * 4,
    totalAssets * 0.5,
    50_000,
  );

  // Ensure hi actually fails the target; if even hi succeeds, return hi.
  if (successAt(hi) >= target) {
    return hi;
  }

  // Up to 28 iterations -> sub-dollar precision on any realistic bracket, but
  // stop early once the bracket is already sub-dollar wide (the documented
  // precision floor): this typically halves the iteration count, and the
  // remaining < $1 of width cannot change the result at the precision we report.
  for (let iter = 0; iter < 28; iter++) {
    const mid = (lo + hi) / 2;
    if (successAt(mid) >= target) {
      lo = mid; // mid is sustainable -> push higher
    } else {
      hi = mid; // mid too high -> pull lower
    }
    if (hi - lo < 1) break;
  }
  return lo;
}
