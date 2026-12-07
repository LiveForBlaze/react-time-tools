import { act, renderHook } from "@testing-library/react";
import { StrictMode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useTimeUntil } from "./useTimeUntil";

const NOW = Date.parse("2026-03-01T12:00:00.000Z");

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe("useTimeUntil", () => {
  it("returns the remaining time and its parts", () => {
    const { result } = renderHook(() => useTimeUntil(NOW + 93_784_000));

    expect(result.current.remainingMs).toBe(93_784_000);
    expect(result.current.parts).toEqual({
      days: 1,
      hours: 2,
      minutes: 3,
      seconds: 4,
      milliseconds: 0,
    });
    expect(result.current.isReached).toBe(false);
  });

  it("rounds up, so a 3-second wait shows 3, 2, 1, 0", () => {
    const { result } = renderHook(() => useTimeUntil(NOW + 3000));
    const seen = [result.current.remainingMs];

    for (let i = 0; i < 3; i++) {
      advance(1000);
      seen.push(result.current.remainingMs);
    }

    expect(seen).toEqual([3000, 2000, 1000, 0]);
    expect(result.current.isReached).toBe(true);
  });

  it("ticks relative to the target, not to the mount time", () => {
    const { result } = renderHook(() => useTimeUntil(NOW + 2500));

    expect(result.current.remainingMs).toBe(3000);
    advance(499);
    expect(result.current.remainingMs).toBe(3000);
    advance(1); // 2000 ms left
    expect(result.current.remainingMs).toBe(2000);
  });

  it("accepts a Date and ignores a new Date object with the same time", () => {
    let renders = 0;
    const { result, rerender } = renderHook(() => {
      renders++;
      return useTimeUntil(new Date(NOW + 10_000));
    });

    advance(500);
    rerender();
    advance(500); // exactly 9000 ms left: one clock-driven render

    expect(result.current.remainingMs).toBe(9000);
    expect(renders).toBe(3); // mount, rerender(), one tick
  });

  it("calls onReach once when the target is reached, even under StrictMode", () => {
    const onReach = vi.fn();
    renderHook(() => useTimeUntil(NOW + 2000, { onReach }), { wrapper: StrictMode });

    advance(1999);
    expect(onReach).not.toHaveBeenCalled();
    advance(1);
    expect(onReach).toHaveBeenCalledTimes(1);
    advance(10_000);
    expect(onReach).toHaveBeenCalledTimes(1);
  });

  it("does not call onReach for a target that is already in the past", () => {
    const onReach = vi.fn();
    const { result } = renderHook(() => useTimeUntil(NOW - 5000, { onReach }));

    advance(10_000);
    expect(result.current).toMatchObject({ remainingMs: 0, isReached: true });
    expect(onReach).not.toHaveBeenCalled();
  });

  it("re-arms onReach when the target changes", () => {
    const onReach = vi.fn();
    const { rerender } = renderHook(({ target }) => useTimeUntil(target, { onReach }), {
      initialProps: { target: NOW + 1000 },
    });

    advance(1000);
    expect(onReach).toHaveBeenCalledTimes(1);

    rerender({ target: NOW + 5000 });
    advance(4000);
    expect(onReach).toHaveBeenCalledTimes(2);
  });

  it("does not call onReach when the target is switched to one already past", () => {
    const onReach = vi.fn();
    const { rerender } = renderHook(({ target }) => useTimeUntil(target, { onReach }), {
      initialProps: { target: NOW + 5000 },
    });

    rerender({ target: NOW - 1000 });
    advance(1000);
    expect(onReach).not.toHaveBeenCalled();
  });

  it("calls the latest onReach without restarting", () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = renderHook(({ cb }) => useTimeUntil(NOW + 2000, { onReach: cb }), {
      initialProps: { cb: first },
    });

    advance(1500);
    rerender({ cb: second });
    advance(500);

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it("is correct after the clock jumps while timers were suspended", () => {
    const onReach = vi.fn();
    const { result } = renderHook(() => useTimeUntil(NOW + 60_000, { onReach }));

    act(() => {
      vi.setSystemTime(NOW + 45_000);
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(result.current.remainingMs).toBe(15_000);

    act(() => {
      vi.setSystemTime(NOW + 90_000);
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(result.current.isReached).toBe(true);
    expect(onReach).toHaveBeenCalledTimes(1);
  });

  it("returns nulls for an invalid date", () => {
    const { result } = renderHook(() => useTimeUntil(new Date("nope")));

    expect(result.current).toEqual({ remainingMs: null, parts: null, isReached: false });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("supports sub-second intervals", () => {
    const { result } = renderHook(() => useTimeUntil(NOW + 1000, { intervalMs: 100 }));

    advance(250);
    expect(result.current.remainingMs).toBe(800);
    expect(result.current.parts?.milliseconds).toBe(800);
  });
});
