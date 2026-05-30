// src/state/store.ts
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type {
  RetirementInputs,
  SimulationResult,
  Scenario,
  Account,
  IncomeStream,
  OneOffExpense,
  Person,
  PersonId,
  SpendingPlan,
  MarketAssumptions,
} from '../types';
import { defaultInputs } from './defaults';
import { uid } from '../utils/id';
import { createDebouncedLocalStorage } from '../utils/debouncedStorage';

// Single debounced localStorage adapter: coalesces the burst of persist writes
// triggered on every keystroke / recompute into one trailing write.
const debouncedLocalStorage = createDebouncedLocalStorage(500);

/** Deep-clone helper that prefers structuredClone, with a JSON fallback. */
function clone<T>(value: T): T {
  if (typeof structuredClone === 'function') {
    return structuredClone(value);
  }
  return JSON.parse(JSON.stringify(value)) as T;
}

export interface StoreState {
  // ---- persisted ----
  inputs: RetirementInputs;
  scenarios: Scenario[];
  activeScenarioId: string | null;
  scenarioName: string; // editable active-scenario name
  dirty: boolean; // unsaved changes since last save/load

  // ---- transient (NOT persisted) ----
  result: SimulationResult | null;
  isComputing: boolean;

  // ---- coarse ----
  setInputs: (inputs: RetirementInputs) => void;
  resetInputs: () => void; // clone defaults as a fresh unsaved scenario

  // ---- granular ----
  updatePerson: (id: PersonId, patch: Partial<Person>) => void;
  updateSpending: (patch: Partial<SpendingPlan>) => void;
  updateMarket: (patch: Partial<MarketAssumptions>) => void;
  reseed: () => void; // randomize market.seed

  addAccount: () => void;
  updateAccount: (id: string, patch: Partial<Account>) => void;
  removeAccount: (id: string) => void;

  addIncomeStream: () => void;
  updateIncomeStream: (id: string, patch: Partial<IncomeStream>) => void;
  removeIncomeStream: (id: string) => void;

  addOneOffExpense: () => void;
  updateOneOffExpense: (id: string, patch: Partial<OneOffExpense>) => void;
  removeOneOffExpense: (id: string) => void;

  // ---- results ----
  setResult: (result: SimulationResult) => void;
  setComputing: (v: boolean) => void;

  // ---- scenarios ----
  setScenarioName: (name: string) => void;
  saveScenario: () => void; // snapshot current inputs under scenarioName
  loadScenario: (id: string) => void;
  deleteScenario: (id: string) => void;
}

