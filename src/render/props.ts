/** Background props. Each is painted once per level onto its own small surface, because drawing them live is slow. */
import { rand } from '../core/math';
import { canvas, createSurface } from '../core/stage';
import { LEVELS } from '../data/levels';
import type { BackgroundLayer, PropKind } from '../data/levels';
import { growShape } from '../data/tree-shapes';
import type { ShapeKind } from '../data/tree-shapes';
import { fillDot, fillOval, fillPolygon, leaf, snowOn, strokeLine, strokeShape } from './brushes';
import type { Pen } from './brushes';

/** Where to draw a prop's surface relative to its foot. It is painted at twice the size, so it stays sharp. */
export const PROP_FRAME = { x: -160, y: -240, w: 320, h: 260 } as const;

const WINDOW_LIGHT = '#ffb054';
const DOORWAY = '#2a0f0a';
const WINDOW_DARK = '#050706';

/** (0, 0) is the foot of the prop. The pen starts with the layer's color for both fill and stroke. */
const PROP_PAINTERS: Readonly<Record<PropKind, (pen: Pen, layer: BackgroundLayer) => void>> = {
  pine: (pen, layer) => paintTree(pen, 'pine', layer),
  oak: (pen, layer) => paintTree(pen, 'oak', layer),
  palm: (pen, layer) => paintTree(pen, 'palm', layer),
  deadtree: (pen, layer) => paintTree(pen, 'apple', layer),

  // ---------- under the sea ----------
  kelp(pen) {
    for (let strand = 0; strand < 5; strand++) {
      const footX = (strand - 2) * 24 + rand(-6, 6);
      const top = -rand(130, 235);
      const phase = rand(6);
      pen.lineWidth = rand(5, 9);
      pen.beginPath();
      pen.moveTo(footX, 16);
      for (let y = 0; y > top; y -= 16) pen.lineTo(footX + Math.sin(y * 0.045 + phase) * 15, y);
      pen.stroke();
    }
  },

  /** The bow of something that went down a long time ago. */
  wreck(pen) {
    fillPolygon(pen, [
      [-150, 20],
      [-120, -60],
      [40, -78],
      [130, -130],
      [112, -40],
      [70, 20],
    ]);
    pen.lineWidth = 7;
    strokeLine(pen, -40, -70, -62, -215);
    pen.lineWidth = 3;
    strokeLine(pen, -62, -215, 120, -124);
    strokeLine(pen, -58, -170, -112, -150);
  },

  // ---------- the city ----------
  /** A tall block with its top storeys broken off and a few windows still lit. */
  tower(pen) {
    fillPolygon(pen, [
      [-52, 20],
      [-52, -200],
      [-30, -226],
      [-12, -204],
      [10, -238],
      [28, -210],
      [52, -216],
      [52, 20],
    ]);
    pen.fillStyle = 'rgba(210,225,150,.2)';
    for (let row = 0; row < 9; row++) {
      for (let column = 0; column < 4; column++) {
        if (rand() < 0.3) pen.fillRect(-42 + column * 23, -188 + row * 21, 12, 12);
      }
    }
  },

  ruin(pen) {
    fillPolygon(pen, [
      [-110, 20],
      [-110, -96],
      [-84, -120],
      [-70, -88],
      [-30, -92],
      [-18, -54],
      [40, -60],
      [52, -112],
      [78, -124],
      [110, -70],
      [110, 20],
    ]);
    pen.fillStyle = WINDOW_DARK;
    pen.fillRect(-92, -78, 18, 26);
    pen.fillRect(62, -92, 18, 26);
    pen.fillRect(-10, -38, 22, 58);
  },

  lamppost(pen) {
    pen.lineWidth = 5;
    strokeLine(pen, 0, 18, 0, -170);
    pen.beginPath();
    pen.moveTo(0, -170);
    pen.quadraticCurveTo(4, -200, 40, -196);
    pen.stroke();
    pen.fillRect(34, -196, 22, 7);
  },

  // ---------- the cave ----------
  stalagmite(pen) {
    fillPolygon(pen, [
      [-52, 20],
      [-12, -168],
      [-2, -176],
      [38, 20],
    ]);
    fillPolygon(pen, [
      [18, 20],
      [52, -84],
      [60, -88],
      [92, 20],
    ]);
  },

  /** A pillar joining floor and roof. */
  column(pen) {
    fillPolygon(pen, [
      [-48, 20],
      [-22, -70],
      [-30, -170],
      [-46, -242],
      [50, -242],
      [28, -170],
      [24, -70],
      [50, 20],
    ]);
  },

  // ---------- the desert ----------
  mesa(pen) {
    fillPolygon(pen, [
      [-155, 20],
      [-118, -108],
      [-70, -116],
      [-58, -168],
      [62, -168],
      [70, -112],
      [122, -100],
      [155, 20],
    ]);
  },

  saguaro(pen) {
    pen.lineWidth = 22;
    strokeLine(pen, 0, 12, 0, -150);
    pen.lineWidth = 13;
    strokeLine(pen, 0, -68, -40, -68);
    strokeLine(pen, -40, -68, -40, -122);
    strokeLine(pen, 0, -96, 38, -96);
    strokeLine(pen, 38, -96, 38, -142);
  },

  // ---------- space ----------
  /** A twisted needle of rock with a splinter hanging beside it. */
  spire(pen) {
    fillPolygon(pen, [
      [-32, 20],
      [-10, -96],
      [-24, -178],
      [0, -236],
      [16, -170],
      [4, -92],
      [36, 20],
    ]);
    fillPolygon(pen, [
      [44, -150],
      [58, -186],
      [66, -146],
      [56, -128],
    ]);
  },

  /** Something left behind by whoever came before. */
  dish(pen) {
    pen.lineWidth = 5;
    strokeLine(pen, -34, 18, 0, -62);
    strokeLine(pen, 34, 18, 0, -62);
    strokeLine(pen, 0, 18, 0, -92);
    pen.beginPath();
    pen.ellipse(-4, -100, 62, 20, -0.45, 0, 7);
    pen.fill();
    pen.lineWidth = 3;
    strokeLine(pen, -4, -100, 34, -158);
    fillDot(pen, 34, -158, 5);
  },

  /** A jungle giant: no top in sight, lianas hanging off it. */
  trunk(pen) {
    pen.beginPath();
    pen.moveTo(-46, 20);
    pen.quadraticCurveTo(-20, -20, -17, -90);
    pen.lineTo(-14, -242);
    pen.lineTo(17, -242);
    pen.lineTo(18, -90);
    pen.quadraticCurveTo(24, -18, 52, 20);
    pen.fill();
    pen.lineWidth = 7;
    pen.beginPath();
    pen.moveTo(10, -180);
    pen.quadraticCurveTo(60, -200, 110, -236);
    pen.moveTo(-10, -150);
    pen.quadraticCurveTo(-60, -180, -120, -226);
    pen.stroke();
    pen.lineWidth = 1.8;
    pen.beginPath();
    for (let i = 0; i < 8; i++) {
      const x = rand(-110, 110);
      const y = -rand(60, 170);
      pen.moveTo(x, -242);
      pen.quadraticCurveTo(x + rand(-14, 14), y - 50, x + rand(-6, 6), y);
    }
    pen.stroke();
    for (let i = 0; i < 12; i++) leaf(pen, rand(-140, 140), -rand(195, 240), rand(34, 58), rand(0.2, 2.9));
  },

  fern(pen) {
    for (let i = 0; i < 9; i++) {
      const angle = -Math.PI * (0.08 + (0.84 * i) / 8);
      const length = rand(75, 125);
      const endX = Math.cos(angle) * length;
      const endY = Math.sin(angle) * length * 0.85;
      pen.lineWidth = 3;
      pen.beginPath();
      pen.moveTo(0, 14);
      pen.quadraticCurveTo(endX * 0.5, endY * 1.15, endX, endY * 0.8 + 10);
      pen.stroke();
      for (let k = 0.25; k < 1; k += 0.1) {
        const x = endX * k;
        const y = 14 + (endY * 0.95 - 8) * k;
        for (const side of [1.2, -1.2]) leaf(pen, x, y, 20 * (1.15 - k), angle + side);
      }
    }
  },

  barn(pen) {
    fillPolygon(pen, [
      [-80, 10],
      [-80, -70],
      [-58, -108],
      [0, -132],
      [58, -108],
      [80, -70],
      [80, 10],
    ]);
    pen.fillStyle = DOORWAY;
    pen.fillRect(-24, -48, 48, 58);
    pen.fillRect(-10, -104, 20, 20);
    pen.fillStyle = WINDOW_LIGHT; // someone left a light on
    pen.fillRect(-7, -101, 14, 14);
  },

  house(pen) {
    fillPolygon(pen, [
      [-52, 10],
      [-52, -66],
      [-62, -66],
      [0, -116],
      [62, -66],
      [52, -66],
      [52, 10],
    ]);
    pen.fillRect(24, -124, 13, 40);
    pen.fillStyle = WINDOW_LIGHT;
    pen.fillRect(-32, -50, 15, 18);
    pen.fillStyle = DOORWAY;
    pen.fillRect(16, -50, 15, 18);
    pen.fillRect(-8, -30, 16, 40);
  },

  silo(pen) {
    pen.fillRect(-25, -125, 50, 135);
    pen.beginPath();
    pen.arc(0, -125, 25, Math.PI, 0);
    pen.fill();
    pen.fillRect(32, -62, 46, 72);
    fillPolygon(pen, [
      [27, -62],
      [55, -88],
      [83, -62],
    ]);
  },

  /** Only the tower. The sails turn, so background.ts draws them live. */
  windmill(pen) {
    fillPolygon(pen, [
      [-22, 10],
      [-11, -135],
      [11, -135],
      [22, 10],
    ]);
    fillDot(pen, 0, -135, 13);
  },

  poplar(pen) {
    pen.fillRect(-3, -40, 6, 50);
    fillOval(pen, 0, -88, 17, 66);
    pen.fillRect(37, -25, 5, 35);
    fillOval(pen, 40, -62, 13, 48);
  },

  haystack(pen) {
    pen.beginPath();
    pen.ellipse(0, 10, 72, 66, 0, Math.PI, 0);
    pen.fill();
    pen.fillRect(-2, -78, 4, 30);
  },

  corn(pen) {
    for (let x = -85; x <= 85; x += 9) drawStalk(pen, x + rand(-3, 3), 12, rand(72, 104), rand(-5, 5));
  },
};

