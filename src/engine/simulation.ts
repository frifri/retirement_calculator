// src/engine/simulation.ts
// ============================================================================
// Deterministic single-path projection + the shared per-year stepper used by
// both the deterministic run and every Monte Carlo path.
//
// CONTRACT: everything here is in REAL (today's) dollars. Inflation touches
// ONLY (a) display conversion (display.ts) and (b) eroding non-COLA income
// streams in real terms (see incomeForYear). Sampled/expected returns are REAL.
// Pure: no React, no store, no global mutable state. (§5.1 ordering is binding.)
// ============================================================================
import type {
  AccountBuckets,
  AccountKind,
  DeterministicResult,
  EngineConfig,
  IncomeStream,
  Person,
  RetirementInputs,
  PathState,
  USD,
  Year,
  YearRow,
} from '../types';
import { DEFAULT_ENGINE_CONFIG, accountKindOf } from './constants';
import { divisorForAge, gainFraction, grossUpTaxDeferred, grossUpTaxable } from './tax';

// ---------------------------------------------------------------------------
// Account pooling
// ---------------------------------------------------------------------------

/**
 * Pool the UI's named accounts into the four engine buckets and seed the
 * taxable cost basis. Taxable basis starts as
 *   sum(balance) * taxableCostBasisFraction
 * for accounts mapping to the `taxable` bucket.
 */
export function poolAccounts(inputs: RetirementInputs): {
  balances: AccountBuckets;
  taxableBasis: USD;
} {
  const balances: AccountBuckets = { taxDeferred: 0, roth: 0, taxable: 0, cash: 0 };
  let taxableBalance = 0;
  for (const acc of inputs.accounts) {
    const kind = accountKindOf(acc.type);
    const bal = Number.isFinite(acc.balance) ? acc.balance : 0;
    balances[kind] += bal;
    if (kind === 'taxable') taxableBalance += bal;
  }
  const basisFrac = clamp01(inputs.market.taxableCostBasisFraction);
  return { balances, taxableBasis: taxableBalance * basisFrac };
}

// ---------------------------------------------------------------------------
// Retirement-year resolution (R14 / contributeUntil)
// ---------------------------------------------------------------------------

/**
 * Calendar year the household begins lifestyle spending and stops contributing,
 * derived from the persons' CHOSEN retirement ages and the contributeUntil rule.
 * - 'firstRetire' (default): the EARLIER of the two retirement years.
 * - 'lastRetire':            the LATER of the two retirement years.
 */
export function resolveRetirementYear(inputs: RetirementInputs, config: EngineConfig): Year {
  const y1 = retirementYearOf(inputs.p1, inputs.currentYear);
  const y2 = retirementYearOf(inputs.p2, inputs.currentYear);
  return config.contributeUntil === 'lastRetire' ? Math.max(y1, y2) : Math.min(y1, y2);
}

function retirementYearOf(p: Person, currentYear: Year): Year {
  return currentYear + Math.max(0, p.retirementAge - p.currentAge);
}

/** Last calendar year simulated (inclusive), driven by the longer life expectancy. */
export function horizonYear(inputs: RetirementInputs): Year {
  const span1 = Math.max(0, inputs.p1.lifeExpectancy - inputs.p1.currentAge);
  const span2 = Math.max(0, inputs.p2.lifeExpectancy - inputs.p2.currentAge);
  return inputs.currentYear + Math.max(span1, span2);
}

// ---------------------------------------------------------------------------
// Income / one-off helpers
// ---------------------------------------------------------------------------

interface IncomeBreakdown {
  total: USD; // recurring, taxable+non-taxable, excludes lump sums
  socialSecurity: USD;
  pension: USD;
  other: USD;
  ssTax: USD; // tax due on the taxable portion of SS this year
}

