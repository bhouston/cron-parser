/** Checks and conversions for the text of an expression. VerifyScript checks their contracts, see VERIFYSCRIPT.md. */

/**
 * Whether a field stands for every value. `?` is an alias for `*`.
 * @ensures result === (value === '*' || value === '?')
 */
export function isWildcardText(value: string): boolean {
  return value === '*' || value === '?';
}

/**
 * Name a field the way the expression object does, rather than the Pascal case of CronUnit.
 * @requires /^[A-Z][A-Za-z]*$/.test(field)
 * @ensures length: result.length === field.length
 * @ensures first: !/^[A-Z]/.test(result)
 * @ensures rest: result.endsWith(field.slice(1))
 */
export function getFieldName(field: string): string {
  return field.charAt(0).toLowerCase() + field.slice(1);
}

/**
 * Adds the default fields in front of an expression with fewer than six fields.
 * @requires atoms.length >= 1 && atoms.length <= 6
 * @ensures count: result.length === 6
 * @ensures kept: forall(0, atoms.length, (i) => result[6 - atoms.length + i] === atoms[i])
 * @ensures second: atoms.length === 6 || result[0] === '0'
 * @ensures every: forall(1, 6 - atoms.length, (i) => result[i] === '*')
 */
export function addDefaultFields(atoms: readonly string[]): string[] {
  const defaults = ['0', '*', '*', '*', '*', '*'];
  return [...defaults.slice(0, 6 - atoms.length), ...atoms];
}

/** The text of each field of an expression. */
export type RawCronFields = {
  readonly second: string;
  readonly minute: string;
  readonly hour: string;
  readonly dayOfMonth: string;
  readonly month: string;
  readonly dayOfWeek: string;
};

/**
 * Upper bound on the length of a cron expression.
 * Listing every value of every field needs about half of this, so a longer expression is never meaningful.
 */
const MAX_EXPRESSION_LENGTH = 1024;

/**
 * Get the raw fields from a cron expression.
 * @param {string} text - The cron expression to parse.
 * @param {boolean} strict - If true, will throw an error if the expression is empty or has fewer than six fields.
 * @returns {RawCronFields} The raw fields.
 * @ensures strict: !strict || text !== ''
 * @ensures short: text.length <= 1024
 * @ensures separate: !result.minute.includes(' ') && !result.hour.includes(' ') && !result.dayOfWeek.includes(' ')
 */
export function getRawFields(text: string, strict: boolean): RawCronFields {
  if (strict && !text.length) {
    throw new Error('Invalid cron expression');
  }
  const expression = text || '0 * * * * *';
  if (expression.length > MAX_EXPRESSION_LENGTH) {
    throw new Error(`Invalid cron expression, too long, expected at most ${MAX_EXPRESSION_LENGTH} characters`);
  }
  const atoms = expression.trim().split(/\s+/);
  if (strict && atoms.length < 6) {
    throw new Error('Invalid cron expression, expected 6 fields');
  }
  if (atoms.length > 6) {
    throw new Error('Invalid cron expression, too many fields');
  }
  const fields = addDefaultFields(atoms);
  return {
    second: fields[0],
    minute: fields[1],
    hour: fields[2],
    dayOfMonth: fields[3],
    month: fields[4],
    dayOfWeek: fields[5],
  };
}

/**
 * Validate a cron range.
 * @throws {Error} Throws an error if the range is invalid.
 * @ensures fieldMin <= min && min <= max && max <= fieldMax
 */
export function validateRange(min: number, max: number, fieldMin: number, fieldMax: number): void {
  const isValid = !isNaN(min) && !isNaN(max) && min >= fieldMin && max <= fieldMax;
  if (!isValid) {
    throw new Error(`Constraint error, got range ${min}-${max} expected range ${fieldMin}-${fieldMax}`);
  }
  if (min > max) {
    throw new Error(`Invalid range: ${min}-${max}, min(${min}) > max(${max})`);
  }
}

/**
 * Validate a cron repeat interval.
 * @throws {Error} Throws an error if the repeat interval is invalid.
 * @ensures repeatInterval > 0
 */
export function validateRepeatInterval(repeatInterval: number): void {
  if (!(!isNaN(repeatInterval) && repeatInterval > 0)) {
    throw new Error(`Constraint error, cannot repeat at every ${repeatInterval} time.`);
  }
}

/**
 * Throw once a field has expanded to more than the given number of values.
 * @requires !Number.isNaN(count)
 * @ensures Number.isNaN(max) || count <= max
 */
export function assertMaxFieldValues(field: string, count: number, max: number): void {
  if (count > max) {
    throw new Error(`Constraint error, too many values in ${field} field, expected at most ${max}`);
  }
}

/**
 * The value of a single number in a field.
 * @numeric int
 * @requires value >= 0
 * @ensures other: isDayOfWeek || result === value
 * @ensures sunday: !isDayOfWeek || value !== 7 || result === 0
 * @ensures weekday: !isDayOfWeek || value > 6 || result === value
 * @ensures range: !isDayOfWeek || (result >= 0 && result <= 6)
 */
export function normalizeValue(value: number, isDayOfWeek: boolean): number {
  return isDayOfWeek ? value % 7 : value;
}

/**
 * The values of a range with a step. A day of the week lists Sunday as 0, also if the range ends with 7.
 * @numeric int
 * @requires min >= 0 && min <= max && max <= 59 && repeatInterval >= 1 && repeatInterval <= 1000000
 * @requires !isDayOfWeek || max <= 7
 * @ensures range: result.every((value) => (value >= min && value <= max) || (isDayOfWeek && value === 0))
 * @ensures step: isDayOfWeek || result.every((value) => (value - min) % repeatInterval === 0)
 * @ensures first: result.some((value) => value === min)
 * @ensures sunday: !isDayOfWeek || !result.some((value) => value === 7) || result.some((value) => value === 0)
 */
