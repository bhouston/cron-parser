import { CronFieldCollection } from './CronFieldCollection';
import { CronExpression, CronExpressionOptions } from './CronExpression';
import { type PRNG, seededRandom } from './utils/random';
import { countSteppedValues, getHashedOffset, getHashedRange, getSteppedValues } from './utils/hash';
import {
  assertMaxFieldValues,
  completeRange,
  createRange,
  getFieldName,
  getRawFields,
  hasSpecialCharacter,
  isWildcardText,
  normalizeValue,
  parseBound,
  parseNthDay,
  validateRange,
  validateRepeatInterval,
} from './utils/syntax';
import {
  CronSecond,
  CronMinute,
  CronHour,
  CronMonth,
  CronDayOfMonth,
  CronDayOfWeek,
  CronConstraints,
  DayOfMonthRange,
  DayOfWeekRange,
  HourRange,
  MonthRange,
  ParseRangeResponse,
  SixtyRange,
} from './fields';

export enum PredefinedExpressions {
  '@yearly' = '0 0 0 1 1 *',
  '@annually' = '0 0 0 1 1 *',
  '@monthly' = '0 0 0 1 * *',
  '@weekly' = '0 0 0 * * 0',
  '@daily' = '0 0 0 * * *',
  '@midnight' = '0 0 0 * * *',
  '@hourly' = '0 0 * * * *',
  '@minutely' = '0 * * * * *',
  '@secondly' = '* * * * * *',
  '@weekdays' = '0 0 0 * * 1-5',
  '@weekends' = '0 0 0 * * 0,6',
}

export enum CronUnit {
  Second = 'Second',
  Minute = 'Minute',
  Hour = 'Hour',
  DayOfMonth = 'DayOfMonth',
  Month = 'Month',
  DayOfWeek = 'DayOfWeek',
}

// these need to be lowercase for the parser to work
export enum Months {
  jan = 1,
  feb = 2,
  mar = 3,
  apr = 4,
  may = 5,
  jun = 6,
  jul = 7,
  aug = 8,
  sep = 9,
  oct = 10,
  nov = 11,
  dec = 12,
}

// these need to be lowercase for the parser to work
export enum DayOfWeek {
  sun = 0,
  mon = 1,
  tue = 2,
  wed = 3,
  thu = 4,
  fri = 5,
  sat = 6,
}

export type { RawCronFields } from './utils/syntax';

/**
 * Static class that parses a cron expression and returns a CronExpression object.
 * @static
 * @class CronExpressionParser
 */
/**
 * Upper bound on the number of values a single field may expand to.
 * No field can hold this many distinct values, so exceeding it always means the list repeats values.
 */
const MAX_FIELD_VALUES = 256;

