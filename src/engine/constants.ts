// src/engine/constants.ts
// ============================================================================
// Engine-wide constants and the canonical default EngineConfig.
// Pure data + one pure mapping function. No React, no store imports.
// ============================================================================
import type { AccountKind, AccountUiType, EngineConfig } from '../types';

/** Percentile fractions reported by the Monte Carlo bands, low -> high. */
export const PERCENTILE_KEYS = [0.1, 0.25, 0.5, 0.75, 0.9] as const;

/** Canonical default engine configuration (per build contract §0/R13/R14). */
export const DEFAULT_ENGINE_CONFIG: EngineConfig = {
  withdrawalOrder: ['cash', 'taxable', 'taxDeferred', 'roth'],
  rmdStartAge: 73,
  contributeUntil: 'firstRetire',
  targetSuccessProbability: 0.85,
  histogramBucketYears: 1,
};

/**
 * How far below `targetSuccessProbability` a chosen success probability may fall
 * and still count as "caution" (amber) rather than "risk" (red). Shared by the
 * status logic (statusFor) and the gauge's colored zones so they never disagree.
 */
export const CAUTION_BAND = 0.1;

/** Monte Carlo trial-count clamp bounds (R10). */
export const MAX_TRIALS = 5000;
export const MIN_TRIALS = 500;

/** Solver sweep age cap — neither person is swept past this retirement age. */
export const RETIREMENT_AGE_CAP = 75;

/** IRS Uniform Lifetime Table divisor floor for very old ages. */
export const RMD_FLOOR_DIVISOR = 2.0;

/**
 * Map a UI account type to the engine tax bucket.
 * - traditional_401k / traditional_ira -> taxDeferred
 * - roth_401k / roth_ira / hsa         -> roth (tax-free treatment; R4)
 * - taxable                            -> taxable
 * - cash                               -> cash
 */
export function accountKindOf(type: AccountUiType): AccountKind {
  switch (type) {
    case 'traditional_401k':
    case 'traditional_ira':
      return 'taxDeferred';
    case 'roth_401k':
    case 'roth_ira':
    case 'hsa':
      return 'roth';
    case 'taxable':
      return 'taxable';
    case 'cash':
      return 'cash';
    default: {
      // Exhaustiveness guard; unreachable for well-typed inputs.
      const _never: never = type;
      return _never;
    }
  }
}
