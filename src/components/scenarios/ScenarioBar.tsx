// src/components/scenarios/ScenarioBar.tsx
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../../state/store';
import {
  selectScenarioName,
  selectDirty,
  selectScenarios,
} from '../../state/selectors';
import { Button, Tooltip, Select } from '../../ui';
import type { SelectOption } from '../../ui';
import ScenarioCompareTable from './ScenarioCompareTable';

/**
 * Sticky-header control strip: inline-editable active-scenario name plus
 * Save / New / Compare actions and a loader for saved scenarios.
 * Reads and mutates the store directly; takes no props.
 */
export default function ScenarioBar(): JSX.Element {
  const scenarioName = useStore(selectScenarioName);
  const dirty = useStore(selectDirty);
  const scenarios = useStore(selectScenarios);
  const activeScenarioId = useStore((s) => s.activeScenarioId);

  const setScenarioName = useStore((s) => s.setScenarioName);
  const saveScenario = useStore((s) => s.saveScenario);
  const resetInputs = useStore((s) => s.resetInputs);
  const loadScenario = useStore((s) => s.loadScenario);

  const [compareOpen, setCompareOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(scenarioName);
  const inputRef = useRef<HTMLInputElement>(null);

  // Keep the local draft in sync when the store name changes externally
  // (e.g. loading a scenario or resetting) while not actively editing.
  useEffect(() => {
    if (!editing) setDraftName(scenarioName);
  }, [scenarioName, editing]);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  const commitName = (): void => {
    const trimmed = draftName.trim();
    if (trimmed.length > 0 && trimmed !== scenarioName) {
      setScenarioName(trimmed);
    } else {
      setDraftName(scenarioName);
    }
    setEditing(false);
  };

  const cancelEdit = (): void => {
    setDraftName(scenarioName);
    setEditing(false);
  };

  const canCompare = scenarios.length >= 2;

  const loadOptions: SelectOption<string>[] = [
    { value: '', label: scenarios.length > 0 ? 'Load scenario…' : 'No saved scenarios' },
    ...scenarios.map((s) => ({ value: s.id, label: s.name })),
  ];

  const handleLoad = (id: string): void => {
    if (id !== '') loadScenario(id);
  };

  const compareButton = (
    <Button
      variant="secondary"
      size="sm"
      onClick={() => setCompareOpen(true)}
      disabled={!canCompare}
      aria-haspopup="dialog"
    >
      Compare
    </Button>
  );

  return (
    <div className="flex flex-wrap items-center gap-2">
      {editing ? (
        <input
          ref={inputRef}
          type="text"
          value={draftName}
          aria-label="Scenario name"
          onChange={(e) => setDraftName(e.target.value)}
          onBlur={commitName}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commitName();
            else if (e.key === 'Escape') cancelEdit();
          }}
          className="h-8 w-44 rounded-lg border border-slate-300 px-2.5 text-sm font-semibold text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        />
      ) : (
        <button
          type="button"
          onClick={() => setEditing(true)}
          title="Click to rename"
          className="group inline-flex max-w-[14rem] items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold text-slate-800 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <span className="truncate">{scenarioName}</span>
          {dirty && (
            <span
              aria-label="unsaved changes"
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500"
            />
          )}
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            className="h-3.5 w-3.5 shrink-0 text-slate-400 opacity-0 transition-opacity group-hover:opacity-100"
            fill="currentColor"
          >
            <path d="M13.586 3.586a2 2 0 112.828 2.828l-8.5 8.5a1 1 0 01-.39.242l-3 1a1 1 0 01-1.265-1.265l1-3a1 1 0 01.242-.39l8.5-8.5z" />
          </svg>
        </button>
      )}

      {scenarios.length > 0 && (
        <Select<string>
          value={activeScenarioId ?? ''}
          options={loadOptions}
          onChange={handleLoad}
          className="w-44"
        />
      )}

      <Button variant="primary" size="sm" badge={dirty} onClick={saveScenario}>
        Save
      </Button>

      <Button variant="ghost" size="sm" onClick={resetInputs}>
        New
      </Button>

      {canCompare ? (
        compareButton
      ) : (
        <Tooltip content="Save at least 2 scenarios to compare">
          {compareButton}
        </Tooltip>
      )}

      {compareOpen && <ScenarioCompareTable onClose={() => setCompareOpen(false)} />}
    </div>
  );
}
