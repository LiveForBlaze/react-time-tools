import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toTimeParts, type TimeParts } from "../core/timeParts";
import { checkInterval } from "../core/units";
import { startWakeups } from "../core/wakeups";
import { useLatest } from "../internal/useLatest";

export interface UseStopwatchOptions {
  /** Start measuring on mount. @default false */
  autoStart?: boolean;
  /**
   * How often the component re-renders while running, in milliseconds. Use `1000` if you
   * only show whole seconds.
   * @default 100
   */
  intervalMs?: number;
}

export interface UseStopwatchResult {
  /** Milliseconds measured so far, as of the last update. */
  elapsedMs: number;
  /** `elapsedMs` split into days, hours, minutes, seconds and milliseconds. */
  parts: TimeParts;
  /** Elapsed milliseconds at each `addLap()` call, counted from the start. */
  laps: number[];
  /** `true` while measuring. */
  isRunning: boolean;
  /** Starts or resumes. Does nothing while running. Stable identity. */
  start: () => void;
  /** Pauses, keeping the exact elapsed time. Stable identity. */
  pause: () => void;
  /** Stops and clears the elapsed time and laps. Stable identity. */
  reset: () => void;
  /** Records the exact elapsed time at the moment of the call. Stable identity. */
  addLap: () => void;
}

/**
 * A stopwatch with pause and laps.
 *
 * Elapsed time is measured on the real clock between start and now, so it does not drift
 * and stays correct after the tab was in the background. `addLap` reads the clock at the
 * moment it is called, not the value from the last render.
 *
 * **SSR:** safe. The first render always shows zero.
 *
 * @example
 * ```tsx
 * function Stopwatch() {
 *   const { parts, laps, isRunning, start, pause, reset, addLap } = useStopwatch();
 *   return (
 *     <div>
 *       <p>
 *         {parts.minutes}:{String(parts.seconds).padStart(2, "0")}.
 *         {Math.floor(parts.milliseconds / 100)}
 *       </p>
 *       <button onClick={isRunning ? pause : start}>{isRunning ? "Pause" : "Start"}</button>
 *       <button onClick={addLap} disabled={!isRunning}>Lap</button>
 *       <button onClick={reset}>Reset</button>
 *       <ol>
 *         {laps.map((lapMs) => (
 *           <li key={lapMs}>{(lapMs / 1000).toFixed(2)} s</li>
 *         ))}
 *       </ol>
 *     </div>
 *   );
 * }
 * ```
 */
export function useStopwatch(options: UseStopwatchOptions = {}): UseStopwatchResult {
  const intervalMs = checkInterval(options.intervalMs ?? 100);
  const autoStart = options.autoStart ?? false;
  const latestIntervalMs = useLatest(intervalMs);

  const [elapsedMs, setElapsedMs] = useState(0);
  const [isRunning, setIsRunning] = useState(autoStart);
  const [laps, setLaps] = useState<number[]>([]);
  // Bumped by start() so a pause-and-resume inside one batch still restarts the timer.
  const [runId, setRunId] = useState(0);

  // The exact timer state, outside React state so it never depends on render timing:
  // time banked by earlier runs, plus the moment the current run started.
  const timer = useRef<{ bankedMs: number; startedAtMs: number | null; isRunning: boolean }>({
    bankedMs: 0,
    startedAtMs: null,
    isRunning: autoStart,
  });

  const readElapsedMs = useCallback(() => {
    const { bankedMs, startedAtMs } = timer.current;
    return bankedMs + (startedAtMs === null ? 0 : Date.now() - startedAtMs);
  }, []);

  useEffect(() => {
    const state = timer.current;
    if (!state.isRunning) return;
    // autoStart: the start moment is fixed here rather than during render, which must not
    // read the clock. A StrictMode re-run finds it already set.
    state.startedAtMs ??= Date.now();

    return startWakeups(
      // Wake on multiples of the interval in elapsed time, so the display steps evenly.
      () => latestIntervalMs.current - (readElapsedMs() % latestIntervalMs.current),
      () => setElapsedMs(readElapsedMs()),
    );
  }, [isRunning, runId, latestIntervalMs, readElapsedMs]);

  const start = useCallback(() => {
    const state = timer.current;
    if (state.isRunning) return;
    state.isRunning = true;
    state.startedAtMs = Date.now();
    setIsRunning(true);
    setRunId((id) => id + 1);
  }, []);

  const pause = useCallback(() => {
    const state = timer.current;
    if (!state.isRunning) return;
    state.bankedMs = readElapsedMs();
    state.startedAtMs = null;
    state.isRunning = false;
    setIsRunning(false);
    setElapsedMs(state.bankedMs);
  }, [readElapsedMs]);

  const reset = useCallback(() => {
    const state = timer.current;
    state.bankedMs = 0;
    state.startedAtMs = null;
    state.isRunning = false;
    setIsRunning(false);
    setElapsedMs(0);
    setLaps([]);
  }, []);

  const addLap = useCallback(() => {
    const lapMs = readElapsedMs();
    setLaps((previous) => [...previous, lapMs]);
    setElapsedMs(lapMs);
  }, [readElapsedMs]);

  const parts = useMemo(() => toTimeParts(elapsedMs), [elapsedMs]);
  return { elapsedMs, parts, laps, isRunning, start, pause, reset, addLap };
}
