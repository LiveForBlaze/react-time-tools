import { describe, expect, it } from "vitest";
import { toTimeParts } from "./timeParts";

describe("toTimeParts", () => {
  it("splits a duration into days, hours, minutes, seconds and milliseconds", () => {
    // 1 day + 2 hours + 3 minutes + 4 seconds + 5 ms
    expect(toTimeParts(93_784_005)).toEqual({
      days: 1,
      hours: 2,
      minutes: 3,
      seconds: 4,
      milliseconds: 5,
    });
  });

  it("returns zeros for zero", () => {
    expect(toTimeParts(0)).toEqual({
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      milliseconds: 0,
    });
  });

  it("treats negative and non-finite input as zero", () => {
    const zero = toTimeParts(0);
    expect(toTimeParts(-5000)).toEqual(zero);
    expect(toTimeParts(Number.NaN)).toEqual(zero);
    expect(toTimeParts(Number.POSITIVE_INFINITY)).toEqual(zero);
  });

  it("drops fractions of a millisecond", () => {
    expect(toTimeParts(1500.9)).toMatchObject({ seconds: 1, milliseconds: 500 });
  });

  it("keeps hours under 24 and minutes and seconds under 60", () => {
    expect(toTimeParts(86_399_999)).toEqual({
      days: 0,
      hours: 23,
      minutes: 59,
      seconds: 59,
      milliseconds: 999,
    });
  });
});
