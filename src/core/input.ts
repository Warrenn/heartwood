import { STAGE_WIDTH } from './stage';

/** Physical keys currently held, by KeyboardEvent.code (so WASD works on any keyboard layout). */
export const heldKeys = new Set<string>();

/** Mouse position in stage units, not screen pixels. */
export const mouse = { x: STAGE_WIDTH * 0.7, y: 350, down: false };

export const isHeld = (...codes: readonly string[]): boolean => codes.some((code) => heldKeys.has(code));

/** Forget everything held. Needed whenever we might miss the matching "up" event, e.g. the window loses focus. */
export function releaseAllInput(): void {
  heldKeys.clear();
  mouse.down = false;
}
