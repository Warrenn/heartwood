/** Drawing the living trees. Eyes and glowing parts are drawn later, over the darkness, by glows.ts. */
import { clamp, hash, rand } from '../core/math';
import { STAGE_WIDTH, ctx } from '../core/stage';
import { currentLevel } from '../data/levels';
import type { LevelStyle } from '../data/levels';
import { growShape } from '../data/tree-shapes';
import { BOSSES, WALK, footY, isBoss, statsOf, VISITOR_EYES } from '../data/trees';
import type { Face } from '../data/trees';
import { game } from '../state';
import type { BossKind, BossTree, RootWalk, SpeciesKind, SpeciesTree, Tree } from '../types';
import { fillDot, fillPolygon, leaf, snowOn, strokeLine, strokeShape } from './brushes';
import { drawTendril } from './glows';
import { CORAL_COLORS, TREE_DRESS, barkColor, drawZombieArms, drawZombieTeeth } from './tree-dress';
import { FROST, VINE } from './weapons';
import { drawHat } from './outfits';

/** Seconds before an attack during which a tree visibly winds up. */
const WIND_UP = 0.6;
export const isWindingUp = (tree: Tree): boolean =>
  tree.awake && tree.kind !== 'sapling' && !tree.vine && tree.cooldown < WIND_UP && tree.frozenTime <= 0;

export function drawTree(tree: Tree): void {
  const stats = statsOf(tree);
  const x = tree.x - game.cameraX;
  if (x < -340 || x > STAGE_WIDTH + 340 || (tree.kind === 'sapling' && !tree.awake)) return;
  ctx.save();
  ctx.translate(x, footY(tree));
  ctx.scale(stats.scale, stats.scale);
  /** 0 to 1 as the attack approaches: it trembles and opens its mouth. */
  const windUp = isWindingUp(tree) ? 1 - tree.cooldown / WIND_UP : 0;
  if (windUp) ctx.translate(rand(-2, 2) * windUp, tree.kind === 'oak' ? -windUp * 9 : 0);

  const { style } = currentLevel();
  const dress = TREE_DRESS[style];
  // Frozen trees turn to ice and stand still, flickering back to bark in the last second before they thaw.
  const isIce = tree.frozenTime > 1 || (tree.frozenTime > 0 && Math.floor(game.time * 10) % 2 === 0);
  const bark = isIce
    ? FROST
    : isBoss(tree)
      ? stats.color
      : barkColor(stats.color, style, tree.kind, tree.seed);
  ctx.strokeStyle = tree.hurtFlash > 0 ? '#6e2c2c' : bark;
  if (tree.kind === 'sapling' || tree.kind === 'birch' || tree.kind === 'king') drawRunningRoots(tree);
  const isFrozen = tree.frozenTime > 0;
  const swayTime = isFrozen ? tree.seed : game.time * (tree.awake ? 2.6 : 1) + tree.seed;
  const sway = isFrozen ? 0 : tree.awake ? 8 : 2;
  strokeShape(ctx, tree.shape, swayTime, sway, stats.height);
  if (dress && tree.hurtFlash <= 0 && !isIce) {
    // Bosses wear their own costumes; the only thing the place adds to them is winter's snow.
    tree.trim ??= !isBoss(tree)
      ? dress.trim(tree.shape, tree.seed)
      : style === 'winter'
        ? snowOn(tree.shape.filter(([, y1]) => y1 < -50))
        : [];
    ctx.strokeStyle = dress.trimColor;
    strokeShape(ctx, tree.trim, swayTime, sway, stats.height);
    ctx.strokeStyle = bark;
  }
  if (tree.boundTime > 0) drawBindings(stats.halfWidth / stats.scale);
  if (isBoss(tree)) BOSS_DETAILS[tree.kind](tree);
  else if (!dress?.ownShapes) SPECIES_DETAILS[tree.kind]?.(tree);
  if (!isBoss(tree) && !isIce) dress?.drawExtra?.(stats.face);
  if (stats.face && tree.awake) {
    const open = drawMouth(stats.face, windUp, tree.kind === 'redwood' ? 2.4 : 1);
    if (tree.kind === 'elm') drawZombieTeeth(stats.face, open);
    else if (!isBoss(tree) && !isIce) dress?.drawOver?.(stats.face, open);
  }
  ctx.restore();
}

