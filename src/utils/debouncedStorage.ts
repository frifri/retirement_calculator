// src/utils/debouncedStorage.ts
// ============================================================================
// A debounced localStorage adapter for zustand's persist middleware.
//
// zustand's persist writes the full partialized state on EVERY store `set` —
// every keystroke, every slider tick, plus setComputing/setResult around each
// recompute. Each write is a synchronous JSON.stringify + localStorage.setItem
// that grows with the number of saved scenarios. Debouncing coalesces those
// bursts into a single trailing write, and we flush on pagehide/visibilitychange
// so the last edit is never lost when the tab closes.
// ============================================================================
import type { StateStorage } from 'zustand/middleware';

/** Build a StateStorage that defers writes to localStorage by `delayMs`. */
export function createDebouncedLocalStorage(delayMs = 500): StateStorage {
  let pendingKey: string | null = null;
  let pendingValue: string | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const flush = (): void => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (pendingKey !== null && pendingValue !== null) {
      try {
        localStorage.setItem(pendingKey, pendingValue);
      } catch {
        // Quota or unavailable storage: drop silently, same as a raw setItem.
      }
      pendingKey = null;
      pendingValue = null;
    }
  };

  // Persist any queued write before the page is hidden or unloaded. pagehide
  // covers unload/bfcache; visibilitychange (a DOCUMENT event — must be bound to
  // `document`, not `window`) covers tab-switch / mobile backgrounding, where
  // pagehide does not fire.
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', flush);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flush();
    });
  }

  return {
    getItem: (name: string): string | null => {
      // Reflect a queued write so reads stay consistent before it lands.
      if (pendingKey === name && pendingValue !== null) return pendingValue;
      try {
        return localStorage.getItem(name);
      } catch {
        return null;
      }
    },
    setItem: (name: string, value: string): void => {
      pendingKey = name;
      pendingValue = value;
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(flush, delayMs);
    },
    removeItem: (name: string): void => {
      if (pendingKey === name) {
        pendingKey = null;
        pendingValue = null;
      }
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      try {
        localStorage.removeItem(name);
      } catch {
        // ignore
      }
    },
  };
}
