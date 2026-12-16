/*
 * How the place marks the ordinary trees that live in it: moss in the jungle, scorching on the farm, frost in winter,
 * stone and crystal in the cave, cactus skin and spines in the desert, alien colors and space helmets in orbit,
 * coral and seaweed under the sea, rot and reaching arms in the city.
 * The Pinewood's trees are left as they are. Bosses have costumes of their own in trees.ts.
 */
import { hash } from '../core/math';
import { ctx } from '../core/stage';
import type { LevelStyle } from '../data/levels';
import type { Face } from '../data/trees';
import { SEAWEED_KINDS } from '../data/tree-shapes';
import type { Segment, TreeKind, TreeShape } from '../types';
import { snowOn } from './brushes';

interface TreeDress {
  /** A color the bark is stained toward, and how strongly, 0 to 1. */
  readonly stain: readonly [color: string, strength: number];
  /** A different stain for some kinds of tree; anything it returns nothing for gets `stain`. */
  stainFor?(kind: TreeKind, seed: number): readonly [color: string, strength: number] | undefined;
  readonly trimColor: string;
  /** Extra lines drawn over the tree. `seed` makes each tree's differ. */
  trim(shape: TreeShape, seed: number): TreeShape;
  /** The place gives its trees shapes of their own, so the usual apples, coconuts and scars are left off. */
  readonly ownShapes?: boolean;
  /** Something worn over the trunk, drawn in the tree's own coordinates. `face` is null for saplings. */
  drawExtra?(face: Face | null): void;
  /** Drawn over the open mouth of an awake tree. `open` is how far the mouth gapes, in pixels. */
  drawOver?(face: Face, open: number): void;
}

/** Branches flat enough for something to lie on or hang from. */
const flatBranches = (shape: TreeShape): TreeShape =>
  shape.filter(
    ([x1, y1, x2, y2, width]) => width > 1.5 && Math.abs(x2 - x1) > Math.abs(y2 - y1) * 0.6 && y1 < -30,
  );

/** A strand hanging straight down from partway along a branch. */
function strandFrom(branch: Segment, along: number, length: number, drift: number, width: number): Segment {
  const [x1, y1, x2, y2] = branch;
  const x = x1 + (x2 - x1) * along;
  const y = y1 + (y2 - y1) * along;
  return [x, y, x + drift, y + length, width];
}

/** Ragged curtains of moss under every flat branch. */
function mossOn(shape: TreeShape, seed: number): TreeShape {
  return flatBranches(shape).flatMap((branch, i) =>
    [0.3, 0.55, 0.8].map((along, j) => {
      const h = hash(seed + i * 7 + j);
      return strandFrom(branch, along, 7 + h * 16, (h - 0.5) * 5, 1.4);
    }),
  );
}

/** Glowing cracks down the middle of the thick limbs, as if still burning inside. */
function cracksOn(shape: TreeShape, seed: number): TreeShape {
  return shape
    .filter(([, , , , width], i) => width > 3 && hash(seed + i) > 0.25)
    .map(([x1, y1, x2, y2, width]) => [
      x1 + (x2 - x1) * 0.3,
      y1 + (y2 - y1) * 0.3,
      x1 + (x2 - x1) * 0.62,
      y1 + (y2 - y1) * 0.62,
      Math.max(1.2, width * 0.2),
    ]);
}

/** Snow lying on the branches, with icicles under them. */
function frostOn(shape: TreeShape, seed: number): TreeShape {
  const icicles = flatBranches(shape).map((branch, i) =>
    strandFrom(branch, 0.35 + hash(seed + i) * 0.4, 5 + hash(seed + i + 3) * 9, 0, 1.3),
  );
  return [...snowOn(shape), ...icicles];
}

/** Skin colors for things that did not grow on this world. */
const ALIEN_COLORS = ['#7ddc5a', '#b06cff', '#3fd6c8', '#ff6fd0', '#c9e04a'] as const;

function alienStain(_kind: TreeKind, seed: number): readonly [string, number] {
  return [ALIEN_COLORS[Math.floor(hash(seed + 41) * ALIEN_COLORS.length)] ?? ALIEN_COLORS[0], 0.95];
}

/** Gem colors. Every crystal monster takes one. */
const GEM_COLORS = ['#b46cff', '#4fd8ff', '#5dffa8', '#ff6fb0', '#ffc94a', '#6f8cff'] as const;

