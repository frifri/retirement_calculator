// src/components/inputs/OneOffExpensesList.tsx
import { useId } from 'react';
import {
  Section,
  CurrencyField,
  NumberField,
  Select,
  Toggle,
  Button,
  IconButton,
} from '../../ui';
import type { SelectOption } from '../../ui';
import { useStore } from '../../state/store';
import { selectOneOffs, usePersons } from '../../state/selectors';
import { formatUSD } from '../../utils/format';
import type { OneOffExpense, Person, PersonId } from '../../types';

interface RowProps {
  expense: OneOffExpense;
  persons: readonly [Person, Person];
  currentYear: number;
  update: (id: string, patch: Partial<OneOffExpense>) => void;
  remove: (id: string) => void;
}

function OneOffRow({ expense, persons, currentYear, update, remove }: RowProps): JSX.Element {
  const labelId = useId();
  const usesAge = expense.age != null;

  const ownerOptions: SelectOption<PersonId>[] = [
    { value: 'P1', label: persons[0].name },
    { value: 'P2', label: persons[1].name },
  ];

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
            value={expense.label}
            onChange={(e) => update(expense.id, { label: e.target.value })}
            className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          />
        </div>
        <IconButton aria-label={`Remove ${expense.label}`} onClick={() => remove(expense.id)}>
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 6l8 8M14 6l-8 8" strokeLinecap="round" />
          </svg>
        </IconButton>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <CurrencyField
          label="Amount"
          value={expense.amount}
          onChange={(v) => update(expense.id, { amount: v })}
          min={0}
          step={1000}
        />

        {usesAge ? (
          <NumberField
            label="At age"
            value={expense.age ?? 65}
            onChange={(v) => update(expense.id, { age: v })}
            min={0}
            max={110}
            step={1}
            suffix="yrs"
            tooltip="Keyed to the selected person's age."
          />
        ) : (
          <NumberField
            label="In year"
            value={expense.year ?? currentYear}
            onChange={(v) => update(expense.id, { year: v })}
            min={1900}
            max={2200}
            step={1}
          />
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Toggle
          label="Tie to a person's age"
          checked={usesAge}
          onChange={(checked) => {
            if (checked) {
              update(expense.id, {
                age: 65,
                owner: 'P1',
                year: undefined,
              });
            } else {
              update(expense.id, {
                year: currentYear + 5,
                age: undefined,
                owner: undefined,
              });
            }
          }}
          tooltip="By default an expense is dated to a calendar year. Tie it to a person's age instead."
        />
        {usesAge && (
          <Select<PersonId>
            label="Person"
            value={expense.owner ?? 'P1'}
            options={ownerOptions}
            onChange={(owner) => update(expense.id, { owner })}
          />
        )}
      </div>
    </div>
  );
}

export default function OneOffExpensesList(): JSX.Element {
  const expenses = useStore(selectOneOffs);
  const persons = usePersons();
  const currentYear = useStore((s) => s.inputs.currentYear);
  const addOneOffExpense = useStore((s) => s.addOneOffExpense);
  const updateOneOffExpense = useStore((s) => s.updateOneOffExpense);
  const removeOneOffExpense = useStore((s) => s.removeOneOffExpense);

  const total = expenses.reduce((sum, e) => sum + e.amount, 0);
  const summary = `${expenses.length} expense${expenses.length === 1 ? '' : 's'} · ${formatUSD(
    total,
    { compact: true }
  )}`;

  return (
    <Section
      title="One-off expenses"
      summary={summary}
      description="Big one-time costs like a new roof, a wedding, or college help."
    >
      <div className="space-y-3">
        {expenses.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
            No one-off expenses yet.
          </p>
        ) : (
          expenses.map((expense) => (
            <OneOffRow
              key={expense.id}
              expense={expense}
              persons={persons}
              currentYear={currentYear}
              update={updateOneOffExpense}
              remove={removeOneOffExpense}
            />
          ))
        )}

        <Button
          variant="ghost"
          size="sm"
          onClick={() => addOneOffExpense()}
          className="w-full"
        >
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M10 5v10M5 10h10" strokeLinecap="round" />
          </svg>
          Add one-off expense
        </Button>
      </div>
    </Section>
  );
}
