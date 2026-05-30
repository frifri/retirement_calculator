// src/state/useSimulationRunner.ts
// ============================================================================
// Headless hook that drives recomputation. It subscribes to `inputs`, debounces
// changes, and dispatches the heavy engine run to the Web Worker, writing the
// result back into the store. Hosting this in a render-null component keeps the
// `inputs` subscription (which fires on every keystroke) OUT of <App/> and the
// results tree, so editing a field no longer re-renders the whole UI.
// ============================================================================
import { useEffect, useRef } from 'react';
import { useStore } from './store';
import { selectInputs } from './selectors';
import { useDebouncedValue } from '../utils/debounce';
import { runSimulationAsync } from '../engine/simulationClient';

export function useSimulationRunner(): void {
  const inputs = useStore(selectInputs);
  const setResult = useStore((s) => s.setResult);
  const setComputing = useStore((s) => s.setComputing);
  const debounced = useDebouncedValue(inputs, 300);

  // Monotonic request id: only the latest dispatch may write its result. A
  // worker run can't be cancelled mid-flight, so a superseded edit's late reply
  // must be discarded rather than overwrite a newer result.
  const latest = useRef(0);

  useEffect(() => {
    const seq = ++latest.current;
    setComputing(true);
    runSimulationAsync(debounced)
      .then((result) => {
        if (seq === latest.current) setResult(result); // setResult also clears isComputing
      })
      .catch(() => {
        if (seq === latest.current) setComputing(false); // clear the overlay on failure
      });
  }, [debounced, setResult, setComputing]);
}
