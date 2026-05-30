// src/components/results/ResultsPanel.tsx
// Convenience parent that composes the full results column. App.tsx may either
// use this directly or compose the leaf components itself — both read the store.
import HeadlineResultCard from './HeadlineResultCard';
import SummaryStats from './SummaryStats';
import BalanceFanChart from './BalanceFanChart';
import SuccessGauge from './SuccessGauge';
import IncomeVsExpensesChart from './IncomeVsExpensesChart';
import EndingBalanceHistogram from './EndingBalanceHistogram';
import YearTable from './YearTable';

export default function ResultsPanel(): JSX.Element {
  return (
    <div className="space-y-6">
      <HeadlineResultCard />
      <SummaryStats />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <BalanceFanChart />
        <SuccessGauge />
        <IncomeVsExpensesChart />
        <EndingBalanceHistogram />
      </div>
      <YearTable />
    </div>
  );
}

export {
  HeadlineResultCard,
  SummaryStats,
  BalanceFanChart,
  SuccessGauge,
  IncomeVsExpensesChart,
  EndingBalanceHistogram,
  YearTable,
};
