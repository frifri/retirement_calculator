// src/ui/NumberField.tsx
import { useEffect, useId, useState } from 'react';
import clsx from 'clsx';
import { Tooltip } from './Tooltip';

export interface NumberFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number; // default 1
  suffix?: string; // e.g. "yrs"
  tooltip?: string;
  disabled?: boolean;
  error?: string; // inline validation message
  id?: string;
  className?: string;
}

function InfoIcon(): JSX.Element {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5 text-slate-400" fill="currentColor">
      <path d="M8 1a7 7 0 100 14A7 7 0 008 1zm0 3a1 1 0 110 2 1 1 0 010-2zm1 8H7V7h2v5z" />
    </svg>
  );
}

function clampToRange(n: number, min?: number, max?: number): number {
  let out = n;
  if (typeof min === 'number' && out < min) out = min;
  if (typeof max === 'number' && out > max) out = max;
  return out;
}

export function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  suffix,
  tooltip,
  disabled,
  error,
  id,
  className,
}: NumberFieldProps): JSX.Element {
  const autoId = useId();
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;
  const [text, setText] = useState<string>(String(value));

  // Keep local text in sync when the external value changes (e.g. store reset).
  useEffect(() => {
    setText(String(value));
  }, [value]);

  const commit = (raw: string) => {
    const trimmed = raw.trim();
    if (trimmed === '' || trimmed === '-' || trimmed === '.') {
      setText(String(value));
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      setText(String(value));
      return;
    }
    const next = clampToRange(parsed, min, max);
    onChange(next);
    setText(String(next));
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
        <input
          id={inputId}
          type="number"
          inputMode="decimal"
          value={text}
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(e) => setText(e.target.value)}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit((e.target as HTMLInputElement).value);
          }}
          className="min-h-[24px] w-full bg-transparent tabular-nums outline-none"
        />
        {suffix != null && <span className="ml-2 shrink-0 text-xs text-slate-400">{suffix}</span>}
      </div>
      {error != null && (
        <span id={errorId} className="text-xs font-medium text-rose-600">
          {error}
        </span>
      )}
    </div>
  );
}
