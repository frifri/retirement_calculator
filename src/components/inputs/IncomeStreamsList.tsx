// src/components/inputs/IncomeStreamsList.tsx
import { useId } from 'react';
import {
  Section,
  Select,
  CurrencyField,
  NumberField,
  SliderField,
  Toggle,
  Button,
  IconButton,
} from '../../ui';
import type { SelectOption } from '../../ui';
import { useStore } from '../../state/store';
import { selectIncomeStreams, usePersons } from '../../state/selectors';
import { formatPercent, formatYears } from '../../utils/format';
import type {
  IncomeStream,
  IncomeStreamType,
  Person,
  StreamOwner,
} from '../../types';

const STREAM_TYPE_OPTIONS: SelectOption<IncomeStreamType>[] = [
  { value: 'socialSecurity', label: 'Social Security' },
  { value: 'pension', label: 'Pension' },
  { value: 'rental', label: 'Rental income' },
  { value: 'partTime', label: 'Part-time work' },
  { value: 'inheritance', label: 'Inheritance (lump sum)' },
  { value: 'other', label: 'Other income' },
];

const OWNER_OPTIONS: SelectOption<StreamOwner>[] = [
  { value: 'P1', label: 'Person 1' },
  { value: 'P2', label: 'Person 2' },
  { value: 'joint', label: 'Joint' },
];

/**
 * Social Security delayed-credit factor relative to a full-retirement-age claim
 * at 67. Roughly -6.7%/yr early (62-67) and +8%/yr delayed (67-70).
 */
function ssFactor(claimAge: number): number {
  const FRA = 67;
  if (claimAge >= FRA) {
    return 1 + 0.08 * (claimAge - FRA);
  }
  return 1 - 0.0667 * (FRA - claimAge);
}

interface RowProps {
  stream: IncomeStream;
  persons: readonly [Person, Person];
  currentYear: number;
  update: (id: string, patch: Partial<IncomeStream>) => void;
  remove: (id: string) => void;
}

function ownerName(owner: StreamOwner, persons: readonly [Person, Person]): string {
  if (owner === 'P1') return persons[0].name;
  if (owner === 'P2') return persons[1].name;
  return 'Joint';
}

/**
 * Build the patch for an owner change, reconciling the now-irrelevant
 * age-vs-year gating keys so a stream's active window doesn't silently change.
 * - Joint owners are gated by start/endYear (the engine ignores age gates), so
 *   clear age keys and seed a sensible startYear.
 * - P1/P2 owners are gated by start/endAge, so clear the year keys.
 */
function ownerChangePatch(
  stream: IncomeStream,
  owner: StreamOwner,
  currentYear: number,
): Partial<IncomeStream> {
  if (owner === 'joint') {
    return {
      owner,
      startAge: undefined,
      endAge: undefined,
      startYear: stream.startYear ?? currentYear,
      endYear: stream.endYear,
    };
  }
  return {
    owner,
    startYear: undefined,
    endYear: undefined,
    startAge: stream.startAge ?? 65,
    endAge: stream.endAge,
  };
}

function SocialSecurityRow({ stream, persons, update, remove }: RowProps): JSX.Element {
  const claimAge = stream.startAge ?? 67;
  const vs67 = ssFactor(claimAge) / ssFactor(67) - 1;
  const note =
    claimAge === 67
      ? 'Claiming at full retirement age (67).'
      : `Claiming at ${claimAge} vs 67 ≈ ${vs67 >= 0 ? '+' : ''}${formatPercent(vs67, 0)}`;

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-slate-700">
          {stream.label || `Social Security — ${ownerName(stream.owner, persons)}`}
        </span>
        <IconButton aria-label={`Remove ${stream.label}`} onClick={() => remove(stream.id)}>
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 6l8 8M14 6l-8 8" strokeLinecap="round" />
          </svg>
        </IconButton>
      </div>

      <Select<StreamOwner>
        label="Owner"
        value={stream.owner}
        options={OWNER_OPTIONS.filter((o) => o.value !== 'joint')}
        onChange={(owner) => update(stream.id, { owner })}
      />

      <CurrencyField
        label="Annual benefit (at claim age)"
        value={stream.annualAmount}
        onChange={(v) => update(stream.id, { annualAmount: v })}
        min={0}
        step={1000}
        tooltip="Estimated yearly benefit in today's dollars if claimed at the chosen claim age."
      />

      <SliderField
        label="Claim age"
        value={claimAge}
        onChange={(v) => update(stream.id, { startAge: v })}
        min={62}
        max={70}
        step={1}
        format={(v) => formatYears(v)}
        note={note}
        tooltip="Delaying Social Security raises the benefit roughly 8% per year between 67 and 70."
      />
    </div>
  );
}

