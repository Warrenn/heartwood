/** Everything that flies, rolls, falls or burns, once something else has launched it. */
import { sound } from '../core/audio';
import { directionOf, clamp } from '../core/math';
import { GROUND_Y } from '../core/stage';
import { FISH, MONKEY, OWL, BUBBLE, CHILL_TIME, SCORCH, SPECIES, footY, statsOf } from '../data/trees';
import { angleToPlayer, shoot } from './species-attacks';
import { game, say } from '../state';
import type { Blade, Bullet, EnemyShot, EnemyShotKind, Hazard, Tree } from '../types';
import { cheatFlags, hitTree, hurtPlayer, isShielded, isTargetable, reflect } from './combat';
import { SPRAY, spray } from './effects';
import { groundAt } from './world';

// ---------- the player's ----------
export function updateBullets(dt: number): void {
  for (const bullet of game.bullets) {
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.life -= dt;
    if (bullet.y > GROUND_Y && groundAt(bullet.x)) {
      bullet.life = 0;
      spray(bullet.x, GROUND_Y, 3, SPRAY.dirt, 90);
      continue;
    }
    for (const tree of game.trees) {
      if (!isTargetable(tree) || bullet.alreadyHit.includes(tree) || !isInside(bullet, tree)) continue;
      bullet.alreadyHit.push(tree);
      if (bullet.pierceLeft-- <= 0) bullet.life = 0;
      hitTree(tree, {
        damage: bullet.damage,
        x: bullet.x,
        y: bullet.y,
        directionX: bullet.vx,
        burning: bullet.burning,
        reflected: bullet.reflected !== null,
        knockback: bullet.knockback,
        freeze: bullet.freeze,
        bind: bullet.bind,
      });
      if (bullet.life <= 0) break;
    }
  }
}

function isInside(bullet: Bullet, tree: Tree): boolean {
  const { halfWidth, height } = statsOf(tree);
  return Math.abs(bullet.x - tree.x) < halfWidth && bullet.y < footY(tree) && bullet.y > footY(tree) - height;
}

// ---------- needles, nuts, spores, snowballs ----------
export function updateEnemyShots(dt: number): void {
  for (const shot of game.enemyShots) {
    if (shot.kind === 'spore') homeIn(shot, dt, 165, 190);
    if (shot.kind === 'monkey') {
      updateMonkey(shot, dt);
      continue;
    }
    if (shot.kind === 'bubble') {
      updateBubble(shot, dt);
      continue;
    }
    // Seekers follow you for the first part of their flight, then fly straight, so they can be sidestepped late.
    if (shot.kind === 'seeker' && shot.life > SEEKER.blindFor) steer(shot, dt);
    if (shot.kind === 'owl') spitPellets(shot, dt);
    if (shot.kind === 'fish') swim(shot, dt);
    shot.vy += shot.gravity * dt;
    shot.x += shot.vx * dt;
    shot.y += shot.vy * dt;
    shot.life -= dt;
    if (shootDown(shot)) continue;
    if (shot.rollSpeed) roll(shot, dt);
    if (shot.y > GROUND_Y && groundAt(shot.x)) hitGround(shot);
    else if (touchesPlayer(shot)) hitPlayer(shot);
  }
}

/** Drift after the player, working up to `speed` at `accel` per second. */
function homeIn(shot: EnemyShot, dt: number, speed: number, accel: number): void {
  const dx = game.player.x - shot.x;
  const dy = game.player.y - 26 - shot.y;
  const distance = Math.hypot(dx, dy) || 1;
  const maxChange = accel * dt;
  shot.vx += clamp((dx / distance) * speed - shot.vx, -maxChange, maxChange);
  shot.vy += clamp((dy / distance) * speed - shot.vy, -maxChange, maxChange);
}

/** The Old Saguaro's needles: how sharply they turn, and how long before the end they stop turning. */
const SEEKER = { turn: 1.7, blindFor: 2 } as const;

