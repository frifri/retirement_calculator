// src/components/inputs/MarketAssumptionsInputs.tsx
import { Section, PercentField, SliderField, Button } from '../../ui';
import { useStore } from '../../state/store';
import { selectMarket } from '../../state/selectors';

export default function MarketAssumptionsInputs(): JSX.Element {
  const market = useStore(selectMarket);
  const updateMarket = useStore((s) => s.updateMarket);
  const reseed = useStore((s) => s.reseed);

  return (
    <Section
      title="Market assumptions"
      advanced
      description="Return, inflation, tax, and simulation settings. Defaults are reasonable; adjust with care."
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <PercentField
            label="Expected real return"
            value={market.expectedRealReturn}
            onChange={(v) => updateMarket({ expectedRealReturn: v })}
            min={0}
            max={8}
            step={0.1}
            tooltip="Average annual return above inflation for invested assets."
          />
          <PercentField
            label="Volatility"
            value={market.volatility}
            onChange={(v) => updateMarket({ volatility: v })}
            min={5}
            max={25}
            step={0.1}
            tooltip="Standard deviation of annual real returns. Higher means a wider range of outcomes."
          />
          <PercentField
            label="Inflation rate"
            value={market.inflationRate}
            onChange={(v) => updateMarket({ inflationRate: v })}
            min={0}
            max={6}
            step={0.1}
            tooltip="Used only for nominal-dollar display and eroding non-COLA income."
          />
          <PercentField
            label="Cash real return"
            value={market.cashRealReturn}
            onChange={(v) => updateMarket({ cashRealReturn: v })}
            min={-2}
            max={5}
            step={0.1}
            tooltip="Real return on the cash bucket above inflation."
          />
          <PercentField
            label="Effective tax rate"
            value={market.effectiveTaxRate}
            onChange={(v) => updateMarket({ effectiveTaxRate: v })}
            min={0}
            max={40}
            step={0.1}
            tooltip="Blended effective tax rate applied to taxable withdrawals and income."
          />
          <PercentField
            label="Taxable cost-basis fraction"
            value={market.taxableCostBasisFraction}
            onChange={(v) => updateMarket({ taxableCostBasisFraction: v })}
            min={0}
            max={100}
            step={1}
            tooltip="Share of taxable balances treated as already-taxed cost basis (the rest is taxable gain)."
          />
        </div>

        <SliderField
          label="Number of simulation trials"
          value={market.numTrials}
          onChange={(v) => updateMarket({ numTrials: v })}
          min={500}
          max={5000}
          step={500}
          format={(v) => v.toLocaleString('en-US')}
          tooltip="More trials give smoother, more stable probabilities but take longer to compute."
        />

        <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3">
          <div className="flex flex-col">
            <span className="text-sm font-medium text-slate-700">Random seed</span>
            <span className="text-xs tabular-nums text-slate-500">{market.seed}</span>
          </div>
          <Button variant="secondary" size="sm" onClick={() => reseed()}>
            <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path
                d="M15 8a5 5 0 10-1.5 3.5M15 4v4h-4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Reseed
          </Button>
        </div>
      </div>
    </Section>
  );
}
