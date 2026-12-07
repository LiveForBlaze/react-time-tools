import { DAY, HOUR, MINUTE, SECOND, toMs } from "./units";

const MONTH = 30 * DAY;
const YEAR = 365 * DAY;

type Unit = "second" | "minute" | "hour" | "day" | "month" | "year";

/** Each unit is used while the distance is below `limitMs`. */
const UNITS: ReadonlyArray<{ limitMs: number; unit: Unit; unitMs: number }> = [
  { limitMs: MINUTE, unit: "second", unitMs: SECOND },
  { limitMs: HOUR, unit: "minute", unitMs: MINUTE },
  { limitMs: DAY, unit: "hour", unitMs: HOUR },
  { limitMs: MONTH, unit: "day", unitMs: DAY },
  { limitMs: YEAR, unit: "month", unitMs: MONTH },
];
const LARGEST_UNIT = { limitMs: Infinity, unit: "year", unitMs: YEAR } as const;

function pickUnit(distanceMs: number): { limitMs: number; unit: Unit; unitMs: number } {
  return UNITS.find((candidate) => distanceMs < candidate.limitMs) ?? LARGEST_UNIT;
}

export interface TimeAgoOptions {
  /** BCP 47 locale tag or tags. Defaults to the runtime's locale. */
  locale?: string | string[];
  /**
   * `"auto"` prefers words where the language has them ("yesterday", "now");
   * `"always"` always uses a number ("1 day ago").
   * @default "auto"
   */
  numeric?: "auto" | "always";
  /** Length of the unit names: "5 minutes ago", "5 min. ago". @default "long" */
  style?: "long" | "short" | "narrow";
}

export interface FormatTimeAgoOptions extends TimeAgoOptions {
  /** The moment to measure from. Defaults to the current time. */
  now?: Date | number;
}

// Constructing Intl formatters is slow compared to using them, and feeds render many rows.
const formatters = new Map<string, Intl.RelativeTimeFormat>();

function getFormatter(options: TimeAgoOptions): Intl.RelativeTimeFormat {
  const { locale, numeric = "auto", style = "long" } = options;
  const key = `${String(locale)}|${numeric}|${style}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.RelativeTimeFormat(locale, { numeric, style });
    formatters.set(key, formatter);
  }
  return formatter;
}

/**
 * Formats the distance between a date and now as relative text: "5 minutes ago",
 * "in 2 hours", "yesterday".
 *
 * Pure and usable outside React, including on the server. Uses `Intl.RelativeTimeFormat`,
 * so any locale the runtime supports works. The unit is seconds below a minute, then
 * minutes, hours, days (below 30 days), months (30 days each, below 365 days) and years.
 * The count is truncated toward zero: 90 seconds ago is "1 minute ago".
 *
 * @param date The date to describe, as a `Date` or epoch milliseconds.
 * @returns The relative text, or `null` if `date` is not a valid date.
 *
 * @example
 * ```ts
 * formatTimeAgo(Date.now() - 5 * 60_000);                    // "5 minutes ago"
 * formatTimeAgo(Date.now() + 86_400_000);                    // "tomorrow"
 * formatTimeAgo(Date.now() - 86_400_000, { numeric: "always" }); // "1 day ago"
 * formatTimeAgo(Date.now() - 5 * 60_000, { locale: "ru" });  // "5 минут назад"
 * ```
 */
export function formatTimeAgo(
  date: Date | number,
  options: FormatTimeAgoOptions = {},
): string | null {
  const dateMs = toMs(date);
  if (!Number.isFinite(dateMs)) return null;
  const nowMs = options.now === undefined ? Date.now() : toMs(options.now);

  // Negative is the past. Math.trunc keeps the sign of a zero, so half a second ago is
  // "0 seconds ago" rather than "in 0 seconds".
  const offsetMs = dateMs - nowMs;
  const { unit, unitMs } = pickUnit(Math.abs(offsetMs));
  return getFormatter(options).format(Math.trunc(offsetMs / unitMs), unit);
}

/**
 * Milliseconds from `nowMs` until `formatTimeAgo` would return different text for `dateMs`.
 * Lets `useTimeAgo` sleep until the exact moment it has something new to show.
 */
export function msUntilTimeAgoChange(dateMs: number, nowMs: number): number {
  const offsetMs = dateMs - nowMs;

  if (offsetMs <= 0) {
    // Past: the distance grows. The text changes at the next whole unit, or at the switch
    // to a larger unit if that comes first (365 days is not a whole number of months).
    const elapsedMs = -offsetMs;
    const { limitMs, unitMs } = pickUnit(elapsedMs);
    return Math.min(unitMs - (elapsedMs % unitMs), limitMs - elapsedMs);
  }

  // Future: the distance shrinks. The count drops 1 ms after the distance was a whole
  // number of units. Unit switches downward always coincide with such a step.
  const { unitMs } = pickUnit(offsetMs);
  return (offsetMs % unitMs) + 1;
}
