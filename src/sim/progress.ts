/** Moving through a level: ledges that react, the boss arena, and on to the next place. */
import { sound } from '../core/audio';
import { clamp } from '../core/math';
import { GROUND_Y, STAGE_WIDTH } from '../core/stage';
import { save } from '../core/storage';
import { isLastLevel } from '../data/levels';
import { BOSSES } from '../data/trees';
import { clearWorld, game, say } from '../state';
import type { Arena } from '../types';
import { wake } from './combat';
import { buildWeapons } from './weapons';
import { generateWorld } from './world';

/** Seconds to show a level's name. */
export const TITLE_CARD_TIME = 3.6;
/** The fade to the next level: black at CHANGE_AT, clear again at END. */
const FADE = { changeAt: 0.6, end: 1.5 } as const;

export function updateProgress(dt: number): void {
  updateLedges(dt);
  game.titleCardTime -= dt;
  if (game.fadeTime > 0) {
    updateFade(dt);
    return;
  }
  const { arena } = game;
  if (!arena) return;
  if (!game.fight && !arena.cleared && game.player.x > arena.x + 400) startFight(arena);
  if (arena.cleared) leaveArena(arena, dt);
}

function updateLedges(dt: number): void {
  for (const ledge of game.ledges) {
    if (ledge.kind === 'mushroom') {
      if (ledge.squash > 0) ledge.squash -= dt * 5;
    } else if (ledge.kind === 'lilyPad') {
      // Holds for 0.8s of standing, then goes down. Recovers when left alone.
      ledge.load = clamp(ledge.load + (ledge.stoodOn > 0 ? dt : -dt * 0.8), 0, 1.6);
      ledge.stoodOn -= dt;
      const bob = Math.sin(game.time * 2 + ledge.x) * 1.2;
      ledge.y = ledge.restY + bob + Math.min(4, ledge.load * 10) + Math.max(0, ledge.load - 0.8) * 95;
    }
  }
}

function startFight(arena: Arena): void {
  const { boss } = arena;
  game.fight = boss;
  boss.cooldown = 1.8;
  wake(boss);
  say(BOSSES[boss.kind].entrance);
  sound.scream();
  game.shake = 12;
}

/** After the last boss the run is won. After any other, walk to the right edge with its heart. */
function leaveArena(arena: Arena, dt: number): void {
  arena.clearedTime += dt;
  if (isLastLevel()) {
    if (arena.clearedTime > 2.6) winRun();
    return;
  }
  const atExit = game.player.x > arena.x + arena.w - 130;
  const heartTaken = !game.pickups.some((pickup) => pickup.kind === 'heart');
  if (arena.clearedTime > 1 && atExit && heartTaken) game.fadeTime = dt;
}

function winRun(): void {
  game.mode = 'won';
  game.endTime = 0;
  game.isRecord = !game.practice && game.furthestX > game.bestX;
  if (game.isRecord) save('best', game.furthestX);
  if (!game.practice) save('grave', 0);
}

function updateFade(dt: number): void {
  const before = game.fadeTime;
  game.fadeTime += dt;
  if (before < FADE.changeAt && game.fadeTime >= FADE.changeAt) enterNextLevel();
  if (game.fadeTime > FADE.end) game.fadeTime = 0;
}

function enterNextLevel(): void {
  const { player } = game;
  game.levelIndex++;
  game.levelStartX = game.generatedToX;
  game.arena = null;
  game.titleCardTime = TITLE_CARD_TIME;
  clearWorld();
  game.particles = [];
  player.x = game.levelStartX + 600;
  player.y = GROUND_Y;
  player.vx = 0;
  player.vy = 0;
  player.safeX = player.x;
  player.grab = null;
  player.invulnerable = 1;
  game.furthestX = player.x;
  game.cameraX = player.x - STAGE_WIDTH * 0.4;
  generateWorld();
  buildWeapons({ announce: true });
}
