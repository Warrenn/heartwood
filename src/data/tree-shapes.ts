/*
 * Grows the skeleton of a tree: a list of line segments, different every time.
 * The foot of the trunk is at (0, 0) and the tree grows up, so y is negative.
 */
import { chance, rand } from '../core/math';
import type { BossKind, Segment, SpeciesKind, TreeShape } from '../types';
import type { LevelStyle } from './levels';
import { BOSSES, SPECIES, VISITOR_EYES } from './trees';

export type ShapeKind =
  SpeciesKind | 'redwood' | 'pale' | 'monolith' | 'giantCactus' | 'giantCoral' | 'alienGiant';

type AddSegment = (x1: number, y1: number, x2: number, y2: number, width: number) => void;

const SIDES = [-1, 1] as const;

/** A branch that forks into two or three thinner ones, `depth` times over. */
function growBranch(
  add: AddSegment,
  x: number,
  y: number,
  angle: number,
  length: number,
  width: number,
  depth: number,
): void {
  const endX = x + Math.cos(angle) * length;
  const endY = y + Math.sin(angle) * length;
  add(x, y, endX, endY, width);
  if (depth === 0) return;
  const forks = chance(0.35) ? 3 : 2;
  for (let i = 0; i < forks; i++) {
    const forkAngle = angle + (i - (forks - 1) / 2) * rand(0.65, 1.1) + rand(-0.2, 0.2);
    growBranch(add, endX, endY, forkAngle, length * rand(0.6, 0.82), width * 0.6, depth - 1);
  }
}

