// src/state/defaults.ts
import type { RetirementInputs } from '../types';
import { DEFAULT_ENGINE_CONFIG } from '../engine/constants';

/** The calendar year the default scenario is anchored to. */
export const CURRENT_YEAR = 2026;

/**
 * A concrete, realistic US example couple.
 *
 * Alex (45) & Sam (43): dual-income household with 401(k)s, a Roth IRA, a
 * taxable brokerage, an HSA, and a cash buffer. Both target an early-ish
 * retirement, claim Social Security at full retirement age, and carry a couple
 * of large one-off expenses (new roof, college help) on the horizon.
 *
 * All monetary values are REAL (today's) dollars.
 */
export const defaultInputs: RetirementInputs = {
  currentYear: CURRENT_YEAR,
  p1: {
    id: 'P1',
    name: 'Alex',
    currentAge: 45,
    retirementAge: 62,
    lifeExpectancy: 92,
    ssClaimAge: 67,
    ssAnnualBenefit: 36_000,
  },
  p2: {
    id: 'P2',
    name: 'Sam',
    currentAge: 43,
    retirementAge: 60,
    lifeExpectancy: 94,
    ssClaimAge: 67,
    ssAnnualBenefit: 30_000,
  },
  accounts: [
    {
      id: 'acc1',
      name: 'Alex 401k',
      type: 'traditional_401k',
      owner: 'P1',
      balance: 380_000,
      annualContribution: 23_000,
      employerMatch: 6_000,
      contributeUntilRetirement: true,
    },
    {
      id: 'acc2',
      name: 'Sam 401k',
      type: 'traditional_401k',
      owner: 'P2',
      balance: 210_000,
      annualContribution: 18_000,
      employerMatch: 5_000,
      contributeUntilRetirement: true,
    },
    {
      id: 'acc3',
      name: 'Roth IRA',
      type: 'roth_ira',
      owner: 'joint',
      balance: 95_000,
      annualContribution: 7_000,
      employerMatch: 0,
      contributeUntilRetirement: true,
    },
    {
      id: 'acc4',
      name: 'Brokerage',
      type: 'taxable',
      owner: 'joint',
      balance: 140_000,
      annualContribution: 6_000,
      employerMatch: 0,
      contributeUntilRetirement: true,
    },
    {
      id: 'acc5',
      name: 'HSA',
      type: 'hsa',
      owner: 'joint',
      balance: 28_000,
      annualContribution: 2_000,
      employerMatch: 0,
      contributeUntilRetirement: true,
    },
    {
      id: 'acc6',
      name: 'Cash',
      type: 'cash',
      owner: 'joint',
      balance: 40_000,
      annualContribution: 0,
      employerMatch: 0,
      contributeUntilRetirement: false,
    },
  ],
  spending: {
    householdRetirementSpending: 90_000,
    realSpendingGrowth: 0,
  },
  incomeStreams: [
    {
      id: 'ssP1',
      label: 'Social Security — Alex',
      type: 'socialSecurity',
      owner: 'P1',
      annualAmount: 36_000,
      startAge: 67,
      inflationAdjusted: true,
      taxable: true,
      ssTaxablePortion: 0.85,
    },
    {
      id: 'ssP2',
      label: 'Social Security — Sam',
      type: 'socialSecurity',
      owner: 'P2',
      annualAmount: 30_000,
      startAge: 67,
      inflationAdjusted: true,
      taxable: true,
      ssTaxablePortion: 0.85,
    },
    {
      id: 'pt1',
      label: 'Part-time work (Sam)',
      type: 'partTime',
      owner: 'P2',
      annualAmount: 15_000,
      startAge: 60,
      endAge: 65,
      inflationAdjusted: false,
      taxable: true,
    },
  ],
  oneOffExpenses: [
    { id: 'o1', label: 'New roof', year: 2030, amount: 25_000 },
    { id: 'o2', label: 'Help kids with college', year: 2034, amount: 60_000 },
  ],
  market: {
    expectedRealReturn: 0.05,
    volatility: 0.12,
    inflationRate: 0.025,
    cashRealReturn: 0,
    effectiveTaxRate: 0.15,
    taxableCostBasisFraction: 0.5,
    numTrials: 2000,
    seed: 12345,
  },
  config: { ...DEFAULT_ENGINE_CONFIG },
};
