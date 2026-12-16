/*
 * What the man wears in each place.
 * Everything is drawn with his feet at (0, 0), facing right: hips at y -21, shoulders at -42, head centered on (1, -47).
 */
import { ctx } from '../core/stage';
import type { LevelStyle } from '../data/levels';
import { game } from '../state';
import { fillOval, fillPolygon, strokeLine } from './brushes';

interface Outfit {
  readonly legs: string;
  /** Everything from the shoulders to the hips. `flap` is how far the hem swings, in pixels; negative is behind him. */
  drawBody(flap: number): void;
  /** The hat, with the middle of its brim at (x, y). */
  drawHat(x: number, y: number): void;
  /** Anything worn over the face or neck, drawn on top of the head. */
  drawFaceCover?(flap: number): void;
}

const FUR = '#b9b3a4';

/** The top half of an oval, sitting on the line y: the crown of a soft hat. */
function fillDome(x: number, y: number, radiusX: number, radiusY: number): void {
  ctx.beginPath();
  ctx.ellipse(x, y, radiusX, radiusY, 0, Math.PI, 0);
  ctx.fill();
}

/** Adding a place to `LevelStyle` makes the compiler ask for its outfit here. */
const OUTFITS: Readonly<Record<LevelStyle, Outfit>> = {
  /** An old canvas diving suit with a weight belt, an air tank, and a brass helmet with one porthole. */
  sea: {
    legs: '#6f6548',
    drawBody() {
      ctx.fillStyle = '#4a5058';
      ctx.fillRect(-12, -41, 6, 18);
      ctx.fillStyle = '#8a7c58';
      fillPolygon(ctx, [
        [-8, -42],
        [8, -42],
        [8, -19],
        [-8, -19],
      ]);
      ctx.fillStyle = '#3a3a34';
      ctx.fillRect(-8, -26, 16, 3.5);
    },
    drawHat(x, y) {
      ctx.fillStyle = '#b08a3a';
      fillOval(ctx, x + 1, y + 4, 10, 10);
      ctx.fillRect(x - 7, y + 12, 16, 3);
      ctx.fillStyle = '#9fd0e0';
      fillOval(ctx, x + 5, y + 4, 4, 4.5);
    },
  },

  /** A survivor: a worn leather jacket, a cap, and a gas mask. */
  city: {
    legs: '#25282c',
    drawBody(flap) {
      ctx.fillStyle = '#5a3a2c';
      fillPolygon(ctx, [
        [-7, -42],
        [7, -42],
        [8, -18],
        [-8 + flap * 0.4, -17],
      ]);
      ctx.strokeStyle = '#2f1f18';
      ctx.lineWidth = 1.5;
      strokeLine(ctx, 2, -42, 2, -18);
    },
    drawHat(x, y) {
      ctx.fillStyle = '#2c3a30';
      fillDome(x, y + 1, 7, 7);
      ctx.fillRect(x - 6, y, 16, 2.5);
    },
    drawFaceCover() {
      ctx.fillStyle = '#2a2c2e';
      fillPolygon(ctx, [
        [-2, -47],
        [7, -47.5],
        [7, -41],
        [1, -40],
      ]);
      fillOval(ctx, 8.5, -42.5, 3, 3);
      ctx.fillStyle = '#9fb8a8';
      fillOval(ctx, 4, -47.5, 2, 2);
    },
  },

  /** A miner's jacket with a bright stripe, and a hard hat with a lamp. */
  cave: {
    legs: '#2a2622',
    drawBody(flap) {
      ctx.fillStyle = '#5a4a2e';
      fillPolygon(ctx, [
        [-7, -42],
        [7, -42],
        [8, -17],
        [-8 + flap * 0.5, -16],
      ]);
      ctx.fillStyle = '#d8c23a';
      ctx.fillRect(-7, -30, 14.5, 2.5);
    },
    drawHat(x, y) {
      ctx.fillStyle = '#d8b02a';
      fillDome(x, y + 1, 8, 8);
      ctx.fillRect(x - 9, y, 19, 2.5);
      ctx.fillStyle = '#fff2b0';
      fillOval(ctx, x + 7, y - 3, 2.6, 2.6);
    },
  },

  /** A striped poncho, a wide hat against the sun, and a cloth over the face against the dust. */
  desert: {
    legs: '#4a3b2a',
    drawBody(flap) {
      const hemBack = -13 + flap;
      ctx.fillStyle = '#b08a52';
      fillPolygon(ctx, [
        [-5, -43],
        [6, -43],
        [12, -22],
        [hemBack, -20],
      ]);
      ctx.strokeStyle = '#8c3a2c';
      ctx.lineWidth = 2;
      strokeLine(ctx, hemBack * 0.8, -26, 10.5, -28);
    },
    drawHat(x, y) {
      ctx.fillStyle = '#c9a86a';
      fillOval(ctx, x, y + 1, 17, 2.8);
      fillDome(x, y, 6, 9);
    },
    drawFaceCover() {
      ctx.fillStyle = '#d8d2c0';
      fillPolygon(ctx, [
        [-3, -46],
        [7, -46.5],
        [6, -41],
        [1, -39.5],
      ]);
    },
  },

  /** A white pressure suit with a pack on the back, and a glass helmet. */
  space: {
    legs: '#c9ced6',
    drawBody() {
      ctx.fillStyle = '#8f98a3';
      ctx.fillRect(-12, -41, 6, 17);
      ctx.fillStyle = '#d5dae2';
      fillPolygon(ctx, [
        [-8, -42],
        [8, -42],
        [8, -19],
        [-8, -19],
      ]);
      ctx.fillStyle = '#ff5a4a';
      ctx.fillRect(2, -36, 3, 3);
    },
    drawHat(x, y) {
      ctx.fillStyle = 'rgba(170,215,240,.22)';
      ctx.strokeStyle = '#e6ebf0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + 1, y + 4, 9.5, 0, 7);
      ctx.fill();
      ctx.stroke();
    },
  },

  /** A long grey coat and a flat-brimmed hat. */
  forest: {
    legs: '#1d2025',
    drawBody(flap) {
      ctx.fillStyle = '#3d4148';
      fillPolygon(ctx, [
        [-7, -42],
        [7, -42],
        [9, -15],
        [-10 + flap, -11],
      ]);
    },
    drawHat(x, y) {
      ctx.fillStyle = '#17181b';
      ctx.fillRect(x - 11, y - 1, 22, 3);
      ctx.fillRect(x - 6, y - 8, 12, 8);
    },
  },

  /** An oilskin poncho and a rain hat whose brim runs long at the back. */
  jungle: {
    legs: '#232b24',
    drawBody(flap) {
      const hemBack = -14 + flap;
      ctx.fillStyle = '#6f6a35';
      fillPolygon(ctx, [
        [-4, -43],
        [5, -43],
        [13, -22],
        [hemBack, -19],
      ]);
      ctx.strokeStyle = '#4d4a25';
      ctx.lineWidth = 1.5;
      strokeLine(ctx, hemBack, -19, 13, -22);
    },
    drawHat(x, y) {
      ctx.fillStyle = '#57532a';
      fillDome(x, y, 7, 8);
      fillPolygon(ctx, [
        [x - 16, y + 4],
        [x - 7, y - 1],
        [x + 9, y - 1],
        [x + 12, y + 2],
        [x - 7, y + 2],
      ]);
    },
  },

  /** Overalls, a straw hat, and a bandana against the smoke. */
  farm: {
    legs: '#2b3648',
    drawBody() {
      ctx.fillStyle = '#7d4630';
      fillPolygon(ctx, [
        [-7, -42],
        [7, -42],
        [8, -19],
        [-8, -19],
      ]);
      ctx.fillStyle = '#2b3648';
      ctx.fillRect(-8, -27, 16, 8);
      ctx.fillRect(-5, -35, 11, 9);
      ctx.strokeStyle = '#2b3648';
      ctx.lineWidth = 2;
      strokeLine(ctx, -4, -42, -4, -35);
      strokeLine(ctx, 5, -42, 5, -35);
    },
    drawHat(x, y) {
      ctx.fillStyle = '#b5964f';
      fillOval(ctx, x, y + 1, 15, 2.5);
      fillDome(x, y, 6.5, 8);
      ctx.fillStyle = '#5a3a22';
      ctx.fillRect(x - 6.5, y - 3, 13, 2);
    },
    drawFaceCover(flap) {
      ctx.fillStyle = '#8c3a2c';
      fillPolygon(ctx, [
        [-3, -46],
        [7, -46.5],
        [6, -41],
        [1, -39.5],
      ]);
      // The knot, fluttering behind his head.
      fillPolygon(ctx, [
        [-4, -46],
        [-9 + flap * 0.3, -43],
        [-8 + flap * 0.3, -47],
      ]);
    },
  },

  /** A fur-trimmed parka, a fur hat with ear flaps, and a long red scarf. */
  winter: {
    legs: '#22262d',
    drawBody(flap) {
      const hemBack = -10 + flap * 0.4;
      ctx.fillStyle = '#39485a';
      fillPolygon(ctx, [
        [-8, -42],
        [8, -42],
        [10, -17],
        [hemBack, -15],
      ]);
      ctx.strokeStyle = FUR;
      ctx.lineWidth = 3;
      strokeLine(ctx, hemBack, -15, 10, -17);
    },
    drawHat(x, y) {
      ctx.fillStyle = '#3b3029';
      fillDome(x, y + 1, 7.5, 8);
      ctx.fillRect(x - 8, y + 2, 4, 6);
      ctx.fillStyle = FUR;
      ctx.fillRect(x - 8, y - 1, 16, 3.5);
    },
    drawFaceCover(flap) {
      ctx.strokeStyle = '#7a2d33';
      ctx.lineCap = 'round';
      ctx.lineWidth = 4;
      strokeLine(ctx, -5, -42.5, 6, -42.5);
      // The loose end, trailing behind him.
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-5, -42);
      ctx.quadraticCurveTo(-11, -41, -17 + flap, -36 + Math.sin(game.time * 6) * 2);
      ctx.stroke();
    },
  },
};

export const legColor = (style: LevelStyle): string => OUTFITS[style].legs;

export function drawBodyClothes(style: LevelStyle, flap: number): void {
  OUTFITS[style].drawBody(flap);
}

/** Also worn by the tree that grows where you died. */
export function drawHat(x: number, y: number, style: LevelStyle = 'forest'): void {
  OUTFITS[style].drawHat(x, y);
}

export function drawFaceCover(style: LevelStyle, flap: number): void {
  OUTFITS[style].drawFaceCover?.(flap);
}
