// src/engine/display.ts
// ============================================================================
// REAL -> NOMINAL conversion for DISPLAY ONLY.
// The engine works entirely in real dollars; this is the only sanctioned place
// inflation is applied to a portfolio figure, and only for presentation.
// ============================================================================
import type { Rate, USD } from '../types';

/**
 * Convert a REAL (today's-dollar) value to NOMINAL dollars `t` years out:
 *   nominal = real * (1 + inflationRate)^t
 * For display only — never feed the result back into the simulation.
 */
export function toNominal(realValue: USD, t: number, inflationRate: Rate): USD {
  if (!Number.isFinite(realValue)) return 0;
  const years = Number.isFinite(t) ? t : 0;
  return realValue * Math.pow(1 + inflationRate, years);
}
