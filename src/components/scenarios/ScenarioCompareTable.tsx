// src/components/scenarios/ScenarioCompareTable.tsx
import { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RTooltip,
  Legend,
} from 'recharts';
import { useStore } from '../../state/store';
import { selectScenarios } from '../../state/selectors';
import { runSimulationAsync } from '../../engine/simulationClient';
import { Button, IconButton } from '../../ui';
import {
  formatUSD,
  formatProbability,
  formatYear,
} from '../../utils/format';
import type { Scenario, SimulationResult, PercentileBands } from '../../types';

const MAX_COMPARE = 4;

/** Distinct, accessible line colors for up to MAX_COMPARE scenarios. */
const SERIES_COLORS = ['#4f46e5', '#0d9488', '#d97706', '#db2777'] as const;

interface ComputedScenario {
  scenario: Scenario;
  result: SimulationResult;
  color: string;
}

type Direction = 'higher' | 'lower';

interface MetricDef {
  key: string;
  label: string;
  /** Display string for a scenario's value. */
  display: (c: ComputedScenario) => string;
  /** Comparable numeric value; null = not comparable (excluded from best). */
  rank: (c: ComputedScenario) => number | null;
  /** Whether higher or lower rank wins. */
  direction: Direction;
}

/** Chosen joint retirement year under contributeUntil='firstRetire'. */
function chosenRetirementYear(result: SimulationResult): number {
  const { currentYear, p1, p2 } = result.inputs;
  const offset = Math.min(
    p1.retirementAge - p1.currentAge,
    p2.retirementAge - p2.currentAge
  );
  return currentYear + Math.max(0, offset);
}

/** Median (p50) total portfolio at the chosen retirement year, from MC bands. */
function portfolioAtRetirement(result: SimulationResult): number {
  const target = chosenRetirementYear(result);
  const bands = result.monteCarlo.bands;
  if (bands.length === 0) return 0;
  let chosen: PercentileBands = bands[0]!;
  for (const b of bands) {
    if (b.year <= target) chosen = b;
    else break;
  }
  return chosen.p50;
}

const METRICS: MetricDef[] = [
  {
    key: 'earliest',
    label: 'Earliest joint retirement',
    display: (c) => {
      const s = c.result.solver;
      if (!s.feasible || s.p1RetirementAge == null || s.p2RetirementAge == null) {
        return `Not before 75 (best ${formatProbability(s.bestAchievable)})`;
      }
      return `Age ${s.p1RetirementAge}/${s.p2RetirementAge} in ${formatYear(
        s.retirementYear ?? c.result.inputs.currentYear
      )} (${formatProbability(s.successProbability)})`;
    },
    // Earliest = smallest retirement year; infeasible ranks worst.
    rank: (c) => {
      const s = c.result.solver;
      if (!s.feasible || s.retirementYear == null) return null;
      return s.retirementYear;
    },
    direction: 'lower',
  },
  {
    key: 'chosenSuccess',
    label: 'Success at chosen ages',
    display: (c) => formatProbability(c.result.chosenSuccessProbability),
    rank: (c) => c.result.chosenSuccessProbability,
    direction: 'higher',
  },
  {
    key: 'portfolioAtRetirement',
    label: 'Portfolio at retirement (median)',
    display: (c) => formatUSD(portfolioAtRetirement(c.result)),
    rank: (c) => portfolioAtRetirement(c.result),
    direction: 'higher',
  },
  {
    key: 'medianEnding',
    label: 'Median ending balance',
    display: (c) => formatUSD(c.result.monteCarlo.medianEndingBalance),
    rank: (c) => c.result.monteCarlo.medianEndingBalance,
    direction: 'higher',
  },
  {
    key: 'estate',
    label: 'Chance of leaving an estate',
    display: (c) => formatProbability(c.result.monteCarlo.estateProbability),
    rank: (c) => c.result.monteCarlo.estateProbability,
    direction: 'higher',
  },
  {
    key: 'sustainableSpend',
    label: 'Safe annual spend',
    display: (c) => formatUSD(c.result.monteCarlo.medianSustainableSpend),
    rank: (c) => c.result.monteCarlo.medianSustainableSpend,
    direction: 'higher',
  },
];

