// src/components/results/BalanceFanChart.tsx
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { PercentileBands } from '../../types';
import { Card } from '../../ui';
import { selectResult } from '../../state/selectors';
import { useStore } from '../../state/store';
import { formatUSD } from '../../utils/format';

const BRAND = '#4f46e5'; // indigo-600
const BAND_FILL = '#c7d2fe'; // indigo-200

interface FanDatum extends PercentileBands {
  /** Lower edge of the band, used as a transparent baseline area. */
  bandBase: number;
  /** Height of the P10–P90 band stacked atop bandBase. */
  bandSpan: number;
}

function ChartPlaceholder(): JSX.Element {
  return (
    <Card>
      <div className="mb-3 h-5 w-48 animate-pulse rounded bg-slate-200" />
      <div className="h-72 w-full animate-pulse rounded-xl bg-slate-100" />
    </Card>
  );
}

interface TooltipEntry {
  payload?: FanDatum;
}
interface FanTooltipProps {
  active?: boolean;
  payload?: TooltipEntry[];
}

function FanTooltip({ active, payload }: FanTooltipProps): JSX.Element | null {
  if (!active || payload == null || payload.length === 0) return null;
  const d = payload[0]?.payload;
  if (d == null) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur">
      <div className="mb-1 font-semibold text-slate-700">
        {d.year} · ages {d.ageP1}/{d.ageP2}
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-slate-500">Median (P50)</span>
        <span className="font-semibold tabular-nums text-indigo-600">{formatUSD(d.p50)}</span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-slate-500">P10–P90</span>
        <span className="tabular-nums text-slate-700">
          {formatUSD(d.p10, { compact: true })} – {formatUSD(d.p90, { compact: true })}
        </span>
      </div>
    </div>
  );
}

export default function BalanceFanChart(): JSX.Element {
  const result = useStore(selectResult);

  if (result == null) return <ChartPlaceholder />;

  // Inputs from the computed result (see SummaryStats): the "Retire" marker then
  // matches the bands being drawn and this chart skips per-keystroke re-renders.
  const inputs = result.inputs;
  const bands = result.monteCarlo.bands;
  const data: FanDatum[] = bands.map((b) => ({
    ...b,
    bandBase: b.p10,
    bandSpan: Math.max(0, b.p90 - b.p10),
  }));

  const offsetP1 = inputs.p1.retirementAge - inputs.p1.currentAge;
  const offsetP2 = inputs.p2.retirementAge - inputs.p2.currentAge;
  // Clamp to match the engine's resolveRetirementYear (a negative offset means
  // spending starts now), so the "Retire" marker lands on a year with data.
  const retirementYear = inputs.currentYear + Math.max(0, Math.min(offsetP1, offsetP2));

  return (
    <Card>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700">
          Portfolio projection
        </h3>
        <span className="text-xs text-slate-400">median &amp; P10–P90 band</span>
      </div>
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey="year"
              tick={{ fontSize: 11, fill: '#64748b' }}
              tickLine={false}
              axisLine={{ stroke: '#cbd5e1' }}
              minTickGap={24}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#64748b' }}
              tickLine={false}
              axisLine={false}
              width={56}
              tickFormatter={(v: number) => formatUSD(v, { compact: true })}
            />
            <RTooltip content={<FanTooltip />} />
            {/* Transparent baseline = P10 edge */}
            <Area
              type="monotone"
              dataKey="bandBase"
              stackId="band"
              stroke="none"
              fill="transparent"
              isAnimationActive={false}
              activeDot={false}
            />
            {/* Visible band height = P90 - P10 */}
            <Area
              type="monotone"
              dataKey="bandSpan"
              stackId="band"
              stroke="none"
              fill={BAND_FILL}
              fillOpacity={0.4}
              isAnimationActive={false}
              activeDot={false}
            />
            <Line
              type="monotone"
              dataKey="p50"
              name="Median"
              stroke={BRAND}
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
            <ReferenceLine
              x={retirementYear}
              stroke="#94a3b8"
              strokeDasharray="4 4"
              label={{
                value: 'Retire',
                position: 'top',
                fontSize: 11,
                fill: '#64748b',
              }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
