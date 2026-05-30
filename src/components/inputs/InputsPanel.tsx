// src/components/inputs/InputsPanel.tsx
// Parent that arranges all input sections in a single scrollable column.
// Zero-prop; each child reads/writes the store directly.
import PersonalInputs from './PersonalInputs';
import SpendingInputs from './SpendingInputs';
import AccountsList from './AccountsList';
import IncomeStreamsList from './IncomeStreamsList';
import OneOffExpensesList from './OneOffExpensesList';
import MarketAssumptionsInputs from './MarketAssumptionsInputs';

export default function InputsPanel(): JSX.Element {
  return (
    <div className="space-y-6">
      <PersonalInputs />
      <SpendingInputs />
      <AccountsList />
      <IncomeStreamsList />
      <OneOffExpensesList />
      <MarketAssumptionsInputs />
    </div>
  );
}