function paintTree(pen: Pen, kind: ShapeKind, layer: BackgroundLayer): void {
  const shape = growShape(kind);
  strokeShape(pen, shape, 0, 0, 190);
  if (!layer.snow) return;
  pen.strokeStyle = layer.snow;
  strokeShape(pen, snowOn(shape), 0, 0, 190);
}

/** One stalk of corn. Also used for the living corn in the foreground. */
export function drawStalk(pen: Pen, x: number, y: number, height: number, lean: number): void {
  pen.lineWidth = 2.6;
  pen.beginPath();
  pen.moveTo(x, y);
  pen.quadraticCurveTo(x, y - height * 0.5, x + lean, y - height);
  pen.stroke();
  pen.lineWidth = 2;
  pen.beginPath();
  let side = 1;
  for (let k = 0.25; k < 0.95; k += 0.17) {
    const leafX = x + lean * k * k;
    const leafY = y - height * k;
    pen.moveTo(leafX, leafY);
    pen.quadraticCurveTo(leafX + side * 9, leafY - 13, leafX + side * 17, leafY - 2);
    side = -side;
  }
  pen.stroke();
  pen.fillRect(x + lean - 2.5, y - height - 7, 5, 12);
}

// ---------- painted once, then reused ----------
function createPropSurface(color: string) {
  const { surface, pen } = createSurface(PROP_FRAME.w * 2, PROP_FRAME.h * 2);
  pen.setTransform(2, 0, 0, 2, -PROP_FRAME.x * 2, -PROP_FRAME.y * 2);
  return { surface, pen, color };
}