export function createRange(isDayOfWeek: boolean, min: number, max: number, repeatInterval: number): number[] {
  const stack: number[] = [];
  if (isDayOfWeek && max % 7 === 0 && (max - min) % repeatInterval === 0) {
    stack.push(0);
  }
  /**
   * @invariant index >= min && (index - min) % repeatInterval === 0
   * @invariant stack.length <= index + 1
   * @invariant stack.every((value) => (value >= min && value <= max) || (isDayOfWeek && value === 0))
   * @invariant isDayOfWeek || stack.every((value) => (value - min) % repeatInterval === 0)
   * @invariant index === min || stack.some((value) => value === min)
   * @invariant !isDayOfWeek || max !== 7 || (7 - min) % repeatInterval !== 0 || stack.some((value) => value === 0)
   * @invariant !isDayOfWeek || index > 7 || !stack.some((value) => value === 7)
   * @invariant !isDayOfWeek || !stack.some((value) => value === 7) || (7 - min) % repeatInterval === 0
   * @decreases index <= max ? max - index + 1 : 0
   */
  for (let index = min; index <= max; index += repeatInterval) {
    if (stack.indexOf(index) === -1) {
      stack.push(index);
    }
  }
  return stack;
}

/**
 * The upper end of an atom with a step. A single start runs to the end of the field.
 * @requires Number.isInteger(max) && max >= 0 && max <= 59
 * @ensures range: result.includes('-')
 * @ensures kept: !atom.includes('-') || result === atom
 * @ensures start: result.startsWith(atom)
 */
export function completeRange(atom: string, max: number): string {
  return atom.includes('-') ? atom : `${atom}-${max}`;
}

/**
 * Whether the text after `#` is an occurrence from 1 to 5.
 * @ensures digit: !result || (value.length >= 1 && value[value.length - 1] >= '1' && value[value.length - 1] <= '5')
 * @ensures single: value.length !== 1 || result === (value >= '1' && value <= '5')
 */
export function isOccurrence(value: string): boolean {
  return /^0*[1-5]$/.test(value);
}

/**
 * Whether a line of a crontab file is empty or a comment.
 * @ensures empty: line !== '' || result
 * @ensures comment: line === '' || result === (line[0] === '#')
 */
export function isIgnoredLine(line: string): boolean {
  return line.length === 0 || line.startsWith('#');
}

/**
 * The number of parts that the schedule of a crontab line has. A nickname, which starts with the
 * character 64, is one part.
 * @ensures nickname: first === '' || first.charCodeAt(0) !== 64 || result === 1
 * @ensures fields: first !== '' && first.charCodeAt(0) === 64 || result === 5
 */
export function getScheduleLength(first: string): number {
  return first.startsWith('@') ? 1 : 5;
}

/**
 * Removes one matching pair of quotes around a value.
 * @ensures kept: result === value || result.length === value.length - 2
 * @ensures inside: result === value || result === value.slice(1, -1)
 * @ensures quoted: result === value || (value[0] === value[value.length - 1] && (value[0] === "'" || value[0] === '"'))
 * @ensures removed: value.length < 2 || value[0] !== value[value.length - 1] || (value[0] !== "'" && value[0] !== '"') || result !== value
 */
export function removeQuotes(value: string): string {
  const isQuoted =
    value.length >= 2 && (value.startsWith('"') || value.startsWith("'")) && value.charAt(0) === value.at(-1);
  return isQuoted ? value.slice(1, -1) : value;
}

/**
 * Splits a day of the week with an occurrence, such as `5#3`.
 * @param {string} val - The day of the week to parse.
 * @returns The day of the week, and the occurrence if there is one.
 * @ensures day: val.startsWith(result.dayOfWeek) && !result.dayOfWeek.includes('#')
 * @ensures plain: val.includes('#') || result.dayOfWeek === val
 * @ensures occurrence: val.includes('#') === (result.nthDayOfWeek !== undefined)
 */
export function parseNthDay(val: string): { readonly dayOfWeek: string; readonly nthDayOfWeek: number | undefined } {
  const atoms = val.split('#');
  if (atoms.length <= 1) {
    return { dayOfWeek: atoms[0], nthDayOfWeek: undefined };
  }
  const special = val.search(/[,\-/L]/);
  if (special !== -1) {
    throw new Error(
      `Constraint error, invalid dayOfWeek \`#\` and \`${val.charAt(special)}\` special characters are incompatible`,
    );
  }
  const occurrence = atoms[1];
  if (atoms.length > 2 || !isOccurrence(occurrence)) {
    throw new Error('Constraint error, invalid dayOfWeek occurrence number (#)');
  }
  return { dayOfWeek: atoms[0], nthDayOfWeek: Number(occurrence) };
}

/**
 * Reads one end of a range. Only digits count: parseInt would read 3L as 3, and +'' would be 0.
 * @ensures other: /^[0-9]+$/.test(atom) || Number.isNaN(result)
 */
export function parseBound(atom: string): number {
  return /^\d+$/.test(atom) ? Number(atom) : NaN;
}

/**
 * Whether a value contains one of the special characters of its field.
 * @ensures none: chars.length > 0 || !result
 * @ensures same: !chars.includes(value) || result
 * @ensures found: !result || chars.some((char) => value.includes(char))
 */
export function hasSpecialCharacter(chars: readonly string[], value: string): boolean {
  return chars.some((char) => value.includes(char));
}
