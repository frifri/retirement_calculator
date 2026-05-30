// @vitest-environment jsdom
// Smoke test: mount the full <App/> in jsdom and assert it renders real DOM
// without throwing or entering an infinite render loop.
//
// This guards against the "blank page on load" regression class — most notably a
// zustand v5 selector that returns a new reference on every call, which makes
// useSyncExternalStore re-render forever ("Maximum update depth exceeded") and
// blanks the page. The engine unit tests run in a `node` environment and cannot
// catch render-time failures, so this test renders the real component tree.
import { describe, it, expect } from 'vitest';
import React from 'react';

describe('App mount', () => {
  it('renders without crashing or looping', async () => {
    // recharts' ResponsiveContainer needs these; jsdom lacks them.
    (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver =
      (globalThis as unknown as { ResizeObserver?: unknown }).ResizeObserver ||
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    if (!window.matchMedia) {
      (window as unknown as { matchMedia: unknown }).matchMedia = () => ({
        matches: false,
        addEventListener() {},
        removeEventListener() {},
        addListener() {},
        removeListener() {},
      });
    }

    // Capture React's error logging (infinite-loop errors surface here, not as
    // a thrown value) so we can assert the tree stayed healthy.
    const errors: string[] = [];
    const origErr = console.error;
    console.error = (...args: unknown[]) => {
      errors.push(args.map((a) => (a instanceof Error ? a.stack ?? a.message : String(a))).join(' '));
    };

    const { createRoot } = await import('react-dom/client');
    const { act } = await import('react');
    const App = (await import('./App')).default;

    const root = document.createElement('div');
    root.id = 'root';
    document.body.appendChild(root);

    let thrown: unknown = null;
    try {
      const r = createRoot(root);
      await (act as (cb: () => Promise<void>) => Promise<void>)(async () => {
        r.render(React.createElement(App));
      });
      // Flush the rAF-deferred compute + passive effects.
      await (act as (cb: () => Promise<void>) => Promise<void>)(async () => {
        await new Promise((res) => setTimeout(res, 50));
      });
    } catch (e) {
      thrown = e;
    } finally {
      console.error = origErr;
    }

    const html = root.innerHTML;
    const loopErr = errors.find((e) => /Maximum update depth/.test(e));

    expect(thrown).toBeNull();
    expect(loopErr, 'infinite render loop detected').toBeUndefined();
    expect(html.length).toBeGreaterThan(100);
    expect(html).toContain('When Can We Retire?');
  });
});