function streamActive(s: IncomeStream, year: Year, ageP1: number, ageP2: number): boolean {
  const age = s.owner === 'P1' ? ageP1 : s.owner === 'P2' ? ageP2 : null;

  // Start gate.
  if (s.owner === 'joint') {
    if (s.startYear !== undefined && year < s.startYear) return false;
  } else {
    if (s.startAge !== undefined && age !== null && age < s.startAge) return false;
  }

  // End gate (inclusive).
  if (s.endYear !== undefined && year > s.endYear) return false;
  if (s.endAge !== undefined && age !== null && age > s.endAge) return false;

  // No explicit gates => active for the whole horizon.
  return true;
}

/**
 * Recurring income for a calendar year, in REAL dollars.
 * Non-COLA (inflationAdjusted=false) streams erode in real terms by
 *   amount / (1 + inflationRate)^(year - currentYear)
 * COLA streams stay real-constant (NO inflation applied — this is the
 * double-count guard from §11). Lump sums are handled separately, not here.
 */
function incomeForYear(
  inputs: RetirementInputs,
  year: Year,
  ageP1: number,
  ageP2: number,
): IncomeBreakdown {
  const { currentYear, market } = inputs;
  const t = year - currentYear;
  const erosion = Math.pow(1 + market.inflationRate, t); // divisor for non-COLA
  const out: IncomeBreakdown = {
    total: 0,
    socialSecurity: 0,
    pension: 0,
    other: 0,
    ssTax: 0,
  };

  for (const s of inputs.incomeStreams) {
    if (s.lumpSum) continue; // lump sums deposited elsewhere
    if (!streamActive(s, year, ageP1, ageP2)) continue;

    let amount = s.annualAmount;
    if (!Number.isFinite(amount) || amount === 0) continue;
    if (!s.inflationAdjusted) amount = amount / erosion;

    out.total += amount;

    if (s.type === 'socialSecurity') {
      out.socialSecurity += amount;
      if (s.taxable) {
        const portion = s.ssTaxablePortion ?? 0.85;
        out.ssTax += amount * portion * market.effectiveTaxRate;
      }
    } else if (s.type === 'pension') {
      out.pension += amount;
    } else {
      out.other += amount;
    }
  }
  return out;
}

/** Sum of lump-sum income streams firing exactly this calendar year. */
function lumpSumForYear(
  inputs: RetirementInputs,
  year: Year,
  ageP1: number,
  ageP2: number,
): { gross: USD; net: USD } {
  const { currentYear, market } = inputs;
  let gross = 0;
  let net = 0;
  for (const s of inputs.incomeStreams) {
    if (!s.lumpSum) continue;
    // A lump sum fires in its single start year (explicit year, or owner age).
    const fires = lumpSumFiresThisYear(s, year, currentYear, ageP1, ageP2);
    if (!fires) continue;
    const amt = Number.isFinite(s.annualAmount) ? s.annualAmount : 0;
    gross += amt;
    net += s.taxable ? amt * (1 - market.effectiveTaxRate) : amt;
  }
  return { gross, net };
}

function lumpSumFiresThisYear(
  s: IncomeStream,
  year: Year,
  currentYear: Year,
  ageP1: number,
  ageP2: number,
): boolean {
  if (s.owner === 'joint') {
    if (s.startYear !== undefined) return year === s.startYear;
    // No explicit year for a joint lump sum => fire in the first simulated year.
    return year === currentYear;
  }
  const age = s.owner === 'P1' ? ageP1 : ageP2;
  if (s.startAge !== undefined) return age === s.startAge;
  if (s.startYear !== undefined) return year === s.startYear;
  return year === currentYear;
}

/** Sum of one-off expenses dated to this calendar year (real dollars). */
function oneOffForYear(
  inputs: RetirementInputs,
  year: Year,
  ageP1: number,
  ageP2: number,
): USD {
  let sum = 0;
  for (const e of inputs.oneOffExpenses) {
    const amt = Number.isFinite(e.amount) ? e.amount : 0;
    if (amt === 0) continue;
    if (e.year !== undefined) {
      if (e.year === year) sum += amt;
    } else if (e.age !== undefined && e.owner) {
      const age = e.owner === 'P1' ? ageP1 : ageP2;
      if (age === e.age) sum += amt;
    }
  }
  return sum;
}

