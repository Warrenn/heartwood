/** A grabbing vine in flight. What happens to a held player is in player.ts. */
import { sound } from '../core/audio';
import { GROUND_Y } from '../core/stage';
import type { VineStats } from '../data/trees';
import { GRAB } from '../data/tuning';
import { game } from '../state';
import type { Tree, Vine } from '../types';
import { hurtPlayer } from './combat';
import { vineRoot } from './species-attacks';

const RETURN_SPEED = 620;

export function updateVine(tree: Tree, vine: Vine, dt: number, stats: VineStats, anger: number): void {
  if (vine.holding) {
    vine.x = game.player.x;
    vine.y = game.player.y - 26;
  } else if (vine.extending) {
    extend(tree, vine, dt, stats, anger);
  } else {
    reelIn(tree, vine, dt, stats, anger);
  }
}

function extend(tree: Tree, vine: Vine, dt: number, stats: VineStats, anger: number): void {
  const { player } = game;
  const root = vineRoot(tree);
  vine.x += vine.vx * dt;
  vine.y += vine.vy * dt;
  if (Math.hypot(vine.x - root.x, vine.y - root.y) > stats.reach(anger) || vine.y > GROUND_Y)
    vine.extending = false;
  const touching = Math.hypot(vine.x - player.x, vine.y - (player.y - 26)) < 27;
  if (!touching || player.invulnerable > 0 || player.grabImmunity > 0 || player.grab) return;
  const shieldBefore = game.shield;
  hurtPlayer(stats.damage(anger), tree.x, false);
  vine.extending = false;
  const blocked = game.shield !== shieldBefore;
  if (blocked || game.mode !== 'play') return;
  vine.holding = true;
  player.grab = { tree, time: 0, startHp: tree.hp, struggles: 0, squeezeTimer: GRAB.squeezeEvery };
  player.jumpBuffer = 0;
  sound.scream();
}

function reelIn(tree: Tree, vine: Vine, dt: number, stats: VineStats, anger: number): void {
  const root = vineRoot(tree);
  const dx = root.x - vine.x;
  const dy = root.y - vine.y;
  const distance = Math.hypot(dx, dy);
  const step = RETURN_SPEED * dt;
  if (distance <= step) {
    tree.vine = null;
    tree.cooldown = stats.interval(anger);
  } else {
    vine.x += (dx / distance) * step;
    vine.y += (dy / distance) * step;
  }
}
