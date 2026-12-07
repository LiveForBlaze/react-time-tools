import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useNow } from "./useNow";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-03-01T12:00:00.300Z"));
});

const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe("useNow", () => {
  it("returns the current time on the first client render, floored to the interval", () => {
    const { result } = renderHook(() => useNow());

    expect(result.current?.toISOString()).toBe("2026-03-01T12:00:00.000Z");
  });

  it("updates on second boundaries, not one interval after mount", () => {
    const { result } = renderHook(() => useNow());

    advance(699); // 12:00:00.999
    expect(result.current?.toISOString()).toBe("2026-03-01T12:00:00.000Z");
    advance(1); // 12:00:01.000
    expect(result.current?.toISOString()).toBe("2026-03-01T12:00:01.000Z");
    advance(1000);
    expect(result.current?.toISOString()).toBe("2026-03-01T12:00:02.000Z");
  });

  it("respects intervalMs", () => {
    const { result } = renderHook(() => useNow({ intervalMs: 60_000 }));

    expect(result.current?.toISOString()).toBe("2026-03-01T12:00:00.000Z");
    advance(59_699);
    expect(result.current?.toISOString()).toBe("2026-03-01T12:00:00.000Z");
    advance(1);
    expect(result.current?.toISOString()).toBe("2026-03-01T12:01:00.000Z");
  });

  it("keeps the same Date object between unrelated re-renders", () => {
    const { result, rerender } = renderHook(() => useNow());
    const first = result.current;

    rerender();
    expect(result.current).toBe(first);
  });

  it("catches up when the tab becomes visible after timers were suspended", () => {
    const { result } = renderHook(() => useNow());

    // The clock jumps an hour without any timer firing, as in a sleeping tab.
    act(() => {
      vi.setSystemTime(new Date("2026-03-01T13:00:00.300Z"));
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(result.current?.toISOString()).toBe("2026-03-01T13:00:00.000Z");
  });

  it("throws on a non-positive interval", () => {
    expect(() => renderHook(() => useNow({ intervalMs: 0 }))).toThrow(RangeError);
  });
});
