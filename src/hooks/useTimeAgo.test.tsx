import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useTimeAgo } from "./useTimeAgo";

const NOW = Date.parse("2026-03-01T12:00:00.000Z");

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe("useTimeAgo", () => {
  it("updates exactly when the text changes, and not in between", () => {
    let renders = 0;
    const { result } = renderHook(() => {
      renders++;
      return useTimeAgo(NOW - 58_500, { locale: "en" });
    });
    expect(result.current).toBe("58 seconds ago");

    advance(499);
    expect(result.current).toBe("58 seconds ago");
    advance(1);
    expect(result.current).toBe("59 seconds ago");
    advance(1000);
    expect(result.current).toBe("1 minute ago");

    // A whole minute with the same text: no renders until it changes.
    const rendersBefore = renders;
    advance(59_999);
    expect(renders).toBe(rendersBefore);
    advance(1);
    expect(result.current).toBe("2 minutes ago");
  });

  it("is not reset by a new Date object with the same time", () => {
    const { result, rerender } = renderHook(() =>
      useTimeAgo(new Date(NOW - 59_000), { locale: "en" }),
    );

    advance(600);
    rerender();
    advance(400);
    expect(result.current).toBe("1 minute ago");
  });

  it("follows a future date into the past", () => {
    const { result } = renderHook(() => useTimeAgo(NOW + 2500, { locale: "en" }));
    expect(result.current).toBe("in 2 seconds");

    advance(501); // 1999 ms away
    expect(result.current).toBe("in 1 second");
    advance(1000); // 999 ms away
    expect(result.current).toBe("now");
    advance(2000); // 1001 ms ago
    expect(result.current).toBe("1 second ago");
  });

  it("re-formats when the date or locale changes", () => {
    const { result, rerender } = renderHook(
      ({ date, locale }) => useTimeAgo(date, { locale }),
      { initialProps: { date: NOW - 5 * 60_000, locale: "en" } },
    );
    expect(result.current).toBe("5 minutes ago");

    rerender({ date: NOW - 2 * 3_600_000, locale: "en" });
    expect(result.current).toBe("2 hours ago");

    rerender({ date: NOW - 2 * 3_600_000, locale: "ru" });
    expect(result.current).toBe("2 часа назад");
  });

  it("catches up when the tab becomes visible after timers were suspended", () => {
    const { result } = renderHook(() => useTimeAgo(NOW - 10_000, { locale: "en" }));

    act(() => {
      vi.setSystemTime(NOW + 3 * 3_600_000);
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(result.current).toBe("3 hours ago");
  });

  it("returns null and sets no timer for an invalid date", () => {
    const { result } = renderHook(() => useTimeAgo(new Date("nope")));

    expect(result.current).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });
});
