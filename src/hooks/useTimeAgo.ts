import { useMemo } from "react";
import { createClockStore } from "../core/clockStore";
import { formatTimeAgo, msUntilTimeAgoChange, type TimeAgoOptions } from "../core/timeAgo";
import { toMs } from "../core/units";
import { useClockStore } from "../internal/useClockStore";

/**
 * Relative time text for a date ("5 minutes ago", "in 2 hours", "yesterday") that keeps
 * itself up to date.
 *
 * The component re-renders only at the moment the text changes: every second for a fresh
 * timestamp, once a day for an old one. `date` is compared by its time value, so passing
 * `new Date(...)` inline is fine. Formatting is `formatTimeAgo`; see it for the unit rules.
 *
 * **SSR:** returns `null` during server rendering and hydration, because the server's
 * "now" and locale differ from the client's. `null` renders as nothing in JSX.
 *
 * @param date The date to describe, as a `Date` or epoch milliseconds. Past or future.
 * @returns The relative text, or `null` during server render and hydration, or if `date`
 *   is not a valid date.
 *
 * @example
 * ```tsx
 * function Comment({ text, postedAt }: { text: string; postedAt: Date }) {
 *   const postedAgo = useTimeAgo(postedAt);
 *   return (
 *     <p>
 *       {text} <time dateTime={postedAt.toISOString()}>{postedAgo}</time>
 *     </p>
 *   );
 * }
 * ```
 *
 * @example Locale and style
 * ```tsx
 * const label = useTimeAgo(updatedAt, { locale: "de", style: "short" });
 * ```
 */
export function useTimeAgo(date: Date | number, options: TimeAgoOptions = {}): string | null {
  const dateMs = toMs(date);
  const { locale, numeric, style } = options;
  // An inline array literal is a new object every render; its contents are what matter.
  const localeKey = Array.isArray(locale) ? locale.join(",") : locale;

  const store = useMemo(
    () => {
      const locales = localeKey?.split(",");
      return createClockStore(
        (nowMs) => formatTimeAgo(dateMs, { now: nowMs, locale: locales, numeric, style }),
        (nowMs) => (Number.isFinite(dateMs) ? msUntilTimeAgoChange(dateMs, nowMs) : null),
      );
    },
    [dateMs, localeKey, numeric, style],
  );

  return useClockStore(store);
}