const GROWERS: Readonly<Record<ShapeKind, (add: AddSegment) => void>> = {
  sapling(add) {
    add(0, -8, 0, -32, 9);
    for (const angle of [-2.3, -1.5, -0.8]) growBranch(add, 0, -30, angle, 12, 3.5, 1);
  },

  oak(add) {
    add(0, 0, 0, -85, 46);
    add(-20, 0, -44, 5, 11);
    add(20, 0, 46, 5, 11);
    for (const angle of [-2.55, -1.95, -1.25, -0.6]) growBranch(add, 0, -78, angle, rand(34, 46), 16, 3);
  },

  apple(add) {
    add(0, 0, 3, -72, 36);
    add(-14, 0, -36, 5, 9);
    add(14, 0, 38, 5, 9);
    for (const angle of [-2.7, -2, -1.2, -0.45]) growBranch(add, 2, -66, angle, rand(32, 40), 13, 3);
  },

  pine(add) {
    add(0, 0, 0, -70, 17);
    add(0, -70, 0, -140, 12);
    add(0, -140, rand(-5, 5), -198, 6);
    for (let y = -62; y > -190; y -= 11) {
      const length = (200 + y) * 0.44 + 9;
      for (const side of SIDES) {
        const reach = length * rand(0.7, 1.15);
        const droop = rand(8, 22);
        add(0, y, side * reach, y + droop, 3.5);
        for (let k = 0.35; k < 1; k += 0.22) {
          add(side * reach * k, y + droop * k, side * (reach * k + 5), y + droop * k + rand(9, 17), 1.6);
        }
      }
    }
  },

  birch(add) {
    add(0, -10, 3, -80, 14);
    add(3, -80, -2, -135, 9);
    add(-2, -135, 2, -170, 4);
    let side = 1;
    for (let y = -78; y > -160; y -= 13) {
      const length = rand(24, 44) * (1 + (y + 78) / 190);
      add(0, y, side * length, y - length * 0.8, 3);
      add(side * length * 0.5, y - length * 0.4, side * length * 1.05, y - length * 0.3, 1.7);
      add(side * length, y - length * 0.8, side * length * 1.15, y - length * 1.3, 1.5);
      side = -side;
    }
  },

  willow(add) {
    add(0, 0, -3, -60, 36);
    add(-3, -60, 0, -105, 28);
    add(-14, 0, -34, 4, 9);
    add(14, 0, 36, 4, 9);
    for (const spread of [-82, -55, -26, 4, 30, 57, 84]) {
      const top = -178 + Math.abs(spread) * 0.42 + rand(-5, 5);
      add(0, -98, spread * 0.5, top + 14, 9);
      add(spread * 0.5, top + 14, spread, top + 8, 5);
      for (let k = 0.4; k <= 1.01; k += 0.2) {
        const x = spread * k;
        const y = top + 12;
        const length = rand(45, 95) * (0.6 + Math.abs(spread) / 150);
        const lean = rand(-5, 5);
        add(x, y, x + lean, y + length * 0.5, 2);
        add(x + lean, y + length * 0.5, x + lean * 0.4, y + length, 1.4);
      }
    }
  },

  palm(add) {
    for (let i = 0; i < 9; i++) {
      add(i * i * 0.16, -i * 17, (i + 1) ** 2 * 0.16, -(i + 1) * 17, 15 - i * 0.75);
    }
    for (let i = 0; i < 9; i++) {
      const angle = -Math.PI * (i / 8) * 1.3 + 0.47;
      const length = rand(62, 82);
      let x = 13;
      let y = -153;
      for (let k = 0; k < 5; k++) {
        const nextX = x + (Math.cos(angle) * length) / 5;
        const nextY = y + (Math.sin(angle) * length) / 5 + k * 4.6 - 2;
        add(x, y, nextX, nextY, 4.5 - k * 0.7);
        add(nextX, nextY, nextX - 5, nextY + 15 - k, 1.8);
        add(nextX, nextY, nextX + 5, nextY + 15 - k, 1.8);
        x = nextX;
        y = nextY;
      }
    }
  },

  redwood(add) {
    add(0, 0, 0, -200, 124);
    add(0, -200, 4, -470, 104);
    const roots = [
      [-104, 26],
      [-78, 34],
      [82, 34],
      [108, 24],
    ] as const;
    for (const [x, width] of roots) add(x * 0.4, -26, x, 4, width);
    for (let y = -235; y > -440; y -= 34) {
      for (const side of SIDES) {
        const length = rand(95, 165);
        const droop = rand(6, 34);
        add(side * 40, y, side * length, y + droop, 13);
        for (let k = 0.5; k < 1.05; k += 0.12) {
          add(side * length * k, y + droop * k, side * (length * k + 8), y + droop * k + rand(18, 34), 2.5);
        }
      }
    }
  },

  /** The Stone Father: a stalagmite the size of a tower, with stubs where branches would be. */
  monolith(add) {
    add(0, 0, 0, -150, 118);
    add(0, -150, 0, -280, 84);
    add(0, -280, 4, -380, 44);
    add(4, -380, 0, -438, 16);
    for (const [x, width] of [
      [-100, 30],
      [-70, 36],
      [74, 36],
      [104, 28],
    ] as const) {
      add(x * 0.4, -26, x, 4, width);
    }
    for (const y of [-130, -205, -275]) {
      for (const side of SIDES) {
        const reach = rand(78, 118) * (1 + y / 700);
        const rise = rand(28, 58);
        add(side * 26, y, side * reach, y - rise, 26);
        add(side * reach, y - rise, side * (reach + 14), y - rise - rand(28, 46), 10);
      }
    }
  },

  /** The Old Saguaro: one great column with arms that turn upward. */
  giantCactus(add) {
    add(0, 0, 0, -330, 86);
    add(0, -330, 0, -362, 70);
    add(-30, -170, -122, -170, 44);
    add(-122, -170, -122, -300, 44);
    add(30, -225, 126, -225, 40);
    add(126, -225, 126, -345, 40);
    add(30, -120, 96, -120, 28);
    add(96, -120, 96, -180, 28);
  },

  /** The Visitor: a brain the size of a shed, walking on tentacles, watching from four stalks. */
  alienGiant(add) {
    for (const [i, footX] of [-165, -100, -38, 38, 100, 165].entries()) {
      growTentacle(add, [footX * 0.3, -125], [footX, 3], 30, 11, 16, i * 1.9);
    }
    add(0, -125, 0, -235, 150);
    add(0, -235, 0, -300, 196);
    add(0, -296, 0, -328, 128);
    for (const side of SIDES) growTentacle(add, [side * 78, -200], [side * 215, -105], 20, 6, 24, side);
    for (const [i, [eyeX, eyeY]] of VISITOR_EYES.entries()) {
      growTentacle(add, [eyeX * 0.42, -318], [eyeX, eyeY], 11, 6, 9, i * 2.1);
    }
  },

  /** The Old Reef: a stump of coral as wide as a house, forking into thick blunt fingers. */
  giantCoral(add) {
    add(0, 0, 0, -150, 108);
    add(-30, 0, -84, 5, 30);
    add(30, 0, 88, 5, 30);
    for (const angle of [-2.5, -1.95, -1.2, -0.62]) growBranch(add, 0, -138, angle, rand(72, 92), 46, 3);
  },

  pale(add) {
    add(0, 0, 0, -160, 66);
    add(0, -160, 0, -300, 46);
    add(0, -300, 3, -436, 22);
    const roots = [
      [-62, 18],
      [-40, 22],
      [42, 22],
      [66, 17],
    ] as const;
    for (const [x, width] of roots) add(x * 0.3, -16, x, 4, width);
    for (let y = -172; y > -430; y -= 25) {
      for (const side of SIDES) {
        const length = (440 + y) * 0.66 + 26 + rand(-12, 12);
        const droop = 16 + length * 0.22;
        add(0, y, side * length * 0.6, y + droop * 0.5, 9);
        add(side * length * 0.6, y + droop * 0.5, side * length, y + droop, 6);
        for (let k = 0.3; k < 1.02; k += 0.14) {
          add(side * length * k, y + droop * k, side * (length * k + 5), y + droop * k + rand(15, 27), 2.2);
        }
      }
    }
  },
};

