# When Can We Retire?

A retirement Monte Carlo simulator for couples. Enter two people's ages,
accounts, income streams, spending, and market assumptions, and the app
projects thousands of market paths to answer: *can we retire — and when?*

All money is modeled in **real (today's) dollars**. The engine runs on the
main thread, debounced, and recomputes live as you edit.

## Quick start

```bash
npm install && npm run dev
```

Then open the printed local URL (default http://localhost:5173).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the Vite dev server with hot reload. |
| `npm run build` | Type-check (project references) and produce a production build in `dist/`. |
| `npm run preview` | Serve the production build locally. |
| `npm run typecheck` | Type-check without emitting. |
| `npm test` | Run the Vitest suite once. |
| `npm run test:watch` | Run Vitest in watch mode. |

## Tech stack

- **React 18.3** + **TypeScript** (strict, bundler resolution)
- **Vite 7** build tooling
- **Tailwind v4** via `@tailwindcss/vite`
- **Zustand v5** (with `persist`) for state
- **Recharts 3** for charts
- **Vitest** for engine unit tests

## Project structure

```
src/
  types.ts            Single source of truth for all domain + engine types
  engine/             Pure simulation: returns, tax, Monte Carlo, solver
  state/              Zustand store, selectors, defaults
  components/
    inputs/           Editable input sections (persons, accounts, income, …)
    results/          Headline card, charts, stats, year table
    scenarios/        Save / load / compare named scenarios
  ui/                 Presentational primitives (Card, fields, Button, …)
  utils/              Formatting, id generation, debounce hook
```

Your inputs and saved scenarios are persisted to `localStorage`
(key `retirement-simulator:v1`); simulation results are recomputed and never
stored.
