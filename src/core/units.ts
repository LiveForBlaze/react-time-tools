export const SECOND = 1000;
export const MINUTE: number = 60 * SECOND;
export const HOUR: number = 60 * MINUTE;
export const DAY: number = 24 * HOUR;

/** Epoch milliseconds of a `Date` or timestamp. `NaN` when the value is not a valid date. */
export function toMs(value: Date | number): number {
  return new Date(value).getTime();
}

/** Rounds `ms` up to the next multiple of `stepMs`. */
export function ceilTo(ms: number, stepMs: number): number {
  return Math.ceil(ms / stepMs) * stepMs;
}

/** Validates an `intervalMs` option. A bad interval is a programming error, so it throws. */
export function checkInterval(intervalMs: number): number {
  if (!Number.isFinite(intervalMs) || intervalMs <= 0) {
    throw new RangeError(
      `react-time-tools: intervalMs must be a positive number, got ${intervalMs}`,
    );
  }
  return intervalMs;
}
