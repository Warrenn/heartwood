/** Who gets hurt, and what happens then. */
import { sound } from '../core/audio';
import { clamp, directionOf, elementAt, rand } from '../core/math';
import type { Direction } from '../core/math';
import { GROUND_Y } from '../core/stage';
import { save } from '../core/storage';
import { isLastLevel } from '../data/levels';
import { BOSS, BOSSES, SPECIES, footY, isBoss, statsOf } from '../data/trees';
import { AMMO, FIRE, GLOW, GRAB, GUN, HEAL, PLAYER, SHIELD, UPGRADE } from '../data/tuning';
import { game, say } from '../state';
import type { BossTree, PickupKind, Player, ReflectedKind, SpeciesTree, Tree } from '../types';
import { SPRAY, spray } from './effects';

/** Cheats that stay on between runs. Set by the test menu in cheats.ts. */
export const cheatFlags = { invincible: false };

/** Damage of one hit from the held weapon. Its level IS its damage; bounces and burning scale with it too. */
export const weaponDamage = (): number =>
  GUN.damage + UPGRADE.damage * ((game.weaponLevels[game.weapon] ?? 1) - 1);

// ---------- the shield ----------
export const facing = (player: Player): Direction => (Math.cos(player.aim) < 0 ? -1 : 1);

/** Would the shield stop something coming from this x? It only covers the side you aim at. */
export const isShielded = (fromX: number): boolean =>
  game.mode === 'play' && game.shield > 0 && (fromX - game.player.x) * facing(game.player) >= 0;

/** Mirror a projectile off the shield, whose surface is square to your aim. It becomes one of your bullets. */
export function reflect(kind: ReflectedKind, vx: number, vy: number): void {
  const { player } = game;
  const normalX = Math.cos(player.aim);
  const normalY = Math.sin(player.aim);
  const speed = Math.hypot(vx, vy) || 1;
  const dot = (vx * normalX + vy * normalY) / speed;
  const mirrored = Math.atan2(vy / speed - 2 * dot * normalY, vx / speed - 2 * dot * normalX);
  const angle = (dot < 0 ? mirrored : player.aim) + rand(-0.04, 0.04);
  const x = player.x + facing(player) * 16;
  const y = player.y - 28;
  game.bullets.push({
    x,
    y,
    vx: Math.cos(angle) * SHIELD.bounceSpeed,
    vy: Math.sin(angle) * SHIELD.bounceSpeed,
    life: 1.4,
    fullLife: 1.4,
    damage: weaponDamage() * SHIELD.bounceDamage[kind],
    burning: false,
    look: 'bullet',
    knockback: 0,
    freeze: 0,
    bind: 0,
    pierceLeft: 0,
    alreadyHit: [],
    reflected: kind,
  });
  spray(x, y, 4, GLOW.shield, 120);
  sound.tone(1250, 620, 0.14, 0.14, 'triangle');
}

// ---------- hurting the player ----------
/**
 * @param fromX where the attack came from, or null if it has no side (pits, falling things, burning ground).
 *   Only attacks with a side can be blocked or knock you back.
 */
export function hurtPlayer(damage: number, fromX: number | null = null, knockback = true): void {
  const { player } = game;
  if (player.invulnerable > 0 || game.mode !== 'play' || cheatFlags.invincible) return;
  const blocked = fromX !== null && isShielded(fromX);
  player.invulnerable = PLAYER.invulnerableTime;
  game.shake = blocked ? 5 : 9;
  if (fromX !== null && knockback) {
    player.vx = directionOf(player.x - fromX) * 230;
    player.vy = Math.min(player.vy, -150);
  }
  if (blocked) {
    wearShield(player);
    return;
  }
  if (game.shield && fromX !== null && !game.hints.unguardedBack) {
    game.hints.unguardedBack = true;
    say('Your back is bare.');
  }
  player.hp -= damage;
  game.hurtFlash = 0.35;
  spray(player.x, player.y - 28, 14, SPRAY.playerBlood);
  sound.burst(700, 0.25, 0.5);
  sound.tone(190, 60, 0.25, 0.3, 'square');
  if (player.hp > 0) return;
  if (game.lives > 1) loseLife(player);
  else endRun(player);
}

