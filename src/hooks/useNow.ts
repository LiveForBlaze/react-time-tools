import { useMemo } from "react";
import { createClockStore } from "../core/clockStore";
import { checkInterval } from "../core/units";
import { useClockStore } from "../internal/useClockStore";

export interface UseNowOptions {
  /**
   * How often the value updates, in milliseconds. Updates are aligned to multiples of
   * this interval, so with `1000` the value changes exactly when the second changes.
   * @default 1000
   */
  intervalMs?: number;
}

/**
 * The current time, re-rendering the component every `intervalMs`.
 *
 * The returned `Date` is floored to the interval (with the default, milliseconds are `0`)
 * and keeps its identity until the next update.
 *
 * **SSR:** returns `null` during server rendering and hydration, then the real time.
 * In a client-only app the first render already has the real time.
 *
 * @returns The current time, or `null` while it is unknown (server render and hydration).
 *
 * @example
 * ```tsx
 * function Clock() {
 *   const now = useNow();
 *   return <time>{now ? now.toLocaleTimeString() : "--:--:--"}</time>;
 * }
 * ```
 *
 * @example Update once a minute
 * ```tsx
 * const now = useNow({ intervalMs: 60_000 });
 * ```
 */
export function useNow(options: UseNowOptions = {}): Date | null {
  const intervalMs = checkInterval(options.intervalMs ?? 1000);

  const store = useMemo(
    () =>
      createClockStore(
        (nowMs) => nowMs - (nowMs % intervalMs),
        (nowMs) => intervalMs - (nowMs % intervalMs),
      ),
    [intervalMs],
  );
  const nowMs = useClockStore(store);

  return useMemo(() => (nowMs === null ? null : new Date(nowMs)), [nowMs]);
}
