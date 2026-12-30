/** Calculations with the values of a field. */
import { getLastDayOfMonth } from './calendar';

/**
 * Whether a list has the value.
 */
export function hasValue(value: number, values: readonly number[]): boolean {
  return values.some((element) => element === value);
}

/**
 * Finds the next value in a sorted list, or the previous one if `reverse` is true.
 */
export function findNearestValue(values: readonly number[], currentValue: number, reverse: boolean): number | null {
  if (reverse) {
    for (let i = values.length - 1; i >= 0; i--) {
      if (values[i] < currentValue) return values[i];
    }
    return null;
  }

  for (let i = 0; i < values.length; i++) {
    if (values[i] > currentValue) return values[i];
  }
  return null;
}

/**
 * The first value of a sorted list, or the last one if `reverse` is true.
 */
export function getMinOrMax(values: readonly number[], reverse: boolean): number {
  return values[reverse ? values.length - 1 : 0];
}

/**
 * Whether a list has every whole number of a range.
 */
export function coversRange(values: readonly number[], min: number, max: number): boolean {
  for (let value = min; value <= max; value++) {
    if (!values.some((element) => element === value)) return false;
  }
  return true;
}

/**
 * Whether a text selects the last weekday, such as `5L` for the last Friday of the month.
 */
export function isLastWeekdayValue(value: string): boolean {
  return /^[0-7]?L$/.test(value);
}

/**
 * Whether the written field or its values contain a "last" character. `LW` is another one.
 */
export function hasLastCharacter(rawValue: string, hasLastValue: boolean): boolean {
  return rawValue.replaceAll('LW', '').includes('L') || hasLastValue;
}

export function isValidNthDay(nthDay: number): boolean {
  return Number.isInteger(nthDay) && nthDay >= 0 && nthDay <= 5;
}

/**
 * The number of days of the longest month in a list.
 */
export function getLongestMonth(months: readonly number[], isLeap: boolean): number {
  let longest = 0;
  for (let i = 0; i < months.length; i++) {
    const days = getLastDayOfMonth(months[i], isLeap);
    if (days > longest) longest = days;
  }
  return longest;
}

/**
 * Finds a value that a list has more than once.
 */
export function findDuplicate(values: readonly number[]): number | undefined {
  for (let i = 0; i < values.length; i++) {
    if (values.indexOf(values[i]) !== i) return values[i];
  }
  return undefined;
}

/**
 * The weekdays without 7, which is Sunday like 0. A list with 7 needs 0 too, or Sunday gets lost.
 */
export function removeSundayAlias(values: readonly number[]): number[] {
  return values.filter((value) => value !== 7);
}