// ---------------------------------------------------------------------------
// Per-year stepper (§5.1 — implemented in exact order)
// ---------------------------------------------------------------------------

/**
 * Advance ONE calendar year. Pure: returns a fresh PathState + the YearRow.
 * `realReturn` is the REAL return applied this year (fixed for the deterministic
 * path, sampled for a Monte Carlo path).
 */
export function stepYear(
  prev: PathState,
  year: Year,
  realReturn: number,
  inputs: RetirementInputs,
  config: EngineConfig,
  retirementYear: Year,
): { next: PathState; row: YearRow } {
  const { currentYear, market } = inputs;
  const t = year - currentYear;
  const ageP1 = inputs.p1.currentAge + (year - currentYear);
  const ageP2 = inputs.p2.currentAge + (year - currentYear);
  const retired = year >= retirementYear;

  // Working copy of balances (real $).
  let taxDeferred = prev.balances.taxDeferred;
  let roth = prev.balances.roth;
  let taxable = prev.balances.taxable;
  let cash = prev.balances.cash;
  let taxableBasis = prev.taxableBasis;
  let depleted = prev.depleted;

  const startingTotal = taxDeferred + roth + taxable + cash;

  // --- 1. Depletion is permanent. -----------------------------------------
  // Once a path has run out of money it stays depleted: the portfolio is zero
  // for the rest of the horizon and no growth, contributions, RMDs, or surplus
  // reinvestment occur. This keeps `successProbability` (counted as !depleted)
  // internally consistent — a depleted path cannot finish with a positive
  // estate by silently reinvesting a later income surplus.
  if (depleted) {
    const row: YearRow = {
      year,
      ageP1,
      ageP2,
      t,
      retired,
      startingTotal,
      taxDeferred: 0,
      roth: 0,
      taxable: 0,
      cash: 0,
      total: 0,
      contributions: 0,
      income: 0,
      socialSecurity: 0,
      pension: 0,
      otherIncome: 0,
      lumpSum: 0,
      rmd: 0,
      spendingTarget: 0,
      oneOff: 0,
      need: 0,
      withdrawals: 0,
      taxes: 0,
      growth: 0,
      depleted: true,
    };
    const next: PathState = {
      year,
      balances: { taxDeferred: 0, roth: 0, taxable: 0, cash: 0 },
      taxableBasis: 0,
      depleted: true,
    };
    return { next, row };
  }

  // --- 2. Apply REAL return (begin-of-year, before withdrawals). ----------
  const growthTaxDeferred = taxDeferred * realReturn;
  const growthRoth = roth * realReturn;
  const growthTaxable = taxable * realReturn; // raises balance, NOT basis
  const growthCash = cash * market.cashRealReturn;
  taxDeferred += growthTaxDeferred;
  roth += growthRoth;
  taxable += growthTaxable;
  cash += growthCash;
  const growth = growthTaxDeferred + growthRoth + growthTaxable + growthCash;

  // --- 3. Contributions while accumulating (t before retirement year). ----
  let contributions = 0;
  if (year < retirementYear) {
    for (const acc of inputs.accounts) {
      if (!acc.contributeUntilRetirement) continue;
      const add =
        (Number.isFinite(acc.annualContribution) ? acc.annualContribution : 0) +
        (Number.isFinite(acc.employerMatch) ? acc.employerMatch : 0);
      if (add === 0) continue;
      const kind: AccountKind = accountKindOf(acc.type);
      if (kind === 'taxDeferred') taxDeferred += add;
      else if (kind === 'roth') roth += add;
      else if (kind === 'cash') cash += add;
      else {
        taxable += add;
        taxableBasis += add; // taxable contributions add to basis 1:1
      }
      contributions += add;
    }
  }

  // --- 4. Lump-sum income streams -> taxable (balance & basis += net). -----
  const lump = lumpSumForYear(inputs, year, ageP1, ageP2);
  if (lump.net !== 0) {
    taxable += lump.net;
    taxableBasis += lump.net;
  }

  // --- 5. Recurring income (real), split by source; SS tax computed. ------
  const inc = incomeForYear(inputs, year, ageP1, ageP2);

  // --- 6. RMD on tax-deferred using the OLDER person's age (R12). ---------
  const olderAge = Math.max(ageP1, ageP2);
  let rmd = 0;
  if (taxDeferred > 0) {
    const divisor = divisorForAge(olderAge, config.rmdStartAge);
    if (Number.isFinite(divisor) && divisor > 0) {
      rmd = taxDeferred / divisor;
    }
  }

  // --- 7. Spending target + one-offs + need. ------------------------------
  const spendingTarget = retired
    ? inputs.spending.householdRetirementSpending *
      Math.pow(1 + inputs.spending.realSpendingGrowth, year - retirementYear)
    : 0;
  const oneOff = oneOffForYear(inputs, year, ageP1, ageP2);
  const need = spendingTarget + oneOff - inc.total + inc.ssTax;

  // --- 8. Forced RMD first (net of tax), excess after-tax -> taxable. -----
  let taxes = inc.ssTax; // SS taxes are part of taxes paid this year
  let remainingNeed = need;
  if (rmd > 0) {
    const rmdTax = rmd * market.effectiveTaxRate;
    const rmdNet = rmd - rmdTax;
    taxes += rmdTax;
    taxDeferred -= rmd; // remove gross RMD from the bucket
    if (taxDeferred < 0) taxDeferred = 0;

    // Apply the net RMD as cash against this year's need. Whatever remains
    // unspent (or any pre-existing income surplus when need was already
    // negative) flows through to step 9, which reinvests it into taxable.
    remainingNeed -= rmdNet;
  }

  // --- 9. Surplus (need < 0): invest the surplus into taxable. ------------
  // After step 8, remainingNeed can still be negative when income alone
  // exceeds spending (no/low RMD). Reinvest the absolute surplus.
  if (remainingNeed < 0) {
    const surplus = -remainingNeed;
    taxable += surplus;
    taxableBasis += surplus;
    remainingNeed = 0;
  }

  // --- 10. Withdraw remainingNeed in withdrawalOrder, grossing up tax. ----
  let withdrawals = 0; // gross withdrawn from the portfolio
  if (remainingNeed > 0) {
    for (const kind of config.withdrawalOrder) {
      if (remainingNeed <= 0) break;
      if (kind === 'cash') {
        const take = Math.min(cash, remainingNeed); // cash is tax-free to spend
        cash -= take;
        withdrawals += take;
        remainingNeed -= take;
      } else if (kind === 'roth') {
        const take = Math.min(roth, remainingNeed); // roth withdrawals tax-free
        roth -= take;
        withdrawals += take;
        remainingNeed -= take;
      } else if (kind === 'taxDeferred') {
        if (taxDeferred <= 0) continue;
        const grossNeeded = grossUpTaxDeferred(remainingNeed, market.effectiveTaxRate);
        const gross = Math.min(taxDeferred, grossNeeded);
        const tax = gross * market.effectiveTaxRate;
        const net = gross - tax;
        taxDeferred -= gross;
        withdrawals += gross;
        taxes += tax;
        remainingNeed -= net;
      } else {
        // taxable: gross up using current gain fraction, recomputed per sale.
        if (taxable <= 0) continue;
        const gf = gainFraction(taxable, taxableBasis);
        const grossNeeded = grossUpTaxable(remainingNeed, gf, market.effectiveTaxRate);
        const gross = Math.min(taxable, grossNeeded);
        const gain = gross * gf;
        const tax = gain * market.effectiveTaxRate;
        const net = gross - tax;
        // Selling consumes basis proportionally to the balance fraction sold.
        const basisConsumed = taxable > 0 ? taxableBasis * (gross / taxable) : 0;
        taxable -= gross;
        taxableBasis -= basisConsumed;
        withdrawals += gross;
        taxes += tax;
        remainingNeed -= net;
      }
    }
  }

  // --- 11. Depletion latch + clamp negatives. -----------------------------
  if (remainingNeed > 1e-6) {
    depleted = true;
  }
  if (taxDeferred < 0) taxDeferred = 0;
  if (roth < 0) roth = 0;
  if (taxable < 0) taxable = 0;
  if (cash < 0) cash = 0;
  // Keep basis within [0, balance].
  if (taxableBasis < 0) taxableBasis = 0;
  if (taxableBasis > taxable) taxableBasis = taxable;

  const total = taxDeferred + roth + taxable + cash;

  // --- 12. Record the YearRow. --------------------------------------------
  const row: YearRow = {
    year,
    ageP1,
    ageP2,
    t,
    retired,
    startingTotal,
    taxDeferred,
    roth,
    taxable,
    cash,
    total,
    contributions,
    income: inc.total,
    socialSecurity: inc.socialSecurity,
    pension: inc.pension,
    otherIncome: inc.other,
    lumpSum: lump.gross,
    rmd,
    spendingTarget,
    oneOff,
    need,
    withdrawals,
    taxes,
    growth,
    depleted,
  };

  const next: PathState = {
    year,
    balances: { taxDeferred, roth, taxable, cash },
    taxableBasis,
    depleted,
  };
  return { next, row };
}