/** Vines wound around the foot of the trunk by the Vine Gun. */
function drawBindings(halfWidth: number): void {
  const reach = Math.min(30, halfWidth) + 5;
  ctx.strokeStyle = VINE;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const y of [-5, -14, -23]) {
    ctx.moveTo(-reach, y);
    ctx.quadraticCurveTo(0, y + 8, reach, y - 4);
  }
  ctx.stroke();
}

function drawRunningRoots(tree: Tree): void {
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = -1; i <= 1; i++) {
    const kick = Math.sin(game.time * 17 + i * 2.1 + tree.seed) * 7;
    ctx.moveTo(0, -11);
    ctx.quadraticCurveTo(i * 9, -10, i * 9 + kick, 0);
  }
  ctx.stroke();
}

/** A jagged mouth that opens wide before an attack. */
function drawMouth(face: Face, windUp: number, size: number): number {
  const { mouthWidth: width, mouthY: y } = face;
  const open = (Math.min(6, width * 0.8) + windUp * 9) * size + Math.sin(game.time * 5) * 1.2;
  ctx.fillStyle = '#090304';
  ctx.beginPath();
  ctx.moveTo(-width, y);
  for (let i = 1; i <= 6; i++) ctx.lineTo(-width + (width * i) / 3, y + (i % 2 ? -open * 0.5 : open * 0.1));
  for (let i = 5; i >= 0; i--) ctx.lineTo(-width + (width * i) / 3, y + (i % 2 ? open * 1.5 : open * 0.7));
  ctx.fill();
  return open;
}

// ---------- what makes each kind recognizable ----------
const SPECIES_DETAILS: Partial<Record<SpeciesKind, (tree: SpeciesTree) => void>> = {
  apple(tree) {
    ctx.fillStyle = '#c8322a';
    for (let i = 0; i < 13; i++) {
      fillDot(ctx, (hash(tree.seed + i) - 0.5) * 120, -88 - hash(tree.seed + i + 20) * 50, 4.5);
    }
  },

  palm() {
    ctx.fillStyle = '#8a6237';
    const coconuts = [
      [5, -143],
      [15, -139],
      [23, -145],
    ] as const;
    for (const [x, y] of coconuts) fillDot(ctx, x, y, 6.5);
  },

  /** Dark scars in pale bark. */
  birch(tree) {
    ctx.strokeStyle = '#15171a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let y = -20; y > -130; y -= 9) {
      const h = hash(tree.seed + y);
      const x = h < 0.5 ? -5 : 1;
      ctx.moveTo(x, y);
      ctx.lineTo(x + 3 + h * 4, y - 1);
    }
    ctx.stroke();
  },
};

const BOSS_DETAILS: Readonly<Record<BossKind, (boss: BossTree) => void>> = {
  redwood(boss) {
    if (boss.walk) drawRootLegs(boss, boss.walk);
  },
  mother(boss) {
    drawVinesAndFlowers(boss);
    drawHangingFigures();
  },
  king: drawScarecrowCostume,
  pale: drawIceGlaze,
  stone: drawCrystals,
  saguaro: drawSpinesAndFlowers,
  visitor: drawVisitor,
  reef: drawReefLife,
  elm: drawRot,
};

/** Root legs, bending outward at the knee. */
function drawRootLegs(boss: BossTree, walk: RootWalk): void {
  walk.feet.forEach((foot, i) => {
    const rest = WALK.feet[i] ?? 0;
    const hip = rest * 0.5;
    const footX = foot.x - boss.x;
    const footBottom = boss.lift - foot.height;
    const knee = (hip + footX) / 2 + Math.sign(rest) * 26;
    ctx.strokeStyle = foot.progress < 1 ? '#a8452f' : statsOf(boss).color; // the leg about to move shows red
    ctx.lineWidth = 25;
    ctx.beginPath();
    ctx.moveTo(hip, -14);
    ctx.quadraticCurveTo(knee, footBottom * 0.3 - 8, footX, footBottom - 9);
    ctx.stroke();
    ctx.lineWidth = 9;
    ctx.beginPath();
    for (const toe of [-20, 0, 20]) {
      ctx.moveTo(footX, footBottom - 12);
      ctx.lineTo(footX + toe, footBottom - 1);
    }
    ctx.stroke();
  });
}

