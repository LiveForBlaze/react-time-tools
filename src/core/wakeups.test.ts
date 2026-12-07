import { beforeEach, describe, expect, it, vi } from "vitest";
import { startWakeups } from "./wakeups";

beforeEach(() => {
  vi.useFakeTimers();
});

function setVisibility(state: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => state,
  });
  document.dispatchEvent(new Event("visibilitychange"));
}

describe("startWakeups", () => {
  it("wakes after each delay returned by getDelayMs", () => {
    const delays = [100, 250, null];
    const onWake = vi.fn();
    startWakeups(() => delays.shift() ?? null, onWake);

    vi.advanceTimersByTime(99);
    expect(onWake).toHaveBeenCalledTimes(0);
    vi.advanceTimersByTime(1);
    expect(onWake).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(250);
    expect(onWake).toHaveBeenCalledTimes(2);

    // getDelayMs returned null: the chain is over.
    vi.advanceTimersByTime(60_000);
    expect(onWake).toHaveBeenCalledTimes(2);
  });

  it("wakes immediately when the tab becomes visible, then reschedules", () => {
    const onWake = vi.fn();
    startWakeups(() => 1000, onWake);

    vi.advanceTimersByTime(400);
    setVisibility("hidden");
    expect(onWake).toHaveBeenCalledTimes(0);

    setVisibility("visible");
    expect(onWake).toHaveBeenCalledTimes(1);

    // The old timer (due 600 ms from now) was replaced by a fresh 1000 ms one.
    vi.advanceTimersByTime(999);
    expect(onWake).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(onWake).toHaveBeenCalledTimes(2);
  });

  it("stops waking and listening after stop()", () => {
    const onWake = vi.fn();
    const stop = startWakeups(() => 1000, onWake);

    stop();
    vi.advanceTimersByTime(5000);
    setVisibility("visible");
    expect(onWake).not.toHaveBeenCalled();
  });

  it("clamps delays that exceed the setTimeout maximum", () => {
    const setTimeoutSpy = vi.spyOn(globalThis, "setTimeout");
    startWakeups(() => 10 ** 12, () => {});

    expect(setTimeoutSpy).toHaveBeenLastCalledWith(expect.any(Function), 2_147_483_647);
  });

  it("treats negative delays as zero", () => {
    const delays: Array<number | null> = [-50, null];
    const onWake = vi.fn();
    startWakeups(() => delays.shift() ?? null, onWake);

    vi.advanceTimersByTime(0);
    expect(onWake).toHaveBeenCalledTimes(1);
  });
});
