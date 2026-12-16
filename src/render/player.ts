/** Drawing the man, his shield, and his grave. */
import { clamp, rand } from '../core/math';
import { GROUND_Y, STAGE_WIDTH, ctx } from '../core/stage';
import { currentLevel } from '../data/levels';
import { GLOW, SHIELD } from '../data/tuning';
import { facing } from '../sim/combat';
import { groundAt } from '../sim/world';
import { game } from '../state';
import type { Player } from '../types';
import { fillDot, fillOval, fillPolygon, strokeLine } from './brushes';
import { drawBodyClothes, drawFaceCover, drawHat, legColor } from './outfits';
import { drawHattedTree } from './trees';
import { GUN_ART } from './weapons';

export function drawPlayer(): void {
  const { player } = game;
  const x = player.x - game.cameraX;
  if (game.mode === 'title') return;
  if (game.mode === 'dead') {
    drawBody(x, player.y);
    return;
  }
  // Blink while invulnerable, but not while held: losing sight of yourself then is confusing.
  if (player.invulnerable > 0 && !player.grab && Math.floor(game.time * 18) % 2) return;
  // Dizzy from the firewhirl: he staggers, turning this way and that.
  const face = player.dizzyTime > 0 ? (Math.sin(game.time * 16) > 0 ? 1 : -1) : facing(player);
  ctx.save();
  ctx.translate(x, player.y);
  ctx.scale(face, 1);
  drawLegs(player, face);
  drawCoatAndHead(player, face);
  if (game.shield) drawShield(11, -25, 0.95, SHIELD.hits - game.shield);
  if (player.grab) drawVineBindings();
  if (player.frozenTime > 0) {
    // Cased in ice.
    ctx.fillStyle = 'rgba(159,228,255,.5)';
    ctx.strokeStyle = '#e8fbff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-15, 0);
    ctx.lineTo(-13, -50);
    ctx.lineTo(-4, -62);
    ctx.lineTo(9, -58);
    ctx.lineTo(16, -40);
    ctx.lineTo(14, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // From here on, the pen is at the shoulder and points along the aim.
  ctx.translate(0, -34);
  ctx.rotate(face > 0 ? player.aim : Math.PI - player.aim);
  ctx.strokeStyle = '#4c5159';
  ctx.lineWidth = 5;
  strokeLine(ctx, 0, 0, 13, 1);
  GUN_ART[game.weapon]();
  if (game.muzzleFlash > 0) {
    ctx.fillStyle = '#ffe2a0';
    fillPolygon(ctx, [
      [27, -5],
      [27 + rand(13, 24), -2],
      [27, 2],
    ]);
  }
  ctx.restore();
}

/** Lying where he fell, with a tree growing out of him. */
function drawBody(x: number, y: number): void {
  ctx.fillStyle = '#0d0e10';
  fillOval(ctx, x, y - 5, 25, 7);
  if (game.endTime > 0.5)
    drawHattedTree(x, y, clamp((game.endTime - 0.5) / 2.2, 0.01, 1) * 0.75, currentLevel().style);
}

function drawLegs(player: Player, face: number): void {
  const stride = player.grounded ? Math.sin(player.walkCycle) * Math.min(1, Math.abs(player.vx) / 120) : 0.7;
  /** 1 walking forward, -1 walking backward. */
  const direction = Math.sign(player.vx) * face || 1;
  ctx.strokeStyle = legColor(currentLevel().style);
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, -21);
    ctx.lineTo(side * stride * 6 * direction + 2, -11);
    ctx.lineTo(side * stride * 11 * direction, -2);
    ctx.stroke();
  }
}

function drawCoatAndHead(player: Player, face: number): void {
  const flap = Math.sin(game.time * 8) * 1.5 - clamp(player.vx * face, -200, 200) * 0.05;
  const { style } = currentLevel();
  drawBodyClothes(style, flap);
  ctx.fillStyle = '#b09a86';
  fillDot(ctx, 1, -47, 6);
  drawFaceCover(style, flap);
  drawHat(0, -51, style);
}

function drawVineBindings(): void {
  ctx.strokeStyle = '#7d9a5f';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (const y of [-37, -30, -23]) {
    ctx.moveTo(-10, y);
    ctx.quadraticCurveTo(0, y + 5, 10, y - 2);
  }
  ctx.stroke();
}

/** A slab of bark. `wear` counts the hits taken, each adding a crack. */
export function drawShield(x: number, y: number, scale: number, wear: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.moveTo(-8, -13);
  ctx.quadraticCurveTo(0, -17, 8, -13);
  ctx.lineTo(8, 3);
  ctx.quadraticCurveTo(6, 12, 0, 16);
  ctx.quadraticCurveTo(-6, 12, -8, 3);
  ctx.closePath();
  ctx.fillStyle = '#5b4632';
  ctx.fill();
  ctx.strokeStyle = GLOW.shield;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.strokeStyle = '#130d08';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  if (wear > 0) {
    ctx.moveTo(8, -8);
    ctx.lineTo(1, -5);
    ctx.lineTo(3, 0);
    ctx.lineTo(-3, 4);
  }
  if (wear > 1) {
    ctx.moveTo(-7, -11);
    ctx.lineTo(-3, -4);
    ctx.lineTo(-7, 1);
    ctx.moveTo(1, 14);
    ctx.lineTo(2, 7);
    ctx.lineTo(7, 4);
  }
  ctx.stroke();
  ctx.restore();
}

/** The tree that grew where you last died. */
export function drawGrave(): void {
  const x = game.graveX - game.cameraX;
  if (!game.graveX || game.mode === 'dead' || game.practice) return;
  if (x > -150 && x < STAGE_WIDTH + 150 && groundAt(game.graveX)) drawHattedTree(x, GROUND_Y, 0.75);
}
