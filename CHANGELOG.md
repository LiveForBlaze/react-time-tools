# Changelog

## 1.0.0

A rewrite focused on accurate, server-render-safe timers. Every hook's API changed; see
[Migrating from 0.x](README.md#migrating-from-0x).

### Added

- `useTimeUntil`: countdown to a date.
- `useInterval`. It was documented in 0.x but never exported.
- `formatTimeAgo` and `toTimeParts` as pure functions.
- TypeScript declarations. 0.x pointed to a declaration file that was not published.
- ESM and CommonJS builds with an `exports` map, replacing the UMD build.
- `llms.txt` and JSDoc with examples on every export.
- A test suite, run against React 18 and 19.

### Changed

- All durations are milliseconds and all options are objects.
- Values that depend on the current time are `null` during server rendering and hydration.
- `useCurrentTime` is now `useNow`, `useTimeComparison` is `useTimeWindow`, `useTimeSpeed`
  is `useSimulatedClock`, and `useTimeoutEffect` is `useTimeout`.
- `useTimeAgo` uses `Intl.RelativeTimeFormat`: localized, with future dates.
- `useTimeWindow` accepts `"HH:mm"` strings only and supports time zones.
- React 18 is the minimum version.

### Fixed

- `useCountdown` counted timer ticks and ran slow in background tabs.
- `useCountdown` called `onEnd` twice under StrictMode.
- `useStopwatch` re-created `start` and `addLap` on every tick, and `addLap` recorded the
  last rendered time instead of the current one.
- `useTimeSpeed` snapped back to the real time when the speed changed.
- `useTimeScheduler` never fired when the component re-rendered more often than the
  interval and the task was an inline function.
- `useTimeComparison` was wrong for windows crossing midnight and always `false` on the
  first render.
- `useCurrentTime` caused hydration mismatches.
- `useTimeAgo` restarted its timer on every render when given an inline `Date`.

### Removed

- `useDebouncedTime` and `useTimeScheduler`.
