/** Dangers some bosses leave in the arena: the Stone Father's sliding wall, pools of acid, clouds of gas. */
import { sound } from '../core/audio';
import { GROUND_Y } from '../core/stage';
import { BOSSES, FLOOD, SAP_SPEED, WALL, WHIRL } from '../data/trees';
import { clamp, directionOf } from '../core/math';
import { game, say } from '../state';
import type { DangerZone, Wall } from '../types';
import { hurtPlayer } from './combat';
import { SPRAY, shakeAtLeast, spray } from './effects';

/** How close the man's middle can get to the wall's face. */
const BODY = 12;

export function updateWalls(dt: number): void {
  for (const wall of game.walls) {
    if (wall.delay > 0) {
      wall.delay -= dt;
      if (wall.delay <= 0) burstUp(wall);
      continue;
    }
    wall.life -= dt;
    const hasArrived = (wall.stopX - wall.x) * wall.direction <= 0;
    if (!hasArrived) wall.x += wall.direction * WALL.speed * dt;
    shove(wall);
    if (wall.life <= 0) spray(wall.x, GROUND_Y - WALL.height / 2, 26, SPRAY.dirt, 220);
  }
}

function burstUp(wall: Wall): void {
  shakeAtLeast(10);
  sound.burst(260, 0.5, 0.8);
  spray(wall.x, GROUND_Y, 20, SPRAY.dirt, 240);
}

/** Carry the player along in front of the wall, and crush him if there is no room left between it and the boss. */
function shove(wall: Wall): void {
  const { player, fight } = game;
  const isBelowTop = player.y > GROUND_Y - WALL.height + 6;
  /** How far the player is ahead of the wall's middle, in the direction it moves. */
  const ahead = (player.x - wall.x) * wall.direction;
  if (!isBelowTop || ahead < -WALL.width / 2 || ahead > WALL.width / 2 + BODY) return;
  player.x = wall.x + wall.direction * (WALL.width / 2 + BODY);
  if (player.vx * wall.direction < 0) player.vx = 0;
  if (!fight) return;
  const room = (fight.x - player.x) * wall.direction - BOSSES[fight.kind].halfWidth;
  if (room > BODY + 4) return;
  hurtPlayer(WALL.crush);
  wall.life = Math.min(wall.life, 0.05); // it breaks on him
}

export function updateZones(dt: number): void {
  const { player } = game;
  for (const zone of game.zones) {
    if (zone.delay && zone.delay > 0) {
      zone.delay -= dt;
      continue;
    }
    zone.life -= dt;
    if (zone.kind === 'whirl') zone.vx = directionOf(player.x - zone.x) * WHIRL.speed;
    else zone.vx -= zone.vx * 1.1 * dt;
    zone.x += zone.vx * dt;
    if (zone.kind === 'gas') zone.radius = Math.min(78, zone.radius + 13 * dt);
    if (zone.life <= 0.4 || !isInside(zone, player.x, player.y)) continue;
    // Sap does not hurt. It holds your boots.
    if (zone.kind === 'sap') player.vx = clamp(player.vx, -SAP_SPEED, SAP_SPEED);
    else if (zone.kind === 'whirl') spinPlayer(zone);
    else hurtPlayer(zone.damage);
  }
}

/** The firewhirl takes hold: turned about, thrown out the side you did not come in by, and no shooting for a while. */
function spinPlayer(zone: DangerZone): void {
  const { player } = game;
  if (player.whirlImmunity > 0) return;
  const cameFrom = directionOf(player.x - zone.x, 1);
  player.vx = -cameFrom * 330;
  player.vy = -260;
  player.grounded = false;
  player.aim = Math.PI - player.aim;
  player.dizzyTime = WHIRL.dizzy;
  player.whirlImmunity = WHIRL.immunity;
  game.shake = 8;
  say('Spun around. You cannot shoot.');
  sound.burst(900, 0.6, 0.5, 'bandpass');
}

/** Pools only catch feet on the ground. The flood and the gas are escaped by climbing; the firewhirl by keeping away. */
function isInside(zone: DangerZone, x: number, y: number): boolean {
  const near = Math.abs(x - zone.x) < zone.radius;
  switch (zone.kind) {
    case 'acid':
    case 'sap':
      return near && y > GROUND_Y - 14;
    case 'flood':
      return y > GROUND_Y - FLOOD.depth + 4;
    case 'whirl':
      return near && y > GROUND_Y - WHIRL.height;
    case 'gas':
      return Math.hypot(x - zone.x, y - 28 - zone.y) < zone.radius * 0.85;
  }
}
