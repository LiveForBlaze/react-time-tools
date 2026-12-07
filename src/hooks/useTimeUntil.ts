import { useEffect, useMemo, useRef } from "react";
import { createClockStore } from "../core/clockStore";
import { toTimeParts, type TimeParts } from "../core/timeParts";
import { ceilTo, checkInterval, toMs } from "../core/units";
import { useClockStore } from "../internal/useClockStore";
import { useLatest } from "../internal/useLatest";

export interface UseTimeUntilOptions {
  /**
   * Resolution of the countdown in milliseconds. `remainingMs` is rounded up to it and the
   * component re-renders once per interval.
   * @default 1000
   */
  intervalMs?: number;
  /**
   * Called once when the current time reaches `target` while the component is mounted.
   * Not called if `target` was already in the past. Changing `target` re-arms it.
   */
  onReach?: () => void;
}

export interface UseTimeUntilResult {
  /**
   * Milliseconds left, rounded up to `intervalMs`, never below `0`.
   * `null` during server rendering and hydration, or if `target` is not a valid date.
   */
  remainingMs: number | null;
  /** `remainingMs` split into days, hours, minutes, seconds and milliseconds, or `null`. */
  parts: TimeParts | null;
  /** `true` once `target` is now or in the past. `false` while the time is unknown. */
  isReached: boolean;
}

/**
 * Counts down to a fixed moment, such as the end of a sale or a launch date.
 *
 * The remaining time is always computed from the real clock, so it stays correct after the
 * tab was in the background or the device slept. There is no pause: a deadline cannot be
 * paused. For a pausable timer of a given length use `useCountdown`.
 *
 * `target` is compared by its time value, so passing `new Date(...)` inline is fine.
 *
 * **SSR:** `remainingMs` and `parts` are `null` during server rendering and hydration.
 *
 * @param target The moment to count down to, as a `Date` or epoch milliseconds.
 *
 * @example
 * ```tsx
 * function SaleBanner({ endsAt }: { endsAt: Date }) {
 *   const { parts, isReached } = useTimeUntil(endsAt);
 *   if (isReached) return <p>The sale has ended.</p>;
 *   if (!parts) return <p>Sale ends soon</p>; // server render and hydration
 *   return (
 *     <p>
 *       Ends in {parts.days}d {parts.hours}h {parts.minutes}m {parts.seconds}s
 *     </p>
 *   );
 * }
 * ```
 */
export function useTimeUntil(
  target: Date | number,
  options: UseTimeUntilOptions = {},
): UseTimeUntilResult {
  const targetMs = toMs(target);
  const intervalMs = checkInterval(options.intervalMs ?? 1000);
  const latestOnReach = useLatest(options.onReach);

  const store = useMemo(
    () =>
      createClockStore<number | null>(
        (nowMs) =>
          Number.isFinite(targetMs)
            ? ceilTo(Math.max(0, targetMs - nowMs), intervalMs)
            : null,
        (nowMs) => {
          const leftMs = targetMs - nowMs;
          // An invalid target gives NaN, which fails this comparison too.
          if (!(leftMs > 0)) return null;
          // Wake when the rounded-up value drops: at the next multiple of intervalMs.
          return leftMs % intervalMs || intervalMs;
        },
      ),
    [targetMs, intervalMs],
  );
  const remainingMs = useClockStore(store);

  // onReach fires on the transition "time left" -> "no time left" for the same target.
  const previous = useRef<{ targetMs: number; remainingMs: number | null } | null>(null);
  useEffect(() => {
    const before = previous.current;
    previous.current = { targetMs, remainingMs };
    if (
      remainingMs === 0 &&
      before !== null &&
      before.targetMs === targetMs &&
      before.remainingMs !== null &&
      before.remainingMs > 0
    ) {
      latestOnReach.current?.();
    }
  }, [targetMs, remainingMs, latestOnReach]);

  return useMemo(
    () => ({
      remainingMs,
      parts: remainingMs === null ? null : toTimeParts(remainingMs),
      isReached: remainingMs === 0,
    }),
    [remainingMs],
  );
}
