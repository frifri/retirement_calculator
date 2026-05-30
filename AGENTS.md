# AGENTS.md — Retirement Simulator

> Living document tracking **what we're building**, **the decisions made**, and **where we are**.
> Update the *Status* section as work progresses.

---

## 1. Goal

Build a tool that lets **Francis and his wife** simulate **when they can retire** — i.e. the
earliest age at which they can stop working and have a high probability of not running out of
money for the rest of their lives. It must have a **UI** (no spreadsheets, no command line for
the end user).

The headline question the app answers: **"When can we retire?"**

## 2. Requirements (confirmed with the user)

- **Region / currency:** United States, **USD**. US-flavored presets (Social Security, 401(k)/IRA,
  Roth, RMDs). All inputs remain editable in the app.
- **Capabilities (all four requested):**
  1. **Monte Carlo projections** — thousands of market scenarios → *success probability*, not a
     single deterministic line. Captures sequence-of-returns risk.
  2. **Extra income streams** — Social Security, pensions, rental, part-time, inheritance; each
     with its own owner, start age/year, amount, and inflation-adjustment flag.
  3. **Scenario comparison** — save multiple what-if scenarios (e.g. retire at 60 vs 65, save more)
     and compare side by side.
  4. **One-off / lumpy expenses** — home purchase, college, healthcare, a dream trip — at specific
     years.
- **A couple, not an individual:** two people (P1 = user, P2 = wife), each with their own age,
  retirement age, life expectancy, and income timing.

## 3. Key design decisions

- **Tech stack:** React 18 + Vite + TypeScript (strict) + Tailwind CSS + Recharts + Zustand
  (state, persisted to `localStorage`). Runs **entirely in the browser** — no backend, no account,
  data stays local.
- **Headline feature:** an **earliest-retirement-age solver** that sweeps candidate retirement
  ages and returns the earliest age meeting a target success probability (default 90%). This is the
  primary answer surfaced in the UI.
- **Modeling in REAL (today's) dollars** by default to avoid the classic inflation double-count
  bug. Expected return is a *real* return; spending is held constant in real terms; inflation only
  erodes income streams flagged as non-COLA.
- **Accounts modeled by tax bucket:** tax-deferred (401k/IRA), Roth, taxable, cash — with a
  configurable withdrawal order and **simplified, transparent taxes** (a single editable effective
  tax rate, not full bracket modeling). RMDs from tax-deferred starting age 73.
- **Computation on the main thread**, debounced (1000-trial Monte Carlo is fast) — no web worker,
  for simplicity and reliability.
- **Seeded PRNG** so Monte Carlo results are reproducible in the UI.

## 4. Architecture / file map (target)

```
retirement-simulator/
  package.json, tsconfig*.json, vite.config.ts, tailwind.config.js, postcss.config.js, index.html
  README.md
  AGENTS.md                      ← this file
  src/
    main.tsx, App.tsx, index.css
    types.ts                     ← shared type contract (single source of truth)
    engine/                      ← pure TS math (no React): simulation, montecarlo, solver, tax, returns
    state/                       ← Zustand store + US default example data
    components/
      inputs/                    ← People, Accounts, Market, Spending, Income streams, One-off expenses
      results/                   ← Headline card, portfolio chart, success gauge, income/expense, histogram
      scenarios/                 ← scenario bar + side-by-side compare
    ui/                          ← presentational primitives (Card, Section, NumberField, Slider, Stat, …)
    utils/                       ← formatting (USD, percent)
```

## 5. How it's being built — subagent workflow

Built by a **team of subagents** orchestrated as a 7-phase workflow:

1. **Design** (parallel ×3) — financial-model spec, UX spec, architecture spec.
2. **Synthesize** — merge into one authoritative *Build Contract* + final `types.ts`.
3. **Scaffold** — create project, configs, shared types, UI primitives, formatters.
4. **Build** (parallel ×5) — engine, state/defaults, input components, results/charts, scenarios.
5. **Integrate** — wire `App.tsx`, `npm install`, `npm run build`, fix all errors.
6. **Review** (parallel ×2) — adversarial engine-math correctness review + full-app code review.
7. **Fix** — apply review findings, re-verify the build.

## 6. Status

| Date (2026) | Status |
|-------------|--------|
| May 29 | Requirements confirmed (US/USD, all 4 capabilities). Workflow launched (run `wf_d023b752-c7c`). Project dir + this AGENTS.md created. |
| May 29 | ✅ Workflow complete (14 agents). App built & verified. Review caught/fixed real bugs (RMD money-loss, success-prob inconsistency, 21s→1.5s solver perf). |
| May 29 | 🐛 Fixed Success-probability gauge rendering. (1) `arcPath` large-arc-flag was `toFrac-fromFrac>0.5?1:0` → forced SVG onto the *major* arc of a different circle whenever a span exceeded 90° (any success prob >50%, and the risk zone), ballooning the colored arc up/out of the gauge. A 180° gauge never needs the major arc → hardcoded `0`. (2) Gauge color zones used a hardcoded amber start of 0.6, disagreeing with `statusFor` (caution = `target − CAUTION_BAND`); lifted `CAUTION_BAND` into `constants.ts` and derive `amberStart` from it. (3) Added missing `strokeLinecap="round"` on amber zone. Verified via W3C arc math + adversarial audit workflow; build clean, 14/14 tests pass. |

**Current state:** 🟢 Built & verified — working app, ready to use.

**Verification done:**
- [x] `npm install` (186 pkgs, 0 vuln) + `npm run build` clean (`tsc -b && vite build`, exit 0).
- [x] `npm test` → 13/13 pass (~1.1s).
- [x] `npm run dev` serves HTTP 200, title "When Can We Retire?".
- [x] Smoke test of default couple: monotonic, sensible solver sweep; earliest 90%-success joint retirement = 2037 (ages 56/54); compute ~1.5s.

**Known / deferred (non-blocking):**
- Recharts makes the JS bundle ~620 kB (gzip ~186 kB) → non-fatal Vite chunk-size warning. Can code-split later.
- Engine runs on the main thread (~1.5s with defaults). Fine; a Web Worker was deliberately deferred (review judged out of scope).
- Taxes are a simplified single effective rate (by design — transparent & editable), not full IRS brackets.

**Possible next enhancements (not requested yet):**
- [ ] Move compute to a Web Worker so the UI never hitches.
- [ ] Per-person (staggered) retirement solving in addition to joint.
- [ ] Export/print a one-page plan summary; CSV export of the year-by-year table.
- [ ] Stock/bond allocation glide path instead of a single blended return.

## 7. How to run (once built)

```bash
cd /Users/frifri/Documents/dev/retirement-simulator
npm install
npm run dev      # open the printed localhost URL
```
