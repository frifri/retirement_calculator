// src/engine/simulate.ts
// ============================================================================
// Top-level orchestrator: the ONE function the UI calls.
// Runs Monte Carlo + deterministic at the CHOSEN ages, derives the
// income-vs-expense series, runs the earliest-joint-retirement solver, computes
// the status vs target, and assembles the SimulationResult. Pure & synchronous.
// ============================================================================
import type {
  DeterministicResult,
  EngineConfig,
  IncomeExpensePoint,
  ResultStatus,
  RetirementInputs,
  SimulationResult,
} from '../types';
import { CAUTION_BAND, DEFAULT_ENGINE_CONFIG } from './constants';
import { runDeterministic } from './simulation';
import { buildReturnsMatrix, runMonteCarlo } from './montecarlo';
import { earliestRetirementAge } from './solver';

/**
 * Merge a partial EngineConfig over the defaults. Arrays/scalars are replaced
 * wholesale (no deep merge needed for this flat config).
 */
function resolveConfig(config?: Partial<EngineConfig>): EngineConfig {
  if (!config) return DEFAULT_ENGINE_CONFIG;
  return { ...DEFAULT_ENGINE_CONFIG, ...config };
}

/**
 * THE entrypoint. Runs everything and returns an assembled SimulationResult.
 */
export function runSimulation(
  inputs: RetirementInputs,
  config?: Partial<EngineConfig>,
): SimulationResult {
  const start = now();
  // Inputs may carry their own config; explicit overrides win over both it and
  // the global defaults.
  const cfg = resolveConfig({ ...inputs.config, ...config });

  // Sample the chosen-age returns matrix once and reuse it for the chosen-age MC
  // and its sustainable-spend search. (The solver sweeps retirementAge, so it
  // builds its own shared matrix internally — same seed, so bit-identical.)
  const returnsMatrix = buildReturnsMatrix(inputs);

  const deterministic = runDeterministic(inputs, cfg);
  const monteCarlo = runMonteCarlo(inputs, cfg, { returnsMatrix });
  const solver = earliestRetirementAge(inputs, cfg);
  const incomeExpense = buildIncomeExpense(deterministic);

  const chosenSuccessProbability = monteCarlo.successProbability;
  const status = statusFor(chosenSuccessProbability, cfg.targetSuccessProbability);

  return {
    monteCarlo,
    deterministic,
    incomeExpense,
    solver,
    chosenSuccessProbability,
    status,
    computeMs: now() - start,
    inputs,
  };
}

/** Derive the IncomeExpensePoint[] chart series from a deterministic result. */
export function buildIncomeExpense(det: DeterministicResult): IncomeExpensePoint[] {
  return det.rows.map((r) => ({
    year: r.year,
    ageP1: r.ageP1,
    ageP2: r.ageP2,
    socialSecurity: r.socialSecurity,
    pension: r.pension,
    otherIncome: r.otherIncome,
    portfolioWithdrawal: r.withdrawals,
    expenses: r.spendingTarget + r.oneOff,
  }));
}

/**
 * Map a chosen success probability against the target into a status:
 *   success  : chosen >= target
 *   caution  : target - CAUTION_BAND <= chosen < target
 *   risk     : chosen < target - CAUTION_BAND
 */
export function statusFor(chosen: number, target: number): ResultStatus {
  if (chosen >= target) return 'success';
  if (chosen >= target - CAUTION_BAND) return 'caution';
  return 'risk';
}

/** High-resolution-ish monotonic clock, with a Date fallback for non-DOM envs. */
function now(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}
