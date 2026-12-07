import { useSyncExternalStore } from "react";
import type { ClockStore } from "../core/clockStore";

/**
 * Subscribes a component to a clock store.
 *
 * This is where the SSR contract lives: during server rendering and hydration the result
 * is `serverValue` (`null` unless the value is known without a clock), so server and
 * client markup always match. Right after hydration, and from the first render in a
 * client-only app, it is the real value.
 */
export function useClockStore<T>(
  store: ClockStore<T>,
  serverValue: T | null = null,
): T | null {
  return useSyncExternalStore<T | null>(store.subscribe, store.read, () => serverValue);
}
