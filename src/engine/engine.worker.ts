// src/engine/engine.worker.ts
// ============================================================================
// Dedicated Web Worker that runs the (pure, synchronous) engine OFF the main
// thread. The full runSimulation pass is ~6M+ step-year evaluations for the
// default scenario; running it here keeps the UI thread free to paint, scroll,
// and accept input while a recompute is in flight.
//
// Protocol: the main thread posts { id, inputs, config } and we reply with
// { id, result } (or { id, error }). The `id` lets the caller discard stale
// replies from superseded edits — a worker run cannot be interrupted, so the
// caller must ignore late results rather than cancel them.
//
// Determinism is preserved across the thread boundary: the only randomness is
// the seeded mulberry32 PRNG driven by inputs.market.seed (returns.ts), so the
// same inputs yield bit-identical results regardless of which thread runs them.
// ============================================================================
import { runSimulation } from './simulate';
import type { EngineConfig, RetirementInputs, SimulationResult } from '../types';

interface EngineRequest {
  id: number;
  inputs: RetirementInputs;
  config?: Partial<EngineConfig>;
}

// `self` is typed as a DOM Window under our tsconfig lib (DOM), not a worker
// scope, so narrow it to the minimal shape we use rather than pulling in the
// conflicting "webworker" lib.
const ctx = self as unknown as {
  onmessage: ((e: MessageEvent<EngineRequest>) => void) | null;
  postMessage: (message: unknown) => void;
};

ctx.onmessage = (e: MessageEvent<EngineRequest>) => {
  const { id, inputs, config } = e.data;
  try {
    const result: SimulationResult = runSimulation(inputs, config);
    ctx.postMessage({ id, result });
  } catch (err) {
    ctx.postMessage({ id, error: err instanceof Error ? err.message : String(err) });
  }
};
