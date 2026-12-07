/** A clock that runs at a multiple of real time. */
export interface SimulatedClock {
  /** Simulated epoch milliseconds at the real time `realNowMs`. */
  read: (realNowMs: number) => number;
  /** Changes the speed at `realNowMs` without moving the simulated time. */
  setSpeed: (speed: number, realNowMs: number) => void;
}

/**
 * @param startAtMs Simulated time at the first `read`. `undefined` starts at the real time.
 * @param initialSpeed Simulated milliseconds per real millisecond.
 */
export function createSimulatedClock(
  startAtMs: number | undefined,
  initialSpeed: number,
): SimulatedClock {
  let speed = initialSpeed;
  // The point where simulated and real time were last pinned together. It is set on the
  // first read rather than at creation, so creating the clock needs no real clock.
  let anchor: { realMs: number; simulatedMs: number } | null = null;

  const read = (realNowMs: number): number => {
    anchor ??= { realMs: realNowMs, simulatedMs: startAtMs ?? realNowMs };
    return anchor.simulatedMs + (realNowMs - anchor.realMs) * speed;
  };

  const setSpeed = (nextSpeed: number, realNowMs: number): void => {
    // Re-pin at the current simulated moment, so only the rate changes from here on.
    anchor = { realMs: realNowMs, simulatedMs: read(realNowMs) };
    speed = nextSpeed;
  };

  return { read, setSpeed };
}