/** Index of the best column for a metric, or null if no comparable winner. */
function bestColumnIndex(metric: MetricDef, cols: ComputedScenario[]): number | null {
  let bestIdx: number | null = null;
  let bestVal = metric.direction === 'higher' ? -Infinity : Infinity;
  cols.forEach((c, i) => {
    const v = metric.rank(c);
    if (v == null) return;
    const better = metric.direction === 'higher' ? v > bestVal : v < bestVal;
    if (better) {
      bestVal = v;
      bestIdx = i;
    }
  });
  return bestIdx;
}

interface ChartRow {
  year: number;
  [seriesId: string]: number;
}

/** Build a unioned per-year p50 series across all compared scenarios. */
function buildChartData(cols: ComputedScenario[]): ChartRow[] {
  const byYear = new Map<number, ChartRow>();
  for (const c of cols) {
    for (const b of c.result.monteCarlo.bands) {
      let row = byYear.get(b.year);
      if (row == null) {
        row = { year: b.year };
        byYear.set(b.year, row);
      }
      row[c.scenario.id] = b.p50;
    }
  }
  return Array.from(byYear.values()).sort((a, b) => a.year - b.year);
}

export interface ScenarioCompareTableProps {
  onClose: () => void;
}

/**
 * Modal overlay comparing up to four saved scenarios. Simulations are computed
 * ad hoc from each scenario's stored inputs and never touch the active inputs.
 */
