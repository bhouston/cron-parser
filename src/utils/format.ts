/** Calculations for the text of a field. */

/**
 * Writes a single range that covers its field, or returns null if it does not.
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
 */
export function listRange(start: number, end: number, step: number): number[] {
  const values: number[] = [];
  for (let value = start; value <= end; value += step) {
    values.push(value);
  }
  return values;
}

/**
 * Whether a range is written as a list, because it starts before the first multiple of its step.
 */
export function isWrittenAsList(start: number, end: number, step: number, count: number): boolean {
  const multiplier = start === 0 ? count - 1 : count;
  return step * multiplier > end;
}

/**
 * Writes a range of three or more values.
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