function gemStain(_kind: TreeKind, seed: number): readonly [string, number] {
  return [GEM_COLORS[Math.floor(hash(seed + 29) * GEM_COLORS.length)] ?? GEM_COLORS[0], 0.95];
}

/** A bright edge down one side of every crystal, and a dark one down the other, so each reads as a cut face. */
function facetsOn(shape: TreeShape): TreeShape {
  return shape
    .filter(([, , , , width]) => width >= 4)
    .map(([x1, y1, x2, y2, width]) => {
      const length = Math.hypot(x2 - x1, y2 - y1) || 1;
      const acrossX = (-(y2 - y1) / length) * width * 0.24;
      const acrossY = ((x2 - x1) / length) * width * 0.24;
      return [x1 + acrossX, y1 + acrossY, x2 + acrossX, y2 + acrossY, Math.max(1.2, width * 0.17)];
    });
}

/** Rows of spines down both sides of every thick limb. */
function spinesOn(shape: TreeShape): TreeShape {
  return shape
    .filter(([, , , , width]) => width > 6)
    .flatMap(([x1, y1, x2, y2, width]) => {
      const length = Math.hypot(x2 - x1, y2 - y1) || 1;
      // A unit step across the limb, for pointing the spines outward.
      const acrossX = -(y2 - y1) / length;
      const acrossY = (x2 - x1) / length;
      const spines: Segment[] = [];
      for (let along = 5; along < length; along += 9) {
        const x = x1 + ((x2 - x1) * along) / length;
        const y = y1 + ((y2 - y1) * along) / length;
        for (const side of [-1, 1]) {
          const near = (width / 2) * side;
          const far = (width / 2 + 5) * side;
          spines.push([
            x + acrossX * near,
            y + acrossY * near,
            x + acrossX * far,
            y + acrossY * far - 2,
            1.1,
          ]);
        }
      }
      return spines;
    });
}

/** Points of light at the ends of the twigs. */
function lightsOn(shape: TreeShape, seed: number): TreeShape {
  return shape
    .filter(([, , , , width], i) => width < 4 && hash(seed + i) > 0.5)
    .map(([, , x2, y2]) => [x2, y2, x2, y2 + 0.1, 4.5]);
}

/** A glass helmet around the face, on a collar, with a pack on the chest below it. */
export function drawHelmet(face: Face | null): void {
  const centerY = face ? (face.eyeY + face.mouthY) / 2 : -24;
  const radius = face ? Math.max(15, (face.mouthY - face.eyeY) * 0.75 + face.eyeGap) : 12;
  const suit = '#cfd6de';
  ctx.fillStyle = '#8f98a3';
  ctx.fillRect(-radius * 0.5, centerY + radius + 3, radius, radius * 0.6);
  ctx.fillStyle = '#ff5a4a';
  ctx.fillRect(-radius * 0.3, centerY + radius + 6, radius * 0.2, radius * 0.2);
  ctx.fillStyle = suit;
  ctx.fillRect(-radius * 0.8, centerY + radius - 3, radius * 1.6, 6);
  ctx.fillStyle = 'rgba(170,215,240,.16)';
  ctx.strokeStyle = suit;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, centerY, radius, 0, 7);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, centerY, radius * 0.68, 3.6, 4.6);
  ctx.stroke();
}

/** The colors of wood that has been dead a while. Every one of them rots a little differently. */
const ROT_COLORS = ['#6f7f5a', '#7a6f55', '#5f6f6a', '#84805a', '#6a5f6f'] as const;

function rotStain(_kind: TreeKind, seed: number): readonly [string, number] {
  return [ROT_COLORS[Math.floor(hash(seed + 53) * ROT_COLORS.length)] ?? ROT_COLORS[0], 0.72];
}

/** Torn clothes caught on the branches: strips of cloth of uneven length, hanging side by side. */
function ragsOn(shape: TreeShape, seed: number): TreeShape {
  return flatBranches(shape).flatMap((branch, i) => {
    if (hash(seed + i * 3) < 0.72) return [];
    const along = 0.3 + hash(seed + i) * 0.4;
    const length = 14 + hash(seed + i * 11) * 20;
    const [x1, , x2] = branch;
    const step = (4.2 / Math.max(1, Math.abs(x2 - x1))) * Math.sign(x2 - x1 || 1);
    return [1, 0.55, 0.85, 0.4].map((share, strip) =>
      strandFrom(branch, along + step * strip, length * share, (hash(seed + i + strip) - 0.5) * 4, 3.8),
    );
  });
}

