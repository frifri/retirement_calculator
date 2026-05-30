// src/ui/CurrencyField.tsx
import { useEffect, useId, useState } from 'react';
import clsx from 'clsx';
import { Tooltip } from './Tooltip';

export interface CurrencyFieldProps {
  label: string;
  value: number; // USD
  onChange: (value: number) => void;
  min?: number; // default 0
  max?: number;
  step?: number; // default 1000
  tooltip?: string;
  disabled?: boolean;
  error?: string;
  className?: string;
}

function InfoIcon(): JSX.Element {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5 text-slate-400" fill="currentColor">
      <path d="M8 1a7 7 0 100 14A7 7 0 008 1zm0 3a1 1 0 110 2 1 1 0 010-2zm1 8H7V7h2v5z" />
    </svg>
  );
}

function clampToRange(n: number, min: number, max?: number): number {
  let out = n;
  if (out < min) out = min;
  if (typeof max === 'number' && out > max) out = max;
  return out;
}

/** Format a number with grouping separators for display while editing. */
function withGrouping(n: number): string {
  if (!Number.isFinite(n)) return '0';
  return Math.round(n).toLocaleString('en-US', { maximumFractionDigits: 0 });
}

export function CurrencyField({
  label,
  value,
  onChange,
  min = 0,
  max,
  step = 1000,
  tooltip,
  disabled,
  error,
  className,
}: CurrencyFieldProps): JSX.Element {
  const inputId = useId();
  const errorId = `${inputId}-error`;
  const [text, setText] = useState<string>(withGrouping(value));

  useEffect(() => {
    setText(withGrouping(value));
  }, [value]);

  const commit = (raw: string) => {
    const cleaned = raw.replace(/[,\s$]/g, '');
    if (cleaned === '' || cleaned === '-' || cleaned === '.') {
      setText(withGrouping(value));
      return;
    }
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed)) {
      setText(withGrouping(value));
      return;
    }
    const next = clampToRange(parsed, min, max);
    onChange(next);
    setText(withGrouping(next));
  };

  return (
    <div className={clsx('flex flex-col gap-1', className)}>
      <label htmlFor={inputId} className="flex items-center gap-1 text-sm font-medium text-slate-700">
        <span>{label}</span>
        {tooltip != null && (
          <Tooltip content={tooltip}>
            <span className="inline-flex cursor-help" tabIndex={0} aria-label={`${label} info`}>
              <InfoIcon />
            </span>
          </Tooltip>
        )}
      </label>
      <div
        className={clsx(
          'flex items-center rounded-lg border bg-white px-3 py-2 text-sm',
          'focus-within:ring-2 focus-within:ring-indigo-500',
          error ? 'border-rose-400' : 'border-slate-300',
          disabled && 'opacity-60'
        )}
      >
        <span className="mr-1 shrink-0 text-slate-400">$</span>
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          value={text}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          data-step={step}
          onChange={(e) => setText(e.target.value)}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit((e.target as HTMLInputElement).value);
          }}
          className="min-h-[24px] w-full bg-transparent text-right tabular-nums outline-none"
        />
      </div>
      {error != null && (
        <span id={errorId} className="text-xs font-medium text-rose-600">
          {error}
        </span>
      )}
    </div>
  );
}
