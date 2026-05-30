// src/engine/__tests__/montecarlo.test.ts
// ============================================================================
// Monte Carlo monotonicity sanity (fixed seed):
//  - doubling the portfolio cannot LOWER success probability
//  - higher spending cannot RAISE success probability
//  - PRNG/return sampling are deterministic for a given seed
// ============================================================================
import { describe, it, expect } from 'vitest';
import type { EngineConfig, RetirementInputs } from '../../types';
import { runMonteCarlo } from '../montecarlo';
import { mulberry32, sampleReturns } from '../returns';
import { DEFAULT_ENGINE_CONFIG } from '../constants';

const cfg: EngineConfig = { ...DEFAULT_ENGINE_CONFIG };

function baseInputs(): RetirementInputs {
  return {
    currentYear: 2026,
    p1: {
      id: 'P1',
      name: 'A',
      currentAge: 58,
      retirementAge: 60,
      lifeExpectancy: 90,
      ssClaimAge: 67,
      ssAnnualBenefit: 24_000,
    },
    p2: {
      id: 'P2',
      name: 'B',
      currentAge: 57,
      retirementAge: 60,
      lifeExpectancy: 92,
      ssClaimAge: 67,
      ssAnnualBenefit: 20_000,
    },
    accounts: [
      {
        id: 'td',
        name: '401k',
        type: 'traditional_401k',
        owner: 'P1',
        balance: 500_000,
        annualContribution: 0,
        employerMatch: 0,
        contributeUntilRetirement: false,
      },
    ],
    spending: { householdRetirementSpending: 60_000, realSpendingGrowth: 0 },
    incomeStreams: [
      {
        id: 'ss1',
        label: 'SS A',
        type: 'socialSecurity',
        owner: 'P1',
        annualAmount: 24_000,
        startAge: 67,
        inflationAdjusted: true,
        taxable: true,
        ssTaxablePortion: 0.85,
      },
    ],
    oneOffExpenses: [],
    market: {
      expectedRealReturn: 0.045,
      volatility: 0.13,
      inflationRate: 0.025,
      cashRealReturn: 0,
      effectiveTaxRate: 0.15,
      taxableCostBasisFraction: 0.5,
      numTrials: 1000,
      seed: 777,
    },
    config: { ...DEFAULT_ENGINE_CONFIG },
  };
}

function withBalance(inputs: RetirementInputs, balance: number): RetirementInputs {
  return {
    ...inputs,
    accounts: inputs.accounts.map((a, i) => (i === 0 ? { ...a, balance } : a)),
  };
}

function withSpend(inputs: RetirementInputs, spend: number): RetirementInputs {
  return { ...inputs, spending: { ...inputs.spending, householdRetirementSpending: spend } };
}

describe('Monte Carlo monotonicity', () => {
  it('doubling the portfolio does not reduce success probability', () => {
    const base = baseInputs();
    const single = runMonteCarlo(withBalance(base, 500_000), cfg);
    const double = runMonteCarlo(withBalance(base, 1_000_000), cfg);
    expect(double.successProbability).toBeGreaterThanOrEqual(single.successProbability);
    expect(double.medianEndingBalance).toBeGreaterThanOrEqual(single.medianEndingBalance);
  });

  it('higher spending does not raise success probability', () => {
    const base = baseInputs();
    const lowSpend = runMonteCarlo(withSpend(base, 50_000), cfg);
    const highSpend = runMonteCarlo(withSpend(base, 90_000), cfg);
    expect(highSpend.successProbability).toBeLessThanOrEqual(lowSpend.successProbability);
  });

  it('reports probabilities and ordered ending balances', () => {
    const mc = runMonteCarlo(baseInputs(), cfg);
    expect(mc.numTrials).toBe(1000);
    expect(mc.successProbability).toBeGreaterThanOrEqual(0);
    expect(mc.successProbability).toBeLessThanOrEqual(1);
    expect(mc.estateProbability).toBeGreaterThanOrEqual(0);
    expect(mc.estateProbability).toBeLessThanOrEqual(1);
    expect(mc.p10EndingBalance).toBeLessThanOrEqual(mc.medianEndingBalance);
    expect(mc.medianEndingBalance).toBeLessThanOrEqual(mc.p90EndingBalance);
    // Bands are per-year and ordered low -> high within each year.
    for (const b of mc.bands) {
      expect(b.p10).toBeLessThanOrEqual(b.p50);
      expect(b.p50).toBeLessThanOrEqual(b.p90);
    }
  });

  it('PRNG and sampleReturns are deterministic for a fixed seed', () => {
    const a = mulberry32(12345);
    const b = mulberry32(12345);
    for (let i = 0; i < 50; i++) expect(a()).toBe(b());

    const m1 = sampleReturns(99, 30, 100, 0.05, 0.12);
    const m2 = sampleReturns(99, 30, 100, 0.05, 0.12);
    expect(m1).toEqual(m2);
    expect(m1.length).toBe(100);
    expect(m1[0]!.length).toBe(30);
    // Returns are guarded to >= -0.99.
    for (const row of m1) for (const r of row) expect(r).toBeGreaterThanOrEqual(-0.99);
  });
});
