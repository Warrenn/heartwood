/** Connects the keyboard, mouse and window to the game. */
import { handleCheatKey } from './cheats';
import { sound } from './core/audio';
import { heldKeys, mouse, releaseAllInput } from './core/input';
import { STAGE_HEIGHT, STAGE_WIDTH, canvas } from './core/stage';
import { advance, togglePause } from './run';
import { WEAPON_KINDS } from './data/weapons';
import { cycleWeapon, selectWeapon } from './sim/weapons';
import { game } from './state';

/** Keys the browser would otherwise use to scroll the page. */
const SCROLL_KEYS: readonly string[] = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
const JUMP_KEYS: readonly string[] = ['Space', 'KeyW', 'ArrowUp'];
const ADVANCE_KEYS: readonly string[] = ['Space', 'Enter', 'KeyR'];
const PAUSE_KEYS: readonly string[] = ['KeyP', 'Escape'];

/** A jump pressed this many seconds before landing still counts. */
const JUMP_BUFFER_TIME = 0.12;

export function installControls(): void {
  addEventListener('keydown', onKeyDown);
  addEventListener('keyup', (event) => heldKeys.delete(event.code));
  addEventListener('mousemove', onMouseMove);
  addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    mouse.down = true;
    advance();
  });
  addEventListener('mouseup', (event) => {
    if (event.button === 0) mouse.down = false;
  });
  addEventListener('wheel', onWheel, { passive: true });
  addEventListener('contextmenu', (event) => event.preventDefault());
  addEventListener('blur', () => {
    releaseAllInput();
    if (game.mode === 'play') game.mode = 'pause';
  });
}

function onKeyDown(event: KeyboardEvent): void {
  const { code } = event;
  if (SCROLL_KEYS.includes(code) || code === 'Tab') event.preventDefault();
  if (event.repeat || handleCheatKey(event)) return;
  heldKeys.add(code);
  if (JUMP_KEYS.includes(code)) game.player.jumpBuffer = JUMP_BUFFER_TIME;
  if (game.mode === 'play') pressWeaponKey(code, event.shiftKey);
  if (code === 'KeyM') sound.toggleMute();
  if (PAUSE_KEYS.includes(code)) togglePause();
  if (ADVANCE_KEYS.includes(code)) advance();
}

/** A number picks a weapon; Q and E step through the ones you have. */
function pressWeaponKey(code: string, shift: boolean): void {
  const digit = /^Digit([1-9])$/.exec(code)?.[1];
  if (digit) selectWeapon(WEAPON_KINDS[Number(digit) - 1]);
  if (code === 'KeyQ') cycleWeapon(-1);
  if (code === 'KeyE') cycleWeapon(1);
  // Tab steps to the next gun, Shift+Tab back.
  if (code === 'Tab') cycleWeapon(shift ? -1 : 1);
}

function onMouseMove(event: MouseEvent): void {
  const bounds = canvas.getBoundingClientRect();
  mouse.x = ((event.clientX - bounds.left) / bounds.width) * STAGE_WIDTH;
  mouse.y = ((event.clientY - bounds.top) / bounds.height) * STAGE_HEIGHT;
}

/** One turn of the wheel sends many events, so ignore those that follow a swap too closely. */
function onWheel(event: WheelEvent): void {
  if (game.mode === 'play' && game.weaponSwapTimer <= 0.8) cycleWeapon(event.deltaY > 0 ? 1 : -1);
}
