// src/ui/RecomputingOverlay.tsx
import clsx from 'clsx';

export interface RecomputingOverlayProps {
  visible: boolean;
}

export function RecomputingOverlay({ visible }: RecomputingOverlayProps): JSX.Element {
  return (
    <div
      aria-hidden={!visible}
      className={clsx(
        'pointer-events-none absolute inset-0 z-30 flex items-start justify-center rounded-2xl',
        'transition-opacity duration-200',
        visible ? 'opacity-100' : 'opacity-0'
      )}
    >
      {/* Shimmer veil over the results column. */}
      <div
        className={clsx(
          'absolute inset-0 rounded-2xl bg-white/40 backdrop-blur-[1px]',
          visible && 'animate-pulse'
        )}
      />
      {visible && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-auto mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-xs font-medium text-slate-600 shadow-sm ring-1 ring-slate-200"
        >
          <span
            aria-hidden="true"
            className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent"
          />
          Recomputing…
        </div>
      )}
    </div>
  );
}
