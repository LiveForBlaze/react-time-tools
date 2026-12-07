import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useTimeout } from "./useTimeout";

beforeEach(() => {
  vi.useFakeTimers();
});

const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe("useTimeout", () => {
  it("calls the callback once after delayMs", () => {
    const callback = vi.fn();
    renderHook(() => useTimeout(callback, 1000));

    advance(999);
    expect(callback).not.toHaveBeenCalled();
    advance(1);
    expect(callback).toHaveBeenCalledTimes(1);
    advance(10_000);
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it("does not reset the timer when an inline callback changes on every render", () => {
    const calls: number[] = [];
    const { rerender } = renderHook(
      ({ n }) => useTimeout(() => calls.push(n), 1000),
      { initialProps: { n: 0 } },
    );

    for (let n = 1; n <= 3; n++) {
      advance(400);
      rerender({ n });
    }

    expect(calls).toEqual([2]);
  });

  it("cancels while delayMs is null", () => {
    const callback = vi.fn();
    const { rerender } = renderHook(
      ({ delay }: { delay: number | null }) => useTimeout(callback, delay),
      { initialProps: { delay: 1000 as number | null } },
    );

    advance(500);
    rerender({ delay: null });
    advance(5000);
    expect(callback).not.toHaveBeenCalled();
  });

  it("restarts the wait when delayMs changes", () => {
    const callback = vi.fn();
    const { rerender } = renderHook(({ delay }) => useTimeout(callback, delay), {
      initialProps: { delay: 1000 },
    });

    advance(900);
    rerender({ delay: 2000 });
    advance(1999);
    expect(callback).not.toHaveBeenCalled();
    advance(1);
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it("cancels on unmount", () => {
    const callback = vi.fn();
    const { unmount } = renderHook(() => useTimeout(callback, 1000));

    unmount();
    advance(5000);
    expect(callback).not.toHaveBeenCalled();
  });
});
