const TIME_OF_DAY = /^([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * Parses a 24-hour `"HH:mm"` string into minutes since midnight.
 *
 * @throws {RangeError} If the string is not exactly `"HH:mm"` between 00:00 and 23:59.
 */
export function parseTimeOfDay(value: string): number {
  const match = TIME_OF_DAY.exec(value);
  if (!match) {
    throw new RangeError(
      `react-time-tools: expected a 24-hour "HH:mm" time such as "09:00", got ${JSON.stringify(value)}`,
    );
  }
  return Number(match[1]) * 60 + Number(match[2]);
}

/**
 * Whether `minuteOfDay` falls in the daily window from `startMinute` (inclusive) to
 * `endMinute` (exclusive). A start later than the end means the window crosses midnight.
 * Equal start and end is an empty window.
 */
export function isWithinWindow(
  minuteOfDay: number,
  startMinute: number,
  endMinute: number,
): boolean {
  if (startMinute <= endMinute) {
    return minuteOfDay >= startMinute && minuteOfDay < endMinute;
  }
  return minuteOfDay >= startMinute || minuteOfDay < endMinute;
}

/**
 * Returns a function that gives the wall-clock minute of the day (0–1439) at an epoch
 * time, in the given IANA time zone or, without one, in the local time zone.
 *
 * @throws {RangeError} If the time zone is unknown.
 */
export function createMinuteOfDay(timeZone?: string): (epochMs: number) => number {
  if (timeZone === undefined) {
    return (epochMs) => {
      const date = new Date(epochMs);
      return date.getHours() * 60 + date.getMinutes();
    };
  }

  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  return (epochMs) => {
    let hour = 0;
    let minute = 0;
    for (const part of formatter.formatToParts(epochMs)) {
      if (part.type === "hour") hour = Number(part.value);
      else if (part.type === "minute") minute = Number(part.value);
    }
    return hour * 60 + minute;
  };
}
