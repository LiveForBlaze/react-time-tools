import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useInterval } from "./useInterval";

beforeEach(() => {
  vi.useFakeTimers();
});

const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe("useInterval", () => {
  it("calls the callback every delayMs", () => {
    const callback = vi.fn();
    renderHook(() => useInterval(callback, 1000));

    advance(999);
    expect(callback).not.toHaveBeenCalled();
    advance(1);
    expect(callback).toHaveBeenCalledTimes(1);
    advance(3000);
    expect(callback).toHaveBeenCalledTimes(4);
  });

  it("does not reset the timer when an inline callback changes on every render", () => {
    const calls: number[] = [];
    const { rerender } = renderHook(
      ({ n }) => useInterval(() => calls.push(n), 1000),
      { initialProps: { n: 0 } },
    );

    // Re-render more often than the interval fires, each time with a new callback.
    for (let n = 1; n <= 5; n++) {
      advance(400);
      rerender({ n });
    }

    // Ticks at 1000 ms and 2000 ms. Each sees the callback from the latest render before
    // it: n=2 (rendered at 800 ms) and n=4 (rendered at 1600 ms).
    expect(calls).toEqual([2, 4]);
  });

  it("stops while delayMs is null and resumes afterwards", () => {
    const callback = vi.fn();
    const { rerender } = renderHook(
      ({ delay }: { delay: number | null }) => useInterval(callback, delay),
      { initialProps: { delay: 1000 as number | null } },
    );

    advance(1000);
    rerender({ delay: null });
    advance(5000);
    expect(callback).toHaveBeenCalledTimes(1);

    rerender({ delay: 1000 });
    advance(1000);
    expect(callback).toHaveBeenCalledTimes(2);
  });

  it("restarts when delayMs changes", () => {
    const callback = vi.fn();
    const { rerender } = renderHook(({ delay }) => useInterval(callback, delay), {
      initialProps: { delay: 1000 },
    });

    advance(900);
    rerender({ delay: 500 });
    advance(499);
    expect(callback).not.toHaveBeenCalled();
    advance(1);
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it("stops on unmount", () => {
    const callback = vi.fn();
    const { unmount } = renderHook(() => useInterval(callback, 1000));

    unmount();
    advance(5000);
    expect(callback).not.toHaveBeenCalled();
  });
});
