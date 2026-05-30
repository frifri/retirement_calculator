// src/components/inputs/PersonalInputs.tsx
import { useId } from 'react';
import { Section, SliderField, CurrencyField } from '../../ui';
import { useStore } from '../../state/store';
import { usePersons } from '../../state/selectors';
import { formatYears } from '../../utils/format';
import type { Person, PersonId } from '../../types';

interface PersonCardProps {
  person: Person;
  update: (id: PersonId, patch: Partial<Person>) => void;
}

function PersonCard({ person, update }: PersonCardProps): JSX.Element {
  const nameId = useId();

  const retirementError =
    person.retirementAge < person.currentAge
      ? 'Retirement age must be at least current age.'
      : undefined;
  const lifeExpectancyError =
    person.lifeExpectancy <= person.retirementAge
      ? 'Life expectancy must be greater than retirement age.'
      : undefined;

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
      <div className="flex flex-col gap-1">
        <label htmlFor={nameId} className="text-sm font-medium text-slate-700">
          Name
        </label>
        <input
          id={nameId}
          type="text"
          value={person.name}
          onChange={(e) => update(person.id, { name: e.target.value })}
          className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        />
      </div>

      <SliderField
        label="Current age"
        value={person.currentAge}
        onChange={(v) => update(person.id, { currentAge: v })}
        min={18}
        max={90}
        step={1}
        format={(v) => formatYears(v)}
      />

      <SliderField
        label="Retirement age"
        value={person.retirementAge}
        onChange={(v) => update(person.id, { retirementAge: v })}
        min={50}
        max={75}
        step={1}
        format={(v) => formatYears(v)}
        note={retirementError}
        tooltip="The age you'd like to stop working. The solver also finds the earliest joint retirement."
      />

      <SliderField
        label="Life expectancy"
        value={person.lifeExpectancy}
        onChange={(v) => update(person.id, { lifeExpectancy: v })}
        min={70}
        max={105}
        step={1}
        format={(v) => formatYears(v)}
        note={lifeExpectancyError}
        tooltip="Plan through this age. The simulation horizon uses the longer-lived partner."
      />

      <SliderField
        label="Social Security claim age"
        value={person.ssClaimAge}
        onChange={(v) => update(person.id, { ssClaimAge: v })}
        min={62}
        max={70}
        step={1}
        format={(v) => formatYears(v)}
        tooltip="Claiming later increases the monthly benefit (roughly +8% per year delayed past full retirement age)."
      />

      <CurrencyField
        label="Social Security benefit (annual)"
        value={person.ssAnnualBenefit}
        onChange={(v) => update(person.id, { ssAnnualBenefit: v })}
        min={0}
        step={1000}
        tooltip="Estimated annual benefit in today's dollars if claimed at the chosen claim age."
      />
    </div>
  );
}

export default function PersonalInputs(): JSX.Element {
  const [p1, p2] = usePersons();
  const updatePerson = useStore((s) => s.updatePerson);

  const summary = `${p1.name} ${p1.currentAge} · ${p2.name} ${p2.currentAge}`;

  return (
    <Section title="People" summary={summary} description="Tell us about you and your partner.">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <PersonCard person={p1} update={updatePerson} />
        <PersonCard person={p2} update={updatePerson} />
      </div>
    </Section>
  );
}
