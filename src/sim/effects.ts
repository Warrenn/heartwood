/** Throwaway specks (blood, sparks, dirt) and screen shake. */
import { rand } from '../core/math';
import { game } from '../state';

export const SPRAY = {
  blood: '#7c1018',
  playerBlood: '#8d1119',
  bark: '#3a2c20',
  dirt: '#2b2018',
  fire: '#ff7a2e',
  ice: '#c8ecff',
} as const;

export function spray(x: number, y: number, count: number, color: string, speed = 160): void {
  for (let i = 0; i < count; i++) {
    game.particles.push({
      x,
      y,
      vx: rand(-speed, speed),
      vy: rand(-speed * 1.3, speed * 0.4),
      life: rand(0.3, 0.9),
      color,
      size: rand(1, 3.2),
    });
  }
}

/** Jolt the screen, without weakening a stronger shake already going on. */
export function shakeAtLeast(amount: number): void {
  game.shake = Math.max(game.shake, amount);
}
