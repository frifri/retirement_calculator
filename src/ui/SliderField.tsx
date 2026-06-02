// src/ui/SliderField.tsx
import { useEffect, useId, useState } from 'react';
import clsx from 'clsx';
import { Tooltip } from './Tooltip';

export interface SliderFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number; // default 1
  /** Formats the live value badge, e.g. (v) => formatPercent(v). */
  format?: (value: number) => string;
  /** Optional secondary note rendered under the slider. */
  note?: string;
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

export function SliderField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  format,
  note,
  tooltip,
  disabled,
  className,
}: SliderFieldProps): JSX.Element {
  const inputId = useId();

  // Track the drag locally and only commit to the store on release. A range
  // input fires onChange on every step; committing each one floods the store
  // with writes (and recompute dispatches). Local state keeps the thumb/badge
  // responsive while we defer the single committed value to mouse-up/key-up.
  const [local, setLocal] = useState<number>(value);
  // Resync when the external value changes (e.g. loadScenario / resetInputs).
  useEffect(() => {
    setLocal(value);
  }, [value]);

  const commit = (raw: string): void => {
    const next = Number(raw);
    if (Number.isFinite(next) && next !== value) onChange(next);
  };

  const display = format ? format(local) : String(local);

  return (
    <div className={clsx('flex flex-col gap-1.5', className)}>
      <div className="flex items-center justify-between gap-2">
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
        <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-semibold tabular-nums text-indigo-700">
          {display}
        </span>
      </div>
      <input
        id={inputId}
        type="range"
        value={local}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        aria-valuetext={display}
        onChange={(e) => setLocal(Number(e.target.value))}
        // Pointer capture keeps a range drag bound to the input, so onPointerUp
        // fires here even when the cursor drifts off-element mid-drag (which
        // onMouseUp/onTouchEnd miss). onBlur is the safety net for keyboard edits
        // or any release we didn't catch, so an edit can never be left uncommitted.
        onPointerUp={(e) => commit(e.currentTarget.value)}
        onKeyUp={(e) => commit(e.currentTarget.value)}
        onBlur={(e) => commit(e.currentTarget.value)}
        className={clsx(
          'h-2 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-indigo-600',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
          disabled && 'cursor-not-allowed opacity-60'
        )}
      />
      {note != null && <span className="text-xs text-slate-500">{note}</span>}
    </div>
  );
}
