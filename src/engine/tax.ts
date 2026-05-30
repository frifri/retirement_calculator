// src/engine/tax.ts
// ============================================================================
// Simplified flat-rate tax helpers + IRS Uniform Lifetime Table divisors.
// All amounts REAL today-$. Pure functions, no state.
// ============================================================================
import type { Rate, USD } from '../types';
import { RMD_FLOOR_DIVISOR } from './constants';

/**
 * Gross withdrawal from a tax-deferred account needed to NET `net` after a
 * flat ordinary-income tax `rate`.  gross * (1 - rate) = net  =>  gross = net/(1-rate).
 * For rate >= 1 (degenerate) the gross is unbounded; we clamp the divisor.
 */
export function grossUpTaxDeferred(net: USD, rate: Rate): USD {
  if (net <= 0) return 0;
  const denom = 1 - rate;
  if (denom <= 1e-9) return net / 1e-9;
  return net / denom;
}

/**
 * Gross sale from a taxable account needed to NET `net`, given that only the
 * `gainFraction` of each dollar sold is a taxable capital gain:
 *   net = gross - (gross * gainFraction) * rate
 *       = gross * (1 - gainFraction * rate)
 *   gross = net / (1 - gainFraction * rate)
 */
export function grossUpTaxable(net: USD, gainFraction: Rate, rate: Rate): USD {
  if (net <= 0) return 0;
  const denom = 1 - gainFraction * rate;
  if (denom <= 1e-9) return net / 1e-9;
  return net / denom;
}

/**
 * Fraction of a taxable balance that is unrealized gain (and thus taxed on sale):
 *   gainFraction = 1 - (basis / balance), clamped to [0, 1].
 * Returns 0 when balance <= 0 (nothing to sell, no gain).
 */
export function gainFraction(balance: USD, basis: USD): Rate {
  if (balance <= 0) return 0;
  const g = 1 - basis / balance;
  if (g < 0) return 0;
  if (g > 1) return 1;
  return g;
}

/**
 * IRS Uniform Lifetime Table divisor for a given age.
 * - Below `rmdStartAge`: Infinity (=> RMD of 0, since balance/Infinity = 0).
 * - Ages with no table entry above ~100 floor at RMD_FLOOR_DIVISOR (2.0).
 *
 * The table below is the IRS Uniform Lifetime Table (2022+) keyed by age.
 */
export function divisorForAge(age: number, rmdStartAge: number): number {
  if (age < rmdStartAge) return Infinity;
  const whole = Math.floor(age);
  if (whole >= 120) return RMD_FLOOR_DIVISOR;
  // Ages at/above the start age but below the lowest tabulated entry (72) use
  // the age-72 divisor rather than the very aggressive floor, so a configured
  // rmdStartAge in [62, 71] yields a realistic (~27) divisor, not 2.0.
  if (whole < 72) return UNIFORM_LIFETIME_TABLE[72] as number;
  const d = UNIFORM_LIFETIME_TABLE[whole];
  if (d === undefined) {
    // Any gap above 72 falls back to the floor so RMDs are still well-defined.
    return RMD_FLOOR_DIVISOR;
  }
  return d;
}

/**
 * IRS Uniform Lifetime Table (effective 2022) — distribution period by age.
 * Source: IRS Publication 590-B, Appendix B, Table III.
 * Only ages 72+ are tabulated (RMDs cannot start earlier under current law);
 * `divisorForAge` already returns Infinity below the configured start age.
 */
const UNIFORM_LIFETIME_TABLE: Record<number, number> = {
  72: 27.4,
  73: 26.5,
  74: 25.5,
  75: 24.6,
  76: 23.7,
  77: 22.9,
  78: 22.0,
  79: 21.1,
  80: 20.2,
  81: 19.4,
  82: 18.5,
  83: 17.7,
  84: 16.8,
  85: 16.0,
  86: 15.2,
  87: 14.4,
  88: 13.7,
  89: 12.9,
  90: 12.2,
  91: 11.5,
  92: 10.8,
  93: 10.1,
  94: 9.5,
  95: 8.9,
  96: 8.4,
  97: 7.8,
  98: 7.3,
  99: 6.8,
  100: 6.4,
  101: 6.0,
  102: 5.6,
  103: 5.2,
  104: 4.9,
  105: 4.6,
  106: 4.3,
  107: 4.1,
  108: 3.9,
  109: 3.7,
  110: 3.5,
  111: 3.4,
  112: 3.3,
  113: 3.1,
  114: 3.0,
  115: 2.9,
  116: 2.8,
  117: 2.7,
  118: 2.5,
  119: 2.3,
  120: RMD_FLOOR_DIVISOR,
};
