/**
 * The dark, and the light you carry through it.
 * A sheet of darkness is painted on its own surface at half size, holes are cut in it wherever there is light,
 * and the result is laid over the stage.
 */
import { hash } from '../core/math';
import { GROUND_Y, STAGE_HEIGHT, STAGE_WIDTH, createSurface, ctx } from '../core/stage';
import { currentLevel } from '../data/levels';
import { isBoss, statsOf } from '../data/trees';
import { GUN_HEIGHT } from '../sim/weapons';
import { lightningBrightness } from '../sim/weather';
import { game } from '../state';
import type { Tree } from '../types';
import { isWindingUp } from './trees';

const { surface: sheet, pen } = createSurface(STAGE_WIDTH / 2, STAGE_HEIGHT / 2);

export function drawDarkness(): void {
  const level = currentLevel();
  pen.setTransform(0.5, 0, 0, 0.5, 0, 0);
  pen.globalCompositeOperation = 'source-over';
  pen.clearRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
  pen.fillStyle = `rgba(${level.darknessColor},${level.darkness * (1 - 0.6 * lightningBrightness())})`;
  pen.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
  pen.globalCompositeOperation = 'destination-out'; // from here on, painting removes darkness
  lightPlayer();
  lightWorld();
  ctx.drawImage(sheet, 0, 0, STAGE_WIDTH, STAGE_HEIGHT);
}

/** Cut a soft round hole. x and y are in world coordinates; strength 1 removes all darkness at the center. */
function light(worldX: number, y: number, radius: number, strength: number): void {
  const x = worldX - game.cameraX;
  if (x < -radius || x > STAGE_WIDTH + radius) return;
  const hole = pen.createRadialGradient(x, y, 0, x, y, radius);
  hole.addColorStop(0, `rgba(0,0,0,${strength})`);
  hole.addColorStop(1, 'rgba(0,0,0,0)');
  pen.fillStyle = hole;
  pen.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function lightPlayer(): void {
  const { player } = game;
  const y = player.y - GUN_HEIGHT;
  if (game.mode !== 'title') light(player.x, y, 125, 0.75);
  if (game.mode === 'play' || game.mode === 'pause') drawFlashlight(player.x - game.cameraX, y, player.aim);
  if (game.muzzleFlash > 0) light(player.x, y, 290, 0.6);
}

/** Two overlapping cones, so the edge is soft. It falters now and then. */
function drawFlashlight(x: number, y: number, aim: number): void {
  const reach = 560;
  const power = hash(Math.floor(game.time * 14)) < 0.035 ? 0.45 : 1;
  const beam = pen.createRadialGradient(x, y, 10, x, y, reach);
  beam.addColorStop(0, `rgba(0,0,0,${0.95 * power})`);
  beam.addColorStop(0.6, `rgba(0,0,0,${0.7 * power})`);
  beam.addColorStop(1, 'rgba(0,0,0,0)');
  pen.fillStyle = beam;
  pen.globalAlpha = 0.62;
  for (const spread of [0.36, 0.27]) {
    pen.beginPath();
    pen.moveTo(x, y);
    pen.arc(x, y, reach, aim - spread, aim + spread);
    pen.fill();
  }
  pen.globalAlpha = 1;
}

/** Anything that glows or threatens is lit, so nothing can hurt you unseen. */
function lightWorld(): void {
  for (const pickup of game.pickups) light(pickup.x, pickup.y, 85, 0.8);
  for (const tree of game.trees) {
    const { height } = statsOf(tree);
    if (tree.burnTime > 0) {
      light(tree.x, tree.y - height * 0.4, 90 + height * 0.6, 0.75 * Math.min(1, tree.burnTime));
    }
  }
  for (const tree of game.trees) if (tree.awake) lightTree(tree);
  for (const hazard of game.hazards) {
    const y = hazard.delay > 0 ? GROUND_Y : hazard.type === 'falling' ? hazard.y : GROUND_Y - 30;
    light(hazard.x, y, 60, 0.7);
  }
  for (const fire of game.fires) light(fire.x, GROUND_Y - 10, 75, 0.7);
  for (const zone of game.scorchZones) {
    for (const k of [0.2, 0.8]) light(zone.x + zone.w * k, GROUND_Y - 20, 170, zone.delay > 0 ? 0.3 : 0.6);
  }
  for (const shot of game.enemyShots) if (shot.kind !== 'needle') light(shot.x, shot.y, 60, 0.6);
  for (const blade of game.blades) light(blade.x, blade.y, 50, 0.6);
  for (const { vine } of game.trees) if (vine) light(vine.x, vine.y, 70, 0.6);
  for (const wave of game.shockwaves) if (wave.wait <= 0) light(wave.x, GROUND_Y - 8, 60, 0.8);
}

function lightTree(tree: Tree): void {
  const windingUp = isWindingUp(tree);
  if (isBoss(tree)) light(tree.x, tree.y - 130, 330, windingUp ? 0.7 : 0.55);
  else light(tree.x, tree.y - 60, tree.kind === 'sapling' ? 45 : 120, windingUp ? 0.7 : 0.35);
}