/** Surfaces by level, then layer, then position in the layer's `props`. */
const paintedProps = new Map<number, HTMLCanvasElement[][]>();
let paintedMother: HTMLCanvasElement | null = null;
let paintedSmoke: HTMLCanvasElement | null = null;

// If the browser loses the canvas (a graphics driver restart), everything painted is gone. Paint it again when needed.
canvas.addEventListener('contextrestored', () => {
  paintedProps.clear();
  paintedMother = null;
  paintedSmoke = null;
});

export function propSurfaces(levelIndex: number): HTMLCanvasElement[][] {
  let surfaces = paintedProps.get(levelIndex);
  if (!surfaces) {
    surfaces = (LEVELS[levelIndex]?.layers ?? []).map((layer) =>
      layer.props.map((prop) => paintProp(prop, layer)),
    );
    paintedProps.set(levelIndex, surfaces);
  }
  return surfaces;
}

function paintProp(prop: PropKind, layer: BackgroundLayer): HTMLCanvasElement {
  const { surface, pen, color } = createPropSurface(layer.color);
  pen.lineCap = 'round';
  pen.strokeStyle = color;
  pen.fillStyle = color;
  PROP_PAINTERS[prop](pen, layer);
  return surface;
}

/** The Drowned Mother's silhouette, glimpsed during lightning. */
export function motherSilhouette(): HTMLCanvasElement {
  if (paintedMother) return paintedMother;
  const { surface, pen, color } = createPropSurface('#0a1a16');
  pen.strokeStyle = color;
  pen.fillStyle = color;
  strokeShape(pen, growShape('willow'), 0, 0, 180);
  pen.lineWidth = 1;
  for (const x of [-72, -44, 48, 78]) {
    strokeLine(pen, x, -135, x, -72);
    fillDot(pen, x, -70, 3);
    pen.fillRect(x - 3, -68, 6, 18);
  }
  paintedMother = surface;
  return surface;
}

/** One soft puff of smoke. */
export function smokePuff(): HTMLCanvasElement {
  if (paintedSmoke) return paintedSmoke;
  const { surface, pen } = createSurface(64, 64);
  const gradient = pen.createRadialGradient(32, 32, 2, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(30,16,16,1)');
  gradient.addColorStop(0.5, 'rgba(34,18,17,.55)');
  gradient.addColorStop(1, 'rgba(38,20,18,0)');
  pen.fillStyle = gradient;
  pen.fillRect(0, 0, 64, 64);
  paintedSmoke = surface;
  return surface;
}