export function growShape(kind: ShapeKind): TreeShape {
  const segments: Segment[] = [];
  GROWERS[kind]((x1, y1, x2, y2, width) => segments.push([x1, y1, x2, y2, width]));
  return segments;
}

/** Trunk widths of the cacti, corals and seaweeds that stand in for each species in some places. */
const STAND_IN_TRUNK: Readonly<Record<SpeciesKind, number>> = {
  sapling: 18,
  pine: 22,
  birch: 17,
  palm: 20,
  oak: 44,
  apple: 36,
  willow: 36,
};

/** A cactus as tall as the species it stands in for, with up to two upturned arms. */
function growCactus(kind: SpeciesKind, add: AddSegment): void {
  const width = STAND_IN_TRUNK[kind];
  if (kind === 'sapling') {
    add(0, -6, 0, -28, width);
    add(7, -16, 17, -16, 7);
    add(17, -16, 17, -27, 7);
    return;
  }
  const height = SPECIES[kind].height * 0.94;
  add(0, 0, 0, -height + width / 2, width);
  for (const side of SIDES) {
    if (!chance(0.85)) continue;
    const y = -height * rand(0.45, 0.66);
    const elbow = side * (width / 2 + rand(14, 26));
    const armWidth = width * 0.55;
    add(0, y, elbow, y, armWidth);
    add(elbow, y, elbow, y - height * rand(0.16, 0.28), armWidth);
  }
}

/** Species that grow as swaying seaweed under the sea. The rest grow as coral. */
export const SEAWEED_KINDS: readonly SpeciesKind[] = ['willow', 'birch'];

/** A coral branch: stubby, nearly as thick at the end as at the start, and always reaching upward. */
function growCoralBranch(
  add: AddSegment,
  x: number,
  y: number,
  angle: number,
  length: number,
  width: number,
  depth: number,
): void {
  const endX = x + Math.cos(angle) * length;
  const endY = y + Math.sin(angle) * length;
  add(x, y, endX, endY, width);
  if (depth === 0) return;
  const forks = chance(0.4) ? 3 : 2;
  for (let i = 0; i < forks; i++) {
    const spread = (i - (forks - 1) / 2) * rand(0.6, 0.85);
    // Pulled halfway back toward straight up, so the whole thing grows like antlers.
    const forkAngle = (angle + spread) * 0.65 - (Math.PI / 2) * 0.35;
    growCoralBranch(
      add,
      endX,
      endY,
      forkAngle,
      length * rand(0.7, 0.88),
      Math.max(4, width * 0.74),
      depth - 1,
    );
  }
}

/** Staghorn coral: a stump that forks again and again into blunt antlers. */
function growStaghorn(add: AddSegment, width: number, height: number): void {
  add(0, 0, 0, -height * 0.42, width);
  for (const angle of [-2.3, -1.57, -0.84]) {
    growCoralBranch(add, 0, -height * 0.38, angle + rand(-0.12, 0.12), height * 0.2, width * 0.42, 3);
  }
}

