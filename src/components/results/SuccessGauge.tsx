// src/components/results/SuccessGauge.tsx
import clsx from 'clsx';
import type { ResultStatus } from '../../types';
import { CAUTION_BAND } from '../../engine/constants';
import { Card } from '../../ui';
import { selectResult } from '../../state/selectors';
import { useStore } from '../../state/store';
import { formatProbability } from '../../utils/format';

const STATUS_STROKE: Record<ResultStatus, string> = {
  success: '#10b981', // emerald-500
  caution: '#f59e0b', // amber-500
  risk: '#f43f5e', // rose-500
};

const STATUS_TEXT: Record<ResultStatus, string> = {
  success: 'text-emerald-600',
  caution: 'text-amber-600',
  risk: 'text-rose-600',
};

const STATUS_LABEL: Record<ResultStatus, string> = {
  success: 'On track',
  caution: 'Close — almost there',
  risk: 'At risk',
};

// Geometry for a 180° semicircle gauge.
const W = 240;
const H = 140;
const CX = W / 2;
const CY = 128;
const R = 100;
const STROKE = 18;

/** Map a fraction [0,1] to a point on the upper semicircle (left→right). */
function pointAt(frac: number): { x: number; y: number } {
  const clamped = Math.max(0, Math.min(1, frac));
  const angle = Math.PI * (1 - clamped); // π (left) → 0 (right)
  return { x: CX + R * Math.cos(angle), y: CY - R * Math.sin(angle) };
}

/** SVG arc path between two fractions of the semicircle. */
function arcPath(fromFrac: number, toFrac: number): string {
  const a = pointAt(fromFrac);
  const b = pointAt(toFrac);
  // The gauge spans exactly 180°, so any sub-arc (0 <= from <= to <= 1) is at
  // most a semicircle — the large-arc-flag must always be 0. Setting it from
  // `toFrac - fromFrac > 0.5` forced SVG onto the *major* arc of a different
  // circle whenever the span exceeded 90° of the gauge (e.g. any success
  // probability > 50%, or the 0–0.6 risk zone), ballooning the arc up and out
  // of the gauge instead of tracking the track.
  const largeArc = 0;
  return `M ${a.x} ${a.y} A ${R} ${R} 0 ${largeArc} 1 ${b.x} ${b.y}`;
}

function GaugePlaceholder(): JSX.Element {
  return (
    <Card>
      <div className="mb-3 h-5 w-40 animate-pulse rounded bg-slate-200" />
      <div className="mx-auto h-[150px] w-[240px] animate-pulse rounded-xl bg-slate-100" />
    </Card>
  );
}

export default function SuccessGauge(): JSX.Element {
  const result = useStore(selectResult);

  if (result == null) return <GaugePlaceholder />;

  const value = result.chosenSuccessProbability;
  const status = result.status;
  // Target from the computed result (see SummaryStats) to avoid per-keystroke re-renders.
  const target = result.inputs.config.targetSuccessProbability;

  // Zones must match statusFor(): risk below (target - CAUTION_BAND), caution
  // from there up to target, success at/above target. Deriving amberStart from
  // CAUTION_BAND (not a hardcoded 0.6) keeps the background band in lockstep
  // with the foreground status color/label.
  const amberStart = Math.max(0, target - CAUTION_BAND);
  const valueEnd = pointAt(value);
  const targetTickInner = {
    x: CX + (R - STROKE / 2 - 4) * Math.cos(Math.PI * (1 - target)),
    y: CY - (R - STROKE / 2 - 4) * Math.sin(Math.PI * (1 - target)),
  };
  const targetTickOuter = {
    x: CX + (R + STROKE / 2 + 4) * Math.cos(Math.PI * (1 - target)),
    y: CY - (R + STROKE / 2 + 4) * Math.sin(Math.PI * (1 - target)),
  };

  const ariaLabel = `Success probability ${formatProbability(
    value
  )}, target ${formatProbability(target)}. Status: ${STATUS_LABEL[status]}.`;

  return (
    <Card>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700">
          Success probability
        </h3>
        <span className="text-xs text-slate-400">target {formatProbability(target)}</span>
      </div>

      <div className="relative mx-auto" style={{ width: W }}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          width="100%"
          role="img"
          aria-label={ariaLabel}
          className="overflow-visible"
        >
          {/* Track */}
          <path
            d={arcPath(0, 1)}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth={STROKE}
            strokeLinecap="round"
          />
          {/* Colored zones */}
          <path
            d={arcPath(0, amberStart)}
            fill="none"
            stroke={STATUS_STROKE.risk}
            strokeOpacity={0.28}
            strokeWidth={STROKE}
            strokeLinecap="round"
          />
          <path
            d={arcPath(amberStart, target)}
            fill="none"
            stroke={STATUS_STROKE.caution}
            strokeOpacity={0.28}
            strokeWidth={STROKE}
            strokeLinecap="round"
          />
          <path
            d={arcPath(target, 1)}
            fill="none"
            stroke={STATUS_STROKE.success}
            strokeOpacity={0.28}
            strokeWidth={STROKE}
            strokeLinecap="round"
          />
          {/* Value arc */}
          {value > 0 && (
            <path
              d={arcPath(0, value)}
              fill="none"
              stroke={STATUS_STROKE[status]}
              strokeWidth={STROKE}
              strokeLinecap="round"
            />
          )}
          {/* Target tick */}
          <line
            x1={targetTickInner.x}
            y1={targetTickInner.y}
            x2={targetTickOuter.x}
            y2={targetTickOuter.y}
            stroke="#334155"
            strokeWidth={2.5}
            strokeLinecap="round"
          />
          {/* Value pointer dot */}
          <circle cx={valueEnd.x} cy={valueEnd.y} r={6} fill="#ffffff" stroke={STATUS_STROKE[status]} strokeWidth={3} />
        </svg>

        <div className="pointer-events-none absolute inset-x-0 bottom-1 flex flex-col items-center">
          <span className={clsx('text-5xl font-extrabold tabular-nums', STATUS_TEXT[status])}>
            {formatProbability(value)}
          </span>
          <span className={clsx('text-sm font-medium', STATUS_TEXT[status])}>
            {STATUS_LABEL[status]}
          </span>
        </div>
      </div>
    </Card>
  );
}
