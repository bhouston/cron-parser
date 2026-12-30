/** Calendar and clock calculations without side effects. VerifyScript checks their contracts, see VERIFYSCRIPT.md. */

/**
 * Whether the year has a February 29.
 * @requires Number.isInteger(year) && year >= -300000 && year <= 300000
 * @ensures fourth: !result || year % 4 === 0
 * @ensures century: year % 100 !== 0 || result === (year % 400 === 0)
 * @ensures usual: year % 4 !== 0 || year % 100 === 0 || result
 */
export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * The number of days of a month, where 1 is January. A leap year has a February 29.
 * @requires Number.isInteger(month) && month >= 1 && month <= 12
 * @ensures range: result >= 28 && result <= 31
 * @ensures february: month !== 2 || result === (isLeap ? 29 : 28)
 * @ensures short: !(month === 4 || month === 6 || month === 9 || month === 11) || result === 30
 * @ensures long: month === 2 || month === 4 || month === 6 || month === 9 || month === 11 || result === 31
 */
export function getLastDayOfMonth(month: number, isLeap: boolean): number {
  const days = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return days[month - 1] - (month === 2 && !isLeap ? 1 : 0);
}

/**
 * Turns an ISO weekday, from 1 for Monday to 7 for Sunday, into the one of cron, where Sunday is 0.
 * @requires Number.isInteger(weekday) && weekday >= 1 && weekday <= 7
 * @ensures range: result >= 0 && result <= 6
 * @ensures same: (weekday - result) % 7 === 0
 */
export function toCronWeekday(weekday: number): number {
  return weekday === 7 ? 0 : weekday;
}

/**
 * Whether the same weekday does not come again in the month.
 * @requires Number.isInteger(day) && Number.isInteger(lastDay)
 * @requires day >= 1 && day <= lastDay && lastDay >= 28 && lastDay <= 31
 * @ensures result === !(day + 7 <= lastDay)
 */
export function isInLastWeek(day: number, lastDay: number): boolean {
  return day > lastDay - 7;
}

/**
 * Whether a day is the last one from Monday to Friday of its month.
 * @numeric int
 * @requires weekday >= 0 && weekday <= 6
 * @requires day >= 1 && day <= lastDay && lastDay >= 28 && lastDay <= 31
 * @ensures business: !result || (weekday >= 1 && weekday <= 5)
 * @ensures lastDay: day !== lastDay || result === (weekday >= 1 && weekday <= 5)
 * @ensures friday: weekday !== 5 || result === (day + 3 > lastDay)
 * @ensures others: weekday === 5 || !result || day === lastDay
 */
export function isLastBusinessDay(weekday: number, day: number, lastDay: number): boolean {
  if (weekday === 0 || weekday === 6) {
    return false;
  }

  // Every remaining day of the month after this one must be a weekend day
  /**
   * @invariant offset >= 1 && day + offset <= lastDay + 1
   * @invariant offset === 1 || (weekday === 5 && offset <= 3)
   * @decreases lastDay - day - offset + 1
   */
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
 * @numeric int
 * @requires from >= 0 && from <= 23 && to >= 0 && to <= 23
 * @ensures range: result >= 0 && result <= 23
 * @ensures arrives: (from + result) % 24 === to
 */
export function getHoursAdvanced(from: number, to: number): number {
  return (to - from + 24) % 24;
}

/**
 * The hour after this one, where 0 comes after 23.
 * @requires Number.isInteger(hour) && hour >= 0 && hour <= 23
 * @ensures range: result >= 0 && result <= 23
 * @ensures next: result === hour + 1 || (hour === 23 && result === 0)
 */
export function getNextHour(hour: number): number {
  return (hour + 1) % 24;
}

/**
 * How far the clock was set back, or 0 if it was not.
 * @requires Number.isFinite(earlierOffset) && Number.isFinite(offset)
 * @ensures range: result >= 0
 * @ensures same: earlierOffset > offset || result === 0
 * @ensures back: earlierOffset <= offset || result === earlierOffset - offset
 */
export function getBackwardShift(earlierOffset: number, offset: number): number {
  return Math.max(0, earlierOffset - offset);
}

/**
 * Whether a day is the given occurrence of its weekday in the month. An occurrence of 0 means any.
 * @numeric int
 * @requires day >= 1 && day <= 31 && nthDay >= 0 && nthDay <= 5
 * @ensures any: nthDay !== 0 || result
 * @ensures count: nthDay === 0 || result === (day > (nthDay - 1) * 7 && day <= nthDay * 7)
 */
export function isNthWeekday(nthDay: number, day: number): boolean {
  return nthDay <= 0 || Math.ceil(day / 7) === nthDay;
}

/**
 * Combines the matches of the two day fields. If both are restricted, one match is enough.
 * @ensures both: isDayOfMonthWildcard || isDayOfWeekWildcard || result === (matchesDayOfMonth || matchesDayOfWeek)
 * @ensures onlyMonth: isDayOfMonthWildcard || !isDayOfWeekWildcard || result === matchesDayOfMonth
 * @ensures onlyWeek: !isDayOfMonthWildcard || isDayOfWeekWildcard || !matchesDayOfMonth || !matchesDayOfWeek || result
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
 * @requires !Number.isNaN(time) && (start === null || !Number.isNaN(start)) && (end === null || !Number.isNaN(end))
 * @ensures start: start === null || !(time < start) || !result
 * @ensures end: end === null || !(time > end) || !result
 * @ensures inside: result || (start !== null && time < start) || (end !== null && time > end)
 */
export function isInTimeSpan(time: number, start: number | null, end: number | null): boolean {
  if (start !== null && time < start) {
    return false;
  }
  return !(end !== null && time > end);
}

/**
 * Whether the schedule has one of the hours from `from` up to but not including `landing`, across midnight if necessary.
 * @numeric int
 * @requires from >= 0 && from <= 23 && landing >= 0 && landing <= 23
 * @ensures scheduled: !result || hours.some((hour) => hour >= 0 && hour <= 23 && hour !== landing)
 * @ensures first: from === landing || !hours.some((hour) => hour === from) || result
 * @ensures empty: from !== landing || !result
 */
export function isSkippedHourScheduled(from: number, landing: number, hours: readonly number[]): boolean {
  /**
   * @invariant skipped >= 0 && skipped <= 23
   * @invariant from !== landing || skipped === landing
   * @invariant skipped === from || !hours.some((hour) => hour === from)
   * @decreases (landing - skipped + 24) % 24
   */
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
 * @numeric int
 * @pure isLater
 * @requires earlier < later
 * @requires earlier >= -8640000000000 && later <= 8640000000000
 * @requires !isLater(earlier) && isLater(later)
 * @ensures range: result >= earlier && result < later
 * @ensures before: !isLater(result)
 * @ensures after: result === -1 || isLater(result + 1)
 */
export function findLastSecondBefore(earlier: number, later: number, isLater: (second: number) => boolean): number {
  let low = earlier;
  let high = later;
  /**
   * @invariant earlier <= low && low < high && high <= later
   * @invariant !isLater(low)
   * @invariant isLater(high)
   * @decreases high - low
   */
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