function drawVinesAndFlowers(boss: BossTree): void {
  const vineX = (y: number, strand: number): number => Math.sin(y * 0.062 + strand * 2.1);
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = boss.hurtFlash > 0 ? '#8e4040' : '#4f8a35';
  for (let strand = 0; strand < 3; strand++) {
    ctx.beginPath();
    for (let y = 2; y > -112; y -= 5) ctx.lineTo(vineX(y, strand) * (19 - Math.abs(y + 55) * 0.05), y);
    ctx.stroke();
  }
  ctx.fillStyle = '#3f7a2a';
  for (let i = 0; i < 26; i++) {
    const y = -4 - i * 4.2;
    leaf(ctx, vineX(y, i % 3) * 18, y, 12, i * 2.4);
  }
  for (let i = 0; i < 30; i++) {
    const x = (hash(i) - 0.5) * 168;
    const y = -172 + Math.abs(x) * 0.42 + hash(i + 9) * 14;
    leaf(ctx, x, y, 15 + 10 * hash(i + 3), 0.5 + hash(i + 5) * 2.1);
  }
  const flowers = [
    [-58, -146, 9, '#d8437f'],
    [-27, -163, 11, '#e8622f'],
    [8, -172, 9, '#d8437f'],
    [39, -156, 11, '#c23ab0'],
    [70, -143, 8, '#e8622f'],
    [-19, -92, 7, '#d8437f'],
    [18, -14, 7, '#c23ab0'],
  ] as const;
  for (const [x, y, radius, color] of flowers) {
    const open = 1 + 0.14 * Math.sin(game.time * 1.6 + x); // they breathe
    ctx.fillStyle = color;
    for (let petal = 0; petal < 6; petal++) leaf(ctx, x, y, radius * open, (petal * Math.PI) / 3 + x);
    ctx.fillStyle = '#ffe08a';
    fillDot(ctx, x, y, radius * 0.27);
  }
}

/** The ones she kept. */
function drawHangingFigures(): void {
  ctx.fillStyle = '#0b1210';
  ctx.strokeStyle = '#4c5f48';
  ctx.lineWidth = 1;
  const figures = [
    [-74, 62],
    [-48, 84],
    [46, 72],
    [76, 52],
  ] as const;
  for (const [x, ropeLength] of figures) {
    const bodyX = x + Math.sin(game.time * 0.9 + x) * 4;
    const y = -142 + ropeLength;
    strokeLine(ctx, x, -128, bodyX, y);
    fillDot(ctx, bodyX, y + 3, 3.2);
    ctx.fillRect(bodyX - 3, y + 5, 6, 12);
    ctx.fillRect(bodyX - 2.5, y + 16, 2, 8);
    ctx.fillRect(bodyX + 0.7, y + 16, 2, 8);
  }
}

/**
 * A fan of straw.
 * Each straw is stroked separately on purpose: a dense fan in a single path crashes some graphics drivers,
 * which blanks the whole canvas for a second or two.
 */
function drawStraw(x: number, y: number, angle: number, count: number, length: number): void {
  ctx.strokeStyle = '#d9a640';
  ctx.lineWidth = 1.7;
  for (let i = 0; i < count; i++) {
    const a = angle + (i / (count - 1) - 0.5) * 1.5;
    const endX = x + Math.cos(a) * length * (0.7 + 0.5 * hash(i + x));
    const endY = y + Math.sin(a) * length * (0.7 + 0.5 * hash(i + y));
    strokeLine(ctx, x, y, endX, endY);
  }
}

