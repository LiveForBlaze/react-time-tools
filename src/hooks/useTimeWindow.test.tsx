import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useTimeWindow } from "./useTimeWindow";

beforeEach(() => {
  vi.useFakeTimers();
});

const at = (iso: string) => vi.setSystemTime(new Date(iso));
const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe("useTimeWindow", () => {
  it("is already correct on the first client render", () => {
    at("2026-03-01T12:00:00Z");
    const seen: Array<boolean | null> = [];
    renderHook(() => {
      const open = useTimeWindow({ start: "09:00", end: "18:00" });
      seen.push(open);
      return open;
    });

    expect(seen).toEqual([true]);
  });

  it("turns true at start and false at end, on the minute", () => {
    at("2026-03-01T08:59:30Z");
    const { result } = renderHook(() => useTimeWindow({ start: "09:00", end: "18:00" }));
    expect(result.current).toBe(false);

    advance(29_999);
    expect(result.current).toBe(false);
    advance(1);
    expect(result.current).toBe(true);

    advance(9 * 3_600_000 - 1);
    expect(result.current).toBe(true);
    advance(1); // 18:00:00, end is exclusive
    expect(result.current).toBe(false);
  });

  it("re-renders only when the result changes", () => {
    at("2026-03-01T12:00:00Z");
    let renders = 0;
    renderHook(() => {
      renders++;
      return useTimeWindow({ start: "09:00", end: "18:00" });
    });

    advance(30 * 60_000);
    expect(renders).toBe(1);
  });

  it("handles a window that crosses midnight", () => {
    at("2026-03-01T21:59:00Z");
    const { result } = renderHook(() => useTimeWindow({ start: "22:00", end: "06:00" }));
    expect(result.current).toBe(false);

    advance(60_000); // 22:00
    expect(result.current).toBe(true);
    advance(5 * 3_600_000); // 03:00 next day
    expect(result.current).toBe(true);
    advance(3 * 3_600_000); // 06:00
    expect(result.current).toBe(false);
  });

  it("evaluates the window in the given time zone", () => {
    at("2026-03-01T12:00:00Z"); // 07:00 in New York
    const { result } = renderHook(() =>
      useTimeWindow({ start: "09:00", end: "18:00", timeZone: "America/New_York" }),
    );
    expect(result.current).toBe(false);

    advance(2 * 3_600_000); // 09:00 in New York
    expect(result.current).toBe(true);
  });

  it("follows the wall clock across a daylight-saving change", () => {
    // New York skips from 02:00 to 03:00 on 2026-03-08 (07:00 UTC).
    at("2026-03-08T06:59:00Z"); // 01:59 EST
    const { result } = renderHook(() =>
      useTimeWindow({ start: "03:00", end: "04:00", timeZone: "America/New_York" }),
    );
    expect(result.current).toBe(false);

    advance(60_000); // 03:00 EDT
    expect(result.current).toBe(true);
  });

  it("is false for an empty window", () => {
    at("2026-03-01T12:00:00Z");
    const { result } = renderHook(() => useTimeWindow({ start: "12:00", end: "12:00" }));
    expect(result.current).toBe(false);
  });

  it("reacts to changed options", () => {
    at("2026-03-01T12:00:00Z");
    const { result, rerender } = renderHook((props) => useTimeWindow(props), {
      initialProps: { start: "09:00", end: "18:00" },
    });
    expect(result.current).toBe(true);

    rerender({ start: "13:00", end: "18:00" });
    expect(result.current).toBe(false);
  });

  it("throws RangeError for malformed times and unknown time zones", () => {
    at("2026-03-01T12:00:00Z");
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => renderHook(() => useTimeWindow({ start: "9am", end: "18:00" }))).toThrow(
      RangeError,
    );
    expect(() =>
      renderHook(() => useTimeWindow({ start: "09:00", end: "18:00", timeZone: "Nope/Zone" })),
    ).toThrow(RangeError);
  });
});
