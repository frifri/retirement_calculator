// src/ui/Stat.tsx
import clsx from 'clsx';
import { Tooltip } from './Tooltip';

export interface StatProps {
  label: string;
  value: string; // already formatted by caller
  hint?: string; // small secondary text / sublabel
  tone?: 'default' | 'positive' | 'negative' | 'warning';
  tooltip?: string;
  className?: string;
}

const TONE_CLASSES: Record<NonNullable<StatProps['tone']>, string> = {
  default: 'text-slate-800',
  positive: 'text-emerald-600',
  negative: 'text-rose-600',
  warning: 'text-amber-600',
};

function InfoDot(): JSX.Element {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5 text-slate-400" fill="currentColor">
      <path d="M8 1a7 7 0 100 14A7 7 0 008 1zm0 3a1 1 0 110 2 1 1 0 010-2zm1 8H7V7h2v5z" />
    </svg>
  );
}

export function Stat({ label, value, hint, tone = 'default', tooltip, className }: StatProps): JSX.Element {
  return (
    <div
      className={clsx(
        'flex flex-col rounded-xl bg-slate-50 px-4 py-3 ring-1 ring-slate-200',
        className
      )}
    >
      <span className="flex items-center gap-1 text-xs font-medium text-slate-500">
        <span>{label}</span>
        {tooltip != null && (
          <Tooltip content={tooltip}>
            <span className="inline-flex cursor-help" tabIndex={0} aria-label={`${label} info`}>
              <InfoDot />
            </span>
          </Tooltip>
        )}
      </span>
      <span className={clsx('mt-1 text-2xl font-bold tabular-nums', TONE_CLASSES[tone])}>
        {value}
      </span>
      {hint != null && <span className="mt-0.5 text-xs text-slate-400">{hint}</span>}
    </div>
  );
}
