// src/components/results/SummaryStats.tsx
import type { ResultStatus } from '../../types';
import { Stat } from '../../ui';
import { selectResult } from '../../state/selectors';
import { useStore } from '../../state/store';
import { formatProbability, formatUSD } from '../../utils/format';

function toneForStatus(status: ResultStatus): 'positive' | 'warning' | 'negative' {
  if (status === 'success') return 'positive';
  if (status === 'caution') return 'warning';
  return 'negative';
}

function SummaryPlaceholder(): JSX.Element {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          className="h-[78px] animate-pulse rounded-xl bg-slate-100 ring-1 ring-slate-200"
        />
      ))}
    </div>
  );
}

export default function SummaryStats(): JSX.Element {
  const result = useStore(selectResult);

  if (result == null) return <SummaryPlaceholder />;

  // Read inputs from the computed result (echoed by the engine) rather than the
  // live store, so this component re-renders only when the result changes — not
  // on every keystroke while a recompute is still pending.
  const { monteCarlo, chosenSuccessProbability, status, inputs } = result;

  // Chosen retirement year under contributeUntil = 'firstRetire':
  // the earlier of the two chosen retirement years.
  const offsetP1 = inputs.p1.retirementAge - inputs.p1.currentAge;
  const offsetP2 = inputs.p2.retirementAge - inputs.p2.currentAge;
  // Clamp to match the engine's resolveRetirementYear (negative offset => now).
  const retirementYear = inputs.currentYear + Math.max(0, Math.min(offsetP1, offsetP2));

  // Median portfolio value in (or nearest to) the retirement year.
  const bands = monteCarlo.bands;
  let portfolioAtRetirement = 0;
  if (bands.length > 0) {
    let best = bands[0]!;
    let bestDist = Math.abs(best.year - retirementYear);
    for (const b of bands) {
      const d = Math.abs(b.year - retirementYear);
      if (d < bestDist) {
        best = b;
        bestDist = d;
      }
    }
    portfolioAtRetirement = best.p50;
  }

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      <Stat
        label="Portfolio at retirement"
        value={formatUSD(portfolioAtRetirement, { compact: true })}
        hint={`median · ${retirementYear}`}
        tooltip="Median simulated portfolio balance in the year the first of you retires (today's dollars)."
      />
      <Stat
        label="Median ending balance"
        value={formatUSD(monteCarlo.medianEndingBalance, { compact: true })}
        hint={`P10 ${formatUSD(monteCarlo.p10EndingBalance, { compact: true })} · P90 ${formatUSD(
          monteCarlo.p90EndingBalance,
          { compact: true }
        )}`}
        tone={monteCarlo.medianEndingBalance > 0 ? 'positive' : 'negative'}
        tooltip="Median total portfolio value at the end of the plan across all simulations."
      />
      <Stat
        label="Chance of estate"
        value={formatProbability(monteCarlo.estateProbability)}
        hint="money left at the end"
        tooltip="Probability that some money remains at the end of the plan horizon."
      />
      <Stat
        label="Safe annual spend"
        value={formatUSD(monteCarlo.medianSustainableSpend, { compact: true })}
        hint="hits your target"
        tooltip="The constant real annual spending that meets your success target at your chosen retirement ages."
      />
      <Stat
        label="Success at chosen ages"
        value={formatProbability(chosenSuccessProbability)}
        hint={`target ${formatProbability(inputs.config.targetSuccessProbability)}`}
        tone={toneForStatus(status)}
        tooltip="Fraction of simulations that never run out of money through the full plan horizon."
      />
    </div>
  );
}
