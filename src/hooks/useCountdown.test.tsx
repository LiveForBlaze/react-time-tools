import { act, renderHook } from "@testing-library/react";
import { StrictMode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useCountdown } from "./useCountdown";

const NOW = Date.parse("2026-03-01T12:00:00.000Z");

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe("useCountdown", () => {
  it("starts idle at the full duration", () => {
    const { result } = renderHook(() => useCountdown({ durationMs: 90_000 }));

    expect(result.current.remainingMs).toBe(90_000);
    expect(result.current.parts).toMatchObject({ minutes: 1, seconds: 30 });
    expect(result.current.isRunning).toBe(false);
    expect(result.current.isFinished).toBe(false);

    advance(5000);
    expect(result.current.remainingMs).toBe(90_000);
  });

  it("counts 3, 2, 1, 0 and then finishes", () => {
    const onEnd = vi.fn();
    const { result } = renderHook(() => useCountdown({ durationMs: 3000, onEnd }));
    act(() => result.current.start());
    expect(result.current.isRunning).toBe(true);

    const seen = [result.current.remainingMs];
    for (let i = 0; i < 3; i++) {
      advance(1000);
      seen.push(result.current.remainingMs);
    }

    expect(seen).toEqual([3000, 2000, 1000, 0]);
    expect(result.current.isRunning).toBe(false);
    expect(result.current.isFinished).toBe(true);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("stays correct when the clock moves on while timers are suspended", () => {
    // 0.x counted timer ticks, so a throttled background tab made it run slow.
    const { result } = renderHook(() => useCountdown({ durationMs: 60_000 }));
    act(() => result.current.start());

    act(() => {
      vi.setSystemTime(NOW + 45_000);
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(result.current.remainingMs).toBe(15_000);
  });

  it("finishes and calls onEnd if the end passed while timers were suspended", () => {
    const onEnd = vi.fn();
    const { result } = renderHook(() => useCountdown({ durationMs: 60_000, onEnd }));
    act(() => result.current.start());

    act(() => {
      vi.setSystemTime(NOW + 5 * 60_000);
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(result.current).toMatchObject({ remainingMs: 0, isFinished: true, isRunning: false });
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("calls onEnd exactly once under StrictMode", () => {
    const onEnd = vi.fn();
    renderHook(() => useCountdown({ durationMs: 2000, autoStart: true, onEnd }), {
      wrapper: StrictMode,
    });

    advance(2000);
    expect(onEnd).toHaveBeenCalledTimes(1);
    advance(10_000);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("does not restart when onEnd changes, and calls the latest one", () => {
    const first = vi.fn();
    const second = vi.fn();
    const { result, rerender } = renderHook(
      ({ onEnd }) => useCountdown({ durationMs: 3000, onEnd }),
      { initialProps: { onEnd: first } },
    );
    act(() => result.current.start());

    advance(2000);
    rerender({ onEnd: second });
    expect(result.current.remainingMs).toBe(1000);

    advance(1000);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it("pauses at the exact remaining time and resumes from it", () => {
    const { result } = renderHook(() => useCountdown({ durationMs: 10_000 }));
    act(() => result.current.start());

    advance(2500); // 7500 ms left
    act(() => result.current.pause());
    expect(result.current.isRunning).toBe(false);
    expect(result.current.remainingMs).toBe(8000);

    advance(60_000);
    expect(result.current.remainingMs).toBe(8000);

    act(() => result.current.start());
    advance(499);
    expect(result.current.remainingMs).toBe(8000);
    advance(1); // 7000 ms left
    expect(result.current.remainingMs).toBe(7000);
  });

  it("reset() stops and returns to the full duration", () => {
    const onEnd = vi.fn();
    const { result } = renderHook(() => useCountdown({ durationMs: 5000, onEnd }));
    act(() => result.current.start());
    advance(3000);

    act(() => result.current.reset());
    expect(result.current).toMatchObject({ remainingMs: 5000, isRunning: false });

    advance(10_000);
    expect(result.current.remainingMs).toBe(5000);
    expect(onEnd).not.toHaveBeenCalled();
  });

  it("reset(durationMs) sets a different duration for the next run", () => {
    const { result } = renderHook(() => useCountdown({ durationMs: 5000 }));

    act(() => result.current.reset(30_000));
    expect(result.current.remainingMs).toBe(30_000);

    act(() => result.current.start());
    advance(1000);
    expect(result.current.remainingMs).toBe(29_000);
  });

  it("reset() then start() in the same handler restarts a running countdown", () => {
    const { result } = renderHook(() => useCountdown({ durationMs: 5000 }));
    act(() => result.current.start());
    advance(3300);

    act(() => {
      result.current.reset();
      result.current.start();
    });
    expect(result.current).toMatchObject({ remainingMs: 5000, isRunning: true });

    // Ticks are aligned to the new run, not to the old one.
    advance(999);
    expect(result.current.remainingMs).toBe(5000);
    advance(1);
    expect(result.current.remainingMs).toBe(4000);
  });

  it("restarts after finishing with reset() then start()", () => {
    const onEnd = vi.fn();
    const { result } = renderHook(() => useCountdown({ durationMs: 1000, onEnd }));
    act(() => result.current.start());
    advance(1000);

    // start() alone does nothing once finished.
    act(() => result.current.start());
    expect(result.current.isRunning).toBe(false);

    act(() => {
      result.current.reset();
      result.current.start();
    });
    advance(1000);
    expect(onEnd).toHaveBeenCalledTimes(2);
  });

  it("starts on mount with autoStart", () => {
    const { result } = renderHook(() => useCountdown({ durationMs: 5000, autoStart: true }));
    expect(result.current.isRunning).toBe(true);

    advance(2000);
    expect(result.current.remainingMs).toBe(3000);
  });

  it("returns stable start, pause and reset", () => {
    const { result } = renderHook(() => useCountdown({ durationMs: 5000 }));
    const { start, pause, reset } = result.current;

    act(() => result.current.start());
    advance(2000);

    expect(result.current.start).toBe(start);
    expect(result.current.pause).toBe(pause);
    expect(result.current.reset).toBe(reset);
  });

  it("applies a changed durationMs on the next reset, not to the current run", () => {
    const { result, rerender } = renderHook(
      ({ durationMs }) => useCountdown({ durationMs }),
      { initialProps: { durationMs: 5000 } },
    );
    act(() => result.current.start());
    advance(1000);

    rerender({ durationMs: 60_000 });
    expect(result.current.remainingMs).toBe(4000);

    act(() => result.current.reset());
    expect(result.current.remainingMs).toBe(60_000);
  });

  it("supports sub-second intervals", () => {
    const { result } = renderHook(() => useCountdown({ durationMs: 1000, intervalMs: 100 }));
    act(() => result.current.start());

    advance(250);
    expect(result.current.remainingMs).toBe(800);
    expect(result.current.parts.milliseconds).toBe(800);
  });

  it("leaves no timer behind after unmount", () => {
    const { result, unmount } = renderHook(() => useCountdown({ durationMs: 5000 }));
    act(() => result.current.start());

    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
