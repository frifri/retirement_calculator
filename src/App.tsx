// src/App.tsx
// INTEGRATE owner. Composes the full layout per build contract §8.2:
// sticky header + ScenarioBar, the input sections column, and the results
// column. Recomputation runs the engine (deterministic + Monte Carlo + solver)
// in a Web Worker whenever the store inputs change, feeding the assembled
// SimulationResult back into the store for the results components to read.
//
// PERF: <App/> deliberately subscribes to NOTHING from the store, so it renders
// exactly once and a field edit never re-renders the whole tree. The heavy
// inputs subscription + debounce + worker dispatch live in the render-null
// <SimulationRunner/> (useSimulationRunner), and the recomputing shimmer lives
// in <ResultsOverlay/>, which is the only thing that re-renders when the
// computing flag toggles. The ScenarioCompare view is owned/toggled inside
// ScenarioBar.
import { useStore } from './state/store';
import { selectComputing } from './state/selectors';
import { useSimulationRunner } from './state/useSimulationRunner';
import { RecomputingOverlay } from './ui';
import PersonalInputs from './components/inputs/PersonalInputs';
import SpendingInputs from './components/inputs/SpendingInputs';
import AccountsList from './components/inputs/AccountsList';
import IncomeStreamsList from './components/inputs/IncomeStreamsList';
import OneOffExpensesList from './components/inputs/OneOffExpensesList';
import MarketAssumptionsInputs from './components/inputs/MarketAssumptionsInputs';
import ScenarioBar from './components/scenarios/ScenarioBar';
import HeadlineResultCard from './components/results/HeadlineResultCard';
import SummaryStats from './components/results/SummaryStats';
import BalanceFanChart from './components/results/BalanceFanChart';
import SuccessGauge from './components/results/SuccessGauge';
import IncomeVsExpensesChart from './components/results/IncomeVsExpensesChart';
import EndingBalanceHistogram from './components/results/EndingBalanceHistogram';
import YearTable from './components/results/YearTable';

/** Render-null component that owns the debounced, worker-backed recompute. */
function SimulationRunner(): null {
  useSimulationRunner();
  return null;
}

/** Connected shimmer overlay; isolates the isComputing subscription so toggling
 * it doesn't re-render the result components. */
function ResultsOverlay(): JSX.Element {
  const isComputing = useStore(selectComputing);
  return <RecomputingOverlay visible={isComputing} />;
}

export default function App(): JSX.Element {
  return (
    <div className="min-h-screen">
      <SimulationRunner />
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between px-4 py-3 lg:px-8">
          <h1 className="text-lg font-bold text-slate-800">When Can We Retire?</h1>
          <ScenarioBar />
        </div>
      </header>

      <div className="mx-auto grid max-w-[1400px] gap-6 p-4 lg:grid-cols-[380px_minmax(0,1fr)] lg:p-8">
        <aside className="space-y-6 lg:sticky lg:top-[72px] lg:max-h-[calc(100vh-88px)] lg:overflow-y-auto">
          <PersonalInputs />
          <SpendingInputs />
          <AccountsList />
          <IncomeStreamsList />
          <OneOffExpensesList />
          <MarketAssumptionsInputs />
        </aside>

        <main className="relative space-y-6">
          <ResultsOverlay />
          <HeadlineResultCard />
          <SummaryStats />
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <BalanceFanChart />
            <SuccessGauge />
            <IncomeVsExpensesChart />
            <EndingBalanceHistogram />
          </div>
          <YearTable />
        </main>
      </div>
    </div>
  );
}
