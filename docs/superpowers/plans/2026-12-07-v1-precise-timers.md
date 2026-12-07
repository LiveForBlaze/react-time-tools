# react-time-tools v1.0 Implementation Plan

**Goal:** Ship v1.0 of `react-time-tools` as drift-free, SSR-safe time hooks, per
`docs/superpowers/specs/2026-12-07-v1-precise-timers-design.md`.

**Architecture:** Pure time math in `src/core/`, one internal `useSyncExternalStore`
hook (`useClockValue`) that owns the SSR contract and wake-up scheduling, and one thin
file per public hook in `src/hooks/`.

**Tech stack:** TypeScript 6, tsdown (ESM + CJS + types), Vitest 5 + jsdom +
`@testing-library/react`, ESLint 10 + typescript-eslint + `eslint-plugin-react-hooks`.

Every code task is test-first: write the failing test, watch it fail, implement, watch
it pass, commit.

---

- [x] **Task 1 — Tooling.** Rewrite `package.json` (exports, `sideEffects`, scripts,
  peer `react >=18`), add `tsdown.config.ts`, `vitest.config.ts`, `eslint.config.js`,
  update `tsconfig.json`, delete `vite.config.ts` and the old hooks.
  Verify: `npm run build`, `npm test`, `npm run lint`, `npm run typecheck` all run.
- [x] **Task 2 — `toTimeParts`** in `src/core/timeParts.ts`.
- [x] **Task 3 — `useInterval`, `useTimeout`** with `src/internal/useLatest.ts`.
  Regression: an inline callback under frequent re-renders does not reset the timer.
- [x] **Task 4 — Scheduling.** `src/core/wakeups.ts` (timeout chain, `visibilitychange`,
  delay clamp) and `src/internal/useClockValue.ts` (SSR contract, no redundant renders).
- [x] **Task 5 — `useNow`.**
- [x] **Task 6 — `useTimeUntil`.** `onReach` fires once, not for targets already past.
- [x] **Task 7 — `useCountdown`.** Regressions: correct after a clock jump plus
  `visibilitychange`; `onEnd` once under StrictMode; changing `onEnd` does not restart.
- [x] **Task 8 — `useStopwatch`.** Regressions: stable callback identities; `addLap`
  records the exact time.
- [x] **Task 9 — `formatTimeAgo`, `useTimeAgo`** in `src/core/timeAgo.ts`.
- [x] **Task 10 — `useTimeWindow`** in `src/core/timeWindow.ts`: overnight windows,
  time zones, strict `"HH:mm"`.
- [x] **Task 11 — `useSimulatedClock`.** Regression: `setSpeed` does not jump.
- [x] **Task 12 — SSR and hydration tests** across all clock hooks; `src/index.ts`
  exports; JSDoc with `@example` on every export.
- [x] **Task 13 — Docs.** README, `llms.txt`, `LICENSE`, `CHANGELOG.md`.
- [x] **Task 14 — CI.** `ci.yml` (lint, typecheck, tests on React 18 and 19, build,
  package checks), `publish.yml` (tag/version check, trusted publishing); delete
  `publish-to-npm.yml`.
- [x] **Task 15 — Final verification** against spec section 11: tests on React 18 and
  19, `publint`, `arethetypeswrong`, `npm pack` contents.