export default function ScenarioCompareTable({
  onClose,
}: ScenarioCompareTableProps): JSX.Element {
  const scenarios = useStore(selectScenarios);
  const loadScenario = useStore((s) => s.loadScenario);
  const deleteScenario = useStore((s) => s.deleteScenario);

  // Which scenarios are currently in the comparison (max MAX_COMPARE).
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    scenarios.slice(0, MAX_COMPARE).map((s) => s.id)
  );

  // Drop selections whose scenarios were deleted; never exceed the cap.
  useEffect(() => {
    setSelectedIds((prev) => {
      const live = prev.filter((id) => scenarios.some((s) => s.id === id));
      if (live.length > 0) return live.slice(0, MAX_COMPARE);
      return scenarios.slice(0, MAX_COMPARE).map((s) => s.id);
    });
  }, [scenarios]);

  // Esc closes the modal.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Compute each scenario's simulation off the render path. runSimulation is
  // heavy, so we run it in the engine Web Worker and populate results in an
  // effect, showing a loading state until they arrive (keeps the modal painting
  // and interactive instead of freezing while scenarios compute).
  const selected = useMemo(
    () => scenarios.filter((s) => selectedIds.includes(s.id)).slice(0, MAX_COMPARE),
    [scenarios, selectedIds],
  );

  const [columns, setColumns] = useState<ComputedScenario[]>([]);
  const [computing, setComputing] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setComputing(true);
    // Compute each scenario independently so one failure can't blank the others
    // (each settles to its column or to null, which we filter out).
    Promise.all(
      selected.map((scenario, i) =>
        runSimulationAsync(scenario.inputs)
          .then(
            (result): ComputedScenario => ({
              scenario,
              result,
              color: SERIES_COLORS[i % SERIES_COLORS.length]!,
            }),
          )
          .catch(() => null),
      ),
    ).then((computed) => {
      if (cancelled) return;
      setColumns(computed.filter((c): c is ComputedScenario => c !== null));
      setComputing(false);
    });
    return () => {
      cancelled = true;
    };
  }, [selected]);

  const chartData = useMemo(() => buildChartData(columns), [columns]);

  const toggleSelected = (id: string): void => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        const next = prev.filter((x) => x !== id);
        // Keep at least one column selected.
        return next.length > 0 ? next : prev;
      }
      if (prev.length >= MAX_COMPARE) return prev;
      return [...prev, id];
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Compare scenarios"
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="my-8 w-full max-w-5xl rounded-2xl bg-white shadow-xl ring-1 ring-slate-200">
        <header className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-800">Compare scenarios</h2>
            <p className="text-sm text-slate-500">
              Best value in each row is highlighted. Comparing up to {MAX_COMPARE}.
            </p>
          </div>
          <IconButton aria-label="Close comparison" onClick={onClose}>
            <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M5 5l10 10M15 5L5 15" strokeLinecap="round" />
            </svg>
          </IconButton>
        </header>

        <div className="space-y-6 px-6 py-5">
          {/* Scenario selector chips */}
          {scenarios.length > MAX_COMPARE && (
            <div className="flex flex-wrap gap-2">
              {scenarios.map((s) => {
                const active = selectedIds.includes(s.id);
                const atCap = !active && selectedIds.length >= MAX_COMPARE;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleSelected(s.id)}
                    disabled={atCap}
                    aria-pressed={active}
                    className={
                      'rounded-full border px-3 py-1 text-xs font-medium transition-colors ' +
                      (active
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : atCap
                          ? 'cursor-not-allowed border-slate-200 text-slate-300'
                          : 'border-slate-300 text-slate-600 hover:bg-slate-50')
                    }
                  >
                    {s.name}
                  </button>
                );
              })}
            </div>
          )}

          {computing && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500"
            >
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-500" />
              Computing scenarios…
            </div>
          )}

          {/* Metrics table */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 bg-white p-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Metric
                  </th>
                  {columns.map((c) => (
                    <th key={c.scenario.id} className="p-2 text-left align-bottom">
                      <span className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: c.color }}
                        />
                        <span className="font-semibold text-slate-800">{c.scenario.name}</span>
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {METRICS.map((metric) => {
                  const bestIdx = bestColumnIndex(metric, columns);
                  return (
                    <tr key={metric.key} className="border-t border-slate-100">
                      <th
                        scope="row"
                        className="sticky left-0 z-10 bg-white p-2 text-left font-medium text-slate-600"
                      >
                        {metric.label}
                      </th>
                      {columns.map((c, i) => {
                        const isBest = bestIdx === i;
                        return (
                          <td
                            key={c.scenario.id}
                            className={
                              'p-2 tabular-nums ' +
                              (isBest
                                ? 'font-semibold text-emerald-700'
                                : 'text-slate-700')
                            }
                          >
                            <span className="inline-flex items-center gap-1">
                              {isBest && (
                                <span aria-label="best" className="text-emerald-600">
                                  ▲
                                </span>
                              )}
                              {metric.display(c)}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Overlaid median-portfolio chart */}
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Median portfolio balance (real $)
            </h3>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 8, right: 16, bottom: 4, left: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="year"
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    tickFormatter={(v) => formatYear(Number(v))}
                  />
                  <YAxis
                    width={64}
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    tickFormatter={(v) => formatUSD(Number(v), { compact: true })}
                  />
                  <RTooltip
                    formatter={(value, name) => [formatUSD(Number(value)), String(name)]}
                    labelFormatter={(label) => `Year ${formatYear(Number(label))}`}
                  />
                  <Legend />
                  {columns.map((c) => (
                    <Line
                      key={c.scenario.id}
                      type="monotone"
                      dataKey={c.scenario.id}
                      name={c.scenario.name}
                      stroke={c.color}
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                      connectNulls
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Per-column actions */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {columns.map((c) => (
              <div
                key={c.scenario.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-3"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: c.color }}
                  />
                  <span className="truncate text-sm font-medium text-slate-700">
                    {c.scenario.name}
                  </span>
                </span>
                <span className="flex shrink-0 gap-1">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      loadScenario(c.scenario.id);
                      onClose();
                    }}
                  >
                    Load
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => deleteScenario(c.scenario.id)}
                  >
                    Delete
                  </Button>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
