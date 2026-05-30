// src/ui/Tooltip.tsx
import { useId, useState, useCallback } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import clsx from 'clsx';

export interface TooltipProps {
  content: ReactNode;
  children: ReactNode; // trigger
  side?: 'top' | 'bottom' | 'left' | 'right'; // default 'top'
}

const SIDE_CLASSES: Record<NonNullable<TooltipProps['side']>, string> = {
  top: 'bottom-full left-1/2 mb-2 -translate-x-1/2',
  bottom: 'top-full left-1/2 mt-2 -translate-x-1/2',
  left: 'right-full top-1/2 mr-2 -translate-y-1/2',
  right: 'left-full top-1/2 ml-2 -translate-y-1/2',
};

export function Tooltip({ content, children, side = 'top' }: TooltipProps): JSX.Element {
  const id = useId();
  const [open, setOpen] = useState(false);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape') setOpen(false);
  }, []);

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onKeyDown={handleKeyDown}
    >
      <span aria-describedby={open ? id : undefined} className="inline-flex">
        {children}
      </span>
      {open && (
        <span
          role="tooltip"
          id={id}
          className={clsx(
            'pointer-events-none absolute z-50 w-max max-w-xs rounded-lg bg-slate-800 px-2.5 py-1.5',
            'text-xs font-medium leading-snug text-white shadow-lg',
            SIDE_CLASSES[side]
          )}
        >
          {content}
        </span>
      )}
    </span>
  );
}
