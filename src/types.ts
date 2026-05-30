// src/types.ts
// ============================================================================
// SINGLE SOURCE OF TRUTH for all domain + engine types.
// No type is declared anywhere else. No runtime values here (string unions only).
// All monetary values are REAL (today's) dollars unless a field name says "nominal".
// ============================================================================

// ---------------------------------------------------------------------------
// Branded primitives (documentation-only; structurally numbers)
// ---------------------------------------------------------------------------
/** A US dollar amount in REAL (today's) dollars unless field name says nominal. */
export type USD = number;
/** A rate as a decimal fraction, e.g. 0.07 === 7%. */
export type Rate = number;
/** A calendar year, e.g. 2026. */
export type Year = number;
/** An age in whole years. */
export type Age = number;

// ---------------------------------------------------------------------------
// Owners
// ---------------------------------------------------------------------------
export type PersonId = 'P1' | 'P2';
export type StreamOwner = PersonId | 'joint';

// ---------------------------------------------------------------------------
// Persons
// ---------------------------------------------------------------------------
export interface Person {
  id: PersonId;
  name: string;
  currentAge: Age;            // integer
  retirementAge: Age;         // candidate chosen age; solver overrides internally
  lifeExpectancy: Age;        // integer, last age fully lived (inclusive)
  ssClaimAge: Age;            // 62..70
  ssAnnualBenefit: USD;       // real today-$, benefit if claimed at ssClaimAge
}

// ---------------------------------------------------------------------------
// Accounts
// ---------------------------------------------------------------------------
/** Tax bucket the engine actually models. UI account types map onto these. */
export type AccountKind = 'taxDeferred' | 'roth' | 'taxable' | 'cash';

/** UI-facing account type. Maps to an AccountKind via accountKindOf(). */
export type AccountUiType =
  | 'taxable'
  | 'traditional_401k'
  | 'roth_401k'
  | 'traditional_ira'
  | 'roth_ira'
  | 'hsa'
  | 'cash';

/** A single user-entered account (UI level). */
export interface Account {
  id: string;
  name: string;
  type: AccountUiType;
  owner: StreamOwner;             // informational; engine pools by kind
  balance: USD;                   // real today-$
  annualContribution: USD;        // real today-$/yr while accumulating
  employerMatch: USD;             // real today-$/yr added on top
  contributeUntilRetirement: boolean; // if false, never auto-contributes
}

/** The four household tax buckets the engine carries. All real today-$. */
export interface AccountBuckets {
  taxDeferred: USD;
  roth: USD;
  taxable: USD;
  cash: USD;
}

// ---------------------------------------------------------------------------
// Income streams
// ---------------------------------------------------------------------------
export type IncomeStreamType =
  | 'socialSecurity'
  | 'pension'
  | 'rental'
  | 'partTime'
  | 'inheritance'
  | 'other';

export interface IncomeStream {
  id: string;
  label: string;
  type: IncomeStreamType;
  owner: StreamOwner;
  annualAmount: USD;          // real today-$ fixed as of currentYear (not the stream's start year)
  startAge?: Age;             // keyed to owner's age; required if owner != 'joint'
  startYear?: Year;           // explicit calendar year; required if owner == 'joint'
  endAge?: Age;               // optional inclusive last age
  endYear?: Year;             // optional inclusive last year
  // true = COLA (stays real-constant). false = a nominal amount fixed in TODAY's
  // dollars, so it erodes in real terms from currentYear onward (NOT from the
  // stream's start year), even for deferred streams. See incomeForYear.
  inflationAdjusted: boolean;
  taxable: boolean;           // ordinary-income taxability
  ssTaxablePortion?: number;  // SS only; default 0.85
  lumpSum?: boolean;          // true => one-time deposit into taxable (e.g. inheritance)
}

// ---------------------------------------------------------------------------
// One-off expenses
// ---------------------------------------------------------------------------
export interface OneOffExpense {
  id: string;
  label: string;
  year?: Year;                // explicit calendar year
  age?: Age;                  // alternative: keyed to owner's age
  owner?: PersonId;           // required iff age is used
  amount: USD;                // real today-$
}

// ---------------------------------------------------------------------------
// Spending plan
// ---------------------------------------------------------------------------
export interface SpendingPlan {
  householdRetirementSpending: USD; // real today-$/yr
  realSpendingGrowth: Rate;         // default 0; e.g. -0.005 for go-go decline
}

// ---------------------------------------------------------------------------
// Market assumptions
// ---------------------------------------------------------------------------
export interface MarketAssumptions {
  expectedRealReturn: Rate;   // REAL return, e.g. 0.05
  volatility: Rate;           // SD of REAL annual return, e.g. 0.12
  inflationRate: Rate;        // display + non-COLA erosion ONLY, e.g. 0.025
  cashRealReturn: Rate;       // default 0
  effectiveTaxRate: Rate;     // default 0.15
  taxableCostBasisFraction: Rate; // fraction of taxable balance that is basis; default 0.5
  numTrials: number;          // default 2000, clamp [500, 5000]
  seed: number;               // PRNG seed
}

// ---------------------------------------------------------------------------
// Engine-level config (defaults that are not per-scenario editable in v1)
// ---------------------------------------------------------------------------
export interface EngineConfig {
  withdrawalOrder: AccountKind[];   // default ['cash','taxable','taxDeferred','roth']
  rmdStartAge: Age;                 // default 73
  contributeUntil: 'firstRetire' | 'lastRetire'; // default 'firstRetire'
  targetSuccessProbability: Rate;   // default 0.85
  histogramBucketYears: number;     // default 1
}

