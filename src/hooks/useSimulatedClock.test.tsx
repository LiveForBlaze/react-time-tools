import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useSimulatedClock } from "./useSimulatedClock";

const NOW = Date.parse("2026-03-01T12:00:00.000Z");

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe("useSimulatedClock", () => {
  it("starts at the real time and runs at normal speed by default", () => {
    const { result } = renderHook(() => useSimulatedClock());
    expect(result.current.time?.getTime()).toBe(NOW);
    expect(result.current.speed).toBe(1);

    advance(3000);
    expect(result.current.time?.getTime()).toBe(NOW + 3000);
  });

  it("runs faster with initialSpeed", () => {
    const { result } = renderHook(() => useSimulatedClock({ initialSpeed: 60 }));

    advance(2000);
    expect(result.current.time?.getTime()).toBe(NOW + 120_000);
  });

  it("does not jump when the speed changes", () => {
    const { result } = renderHook(() => useSimulatedClock({ initialSpeed: 2 }));

    advance(10_000);
    expect(result.current.time?.getTime()).toBe(NOW + 20_000);

    // In 0.x this snapped the simulated time back to the real time.
    act(() => result.current.setSpeed(1));
    expect(result.current.speed).toBe(1);
    expect(result.current.time?.getTime()).toBe(NOW + 20_000);

    advance(5000);
    expect(result.current.time?.getTime()).toBe(NOW + 25_000);
  });

  it("keeps simulated time when the speed changes between ticks", () => {
    const { result } = renderHook(() => useSimulatedClock({ initialSpeed: 10 }));

    advance(1500); // last render was at 1000 ms; 500 ms more have passed unrendered
    act(() => result.current.setSpeed(1));
    expect(result.current.time?.getTime()).toBe(NOW + 15_000);
  });

  it("pauses at speed 0 and resumes without losing its place", () => {
    const { result } = renderHook(() => useSimulatedClock());

    advance(2000);
    act(() => result.current.setSpeed(0));
    advance(60_000);
    expect(result.current.time?.getTime()).toBe(NOW + 2000);

    act(() => result.current.setSpeed(1));
    advance(1000);
    expect(result.current.time?.getTime()).toBe(NOW + 3000);
  });

  it("runs backwards with a negative speed", () => {
    const { result } = renderHook(() => useSimulatedClock({ initialSpeed: -1 }));

    advance(4000);
    expect(result.current.time?.getTime()).toBe(NOW - 4000);
  });

  it("starts from startAt", () => {
    const startAt = new Date("2000-01-01T00:00:00Z");
    const { result } = renderHook(() => useSimulatedClock({ startAt, initialSpeed: 2 }));
    expect(result.current.time?.getTime()).toBe(startAt.getTime());

    advance(1000);
    expect(result.current.time?.getTime()).toBe(startAt.getTime() + 2000);
  });

  it("updates every intervalMs of real time", () => {
    const { result } = renderHook(() => useSimulatedClock({ intervalMs: 250 }));

    advance(250);
    expect(result.current.time?.getTime()).toBe(NOW + 250);
  });

  it("returns a stable setSpeed", () => {
    const { result } = renderHook(() => useSimulatedClock());
    const first = result.current.setSpeed;

    advance(3000);
    act(() => result.current.setSpeed(5));
    expect(result.current.setSpeed).toBe(first);
  });

  it("returns a null time for an invalid startAt", () => {
    const { result } = renderHook(() => useSimulatedClock({ startAt: new Date("nope") }));

    expect(result.current.time).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("rejects a non-finite speed", () => {
    const { result } = renderHook(() => useSimulatedClock());

    expect(() => result.current.setSpeed(Number.NaN)).toThrow(RangeError);
  });
});