function wearShield(player: Player): void {
  game.shield--;
  const holds = game.shield > 0;
  spray(player.x + facing(player) * 14, player.y - 28, holds ? 8 : 26, GLOW.shield, holds ? 130 : 230);
  sound.burst(1800, 0.12, 0.4);
  sound.tone(340, 120, 0.2, 0.3, 'triangle');
  if (holds) return;
  say('Your shield splinters.');
  sound.burst(900, 0.45, 0.5);
}

/** Up again on the spot, with everything you were carrying. */
function loseLife(player: Player): void {
  game.lives--;
  game.lifeLostTime = 1.2;
  game.shake = 18;
  game.hitstop = 0.25;
  player.hp = player.maxHp;
  player.invulnerable = 2.5;
  if (player.grab) breakFree(player);
  sound.scream();
  spray(player.x, player.y - 40, 40, SPRAY.playerBlood, 260);
  say(game.lives === 1 ? 'The roots have tasted you. Last life.' : 'The roots let go. This time.');
}

function endRun(player: Player): void {
  game.lives = 0;
  player.hp = 0;
  game.mode = 'dead';
  game.endTime = 0;
  sound.scream();
  game.isRecord = !game.practice && game.furthestX > game.bestX;
  if (game.practice) return;
  if (game.isRecord) save('best', game.furthestX);
  save('grave', player.x);
}

/** Tear loose from a willow with a small hop. */
export function breakFree(player: Player): void {
  const vine = player.grab?.tree.vine;
  if (vine) {
    vine.holding = false;
    vine.extending = false;
  }
  player.grab = null;
  player.grabImmunity = GRAB.immunity;
  player.vy = -420;
  player.coyoteTime = 0;
  player.jumpBuffer = 0;
  spray(player.x, player.y - 28, 12, '#7d9a5f');
  sound.burst(1500, 0.2, 0.35);
}

// ---------- hurting trees ----------
export function wake(tree: Tree): void {
  if (tree.awake) return;
  tree.awake = true;
  sound.creak();
  if (tree.kind !== 'sapling') return;
  tree.vy = -330; // bursts out of the ground
  tree.grounded = false;
  spray(tree.x, GROUND_Y, 12, SPRAY.dirt);
}

/** Can it be hurt right now? Buried saplings, and bosses whose fight hasn't begun, are safe. */
export function isTargetable(tree: Tree): boolean {
  if (tree.dead) return false;
  if (isBoss(tree)) return game.fight !== null;
  return tree.kind !== 'sapling' || tree.awake;
}

export interface TreeHit {
  readonly damage: number;
  readonly x: number;
  readonly y: number;
  /** Horizontal direction the hit travels; only its sign matters. */
  readonly directionX: number;
  readonly burning: boolean;
  /** It was one of their own projectiles, thrown back by the shield. */
  readonly reflected: boolean;
  /** Speed it shoves the tree back at, for the Gale Gun. Bosses don't budge. */
  readonly knockback?: number;
  /** Seconds it freezes the tree for, for the Freeze Ray. Bosses don't freeze. */
  readonly freeze?: number;
  /** Seconds it ties the tree down for, for the Vine Gun. Bosses tear free at once. */
  readonly bind?: number;
}

export function hitTree(tree: Tree, hit: TreeHit): void {
  tree.hp -= hit.damage * (isBoss(tree) && hit.reflected ? BOSS.bounceBonus : 1);
  tree.hurtFlash = 0.08;
  wake(tree);
  if (tree.kind === 'sapling') tree.vx += Math.sign(hit.directionX) * 60;
  // Several gusts from one blast don't add up: the tree takes the strongest.
  if (hit.knockback && !isBoss(tree)) {
    tree.shove = Math.sign(hit.directionX) * Math.max(Math.abs(tree.shove), hit.knockback);
  }
  spray(hit.x, hit.y, 5, SPRAY.blood, 110);
  sound.burst(420, 0.07, 0.25);
  if (hit.burning) {
    tree.burnTime = FIRE.burnTime;
    tree.frozenTime = 0; // fire thaws
    spray(hit.x, hit.y, 4, GLOW.ember, 140);
  }
  if (hit.freeze && !isBoss(tree)) freeze(tree, hit.freeze);
  if (hit.bind && !isBoss(tree)) {
    tree.boundTime = hit.bind;
    spray(tree.x, footY(tree) - 12, 10, '#7dbd55', 130);
  }
  if (tree.hp <= 0) killTree(tree);
}

