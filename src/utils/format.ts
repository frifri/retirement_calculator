// src/utils/format.ts
import type { Rate } from '../types';

/** $1,234,567 (default) or $1.2M (compact). maximumFractionDigits 0. */
export function formatUSD(v: number, opts?: { compact?: boolean }): string {
  if (!Number.isFinite(v)) return '$0';
  const sign = v < 0 ? '-' : '';
  const abs = Math.abs(v);
  if (opts?.compact) {
    return `${sign}$${formatCompact(abs)}`;
  }
  return `${sign}$${Math.round(abs).toLocaleString('en-US', {
    maximumFractionDigits: 0,
  })}`;
}

/** Compact number WITHOUT currency symbol: 1234567 -> "1.2M", 640000 -> "640k". */
export function formatCompact(v: number): string {
  if (!Number.isFinite(v)) return '0';
  const sign = v < 0 ? '-' : '';
  const abs = Math.abs(v);

  const trim = (n: number): string => {
    // Up to 1 decimal place, drop a trailing ".0".
    const s = n.toFixed(1);
    return s.endsWith('.0') ? s.slice(0, -2) : s;
  };

  if (abs >= 1_000_000_000) return `${sign}${trim(abs / 1_000_000_000)}B`;
  if (abs >= 1_000_000) return `${sign}${trim(abs / 1_000_000)}M`;
  if (abs >= 1_000) return `${sign}${trim(abs / 1_000)}k`;
  return `${sign}${Math.round(abs).toLocaleString('en-US', {
    maximumFractionDigits: 0,
  })}`;
}

/** Decimal rate to percent string: 0.0725 -> "7.3%" (digits default 1). */
export function formatPercent(rate: Rate, digits = 1): string {
  const value = Number.isFinite(rate) ? rate * 100 : 0;
  return `${value.toFixed(digits)}%`;
}

/** Whole-number probability percent: 0.871 -> "87%". */
export function formatProbability(rate: Rate): string {
  const value = Number.isFinite(rate) ? rate * 100 : 0;
  return `${Math.round(value)}%`;
}

/** 12 -> "12 yrs". */
export function formatYears(n: number): string {
  return `${Math.round(Number.isFinite(n) ? n : 0)} yrs`;
}

/** Calendar year passthrough as string: 2032 -> "2032". */
export function formatYear(year: number): string {
  return String(Math.round(Number.isFinite(year) ? year : 0));
}
