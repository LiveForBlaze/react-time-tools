import { startWakeups } from "./wakeups";

/** A value derived from the current time, in the shape `useSyncExternalStore` expects. */
export interface ClockStore<T> {
  /** The cached value. Stable between wake-ups, as `getSnapshot` must be. */
  read: () => T;
  /** Starts wake-ups and calls `notify` whenever the value changes. Returns unsubscribe. */
  subscribe: (notify: () => void) => () => void;
}

const UNSET: unique symbol = Symbol("unset");

/**
 * Creates a store for a value that is a function of the current time.
 *
 * @param compute Value at `nowMs`. Must return a primitive, or the same reference for equal
 *   values: changes are detected with `Object.is`.
 * @param getDelayMs Milliseconds from `nowMs` until the value may change next, or `null`
 *   if it never will.
 */
export function createClockStore<T>(
  compute: (nowMs: number) => T,
  getDelayMs: (nowMs: number) => number | null,
): ClockStore<T> {
  let value: T | typeof UNSET = UNSET;

  const read = (): T => {
    if (value === UNSET) value = compute(Date.now());
    return value;
  };

  const subscribe = (notify: () => void): (() => void) => {
    const refresh = () => {
      const next = compute(Date.now());
      if (Object.is(next, value)) return;
      value = next;
      notify();
    };
    // If the value was read during render, the clock may have crossed a boundary since.
    // If it was never read there is nothing to go stale and nobody to notify: just
    // establish the baseline that later wake-ups are compared against.
    if (value === UNSET) value = compute(Date.now());
    else refresh();
    return startWakeups(() => getDelayMs(Date.now()), refresh);
  };

  return { read, subscribe };
}
