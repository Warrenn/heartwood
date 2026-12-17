/** HEARTWOOD. Sets everything up and runs the main loop. */
import { startConductor } from './conductor';
import { installControls } from './controls';
import { clamp } from './core/math';
import { render } from './render/render';
import { update } from './sim/update';
import { generateWorld } from './sim/world';
import { game } from './state';

/** The simulation always advances in steps of this many seconds, however fast the screen refreshes. */
const STEP = 1 / 60;
/** After a long stall, skip ahead rather than simulate it all at once. */
const MAX_CATCH_UP = 0.1;

let lastFrameAt = performance.now();
/** Time that has passed but not been simulated yet. */
let pending = 0;

function frame(now: number): void {
  pending += clamp((now - lastFrameAt) / 1000, 0, MAX_CATCH_UP);
  lastFrameAt = now;
  while (pending >= STEP) {
    if (game.mode !== 'pause' && game.mode !== 'cheat') update(STEP);
    pending -= STEP;
  }
  render();
  requestAnimationFrame(frame);
}

installControls();
startConductor();
generateWorld(); // the forest behind the title screen
requestAnimationFrame(frame);
