# react-time-tools

[![npm](https://img.shields.io/npm/v/react-time-tools.svg)](https://www.npmjs.com/package/react-time-tools)
[![downloads](https://img.shields.io/npm/dm/react-time-tools.svg)](https://www.npmjs.com/package/react-time-tools)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Drift-free, SSR-safe time hooks for React: countdowns, stopwatches, relative time, clocks
and time windows.

- **Accurate.** Every value is computed from the real clock, never by counting timer ticks.
  A tab that sat in the background for an hour shows the right time the moment it is
  visible again.
- **Safe to server-render.** No hydration mismatches in Next.js or Remix.
- **Quiet.** A component re-renders when its value changes, not on a fixed tick. A
  "3 hours ago" label renders once an hour.
- **Small.** 2.8 kB minified and gzipped for everything, tree-shakable, no dependencies.
  TypeScript types, ESM and CommonJS included.

```bash
npm install react-time-tools
```

Requires React 18 or newer.

## Which hook do I need?

| I want to…                                           | Use                                       |
| ---------------------------------------------------- | ----------------------------------------- |
| Count down a fixed length, with pause and reset      | [`useCountdown`](#usecountdown)           |
| Count down to a date (sale end, launch, deadline)    | [`useTimeUntil`](#usetimeuntil)           |
| Measure elapsed time, with laps                      | [`useStopwatch`](#usestopwatch)           |
| Show "5 minutes ago" / "in 2 hours" that stays fresh | [`useTimeAgo`](#usetimeago)               |
| Show the current time                                | [`useNow`](#usenow)                       |
| Know if it is currently within opening hours         | [`useTimeWindow`](#usetimewindow)         |
| Run a clock faster, slower or backwards              | [`useSimulatedClock`](#usesimulatedclock) |
| Call a function repeatedly                           | [`useInterval`](#useinterval)             |
| Call a function once after a delay                   | [`useTimeout`](#usetimeout)               |

Two pure helpers work outside React: [`formatTimeAgo`](#usetimeago) and
[`toTimeParts`](#totimeparts).

## Conventions

These hold for every hook, so you only need to learn them once.

- All durations are **milliseconds** and every such name ends in `Ms`.
- `parts` is a duration split for display:
  `{ days, hours, minutes, seconds, milliseconds }`.
- Dates are accepted as a `Date` or as epoch milliseconds. They are compared by value, so
  passing `new Date(...)` inline does not restart anything.
- Functions returned by a hook (`start`, `pause`, `setSpeed`, …) never change identity.
- Callbacks you pass in (`onEnd`, `onReach`, `callback`) can be inline arrow functions.
  The latest one is called, and changing it does not restart a timer.
- Values that depend on the current time are `null` during server rendering and hydration.
  See [Server rendering](#server-rendering).

## Hooks

### useCountdown

A pausable countdown of a given length: quiz timers, "resend code in 30 s", cooking timers.

```ts
function useCountdown(options: {
  durationMs: number;
  autoStart?: boolean; // default false
  intervalMs?: number; // default 1000
  onEnd?: () => void;
}): {
  remainingMs: number;
  parts: TimeParts;
  isRunning: boolean;
  isFinished: boolean;
  start: () => void;
  pause: () => void;
  reset: (durationMs?: number) => void;
};
```

```tsx
import { useCountdown } from "react-time-tools";

function QuizTimer({ onTimeUp }: { onTimeUp: () => void }) {
  const { parts, isRunning, start, pause, reset } = useCountdown({
    durationMs: 90_000,
    onEnd: onTimeUp,
  });

  return (
    <div>
      <p>
        {parts.minutes}:{String(parts.seconds).padStart(2, "0")}
      </p>
      <button onClick={isRunning ? pause : start}>{isRunning ? "Pause" : "Start"}</button>
      <button onClick={() => reset()}>Reset</button>
    </div>
  );
}
```

- `remainingMs` is rounded **up** to `intervalMs`, so a 10-second countdown shows
  10, 9, … 1, 0 and `onEnd` fires as it reaches 0.
- `start()` starts or resumes. It does nothing while running or once finished.
- `reset()` stops and returns to the full duration. To restart, call `reset(); start();`.
- `reset(durationMs)` uses a different length for the next run.
- Changing the `durationMs` option does not affect a countdown in progress. It applies on
  the next `reset()`.

### useTimeUntil

A countdown to a fixed moment. There is no pause, because a deadline cannot be paused.

```ts
function useTimeUntil(
  target: Date | number,
  options?: {
    intervalMs?: number; // default 1000
    onReach?: () => void;
  },
): {
  remainingMs: number | null;
  parts: TimeParts | null;
  isReached: boolean;
};
```

```tsx
import { useTimeUntil } from "react-time-tools";

function SaleBanner({ endsAt }: { endsAt: Date }) {
  const { parts, isReached } = useTimeUntil(endsAt);

  if (isReached) return <p>The sale has ended.</p>;
  if (!parts) return <p>Sale ends soon</p>; // server render and hydration
  return (
    <p>
      Ends in {parts.days}d {parts.hours}h {parts.minutes}m {parts.seconds}s
    </p>
  );
}
```

- `remainingMs` and `parts` are `null` during server rendering and hydration, and when
  `target` is not a valid date.
- `onReach` is called once when the time reaches `target` while the component is mounted.
  It is not called if `target` was already in the past. Changing `target` re-arms it.

### useStopwatch

Elapsed time with pause and laps.

```ts
function useStopwatch(options?: {
  autoStart?: boolean; // default false
  intervalMs?: number; // default 100
}): {
  elapsedMs: number;
  parts: TimeParts;
  laps: number[];
  isRunning: boolean;
  start: () => void;
  pause: () => void;
  reset: () => void;
  addLap: () => void;
};
```

```tsx
import { useStopwatch } from "react-time-tools";

function Stopwatch() {
  const { parts, laps, isRunning, start, pause, reset, addLap } = useStopwatch();

  return (
    <div>
      <p>
        {parts.minutes}:{String(parts.seconds).padStart(2, "0")}.
        {Math.floor(parts.milliseconds / 100)}
      </p>
      <button onClick={isRunning ? pause : start}>{isRunning ? "Pause" : "Start"}</button>
      <button onClick={addLap} disabled={!isRunning}>
        Lap
      </button>
      <button onClick={reset}>Reset</button>
      <ol>
        {laps.map((lapMs) => (
          <li key={lapMs}>{(lapMs / 1000).toFixed(2)} s</li>
        ))}
      </ol>
    </div>
  );
}
```

- `laps` holds the elapsed milliseconds at each `addLap()` call, counted from the start.
  `addLap()` reads the clock when called, so a lap is exact even between re-renders.
- `intervalMs` only controls how often the component re-renders. Use `1000` if you show
  whole seconds.

### useTimeAgo

Relative time text that updates itself.

```ts
function useTimeAgo(
  date: Date | number,
  options?: {
    locale?: string | string[]; // default: the runtime's locale
    numeric?: "auto" | "always"; // default "auto"
    style?: "long" | "short" | "narrow"; // default "long"
  },
): string | null;

function formatTimeAgo(
  date: Date | number,
  options?: TimeAgoOptions & { now?: Date | number },
): string | null;
```

```tsx
import { useTimeAgo } from "react-time-tools";

function Comment({ text, postedAt }: { text: string; postedAt: Date }) {
  const postedAgo = useTimeAgo(postedAt);

  return (
    <p>
      {text} <time dateTime={postedAt.toISOString()}>{postedAgo}</time>
    </p>
  );
}
```

- Works for past and future dates: `"5 minutes ago"`, `"in 2 hours"`.
- Text comes from `Intl.RelativeTimeFormat`, so every locale the browser knows works:
  `useTimeAgo(date, { locale: "de" })` gives `"vor 5 Minuten"`.
- `numeric: "auto"` uses words where the language has them (`"yesterday"`, `"now"`).
  `numeric: "always"` gives `"1 day ago"`.
- The unit is seconds below a minute, then minutes, hours, days (below 30 days), months
  and years. Counts are truncated: 90 seconds ago is `"1 minute ago"`.
- Returns `null` during server rendering and hydration, and for an invalid date. `null`
  renders as nothing in JSX.
- `formatTimeAgo` is the same formatting as a pure function, for use outside React or on
  the server.

### useNow

The current time.

```ts
function useNow(options?: {
  intervalMs?: number; // default 1000
}): Date | null;
```

```tsx
import { useNow } from "react-time-tools";

function Clock() {
  const now = useNow();
  return <time>{now ? now.toLocaleTimeString() : "--:--:--"}</time>;
}
```

- Updates are aligned to the interval: with the default, the value changes exactly when the
  second changes, and the `Date` has zero milliseconds.
- Formatting is left to `Intl.DateTimeFormat` or `toLocaleTimeString`.
- Returns `null` during server rendering and hydration.
- For a clock that shows minutes only, use `useNow({ intervalMs: 60_000 })` to re-render
  once a minute.

### useTimeWindow

Whether the current time of day is inside a daily window.

```ts
function useTimeWindow(options: {
  start: string; // "HH:mm", 24-hour, inclusive
  end: string; // "HH:mm", 24-hour, exclusive
  timeZone?: string; // IANA name; default: the user's local time zone
}): boolean | null;
```

```tsx
import { useTimeWindow } from "react-time-tools";

function SupportStatus() {
  const isOpen = useTimeWindow({
    start: "09:00",
    end: "18:00",
    timeZone: "Europe/Berlin",
  });

  if (isOpen === null) return null; // server render and hydration
  return <p>{isOpen ? "We are online" : "We are back at 09:00 CET"}</p>;
}
```

- A `start` later than `end` crosses midnight: `{ start: "22:00", end: "06:00" }`.
- Equal `start` and `end` is an empty window: always `false`.
- Times must be exactly `"HH:mm"` (`"09:00"`, not `"9:00"` or `"9am"`). A malformed time
  or unknown time zone throws a `RangeError`.
- Daylight-saving changes are handled: the window follows the wall clock of the time zone.
- For a range between two absolute dates, compare them with `useNow()`.

### useSimulatedClock

A clock that runs at a multiple of real time, for demos, simulations and timelines.

```ts
function useSimulatedClock(options?: {
  initialSpeed?: number; // default 1
  startAt?: Date | number; // default: the real current time
  intervalMs?: number; // default 1000, in real time
}): {
  time: Date | null;
  speed: number;
  setSpeed: (speed: number) => void;
};
```

```tsx
import { useSimulatedClock } from "react-time-tools";

function DemoClock() {
  const { time, speed, setSpeed } = useSimulatedClock({ initialSpeed: 60 });

  return (
    <div>
      <p>
        {time?.toLocaleTimeString() ?? "--:--:--"} at {speed}x
      </p>
      <button onClick={() => setSpeed(0)}>Pause</button>
      <button onClick={() => setSpeed(1)}>Real time</button>
      <button onClick={() => setSpeed(60)}>1 minute per second</button>
    </div>
  );
}
```

- Changing the speed never makes the time jump. It continues from the current simulated
  moment at the new rate.
- Speed `0` pauses. A negative speed runs backwards.
- `initialSpeed` and `startAt` are read once, on mount.
- `time` is `null` during server rendering and hydration, unless `startAt` is given.

### useInterval

```ts
function useInterval(callback: () => void, delayMs: number | null): void;
```

```tsx
import { useState } from "react";
import { useInterval } from "react-time-tools";

function Poller() {
  const [count, setCount] = useState(0);
  useInterval(() => setCount((c) => c + 1), 1000);
  return <p>Ticks: {count}</p>;
}
```

Pass `null` as `delayMs` to stop. Changing `delayMs` restarts the interval.

### useTimeout

```ts
function useTimeout(callback: () => void, delayMs: number | null): void;
```

```tsx
import { useTimeout } from "react-time-tools";

function Toast({ onClose }: { onClose: () => void }) {
  useTimeout(onClose, 5000);
  return <div role="status">Saved</div>;
}
```

Calls `callback` once, `delayMs` after mount. Pass `null` to cancel. Changing `delayMs`
restarts the wait.

### toTimeParts

```ts
function toTimeParts(ms: number): TimeParts;

toTimeParts(93_784_005);
// { days: 1, hours: 2, minutes: 3, seconds: 4, milliseconds: 5 }
```

Negative and non-finite input is treated as `0`.

## Server rendering

The server cannot know what time it will be when the browser hydrates the page, or which
time zone and locale the user has. Rendering a time on the server and a different one on
the client is the classic cause of React hydration errors.

These hooks avoid it with one rule: **a value that depends on the current time is `null`
during server rendering and hydration**, and becomes real immediately afterwards. This
applies to `useNow`, `useTimeAgo`, `useTimeWindow`, `useSimulatedClock` (without
`startAt`) and to `remainingMs` and `parts` of `useTimeUntil`. Render a placeholder for
`null`:

```tsx
"use client";
import { useNow } from "react-time-tools";

export function Clock() {
  const now = useNow();
  return <time>{now ? now.toLocaleTimeString() : "--:--:--"}</time>;
}
```

`useCountdown` and `useStopwatch` never return `null`: their first render is always the
full duration and zero.

In an app without server rendering, the real value is there from the first render. The
types still include `null`, so the same component works in both setups.

In the Next.js App Router, hooks run in Client Components: put `"use client"` at the top
of the file that calls them.

## How it stays accurate

Browsers delay timers in background tabs and stop them while a device sleeps. A countdown
that subtracts one second per tick falls behind by however long the timers were held back.

Here, a timer is only a reminder to look at the clock. A running countdown stores the
moment it will end and shows the distance to it. A stopwatch stores the moment it started.
When a timer fires late, the next value is still right. When the tab becomes visible again,
every hook re-reads the clock immediately.

## Compared with react-timer-hook

[`react-timer-hook`](https://www.npmjs.com/package/react-timer-hook) is the established
library for timers. Compared against version 4.0.9:

|                                  | react-time-tools | react-timer-hook |
| -------------------------------- | ---------------- | ---------------- |
| Countdown                        | Yes              | Yes              |
| Stopwatch                        | Yes              | Yes              |
| Stopwatch laps                   | Yes              | No               |
| Current time                     | Yes              | Yes              |
| Relative time ("5 minutes ago")  | Yes              | No               |
| Daily time windows, time zones   | Yes              | No               |
| Simulated clock                  | Yes              | No               |
| `useInterval`, `useTimeout`      | Yes              | No               |
| Module formats                   | ESM and CommonJS | UMD              |
| Supported React versions         | 18 and newer     | 16.8 and newer   |

If you only need a timer, a stopwatch and a clock, or you support React 16 or 17,
`react-timer-hook` is a good choice.

## Migrating from 0.x

Version 1.0 is a rewrite with breaking changes.

| 0.x                                     | 1.0                                                                       |
| --------------------------------------- | ------------------------------------------------------------------------- |
| `useCountdown(90)` (seconds)            | `useCountdown({ durationMs: 90_000 })`                                    |
| `{ minutes, seconds }` from countdown   | `parts.minutes`, `parts.seconds`                                          |
| `useCountdown(n, { onEnd })`            | `useCountdown({ durationMs, onEnd })`                                     |
| `useStopwatch().time`                   | `useStopwatch().parts`                                                    |
| `useCurrentTime().time`                 | `useNow()`                                                                |
| `useCurrentTime().formattedTime`        | `useNow()?.toLocaleTimeString()`                                          |
| `useTimeAgo(date)` → `"5 min ago"`      | `useTimeAgo(date)` → `"5 minutes ago"`, localized, `null` on the server   |
| `useTimeComparison({ start, end })`     | `useTimeWindow({ start, end })`; `"HH:mm"` strings only, `null` on server |
| `useTimeSpeed({ initialSpeed })`        | `useSimulatedClock({ initialSpeed })`                                     |
| `useTimeoutEffect(cb, ms)`              | `useTimeout(cb, ms)`                                                      |
| `useTimeScheduler({ intervalMs, task })`| `useInterval(task, intervalMs)`                                           |
| `useDebouncedTime(value, ms)`           | Removed. Use `useDebounce` from a general hooks library.                  |

React 17 is no longer supported.

## For AI coding agents

The package ships an `llms.txt` with the full API, one example per hook and the rules
above in a compact form: `node_modules/react-time-tools/llms.txt`. Every export also
carries JSDoc with an example in the bundled type definitions.

## License

MIT
