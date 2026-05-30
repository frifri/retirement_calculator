// src/components/results/HeadlineResultCard.tsx
import clsx from 'clsx';
import type { ResultStatus } from '../../types';
import { Card } from '../../ui';
import { selectResult } from '../../state/selectors';
import { useStore } from '../../state/store';
import { formatProbability, formatYear } from '../../utils/format';

const STATUS_TEXT: Record<ResultStatus, string> = {
  success: 'text-emerald-600',
  caution: 'text-amber-600',
  risk: 'text-rose-600',
};

const STATUS_DOT: Record<ResultStatus, string> = {
  success: 'bg-emerald-500',
  caution: 'bg-amber-500',
  risk: 'bg-rose-500',
};

const STATUS_PILL: Record<ResultStatus, string> = {
  success: 'bg-emerald-100 text-emerald-700 ring-emerald-200',
  caution: 'bg-amber-100 text-amber-700 ring-amber-200',
  risk: 'bg-rose-100 text-rose-700 ring-rose-200',
};

function StatusGlyph({ status }: { status: ResultStatus }): JSX.Element {
  const symbol = status === 'success' ? '✓' : status === 'caution' ? '!' : '✕';
  return (
    <span
      aria-hidden="true"
      className={clsx(
        'inline-flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold text-white',
        STATUS_DOT[status]
      )}
    >
      {symbol}
    </span>
  );
}

function HeadlinePlaceholder(): JSX.Element {
  return (
    <Card className="min-h-[176px]">
      <div className="animate-pulse space-y-4">
        <div className="h-9 w-3/4 rounded-lg bg-slate-200" />
        <div className="h-6 w-40 rounded-full bg-slate-200" />
        <div className="h-4 w-1/2 rounded bg-slate-200" />
      </div>
    </Card>
  );
}

export default function HeadlineResultCard(): JSX.Element {
  const result = useStore(selectResult);

  if (result == null) return <HeadlinePlaceholder />;

  // Inputs come from the computed result (see SummaryStats) to avoid re-rendering
  // on every keystroke; they match the bands/solver shown below.
  const { solver, status, chosenSuccessProbability, inputs } = result;
  const target = inputs.config.targetSuccessProbability;
  const chosenP1 = inputs.p1.retirementAge;
  const chosenP2 = inputs.p2.retirementAge;
  const chosenMeetsTarget = chosenSuccessProbability >= target;

  // Headline message per the three cases in the build contract.
  let hero: string;
  if (solver.feasible && solver.p1RetirementAge != null && solver.p2RetirementAge != null) {
    hero = `You can both retire at ${solver.p1RetirementAge}/${solver.p2RetirementAge} — in ${formatYear(
      solver.retirementYear ?? inputs.currentYear
    )}.`;
  } else if (chosenMeetsTarget) {
    hero = `You're on track to retire at ${chosenP1}/${chosenP2}.`;
  } else {
    hero = 'Retiring by 75 looks risky — let’s adjust.';
  }

  // The probability shown in the pill: the earliest-feasible offset's success,
  // or the best the household can achieve when not feasible.
  const pillProbability = solver.feasible ? solver.successProbability : solver.bestAchievable;
  const pillStatus: ResultStatus = solver.feasible ? 'success' : status;

  return (
    <Card accent={status} className="min-h-[176px]">
      <div className="flex min-w-0 flex-col gap-3">
        <h2 className="text-3xl font-bold leading-tight tracking-tight text-slate-900 sm:text-4xl">
          {hero}
        </h2>

        <div className="flex flex-wrap items-center gap-3">
          <span
            className={clsx(
              'inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1',
              STATUS_PILL[pillStatus]
            )}
          >
            <span className={clsx('h-2 w-2 rounded-full', STATUS_DOT[pillStatus])} aria-hidden="true" />
            {formatProbability(pillProbability)} chance of success
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
          <StatusGlyph status={status} />
          <span>
            At your chosen ages{' '}
            <span className="font-semibold text-slate-800">
              {chosenP1}/{chosenP2}
            </span>
            , there is a{' '}
            <span className={clsx('font-semibold', STATUS_TEXT[status])}>
              {formatProbability(chosenSuccessProbability)}
            </span>{' '}
            chance of success
          </span>
          <span className="text-slate-400">vs.</span>
          <span className="font-medium text-slate-500">
            {formatProbability(target)} target
          </span>
        </div>
      </div>
    </Card>
  );
}