/** Holes rotted through the trunk, pale wood showing where the bark has sloughed off, and things living in it. */
function drawRot(face: Face | null): void {
  const reach = face ? face.mouthWidth : 5;
  const top = face ? face.eyeY : -24;
  const bottom = face ? face.mouthY : -12;
  const scale = face ? 1 : 0.45;
  // Bare wood
  ctx.strokeStyle = '#c4bb92';
  ctx.lineWidth = 2.2 * scale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-reach * 0.9, top - 26 * scale);
  ctx.lineTo(-reach * 0.6, top - 12 * scale);
  ctx.moveTo(reach * 0.7, bottom + 30 * scale);
  ctx.lineTo(reach * 0.95, bottom + 16 * scale);
  ctx.stroke();
  // Holes, with a sickly rim
  const holes: readonly [number, number, number][] = [
    [reach * 0.75, top - 20 * scale, 5.5 * scale],
    [-reach * 0.8, bottom + 22 * scale, 6.5 * scale],
    [reach * 0.15, top - 34 * scale, 3.5 * scale],
  ];
  for (const [x, y, size] of holes) {
    ctx.fillStyle = '#3a4a22';
    ctx.beginPath();
    ctx.ellipse(x, y, size + 1.6, size * 1.3 + 1.6, 0.3, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#0d0a08';
    ctx.beginPath();
    ctx.ellipse(x, y, size, size * 1.3, 0.3, 0, 7);
    ctx.fill();
  }
  // Maggots
  ctx.fillStyle = '#efe9d0';
  for (const [x, y, size] of holes) {
    ctx.beginPath();
    ctx.ellipse(x + size * 0.7, y + size, 1.8 * scale, 0.9 * scale, 0.6, 0, 7);
    ctx.fill();
  }
}

/** White teeth, some missing, in the open mouth, and blood running from it. */
export function drawZombieTeeth(face: Face, open: number): void {
  const { mouthWidth: width, mouthY: y } = face;
  const tooth = width * 0.15;
  ctx.fillStyle = '#f4f1e2';
  ctx.beginPath();
  // Upper row points down, lower row points up. One of each has gone.
  for (let i = 0; i < 6; i++) {
    if (i === 4) continue;
    const x = -width * 0.78 + (width * 1.56 * i) / 5;
    ctx.moveTo(x - tooth, y - open * 0.15);
    ctx.lineTo(x + tooth, y - open * 0.15);
    ctx.lineTo(x + tooth * 0.2, y + open * 0.55 + 2);
  }
  for (let i = 0; i < 5; i++) {
    if (i === 1) continue;
    const x = -width * 0.62 + (width * 1.24 * i) / 4;
    ctx.moveTo(x - tooth, y + open * 1.15);
    ctx.lineTo(x + tooth, y + open * 1.15);
    ctx.lineTo(x - tooth * 0.2, y + open * 0.6);
  }
  ctx.fill();
  // Blood: on the teeth, and running down from the corners of the mouth.
  ctx.fillStyle = '#c0141c';
  ctx.strokeStyle = '#c0141c';
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.4, width * 0.09);
  ctx.beginPath();
  for (const [x, length] of [
    [-width * 0.7, 13],
    [-width * 0.25, 7],
    [width * 0.55, 17],
  ] as const) {
    const drip = length * (width / 18);
    ctx.moveTo(x, y + open * 1.2);
    ctx.lineTo(x, y + open * 1.2 + drip);
  }
  ctx.stroke();
  for (const x of [-width * 0.78, width * 0.16]) {
    ctx.beginPath();
    ctx.arc(x + tooth * 0.2, y + open * 0.55 + 2, tooth * 0.55, 0, 7);
    ctx.fill();
  }
}

/** Dead arms held out to either side, each ending in three fingers. */
export function drawZombieArms(face: Face | null): void {
  drawRot(face);
  const y = face ? face.mouthY + 5 : -17;
  const shoulder = face ? face.mouthWidth * 0.9 : 4;
  const reach = face ? face.mouthWidth * 1.1 + 20 : 11;
  const finger = face ? 7 : 4;
  ctx.strokeStyle = '#7b8763';
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const handX = side * (shoulder + reach);
    const handY = y + (side > 0 ? 3 : 9);
    ctx.lineWidth = face ? 5 : 2.6;
    ctx.beginPath();
    ctx.moveTo(side * shoulder, y);
    ctx.lineTo(handX, handY);
    ctx.stroke();
    ctx.lineWidth = face ? 2 : 1.3;
    ctx.beginPath();
    for (const spread of [-0.7, 0, 0.7]) {
      ctx.moveTo(handX, handY);
      ctx.lineTo(handX + side * finger * Math.cos(spread), handY + finger * Math.sin(spread) + 2);
    }
    ctx.stroke();
  }
}

