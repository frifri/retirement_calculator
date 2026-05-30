// src/engine/__tests__/inflation.test.ts
// ============================================================================
// DOUBLE-COUNT GUARD: when every income stream is COLA (inflationAdjusted),
// changing the inflation rate must NOT change the real path or the success
// probability. Inflation is only allowed to touch display + non-COLA erosion.
// ============================================================================
import { describe, it, expect } from 'vitest';
import type { EngineConfig, RetirementInputs } from '../../types';
import { runDeterministic } from '../simulation';
import { runMonteCarlo } from '../montecarlo';
import { DEFAULT_ENGINE_CONFIG } from '../constants';

const cfg: EngineConfig = { ...DEFAULT_ENGINE_CONFIG };

function allColaInputs(inflationRate: number): RetirementInputs {
  return {
    currentYear: 2026,
    p1: {
      id: 'P1',
      name: 'A',
      currentAge: 55,
      retirementAge: 60,
      lifeExpectancy: 85,
      ssClaimAge: 67,
      ssAnnualBenefit: 30_000,
    },
    p2: {
      id: 'P2',
      name: 'B',
      currentAge: 54,
      retirementAge: 60,
      lifeExpectancy: 86,
      ssClaimAge: 67,
      ssAnnualBenefit: 24_000,
    },
    accounts: [
      {
        id: 'td',
        name: '401k',
        type: 'traditional_401k',
        owner: 'P1',
        balance: 600_000,
        annualContribution: 20_000,
        employerMatch: 5_000,
        contributeUntilRetirement: true,
      },
      {
        id: 'tx',
        name: 'Brokerage',
        type: 'taxable',
        owner: 'joint',
        balance: 200_000,
        annualContribution: 5_000,
        employerMatch: 0,
        contributeUntilRetirement: true,
      },
      {
        id: 'cash',
        name: 'Cash',
        type: 'cash',
        owner: 'joint',
        balance: 50_000,
        annualContribution: 0,
        employerMatch: 0,
        contributeUntilRetirement: false,
      },
    ],
    spending: { householdRetirementSpending: 70_000, realSpendingGrowth: 0 },
    // Every stream is COLA => real-constant => inflation must not matter.
    incomeStreams: [
      {
        id: 'ss1',
        label: 'SS A',
        type: 'socialSecurity',
        owner: 'P1',
        annualAmount: 30_000,
        startAge: 67,
        inflationAdjusted: true,
        taxable: true,
        ssTaxablePortion: 0.85,
      },
      {
        id: 'pen',
        label: 'Pension',
        type: 'pension',
        owner: 'P2',
        annualAmount: 18_000,
        startAge: 60,
        inflationAdjusted: true,
        taxable: true,
      },
    ],
    oneOffExpenses: [{ id: 'o', label: 'Roof', year: 2032, amount: 20_000 }],
    market: {
      expectedRealReturn: 0.05,
      volatility: 0.1,
      inflationRate,
      cashRealReturn: 0,
      effectiveTaxRate: 0.15,
      taxableCostBasisFraction: 0.5,
      numTrials: 800,
      seed: 4242,
    },
    config: { ...DEFAULT_ENGINE_CONFIG },
  };
}

describe('inflation double-count guard (all-COLA streams)', () => {
  it('deterministic real path is identical at 2.5% vs 8% inflation', () => {
    const low = runDeterministic(allColaInputs(0.025), cfg);
    const high = runDeterministic(allColaInputs(0.08), cfg);

    expect(low.rows.length).toBe(high.rows.length);
    for (let i = 0; i < low.rows.length; i++) {
      const a = low.rows[i]!;
      const b = high.rows[i]!;
      expect(b.total).toBeCloseTo(a.total, 6);
      expect(b.income).toBeCloseTo(a.income, 6);
      expect(b.withdrawals).toBeCloseTo(a.withdrawals, 6);
      expect(b.taxes).toBeCloseTo(a.taxes, 6);
      expect(b.spendingTarget).toBeCloseTo(a.spendingTarget, 6);
    }
    expect(high.endingBalance).toBeCloseTo(low.endingBalance, 6);
  });

  it('Monte Carlo success probability is identical at 2.5% vs 8% inflation', () => {
    const low = runMonteCarlo(allColaInputs(0.025), cfg);
    const high = runMonteCarlo(allColaInputs(0.08), cfg);
    expect(high.successProbability).toBeCloseTo(low.successProbability, 12);
    expect(high.medianEndingBalance).toBeCloseTo(low.medianEndingBalance, 4);
  });
});