export class CronExpressionParser {
  /**
   * Parses a cron expression and returns a CronExpression object.
   * @param {string} expression - The cron expression to parse.
   * @param {CronExpressionOptions} [options={}] - The options to use when parsing the expression.
   * @param {boolean} [options.strict=false] - If true, will throw an error if the expression contains both dayOfMonth and dayOfWeek, or a hashed range or step the field cannot satisfy.
   * @param {CronDate} [options.currentDate=new CronDate(undefined, 'UTC')] - The date to use when calculating the next/previous occurrence.
   *
   * @returns {CronExpression} A CronExpression object.
   */
  static parse(expression: string, options: CronExpressionOptions = {}): CronExpression {
    const { strict = false, hashSeed } = options;
    const rand = seededRandom(hashSeed);

    // The fields are read from the trimmed expression, so look up a predefined one the same way
    const trimmed = expression?.trim();
    if (trimmed && Object.hasOwn(PredefinedExpressions, trimmed)) {
      expression = PredefinedExpressions[trimmed as keyof typeof PredefinedExpressions];
    }
    const rawFields = getRawFields(expression, strict);
    if (strict && !isWildcardText(rawFields.dayOfMonth) && !isWildcardText(rawFields.dayOfWeek)) {
      throw new Error('Cannot use both dayOfMonth and dayOfWeek together in strict mode!');
    }

    const second = CronExpressionParser.#parseField(
      CronUnit.Second,
      rawFields.second,
      CronSecond.constraints,
      rand,
      strict,
    ) as SixtyRange[];
    const minute = CronExpressionParser.#parseField(
      CronUnit.Minute,
      rawFields.minute,
      CronMinute.constraints,
      rand,
      strict,
    ) as SixtyRange[];
    const hour = CronExpressionParser.#parseField(
      CronUnit.Hour,
      rawFields.hour,
      CronHour.constraints,
      rand,
      strict,
    ) as HourRange[];
    const month = CronExpressionParser.#parseField(
      CronUnit.Month,
      rawFields.month,
      CronMonth.constraints,
      rand,
      strict,
    ) as MonthRange[];
    const dayOfMonth = CronExpressionParser.#parseField(
      CronUnit.DayOfMonth,
      rawFields.dayOfMonth,
      CronDayOfMonth.constraints,
      rand,
      strict,
      CronDayOfMonth.hashMax(month),
    ) as DayOfMonthRange[];
    const { dayOfWeek: _dayOfWeek, nthDayOfWeek } = parseNthDay(rawFields.dayOfWeek);
    const dayOfWeek = CronExpressionParser.#parseField(
      CronUnit.DayOfWeek,
      _dayOfWeek,
      CronDayOfWeek.constraints,
      rand,
      strict,
    ) as DayOfWeekRange[];

    const fields = new CronFieldCollection({
      second: new CronSecond(second, { rawValue: rawFields.second }),
      minute: new CronMinute(minute, { rawValue: rawFields.minute }),
      hour: new CronHour(hour, { rawValue: rawFields.hour }),
      dayOfMonth: CronDayOfMonth.fromMonth(month, dayOfMonth, { rawValue: rawFields.dayOfMonth }),
      month: new CronMonth(month, { rawValue: rawFields.month }),
      dayOfWeek: new CronDayOfWeek(dayOfWeek, { rawValue: rawFields.dayOfWeek, nthDayOfWeek }),
    });
    return new CronExpression(fields, { ...options, expression });
  }

  /**
   * Parse a field from a cron expression.
   * @param {CronUnit} field - The field to parse.
   * @param {string} value - The value of the field.
   * @param {CronConstraints} constraints - The constraints for the field.
   * @param {PRNG} rand - The random number generator to use.
   * @param {boolean} strict - If true, will throw an error on an unusable hashed range or step.
   * @param {number} [hashedMax] - Optional upper bound for a plain hashed value, defaulting to `constraints.max`.
   * @private
   * @returns {(number | string)[]} The parsed field.
   */
  static #parseField(
    field: CronUnit,
    value: string,
    constraints: CronConstraints,
    rand: PRNG,
    strict: boolean,
    hashedMax?: number,
  ): (number | string)[] {
    // Replace aliases for month and dayOfWeek
    if (field === CronUnit.Month || field === CronUnit.DayOfWeek) {
      const aliases: Record<string, number | string> = field === CronUnit.Month ? Months : DayOfWeek;
      value = value.replace(/[a-z]{3}/gi, (match, offset: number) => {
        match = match.toLowerCase();
        const replacer = aliases[match];
        if (replacer === undefined) {
          throw new Error(`Validation error, cannot resolve alias "${match}"`);
        }
        // A name has to stand alone, or SUN6 would be read as 06, JANFEB as 12 and MON/FRI as 1/5.
        // Only the L of the last weekday form can follow a name, like in FRIL.
        if (/[a-z\d/]/i.test(value.charAt(offset - 1)) || /^(?!L(?![a-z\d]))[a-z\d]/i.test(value.slice(offset + 3))) {
          throw new Error(`Invalid alias, got value: ${value}`);
        }
        // Use 7 after a nonzero start (FRI-SUN, 05-SUN, 7-SUN).
        // SUN-SUN and 0-SUN keep 0, so they still mean Sunday only.
        if (
          field === CronUnit.DayOfWeek &&
          match === 'sun' &&
          /(?:^|,)(?:0*[1-7]|mon|tue|wed|thu|fri|sat)-$/i.test(value.slice(0, offset))
        ) {
          return '7';
        }
        return replacer.toString();
      });
    }

    // Check for valid characters
    if (!constraints.validChars.test(value)) {
      throw new Error(`Invalid characters, got value: ${value}`);
    }

    value = this.#parseWildcard(value, constraints);
    value = this.#parseHashed(value, constraints, rand, field, strict, hashedMax);
    return this.#parseSequence(field, value, constraints);
  }

  /**
   * Parse a wildcard from a cron expression.
   * @param {string} value - The value to parse.
   * @param {CronConstraints} constraints - The constraints for the field.
   * @private
   */
  static #parseWildcard(value: string, constraints: CronConstraints): string {
    // Only a whole list item (optionally with a step) stands for the full range
    const parsed = value.replace(
      /(^|,)[*?](?=\/|,|$)/g,
      (_, separator: string) => `${separator}${constraints.min}-${constraints.max}`,
    );
    if (/[*?]/.test(parsed)) {
      throw new Error(`Invalid wildcard, got value: ${value}`);
    }
    return parsed;
  }

  /**
   * Parse a hashed value from a cron expression.
   * @param {string} value - The value to parse.
   * @param {CronConstraints} constraints - The constraints for the field.
   * @param {PRNG} rand - The random number generator to use.
   * @param {CronUnit} field - The field being parsed, used when reporting an unusable range or step.
   * @param {boolean} strict - If true, will throw an error on an unusable hashed range or step.
   * @param {number} [hashedMax] - Optional upper bound for a plain hashed value, defaulting to `constraints.max`.
   * @private
   */
  static #parseHashed(
    value: string,
    constraints: CronConstraints,
    rand: PRNG,
    field: CronUnit,
    strict: boolean,
    hashedMax?: number,
  ): string {
    const randomValue = rand();
    let count = 0;
    // Only a whole list item (optionally with a range and/or step) stands for a hashed value
    const parsed = value.replace(
      /(^|,)H(?:\((\d+)-(\d+)\))?(?:\/(\d+))?(?=,|$)/g,
      (_, separator: string, min, max, step) => {
        // H(range)/step
        if (min && max && step) {
          const minNum = parseInt(min, 10);
          const maxNum = parseInt(max, 10);
          const stepNum = parseInt(step, 10);

          if (stepNum <= 0) {
            throw new Error(`Invalid step: ${stepNum}, must be positive`);
          }

          const range = getHashedRange(minNum, maxNum, constraints.min, constraints.max, field, strict);
          count += countSteppedValues(range.min, range.max, stepNum);
          assertMaxFieldValues(field, count, MAX_FIELD_VALUES);
          return `${separator}${CronExpressionParser.#hashedStep(randomValue, range.min, range.max, stepNum, field, strict)}`;
        }
        // H(range)
        else if (min && max) {
          const minNum = parseInt(min, 10);
          const maxNum = parseInt(max, 10);

          const range = getHashedRange(minNum, maxNum, constraints.min, constraints.max, field, strict);
          return `${separator}${CronExpressionParser.#hashedValue(randomValue, range.min, range.max)}`;
        }
        // H/step
        else if (step) {
          const stepNum = parseInt(step, 10);

          // Validate step
          if (stepNum <= 0) {
            throw new Error(`Invalid step: ${stepNum}, must be positive`);
          }

          count += countSteppedValues(constraints.min, constraints.max, stepNum);
          assertMaxFieldValues(field, count, MAX_FIELD_VALUES);
          return `${separator}${CronExpressionParser.#hashedStep(randomValue, constraints.min, constraints.max, stepNum, field, strict)}`;
        }
        // H
        else {
          return `${separator}${CronExpressionParser.#hashedValue(randomValue, constraints.min, hashedMax ?? constraints.max)}`;
        }
      },
    );
    // Any H left unexpanded was part of another token, such as 0H or HL
    if (/H/.test(parsed)) {
      throw new Error(`Invalid hashed value, got value: ${value}`);
    }
    return parsed;
  }

  /**
   * Pick a single hashed value within an inclusive range.
   * @param {number} randomValue - The seeded random value in [0, 1).
   * @param {number} min - Lowest value that may be picked.
   * @param {number} max - Highest value that may be picked.
   * @private
   */
  static #hashedValue(randomValue: number, min: number, max: number): number {
    return getHashedOffset(randomValue, max - min + 1) + min;
  }

  /**
   * Build the hashed values of a stepped range, offset from the start of the step by the seeded
   * jitter. A step wider than the range leaves no step-aligned value inside it, so a single
   * hashed occurrence within the range is used instead of an empty field, or in strict mode the
   * expression is rejected as unsatisfiable.
   * @param {number} randomValue - The seeded random value in [0, 1).
   * @param {number} min - Lowest value the range allows.
   * @param {number} max - Highest value the range allows.
   * @param {number} step - The step between values, already validated as positive.
   * @param {CronUnit} field - The field being parsed, used when reporting an unusable step.
   * @param {boolean} strict - If true, will throw an error on a step wider than its range.
   * @private
   */
  static #hashedStep(
    randomValue: number,
    min: number,
    max: number,
    step: number,
    field: CronUnit,
    strict: boolean,
  ): string {
    if (strict && step > max - min + 1) {
      throw new Error(`Invalid step: ${step}, wider than the ${min}-${max} range of the ${getFieldName(field)} field`);
    }

    const values = getSteppedValues(min, max, step, getHashedOffset(randomValue, step));
    if (values.length === 0) {
      return String(CronExpressionParser.#hashedValue(randomValue, min, max));
    }

    if (field === CronUnit.DayOfWeek) {
      return [...new Set(values.map((value) => value % 7))].join(',');
    }

    return values.join(',');
  }

  /**
   * Parse a sequence from a cron expression.
   * @param {CronUnit} field - The field to parse.
   * @param {string} val - The sequence to parse.
   * @param {CronConstraints} constraints - The constraints for the field.
   * @private
   */
  static #parseSequence(field: CronUnit, val: string, constraints: CronConstraints): (number | string)[] {
    const stack: (number | string)[] = [];
    function handleResult(result: number | string | (number | string)[], constraints: CronConstraints) {
      if (Array.isArray(result)) {
        stack.push(...result);
      } else {
        if (hasSpecialCharacter(constraints.chars, result.toString())) {
          stack.push(result);
        } else if (typeof result === 'string' && /[a-z]/i.test(result)) {
          // e.g. `15W` in the day of month field: only `LW` is supported,
          // and parseInt would otherwise silently read it as 15
          throw new Error(`Constraint error, got value ${result} expected range ${constraints.min}-${constraints.max}`);
        } else {
          const v = parseInt(result.toString(), 10);
          const isValid = v >= constraints.min && v <= constraints.max;
          if (!isValid) {
            throw new Error(
              `Constraint error, got value ${result} expected range ${constraints.min}-${constraints.max}`,
            );
          }
          stack.push(normalizeValue(v, field === CronUnit.DayOfWeek));
        }
      }
    }

    const atoms = val.split(',');
    for (const atom of atoms) {
      assertMaxFieldValues(field, stack.length, MAX_FIELD_VALUES);
      if (!(atom.length > 0)) {
        throw new Error('Invalid list value format');
      }
      handleResult(CronExpressionParser.#parseRepeat(field, atom, constraints), constraints);
    }
    return stack;
  }

  /**
   * Parse repeat from a cron expression.
   * @param {CronUnit} field - The field to parse.
   * @param {string} val - The repeat to parse.
   * @param {CronConstraints} constraints - The constraints for the field.
   * @private
   * @returns {(number | string)[]} The parsed repeat.
   */
  static #parseRepeat(field: CronUnit, val: string, constraints: CronConstraints): ParseRangeResponse {
    const atoms = val.split('/');
    if (atoms.length > 2) {
      throw new Error(`Invalid repeat: ${val}`);
    }
    if (atoms.length === 2) {
      return CronExpressionParser.#parseRange(field, completeRange(atoms[0], constraints.max), +atoms[1], constraints);
    }

    return CronExpressionParser.#parseRange(field, val, 1, constraints);
  }

  /**
   * Parse a range from a cron expression.
   * @param {CronUnit} field - The field to parse.
   * @param {string} val - The range to parse.
   * @param {number} repeatInterval - The repeat interval of the range.
   * @param {CronConstraints} constraints - The constraints for the field.
   * @private
   * @returns {number[] | string[] | number | string} The parsed range.
   */
  static #parseRange(
    field: CronUnit,
    val: string,
    repeatInterval: number,
    constraints: CronConstraints,
  ): ParseRangeResponse {
    const atoms: string[] = val.split('-');
    if (atoms.length <= 1) {
      return isNaN(+val) ? val : +val;
    }
    if (atoms.length > 2) {
      throw new Error(`Invalid range: ${val}`);
    }
    const [min, max] = atoms.map(parseBound);
    validateRange(min, max, constraints.min, constraints.max);
    validateRepeatInterval(repeatInterval);

    // Create range
    return createRange(field === CronUnit.DayOfWeek, min, max, repeatInterval);
  }
}
