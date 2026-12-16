/** Moving, jumping, falling, struggling and aiming. */
import { sound } from '../core/audio';
import { isHeld, mouse } from '../core/input';
import { chance, clamp, directionOf } from '../core/math';
import { GROUND_Y, STAGE_HEIGHT } from '../core/stage';
import { SPECIES, isBoss } from '../data/trees';
import { GRAB, PLAYER, SWIFT } from '../data/tuning';
import { WEAPONS } from '../data/weapons';
import { game } from '../state';
import type { Grab, Player, Span } from '../types';
import { breakFree, hurtPlayer } from './combat';
import { SPRAY, spray } from './effects';
import { GUN_HEIGHT, fireWeapon } from './weapons';
import { windStrength } from './weather';
import { groundAt, isIcy } from './world';

export function updatePlayer(dt: number): void {
  const { player } = game;
  player.dizzyTime -= dt;
  player.whirlImmunity -= dt;
  if (player.frozenTime > 0) {
    player.frozenTime -= dt;
    player.jumpBuffer = 0;
  }
  if (player.grab) {
    struggle(player, player.grab, dt);
  } else {
    move(player, dt);
    if (player.y > STAGE_HEIGHT + 90) {
      fallIntoPit(player);
      return;
    }
    player.walkCycle += Math.abs(player.vx) * dt * 0.055;
  }
  if (game.mode !== 'play') return;
  game.furthestX = Math.max(game.furthestX, player.x);
  player.aim = Math.atan2(mouse.y - (player.y - GUN_HEIGHT), mouse.x + game.cameraX - player.x);
  if (mouse.down && player.fireCooldown <= 0 && player.frozenTime <= 0 && player.dizzyTime <= 0) {
    fireWeapon(player);
  }
}

// ---------- held by a willow ----------
function struggle(player: Player, grab: Grab, dt: number): void {
  const { tree } = grab;
  player.invulnerable -= dt;
  player.fireCooldown -= dt;
  grab.time += dt;
  if (player.jumpBuffer > 0) {
    player.jumpBuffer = 0;
    grab.struggles++;
    game.shake = 4;
    sound.creak();
  }
  const damageNeeded = tree.maxHp * GRAB.breakDamage * (isBoss(tree) ? 0.15 : 1);
  const isFree =
    tree.dead ||
    grab.struggles >= GRAB.struggles ||
    grab.time > GRAB.maxTime ||
    grab.startHp - tree.hp > damageNeeded;
  if (isFree) {
    breakFree(player);
    return;
  }
  const dx = tree.x - player.x;
  const dy = tree.y - 45 - player.y;
  const distance = Math.hypot(dx, dy);
  const step = Math.min(distance, GRAB.pull * dt);
  if (distance > 1) {
    player.x += (dx / distance) * step;
    player.y += (dy / distance) * step;
  }
  player.vx = 0;
  player.vy = 0;
  player.grounded = false;
  grab.squeezeTimer -= dt;
  if (grab.squeezeTimer > 0) return;
  grab.squeezeTimer = GRAB.squeezeEvery;
  player.invulnerable = 0;
  hurtPlayer(SPECIES.willow.damage(game.anger.willow));
}

// ---------- on foot ----------
/**
 * Ice never hurts. It takes most of your grip, and lets you run much faster than you can on snow, so you can
 * feel yourself picking up speed on it.
 */
const ICE = { grip: 0.12, speed: 1.6 } as const;

function move(player: Player, dt: number): void {
  run(player, dt);
  jump(player, dt);
  const previousY = player.y;
  player.vy = Math.min(player.vy + PLAYER.gravity * dt, 900);
  player.x = stayInBounds(player.x + player.vx * dt);
  player.y += player.vy * dt;
  land(player, previousY);
}

function run(player: Player, dt: number): void {
  const steer = (isHeld('KeyD', 'ArrowRight') ? 1 : 0) - (isHeld('KeyA', 'ArrowLeft') ? 1 : 0);
  const wanted = player.frozenTime > 0 ? 0 : steer;
  const onIce = player.grounded && player.y === GROUND_Y && isIcy(player.x);
  const grip = onIce ? ICE.grip : player.grounded ? 1 : 0.65;
  const glide = onIce ? ICE.speed : 1;
  // Ice dust flies from your boots once you are going faster than a run.
  if (onIce && Math.abs(player.vx) > PLAYER.speed * 1.08 && chance(0.6)) {
    spray(player.x - directionOf(player.vx) * 8, GROUND_Y - 2, 1, SPRAY.ice, 90);
  }
  const maxChange = PLAYER.accel * dt * grip;
  const weaponWeight = mouse.down ? WEAPONS[game.weapon].moveScale : 1;
  const swiftness = 1 + SWIFT.speedPerStep * Math.min(SWIFT.maxSteps, game.upgrades.swift);
  player.vx += clamp(
    wanted * PLAYER.speed * weaponWeight * swiftness * glide - player.vx,
    -maxChange,
    maxChange,
  );
  player.invulnerable -= dt;
  player.jumpBuffer -= dt;
  player.fireCooldown -= dt;
  player.dropTimer -= dt;
  player.grabImmunity -= dt;
  if (game.wind) player.x += game.wind.direction * game.wind.push * windStrength() * dt;
}

