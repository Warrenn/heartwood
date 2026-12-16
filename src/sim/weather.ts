/** Storms in the jungle, gusts in winter, and the height of the farm's background fire. Drawn by render/weather.ts. */
import { sound } from '../core/audio';
import { chance, clamp, rand } from '../core/math';
import type { Direction } from '../core/math';
import { GROUND_Y, STAGE_WIDTH } from '../core/stage';
import { currentLevel } from '../data/levels';
import { game } from '../state';
import type { LightningBranch } from '../types';

export function updateWeather(dt: number): void {
  const { style } = currentLevel();
  if (style === 'winter') updateGusts(dt);
  if (game.wind) {
    game.wind.time += dt;
    if (game.wind.time > game.wind.duration) game.wind = null;
  }
  // The far fire dies down during a boss fight, so only the King's own flames look dangerous.
  game.blaze = clamp(game.blaze + (game.fight ? -dt : dt) * 0.8, 0, 1);
  if (style === 'jungle') updateStorm(dt);
}

// ---------- wind ----------
/** Every so often the wind shoves you back the way you came. */
function updateGusts(dt: number): void {
  game.gustTimer -= dt;
  if (game.gustTimer > 0 || game.wind) return;
  game.gustTimer = rand(12, 18);
  if (!game.fight) startWind(-1, 3.2, 75);
}

export function startWind(direction: Direction, duration: number, push: number): void {
  game.wind = { direction, duration, push, time: 0 };
  sound.burst(700, duration, 0.35, 'bandpass');
}

/** Current strength, 0 to 1. Rises over the first 0.8s, so the snow streaks warn you before you feel it. */
export function windStrength(): number {
  const { wind } = game;
  if (!wind) return 0;
  return clamp(wind.time / 0.8, 0, 1) ** 2 * clamp((wind.duration - wind.time) * 2, 0, 1);
}

// ---------- lightning ----------
/** Strikes are 8 to 15 seconds apart, with two soft pulses each, to stay easy on the eyes. */
function updateStorm(dt: number): void {
  const { storm } = game;
  storm.sinceStrike += dt;
  storm.nextStrike -= dt;
  if (storm.nextStrike > 0) return;
  storm.nextStrike = rand(8, 15);
  storm.sinceStrike = 0;
  storm.x = rand(120, STAGE_WIDTH - 120);
  storm.showsFigure = chance(0.5);
  storm.branches = [];
  growLightning(storm.branches, storm.x, -20, GROUND_Y - 40, rand(-4, 4), 4);
  setTimeout(thunder, rand(350, 1300));
}

function growLightning(
  branches: LightningBranch[],
  startX: number,
  startY: number,
  endY: number,
  lean: number,
  width: number,
): void {
  let x = startX;
  let y = startY;
  const points: [number, number][] = [[x, y]];
  while (y < endY) {
    y += rand(14, 30);
    x += rand(-20, 20) + lean;
    points.push([x, y]);
    if (width > 2 && chance(0.24))
      growLightning(branches, x, y, y + rand(50, 130), rand(-14, 14), width * 0.45);
  }
  branches.push({ points, width });
}

function thunder(): void {
  if (game.mode !== 'play') return;
  sound.burst(170, 2.6, 0.75);
  sound.burst(420, 0.7, 0.3);
}

/** Brightness of the current strike, 0 to 1. */
export function lightningBrightness(): number {
  const t = game.storm.sinceStrike;
  if (currentLevel().style !== 'jungle' || t > 1.4) return 0;
  const firstPulse = Math.exp(-t * 13);
  const secondPulse = t > 0.2 ? 0.8 * Math.exp(-(t - 0.2) * 5) : 0;
  return Math.max(firstPulse, secondPulse);
}
