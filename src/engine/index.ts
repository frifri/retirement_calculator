// src/engine/index.ts
// ============================================================================
// Public engine barrel. The UI imports everything it needs from here.
// ============================================================================
export { runSimulation, buildIncomeExpense, statusFor } from './simulate';
export { runDeterministic, runSinglePath, stepYear, poolAccounts } from './simulation';
export { runMonteCarlo, solveSustainableSpend, percentile, buildBands } from './montecarlo';
export { earliestRetirementAge } from './solver';
export { mulberry32, boxMuller, sampleReturns } from './returns';
export { grossUpTaxDeferred, grossUpTaxable, gainFraction, divisorForAge } from './tax';
export { toNominal } from './display';
export {
  DEFAULT_ENGINE_CONFIG,
  accountKindOf,
  PERCENTILE_KEYS,
  MAX_TRIALS,
  MIN_TRIALS,
  RETIREMENT_AGE_CAP,
} from './constants';
