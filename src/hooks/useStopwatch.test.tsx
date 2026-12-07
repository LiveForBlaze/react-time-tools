import { act, renderHook } from "@testing-library/react";
import { StrictMode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useStopwatch } from "./useStopwatch";

const NOW = Date.parse("2026-03-01T12:00:00.000Z");

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe("useStopwatch", () => {
  it("starts idle at zero", () => {
    const { result } = renderHook(() => useStopwatch());

    expect(result.current).toMatchObject({ elapsedMs: 0, isRunning: false, laps: [] });
    advance(5000);
    expect(result.current.elapsedMs).toBe(0);
  });

  it("measures elapsed time once started", () => {
    const { result } = renderHook(() => useStopwatch());
    act(() => result.current.start());
    expect(result.current.isRunning).toBe(true);

    advance(100);
    expect(result.current.elapsedMs).toBe(100);
    advance(83_400);
    expect(result.current.elapsedMs).toBe(83_500);
    expect(result.current.parts).toEqual({
      days: 0,
      hours: 0,
      minutes: 1,
      seconds: 23,
      milliseconds: 500,
    });
  });

  it("stays correct when the clock moves on while timers are suspended", () => {
    const { result } = renderHook(() => useStopwatch());
    act(() => result.current.start());

    act(() => {
      vi.setSystemTime(NOW + 600_000);
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(result.current.elapsedMs).toBe(600_000);
  });

  it("pauses at the exact elapsed time and resumes from it", () => {
    const { result } = renderHook(() => useStopwatch());
    act(() => result.current.start());

    advance(1250);
    act(() => result.current.pause());
    expect(result.current).toMatchObject({ elapsedMs: 1250, isRunning: false });

    advance(60_000);
    expect(result.current.elapsedMs).toBe(1250);

    act(() => result.current.start());
    advance(50); // 1300 total: the next 100 ms boundary of elapsed time
    expect(result.current.elapsedMs).toBe(1300);
  });

  it("addLap records the exact time, not the last rendered one", () => {
    const { result } = renderHook(() => useStopwatch());
    act(() => result.current.start());

    advance(1250); // last render was at 1200
    act(() => result.current.addLap());
    advance(1000);
    act(() => result.current.addLap());

    expect(result.current.laps).toEqual([1250, 2250]);
  });

  it("returns stable callbacks while running", () => {
    // In 0.x start and addLap were re-created on every 100 ms tick.
    const { result } = renderHook(() => useStopwatch());
    const { start, pause, reset, addLap } = result.current;

    act(() => result.current.start());
    advance(1000);
    act(() => result.current.addLap());

    expect(result.current.start).toBe(start);
    expect(result.current.pause).toBe(pause);
    expect(result.current.reset).toBe(reset);
    expect(result.current.addLap).toBe(addLap);
  });

  it("keeps the laps array identity between ticks", () => {
    const { result } = renderHook(() => useStopwatch());
    act(() => result.current.start());
    act(() => result.current.addLap());
    const laps = result.current.laps;

    advance(1000);
    expect(result.current.laps).toBe(laps);
  });

  it("reset() stops and clears time and laps", () => {
    const { result } = renderHook(() => useStopwatch());
    act(() => result.current.start());
    advance(2000);
    act(() => result.current.addLap());

    act(() => result.current.reset());
    expect(result.current).toMatchObject({ elapsedMs: 0, isRunning: false, laps: [] });

    advance(5000);
    expect(result.current.elapsedMs).toBe(0);
  });

  it("starts on mount with autoStart, without double counting under StrictMode", () => {
    const { result } = renderHook(() => useStopwatch({ autoStart: true }), {
      wrapper: StrictMode,
    });
    expect(result.current.isRunning).toBe(true);

    advance(3000);
    expect(result.current.elapsedMs).toBe(3000);
  });

  it("respects intervalMs", () => {
    let renders = 0;
    const { result } = renderHook(() => {
      renders++;
      return useStopwatch({ intervalMs: 1000 });
    });
    act(() => result.current.start());
    const rendersAfterStart = renders;

    // Advance in separate steps: React batches everything inside one act() into one render.
    advance(1000);
    advance(1000);
    advance(1000);
    expect(result.current.elapsedMs).toBe(3000);
    expect(renders - rendersAfterStart).toBe(3);

    // No renders between ticks.
    advance(999);
    expect(renders - rendersAfterStart).toBe(3);
  });

  it("leaves no timer behind after unmount", () => {
    const { result, unmount } = renderHook(() => useStopwatch());
    act(() => result.current.start());

    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