/** A sea fan: a flat spray of thin ribs from a short stem, tied together by cross-pieces like lace. */
function growSeaFan(add: AddSegment, width: number, height: number): void {
  const hubY = -height * 0.42;
  add(0, 0, 0, hubY, width);
  const ribs = 9;
  const reach = height * 0.58;
  const ends: [number, number][][] = [];
  for (let rib = 0; rib < ribs; rib++) {
    const angle = -Math.PI + 0.3 + ((Math.PI - 0.6) * rib) / (ribs - 1);
    const length = reach * (0.78 + 0.22 * Math.sin((rib / (ribs - 1)) * Math.PI)) * rand(0.92, 1.05);
    const points: [number, number][] = [];
    let x = 0;
    let y = hubY;
    for (let step = 1; step <= 4; step++) {
      const bend = angle + Math.sin(step * 1.3 + rib) * 0.09;
      const nextX = x + (Math.cos(bend) * length) / 4;
      const nextY = y + (Math.sin(bend) * length) / 4;
      add(x, y, nextX, nextY, 6.5 - step);
      points.push([nextX, nextY]);
      x = nextX;
      y = nextY;
    }
    ends.push(points);
  }
  for (let rib = 0; rib < ribs - 1; rib++) {
    for (const step of [0, 1, 2, 3]) {
      const from = ends[rib]?.[step];
      const to = ends[rib + 1]?.[step];
      if (from && to) add(from[0], from[1], to[0], to[1], 2);
    }
  }
}

/** Pillar coral: a clump of fat tubes of different heights, like organ pipes. */
function growPillars(add: AddSegment, width: number, height: number): void {
  add(0, 0, 0, -height * 0.62, width);
  const pipes: readonly [x: number, tall: number, thick: number][] = [
    [-1.05, 0.36, 0.75],
    [1.0, 0.46, 0.7],
    [-1.9, 0.2, 0.6],
    [1.85, 0.27, 0.6],
  ];
  for (const [x, tall, thick] of pipes) {
    add(x * width, 0, x * width * 1.08, -height * tall * rand(0.9, 1.1), width * thick);
  }
  add(-width * 0.2, -height * 0.6, -width * 0.55, -height * rand(0.8, 0.9), width * 0.6);
  add(width * 0.2, -height * 0.6, width * 0.5, -height * rand(0.9, 1), width * 0.55);
}

/** Each species grows as a coral of its own kind. The little ones are three small tubes. */
function growCoral(kind: SpeciesKind, add: AddSegment): void {
  const width = STAND_IN_TRUNK[kind];
  const height = SPECIES[kind].height;
  if (kind === 'sapling') {
    add(-7, -4, -9, -22, 8);
    add(0, -6, 0, -32, 9);
    add(7, -4, 10, -18, 7);
  } else if (kind === 'apple') growSeaFan(add, width, height);
  else if (kind === 'palm') growPillars(add, width, height);
  else growStaghorn(add, width, height);
}

/** A short holdfast with long ribbons winding up from it. */
function growSeaweed(kind: SpeciesKind, add: AddSegment): void {
  const width = STAND_IN_TRUNK[kind];
  const height = SPECIES[kind].height;
  add(0, 0, 0, -height * 0.45, width);
  for (let ribbon = 0; ribbon < 4; ribbon++) {
    const top = -height * rand(0.78, 1);
    const phase = rand(6);
    const lean = (ribbon - 1.5) * rand(0.05, 0.12);
    let x = (ribbon - 1.5) * width * 0.28;
    let y = -height * 0.3;
    while (y > top) {
      const nextY = y - 14;
      const nextX =
        (ribbon - 1.5) * width * 0.28 +
        Math.sin(nextY * 0.06 + phase) * 9 +
        lean * (nextY + height * 0.3) * -1;
      add(x, y, nextX, nextY, 3 + 5 * ((nextY - top) / (height * 0.7)));
      x = nextX;
      y = nextY;
    }
  }
}

/** One crystal: straight, and narrowing to a point over its last two thirds. */
function growShard(
  add: AddSegment,
  x: number,
  y: number,
  angle: number,
  length: number,
  width: number,
): void {
  const steps = 6;
  for (let step = 0; step < steps; step++) {
    const from = step / steps;
    const to = (step + 1) / steps;
    const taper = step < 2 ? 1 : 1 - (step - 1) * 0.21;
    add(
      x + Math.cos(angle) * length * from,
      y + Math.sin(angle) * length * from,
      x + Math.cos(angle) * length * to,
      y + Math.sin(angle) * length * to,
      Math.max(1.5, width * taper),
    );
  }
}