function jump(player: Player, dt: number): void {
  player.coyoteTime = player.grounded ? 0.09 : player.coyoteTime - dt;
  if (player.jumpBuffer > 0 && player.coyoteTime > 0) {
    player.vy = -PLAYER.jump;
    player.jumpBuffer = 0;
    player.coyoteTime = 0;
    player.grounded = false;
    player.jumping = true;
  }
  // One more jump in the air, until you next stand on something.
  if (player.grounded) player.airJumps = 0;
  else if (player.jumpBuffer > 0 && player.airJumps < 1 && player.frozenTime <= 0) {
    player.vy = -PLAYER.jump * PLAYER.airJump;
    player.jumpBuffer = 0;
    player.airJumps++;
    player.jumping = true;
    spray(player.x, player.y, 8, '#cfd6de', 110);
    sound.tone(420, 760, 0.12, 0.12, 'triangle');
  }
  // Letting go early makes a shorter jump.
  if (player.jumping && !isHeld('Space', 'KeyW', 'ArrowUp') && player.vy < -220) player.vy = -220;
  if (player.vy >= 0) player.jumping = false;
  if (isHeld('KeyS', 'ArrowDown')) player.dropTimer = 0.18;
}

/** You can't leave the level, walk far back into parts already removed, or flee a boss. */
function stayInBounds(x: number): number {
  const { arena } = game;
  let bounded = Math.max(x, game.levelStartX + 420, game.furthestX - 800);
  if (arena && game.fight) bounded = Math.max(bounded, arena.x + 30);
  if (arena) bounded = Math.min(bounded, arena.x + arena.w - 30);
  return bounded;
}

/** Stop on the ground or on a ledge, if the player came down onto one since `previousY`. */
function land(player: Player, previousY: number): void {
  player.grounded = false;
  const ground = groundAt(player.x);
  if (ground && player.y >= GROUND_Y && previousY <= GROUND_Y + 14) {
    player.y = GROUND_Y;
    player.vy = 0;
    player.grounded = true;
    player.safeX = clamp(player.x, ground.x + 30, ground.x + ground.w - 30);
    return;
  }
  if (player.vy < 0 || player.dropTimer > 0) return; // ledges only stop you on the way down
  for (const ledge of game.ledges) {
    const above = player.x > ledge.x - 8 && player.x < ledge.x + ledge.w + 8;
    if (!above || previousY > ledge.y + 1 || player.y < ledge.y) continue;
    if (ledge.kind === 'lilyPad' && ledge.y > GROUND_Y + 45) continue; // gone under
    player.y = ledge.y;
    player.vy = 0;
    if (ledge.kind === 'mushroom') {
      player.vy = -960;
      player.coyoteTime = 0;
      player.jumpBuffer = 0;
      ledge.squash = 1;
      sound.tone(130, 420, 0.25, 0.35);
    } else {
      player.grounded = true;
    }
    if (ledge.kind === 'lilyPad') ledge.stoodOn = 0.15;
  }
}

function fallIntoPit(player: Player): void {
  player.invulnerable = 0;
  hurtPlayer(PLAYER.pitDamage);
  if (game.mode !== 'play') return;
  player.x = climbOutAt(player);
  player.safeX = player.x;
  // The wind lets you get your feet under you before it blows again.
  game.wind = null;
  game.gustTimer = Math.max(game.gustTimer, 5);
  player.y = GROUND_Y;
  player.vx = 0;
  player.vy = 0;
  player.invulnerable = Math.max(player.invulnerable, 1.3);
}

/** How far from the lip of a pit you are put back, so one knock or gust does not send you straight in again. */
const CLIMB_OUT_INSET = 90;

/**
 * Where to stand after falling into a pit: on the far side if you were past the middle of it, otherwise on the
 * side you came from. Either way well back from the edge, or in the middle of a narrow strip of ground.
 */
function climbOutAt(player: Player): number {
  let near: Span | null = null;
  let far: Span | null = null;
  for (const ground of game.grounds) {
    if (ground.x + ground.w <= player.x && (!near || ground.x > near.x)) near = ground;
    if (ground.x >= player.x && (!far || ground.x < far.x)) far = ground;
  }
  const nearSpot = near && near.x + near.w - Math.min(CLIMB_OUT_INSET, near.w / 2);
  const farSpot = far && far.x + Math.min(CLIMB_OUT_INSET, far.w / 2);
  // The near side is no use if the level would push you off it again.
  const nearIsOpen = nearSpot !== null && stayInBounds(nearSpot) === nearSpot;
  const farIsOpen = farSpot !== null && stayInBounds(farSpot) === farSpot;
  const pastMiddle = near !== null && far !== null && player.x > (near.x + near.w + far.x) / 2;
  if (farIsOpen && (pastMiddle || !nearIsOpen)) return farSpot;
  if (nearIsOpen) return nearSpot;
  return player.safeX;
}
