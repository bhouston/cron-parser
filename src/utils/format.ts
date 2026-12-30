/** Calculations for the text of a field. VerifyScript checks their contracts, see VERIFYSCRIPT.md. */

/**
 * Writes a single range that covers its field, or returns null if it does not.
 * @numeric int
 * @requires step >= 1 && step <= 59 && min >= 0 && max >= min && max <= 59 && start >= min && end >= start && end <= 59
 * @ensures partial: start === min || result === null
 * @ensures all: step !== 1 || start !== min || end < max || isRestrictedDay || result === '*' || result === '?'
 * @ensures restricted: step !== 1 || !isRestrictedDay || result === null
 * @ensures open: step === 1 || result === null || end + step > max
 * @ensures question: hasQuestionMark || result !== '?'
 */
export function formatFullRange(
  start: number,
  end: number,
  step: number,
  min: number,
  max: number,
  isRestrictedDay: boolean,
  hasQuestionMark: boolean,
): string | null {
  if (step === 1 && start === min && end >= max) {
    if (isRestrictedDay) {
      return null;
    }
    return hasQuestionMark ? '?' : '*';
  }
  if (step !== 1 && start === min && end >= max - step + 1) {
    return `*/${step}`;
  }
  return null;
}

/**
 * The values from a start to an end with a step.
 * @numeric int
 * @requires start >= 0 && start <= end && end <= 59 && step >= 1 && step <= 59
 * @ensures range: result.every((value) => value >= start && value <= end)
 * @ensures step: result.every((value) => (value - start) % step === 0)
 * @ensures first: result.length >= 1 && result[0] === start
 * @ensures count: result.length === Math.floor((end - start) / step) + 1
 */
export function listRange(start: number, end: number, step: number): number[] {
  const values: number[] = [];
  /**
   * @invariant value === start + values.length * step
   * @invariant value <= end + step
   * @invariant values.length <= value - start
   * @invariant values.length === 0 || values[0] === start
   * @invariant values.every((other) => other >= start && other <= end && (other - start) % step === 0)
   * @decreases value <= end ? end - value + 1 : 0
   */
  for (let value = start; value <= end; value += step) {
    values.push(value);
  }
  return values;
}

/**
 * Whether a range is written as a list, because it starts before the first multiple of its step.
 * @numeric int
 * @requires start >= 0 && start <= 59 && count >= 3 && count <= 60 && step >= 1 && step <= 59
 * @requires end === start + (count - 1) * step
 * @ensures result === (start !== 0 && start < step)
 */
export function isWrittenAsList(start: number, end: number, step: number, count: number): boolean {
  const multiplier = start === 0 ? count - 1 : count;
  return step * multiplier > end;
}

/**
 * Writes a range of three or more values.
 * @numeric int
 * @requires start >= 0 && start <= 59 && count >= 3 && count <= 60 && step >= 1 && step <= 59
 * @requires end === start + (count - 1) * step && end <= 59
 * @ensures consecutive: step !== 1 || result === `${start}-${end}`
 * @ensures stepped: step === 1 || (start !== 0 && start < step) || result === `${start}-${end}/${step}`
 */
export function formatRange(start: number, end: number, step: number, count: number): string {
  if (step === 1) {
    return `${start}-${end}`;
  }
  if (isWrittenAsList(start, end, step, count)) {
    return listRange(start, end, step)
      .map((value) => String(value))
      .join(',');
  }
  return `${start}-${end}/${step}`;
}
