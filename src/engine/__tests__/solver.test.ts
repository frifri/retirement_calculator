// src/engine/__tests__/solver.test.ts
// ============================================================================
// Solver sanity: same seed across all candidates; the chosen earliest offset is
// the smallest offset in the sweep meeting the target; later retirement is at
// least as feasible as the chosen one.
// ============================================================================
import { describe, it, expect } from 'vitest';
import type { EngineConfig, RetirementInputs } from '../../types';
import { earliestRetirementAge } from '../solver';
import { DEFAULT_ENGINE_CONFIG } from '../constants';

const cfg: EngineConfig = { ...DEFAULT_ENGINE_CONFIG };

function inputs(): RetirementInputs {
  return {
    currentYear: 2026,
    p1: {
      id: 'P1',
      name: 'A',
      currentAge: 55,
      retirementAge: 60,
      lifeExpectancy: 90,
      ssClaimAge: 67,
      ssAnnualBenefit: 30_000,
    },
    p2: {
      id: 'P2',
      name: 'B',
      currentAge: 53,
      retirementAge: 60,
      lifeExpectancy: 92,
      ssClaimAge: 67,
      ssAnnualBenefit: 26_000,
    },
    accounts: [
      {
        id: 'td',
        name: '401k',
        type: 'traditional_401k',
        owner: 'P1',
        balance: 700_000,
        annualContribution: 25_000,
        employerMatch: 6_000,
        contributeUntilRetirement: true,
      },
      {
        id: 'tx',
        name: 'Brokerage',
        type: 'taxable',
        owner: 'joint',
        balance: 250_000,
        annualContribution: 8_000,
        employerMatch: 0,
        contributeUntilRetirement: true,
      },
    ],
    spending: { householdRetirementSpending: 75_000, realSpendingGrowth: 0 },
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
        id: 'ss2',
        label: 'SS B',
        type: 'socialSecurity',
        owner: 'P2',
        annualAmount: 26_000,
        startAge: 67,
        inflationAdjusted: true,
        taxable: true,
        ssTaxablePortion: 0.85,
      },
    ],
    oneOffExpenses: [],
    market: {
      expectedRealReturn: 0.05,
      volatility: 0.12,
      inflationRate: 0.025,
      cashRealReturn: 0,
      effectiveTaxRate: 0.15,
      taxableCostBasisFraction: 0.5,
      numTrials: 600,
      seed: 31337,
    },
    config: { ...DEFAULT_ENGINE_CONFIG },
  };
}

describe('earliest joint retirement solver', () => {
  it('sweeps both persons together with the same calendar retirement year', () => {
    const res = earliestRetirementAge(inputs(), cfg);
    expect(res.sweep.length).toBeGreaterThan(0);
    res.sweep.forEach((pt, i) => {
      expect(pt.offset).toBe(i);
      expect(pt.retirementYear).toBe(2026 + i);
      expect(pt.p1RetirementAge).toBe(55 + i);
      expect(pt.p2RetirementAge).toBe(53 + i);
      expect(pt.successProbability).toBeGreaterThanOrEqual(0);
      expect(pt.successProbability).toBeLessThanOrEqual(1);
    });
  });

  it('chosen offset is the smallest in the sweep meeting the target', () => {
    const res = earliestRetirementAge(inputs(), cfg);
    if (res.feasible) {
      const firstMeeting = res.sweep.find(
        (p) => p.successProbability >= cfg.targetSuccessProbability,
      );
      expect(firstMeeting).toBeDefined();
      expect(res.retirementYear).toBe(firstMeeting!.retirementYear);
      expect(res.p1RetirementAge).toBe(firstMeeting!.p1RetirementAge);
      expect(res.successProbability).toBeGreaterThanOrEqual(cfg.targetSuccessProbability);
      // Nothing earlier in the sweep met the target.
      const earlier = res.sweep.filter((p) => p.offset < firstMeeting!.offset);
      for (const p of earlier) {
        expect(p.successProbability).toBeLessThan(cfg.targetSuccessProbability);
      }
    } else {
      // Infeasible: no sweep point met the target.
      for (const p of res.sweep) {
        expect(p.successProbability).toBeLessThan(cfg.targetSuccessProbability);
      }
      expect(res.successProbability).toBe(res.bestAchievable);
    }
  });

  it('is reproducible (same seed => identical sweep)', () => {
    const a = earliestRetirementAge(inputs(), cfg);
    const b = earliestRetirementAge(inputs(), cfg);
    expect(a.sweep.map((p) => p.successProbability)).toEqual(
      b.sweep.map((p) => p.successProbability),
    );
    expect(a.feasible).toBe(b.feasible);
    expect(a.retirementYear).toBe(b.retirementYear);
  });

  it('bestAchievable is the max success across the sweep', () => {
    const res = earliestRetirementAge(inputs(), cfg);
    const max = Math.max(...res.sweep.map((p) => p.successProbability));
    expect(res.bestAchievable).toBeCloseTo(max, 12);
  });
});
