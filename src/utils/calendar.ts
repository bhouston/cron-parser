/** Calendar and clock calculations without side effects. */

/**
 * Whether the year has a February 29.
 */
export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * The number of days of a month, where 1 is January. A leap year has a February 29.
 */
export function getLastDayOfMonth(month: number, isLeap: boolean): number {
  const days = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return days[month - 1] - (month === 2 && !isLeap ? 1 : 0);
}

/**
 * Turns an ISO weekday, from 1 for Monday to 7 for Sunday, into the one of cron, where Sunday is 0.
 */
export function toCronWeekday(weekday: number): number {
  return weekday === 7 ? 0 : weekday;
}

/**
 * Whether the same weekday does not come again in the month.
 */
export function isInLastWeek(day: number, lastDay: number): boolean {
  return day > lastDay - 7;
}

/**
 * Whether a day is the last one from Monday to Friday of its month.
 */
export function isLastBusinessDay(weekday: number, day: number, lastDay: number): boolean {
  if (weekday === 0 || weekday === 6) {
    return false;
  }

  // Every remaining day of the month after this one must be a weekend day
  for (let offset = 1; day + offset <= lastDay; offset++) {
    const remainingWeekday = (weekday + offset) % 7;
    if (remainingWeekday !== 0 && remainingWeekday !== 6) {
      return false;
    }
  }

  return true;
}

/**
 * The hours that the clock moved forward, across midnight if necessary.
 */
export function getHoursAdvanced(from: number, to: number): number {
  return (to - from + 24) % 24;
}

/**
 * The hour after this one, where 0 comes after 23.
 */
export function getNextHour(hour: number): number {
  return (hour + 1) % 24;
}

/**
 * How far the clock was set back, or 0 if it was not.
 */
export function getBackwardShift(earlierOffset: number, offset: number): number {
  return Math.max(0, earlierOffset - offset);
}

/**
 * Whether a day is the given occurrence of its weekday in the month. An occurrence of 0 means any.
 */
export function isNthWeekday(nthDay: number, day: number): boolean {
  return nthDay <= 0 || Math.ceil(day / 7) === nthDay;
}

/**
 * Combines the matches of the two day fields. If both are restricted, one match is enough.
 */
export function combineDayMatches(
  isDayOfMonthWildcard: boolean,
  isDayOfWeekWildcard: boolean,
  matchesDayOfMonth: boolean,
  matchesDayOfWeek: boolean,
): boolean {
  // Rule 1: Both "day of month" and "day of week" are restricted; one or both must match the current day.
  if (!isDayOfMonthWildcard && !isDayOfWeekWildcard && (matchesDayOfMonth || matchesDayOfWeek)) {
    return true;
  }

  // Rule 2: "day of month" restricted and "day of week" not restricted; "day of month" must match the current day.
  if (matchesDayOfMonth && isDayOfWeekWildcard) {
    return true;
  }

  // Rule 3: "day of month" is a wildcard, "day of week" is not a wildcard, and "day of week" matches the current day.
  if (isDayOfMonthWildcard && !isDayOfWeekWildcard && matchesDayOfWeek) {
    return true;
  }

  // If none of the rules match, the match is rejected.
  return false;
}

/**
 * Whether a time lies in a range, where a missing end does not limit it.
 */
export function isInTimeSpan(time: number, start: number | null, end: number | null): boolean {
  if (start !== null && time < start) {
    return false;
  }
  return !(end !== null && time > end);
}

/**
 * Whether the schedule has one of the hours from `from` up to but not including `landing`, across midnight if necessary.
 */
export function isSkippedHourScheduled(from: number, landing: number, hours: readonly number[]): boolean {
  for (let skipped = from; skipped !== landing; skipped = (skipped + 1) % 24) {
    if (hours.some((hour) => hour === skipped)) {
      return true;
    }
  }
  return false;
}

/**
 * Finds a second at which `isLater` starts to hold, and returns the second before it.
 * The second 0 is left out of the last guarantee, because `isLater` can get it as -0.
 */
export function findLastSecondBefore(earlier: number, later: number, isLater: (second: number) => boolean): number {
  let low = earlier;
  let high = later;
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (isLater(middle)) {
      high = middle;
    } else {
      low = middle;
    }
  }
  return low;
}
