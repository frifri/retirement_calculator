// src/ui/Toggle.tsx
import { useId } from 'react';
import clsx from 'clsx';
import { Tooltip } from './Tooltip';

export interface ToggleProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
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

export function Toggle({ label, checked, onChange, tooltip, disabled, className }: ToggleProps): JSX.Element {
  const inputId = useId();
  return (
    <div className={clsx('flex items-center justify-between gap-3', className)}>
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
      <button
        id={inputId}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={clsx(
          'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-1',
          checked ? 'bg-indigo-600' : 'bg-slate-300',
          disabled && 'cursor-not-allowed opacity-60'
        )}
      >
        <span
          aria-hidden="true"
          className={clsx(
            'inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform',
            checked ? 'translate-x-5' : 'translate-x-0.5'
          )}
        />
      </button>
    </div>
  );
}
