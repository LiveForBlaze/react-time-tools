import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toTimeParts, type TimeParts } from "../core/timeParts";
import { ceilTo, checkInterval } from "../core/units";
import { startWakeups } from "../core/wakeups";
import { useLatest } from "../internal/useLatest";

export interface UseCountdownOptions {
  /**
   * Length of the countdown in milliseconds. Changing it does not affect a countdown in
   * progress; the new value is used by the next `reset()`.
   */
  durationMs: number;
  /** Start counting on mount. @default false */
  autoStart?: boolean;
  /**
   * Resolution in milliseconds. `remainingMs` is rounded up to it and the component
   * re-renders once per interval while running.
   * @default 1000
   */
  intervalMs?: number;
  /** Called once each time the countdown reaches zero. */
  onEnd?: () => void;
}

export interface UseCountdownResult {
  /** Milliseconds left, rounded up to `intervalMs`: a 10 s countdown shows 10, 9, … 1, 0. */
  remainingMs: number;
  /** `remainingMs` split into days, hours, minutes, seconds and milliseconds. */
  parts: TimeParts;
  /** `true` while counting down. */
  isRunning: boolean;
  /** `true` once the countdown has reached zero, until `reset()`. */
  isFinished: boolean;
  /** Starts or resumes. Does nothing while running or once finished. Stable identity. */
  start: () => void;
  /** Pauses, keeping the exact time left. Stable identity. */
  pause: () => void;
  /**
   * Stops and returns to the full duration, or to `durationMs` if given.
   * `reset(); start();` restarts. Stable identity.
   */
  reset: (durationMs?: number) => void;
}

const toDuration = (ms: number) => (Number.isFinite(ms) && ms > 0 ? ms : 0);

/**
 * A pausable countdown of a given length, such as a quiz timer or a "resend code" delay.
 *
 * While running, the time left is the distance to a fixed end moment on the real clock,
 * so it does not drift and stays correct after the tab was in the background. To count
 * down to a calendar date instead, use `useTimeUntil`.
 *
 * **SSR:** safe. The first render always shows the full duration.
 *
 * @example
 * ```tsx
 * function QuizTimer({ onTimeUp }: { onTimeUp: () => void }) {
 *   const { parts, isRunning, start, pause, reset } = useCountdown({
 *     durationMs: 90_000,
 *     onEnd: onTimeUp,
 *   });
 *   return (
 *     <div>
 *       <p>
 *         {parts.minutes}:{String(parts.seconds).padStart(2, "0")}
 *       </p>
 *       <button onClick={isRunning ? pause : start}>{isRunning ? "Pause" : "Start"}</button>
 *       <button onClick={() => reset()}>Reset</button>
 *     </div>
 *   );
 * }
 * ```
 *
 * @example Restart from a handler
 * ```tsx
 * const { remainingMs, isFinished, reset, start } = useCountdown({ durationMs: 30_000, autoStart: true });
 * const resend = () => { sendCode(); reset(); start(); };
 * ```
 */
export function useCountdown(options: UseCountdownOptions): UseCountdownResult {
  const durationMs = toDuration(options.durationMs);
  const intervalMs = checkInterval(options.intervalMs ?? 1000);
  const autoStart = options.autoStart ?? false;
  const latest = useLatest({ durationMs, intervalMs, onEnd: options.onEnd });

  const [remainingMs, setRemainingMs] = useState(() => ceilTo(durationMs, intervalMs));
  const [isRunning, setIsRunning] = useState(autoStart);
  // Bumped by start() so a pause-and-resume inside one batch still restarts the timer.
  const [runId, setRunId] = useState(0);

  // The exact timer state. It lives outside React state so that it never depends on when
  // React happens to render: `endAtMs` while running, `leftMs` while stopped.
  const timer = useRef<{ endAtMs: number | null; leftMs: number; isRunning: boolean }>({
    endAtMs: null,
    leftMs: durationMs,
    isRunning: autoStart,
  });

  useEffect(() => {
    const state = timer.current;
    if (!state.isRunning) return;
    // autoStart: the end moment is fixed here rather than during render, which must not
    // read the clock. A StrictMode re-run finds it already set.
    state.endAtMs ??= Date.now() + state.leftMs;

    const refresh = () => {
      if (state.endAtMs === null) return;
      const leftMs = Math.max(0, state.endAtMs - Date.now());
      setRemainingMs(ceilTo(leftMs, latest.current.intervalMs));
      if (leftMs > 0) return;

      state.endAtMs = null;
      state.leftMs = 0;
      state.isRunning = false;
      setIsRunning(false);
      latest.current.onEnd?.();
    };

    return startWakeups(() => {
      if (state.endAtMs === null) return null;
      const leftMs = state.endAtMs - Date.now();
      if (leftMs <= 0) return 0;
      // Wake when the rounded-up value drops: at the next multiple of intervalMs.
      return leftMs % latest.current.intervalMs || latest.current.intervalMs;
    }, refresh);
  }, [isRunning, runId, latest]);

  const start = useCallback(() => {
    const state = timer.current;
    if (state.isRunning || state.leftMs <= 0) return;
    state.isRunning = true;
    state.endAtMs = Date.now() + state.leftMs;
    setIsRunning(true);
    setRunId((id) => id + 1);
  }, []);

  const pause = useCallback(() => {
    const state = timer.current;
    if (!state.isRunning) return;
    if (state.endAtMs !== null) state.leftMs = Math.max(0, state.endAtMs - Date.now());
    state.endAtMs = null;
    state.isRunning = false;
    setIsRunning(false);
    setRemainingMs(ceilTo(state.leftMs, latest.current.intervalMs));
  }, [latest]);

  const reset = useCallback(
    (nextDurationMs?: number) => {
      const state = timer.current;
      state.leftMs = toDuration(nextDurationMs ?? latest.current.durationMs);
      state.endAtMs = null;
      state.isRunning = false;
      setIsRunning(false);
      setRemainingMs(ceilTo(state.leftMs, latest.current.intervalMs));
    },
    [latest],
  );

  const parts = useMemo(() => toTimeParts(remainingMs), [remainingMs]);
  return { remainingMs, parts, isRunning, isFinished: remainingMs === 0, start, pause, reset };
}