/** Frozen solid: it can't move or attack, any fire on it goes out, and a willow lets go. */
function freeze(tree: Tree, seconds: number): void {
  tree.frozenTime = seconds;
  tree.burnTime = 0;
  if (game.player.grab?.tree === tree) breakFree(game.player);
  spray(tree.x, footY(tree) - statsOf(tree).height * 0.5, 10, '#cdeeff', 150);
  sound.tone(1900, 2600, 0.12, 0.12, 'triangle');
}

function killTree(tree: Tree): void {
  if (isBoss(tree)) killBoss(tree);
  else killSpeciesTree(tree);
}

function dropPickup(kind: PickupKind, x: number, y: number, vy: number): void {
  game.pickups.push({ kind, x, y, vy, time: 0, taken: false });
}

/** Your first kill drops the rifle. After that, trees sometimes drop ammo for whatever guns you carry. */
function dropForGuns(tree: SpeciesTree): void {
  const rifleIsOut = game.pickups.some((pickup) => pickup.kind === 'rifle');
  if (!game.weaponLevels.rifle) {
    if (!rifleIsOut) dropPickup('rifle', tree.x, tree.y - 40, -260);
    return;
  }
  if (rand() < AMMO.dropChance) dropPickup('ammo', tree.x - 26, tree.y - 30, -240);
}

function killSpeciesTree(tree: SpeciesTree): void {
  const { height, drops } = SPECIES[tree.kind];
  const isSapling = tree.kind === 'sapling';
  if (rand() < FIRE.dropChance) dropPickup('ember', tree.x + 26, tree.y - 30, -240);
  dropForGuns(tree);
  tree.dead = true;
  if (!tree.summoned) game.kills[tree.kind]++;
  spray(tree.x, tree.y - height * 0.4, isSapling ? 14 : 46, SPRAY.blood, isSapling ? 150 : 260);
  spray(tree.x, tree.y - height * 0.5, isSapling ? 6 : 24, SPRAY.bark, 220);
  if (drops) {
    dropPickup(drops, tree.x, GROUND_Y - 60, -220);
    game.shake = 13;
    game.hitstop = 0.07;
    sound.scream();
  } else {
    sound.burst(1100, 0.2, 0.25);
    const roll = rand();
    if (roll < SHIELD.dropChance) dropPickup('shield', tree.x, tree.y - 25, -160);
    else if (roll < SHIELD.dropChance + HEAL.dropChance) dropPickup('heal', tree.x, tree.y - 25, -160);
  }
  raiseAnger(tree);
}

function raiseAnger({ kind }: SpeciesTree): void {
  const { killsPerAnger, warnings } = SPECIES[kind];
  const anger = Math.floor(game.kills[kind] / killsPerAnger);
  if (anger <= game.anger[kind]) return;
  game.anger[kind] = anger;
  say(elementAt(warnings, clamp(anger - 1, 0, warnings.length - 1)));
}