// ---------------------------------------------------------------------------
// Deterministic run
// ---------------------------------------------------------------------------

/**
 * Run the deterministic path at r = expectedRealReturn every year, using the
 * persons' CHOSEN retirement ages from `inputs`.
 */
export function runDeterministic(
  inputs: RetirementInputs,
  config: EngineConfig = DEFAULT_ENGINE_CONFIG,
): DeterministicResult {
  const cfg = config;
  const retirementYear = resolveRetirementYear(inputs, cfg);
  const horizon = horizonYear(inputs);
  const { balances, taxableBasis } = poolAccounts(inputs);

  let state: PathState = {
    year: inputs.currentYear - 1,
    balances,
    taxableBasis,
    depleted: false,
  };

  const rows: YearRow[] = [];
  let depletionYear: Year | null = null;
  const r = inputs.market.expectedRealReturn;

  for (let year = inputs.currentYear; year <= horizon; year++) {
    const { next, row } = stepYear(state, year, r, inputs, cfg, retirementYear);
    rows.push(row);
    if (depletionYear === null && row.depleted) depletionYear = year;
    state = next;
  }

  const endingBalance = rows.length > 0 ? (rows[rows.length - 1] as YearRow).total : 0;
  return {
    rows,
    endingBalance,
    depleted: depletionYear !== null,
    depletionYear,
  };
}

