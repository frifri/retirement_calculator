// src/ui/IconButton.tsx
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import clsx from 'clsx';

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  'aria-label': string; // REQUIRED for a11y
  children: ReactNode; // icon node
}

export function IconButton({ children, className, type, ...rest }: IconButtonProps): JSX.Element {
  return (
    <button
      type={type ?? 'button'}
      className={clsx(
        'inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500',
        'transition-colors hover:bg-slate-100 hover:text-slate-700',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
        'disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
