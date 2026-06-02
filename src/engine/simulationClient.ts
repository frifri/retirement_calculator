// src/engine/simulationClient.ts
// ============================================================================
// Main-thread client for the engine Web Worker. Owns a single worker instance
// and exposes a promise-based runSimulationAsync(). If Workers are unavailable
// (jsdom/test/SSR or an old browser) or the worker fails to load at runtime, it
// transparently falls back to running runSimulation synchronously on the main
// thread — so behavior is identical everywhere, just without the off-thread
// responsiveness win where workers don't exist.
// ============================================================================
import { runSimulation } from './simulate';
import type { EngineConfig, RetirementInputs, SimulationResult } from '../types';

interface WorkerReply {
  id: number;
  result?: SimulationResult;
  error?: string;
}

interface Pending {
  resolve: (result: SimulationResult) => void;
  reject: (error: unknown) => void;
}

let worker: Worker | null = null;
let workerUnavailable = false;
let nextId = 1;
const pending = new Map<number, Pending>();

/** Lazily create the singleton worker; returns null if workers can't be used. */
function getWorker(): Worker | null {
  if (workerUnavailable) return null;
  if (worker) return worker;
  if (typeof Worker === 'undefined') {
    workerUnavailable = true;
    return null;
  }
  try {
    const w = new Worker(new URL('./engine.worker.ts', import.meta.url), {
      type: 'module',
    });
    w.onmessage = (e: MessageEvent<WorkerReply>) => {
      const { id, result, error } = e.data;
      const p = pending.get(id);
      if (!p) return;
      pending.delete(id);
      if (error !== undefined) p.reject(new Error(error));
      else if (result !== undefined) p.resolve(result);
      // Defensive: a reply with neither field would otherwise leave the promise
      // unsettled forever (stuck spinner). Never happens with our own worker.
      else p.reject(new Error('engine worker: malformed reply'));
    };
    w.onerror = () => {
      // The worker failed to load/run. Disable it and reject everything still
      // pending so callers can fall back to the synchronous path next time.
      workerUnavailable = true;
      worker = null;
      const inflight = [...pending.values()];
      pending.clear();
      for (const p of inflight) p.reject(new Error('engine worker error'));
    };
    worker = w;
    return w;
  } catch {
    workerUnavailable = true;
    return null;
  }
}

/**
 * Run the engine off the main thread (when possible) and resolve with the
 * assembled SimulationResult. Requests are processed by the worker in order;
 * use the returned promise plus your own "is this still the latest request?"
 * check to discard stale results from rapid edits.
 */
export function runSimulationAsync(
  inputs: RetirementInputs,
  config?: Partial<EngineConfig>,
): Promise<SimulationResult> {
  const w = getWorker();
  if (!w) {
    // No worker: run synchronously, but keep the async contract. (Only hit in
    // environments without Worker support — real browsers use the worker.)
    return Promise.resolve().then(() => runSimulation(inputs, config));
  }
  const id = nextId++;
  return new Promise<SimulationResult>((resolve, reject) => {
    pending.set(id, { resolve, reject });
    try {
      w.postMessage({ id, inputs, config });
    } catch (err) {
      pending.delete(id);
      // Posting failed (e.g. non-cloneable payload): fall back to sync once.
      resolve(runSimulation(inputs, config));
      void err;
    }
  }).catch((err) => {
    // If the worker died (onerror disabled it), recompute synchronously so the
    // result still renders — otherwise a worker-load failure would leave the UI
    // stuck on placeholders. A genuine engine exception (worker still healthy)
    // is rethrown so the caller can surface it.
    if (workerUnavailable) return runSimulation(inputs, config);
    throw err;
  });
}