// ---------------------------------------------------------------------------
// Single stochastic path
// ---------------------------------------------------------------------------

/**
 * Run a single stochastic path given a precomputed per-year REAL return vector.
 * `returns[i]` is applied to the (i+1)-th simulated year. If the vector is
 * shorter than the horizon, the expected real return is used as a fallback.
 */
export function runSinglePath(
  inputs: RetirementInputs,
  returns: number[],
  config: EngineConfig,
): { rows: YearRow[]; depleted: boolean; depletionYear: Year | null } {
  const retirementYear = resolveRetirementYear(inputs, config);
  const horizon = horizonYear(inputs);
  const { balances, taxableBasis } = poolAccounts(inputs);

  let state: PathState = {
    year: inputs.currentYear - 1,
    balances,
    taxableBasis,
    depleted: false,
  };

  const rows: YearRow[] = [];
  let depletionYear: Year | null = null;
  let i = 0;
  for (let year = inputs.currentYear; year <= horizon; year++, i++) {
    const r = i < returns.length ? (returns[i] as number) : inputs.market.expectedRealReturn;
    const { next, row } = stepYear(state, year, r, inputs, config, retirementYear);
    rows.push(row);
    if (depletionYear === null && row.depleted) depletionYear = year;
    state = next;
  }

  return { rows, depleted: depletionYear !== null, depletionYear };
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function clamp01(x: number): number {
  if (!Number.isFinite(x)) return 0;
  if (x < 0) return 0;
  if (x > 1) return 1;
  return x;
}