function GenericRow({ stream, persons, currentYear, update, remove }: RowProps): JSX.Element {
  const labelId = useId();
  const isJoint = stream.owner === 'joint';
  const isLumpSum = stream.type === 'inheritance' || stream.lumpSum === true;

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4">
      <div className="flex items-end gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <label htmlFor={labelId} className="text-sm font-medium text-slate-700">
            Label
          </label>
          <input
            id={labelId}
            type="text"
            value={stream.label}
            onChange={(e) => update(stream.id, { label: e.target.value })}
            className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          />
        </div>
        <IconButton aria-label={`Remove ${stream.label}`} onClick={() => remove(stream.id)}>
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 6l8 8M14 6l-8 8" strokeLinecap="round" />
          </svg>
        </IconButton>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Select<IncomeStreamType>
          label="Type"
          value={stream.type}
          options={STREAM_TYPE_OPTIONS}
          onChange={(type) =>
            update(stream.id, {
              type,
              lumpSum: type === 'inheritance' ? true : stream.lumpSum,
            })
          }
        />
        <Select<StreamOwner>
          label="Owner"
          value={stream.owner}
          onChange={(owner) => update(stream.id, ownerChangePatch(stream, owner, currentYear))}
          options={OWNER_OPTIONS}
        />
        <CurrencyField
          label={isLumpSum ? 'Amount' : 'Annual amount'}
          value={stream.annualAmount}
          onChange={(v) => update(stream.id, { annualAmount: v })}
          min={0}
          step={1000}
        />

        {isJoint ? (
          <NumberField
            label="Start year"
            value={stream.startYear ?? currentYear}
            onChange={(v) => update(stream.id, { startYear: v })}
            min={1900}
            max={2200}
            step={1}
            tooltip="Calendar year this income begins (joint streams are keyed to a year)."
          />
        ) : (
          <NumberField
            label="Start age"
            value={stream.startAge ?? 65}
            onChange={(v) => update(stream.id, { startAge: v })}
            min={0}
            max={110}
            step={1}
            suffix="yrs"
            tooltip={`Keyed to ${ownerName(stream.owner, persons)}'s age.`}
          />
        )}

        {!isLumpSum &&
          (isJoint ? (
            <NumberField
              label="End year (optional)"
              value={stream.endYear ?? 0}
              onChange={(v) => update(stream.id, { endYear: v > 0 ? v : undefined })}
              min={0}
              max={2200}
              step={1}
              tooltip="Last year this income is received. Leave 0 for lifelong."
            />
          ) : (
            <NumberField
              label="End age (optional)"
              value={stream.endAge ?? 0}
              onChange={(v) => update(stream.id, { endAge: v > 0 ? v : undefined })}
              min={0}
              max={110}
              step={1}
              suffix="yrs"
              tooltip="Last age this income is received. Leave 0 for lifelong."
            />
          ))}
      </div>

      {!isLumpSum && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Toggle
            label="Adjusts with inflation (COLA)"
            checked={stream.inflationAdjusted}
            onChange={(checked) => update(stream.id, { inflationAdjusted: checked })}
            tooltip="On: stays constant in real dollars. Off: erodes in real terms over time."
          />
          <Toggle
            label="Taxable"
            checked={stream.taxable}
            onChange={(checked) => update(stream.id, { taxable: checked })}
            tooltip="Whether this income is subject to ordinary income tax."
          />
        </div>
      )}
    </div>
  );
}

export default function IncomeStreamsList(): JSX.Element {
  const streams = useStore(selectIncomeStreams);
  const persons = usePersons();
  const currentYear = useStore((s) => s.inputs.currentYear);
  const addIncomeStream = useStore((s) => s.addIncomeStream);
  const updateIncomeStream = useStore((s) => s.updateIncomeStream);
  const removeIncomeStream = useStore((s) => s.removeIncomeStream);

  const summary = `${streams.length} stream${streams.length === 1 ? '' : 's'}`;

  return (
    <Section
      title="Income"
      summary={summary}
      description="Social Security, pensions, and other income beyond your portfolio."
    >
      <div className="space-y-3">
        {streams.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
            No income streams yet.
          </p>
        ) : (
          streams.map((stream) =>
            stream.type === 'socialSecurity' ? (
              <SocialSecurityRow
                key={stream.id}
                stream={stream}
                persons={persons}
                currentYear={currentYear}
                update={updateIncomeStream}
                remove={removeIncomeStream}
              />
            ) : (
              <GenericRow
                key={stream.id}
                stream={stream}
                persons={persons}
                currentYear={currentYear}
                update={updateIncomeStream}
                remove={removeIncomeStream}
              />
            )
          )
        )}

        <Button
          variant="ghost"
          size="sm"
          onClick={() => addIncomeStream()}
          className="w-full"
        >
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M10 5v10M5 10h10" strokeLinecap="round" />
          </svg>
          Add income stream
        </Button>
      </div>
    </Section>
  );
}
