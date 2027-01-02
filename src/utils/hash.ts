/** Calculations for hashed values. VerifyScript checks their contracts, see VERIFYSCRIPT.md. */
import { getFieldName } from './syntax';

/**
 * Computes a numeric hash from a given string
 * @param {string} str A value to hash
 * @returns {number} A numeric hash computed from the given value
 * @ensures Number.isInteger(result) && result >= 0 && result <= 4294967295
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
 * @requires Number.isSafeInteger(state)
 * @ensures result >= 0 && result < 1
 */
export function scrambleState(state: number): number {
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/**
 * Picks one of `count` positions, from 0. The random value is a multiple of 2 ** -32.
 * @requires randomValue >= 0 && randomValue <= 0.9999999998
 * @requires Number.isInteger(count) && count >= 1 && count <= 60
 * @ensures range: result >= 0 && result < count
 * @ensures whole: Number.isInteger(result)
 * @ensures even: result <= randomValue * count && randomValue * count < result + 1
 */
export function getHashedOffset(randomValue: number, count: number): number {
  const position = randomValue * count;
  /** @assert position < count */
  return Math.floor(position);
}

/**
 * The values of a range that are `offset` after a multiple of the step.
 * @numeric int
 * @requires min >= 0 && min <= max && max <= 59
 * @requires step >= 1 && step <= 1000000000 && offset >= 0 && offset < step
 * @ensures range: result.every((value) => value >= min && value <= max)
 * @ensures step: result.every((value) => (value - offset) % step === 0)
 * @ensures some: step > max - min + 1 || result.length >= 1
 */
export function getSteppedValues(min: number, max: number, step: number, offset: number): number[] {
  const values: number[] = [];
  /**
   * @invariant values.length <= i
   * @invariant i >= 0 && (i - offset) % step === 0
   * @invariant values.length === 0 || values.every((value) => value >= min && value <= max)
   * @invariant values.every((value) => (value - offset) % step === 0)
   * @invariant values.length >= 1 || i <= min + step - 1
   * @decreases i <= max ? max - i + 1 : 0
   */
  for (let i = Math.floor(min / step) * step + offset; i <= max; i += step) {
    if (i >= min) {
      values.push(i);
    }
  }
  return values;
}

/**
 * The most values that a step can select from a range.
 * @numeric int
 * @requires min >= 0 && min <= max && max <= 59 && step >= 1
 * @ensures enough: result * step >= max - min + 1
 * @ensures needed: (result - 1) * step < max - min + 1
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
 * @requires !Number.isNaN(min) && !Number.isNaN(max) && fieldMin <= fieldMax
 * @requires /^[A-Z][A-Za-z]*$/.test(field)
 * @ensures field: result.min >= fieldMin && result.min <= result.max && result.max <= fieldMax
 * @ensures written: result.min >= min && result.max <= max
 * @ensures kept: min < fieldMin || max > fieldMax || (result.min === min && result.max === max)
 * @ensures strict: !strict || (result.min === min && result.max === max)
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