const UP = -Math.PI / 2;

/** Each species grows as a crystal formation of its own: a spire, a cluster, a chandelier, twin points. */
function growCrystal(kind: SpeciesKind, add: AddSegment): void {
  const width = STAND_IN_TRUNK[kind] * 1.1;
  const height = SPECIES[kind].height;
  if (kind === 'sapling') {
    growShard(add, 0, -4, UP, 32, 10);
    growShard(add, -3, -6, UP - 0.7, 21, 7);
    growShard(add, 3, -6, UP + 0.75, 18, 7);
    return;
  }
  // A column wide enough to carry the face, coming to a point above it.
  const shoulder = -height * 0.5;
  add(0, 0, 0, shoulder, width);
  growShard(add, 0, shoulder, UP + rand(-0.06, 0.06), height * 0.5, width);
  if (kind === 'pine') {
    // A spire, with smaller points breaking out of its sides all the way up.
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? 1 : -1;
      const y = -height * (0.18 + i * 0.1);
      growShard(add, 0, y, UP + side * rand(0.55, 0.8), height * rand(0.2, 0.3), width * 0.55);
    }
  } else if (kind === 'oak') {
    // A cluster: big points fanning out from the middle like a burst geode.
    for (const lean of [-1.25, -0.85, -0.45, 0.45, 0.85, 1.25]) {
      growShard(add, 0, -height * 0.3, UP + lean + rand(-0.08, 0.08), height * rand(0.5, 0.72), width * 0.5);
    }
  } else if (kind === 'willow') {
    // A chandelier: arms held out, with long crystals hanging from them.
    for (const side of [-1, 1]) {
      const armY = shoulder * 1.25;
      const reach = width * 2.3;
      add(0, shoulder, side * reach, armY, width * 0.3);
      growShard(add, side * reach, armY, UP + side * 0.5, height * 0.22, width * 0.34);
      for (const along of [0.4, 0.7, 1]) {
        growShard(
          add,
          side * reach * along,
          shoulder + (armY - shoulder) * along,
          -UP + side * 0.08,
          height * rand(0.25, 0.42),
          width * 0.26,
        );
      }
    }
  } else {
    // Twin points leaning away from each other, with a spray at the foot.
    for (const side of [-1, 1]) {
      growShard(add, side * width * 0.2, shoulder * 0.9, UP + side * 0.42, height * 0.42, width * 0.6);
      growShard(add, side * width * 0.5, -4, UP + side * 0.95, height * 0.22, width * 0.45);
    }
  }
}

/** A limb with no bones in it: a wavy line from one point to another, thinning as it goes. */
function growTentacle(
  add: AddSegment,
  from: readonly [number, number],
  to: readonly [number, number],
  thick: number,
  thin: number,
  wave: number,
  phase: number,
): void {
  const steps = 7;
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
  const acrossX = -(to[1] - from[1]) / length;
  const acrossY = (to[0] - from[0]) / length;
  const pointAt = (step: number): [number, number] => {
    const along = step / steps;
    const swing = Math.sin(along * Math.PI * 2 + phase) * wave * Math.sin(along * Math.PI);
    return [
      from[0] + (to[0] - from[0]) * along + acrossX * swing,
      from[1] + (to[1] - from[1]) * along + acrossY * swing,
    ];
  };
  for (let step = 0; step < steps; step++) {
    const [x1, y1] = pointAt(step);
    const [x2, y2] = pointAt(step + 1);
    add(x1, y1, x2, y2, thick + ((thin - thick) * step) / (steps - 1));
  }
}

/**
 * Not trees at all: a swollen head around the face, walking on tentacles, with whatever else its kind has grown.
 * Thin ends (feelers, eyestalks) are what the level's lights are hung on.
 */
