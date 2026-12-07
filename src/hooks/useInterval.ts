import { useEffect } from "react";
import { useLatest } from "../internal/useLatest";

/**
 * Calls `callback` every `delayMs` milliseconds while the component is mounted.
 *
 * The latest `callback` is always the one called, and passing a new function on every
 * render does not restart the interval. Changing `delayMs` does restart it.
 *
 * @param callback Function to call on every tick.
 * @param delayMs Interval in milliseconds, or `null` to stop.
 *
 * @example
 * ```tsx
 * function Poller() {
 *   const [count, setCount] = useState(0);
 *   useInterval(() => setCount((c) => c + 1), 1000);
 *   return <p>Ticks: {count}</p>;
 * }
 * ```
 *
 * @example Pause with `null`
 * ```tsx
 * useInterval(refetch, isPaused ? null : 5000);
 * ```
 */
export function useInterval(callback: () => void, delayMs: number | null): void {
  const latestCallback = useLatest(callback);

  useEffect(() => {
    if (delayMs === null) return;
    const id = setInterval(() => latestCallback.current(), delayMs);
    return () => clearInterval(id);
  }, [delayMs, latestCallback]);
}
