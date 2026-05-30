// src/ui/Section.tsx
import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import clsx from 'clsx';

export interface SectionProps {
  title: string;
  description?: string;
  /** Right-aligned header content (e.g. an Add button). */
  actions?: ReactNode;
  /** Shown when collapsed (e.g. "Alex 45 · Sam 43"). */
  summary?: ReactNode;
  collapsible?: boolean; // default true
  defaultOpen?: boolean; // default true
  advanced?: boolean; // shows an "Advanced" badge; defaults closed
  children: ReactNode;
  className?: string;
}

function Chevron({ open }: { open: boolean }): JSX.Element {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      className={clsx('h-4 w-4 shrink-0 text-slate-400 transition-transform', open && 'rotate-90')}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M7 5l6 5-6 5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Section({
  title,
  description,
  actions,
  summary,
  collapsible = true,
  defaultOpen = true,
  advanced = false,
  children,
  className,
}: SectionProps): JSX.Element {
  // Advanced sections default to closed unless an explicit defaultOpen is passed.
  const [open, setOpen] = useState<boolean>(advanced ? false : defaultOpen);
  const contentId = useId();
  const isOpen = collapsible ? open : true;

  return (
    <section
      className={clsx(
        'rounded-2xl bg-white shadow-sm ring-1 ring-slate-200',
        className
      )}
    >
      <div className="flex items-start justify-between gap-3 px-5 pt-4">
        <div className="flex min-w-0 flex-1 items-start gap-2">
          {collapsible ? (
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={isOpen}
              aria-controls={contentId}
              className="group flex min-w-0 flex-1 items-center gap-2 rounded-lg py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <Chevron open={isOpen} />
              <span className="flex min-w-0 flex-col">
                <span className="flex items-center gap-2">
                  <span className="text-sm font-semibold uppercase tracking-wide text-slate-700">
                    {title}
                  </span>
                  {advanced && (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      Advanced
                    </span>
                  )}
                </span>
                {!isOpen && summary != null && (
                  <span className="mt-0.5 truncate text-xs text-slate-500">{summary}</span>
                )}
              </span>
            </button>
          ) : (
            <span className="flex min-w-0 flex-col py-1">
              <span className="flex items-center gap-2">
                <span className="text-sm font-semibold uppercase tracking-wide text-slate-700">
                  {title}
                </span>
                {advanced && (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    Advanced
                  </span>
                )}
              </span>
            </span>
          )}
        </div>
        {actions != null && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>

      {description != null && isOpen && (
        <p className="px-5 pt-1 text-xs text-slate-500">{description}</p>
      )}

      <div id={contentId} hidden={!isOpen} className="px-5 pb-5 pt-3">
        {children}
      </div>
    </section>
  );
}