/** The Rotting Elm does not fall. Everything it swallowed comes out at once. */
function burstApart(boss: BossTree): void {
  const colors = [SPRAY.blood, '#7b8763', '#a8c43a', '#e8e2c8', SPRAY.fire, '#c0141c', SPRAY.bark] as const;
  for (let i = 0; i < 26; i++) {
    const color = colors[i % colors.length] ?? SPRAY.blood;
    spray(boss.x + rand(-110, 110), boss.y - rand(10, 340), 28, color, 380 + (i % 4) * 130);
  }
  // A ring of fire and gore thrown outward along the ground.
  for (let i = 0; i < 12; i++) {
    spray(boss.x + (i - 5.5) * 34, boss.y - 20, 14, i % 2 ? SPRAY.fire : '#c0141c', 620);
  }
  game.shake = 46;
  game.hitstop = 0.3;
  game.hurtFlash = 0.5;
  sound.burst(90, 1.8, 1);
  sound.burst(900, 0.9, 0.9);
  sound.tone(160, 30, 1.2, 0.6, 'sawtooth');
  say('The Rotting Elm bursts apart.');
}

function killBoss(boss: BossTree): void {
  boss.dead = true;
  game.fight = null;
  if (game.arena) game.arena.cleared = true;
  game.shake = 24;
  game.hitstop = 0.18;
  sound.scream();
  sound.burst(180, 1.4, 1);
  for (let i = 0; i < 7; i++) {
    spray(boss.x + rand(-50, 50), boss.y - rand(20, 260), 26, i % 2 ? SPRAY.blood : SPRAY.bark, 300);
  }
  if (boss.kind === 'elm') burstApart(boss);
  // Everything it had in the air goes with it, and so do its saplings.
  game.enemyShots = [];
  game.shockwaves = [];
  game.blades = [];
  game.hazards = [];
  game.fires = [];
  game.scorchZones = [];
  game.walls = [];
  game.zones = [];
  for (const tree of game.trees) {
    if (tree.kind !== 'sapling' || !tree.awake) continue;
    tree.dead = true;
    spray(tree.x, tree.y - 20, 10, SPRAY.bark);
  }
  game.player.invulnerable = 2;
  if (isLastLevel()) return;
  dropPickup('heart', boss.x, GROUND_Y - 120, -260);
  say(`${BOSSES[boss.kind].name} falls.`);
}

// ---------- fire ----------
export function updateBurning(tree: Tree, dt: number): void {
  if (tree.dead || tree.burnTime <= 0) return;
  const { halfWidth, height } = statsOf(tree);
  tree.burnTime -= dt;
  tree.hp -= weaponDamage() * FIRE.burn * dt;
  if (rand() < 0.25) {
    game.particles.push({
      x: tree.x + rand(-1, 1) * halfWidth,
      y: tree.y - rand(height),
      vx: rand(-20, 20),
      vy: -rand(120, 220),
      life: rand(0.3, 0.7),
      color: GLOW.ember,
      size: rand(1.5, 3),
    });
  }
  spreadFire(tree, dt);
  if (tree.hp <= 0) killTree(tree);
}

/** A burning tree heats its neighbors until they catch. */
function spreadFire(source: Tree, dt: number): void {
  const { halfWidth, height } = statsOf(source);
  for (const tree of game.trees) {
    if (tree === source || tree.burnTime > 0 || tree.caughtFire || !isTargetable(tree)) continue;
    const gap = Math.abs(tree.x - source.x) - statsOf(tree).halfWidth - halfWidth;
    if (gap > FIRE.spreadGap) continue;
    tree.heat += dt;
    if (rand() < 0.35) {
      // Sparks drift across as a warning.
      const direction = Math.sign(tree.x - source.x);
      game.particles.push({
        x: source.x + direction * halfWidth,
        y: source.y - rand(20, height * 0.7),
        vx: direction * rand(90, 190),
        vy: -rand(70, 170),
        life: rand(0.4, 0.8),
        color: GLOW.ember,
        size: rand(1.5, 3),
      });
    }
    if (tree.heat >= FIRE.catchTime) catchFire(tree);
  }
}

function catchFire(tree: Tree): void {
  tree.caughtFire = true;
  tree.burnTime = FIRE.burnTime;
  wake(tree);
  spray(tree.x, tree.y - statsOf(tree).height * 0.4, 14, GLOW.ember, 170);
  sound.burst(1000, 0.45, 0.35);
  if (game.hints.fireSpreads) return;
  game.hints.fireSpreads = true;
  say('The fire is spreading.');
}
