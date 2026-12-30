/** Calculations for hashed values. */
import { getFieldName } from './syntax';

/**
 * Computes a numeric hash from a given string
 * @param {string} str A value to hash
 * @returns {number} A numeric hash computed from the given value
 */
export function hashText(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Turns the state of the random number generator into its next value.
 */
export function scrambleState(state: number): number {
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/**
 * Picks one of `count` positions, from 0. The random value is a multiple of 2 ** -32.
 */
export function getHashedOffset(randomValue: number, count: number): number {
  const position = randomValue * count;
  return Math.floor(position);
}

/**
 * The values of a range that are `offset` after a multiple of the step.
 */
export function getSteppedValues(min: number, max: number, step: number, offset: number): number[] {
  const values: number[] = [];
  for (let i = Math.floor(min / step) * step + offset; i <= max; i += step) {
    if (i >= min) {
      values.push(i);
    }
  }
  return values;
}

/**
 * The most values that a step can select from a range.
 */
export function countSteppedValues(min: number, max: number, step: number): number {
  return Math.ceil((max - min + 1) / step);
}

/**
 * Narrow an explicit hashed range to the values the field can hold, so that values are only
 * ever drawn from the range a step is measured against. In strict mode a bound outside the
 * field constraints is rejected instead of clamped, which keeps the range reported in the
 * error the one that was written.
 * @param {number} min - Lowest value the expression asks for.
 * @param {number} max - Highest value the expression asks for.
 * @param {number} fieldMin - Lowest value the field can hold.
 * @param {number} fieldMax - Highest value the field can hold.
 * @param {string} field - The field being parsed, used when reporting an unusable range.
 * @param {boolean} strict - If true, will throw an error on a range outside the constraints.
 */
export function getHashedRange(
  min: number,
  max: number,
  fieldMin: number,
  fieldMax: number,
  field: string,
  strict: boolean,
): { readonly min: number; readonly max: number } {
  if (min > max) {
    throw new Error(`Invalid range: ${min}-${max}, min > max`);
  }
  if (strict && (min < fieldMin || max > fieldMax)) {
    throw new Error(
      `Invalid range: ${min}-${max}, outside the ${fieldMin}-${fieldMax} range of the ${getFieldName(field)} field`,
    );
  }

  const rangeMin = Math.max(min, fieldMin);
  const rangeMax = Math.min(max, fieldMax);
  if (rangeMin > rangeMax) {
    throw new Error(`Invalid range: ${min}-${max}, no usable value in the ${getFieldName(field)} field`);
  }

  return { min: rangeMin, max: rangeMax };
}
