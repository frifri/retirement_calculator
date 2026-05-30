// src/components/results/EndingBalanceHistogram.tsx
import {
  Bar,
  BarChart,
  Cell,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card } from '../../ui';
import { selectResult } from '../../state/selectors';
import { useStore } from '../../state/store';
import { formatProbability, formatUSD } from '../../utils/format';

const NUM_POSITIVE_BINS = 14;
const ZERO_COLOR = '#f43f5e'; // rose-500
const MEDIAN_COLOR = '#4f46e5'; // indigo-600
const BAR_COLOR = '#a5b4fc'; // indigo-300

interface HistBin {
  label: string;
  /** Lower edge (real $) of this bin; 0 for the depleted bin. */
  lo: number;
  hi: number;
  count: number;
  isZero: boolean;
}

function ChartPlaceholder(): JSX.Element {
  return (
    <Card>
      <div className="mb-3 h-5 w-48 animate-pulse rounded bg-slate-200" />
      <div className="h-72 w-full animate-pulse rounded-xl bg-slate-100" />
    </Card>
  );
}

/** Bin the ending balances into a $0/depleted bin + evenly spaced positive bins. */
function buildBins(balances: number[]): { bins: HistBin[]; medianIdx: number } {
  const empty: HistBin[] = [{ label: '$0', lo: 0, hi: 0, count: 0, isZero: true }];
  if (balances.length === 0) return { bins: empty, medianIdx: -1 };

  const positives = balances.filter((b) => b > 0);
  const zeroCount = balances.length - positives.length;

  const bins: HistBin[] = [
    { label: '$0', lo: 0, hi: 0, count: zeroCount, isZero: true },
  ];

  if (positives.length === 0) return { bins, medianIdx: 0 };

  const max = Math.max(...positives);
  const width = max / NUM_POSITIVE_BINS || 1;
  for (let i = 0; i < NUM_POSITIVE_BINS; i++) {
    const lo = i * width;
    const hi = (i + 1) * width;
    bins.push({
      label: formatUSD(hi, { compact: true }),
      lo,
      hi,
      count: 0,
      isZero: false,
    });
  }
  for (const v of positives) {
    let idx = Math.floor(v / width);
    if (idx >= NUM_POSITIVE_BINS) idx = NUM_POSITIVE_BINS - 1;
    // +1 to skip the leading $0 bin.
    bins[idx + 1]!.count += 1;
  }

  // Median bin: sort, find median value, locate its bin.
  const sorted = [...balances].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
  let medianIdx = 0;
  if (median > 0) {
    let mi = Math.floor(median / width);
    if (mi >= NUM_POSITIVE_BINS) mi = NUM_POSITIVE_BINS - 1;
    medianIdx = mi + 1;
  }
  return { bins, medianIdx };
}

interface TooltipEntry {
  payload?: HistBin;
}
interface HistTooltipProps {
  active?: boolean;
  payload?: TooltipEntry[];
}

function makeTooltip(total: number) {
  return function HistTooltip({ active, payload }: HistTooltipProps): JSX.Element | null {
    if (!active || payload == null || payload.length === 0) return null;
    const d = payload[0]?.payload;
    if (d == null) return null;
    const pct = total > 0 ? d.count / total : 0;
    return (
      <div className="rounded-lg border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur">
        <div className="mb-1 font-semibold text-slate-700">
          {d.isZero
            ? 'Ran out of money'
            : `${formatUSD(d.lo, { compact: true })} – ${formatUSD(d.hi, { compact: true })}`}
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">Trials</span>
          <span className="font-semibold tabular-nums text-slate-700">
            {d.count} ({formatProbability(pct)})
          </span>
        </div>
      </div>
    );
  };
}

export default function EndingBalanceHistogram(): JSX.Element {
  const result = useStore(selectResult);

  if (result == null) return <ChartPlaceholder />;

  const { endingBalances, successProbability } = result.monteCarlo;
  const { bins, medianIdx } = buildBins(endingBalances);
  const failPct = 1 - successProbability;
  const Tooltip = makeTooltip(endingBalances.length);

  return (
    <Card>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700">
          Ending balances
        </h3>
        <span className="text-xs font-medium text-rose-600">
          {formatProbability(failPct)} run out
        </span>
      </div>
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={bins} margin={{ top: 8, right: 8, bottom: 4, left: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10, fill: '#64748b' }}
              tickLine={false}
              axisLine={{ stroke: '#cbd5e1' }}
              interval={0}
              angle={-35}
              textAnchor="end"
              height={48}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#64748b' }}
              tickLine={false}
              axisLine={false}
              width={36}
              allowDecimals={false}
            />
            <RTooltip content={<Tooltip />} cursor={{ fill: '#f1f5f9' }} />
            <Bar dataKey="count" radius={[3, 3, 0, 0]} isAnimationActive={false}>
              {bins.map((b, i) => (
                <Cell
                  key={i}
                  fill={b.isZero ? ZERO_COLOR : i === medianIdx ? MEDIAN_COLOR : BAR_COLOR}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: ZERO_COLOR }} /> Depleted
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: MEDIAN_COLOR }} /> Median bin
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: BAR_COLOR }} /> Surviving
        </span>
      </div>
    </Card>
  );
}
