/** Calculations with the values of a field. VerifyScript checks their contracts, see VERIFYSCRIPT.md. */
import { getLastDayOfMonth } from './calendar';

/**
 * Whether a list has the value.
 * @requires !Number.isNaN(value)
 * @ensures found: !result || values.includes(value)
 * @ensures missing: result || !values.includes(value)
 */
export function hasValue(value: number, values: readonly number[]): boolean {
  return values.some((element) => element === value);
}

/**
 * Finds the next value in a sorted list, or the previous one if `reverse` is true.
 * @requires !Number.isNaN(currentValue) && values.every((value) => !Number.isNaN(value))
 * @requires forall(0, values.length, (i) => forall(i, values.length, (j) => values[i] <= values[j]))
 * @ensures listed: result === null || values.some((value) => value === result)
 * @ensures next: reverse || result === null || (result > currentValue && values.every((value) => value <= currentValue || value >= result))
 * @ensures previous: !reverse || result === null || (result < currentValue && values.every((value) => value >= currentValue || value <= result))
 * @ensures none: result !== null || values.every((value) => reverse ? value >= currentValue : value <= currentValue)
 */
export function findNearestValue(values: readonly number[], currentValue: number, reverse: boolean): number | null {
  if (reverse) {
    /**
     * @invariant -1 <= i && i < values.length
     * @invariant forall(i + 1, values.length, (j) => values[j] >= currentValue)
     * @decreases i + 1
     */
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
 * @requires values.length > 0 && values.every((value) => !Number.isNaN(value))
 * @requires forall(0, values.length, (i) => forall(i, values.length, (j) => values[i] <= values[j]))
 * @ensures smallest: reverse || values.every((value) => result <= value)
 * @ensures largest: !reverse || values.every((value) => result >= value)
 */
export function getMinOrMax(values: readonly number[], reverse: boolean): number {
  return values[reverse ? values.length - 1 : 0];
}

/**
 * Whether a list has every whole number of a range.
 * @numeric int
 * @requires min >= 0 && max <= 59 && min <= max
 * @ensures result === forall(min, max + 1, (value) => values.some((element) => element === value))
 */
export function coversRange(values: readonly number[], min: number, max: number): boolean {
  /**
   * @invariant min <= value && value <= max + 1
   * @invariant forall(min, value, (seen) => values.some((element) => element === seen))
   * @decreases max + 1 - value
   */
  for (let value = min; value <= max; value++) {
    if (!values.some((element) => element === value)) return false;
  }
  return true;
}

/**
 * Whether a text selects the last weekday, such as `5L` for the last Friday of the month.
 * @ensures short: !result || value.length === 1 || value.length === 2
 * @ensures last: !result || value[value.length - 1] === 'L'
 * @ensures weekday: !result || value.length === 1 || (value[0] >= '0' && value[0] <= '7')
 * @ensures friday: value !== '5L' || result
 */
export function isLastWeekdayValue(value: string): boolean {
  return /^[0-7]?L$/.test(value);
}

/**
 * Whether the written field or its values contain a "last" character. `LW` is another one.
 * @requires !rawValue.includes('JUL')
 * @ensures values: !hasLastValue || result
 * @ensures none: rawValue.includes('L') || hasLastValue || !result
 * @ensures single: rawValue !== 'L' && rawValue !== '5L' && rawValue !== '1,FRIL' || result
 * @ensures weekday: rawValue !== 'LW' || result === hasLastValue
 */
export function hasLastCharacter(rawValue: string, hasLastValue: boolean): boolean {
  return rawValue.replaceAll('LW', '').includes('L') || hasLastValue;
}

/** @ensures result === (nthDay === 0 || nthDay === 1 || nthDay === 2 || nthDay === 3 || nthDay === 4 || nthDay === 5) */
export function isValidNthDay(nthDay: number): boolean {
  return Number.isInteger(nthDay) && nthDay >= 0 && nthDay <= 5;
}

/**
 * The number of days of the longest month in a list.
 * @numeric int
 * @requires months.length > 0 && months.length <= 12
 * @requires months.every((month) => month >= 1 && month <= 12)
 * @ensures range: result >= (isLeap ? 29 : 28) && result <= 31
 * @ensures february: result > (isLeap ? 29 : 28) || months.every((month) => month === 2)
 * @ensures short: result > 30 || months.every((month) => month === 2 || month === 4 || month === 6 || month === 9 || month === 11)
 * @ensures needed: result === (isLeap ? 29 : 28) || months.some((month) => month !== 2)
 */
export function getLongestMonth(months: readonly number[], isLeap: boolean): number {
  let longest = 0;
  /**
   * @invariant i >= 0 && i <= months.length
   * @invariant longest >= 0 && longest <= 31
   * @invariant i === 0 || longest >= (isLeap ? 29 : 28)
   * @invariant longest > (isLeap ? 29 : 28) || forall(0, i, (j) => months[j] === 2)
   * @invariant longest > 30 || forall(0, i, (j) => months[j] === 2 || months[j] === 4 || months[j] === 6 || months[j] === 9 || months[j] === 11)
   * @invariant longest <= (isLeap ? 29 : 28) || exists(0, i, (j) => months[j] !== 2)
   * @decreases months.length - i
   */
  for (let i = 0; i < months.length; i++) {
    const days = getLastDayOfMonth(months[i], isLeap);
    if (days > longest) longest = days;
  }
  return longest;
}

/**
 * Finds a value that a list has more than once.
 * @requires values.every((value) => !Number.isNaN(value))
 * @ensures twice: result === undefined || exists(0, values.length, (i) => exists(0, i, (j) => values[i] === values[j] && values[i] === result))
 * @ensures distinct: result !== undefined || forall(0, values.length, (i) => forall(0, i, (j) => values[i] !== values[j]))
 */
export function findDuplicate(values: readonly number[]): number | undefined {
  for (let i = 0; i < values.length; i++) {
    if (values.indexOf(values[i]) !== i) return values[i];
  }
  return undefined;
}

/**
 * The weekdays without 7, which is Sunday like 0. A list with 7 needs 0 too, or Sunday gets lost.
 * @requires !values.some((value) => value === 7) || values.some((value) => value === 0)
 * @ensures alias: result.every((value) => value !== 7)
 * @ensures kept: values.every((value) => value === 7 || Number.isNaN(value) || result.some((other) => other === value))
 * @ensures some: values.length === 0 || result.length >= 1
 */
export function removeSundayAlias(values: readonly number[]): number[] {
  return values.filter((value) => value !== 7);
}
