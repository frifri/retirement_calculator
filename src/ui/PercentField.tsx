// src/ui/PercentField.tsx
import { useEffect, useId, useState } from 'react';
import clsx from 'clsx';
import type { Rate } from '../types';
import { Tooltip } from './Tooltip';

export interface PercentFieldProps {
  label: string;
  value: Rate; // stored decimal (0.07); displayed as 7
  onChange: (value: Rate) => void;
  min?: number; // percent units, e.g. 0
  max?: number; // percent units, e.g. 30
  step?: number; // percent units, e.g. 0.1
  tooltip?: string;
  disabled?: boolean;
  className?: string;
}

function InfoIcon(): JSX.Element {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5 text-slate-400" fill="currentColor">
      <path d="M8 1a7 7 0 100 14A7 7 0 008 1zm0 3a1 1 0 110 2 1 1 0 010-2zm1 8H7V7h2v5z" />
    </svg>
  );
}

/** Round to a sensible number of decimals to avoid float noise (e.g. 7.0000001). */
function tidy(n: number): number {
  return Math.round(n * 1e6) / 1e6;
}

export function PercentField({
  label,
  value,
  onChange,
  min,
  max,
  step,
  tooltip,
  disabled,
  className,
}: PercentFieldProps): JSX.Element {
  const inputId = useId();
  // Internal display is in PERCENT units; stored value is a decimal Rate.
  const [text, setText] = useState<string>(String(tidy(value * 100)));

  useEffect(() => {
    setText(String(tidy(value * 100)));
  }, [value]);

  const commit = (raw: string) => {
    const trimmed = raw.trim();
    if (trimmed === '' || trimmed === '-' || trimmed === '.') {
      setText(String(tidy(value * 100)));
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      setText(String(tidy(value * 100)));
      return;
    }
    let pct = parsed;
    if (typeof min === 'number' && pct < min) pct = min;
    if (typeof max === 'number' && pct > max) pct = max;
    onChange(tidy(pct / 100));
    setText(String(tidy(pct)));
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
          'flex items-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm',
          'focus-within:ring-2 focus-within:ring-indigo-500',
          disabled && 'opacity-60'
        )}
      >
        <input
          id={inputId}
          type="number"
          inputMode="decimal"
          value={text}
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          onChange={(e) => setText(e.target.value)}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit((e.target as HTMLInputElement).value);
          }}
          className="min-h-[24px] w-full bg-transparent text-right tabular-nums outline-none"
        />
        <span className="ml-2 shrink-0 text-xs text-slate-400">%</span>
      </div>
    </div>
  );
}