/** A scarecrow that grew too big for its field. */
function drawScarecrowCostume(king: BossTree): void {
  /** How far the coat tails swing. */
  const flap = Math.sin(game.time * 3) * 3 + clamp(-king.vx * 0.03, -10, 10);
  // Crossbar arms with straw hands
  ctx.strokeStyle = '#4a2f1c';
  ctx.lineWidth = 8;
  strokeLine(ctx, -76, -33, 76, -37);
  drawStraw(-74, -33, Math.PI, 9, 19);
  drawStraw(74, -37, 0, 9, 19);
  // Tattered coat
  ctx.fillStyle = king.hurtFlash > 0 ? '#7a3430' : '#54333a';
  fillPolygon(ctx, [
    [-72, -43],
    [-24, -42],
    [24, -44],
    [72, -47],
    [73, -25],
    [30, -23], // shoulders and right sleeve
    [38 + flap, 3],
    [27 + flap, -5],
    [18 + flap, 5],
    [6, -5],
    [-6, 4], // ragged hem
    [-17 + flap, -6],
    [-27 + flap, 4],
    [-37 + flap, -4],
    [-29, -22],
    [-73, -21], // and left sleeve
  ]);
  ctx.strokeStyle = '#6f4a4c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let x = -60; x < 70; x += 15) {
    ctx.moveTo(x, -43);
    ctx.lineTo(x, -24);
  }
  ctx.moveTo(-70, -34);
  ctx.lineTo(70, -37);
  ctx.stroke();
  // Rope belt
  ctx.fillStyle = '#8a6a34';
  ctx.fillRect(-29, -20, 58, 4);
  // Sack over the head, with a patch
  ctx.fillStyle = '#b08d58';
  ctx.beginPath();
  ctx.moveTo(-25, -83);
  ctx.quadraticCurveTo(0, -95, 25, -83);
  ctx.quadraticCurveTo(31, -60, 20, -41);
  ctx.quadraticCurveTo(0, -35, -20, -41);
  ctx.quadraticCurveTo(-31, -60, -25, -83);
  ctx.fill();
  ctx.fillStyle = '#8f6f42';
  ctx.fillRect(9, -82, 11, 10);
  ctx.strokeStyle = '#3a2413';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(9, -82, 11, 10);
  drawStraw(-14, -40, Math.PI * 0.6, 7, 13);
  drawStraw(14, -40, Math.PI * 0.4, 7, 13);
}

function drawIceGlaze(): void {
  ctx.fillStyle = 'rgba(190,232,250,.28)';
  fillPolygon(ctx, [
    [-33, 0],
    [-30, -160],
    [-10, -160],
    [-16, 0],
  ]);
  // Icicles hanging from the branches
  ctx.fillStyle = '#cdeeff';
  ctx.beginPath();
  for (let i = 0; i < 24; i++) {
    const x = (hash(i) - 0.5) * 300;
    const y = -175 - (1 - Math.abs(x) / 160) * 200 * hash(i + 7);
    const length = 13 + 18 * hash(i + 3);
    ctx.moveTo(x - 3.5, y);
    ctx.lineTo(x, y + length);
    ctx.lineTo(x + 3.5, y);
  }
  ctx.fill();
  // A crown of them at the top
  ctx.beginPath();
  for (let i = -3; i <= 3; i++) {
    ctx.moveTo(i * 9 - 5, -430);
    ctx.lineTo(i * 11, -462 + Math.abs(i) * 8);
    ctx.lineTo(i * 9 + 5, -430);
  }
  ctx.fill();
  // Shards of ice grown out through the needles, pointing away from the trunk...
  for (let i = 0; i < 34; i++) {
    const side = i % 2 ? 1 : -1;
    const y = -185 - hash(i + 21) * 225;
    const reach = 22 + (1 - (-y - 185) / 245) * 120;
    const x = side * (10 + hash(i + 4) * reach);
    const angle = side * (0.5 + hash(i + 31) * 0.9) + (hash(i + 2) - 0.5) * 0.4;
    drawIceShard(x, y, angle, 15 + hash(i + 11) * 17, i);
  }
  // ...and out of its body, in clumps, like something that froze from the inside.
  for (let i = 0; i < 16; i++) {
    const side = i % 2 ? 1 : -1;
    const y = -12 - hash(i + 50) * 165;
    // Never across its face.
    const onEdge = i % 3 !== 0 || (y < -50 && y > -135);
    const x = side * (onEdge ? 24 + hash(i + 60) * 8 : hash(i + 60) * 16);
    const angle = side * (onEdge ? 1.0 + hash(i + 70) * 0.6 : 0.25 + hash(i + 70) * 0.5);
    drawIceShard(x, y, angle, (onEdge ? 16 : 10) + hash(i + 80) * 14, i + 40);
  }
}

