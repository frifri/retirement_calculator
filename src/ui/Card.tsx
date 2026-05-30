// src/ui/Card.tsx
import type { ReactNode } from 'react';
import clsx from 'clsx';

export interface CardProps {
  children: ReactNode;
  /** Adds the brand gradient + accent bar for the headline card. */
  accent?: 'none' | 'success' | 'caution' | 'risk';
  className?: string;
}

const ACCENT_BAR: Record<Exclude<NonNullable<CardProps['accent']>, 'none'>, string> = {
  success: 'border-l-4 border-emerald-500',
  caution: 'border-l-4 border-amber-500',
  risk: 'border-l-4 border-rose-500',
};

export function Card({ children, accent = 'none', className }: CardProps): JSX.Element {
  const accented = accent !== 'none';
  return (
    <div
      className={clsx(
        'rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200',
        accented && 'bg-gradient-to-br from-indigo-50 to-white',
        accented && ACCENT_BAR[accent],
        className
      )}
    >
      {children}
    </div>
  );
}
