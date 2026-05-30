// src/components/results/IncomeVsExpensesChart.tsx
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { IncomeExpensePoint } from '../../types';
import { Card } from '../../ui';
import { selectResult } from '../../state/selectors';
import { useStore } from '../../state/store';
import { formatUSD } from '../../utils/format';

const SERIES = [
  { key: 'socialSecurity', name: 'Social Security', color: '#6366f1' }, // indigo-500
  { key: 'pension', name: 'Pension', color: '#0ea5e9' }, // sky-500
  { key: 'otherIncome', name: 'Other income', color: '#14b8a6' }, // teal-500
  { key: 'portfolioWithdrawal', name: 'Portfolio', color: '#a78bfa' }, // violet-400
] as const;

function ChartPlaceholder(): JSX.Element {
  return (
    <Card>
      <div className="mb-3 h-5 w-48 animate-pulse rounded bg-slate-200" />
      <div className="h-72 w-full animate-pulse rounded-xl bg-slate-100" />
    </Card>
  );
}

interface TooltipEntry {
  dataKey?: string | number;
  name?: string | number;
  value?: number;
  color?: string;
  payload?: IncomeExpensePoint;
}
interface IETooltipProps {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string | number;
}

function IETooltip({ active, payload, label }: IETooltipProps): JSX.Element | null {
  if (!active || payload == null || payload.length === 0) return null;
  const point = payload[0]?.payload;
  return (
    <div className="rounded-lg border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur">
      <div className="mb-1 font-semibold text-slate-700">
        {label}
        {point != null && ` · ages ${point.ageP1}/${point.ageP2}`}
      </div>
      {SERIES.map((s) => {
        const v = point != null ? (point[s.key] as number) : 0;
        if (v <= 0) return null;
        return (
          <div key={s.key} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-500">
              <span className="h-2 w-2 rounded-sm" style={{ background: s.color }} />
              {s.name}
            </span>
            <span className="tabular-nums text-slate-700">{formatUSD(v, { compact: true })}</span>
          </div>
        );
      })}
      {point != null && (
        <div className="mt-1 flex items-center justify-between gap-4 border-t border-slate-100 pt-1">
          <span className="font-medium text-slate-600">Expenses</span>
          <span className="font-semibold tabular-nums text-slate-800">
            {formatUSD(point.expenses, { compact: true })}
          </span>
        </div>
      )}
    </div>
  );
}

export default function IncomeVsExpensesChart(): JSX.Element {
  const result = useStore(selectResult);

  if (result == null) return <ChartPlaceholder />;

  const data: IncomeExpensePoint[] = result.incomeExpense;

  return (
    <Card>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700">
          Income vs. expenses
        </h3>
        <span className="text-xs text-slate-400">funding sources by year</span>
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
            <RTooltip content={<IETooltip />} />
            <Legend
              wrapperStyle={{ fontSize: 11, paddingTop: 4 }}
              iconType="circle"
              iconSize={8}
            />
            {SERIES.map((s) => (
              <Area
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.name}
                stackId="income"
                stroke={s.color}
                strokeWidth={1}
                fill={s.color}
                fillOpacity={0.55}
                isAnimationActive={false}
              />
            ))}
            <Line
              type="monotone"
              dataKey="expenses"
              name="Expenses"
              stroke="#475569"
              strokeWidth={2}
              strokeDasharray="5 4"
              dot={false}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