/** One long crystal growing from (x, y), leaning `angle` from straight up, with a lit face and now and then a glint. */
function drawIceShard(x: number, y: number, angle: number, length: number, seed: number): void {
  const width = length * 0.2 + 1.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(150,205,235,.9)';
  fillPolygon(ctx, [
    [-width, 0],
    [-width * 0.75, -length * 0.55],
    [0, -length],
    [width * 0.75, -length * 0.55],
    [width, 0],
  ]);
  ctx.fillStyle = 'rgba(232,248,255,.95)';
  fillPolygon(ctx, [
    [-width * 0.15, 0],
    [0, -length],
    [width * 0.75, -length * 0.55],
    [width, 0],
  ]);
  if (Math.sin(game.time * 2.3 + seed * 1.9) > 0.93) {
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#cdeeff';
    ctx.shadowBlur = 10;
    fillDot(ctx, 0, -length * 0.8, 2.2);
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

/** Crystals pushing out through the Stone Father's hide, and the cracks around them. */
function drawCrystals(): void {
  ctx.strokeStyle = '#2b2e36';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (const [x, y] of [
    [-34, -40],
    [22, -210],
    [-12, -300],
  ] as const) {
    ctx.moveTo(x, y);
    ctx.lineTo(x + 16, y - 26);
    ctx.lineTo(x + 6, y - 52);
  }
  ctx.stroke();
  ctx.fillStyle = '#7fe0e8';
  const crystals = [
    [-58, -150, 15, 54],
    [-40, -160, 10, 36],
    [44, -232, 14, 58],
    [-20, -330, 11, 44],
    [52, -70, 12, 40],
  ] as const;
  for (const [x, y, width, height] of crystals) {
    fillPolygon(ctx, [
      [x - width / 2, y],
      [x + Math.sign(x) * 6, y - height],
      [x + width / 2, y],
    ]);
  }
}

/** The Old Saguaro's spines, and the flowers on its crown. */
function drawSpinesAndFlowers(): void {
  ctx.strokeStyle = '#d9d6a8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let y = -16; y > -350; y -= 15) {
    for (const side of [-1, 1]) {
      ctx.moveTo(side * 43, y);
      ctx.lineTo(side * 53, y - 4);
    }
  }
  ctx.stroke();
  const flowers = [
    [-16, -368],
    [4, -376],
    [20, -366],
    [-122, -322],
    [126, -365],
  ] as const;
  for (const [x, y] of flowers) {
    ctx.fillStyle = '#e86a9a';
    for (let petal = 0; petal < 6; petal++) leaf(ctx, x, y, 11, (petal * Math.PI) / 3);
    ctx.fillStyle = '#ffe08a';
    fillDot(ctx, x, y, 3);
  }
}

/** The Visitor's tendrils, up through the ground all around its foot and never still. */
function drawVisitor(boss: BossTree): void {
  drawGroundTendrils(boss);
  // Folds in the brain
  ctx.strokeStyle = boss.hurtFlash > 0 ? '#6e2c2c' : '#5a2a8c';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const [x, y, w] of [
    [-48, -300, 40],
    [10, -318, 46],
    [-70, -266, 34],
    [40, -280, 42],
  ] as const) {
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + w * 0.3, y - 14, x + w * 0.6, y + 12, x + w, y - 4);
  }
  ctx.stroke();
  // Spots that pulse along its flanks
  ctx.fillStyle = '#7dffb0';
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1;
    const glow = 0.35 + 0.35 * Math.sin(game.time * 3 + i);
    ctx.globalAlpha = glow;
    fillDot(ctx, side * (58 + hash(i) * 26), -140 - hash(i + 4) * 80, 3 + hash(i + 8) * 3);
  }
  ctx.globalAlpha = 1;
  // An eye on the end of every stalk, each turned toward you
  const look = Math.sign(game.player.x - boss.x) * 3.5;
  for (const [x, y] of VISITOR_EYES) {
    ctx.fillStyle = '#efe9f6';
    fillDot(ctx, x, y, 13);
    ctx.fillStyle = '#1a0d22';
    fillDot(ctx, x + look, y + 2, 6.5);
    ctx.fillStyle = '#7dffb0';
    fillDot(ctx, x + look, y + 2, 2.6);
  }
}

