/** The gun in the player's hands, and the shots that don't look like ordinary bullets. */
import { mouse } from '../core/input';
import { rand } from '../core/math';
import { ctx } from '../core/stage';
import { GLOW } from '../data/tuning';
import { game } from '../state';
import type { Bullet, WeaponKind } from '../types';
import { fillDot } from './brushes';

function box(color: string, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/** The color of the Freeze Ray's beam, and of anything it has frozen. */
export const FROST = '#9fe4ff';

/** The color of the Vine Gun's shot, and of the vines it leaves around a tree. */
export const VINE = '#7dbd55';

/** Drawn from the shoulder, pointing right. */
export const GUN_ART: Readonly<Record<WeaponKind, () => void>> = {
  rifle() {
    box('#75777a', 8, -4, 19, 4);
    box('#4a3323', 6, -2, 8, 6);
  },
  scatter() {
    box('#6a6c70', 8, -5, 20, 3.4);
    box('#85878b', 8, -1.4, 20, 3.4);
    box('#5a3a22', 2, -2, 10, 7);
  },
  gatling() {
    const turn = mouse.down ? Math.floor(game.time * 30) % 2 : 0;
    box('#54565b', 4, -6, 12, 11);
    for (let i = 0; i < 3; i++) box((i + turn) % 2 ? '#93969b' : '#6c6f74', 15, -5 + i * 3, 17, 2.2);
  },
  piercer() {
    box('#3e3550', 4, -4, 30, 5);
    box(GLOW.pierce, 10, -2.4, 24, 1.8);
    box('#5a3a22', 2, -1, 8, 7);
  },
  saw() {
    const shake = mouse.down ? rand(-0.8, 0.8) : 0;
    const chainOffset = mouse.down ? game.time * 190 : 0;
    box('#c2542a', 2, -7, 14, 12);
    box('#9fa3a8', 15, -4 + shake, 46, 7);
    ctx.fillStyle = '#d9dde0';
    for (let i = 0; i < 10; i++) {
      const x = 16 + ((i * 4.7 + chainOffset) % 45);
      ctx.fillRect(x, -6 + shake, 2.2, 2.4);
      ctx.fillRect(x, 3 + shake, 2.2, 2.4);
    }
  },
  flame() {
    box('#7a3a22', 2, -1, 12, 8);
    box('#85878b', 8, -4, 22, 4);
    box(GLOW.ember, 30, -4.5, 3, 5);
  },
  vine() {
    box('#4a3323', 2, -2, 9, 8);
    box('#5d7a3c', 8, -4, 18, 5);
    box(VINE, 13, -6, 3, 9);
    box(VINE, 20, -6, 3, 9);
    box('#3f5a2a', 26, -5, 3, 7);
  },
  frost() {
    box('#3a4a5c', 2, -2, 9, 8);
    box('#8fa9bd', 8, -4, 18, 5);
    box(FROST, 12, -8, 8, 3);
    box(FROST, 26, -5, 4, 7);
  },
  gale() {
    box('#3c4a48', 2, -2, 10, 8);
    box('#7f8a86', 8, -4, 15, 5);
    box('#7f8a86', 23, -6, 5, 9);
    box(GLOW.swift, 28, -7.5, 3, 12);
  },
};

/** How far each gun reaches from the shoulder, for fitting its picture into a box. */
export const GUN_LENGTH: Readonly<Record<WeaponKind, number>> = {
  rifle: 27,
  scatter: 28,
  gatling: 32,
  piercer: 34,
  saw: 61,
  flame: 33,
  gale: 31,
  frost: 30,
  vine: 29,
};

/** Flamethrower puffs, Heartpiercer, Freeze Ray and Vine Gun beams, and Gale Gun gusts. Ordinary bullets are drawn in glows.ts. */
export function drawSpecialShots(): void {
  for (const bullet of game.bullets) {
    if (bullet.look === 'flame') drawFlamePuff(bullet);
    else if (bullet.look === 'beam' || bullet.look === 'frost' || bullet.look === 'vine') drawBeam(bullet);
    else if (bullet.look === 'gust') drawGust(bullet);
  }
}

function drawFlamePuff(bullet: Bullet): void {
  const age = 1 - bullet.life / bullet.fullLife;
  ctx.globalAlpha = 0.85 * (1 - age * 0.8);
  ctx.fillStyle = age < 0.3 ? '#ffe0a0' : age < 0.65 ? '#ff9a3a' : '#d8481c';
  fillDot(ctx, bullet.x - game.cameraX, bullet.y - age * 10, 4 + age * 15);
  ctx.globalAlpha = 1;
}

/** A curved front of air that widens and fades as it travels. */
function drawGust(bullet: Bullet): void {
  const age = 1 - bullet.life / bullet.fullLife;
  ctx.save();
  ctx.translate(bullet.x - game.cameraX, bullet.y);
  ctx.rotate(Math.atan2(bullet.vy, bullet.vx));
  ctx.globalAlpha = 0.75 * (1 - age);
  ctx.strokeStyle = '#cfeee6';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-14, 0, 14 + age * 16, -0.7, 0.7);
  ctx.stroke();
  ctx.restore();
}

function drawBeam(bullet: Bullet): void {
  const x = bullet.x - game.cameraX;
  const color =
    bullet.look === 'frost'
      ? FROST
      : bullet.look === 'vine'
        ? VINE
        : bullet.burning
          ? GLOW.ember
          : GLOW.pierce;
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x, bullet.y);
  ctx.lineTo(x - bullet.vx * 0.07, bullet.y - bullet.vy * 0.07);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.stroke();
}
