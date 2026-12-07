import { useCallback, useMemo, useState } from "react";
import { createClockStore } from "../core/clockStore";
import { createSimulatedClock } from "../core/simulatedClock";
import { checkInterval, toMs } from "../core/units";
import { useClockStore } from "../internal/useClockStore";

export interface UseSimulatedClockOptions {
  /**
   * Speed multiplier at mount: `2` is twice as fast as real time, `0` is paused, negative
   * runs backwards. Read once; change it later with `setSpeed`.
   * @default 1
   */
  initialSpeed?: number;
  /** Simulated time at mount. Read once. Defaults to the real current time. */
  startAt?: Date | number;
  /**
   * How often the component re-renders, in real milliseconds. At high speeds lower this
   * for smoother motion.
   * @default 1000
   */
  intervalMs?: number;
}

export interface UseSimulatedClockResult {
  /**
   * The simulated time. `null` during server rendering and hydration unless `startAt`
   * was given, and `null` if `startAt` is not a valid date.
   */
  time: Date | null;
  /** The current speed multiplier. */
  speed: number;
  /** Changes the speed. The simulated time continues from where it is. Stable identity. */
  setSpeed: (speed: number) => void;
}

function checkSpeed(speed: number): number {
  if (!Number.isFinite(speed)) {
    throw new RangeError(`react-time-tools: speed must be a finite number, got ${speed}`);
  }
  return speed;
}

/**
 * A clock that runs faster, slower or backwards relative to real time. Useful for demos,
 * simulations, games and replaying a timeline.
 *
 * Changing the speed never makes the time jump: it continues from the current simulated
 * moment at the new rate.
 *
 * **SSR:** `time` is `null` during server rendering and hydration, unless `startAt` is
 * given, in which case it is `startAt`.
 *
 * @example
 * ```tsx
 * function DemoClock() {
 *   const { time, speed, setSpeed } = useSimulatedClock({ initialSpeed: 60 });
 *   return (
 *     <div>
 *       <p>{time?.toLocaleTimeString() ?? "--:--:--"} at {speed}x</p>
 *       <button onClick={() => setSpeed(0)}>Pause</button>
 *       <button onClick={() => setSpeed(1)}>Real time</button>
 *       <button onClick={() => setSpeed(60)}>1 minute per second</button>
 *     </div>
 *   );
 * }
 * ```
 */
export function useSimulatedClock(
  options: UseSimulatedClockOptions = {},
): UseSimulatedClockResult {
  const intervalMs = checkInterval(options.intervalMs ?? 1000);
  const [{ clock, startAtMs }] = useState(() => {
    const startAtMs = options.startAt === undefined ? undefined : toMs(options.startAt);
    return {
      startAtMs,
      clock: createSimulatedClock(startAtMs, checkSpeed(options.initialSpeed ?? 1)),
    };
  });
  const [speed, setSpeedState] = useState(options.initialSpeed ?? 1);
  const isValid = startAtMs === undefined || Number.isFinite(startAtMs);

  const store = useMemo(
    () =>
      createClockStore<number | null>(
        (nowMs) => (isValid ? Math.floor(clock.read(nowMs)) : null),
        // A paused clock has nothing new to show.
        () => (isValid && speed !== 0 ? intervalMs : null),
      ),
    [clock, isValid, speed, intervalMs],
  );
  // With an explicit startAt the first value is known without a real clock.
  const timeMs = useClockStore(store, isValid ? (startAtMs ?? null) : null);

  const setSpeed = useCallback(
    (nextSpeed: number) => {
      clock.setSpeed(checkSpeed(nextSpeed), Date.now());
      setSpeedState(nextSpeed);
    },
    [clock],
  );

  const time = useMemo(() => (timeMs === null ? null : new Date(timeMs)), [timeMs]);
  return { time, speed, setSpeed };
}