function drawGroundTendrils(boss: BossTree): void {
  // Drawn in the boss's own scale, so sizes here are divided by it.
  const { scale } = BOSSES.visitor;
  const tendrils: readonly [x: number, height: number][] = [
    [-150, 70],
    [-105, 120],
    [-62, 85],
    [58, 95],
    [100, 130],
    [148, 64],
  ];
  for (const [x, height] of tendrils) {
    const reach = height * (0.85 + 0.15 * Math.sin(game.time * 1.3 + x));
    drawTendril(x / scale, 2, reach / scale, 11 / scale, boss.seed + x);
  }
}

/** Polyps all over the Old Reef, and weed streaming from its foot. */
function drawReefLife(boss: BossTree): void {
  // Smaller corals of every color have settled all over it.
  for (let i = 0; i < 46; i++) {
    ctx.fillStyle = i % 3 ? (CORAL_COLORS[i % CORAL_COLORS.length] ?? '#ffd9c0') : '#fff0dc';
    const x = (hash(i) - 0.5) * 250;
    const y = -150 - hash(i + 5) * 210;
    fillDot(ctx, x, y, 2.5 + hash(i + 9) * 3 + Math.sin(game.time * 2 + i) * 0.8);
  }
  ctx.strokeStyle = boss.hurtFlash > 0 ? '#8e4040' : '#2f8a5a';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  for (const footX of [-78, -52, 56, 82]) {
    ctx.beginPath();
    ctx.moveTo(footX, 2);
    for (let y = -14; y > -120; y -= 14)
      ctx.lineTo(footX + Math.sin(y * 0.07 + game.time * 1.6 + footX) * 11, y);
    ctx.stroke();
  }
}

/** The Rotting Elm's reaching arms, its ribs showing through the bark, and the rags of whoever it caught. */
function drawRot(): void {
  drawZombieArms(BOSSES.elm.face);
  ctx.strokeStyle = '#c9c9a8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let y = -30; y < -6; y += 6) {
    ctx.moveTo(-15, y);
    ctx.quadraticCurveTo(0, y + 5, 15, y);
  }
  ctx.stroke();
  ctx.fillStyle = '#5a2a2a';
  for (const [x, y, length] of [
    [-46, -108, 22],
    [-18, -124, 30],
    [26, -118, 26],
    [52, -102, 18],
  ] as const) {
    const swing = Math.sin(game.time * 1.4 + x) * 2;
    fillPolygon(ctx, [
      [x - 3, y],
      [x + 3, y],
      [x + 4 + swing, y + length],
      [x - 1 + swing, y + length - 5],
    ]);
  }
}

// ---------- where you died ----------
const DEAD_TREE = growShape('oak');

/** The small tree, wearing your hat, that grows where you fell. `hat` is the place whose hat it wears. */
export function drawHattedTree(x: number, y: number, scale: number, hat: LevelStyle = 'forest'): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = '#4b3a30';
  strokeShape(ctx, DEAD_TREE, game.time, 4, 190);
  ctx.scale(2, 2);
  drawHat(0, -42, hat);
  ctx.restore();
}
