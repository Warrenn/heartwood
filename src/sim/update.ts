/** One step of the simulation. This file is the order of events; the details live in the modules it calls. */
import { sound } from '../core/audio';
import { mouse } from '../core/input';
import { clamp } from '../core/math';
import { STAGE_WIDTH } from '../core/stage';
import { updateWalls, updateZones } from './boss-dangers';
import { game } from '../state';
import type { Span } from '../types';
import { updateBurning } from './combat';
import { updatePickups } from './pickups';
import { updatePlayer } from './player';
import { updateProgress } from './progress';
import {
  updateBlades,
  updateBullets,
  updateEnemyShots,
  updateFires,
  updateHazards,
  updateScorchZones,
  updateShockwaves,
} from './projectiles';
import { updateTree } from './trees';
import { updateWeather } from './weather';
import { generateWorld } from './world';

/** @param dt seconds to advance. Always the same small step, so the game plays alike on any machine. */
export function update(dt: number): void {
  updateTimers(dt);
  updateWeather(dt);
  if (game.mode === 'dead' || game.mode === 'won') game.endTime += dt;
  if (game.mode === 'play') {
    if (game.hitstop > 0) {
      game.hitstop -= dt;
      return;
    }
    updatePlayer(dt);
    for (const tree of [...game.trees]) {
      if (!tree.dead) updateTree(tree, dt);
      updateBurning(tree, dt);
    }
    updateProgress(dt);
    updateHeartbeat(dt);
  }
  for (const tree of game.trees) tree.hurtFlash -= dt;
  updateBullets(dt);
  updateEnemyShots(dt);
  updateHazards(dt);
  updateScorchZones(dt);
  updateWalls(dt);
  updateZones(dt);
  updateFires(dt);
  updateBlades(dt);
  updateShockwaves(dt);
  updatePickups(dt);
  updateParticles(dt);
  removeFinished(dt);
  moveCamera(dt);
  generateWorld();
}

function updateTimers(dt: number): void {
  game.time += dt;
  game.weaponSwapTimer -= dt * 2;
  game.lifeLostTime -= dt;
  game.shake = Math.max(0, game.shake - dt * 28);
  game.hurtFlash -= dt;
  game.muzzleFlash -= dt;
  game.messageTime -= dt;
}

/** Near death you hear your own heart, faster the closer it gets. */
function updateHeartbeat(dt: number): void {
  const { hp } = game.player;
  if (hp >= 35) return;
  game.heartbeatTimer -= dt;
  if (game.heartbeatTimer > 0) return;
  game.heartbeatTimer = 0.55 + hp / 70;
  sound.heartbeat();
}

function updateParticles(dt: number): void {
  for (const particle of game.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 620 * dt;
    particle.life -= dt;
  }
}

/** Drop whatever is used up, dead, or so far behind that the player can't go back to it. */
function removeFinished(dt: number): void {
  const leftEdge = game.furthestX - 1500;
  const isAlive = (item: { life: number }): boolean => item.life > 0;
  const isAhead = (item: Span): boolean => item.x + item.w > leftEdge;
  game.bullets = game.bullets.filter(isAlive);
  game.enemyShots = game.enemyShots.filter(isAlive);
  game.shockwaves = game.shockwaves.filter(isAlive);
  game.blades = game.blades.filter(isAlive);
  game.particles = game.particles.filter(isAlive);
  game.hazards = game.hazards.filter(isAlive);
  game.fires = game.fires.filter(isAlive);
  game.scorchZones = game.scorchZones.filter(isAlive);
  game.walls = game.walls.filter(isAlive);
  game.zones = game.zones.filter(isAlive);
  game.trees = game.trees.filter((tree) => !tree.dead && tree.x > leftEdge);
  game.pickups = game.pickups.filter((pickup) => !pickup.taken && pickup.x > leftEdge);
  game.grounds = game.grounds.filter(isAhead);
  game.ledges = game.ledges.filter(isAhead);
  game.corn = game.corn.filter(isAhead);
  game.scarecrows = game.scarecrows.filter((scarecrow) => scarecrow.x > leftEdge);
  for (const patch of game.ice) if (patch.meltTime !== null) patch.meltTime -= dt;
  game.ice = game.ice.filter((patch) => (patch.meltTime === null || patch.meltTime > 0) && isAhead(patch));
}

/** Follow the player, looking a little toward the mouse. Stays inside the arena during a fight. */
function moveCamera(dt: number): void {
  const { player, arena } = game;
  const look = clamp((mouse.x - STAGE_WIDTH / 2) * 0.14, -60, 60);
  const target =
    game.fight && arena
      ? clamp(player.x - STAGE_WIDTH * 0.45 + look, arena.x, arena.x + arena.w - STAGE_WIDTH)
      : Math.max(0, player.x - STAGE_WIDTH * 0.4 + look);
  game.cameraX += (target - game.cameraX) * Math.min(1, dt * 6);
}
