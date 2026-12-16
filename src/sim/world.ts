/** Building the world ahead of the camera: ground, trees and arenas. */
import { chance, clamp, rand, sum } from '../core/math';
import { GROUND_Y, STAGE_WIDTH } from '../core/stage';
import { currentLevel } from '../data/levels';
import type { LevelDefinition } from '../data/levels';
import { growBossShape, growSpeciesShape } from '../data/tree-shapes';
import { BOSS, BOSSES, HEARTWOOD_KINDS, SPECIES } from '../data/trees';
import { game, totalAnger } from '../state';
import { CROWD } from '../data/tuning';
import type { BossKind, BossTree, HeartwoodKind, Span, SpeciesKind, SpeciesTree } from '../types';

// ---------- questions about the terrain ----------
/** The piece of ground at x, or undefined over a pit. */
export const groundAt = (x: number): Span | undefined =>
  game.grounds.find((ground) => x >= ground.x && x <= ground.x + ground.w);

export const isIcy = (x: number): boolean => game.ice.some((patch) => x > patch.x && x < patch.x + patch.w);

/** How near the boss you are: 0 at the start of the level, 1 at the arena. */
export const levelProgress = (): number =>
  clamp((game.cameraX - game.levelStartX) / currentLevel().length, 0, 1);

// ---------- trees ----------
/** The fields every new tree starts with. */
const newTree = (x: number, hp: number, cooldown: number) => ({
  x,
  y: GROUND_Y,
  vx: 0,
  vy: 0,
  hp,
  maxHp: hp,
  awake: false,
  awakeTime: 0,
  cooldown,
  hopTimer: 0,
  hurtFlash: 0,
  grounded: true,
  dead: false,
  lift: 0,
  vine: null,
  burnTime: 0,
  heat: 0,
  caughtFire: false,
  shove: 0,
  falling: false,
  frozenTime: 0,
  boundTime: 0,
  summoned: false,
  trim: null,
  seed: rand(100),
});
const firstCooldown = (): number => rand(0.9, 1.5);

export function addSpeciesTree(kind: SpeciesKind, x: number): SpeciesTree {
  const hp = SPECIES[kind].hp(game.anger[kind]);
  const cooldown = kind === 'willow' ? 0.65 : firstCooldown();
  const tree: SpeciesTree = {
    kind,
    ...newTree(x, hp, cooldown),
    shape: growSpeciesShape(kind, currentLevel().style),
  };
  game.trees.push(tree);
  return tree;
}

function addBoss(kind: BossKind, x: number): BossTree {
  const hp = BOSSES[kind].hp * (1 + totalAnger() * BOSS.hpPerAnger);
  const boss: BossTree = {
    kind,
    ...newTree(x, hp, firstCooldown()),
    shape: growBossShape(kind),
    secondPhase: false,
    grudge: null,
    turn: -1,
    leaping: false,
    arenaFrozen: false,
    walk: null,
  };
  game.trees.push(boss);
  return boss;
}

// ---------- generation ----------
/** Make sure the world exists well past the right edge of the screen. Call every frame. */
export function generateWorld(): void {
  const level = currentLevel();
  while (!game.arena && game.generatedToX < game.cameraX + STAGE_WIDTH + 500) {
    if (game.generatedToX >= game.levelStartX + level.length) {
      buildArena(level);
      break;
    }
    buildNextPiece(level);
  }
}

function buildNextPiece(level: LevelDefinition): void {
  const x = game.generatedToX;
  const isFirst = x === game.levelStartX; // always safe, wide and empty
  const w = isFirst ? 1150 : rand(480, 820);
  game.grounds.push({ x, w });
  if (!isFirst) {
    level.buildTerrain(x, w);
    plantTrees(level, x, w);
  }
  const hasPit = isFirst || chance(level.pitChance);
  game.generatedToX += w + (hasPit ? level.gapAfter(x + w) : 0);
}

function plantTrees(level: LevelDefinition, x: number, w: number): void {
  /** Grows slowly over the whole run. */
  const distance = x / 18000;
  if (chance(0.72 + distance * 0.1)) {
    const kind = pickSpecies(level, x);
    if (kind) {
      const anger = game.anger[kind];
      const count = 1 + (chance(anger * 0.16) ? 1 : 0) + (chance((anger - 4) * 0.12) ? 1 : 0);
      // Never more than there is elbow room for.
      const fits = Math.max(1, Math.floor((w - 120) / CROWD.treeGap));
      for (let i = 0; i < Math.min(count, fits); i++) plantApart(kind, x + 60, x + w - 60, CROWD.treeGap);
    }
  }
  const saplings = Math.min(7, Math.floor(rand(1, 2.4) + distance + game.anger.sapling * 0.25));
  for (let i = 0; i < saplings; i++) plantApart('sapling', x + 50, x + w - 50, CROWD.saplingGap);
}

/** Plant one somewhere between `from` and `to` that is at least `gap` from every other tree. Gives up if it is too crowded. */
function plantApart(kind: SpeciesKind, from: number, to: number, gap: number): void {
  for (let attempt = 0; attempt < 12; attempt++) {
    const x = rand(from, to);
    const isClear = game.trees.every((tree) => {
      const needed = tree.kind === 'sapling' ? Math.min(gap, CROWD.saplingGap) : gap;
      return Math.abs(tree.x - x) >= needed;
    });
    if (!isClear) continue;
    addSpeciesTree(kind, x);
    return;
  }
}

/** A weighted choice: common species, and angry ones, come up more often. */
function pickSpecies(level: LevelDefinition, x: number): HeartwoodKind | undefined {
  const weightOf = (kind: HeartwoodKind): number => (level.trees[kind] ?? 0) + game.anger[kind] * 0.35;
  const candidates = HEARTWOOD_KINDS.filter((kind) => level.trees[kind] && x >= SPECIES[kind].growsFrom);
  let roll = rand(sum(candidates.map(weightOf)));
  return candidates.find((kind) => (roll -= weightOf(kind)) < 0) ?? candidates[0];
}

function buildArena(level: LevelDefinition): void {
  const x = game.generatedToX;
  const w = BOSS.arenaWidth + BOSS.runout;
  const bossX = BOSSES[level.boss].arenaX;
  game.grounds.push({ x, w });
  // Keep the ledges clear of wherever the boss stands.
  for (const ledgeX of bossX > 1100 ? [420, 760] : [330, 1060]) {
    const y = GROUND_Y - level.arenaLedgeHeight;
    game.ledges.push({ kind: 'solid', style: null, x: x + ledgeX, y, w: 150 });
  }
  const boss = addBoss(level.boss, x + bossX);
  game.arena = { x, w: BOSS.arenaWidth, boss, cleared: false, clearedTime: 0 };
  game.generatedToX += w;
}
