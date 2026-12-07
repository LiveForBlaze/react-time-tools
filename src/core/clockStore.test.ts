import { beforeEach, describe, expect, it, vi } from "vitest";
import { createClockStore } from "./clockStore";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(10_000);
});

// A store whose value is the current second.
const secondsStore = () =>
  createClockStore(
    (now) => Math.floor(now / 1000),
    (now) => 1000 - (now % 1000),
  );

describe("createClockStore", () => {
  it("reads the value for the current time and caches it between wake-ups", () => {
    const store = secondsStore();

    expect(store.read()).toBe(10);
    // The clock moves, but nothing has woken the store: the snapshot must stay stable.
    vi.setSystemTime(10_999);
    expect(store.read()).toBe(10);
  });

  it("notifies the subscriber exactly when the value changes", () => {
    const store = secondsStore();
    const notify = vi.fn();
    store.subscribe(notify);

    vi.advanceTimersByTime(999);
    expect(notify).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(notify).toHaveBeenCalledTimes(1);
    expect(store.read()).toBe(11);
  });

  it("does not notify when a wake-up produces the same value", () => {
    // Wakes every 100 ms, but the value only changes every second.
    const store = createClockStore(
      (now) => Math.floor(now / 1000),
      () => 100,
    );
    const notify = vi.fn();
    store.subscribe(notify);

    vi.advanceTimersByTime(900);
    expect(notify).not.toHaveBeenCalled();
    vi.advanceTimersByTime(100);
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it("refreshes on subscribe if the value went stale since it was read", () => {
    const store = secondsStore();
    expect(store.read()).toBe(10);

    // Time passes between render (read) and effect (subscribe).
    vi.setSystemTime(12_500);
    const notify = vi.fn();
    store.subscribe(notify);

    expect(notify).toHaveBeenCalledTimes(1);
    expect(store.read()).toBe(12);
  });

  it("stops notifying after unsubscribe", () => {
    const store = secondsStore();
    const notify = vi.fn();
    const unsubscribe = store.subscribe(notify);

    unsubscribe();
    vi.advanceTimersByTime(5000);
    expect(notify).not.toHaveBeenCalled();
  });
});
