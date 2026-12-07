import { act } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  useCountdown,
  useNow,
  useSimulatedClock,
  useStopwatch,
  useTimeAgo,
  useTimeUntil,
  useTimeWindow,
} from "./index";

const NOW = Date.parse("2026-03-01T12:00:00.000Z");

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

/** Every hook whose value depends on the clock, rendered as text. */
function ClockDependent() {
  const now = useNow();
  const until = useTimeUntil(NOW + 90_000);
  const ago = useTimeAgo(NOW - 5 * 60_000, { locale: "en" });
  const open = useTimeWindow({ start: "09:00", end: "18:00" });
  const simulated = useSimulatedClock();
  return (
    <ul>
      <li data-testid="now">{now ? now.toISOString() : "unknown"}</li>
      <li data-testid="until">{until.remainingMs ?? "unknown"}</li>
      <li data-testid="reached">{String(until.isReached)}</li>
      <li data-testid="ago">{ago ?? "unknown"}</li>
      <li data-testid="open">{open === null ? "unknown" : String(open)}</li>
      <li data-testid="simulated">{simulated.time ? simulated.time.toISOString() : "unknown"}</li>
    </ul>
  );
}

/** Hooks whose first render does not depend on the clock. */
function ClockIndependent() {
  const countdown = useCountdown({ durationMs: 90_000, autoStart: true });
  const stopwatch = useStopwatch({ autoStart: true });
  const simulated = useSimulatedClock({ startAt: Date.parse("2000-01-01T00:00:00Z") });
  return (
    <ul>
      <li data-testid="countdown">{countdown.remainingMs}</li>
      <li data-testid="stopwatch">{stopwatch.elapsedMs}</li>
      <li data-testid="simulated">{simulated.time?.toISOString()}</li>
    </ul>
  );
}

const text = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`)?.textContent;

/** Server-renders `ui` at one time and hydrates it at a later one, collecting any errors. */
function hydrateLater(ui: React.ReactElement, laterMs: number) {
  const html = renderToString(ui);
  const container = document.createElement("div");
  container.innerHTML = html;
  document.body.append(container);

  vi.setSystemTime(NOW + laterMs);
  const errors: unknown[] = [];
  const consoleError = vi.spyOn(console, "error").mockImplementation((...args) => {
    errors.push(args);
  });
  act(() => {
    hydrateRoot(container, ui, { onRecoverableError: (error) => errors.push(error) });
  });
  consoleError.mockRestore();

  return { html, container, errors };
}

describe("server rendering", () => {
  it("renders clock-dependent values as unknown on the server", () => {
    const html = renderToString(<ClockDependent />);
    const container = document.createElement("div");
    container.innerHTML = html;

    for (const id of ["now", "until", "ago", "open", "simulated"]) {
      expect(text(container, id), id).toBe("unknown");
    }
    expect(text(container, "reached")).toBe("false");
  });

  it("hydrates without mismatch even though the client clock differs, then shows real values", () => {
    // The client hydrates 7.3 s after the server rendered.
    const { container, errors } = hydrateLater(<ClockDependent />, 7300);

    expect(errors).toEqual([]);
    expect(text(container, "now")).toBe("2026-03-01T12:00:07.000Z");
    expect(text(container, "until")).toBe("83000");
    expect(text(container, "ago")).toBe("5 minutes ago");
    expect(text(container, "open")).toBe("true");
    expect(text(container, "simulated")).toBe("2026-03-01T12:00:07.300Z");
  });

  it("keeps ticking after hydration", () => {
    const { container } = hydrateLater(<ClockDependent />, 7300);

    act(() => vi.advanceTimersByTime(700));
    expect(text(container, "now")).toBe("2026-03-01T12:00:08.000Z");
    expect(text(container, "until")).toBe("82000");
  });

  it("renders clock-independent hooks with real values on the server", () => {
    const html = renderToString(<ClockIndependent />);
    const container = document.createElement("div");
    container.innerHTML = html;

    expect(text(container, "countdown")).toBe("90000");
    expect(text(container, "stopwatch")).toBe("0");
    expect(text(container, "simulated")).toBe("2000-01-01T00:00:00.000Z");
  });

  it("hydrates clock-independent hooks without mismatch and starts them", () => {
    const { container, errors } = hydrateLater(<ClockIndependent />, 7300);
    expect(errors).toEqual([]);

    // autoStart begins at hydration, not at server render time.
    act(() => vi.advanceTimersByTime(2000));
    expect(text(container, "countdown")).toBe("88000");
    expect(text(container, "stopwatch")).toBe("2000");
    expect(text(container, "simulated")).toBe("2000-01-01T00:00:02.000Z");
  });
});
