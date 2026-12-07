import { useEffect } from "react";
import { useLatest } from "../internal/useLatest";

/**
 * Calls `callback` once, `delayMs` milliseconds after mount.
 *
 * The latest `callback` is the one called, and passing a new function on every render
 * does not restart the wait. Changing `delayMs` does restart it.
 *
 * @param callback Function to call when the delay has passed.
 * @param delayMs Delay in milliseconds, or `null` to cancel.
 *
 * @example
 * ```tsx
 * function Toast({ onClose }: { onClose: () => void }) {
 *   useTimeout(onClose, 5000);
 *   return <div role="status">Saved</div>;
 * }
 * ```
 */
export function useTimeout(callback: () => void, delayMs: number | null): void {
  const latestCallback = useLatest(callback);

  useEffect(() => {
    if (delayMs === null) return;
    const id = setTimeout(() => latestCallback.current(), delayMs);
    return () => clearTimeout(id);
  }, [delayMs, latestCallback]);
}
