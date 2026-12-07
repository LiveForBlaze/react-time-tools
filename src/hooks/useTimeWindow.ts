import { useMemo } from "react";
import { createClockStore } from "../core/clockStore";
import { createMinuteOfDay, isWithinWindow, parseTimeOfDay } from "../core/timeWindow";
import { MINUTE } from "../core/units";
import { useClockStore } from "../internal/useClockStore";

export interface UseTimeWindowOptions {
  /** Start of the window, inclusive, as 24-hour `"HH:mm"`. Example: `"09:00"`. */
  start: string;
  /**
   * End of the window, exclusive, as 24-hour `"HH:mm"`. Example: `"18:00"`.
   * If it is earlier than `start`, the window crosses midnight.
   */
  end: string;
  /**
   * IANA time zone the window is defined in, such as `"Europe/Berlin"`.
   * Defaults to the user's local time zone.
   */
  timeZone?: string;
}

/**
 * Whether the current time of day is inside a daily window, such as opening hours.
 *
 * `start` is inclusive and `end` is exclusive. `{ start: "22:00", end: "06:00" }` crosses
 * midnight. Equal `start` and `end` is an empty window and always `false`. The check runs
 * at the start of every minute against the wall clock of the time zone, so daylight-saving
 * changes need no special handling; the component re-renders only when the answer changes.
 *
 * For a range between two absolute dates, compare them with `useNow()` instead.
 *
 * **SSR:** returns `null` during server rendering and hydration.
 *
 * @returns `true` inside the window, `false` outside, `null` during server render and
 *   hydration.
 * @throws {RangeError} If `start` or `end` is not `"HH:mm"`, or `timeZone` is unknown.
 *
 * @example
 * ```tsx
 * function SupportStatus() {
 *   const isOpen = useTimeWindow({
 *     start: "09:00",
 *     end: "18:00",
 *     timeZone: "Europe/Berlin",
 *   });
 *   if (isOpen === null) return null; // server render and hydration
 *   return <p>{isOpen ? "We are online" : "We are back at 09:00 CET"}</p>;
 * }
 * ```
 */
export function useTimeWindow(options: UseTimeWindowOptions): boolean | null {
  const { timeZone } = options;
  const startMinute = parseTimeOfDay(options.start);
  const endMinute = parseTimeOfDay(options.end);

  const store = useMemo(() => {
    const minuteOfDay = createMinuteOfDay(timeZone);
    return createClockStore(
      (nowMs) => isWithinWindow(minuteOfDay(nowMs), startMinute, endMinute),
      (nowMs) => MINUTE - (nowMs % MINUTE),
    );
  }, [startMinute, endMinute, timeZone]);

  return useClockStore(store);
}
