/** Boss behavior between attacks: the second phase, walking, leaping. */
import { sound } from '../core/audio';
import { clamp, elementAt, rand, sum } from '../core/math';
import { GROUND_Y } from '../core/stage';
import { BOSS, BOSSES, MOTHER_VINE, SPECIES, WALK } from '../data/trees';
import { currentArena, game, say, worstGrudge } from '../state';
import type { BossTree, RootFoot, RootWalk } from '../types';
import { BOSS_ATTACKS, LEAP_GRAVITY } from './boss-attacks';
import { hurtPlayer } from './combat';
import { SPRAY, shakeAtLeast, spray } from './effects';
import { attackAs, sendShockwave, throwVine } from './species-attacks';
import { updateVine } from './vines';

export function updateBoss(boss: BossTree, dt: number): void {
  if (!game.fight) return;
  boss.awakeTime += dt;
  if (!boss.secondPhase && boss.hp < boss.maxHp * BOSS.secondPhaseAt) enterSecondPhase(boss);
  if (boss.walk) walkOnRoots(boss, boss.walk, dt);
  if (boss.kind === 'pale' && boss.secondPhase && !boss.arenaFrozen) freezeArena(boss);
  if (boss.kind === 'king') moveKing(boss, dt);
  if (boss.vine) {
    updateVine(boss, boss.vine, dt, MOTHER_VINE, game.anger.willow);
    if (!boss.vine) boss.cooldown = BOSSES[boss.kind].interval * 0.6;
    return;
  }
  if (boss.leaping) return;
  boss.cooldown -= dt;
  if (boss.cooldown <= 0) attack(boss);
}

function attack(boss: BossTree): void {
  const { interval, attacks } = BOSSES[boss.kind];
  boss.cooldown = interval * (boss.secondPhase ? 0.78 : 1);
  boss.turn++;
  // In the second phase, every third attack is the grudge.
  if (!boss.secondPhase || !boss.grudge || boss.turn % 3 !== 2) {
    BOSS_ATTACKS[elementAt(attacks, boss.turn % attacks.length)](boss);
    return;
  }
  const anger = Math.min(6, game.anger[boss.grudge]);
  if (boss.grudge === 'willow') throwVine(boss, MOTHER_VINE, anger);
  else attackAs(boss.grudge, boss, anger);
}

// ---------- the second phase ----------
function enterSecondPhase(boss: BossTree): void {
  boss.secondPhase = true;
  boss.grudge = worstGrudge();
  boss.cooldown = Math.max(boss.cooldown, 1);
  game.shake = 16;
  sound.scream();
  if (boss.kind === 'redwood') {
    boss.cooldown = WALK.rise + 1;
    boss.walk = {
      riseTime: 0,
      nextFoot: 1,
      stepTimer: 0,
      feet: WALK.feet.map((offset) => ({
        x: boss.x + offset,
        from: 0,
        to: 0,
        progress: 1,
        wait: 0,
        height: 0,
      })),
    };
    say('It pulls up its roots.');
  } else {
    announceGrudge(boss);
  }
}

function announceGrudge({ grudge }: BossTree): void {
  say(grudge ? `It remembers the ${SPECIES[grudge].name.toLowerCase()}.` : 'It does not know your name.');
}

function freezeArena(boss: BossTree): void {
  const { x, w } = currentArena();
  boss.arenaFrozen = true;
  game.ice.push({ x, w, meltTime: null });
}

// ---------- the Burnt King ----------
function moveKing(king: BossTree, dt: number): void {
  const { player } = game;
  if (king.leaping) {
    king.vy += LEAP_GRAVITY * dt;
    king.x += king.vx * dt;
    king.y += king.vy * dt;
    if (king.y >= GROUND_Y) landKing(king);
  } else if (Math.abs(player.x - king.x) > 110) {
    king.x += Math.sign(player.x - king.x) * (king.secondPhase ? 62 : 42) * dt;
  }
  const touching = Math.abs(player.x - king.x) < 42 && player.y - 50 < king.y && player.y > king.y - 180;
  if (touching) hurtPlayer(16, king.x);
}

function landKing(king: BossTree): void {
  king.y = GROUND_Y;
  king.vy = 0;
  king.grounded = true;
  king.leaping = false;
  game.shake = 16;
  sound.burst(220, 0.6, 1);
  for (const direction of [-1, 1] as const) {
    sendShockwave({ x: king.x + direction * 50, direction, speed: 300, life: 2.5, damage: 16 });
  }
  spray(king.x, GROUND_Y, 30, SPRAY.fire, 240);
  if (!king.secondPhase) return;
  for (const offset of [-60, 0, 60]) game.fires.push({ x: king.x + offset, life: 2.6 });
}

// ---------- the Redwood on its roots ----------
function walkOnRoots(boss: BossTree, walk: RootWalk, dt: number): void {
  if (walk.riseTime < WALK.rise) {
    riseFromGround(boss, walk, dt);
    return;
  }
  walk.stepTimer -= dt;
  if (walk.stepTimer <= 0) startStep(boss, walk);
  for (const foot of walk.feet) moveFoot(foot, dt);
  // The trunk follows the middle of its feet.
  const arena = currentArena();
  const middle = sum(walk.feet.map((foot) => foot.x)) / walk.feet.length;
  boss.x += (clamp(middle, arena.x + 130, arena.x + arena.w - 130) - boss.x) * Math.min(1, dt * 3);
}

function riseFromGround(boss: BossTree, walk: RootWalk, dt: number): void {
  walk.riseTime += dt;
  const k = clamp(walk.riseTime / WALK.rise, 0, 1);
  boss.lift = WALK.lift * k * k * (3 - 2 * k); // ease in and out
  shakeAtLeast(7);
  spray(boss.x + rand(-110, 110), GROUND_Y, 2, SPRAY.dirt, 260);
  if (walk.riseTime >= WALK.rise) announceGrudge(boss);
}

function startStep(boss: BossTree, walk: RootWalk): void {
  const { player } = game;
  const arena = currentArena();
  const foot = elementAt(walk.feet, walk.nextFoot);
  let to = boss.x + elementAt(WALK.feet, walk.nextFoot) + clamp(player.x - boss.x, -WALK.stride, WALK.stride);
  if (Math.abs(player.x - to) < 55) to = player.x; // no resting underneath it
  foot.from = foot.x;
  foot.to = clamp(to, arena.x + 20, arena.x + arena.w - 20);
  foot.progress = 0;
  foot.wait = WALK.warn;
  walk.nextFoot = elementAt(WALK.nextFoot, walk.nextFoot);
  walk.stepTimer = WALK.stepEvery;
}

function moveFoot(foot: RootFoot, dt: number): void {
  if (foot.progress >= 1) return;
  if (foot.wait > 0) {
    foot.wait -= dt; // its landing spot is marked, but it is still planted
    return;
  }
  foot.progress = Math.min(1, foot.progress + dt / WALK.swing);
  foot.x = foot.from + (foot.to - foot.from) * foot.progress;
  foot.height = Math.sin(foot.progress * Math.PI) * 66;
  if (foot.progress < 1) return;
  foot.height = 0;
  shakeAtLeast(5);
  spray(foot.x, GROUND_Y, 7, SPRAY.dirt, 130);
  sound.burst(190, 0.22, 0.5);
  const { player } = game;
  if (Math.abs(player.x - foot.x) < 27 && player.y > GROUND_Y - 45) hurtPlayer(WALK.damage);
}
