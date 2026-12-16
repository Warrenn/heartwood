/** Which way something faces or travels: -1 is left, 1 is right. */
export type Direction = -1 | 1;

/** `rand()` is 0 to 1, `rand(max)` is 0 to max, `rand(min, max)` is min to max. Never includes the top value. */
export function rand(): number;
export function rand(max: number): number;
export function rand(min: number, max: number): number;
export function rand(a = 1, b?: number): number {
  return b === undefined ? Math.random() * a : a + Math.random() * (b - a);
}

/** True with the given probability (0 to 1). */
export const chance = (probability: number): boolean => Math.random() < probability;

export const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

/** Repeatable noise: the same input always gives the same value from 0 to 1. Used for scenery that must not flicker. */
export const hash = (n: number): number => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The sign of `delta` as a direction, or `fallback` when it is zero. */
export const directionOf = (delta: number, fallback: Direction = 1): Direction =>
  delta > 0 ? 1 : delta < 0 ? -1 : fallback;

export const sum = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0);

/** Array access that fails loudly instead of returning undefined. For indexes that are valid by construction. */
export function elementAt<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new RangeError(`No element at index ${index} (length ${items.length})`);
  return item;
}
