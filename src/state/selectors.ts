// src/state/selectors.ts
import { useShallow } from 'zustand/react/shallow';
import { useStore } from './store';
import type { StoreState } from './store';

export const selectInputs = (s: StoreState) => s.inputs;
export const selectResult = (s: StoreState) => s.result;
export const selectComputing = (s: StoreState) => s.isComputing;
export const selectScenarios = (s: StoreState) => s.scenarios;
export const selectScenarioName = (s: StoreState) => s.scenarioName;
export const selectDirty = (s: StoreState) => s.dirty;
export const selectAccounts = (s: StoreState) => s.inputs.accounts;
export const selectIncomeStreams = (s: StoreState) => s.inputs.incomeStreams;
export const selectOneOffs = (s: StoreState) => s.inputs.oneOffExpenses;
export const selectPersons = (s: StoreState) => [s.inputs.p1, s.inputs.p2] as const;

/**
 * Hook returning the [p1, p2] pair with shallow equality.
 *
 * zustand v5's useSyncExternalStore re-renders whenever the selector result is a
 * NEW reference. `selectPersons` builds a fresh tuple on every call, so reading
 * it through a bare `useStore(selectPersons)` makes the store snapshot look
 * changed on every render and loops forever ("Maximum update depth exceeded"),
 * which blanks the page. `useShallow` memoizes by shallow comparison, so a new
 * tuple holding the same p1/p2 references is treated as unchanged. Always read
 * the pair through this hook — never `useStore(selectPersons)` directly.
 */
export const usePersons = () => useStore(useShallow(selectPersons));
export const selectMarket = (s: StoreState) => s.inputs.market;
export const selectSpending = (s: StoreState) => s.inputs.spending;
