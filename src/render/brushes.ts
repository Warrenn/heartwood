/** Small drawing helpers shared by everything in render/. `pen` is any 2D context: the stage or an off-screen surface. */
import { STAGE_WIDTH, ctx } from '../core/stage';
import { GLOW } from '../data/tuning';
import { game } from '../state';
import type { TreeShape } from '../types';

export type Pen = CanvasRenderingContext2D;

/** Any angle past 2π closes the circle. */
const FULL_TURN = 7;

export function fillDot(pen: Pen, x: number, y: number, radius: number): void {
  pen.beginPath();
  pen.arc(x, y, radius, 0, FULL_TURN);
  pen.fill();
}

export function fillOval(pen: Pen, x: number, y: number, radiusX: number, radiusY: number, tilt = 0): void {
  pen.beginPath();
  pen.ellipse(x, y, radiusX, radiusY, tilt, 0, FULL_TURN);
  pen.fill();
}

export function fillPolygon(pen: Pen, points: readonly (readonly [x: number, y: number])[]): void {
  pen.beginPath();
  points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
  pen.fill();
}

export function strokeLine(pen: Pen, x1: number, y1: number, x2: number, y2: number): void {
  pen.beginPath();
  pen.moveTo(x1, y1);
  pen.lineTo(x2, y2);
  pen.stroke();
}

/** A leaf growing from (x, y) in the direction `angle`. */
export function leaf(pen: Pen, x: number, y: number, length: number, angle: number): void {
  const centerX = x + (Math.cos(angle) * length) / 2;
  const centerY = y + (Math.sin(angle) * length) / 2;
  fillOval(pen, centerX, centerY, length / 2, length * 0.17, angle);
}

/**
 * Draw a tree skeleton in the current stroke color.
 * @param sway how far the top moves, in pixels
 * @param height the tree's height; parts higher up bend more
 */
export function strokeShape(pen: Pen, shape: TreeShape, time: number, sway: number, height: number): void {
  const bend = (y: number): number => Math.sin(time * 1.3 + y * 0.012) * sway * (y / height) ** 2;
  pen.lineCap = 'round';
  for (const [x1, y1, x2, y2, width] of shape) {
    pen.lineWidth = width;
    strokeLine(pen, x1 + bend(y1), y1, x2 + bend(y2), y2);
  }
}

/** The upper edge of every flattish branch, for laying snow on a tree. */
export const snowOn = (shape: TreeShape): TreeShape =>
  shape
    .filter(([x1, y1, x2, y2, width]) => width > 1.5 && Math.abs(x2 - x1) > Math.abs(y2 - y1) * 0.6)
    .map(([x1, y1, x2, y2, width]) => {
      const above = width * 0.4;
      return [x1, y1 - above - 0.8, x2, y2 - above - 0.8, Math.max(1.6, width * 0.5)];
    });

/** One flickering flame standing on (x, y). Different seeds flicker out of step. */
export function drawFlame(x: number, y: number, width: number, height: number, seed: number): void {
  const tip = Math.sin(game.time * 9 + seed) * width * 0.35;
  const h = height * (0.85 + 0.2 * Math.sin(game.time * 13 + seed * 2));
  const layers = [
    [1, GLOW.ember],
    [0.55, '#ffd98a'],
  ] as const;
  for (const [k, color] of layers) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x + tip * k, y - h * k);
    ctx.quadraticCurveTo(x + width * 0.9 * k, y - h * 0.4 * k, x + width * 0.5 * k, y);
    ctx.lineTo(x - width * 0.5 * k, y);
    ctx.quadraticCurveTo(x - width * 0.9 * k, y - h * 0.4 * k, x + tip * k, y - h * k);
    ctx.fill();
  }
}

/** @param squint 0 is wide open, 1 is shut */
export function drawEyes(x: number, y: number, gap: number, radius: number, color: string, squint = 0): void {
  ctx.fillStyle = color;
  for (const side of [-1, 1]) {
    fillOval(ctx, x + side * gap, y, radius * 1.35, Math.max(0.4, radius * 0.72 * (1 - squint)), side * -0.5);
  }
}

export function drawText(
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = 'left',
): void {
  ctx.font = `${size}px Georgia, "Times New Roman", serif`;
  ctx.textAlign = align;
  ctx.fillStyle = '#000b';
  ctx.fillText(text, x + 1, y + 1.5);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/** Wrap x into 0..span, so drifting things come back around the other side. */
export const wrap = (x: number, span: number): number => ((x % span) + span) % span;

/** Is anything from x to x + w (screen coordinates) near enough to be worth drawing? */
export const isOnScreen = (x: number, w: number): boolean => x < STAGE_WIDTH + 40 && x + w > -40;
