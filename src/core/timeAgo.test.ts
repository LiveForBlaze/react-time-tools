import { describe, expect, it } from "vitest";
import { formatTimeAgo, msUntilTimeAgoChange } from "./timeAgo";
import { DAY, HOUR, MINUTE, SECOND } from "./units";

const NOW = Date.parse("2026-03-01T12:00:00.000Z");
const ago = (ms: number, options = {}) =>
  formatTimeAgo(NOW - ms, { now: NOW, locale: "en", ...options });

describe("formatTimeAgo", () => {
  it.each([
    [30 * SECOND, "30 seconds ago"],
    [1 * SECOND, "1 second ago"],
    [59 * SECOND + 999, "59 seconds ago"],
    [90 * SECOND, "1 minute ago"],
    [59 * MINUTE + 59 * SECOND, "59 minutes ago"],
    [1 * HOUR, "1 hour ago"],
    [23 * HOUR + 59 * MINUTE, "23 hours ago"],
    [29 * DAY, "29 days ago"],
    [60 * DAY, "2 months ago"],
    [364 * DAY, "12 months ago"],
    [800 * DAY, "2 years ago"],
  ])("formats %d ms in the past as %j", (ms, expected) => {
    expect(ago(ms)).toBe(expected);
  });

  it("uses words like 'yesterday' and 'now' by default (numeric: auto)", () => {
    expect(ago(0)).toBe("now");
    expect(ago(500)).toBe("now");
    expect(ago(1 * DAY)).toBe("yesterday");
    expect(ago(45 * DAY)).toBe("last month");
    expect(ago(365 * DAY)).toBe("last year");
  });

  it("always uses numbers with numeric: always", () => {
    expect(ago(500, { numeric: "always" })).toBe("0 seconds ago");
    expect(ago(1 * DAY, { numeric: "always" })).toBe("1 day ago");
  });

  it("formats future dates", () => {
    expect(formatTimeAgo(NOW + 5 * MINUTE, { now: NOW, locale: "en" })).toBe("in 5 minutes");
    expect(formatTimeAgo(NOW + 1 * DAY, { now: NOW, locale: "en" })).toBe("tomorrow");
    expect(formatTimeAgo(NOW + 3 * HOUR + 59 * MINUTE, { now: NOW, locale: "en" })).toBe(
      "in 3 hours",
    );
  });

  it("supports locales and styles", () => {
    expect(ago(5 * MINUTE, { locale: "ru" })).toBe("5 минут назад");
    expect(ago(5 * MINUTE, { locale: "de" })).toBe("vor 5 Minuten");
    expect(ago(5 * MINUTE, { style: "short" })).toBe("5 min. ago");
  });

  it("accepts Date objects for both date and now", () => {
    expect(
      formatTimeAgo(new Date(NOW - 2 * HOUR), { now: new Date(NOW), locale: "en" }),
    ).toBe("2 hours ago");
  });

  it("returns null for an invalid date", () => {
    expect(formatTimeAgo(new Date("nope"), { now: NOW })).toBeNull();
    expect(formatTimeAgo(Number.NaN)).toBeNull();
  });
});

describe("msUntilTimeAgoChange", () => {
  const untilChange = (offsetMs: number) => msUntilTimeAgoChange(NOW + offsetMs, NOW);

  it("past: time until the count in the current unit goes up", () => {
    expect(untilChange(-30_400)).toBe(600);
    expect(untilChange(-90 * SECOND)).toBe(30 * SECOND);
    expect(untilChange(0)).toBe(SECOND);
  });

  it("past: stops at a unit switch that is not a multiple of the current unit", () => {
    // 362 days is "12 months ago". The next month step is day 390, but day 365 turns it
    // into "last year" first.
    expect(untilChange(-362 * DAY)).toBe(3 * DAY);
  });

  it("future: time until the count goes down", () => {
    // Exactly 5 s away reads "in 5 seconds"; 1 ms later it is 4.999 s, "in 4 seconds".
    expect(untilChange(5000)).toBe(1);
    expect(untilChange(5300)).toBe(301);
  });

  it("every predicted change is real and nothing changes before it", () => {
    for (const offset of [-17, -59_999, -3_599_000, -86_399_999, -30 * DAY + 5, 1, 61_000, 366 * DAY]) {
      const dateMs = NOW + offset;
      const delay = msUntilTimeAgoChange(dateMs, NOW);
      const text = (at: number) => formatTimeAgo(dateMs, { now: at, locale: "en", numeric: "always" });
      expect(text(NOW + delay - 1)).toBe(text(NOW));
      expect(text(NOW + delay)).not.toBe(text(NOW));
    }
  });
});
