// src/components/results/YearTable.tsx
import clsx from 'clsx';
import type { YearRow } from '../../types';
import { Card } from '../../ui';
import { selectResult } from '../../state/selectors';
import { useStore } from '../../state/store';
import { formatUSD } from '../../utils/format';

function TablePlaceholder(): JSX.Element {
  return (
    <Card>
      <div className="mb-3 h-5 w-44 animate-pulse rounded bg-slate-200" />
      <div className="h-64 w-full animate-pulse rounded-xl bg-slate-100" />
    </Card>
  );
}

interface Column {
  key: string;
  label: string;
  render: (r: YearRow) => string;
  numeric: boolean;
}

const COLUMNS: Column[] = [
  { key: 'year', label: 'Year', render: (r) => String(r.year), numeric: false },
  { key: 'ages', label: 'Ages', render: (r) => `${r.ageP1}/${r.ageP2}`, numeric: false },
  { key: 'total', label: 'Total', render: (r) => formatUSD(r.total, { compact: true }), numeric: true },
  {
    key: 'contributions',
    label: 'Contrib.',
    render: (r) => formatUSD(r.contributions, { compact: true }),
    numeric: true,
  },
  { key: 'income', label: 'Income', render: (r) => formatUSD(r.income, { compact: true }), numeric: true },
  {
    key: 'withdrawals',
    label: 'Withdrawals',
    render: (r) => formatUSD(r.withdrawals, { compact: true }),
    numeric: true,
  },
  { key: 'rmd', label: 'RMD', render: (r) => formatUSD(r.rmd, { compact: true }), numeric: true },
  { key: 'taxes', label: 'Taxes', render: (r) => formatUSD(r.taxes, { compact: true }), numeric: true },
];

export default function YearTable(): JSX.Element {
  const result = useStore(selectResult);

  if (result == null) return <TablePlaceholder />;

  const rows = result.deterministic.rows;

  return (
    <Card>
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700">
          Year-by-year detail
        </h3>
        <span className="text-xs text-slate-400">expected (deterministic) path</span>
      </div>
      <div className="max-h-[28rem] overflow-auto rounded-xl ring-1 ring-slate-200">
        <table className="w-full border-collapse text-sm tabular-nums">
          <thead className="sticky top-0 z-10 bg-slate-50">
            <tr>
              {COLUMNS.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={clsx(
                    'whitespace-nowrap border-b border-slate-200 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500',
                    c.numeric ? 'text-right' : 'text-left'
                  )}
                >
                  {c.label}
                </th>
              ))}
              <th
                scope="col"
                className="whitespace-nowrap border-b border-slate-200 px-3 py-2 text-center text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Status
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.year}
                className={clsx(
                  'border-b border-slate-100 last:border-0',
                  r.depleted ? 'bg-rose-50' : r.retired ? 'bg-indigo-50/40' : 'hover:bg-slate-50'
                )}
              >
                {COLUMNS.map((c) => (
                  <td
                    key={c.key}
                    className={clsx(
                      'whitespace-nowrap px-3 py-1.5',
                      c.numeric ? 'text-right text-slate-700' : 'text-left text-slate-600'
                    )}
                  >
                    {c.render(r)}
                  </td>
                ))}
                <td className="whitespace-nowrap px-3 py-1.5 text-center">
                  {r.depleted ? (
                    <span className="inline-flex items-center rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-rose-700">
                      Depleted
                    </span>
                  ) : r.retired ? (
                    <span className="inline-flex items-center rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-700">
                      Retired
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      Working
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