/** Reef colors. Every coral picks one of its own, so no two stands look alike. */
export const CORAL_COLORS = ['#ff5f8f', '#ff8a3c', '#b06cff', '#ffd23f', '#ff4d4d', '#3fd6c8'] as const;
const SEAWEED_COLORS = ['#2f9a5a', '#6aa83a', '#1f8f86'] as const;

function seaStain(kind: TreeKind, seed: number): readonly [string, number] {
  const palette = (SEAWEED_KINDS as readonly TreeKind[]).includes(kind) ? SEAWEED_COLORS : CORAL_COLORS;
  return [palette[Math.floor(hash(seed + 13) * palette.length)] ?? palette[0], 0.92];
}

/** Pale polyps dotted along every limb, with a bigger one open at the end of each branch. */
function polypsOn(shape: TreeShape, seed: number): TreeShape {
  return shape.flatMap(([x1, y1, x2, y2, width], i) => {
    const dots: Segment[] = [];
    const length = Math.hypot(x2 - x1, y2 - y1) || 1;
    const acrossX = -(y2 - y1) / length;
    const acrossY = (x2 - x1) / length;
    if (width >= 4) {
      for (let along = 6; along < length - 3; along += 11) {
        const side = (hash(seed + i * 5 + along) - 0.5) * width * 0.6;
        const x = x1 + ((x2 - x1) * along) / length + acrossX * side;
        const y = y1 + ((y2 - y1) * along) / length + acrossY * side;
        dots.push([x, y, x, y + 0.1, 2.2]);
      }
    }
    if (width >= 4 && width < 16 && y2 < y1) dots.push([x2, y2, x2, y2 + 0.1, Math.min(6, width * 0.7)]);
    return dots;
  });
}

/** Adding a place to `LevelStyle` makes the compiler ask how it marks its trees. null leaves them plain. */
export const TREE_DRESS: Readonly<Record<LevelStyle, TreeDress | null>> = {
  forest: null,
  jungle: { stain: ['#2c5a2a', 0.38], trimColor: '#6c9a4a', trim: mossOn },
  farm: { stain: ['#120c0a', 0.5], trimColor: '#e0662a', trim: cracksOn },
  winter: { stain: ['#9fb4c6', 0.3], trimColor: '#c4d5e0', trim: frostOn },
  cave: {
    stain: ['#b46cff', 0.95],
    stainFor: gemStain,
    trimColor: 'rgba(255,255,255,.6)',
    trim: facetsOn,
    ownShapes: true,
  },
  desert: { stain: ['#3f6f3c', 0.82], trimColor: '#d9d6a8', trim: spinesOn, ownShapes: true },
  space: {
    stain: ['#7ddc5a', 0.95],
    stainFor: alienStain,
    trimColor: '#f2ffb0',
    trim: lightsOn,
    ownShapes: true,
  },
  sea: {
    stain: ['#d85a78', 0.8],
    stainFor: seaStain,
    trimColor: '#fff0dc',
    trim: polypsOn,
    ownShapes: true,
  },
  city: {
    stain: ['#6f7f5a', 0.7],
    stainFor: rotStain,
    trimColor: '#7f8794',
    trim: ragsOn,
    drawExtra: drawZombieArms,
    drawOver: drawZombieTeeth,
  },
};

const channels = (color: string): [number, number, number] => [
  parseInt(color.slice(1, 3), 16),
  parseInt(color.slice(3, 5), 16),
  parseInt(color.slice(5, 7), 16),
];

const stained = new Map<string, string>();

/** A "#rrggbb" bark color, stained the way this place stains its trees. */
export function barkColor(color: string, style: LevelStyle, kind: TreeKind, seed: number): string {
  const dress = TREE_DRESS[style];
  if (!dress) return color;
  const [stain, strength] = dress.stainFor?.(kind, seed) ?? dress.stain;
  const key = style + color + stain;
  let result = stained.get(key);
  if (!result) {
    const from = channels(color);
    const to = channels(stain);
    const mixed = from.map((value, i) => Math.round(value + ((to[i] ?? value) - value) * strength));
    result = `rgb(${mixed.join(',')})`;
    stained.set(key, result);
  }
  return result;
}