export const useStore = create<StoreState>()(
  persist(
    (set) => ({
      // ---- persisted initial state ----
      inputs: clone(defaultInputs),
      scenarios: [],
      activeScenarioId: null,
      scenarioName: 'Our Plan',
      dirty: false,

      // ---- transient initial state ----
      result: null,
      isComputing: false,

      // ---- coarse ----
      setInputs: (inputs) => set({ inputs, dirty: true }),

      resetInputs: () =>
        set({
          inputs: clone(defaultInputs),
          activeScenarioId: null,
          scenarioName: 'Our Plan',
          dirty: false,
        }),

      // ---- granular ----
      updatePerson: (id, patch) =>
        set((s) => {
          if (id === 'P1') {
            return {
              inputs: { ...s.inputs, p1: { ...s.inputs.p1, ...patch, id: 'P1' } },
              dirty: true,
            };
          }
          return {
            inputs: { ...s.inputs, p2: { ...s.inputs.p2, ...patch, id: 'P2' } },
            dirty: true,
          };
        }),

      updateSpending: (patch) =>
        set((s) => ({
          inputs: { ...s.inputs, spending: { ...s.inputs.spending, ...patch } },
          dirty: true,
        })),

      updateMarket: (patch) =>
        set((s) => ({
          inputs: { ...s.inputs, market: { ...s.inputs.market, ...patch } },
          dirty: true,
        })),

      reseed: () =>
        set((s) => ({
          inputs: {
            ...s.inputs,
            market: {
              ...s.inputs.market,
              seed: Math.floor(Math.random() * 2 ** 31),
            },
          },
          dirty: true,
        })),

      addAccount: () =>
        set((s) => {
          const account: Account = {
            id: uid(),
            name: 'New account',
            type: 'taxable',
            owner: 'joint',
            balance: 0,
            annualContribution: 0,
            employerMatch: 0,
            contributeUntilRetirement: true,
          };
          return {
            inputs: { ...s.inputs, accounts: [...s.inputs.accounts, account] },
            dirty: true,
          };
        }),

      updateAccount: (id, patch) =>
        set((s) => ({
          inputs: {
            ...s.inputs,
            accounts: s.inputs.accounts.map((a) =>
              a.id === id ? { ...a, ...patch, id: a.id } : a,
            ),
          },
          dirty: true,
        })),

      removeAccount: (id) =>
        set((s) => ({
          inputs: {
            ...s.inputs,
            accounts: s.inputs.accounts.filter((a) => a.id !== id),
          },
          dirty: true,
        })),

      addIncomeStream: () =>
        set((s) => {
          const stream: IncomeStream = {
            id: uid(),
            label: 'New income',
            type: 'other',
            owner: 'P1',
            annualAmount: 0,
            startAge: 65,
            inflationAdjusted: true,
            taxable: true,
          };
          return {
            inputs: {
              ...s.inputs,
              incomeStreams: [...s.inputs.incomeStreams, stream],
            },
            dirty: true,
          };
        }),

      updateIncomeStream: (id, patch) =>
        set((s) => ({
          inputs: {
            ...s.inputs,
            incomeStreams: s.inputs.incomeStreams.map((stream) =>
              stream.id === id ? { ...stream, ...patch, id: stream.id } : stream,
            ),
          },
          dirty: true,
        })),

      removeIncomeStream: (id) =>
        set((s) => ({
          inputs: {
            ...s.inputs,
            incomeStreams: s.inputs.incomeStreams.filter((stream) => stream.id !== id),
          },
          dirty: true,
        })),

      addOneOffExpense: () =>
        set((s) => {
          const expense: OneOffExpense = {
            id: uid(),
            label: 'New expense',
            year: s.inputs.currentYear + 5,
            amount: 0,
          };
          return {
            inputs: {
              ...s.inputs,
              oneOffExpenses: [...s.inputs.oneOffExpenses, expense],
            },
            dirty: true,
          };
        }),

      updateOneOffExpense: (id, patch) =>
        set((s) => ({
          inputs: {
            ...s.inputs,
            oneOffExpenses: s.inputs.oneOffExpenses.map((expense) =>
              expense.id === id ? { ...expense, ...patch, id: expense.id } : expense,
            ),
          },
          dirty: true,
        })),

      removeOneOffExpense: (id) =>
        set((s) => ({
          inputs: {
            ...s.inputs,
            oneOffExpenses: s.inputs.oneOffExpenses.filter((expense) => expense.id !== id),
          },
          dirty: true,
        })),

      // ---- results ----
      setResult: (result) => set({ result, isComputing: false }),
      setComputing: (v) => set({ isComputing: v }),

      // ---- scenarios ----
      setScenarioName: (name) => set({ scenarioName: name }),

      saveScenario: () =>
        set((s) => {
          const name = s.scenarioName;
          const existing = s.scenarios.find((sc) => sc.name === name);
          if (existing) {
            const scenario: Scenario = {
              ...existing,
              name,
              inputs: clone(s.inputs),
            };
            return {
              scenarios: s.scenarios.map((sc) =>
                sc.id === existing.id ? scenario : sc,
              ),
              activeScenarioId: existing.id,
              dirty: false,
            };
          }
          const scenario: Scenario = {
            id: uid(),
            name,
            inputs: clone(s.inputs),
            createdAt: Date.now(),
          };
          return {
            scenarios: [...s.scenarios, scenario],
            activeScenarioId: scenario.id,
            dirty: false,
          };
        }),

      loadScenario: (id) =>
        set((s) => {
          const scenario = s.scenarios.find((sc) => sc.id === id);
          if (!scenario) return {};
          return {
            inputs: clone(scenario.inputs),
            scenarioName: scenario.name,
            activeScenarioId: scenario.id,
            dirty: false,
          };
        }),

      deleteScenario: (id) =>
        set((s) => {
          const scenarios = s.scenarios.filter((sc) => sc.id !== id);
          if (s.activeScenarioId === id) {
            // The active scenario was deleted: keep its inputs as an unsaved
            // plan so the UI reflects that nothing backs the current name.
            return { scenarios, activeScenarioId: null, dirty: true };
          }
          return { scenarios };
        }),
    }),
    {
      name: 'retirement-simulator:v1',
      storage: createJSONStorage(() => debouncedLocalStorage),
      version: 1,
      partialize: (s) => ({
        inputs: s.inputs,
        scenarios: s.scenarios,
        activeScenarioId: s.activeScenarioId,
        scenarioName: s.scenarioName,
      }),
    },
  ),
);
