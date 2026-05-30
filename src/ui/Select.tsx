// src/ui/Select.tsx
import { useId } from 'react';
import clsx from 'clsx';
import { Tooltip } from './Tooltip';

export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

export interface SelectProps<T extends string> {
  label?: string;
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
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

function Chevron(): JSX.Element {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M5 7l5 6 5-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  tooltip,
  disabled,
  className,
}: SelectProps<T>): JSX.Element {
  const inputId = useId();
  return (
    <div className={clsx('flex flex-col gap-1', className)}>
      {label != null && (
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
      )}
      <div className="relative">
        <select
          id={inputId}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value as T)}
          className={clsx(
            'w-full appearance-none rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-8 text-sm',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
            disabled && 'cursor-not-allowed opacity-60'
          )}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <Chevron />
      </div>
    </div>
  );
}
