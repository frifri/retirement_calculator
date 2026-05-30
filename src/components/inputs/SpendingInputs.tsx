// src/components/inputs/SpendingInputs.tsx
import { Section, SliderField, Toggle, PercentField } from '../../ui';
import { useStore } from '../../state/store';
import { selectSpending } from '../../state/selectors';
import { formatUSD } from '../../utils/format';

export default function SpendingInputs(): JSX.Element {
  const spending = useStore(selectSpending);
  const updateSpending = useStore((s) => s.updateSpending);

  const growsFasterThanInflation = spending.realSpendingGrowth !== 0;

  const summary = `${formatUSD(spending.householdRetirementSpending)}/yr`;

  return (
    <Section
      title="Spending"
      summary={summary}
      description="How much the household plans to spend each year in retirement, in today's dollars."
    >
      <div className="space-y-4">
        <SliderField
          label="Annual retirement spending"
          value={spending.householdRetirementSpending}
          onChange={(v) => updateSpending({ householdRetirementSpending: v })}
          min={20_000}
          max={300_000}
          step={1000}
          format={(v) => formatUSD(v)}
          tooltip="Total household lifestyle spending per year once retired, excluding one-off expenses."
        />

        <Toggle
          label="Spending grows faster than inflation?"
          checked={growsFasterThanInflation}
          onChange={(checked) =>
            updateSpending({ realSpendingGrowth: checked ? 0.01 : 0 })
          }
          tooltip="By default spending stays constant in real (today's) dollars. Turn this on to model real growth or decline."
        />

        {growsFasterThanInflation && (
          <PercentField
            label="Real spending growth per year"
            value={spending.realSpendingGrowth}
            onChange={(v) => updateSpending({ realSpendingGrowth: v })}
            min={-1}
            max={3}
            step={0.1}
            tooltip="Annual change in spending above inflation. Negative values model the 'go-go to slow-go' decline."
          />
        )}
      </div>
    </Section>
  );
}