/** Turn toward the player without changing speed. */
function steer(shot: EnemyShot, dt: number): void {
  const speed = Math.hypot(shot.vx, shot.vy);
  const heading = Math.atan2(shot.vy, shot.vx);
  const wanted = Math.atan2(game.player.y - 26 - shot.y, game.player.x - shot.x);
  // The shortest way round, from -π to π.
  const difference =
    ((((wanted - heading + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
  const angle = heading + clamp(difference, -SEEKER.turn * dt, SEEKER.turn * dt);
  shot.vx = Math.cos(angle) * speed;
  shot.vy = Math.sin(angle) * speed;
}

/** The Old Reef's bubbles drift after you and burst when touched, shot, or simply ripe. */
/**
 * A monkey has three things it does: climb down (not yet moving sideways), run along the ground at you, and leap
 * (the only time gravity pulls on it).
 */
function updateMonkey(monkey: EnemyShot, dt: number): void {
  const { player } = game;
  const floor = GROUND_Y - MONKEY.ride;
  monkey.life -= dt;
  if (shootDown(monkey)) return;
  const leaping = monkey.gravity > 0;
  const climbing = !leaping && monkey.vx === 0 && monkey.y < floor;
  if (climbing) {
    monkey.y = Math.min(floor, monkey.y + MONKEY.climb * dt);
    if (monkey.y >= floor) monkey.vx = directionOf(player.x - monkey.x, -1) * MONKEY.run;
  } else if (leaping) {
    monkey.vy += monkey.gravity * dt;
    monkey.x += monkey.vx * dt;
    monkey.y += monkey.vy * dt;
    if (monkey.y >= floor && monkey.vy > 0) {
      // Down again: it skids on a little, then turns and comes back.
      monkey.y = floor;
      monkey.vy = 0;
      monkey.gravity = 0;
      monkey.vx = Math.sign(monkey.vx) * MONKEY.run;
    }
  } else {
    const toward = directionOf(player.x - monkey.x, 1);
    monkey.vx = clamp(monkey.vx + toward * 900 * dt, -MONKEY.run, MONKEY.run);
    monkey.x += monkey.vx * dt;
    monkey.y = floor;
    const gap = Math.abs(player.x - monkey.x);
    if (gap < MONKEY.leapFrom && gap > 40 && Math.sign(monkey.vx) === toward) {
      monkey.vy = -MONKEY.leapUp;
      monkey.gravity = MONKEY.leapGravity;
      monkey.vx = toward * MONKEY.run * 1.25;
      sound.tone(1400, 1900, 0.09, 0.14, 'square');
    }
  }
  if (touchesPlayer(monkey)) hitPlayer(monkey);
}

/** A fish drifts until its last `FISH.dartFor` seconds, then goes straight for where you are standing at that moment. */
function swim(fish: EnemyShot, dt: number): void {
  if (fish.life > FISH.dartFor) {
    fish.vx *= 1 - dt * 1.5;
    fish.vy *= 1 - dt * 1.5;
    if (fish.life - dt > FISH.dartFor) return;
    const angle = angleToPlayer(fish.x, fish.y);
    fish.vx = Math.cos(angle) * FISH.dartSpeed;
    fish.vy = Math.sin(angle) * FISH.dartSpeed;
    sound.tone(1300, 500, 0.08, 0.08, 'triangle');
  }
}

/** The owl spits at you at a steady beat for as long as it is in the air. */
function spitPellets(owl: EnemyShot, dt: number): void {
  const beat = game.fight?.secondPhase ? OWL.spitAngry : OWL.spit;
  if (Math.floor(owl.life / beat) === Math.floor((owl.life - dt) / beat)) return;
  const angle = angleToPlayer(owl.x, owl.y);
  shoot({
    kind: 'pellet',
    x: owl.x,
    y: owl.y + 6,
    vx: Math.cos(angle) * OWL.pelletSpeed,
    vy: Math.sin(angle) * OWL.pelletSpeed,
    life: 2.4,
    damage: OWL.pelletDamage,
  });
  sound.tone(700, 420, 0.07, 0.1, 'square');
}

function updateBubble(bubble: EnemyShot, dt: number): void {
  homeIn(bubble, dt, 125, 150);
  bubble.x += bubble.vx * dt;
  bubble.y += bubble.vy * dt;
  bubble.life -= dt;
  const bullet = game.bullets.find(
    (b) => b.life > 0 && Math.hypot(b.x - bubble.x, b.y - bubble.y) < bubble.radius + 6,
  );
  if (bullet) bullet.life = 0;
  if (bullet || bubble.life <= 0 || touchesPlayer(bubble)) burst(bubble);
}

function burst(bubble: EnemyShot): void {
  const { player } = game;
  bubble.life = 0;
  spray(bubble.x, bubble.y, 26, '#bfeaff', 260);
  sound.burst(900, 0.25, 0.6);
  sound.tone(240, 60, 0.2, 0.4);
  if (Math.hypot(player.x - bubble.x, player.y - 26 - bubble.y) > BUBBLE.blast) return;
  game.shake = 10;
  hurtPlayer(bubble.damage ?? BUBBLE.damage, bubble.x);
}

/** What flies off each kind of thing when it is shot out of the air. */
const SHOT_DOWN_COLOR: Readonly<Record<EnemyShotKind, string>> = {
  needle: '#d8e2ad',
  seeker: '#ff6a4a',
  nut: '#c9a06a',
  apple: '#c8322a',
  spore: '#b7d08a',
  pollen: '#e8d24a',
  fire: SPRAY.fire,
  shard: '#c8ecff',
  snowball: '#e8f2f8',
  acid: '#9dff4a',
  bubble: '#bfeaff',
  crow: '#1c1a22',
  owl: '#8a8f6a',
  monkey: '#6a4a36',
  fish: '#ff7f6a',
  pellet: '#c9d08a',
  sap: '#d9902a',
  chill: '#c9f2ff',
};

/** Anything an enemy throws can be shot out of the air. Bullets are used up doing it; flame, wind and beams are not. */
function shootDown(shot: EnemyShot): boolean {
  const reach = Math.max(16, shot.radius + 9);
  const bullet = game.bullets.find(
    (b) => b.life > 0 && !b.reflected && Math.hypot(b.x - shot.x, b.y - shot.y) < reach,
  );
  if (!bullet) return false;
  if (bullet.look === 'bullet') bullet.life = 0;
  shot.life = 0;
  spray(shot.x, shot.y, 10, SHOT_DOWN_COLOR[shot.kind], 160);
  sound.tone(900, 300, 0.08, 0.12, 'square');
  return true;
}

function roll(shot: EnemyShot, dt: number): void {
  const size = (): number => shot.radius || 10;
  const onGround = shot.y > GROUND_Y - size() && shot.y < GROUND_Y + 16 && groundAt(shot.x);
  if (!onGround) return;
  if (shot.radius) shot.radius = Math.min(27, shot.radius + dt * 5); // snowballs grow
  shot.y = GROUND_Y - size();
  shot.vy = 0;
  shot.vx = Math.sign(shot.vx) * shot.rollSpeed;
}

function hitGround(shot: EnemyShot): void {
  shot.life = 0;
  if (shot.kind === 'nut') spray(shot.x, GROUND_Y, 9, '#c9a06a');
  if (shot.kind === 'acid') {
    game.zones.push({
      kind: 'acid',
      x: shot.x,
      y: GROUND_Y,
      vx: 0,
      radius: 36,
      life: 4,
      fullLife: 4,
      damage: 9,
    });
    spray(shot.x, GROUND_Y, 10, '#9dff4a', 150);
    sound.burst(2400, 0.2, 0.25, 'highpass');
  }
  if (shot.kind === 'sap') {
    game.zones.push({
      kind: 'sap',
      x: shot.x,
      y: GROUND_Y,
      vx: 0,
      radius: 62,
      life: 6,
      fullLife: 6,
      damage: 0,
    });
    spray(shot.x, GROUND_Y, 10, '#d9902a', 150);
    sound.burst(500, 0.2, 0.3);
  }
  if (shot.kind === 'fire') {
    game.fires.push({ x: shot.x, life: 2.6 });
    spray(shot.x, GROUND_Y, 8, SPRAY.fire);
  }
}

function touchesPlayer(shot: EnemyShot): boolean {
  const { player } = game;
  const reach = shot.radius ? shot.radius + 7 : shot.kind === 'needle' ? 11 : 17;
  return Math.abs(shot.x - player.x) < reach && shot.y > player.y - 50 && shot.y - shot.radius < player.y;
}

function hitPlayer(shot: EnemyShot): void {
  const fromX = shot.x - shot.vx;
  const caught = isShielded(fromX); // ask first: being hit may use up the shield
  if (shot.kind === 'chill' && !caught && game.player.invulnerable <= 0 && !cheatFlags.invincible) {
    game.player.frozenTime = CHILL_TIME;
    game.player.vx = 0;
    say('Frozen.');
    sound.tone(2200, 900, 0.3, 0.2, 'triangle');
  }
  hurtPlayer(shot.damage ?? SPECIES.pine.damage(game.anger.pine), fromX, false);
  shot.life = 0;
  if (caught) reflect(shot.kind, shot.vx, shot.vy);
}

// ---------- birch blades ----------
export function updateBlades(dt: number): void {
  for (const blade of game.blades) {
    blade.time += dt;
    const { time, turnTime } = blade;
    const along = blade.speed * (time - (time * time) / (2 * turnTime)); // slows, stops at turnTime, comes back
    blade.vx = blade.dirX * (1 - time / turnTime);
    blade.x = blade.startX + blade.dirX * along;
    blade.y = blade.startY + blade.dirY * along;
    if (time > turnTime * 2) blade.life = 0;
    else if (bladeTouchesPlayer(blade)) bladeHitsPlayer(blade);
  }
}

const bladeTouchesPlayer = ({ x, y }: Blade): boolean =>
  Math.abs(x - game.player.x) < 16 && y > game.player.y - 54 && y < game.player.y + 4;

function bladeHitsPlayer(blade: Blade): void {
  // On the way back it comes from the other side, so the shield has to face the other way.
  const fromX = blade.x - Math.sign(blade.vx) * 60;
  const caught = isShielded(fromX);
  if (game.player.invulnerable > 0 && !caught) return;
  hurtPlayer(SPECIES.birch.damage(game.anger.birch), fromX, false);
  blade.life = 0;
  if (!caught) return;
  const heading = Math.sign(1 - blade.time / blade.turnTime);
  reflect('blade', blade.vx, blade.dirY * heading * Math.abs(blade.vx / blade.dirX));
}

// ---------- along the ground ----------
export function updateShockwaves(dt: number): void {
  const { player } = game;
  for (const wave of game.shockwaves) {
    if (wave.wait > 0) {
      wave.wait -= dt;
      continue;
    }
    wave.x += wave.direction * wave.speed * dt;
    wave.life -= dt;
    const lowEnough = player.y > GROUND_Y - 24 && player.y <= GROUND_Y;
    if (!groundAt(wave.x)) wave.life = 0;
    else if (Math.abs(wave.x - player.x) < 17 && lowEnough) {
      hurtPlayer(wave.damage ?? SPECIES.oak.damage(game.anger.oak), wave.x - wave.direction * 40);
    }
  }
}

export function updateFires(dt: number): void {
  const { player } = game;
  for (const fire of game.fires) {
    fire.life -= dt;
    if (Math.abs(fire.x - player.x) < 19 && player.y > GROUND_Y - 18) hurtPlayer(9);
  }
}

export function updateScorchZones(dt: number): void {
  const { player } = game;
  for (const zone of game.scorchZones) {
    if (zone.delay > 0) {
      zone.delay -= dt;
      if (zone.delay > 0) continue;
      game.shake = 9;
      sound.burst(700, 0.9, 0.7);
      continue;
    }
    zone.life -= dt;
    const alight = zone.life < SCORCH.burn - 0.2;
    const inside = player.x > zone.x && player.x < zone.x + zone.w;
    const touching = player.grounded || player.y > GROUND_Y - 18; // ledges burn too
    if (alight && inside && touching) hurtPlayer(SCORCH.damage);
  }
}

// ---------- from above and below ----------
/** These have no side, so the shield can't stop them. */
export function updateHazards(dt: number): void {
  for (const hazard of game.hazards) {
    if (hazard.delay > 0) {
      hazard.delay -= dt;
      if (hazard.delay > 0 || hazard.type !== 'root') continue;
      spray(hazard.x, GROUND_Y, 8, SPRAY.dirt);
      sound.burst(400, 0.2, 0.35);
      continue;
    }
    hazard.life -= dt;
    strike(hazard, dt);
  }
}

function strike(hazard: Hazard, dt: number): void {
  const { player } = game;
  const offset = Math.abs(hazard.x - player.x);
  if (hazard.type === 'root') {
    if (offset < 21 && player.y > GROUND_Y - 78) hurtPlayer(hazard.damage);
    return;
  }
  hazard.y += 640 * dt;
  if (offset < 20 && hazard.y > player.y - 56 && hazard.y < player.y) {
    hurtPlayer(hazard.damage);
    hazard.life = 0;
  }
  if (hazard.y <= GROUND_Y) return;
  hazard.life = 0;
  spray(hazard.x, GROUND_Y, 7, hazard.icy ? SPRAY.ice : '#5a3a26');
  sound.burst(600, 0.1, 0.25);
}
