import { hashText, scrambleState } from './hash';

/**
 * A type representing a Pseudorandom Number Generator, similar to Math.random()
 */
export type PRNG = () => number;

/**
 * Initialize a new PRNG using a given seed
 * @param {number} seed The seed used to initialize the PRNG
 * @returns {PRNG} A random number generator
 */
function mulberry32(seed: number) {
  return () => {
    seed += 0x6d2b79f5;
    return scrambleState(seed);
  };
}

/**
 * Generates a PRNG using a given seed. When not provided, the seed is randomly generated
 * @param {string} str A string to derive the seed from
 * @returns {PRNG} A random number generator correctly seeded
 */
export function seededRandom(str?: string): PRNG {
  const seed = typeof str === 'string' ? hashText(str) : Math.floor(Math.random() * 10_000_000_000);
  return mulberry32(seed);
}
