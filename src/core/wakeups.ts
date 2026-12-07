/** Largest delay `setTimeout` accepts; anything larger fires immediately. */
const MAX_TIMEOUT_MS = 2_147_483_647;

/**
 * Runs `onWake` at moments chosen by the caller instead of on a fixed tick.
 *
 * After every wake-up `getDelayMs` is asked how long to sleep next; `null` ends the chain.
 * Browsers throttle or suspend timers in background tabs, so `onWake` also runs as soon as
 * the document becomes visible again, and the chain is rescheduled from that moment.
 *
 * @returns A function that stops the wake-ups.
 */
export function startWakeups(
  getDelayMs: () => number | null,
  onWake: () => void,
): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;

  const schedule = () => {
    clearTimeout(timer);
    timer = undefined;
    const delayMs = getDelayMs();
    if (delayMs === null) return;
    timer = setTimeout(wake, Math.min(Math.max(delayMs, 0), MAX_TIMEOUT_MS));
  };

  const wake = () => {
    if (stopped) return;
    onWake();
    // onWake may have called stop().
    if (!stopped) schedule();
  };

  const onVisibilityChange = () => {
    if (document.visibilityState === "visible") wake();
  };

  // `document` does not exist in React Native or on the server.
  const hasDocument = typeof document !== "undefined";
  if (hasDocument) document.addEventListener("visibilitychange", onVisibilityChange);
  schedule();

  return () => {
    stopped = true;
    clearTimeout(timer);
    if (hasDocument) document.removeEventListener("visibilitychange", onVisibilityChange);
  };
}
