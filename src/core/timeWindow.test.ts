import { describe, expect, it } from "vitest";
import { createMinuteOfDay, isWithinWindow, parseTimeOfDay } from "./timeWindow";

describe("parseTimeOfDay", () => {
  it("parses HH:mm into minutes since midnight", () => {
    expect(parseTimeOfDay("00:00")).toBe(0);
    expect(parseTimeOfDay("09:30")).toBe(570);
    expect(parseTimeOfDay("23:59")).toBe(1439);
  });

  it.each(["9:30", "24:00", "12:60", "12:5", "noon", "", "09:30:00", " 09:30"])(
    "throws RangeError for %j",
    (value) => {
      expect(() => parseTimeOfDay(value)).toThrow(RangeError);
    },
  );
});

describe("isWithinWindow", () => {
  it("includes start and excludes end", () => {
    expect(isWithinWindow(539, 540, 1080)).toBe(false);
    expect(isWithinWindow(540, 540, 1080)).toBe(true);
    expect(isWithinWindow(1079, 540, 1080)).toBe(true);
    expect(isWithinWindow(1080, 540, 1080)).toBe(false);
  });

  it("wraps past midnight when start is later than end", () => {
    const start = 22 * 60;
    const end = 6 * 60;
    expect(isWithinWindow(23 * 60, start, end)).toBe(true);
    expect(isWithinWindow(0, start, end)).toBe(true);
    expect(isWithinWindow(5 * 60 + 59, start, end)).toBe(true);
    expect(isWithinWindow(6 * 60, start, end)).toBe(false);
    expect(isWithinWindow(12 * 60, start, end)).toBe(false);
    expect(isWithinWindow(21 * 60 + 59, start, end)).toBe(false);
  });

  it("is empty when start equals end", () => {
    expect(isWithinWindow(540, 540, 540)).toBe(false);
    expect(isWithinWindow(0, 540, 540)).toBe(false);
  });
});

describe("createMinuteOfDay", () => {
  const at = Date.parse("2026-03-01T12:34:56.000Z");

  it("uses the local time zone by default (UTC in tests)", () => {
    expect(createMinuteOfDay()(at)).toBe(12 * 60 + 34);
  });

  it("converts to the given IANA time zone", () => {
    expect(createMinuteOfDay("America/New_York")(at)).toBe(7 * 60 + 34);
    expect(createMinuteOfDay("Asia/Kolkata")(at)).toBe(18 * 60 + 4);
    expect(createMinuteOfDay("UTC")(Date.parse("2026-03-01T00:00:00Z"))).toBe(0);
  });

  it("throws RangeError for an unknown time zone", () => {
    expect(() => createMinuteOfDay("Mars/Olympus_Mons")).toThrow(RangeError);
  });
});
