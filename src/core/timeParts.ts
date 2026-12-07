import { DAY, HOUR, MINUTE, SECOND } from "./units";

/** A duration split into calendar-style components. */
export interface TimeParts {
  /** Whole days. Not capped. */
  days: number;
  /** 0–23 */
  hours: number;
  /** 0–59 */
  minutes: number;
  /** 0–59 */
  seconds: number;
  /** 0–999 */
  milliseconds: number;
}

/**
 * Splits a duration in milliseconds into days, hours, minutes, seconds and milliseconds.
 *
 * Negative, `NaN` and infinite input is treated as `0`. Fractions of a millisecond are dropped.
 *
 * @param ms Duration in milliseconds.
 * @returns The components of the duration. Each one is the remainder after the larger units.
 *
 * @example
 * ```ts
 * toTimeParts(93_784_005);
 * // { days: 1, hours: 2, minutes: 3, seconds: 4, milliseconds: 5 }
 * ```
 */
export function toTimeParts(ms: number): TimeParts {
  const total = Number.isFinite(ms) && ms > 0 ? Math.floor(ms) : 0;
  return {
    days: Math.floor(total / DAY),
    hours: Math.floor((total % DAY) / HOUR),
    minutes: Math.floor((total % HOUR) / MINUTE),
    seconds: Math.floor((total % MINUTE) / SECOND),
    milliseconds: total % SECOND,
  };
}
