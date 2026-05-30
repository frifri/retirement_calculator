// src/engine/__tests__/projection.test.ts
// ============================================================================
// Deterministic projection sanity: with NO flows, $100k @ 5% real for n years
// must equal exactly 100_000 * 1.05^n (no double-count, no hidden taxes).
// ============================================================================
import { describe, it, expect } from 'vitest';
import type { EngineConfig, RetirementInputs } from '../../types';
import { runDeterministic, stepYear, poolAccounts } from '../simulation';
import { DEFAULT_ENGINE_CONFIG } from '../constants';

/**
 * Build a minimal couple with a single Roth bucket of $100k, no contributions,
 * no income, no spending, retiring far in the future so the test window is pure
 * accumulation with no withdrawals, no RMDs (ages stay well under 73), no taxes.
 */
function pureGrowthInputs(realReturn: number): RetirementInputs {
  return {
    currentYear: 2026,
    p1: {
      id: 'P1',
      name: 'A',
      currentAge: 40,
      retirementAge: 70, // retires after the test window
      lifeExpectancy: 50, // horizon = 2026 + 10 = 2036 (11 rows, indices 0..10)
      ssClaimAge: 67,
      ssAnnualBenefit: 0,
    },
    p2: {
      id: 'P2',
      name: 'B',
      currentAge: 38,
      retirementAge: 70,
      lifeExpectancy: 48,
      ssClaimAge: 67,
      ssAnnualBenefit: 0,
    },
    // Roth bucket avoids any taxable-basis bookkeeping; growth is clean.
    accounts: [
      {
        id: 'r1',
        name: 'Roth',
        type: 'roth_ira',
        owner: 'joint',
        balance: 100_000,
        annualContribution: 0,
        employerMatch: 0,
        contributeUntilRetirement: false,
      },
    ],
    spending: { householdRetirementSpending: 0, realSpendingGrowth: 0 },
    incomeStreams: [],
    oneOffExpenses: [],
    market: {
      expectedRealReturn: realReturn,
      volatility: 0,
      inflationRate: 0.025,
      cashRealReturn: 0,
      effectiveTaxRate: 0.15,
      taxableCostBasisFraction: 0.5,
      numTrials: 500,
      seed: 1,
    },
    config: { ...DEFAULT_ENGINE_CONFIG },
  };
}

const cfg: EngineConfig = { ...DEFAULT_ENGINE_CONFIG };

describe('deterministic projection', () => {
  it('grows $100k at 5% real exactly: 100_000 * 1.05^n each year', () => {
    const inputs = pureGrowthInputs(0.05);
    const det = runDeterministic(inputs, cfg);

    expect(det.rows.length).toBe(11); // 2026..2036 inclusive
    det.rows.forEach((row, n) => {
      const expected = 100_000 * Math.pow(1.05, n + 1);
      expect(row.total).toBeCloseTo(expected, 6);
      expect(row.contributions).toBe(0);
      expect(row.withdrawals).toBe(0);
      expect(row.taxes).toBe(0);
      expect(row.rmd).toBe(0);
      expect(row.depleted).toBe(false);
    });

    const finalExpected = 100_000 * Math.pow(1.05, 11);
    expect(det.endingBalance).toBeCloseTo(finalExpected, 6);
    expect(det.depleted).toBe(false);
    expect(det.depletionYear).toBeNull();
  });

  it('poolAccounts pools by tax bucket and seeds taxable basis', () => {
    const inputs = pureGrowthInputs(0.05);
    const { balances, taxableBasis } = poolAccounts(inputs);
    expect(balances.roth).toBe(100_000);
    expect(balances.taxDeferred).toBe(0);
    expect(balances.taxable).toBe(0);
    expect(taxableBasis).toBe(0);
  });

  it('stepYear applies the real return before any flows', () => {
    const inputs = pureGrowthInputs(0.05);
    const { balances, taxableBasis } = poolAccounts(inputs);
    const { row, next } = stepYear(
      { year: 2025, balances, taxableBasis, depleted: false },
      2026,
      0.05,
      inputs,
      cfg,
      2056, // retirementYear far away
    );
    expect(row.total).toBeCloseTo(105_000, 6);
    expect(next.balances.roth).toBeCloseTo(105_000, 6);
    expect(row.growth).toBeCloseTo(5_000, 6);
  });
});