// ---------------------------------------------------------------------------
// Top-level inputs — complete user-editable state fed to the engine
// ---------------------------------------------------------------------------
export interface RetirementInputs {
  currentYear: Year;          // e.g. 2026
  p1: Person;
  p2: Person;
  accounts: Account[];        // UI accounts; engine pools into AccountBuckets
  spending: SpendingPlan;
  incomeStreams: IncomeStream[];
  oneOffExpenses: OneOffExpense[];
  market: MarketAssumptions;
  config: EngineConfig;
}

// ---------------------------------------------------------------------------
// Scenarios (named snapshots for comparison)
// ---------------------------------------------------------------------------
export interface Scenario {
  id: string;
  name: string;
  inputs: RetirementInputs;
  createdAt: number;          // epoch ms
}

// ---------------------------------------------------------------------------
// Per-path engine carry state
// ---------------------------------------------------------------------------
export interface PathState {
  year: Year;
  balances: AccountBuckets;   // all real today-$
  taxableBasis: USD;          // real $ cost basis inside taxable bucket
  depleted: boolean;          // latched once a year's need cannot be met
}

// ---------------------------------------------------------------------------
// Per-year detailed row (one row per simulated calendar year)
// ---------------------------------------------------------------------------
export interface YearRow {
  year: Year;
  ageP1: Age;
  ageP2: Age;
  t: number;                  // years since currentYear (0-based)
  retired: boolean;           // household lifestyle spending active this year

  startingTotal: USD;
  taxDeferred: USD;           // end-of-year bucket balances (real)
  roth: USD;
  taxable: USD;
  cash: USD;
  total: USD;                 // end-of-year total (real)

  contributions: USD;
  income: USD;                // recurring income total (real), excl. lump sums
  socialSecurity: USD;        // SS portion of income (for charts)
  pension: USD;
  otherIncome: USD;
  lumpSum: USD;               // lump-sum deposits this year
  rmd: USD;                   // gross RMD taken
  spendingTarget: USD;        // lifestyle spend (real) this year
  oneOff: USD;                // one-off expenses this year (real)
  need: USD;                  // gross need = spendingTarget + oneOff - income (+ ssTax)
  withdrawals: USD;           // gross withdrawn from portfolio
  taxes: USD;                 // taxes paid this year
  growth: USD;                // investment growth applied this year (real)
  depleted: boolean;          // latched depletion flag as of this year
}

// ---------------------------------------------------------------------------
// Percentile bands
// ---------------------------------------------------------------------------
export type PercentileKey = 'p10' | 'p25' | 'p50' | 'p75' | 'p90';

export interface PercentileBands {
  year: Year;
  ageP1: Age;
  ageP2: Age;
  t: number;
  p10: USD;
  p25: USD;
  p50: USD;
  p75: USD;
  p90: USD;
}

// ---------------------------------------------------------------------------
// Deterministic result (single expected path)
// ---------------------------------------------------------------------------
export interface DeterministicResult {
  rows: YearRow[];            // all values REAL today-$
  endingBalance: USD;
  depleted: boolean;
  depletionYear: Year | null;
}

// ---------------------------------------------------------------------------
// Income-vs-expense chart series (derived from deterministic path)
// ---------------------------------------------------------------------------
export interface IncomeExpensePoint {
  year: Year;
  ageP1: Age;
  ageP2: Age;
  socialSecurity: USD;
  pension: USD;
  otherIncome: USD;
  portfolioWithdrawal: USD;
  expenses: USD;              // spendingTarget + oneOff
}

// ---------------------------------------------------------------------------
// Depletion histogram
// ---------------------------------------------------------------------------
export interface DepletionBucket {
  year: Year;
  age: Age;                   // older person's age that year (representative)
  count: number;
}

// ---------------------------------------------------------------------------
// Monte Carlo aggregate result
// ---------------------------------------------------------------------------
export interface MonteCarloResult {
  successProbability: Rate;       // fraction of trials never depleted through horizon
  bands: PercentileBands[];       // per-year percentile bands (real)
  endingBalances: USD[];          // total at horizon per trial (>= 0)
  medianEndingBalance: USD;
  p10EndingBalance: USD;
  p90EndingBalance: USD;
  estateProbability: Rate;        // fraction with ending balance > 0
  medianSustainableSpend: USD;    // binary-searched spend hitting target at chosen ages
  depletionHistogram: DepletionBucket[];
  numTrials: number;
}

// ---------------------------------------------------------------------------
// Solver result — earliest joint retirement
// ---------------------------------------------------------------------------
export interface SolverSweepPoint {
  offset: number;             // years from now both retire
  retirementYear: Year;
  p1RetirementAge: Age;
  p2RetirementAge: Age;
  successProbability: Rate;
}

export interface SolverResult {
  feasible: boolean;
  retirementYear: Year | null;
  p1RetirementAge: Age | null;
  p2RetirementAge: Age | null;
  successProbability: Rate;       // at the chosen earliest offset, or best achievable
  sweep: SolverSweepPoint[];      // full age->success curve for the UI
  bestAchievable: Rate;           // max success across the whole sweep
}

// ---------------------------------------------------------------------------
// The single object the UI consumes (top-level engine output)
// ---------------------------------------------------------------------------
export type ResultStatus = 'success' | 'caution' | 'risk';

export interface SimulationResult {
  monteCarlo: MonteCarloResult;       // run at the user's CHOSEN retirement ages
  deterministic: DeterministicResult; // at chosen ages
  incomeExpense: IncomeExpensePoint[];// derived from deterministic path
  solver: SolverResult;               // earliest joint retirement
  chosenSuccessProbability: Rate;     // == monteCarlo.successProbability
  status: ResultStatus;               // chosen vs target
  computeMs: number;
  inputs: RetirementInputs;           // echo for cache-key / scenario compare
}
