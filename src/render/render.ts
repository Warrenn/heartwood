/** One frame, from back to front. Drawing never changes the game. */
import { clamp, rand } from '../core/math';
import { STAGE_HEIGHT, STAGE_WIDTH, ctx, viewScale } from '../core/stage';
import { isCheatMenuOverTitle } from '../cheats';
import { game } from '../state';
import { drawBackground } from './background';
import { drawDarkness } from './darkness';
import { drawGlows } from './glows';
import { drawForeground, drawGround } from './ground';
import { drawHud } from './hud';
import { drawGrave, drawPlayer } from './player';
import { drawScreens } from './screens';
import { drawTree } from './trees';

export function render(): void {
  const scale = viewScale();
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.save();
  const isFrozen = game.mode === 'pause' || game.mode === 'cheat';
  if (!isFrozen) ctx.translate(rand(-game.shake, game.shake) * 0.5, rand(-game.shake, game.shake) * 0.5);
  drawBackground();
  drawGrave();
  game.trees.forEach(drawTree);
  drawGround();
  drawPlayer();
  drawForeground();
  drawParticles();
  if (game.mode !== 'title') drawDarkness();
  drawGlows();
  ctx.restore();

  if (game.hurtFlash > 0) drawHurtFlash(game.hurtFlash);
  if (game.mode !== 'title' && !isCheatMenuOverTitle()) drawHud();
  if (game.fadeTime > 0) drawLevelFade(game.fadeTime);
  drawScreens();
}

function drawParticles(): void {
  for (const { x, y, size, color } of game.particles) {
    ctx.fillStyle = color;
    ctx.fillRect(x - game.cameraX, y, size, size);
  }
}

/** Red closes in from the edges, so the fight stays readable. */
function drawHurtFlash(strength: number): void {
  const centerX = STAGE_WIDTH / 2;
  const centerY = STAGE_HEIGHT / 2;
  const red = ctx.createRadialGradient(centerX, centerY, 230, centerX, centerY, 580);
  red.addColorStop(0, 'rgba(140,10,15,0)');
  red.addColorStop(1, `rgba(150,10,15,${strength * 2})`);
  ctx.fillStyle = red;
  ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
}

/** To black, then clear again in the new level. See FADE in sim/progress.ts. */
function drawLevelFade(time: number): void {
  const alpha = time < 0.6 ? time / 0.6 : clamp(1 - (time - 0.7) / 0.8, 0, 1);
  ctx.fillStyle = `rgba(0,0,0,${alpha})`;
  ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
  if (time > 0.6) drawHud(); // keeps the new level's name readable over the black
}
