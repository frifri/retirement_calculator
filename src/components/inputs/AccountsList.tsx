// src/components/inputs/AccountsList.tsx
import { useId } from 'react';
import {
  Section,
  Select,
  CurrencyField,
  Toggle,
  Button,
  IconButton,
} from '../../ui';
import type { SelectOption } from '../../ui';
import { useStore } from '../../state/store';
import { selectAccounts } from '../../state/selectors';
import { formatUSD } from '../../utils/format';
import type { Account, AccountKind, AccountUiType, StreamOwner } from '../../types';

const ACCOUNT_TYPE_OPTIONS: SelectOption<AccountUiType>[] = [
  { value: 'taxable', label: 'Taxable brokerage' },
  { value: 'traditional_401k', label: 'Traditional 401(k)' },
  { value: 'roth_401k', label: 'Roth 401(k)' },
  { value: 'traditional_ira', label: 'Traditional IRA' },
  { value: 'roth_ira', label: 'Roth IRA' },
  { value: 'hsa', label: 'HSA' },
  { value: 'cash', label: 'Cash / savings' },
];

const OWNER_OPTIONS: SelectOption<StreamOwner>[] = [
  { value: 'P1', label: 'Person 1' },
  { value: 'P2', label: 'Person 2' },
  { value: 'joint', label: 'Joint' },
];

/** Map a UI account type to the engine tax bucket. HSA -> roth (tax-free). */
function accountKindOf(type: AccountUiType): AccountKind {
  switch (type) {
    case 'traditional_401k':
    case 'traditional_ira':
      return 'taxDeferred';
    case 'roth_401k':
    case 'roth_ira':
    case 'hsa':
      return 'roth';
    case 'taxable':
      return 'taxable';
    case 'cash':
      return 'cash';
  }
}

const BUCKET_LABELS: Record<AccountKind, string> = {
  taxDeferred: 'Tax-deferred',
  roth: 'Tax-free',
  taxable: 'Taxable',
  cash: 'Cash',
};

interface AccountRowProps {
  account: Account;
  update: (id: string, patch: Partial<Account>) => void;
  remove: (id: string) => void;
}

function AccountRow({ account, update, remove }: AccountRowProps): JSX.Element {
  const nameId = useId();

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4">
      <div className="flex items-end gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <label htmlFor={nameId} className="text-sm font-medium text-slate-700">
            Account name
          </label>
          <input
            id={nameId}
            type="text"
            value={account.name}
            onChange={(e) => update(account.id, { name: e.target.value })}
            className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          />
        </div>
        <IconButton
          aria-label={`Remove ${account.name}`}
          onClick={() => remove(account.id)}
        >
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 6l8 8M14 6l-8 8" strokeLinecap="round" />
          </svg>
        </IconButton>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Select<AccountUiType>
          label="Type"
          value={account.type}
          options={ACCOUNT_TYPE_OPTIONS}
          onChange={(type) => update(account.id, { type })}
        />
        <Select<StreamOwner>
          label="Owner"
          value={account.owner}
          options={OWNER_OPTIONS}
          onChange={(owner) => update(account.id, { owner })}
        />
        <CurrencyField
          label="Balance"
          value={account.balance}
          onChange={(v) => update(account.id, { balance: v })}
          min={0}
        />
        <CurrencyField
          label="Annual contribution"
          value={account.annualContribution}
          onChange={(v) => update(account.id, { annualContribution: v })}
          min={0}
          tooltip="Your own yearly contribution in today's dollars while still working."
        />
        <CurrencyField
          label="Employer match"
          value={account.employerMatch}
          onChange={(v) => update(account.id, { employerMatch: v })}
          min={0}
          tooltip="Additional employer contribution added on top each year while working."
        />
        <div className="flex items-end">
          <Toggle
            label="Contribute until retirement"
            checked={account.contributeUntilRetirement}
            onChange={(checked) =>
              update(account.id, { contributeUntilRetirement: checked })
            }
            className="w-full"
            tooltip="If off, this account never receives automatic contributions."
          />
        </div>
      </div>
    </div>
  );
}

function RunningTotals({ accounts }: { accounts: Account[] }): JSX.Element {
  const totalBalance = accounts.reduce((sum, a) => sum + a.balance, 0);
  const totalContributions = accounts.reduce(
    (sum, a) => sum + a.annualContribution + a.employerMatch,
    0
  );

  const byBucket: Record<AccountKind, number> = {
    taxDeferred: 0,
    roth: 0,
    taxable: 0,
    cash: 0,
  };
  for (const a of accounts) {
    byBucket[accountKindOf(a.type)] += a.balance;
  }
  const bucketKeys: AccountKind[] = ['taxDeferred', 'roth', 'taxable', 'cash'];

  return (
    <div className="mt-2 rounded-xl bg-slate-50 p-4">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-slate-600">Total balance</span>
        <span className="font-semibold tabular-nums text-slate-800">
          {formatUSD(totalBalance)}
        </span>
      </div>
      <div className="mt-1 flex items-center justify-between text-sm">
        <span className="font-medium text-slate-600">Annual contributions</span>
        <span className="font-semibold tabular-nums text-slate-800">
          {formatUSD(totalContributions)}
        </span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {bucketKeys.map((key) => (
          <div key={key} className="rounded-lg bg-white px-2 py-1.5 ring-1 ring-slate-200">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              {BUCKET_LABELS[key]}
            </div>
            <div className="text-xs font-semibold tabular-nums text-slate-700">
              {formatUSD(byBucket[key], { compact: true })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AccountsList(): JSX.Element {
  const accounts = useStore(selectAccounts);
  const addAccount = useStore((s) => s.addAccount);
  const updateAccount = useStore((s) => s.updateAccount);
  const removeAccount = useStore((s) => s.removeAccount);

  const totalBalance = accounts.reduce((sum, a) => sum + a.balance, 0);
  const summary = `${accounts.length} account${accounts.length === 1 ? '' : 's'} · ${formatUSD(
    totalBalance,
    { compact: true }
  )}`;

  return (
    <Section
      title="Accounts"
      summary={summary}
      description="Your savings and investment accounts."
    >
      <div className="space-y-3">
        {accounts.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
            No accounts yet. Add one to get started.
          </p>
        ) : (
          accounts.map((account) => (
            <AccountRow
              key={account.id}
              account={account}
              update={updateAccount}
              remove={removeAccount}
            />
          ))
        )}

        <Button variant="ghost" size="sm" onClick={() => addAccount()} className="w-full">
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M10 5v10M5 10h10" strokeLinecap="round" />
          </svg>
          Add account
        </Button>

        {accounts.length > 0 && <RunningTotals accounts={accounts} />}
      </div>
    </Section>
  );
}