function growAlien(kind: SpeciesKind, add: AddSegment): void {
  const width = STAND_IN_TRUNK[kind];
  const height = SPECIES[kind].height;
  if (kind === 'sapling') {
    add(0, -15, 0, -25, 18);
    for (const side of [-1, 0, 1]) growTentacle(add, [side * 4, -10], [side * 12, 1], 3.5, 2, 2, side);
    growTentacle(add, [2, -32], [8, -45], 2.2, 1.6, 2, 1);
    return;
  }
  const face = SPECIES[kind].face;
  const headBottom = (face?.mouthY ?? -height * 0.2) + 10;
  const headTop = (face?.eyeY ?? -height * 0.3) - 12;
  const head = width * 1.7;
  add(0, headBottom, 0, headTop, head);
  const legs = kind === 'oak' ? 5 : kind === 'apple' ? 4 : 3;
  for (let leg = 0; leg < legs; leg++) {
    const spread = (leg - (legs - 1) / 2) / ((legs - 1) / 2);
    growTentacle(
      add,
      [spread * head * 0.25, headBottom],
      [spread * head * 0.75 + rand(-6, 6), 2],
      width * 0.34,
      width * 0.16,
      5,
      leg * 1.7,
    );
  }
  if (kind === 'oak') {
    // A great bulging brain, two long arms, and feelers.
    add(0, headTop, 0, -height * 0.52, head * 1.3);
    for (const side of [-1, 1]) {
      growTentacle(
        add,
        [side * head * 0.6, headTop],
        [side * height * 0.55, -height * rand(0.62, 0.8)],
        8,
        2.5,
        12,
        side,
      );
      growTentacle(
        add,
        [side * head * 0.3, -height * 0.6],
        [side * head * 0.7, -height * rand(0.85, 1)],
        3,
        1.8,
        5,
        side * 2,
      );
    }
  } else if (kind === 'willow') {
    // A bell like a jellyfish, trailing long stingers all the way to the ground.
    add(0, headTop, 0, -height * 0.66, head * 1.5);
    add(0, -height * 0.7, 0, -height * 0.82, head * 0.9);
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * head * 0.33;
      growTentacle(add, [x, -height * 0.55], [x * 1.5 + rand(-8, 8), -rand(4, 40)], 3.4, 1.6, 9, i * 1.3);
    }
  } else if (kind === 'birch') {
    // A long neck with a second, smaller head, and two scythe arms.
    growTentacle(add, [0, headTop], [0, -height * 0.8], width * 0.55, width * 0.4, 6, 1);
    add(0, -height * 0.82, 0, -height * 0.9, width * 1.1);
    for (const side of [-1, 1]) {
      add(0, -height * 0.5, side * height * 0.3, -height * 0.64, 5);
      growTentacle(
        add,
        [side * height * 0.3, -height * 0.64],
        [side * height * 0.4, -height * 0.26],
        4.5,
        1.5,
        4,
        side,
      );
      growTentacle(add, [side * 3, -height * 0.92], [side * 12, -height * 1.02], 2.2, 1.6, 2, side);
    }
  } else if (kind === 'apple') {
    // Eyes on stalks, each a fat bulb at the end of a thin stem.
    add(0, headTop, 0, headTop - height * 0.12, head * 1.1);
    for (const lean of [-1.5, -0.55, 0.5, 1.4]) {
      const end: [number, number] = [lean * head * 0.75, -height * rand(0.68, 0.98)];
      growTentacle(add, [lean * head * 0.25, headTop - height * 0.1], end, 3.4, 2.4, 6, lean);
      add(end[0], end[1], end[0], end[1] - 2, 13);
    }
  } else {
    // A tall pointed skull with feelers.
    growShard(add, 0, headTop, UP, height * 0.6, head);
    for (const side of [-1, 1])
      growTentacle(add, [side * 4, -height * 0.7], [side * 22, -height], 2.4, 1.6, 4, side);
  }
}

const STAND_INS: Partial<Record<LevelStyle, (kind: SpeciesKind, add: AddSegment) => void>> = {
  desert: growCactus,
  cave: growCrystal,
  space: growAlien,
  sea: (kind, add) => (SEAWEED_KINDS.includes(kind) ? growSeaweed(kind, add) : growCoral(kind, add)),
};

/** The skeleton of an ordinary tree as it grows in a given place. The desert and the sea change the shape itself. */
export function growSpeciesShape(kind: SpeciesKind, style: LevelStyle): TreeShape {
  const grow = STAND_INS[style];
  if (!grow) return growShape(kind);
  const segments: Segment[] = [];
  grow(kind, (x1, y1, x2, y2, width) => segments.push([x1, y1, x2, y2, width]));
  return segments;
}

export const growBossShape = (kind: BossKind): TreeShape => growShape(BOSSES[kind].shape);
