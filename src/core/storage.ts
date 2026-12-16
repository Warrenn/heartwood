/** Numbers that survive between visits. */
export type StorageKey = /** Furthest x ever reached. */ 'best' | /** Where the last run ended. */ 'grave';

const PREFIX = 'heartwood.';

/** Returns 0 when nothing is saved or storage is blocked. */
export function load(key: StorageKey): number {
  try {
    return Number(localStorage.getItem(PREFIX + key)) || 0;
  } catch {
    return 0;
  }
}

export function save(key: StorageKey, value: number): void {
  try {
    localStorage.setItem(PREFIX + key, String(value));
  } catch {
    // Storage unavailable (private window, blocked site data): the run just isn't remembered.
  }
}
