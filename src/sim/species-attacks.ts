/**
 * How each species attacks. The stats and anger are passed in rather than looked up, because a boss in its second
 * phase borrows the attack of whichever species you angered most.
 */
import { sound } from '../core/audio';
import { clamp, directionOf, rand } from '../core/math';
import { GROUND_Y } from '../core/stage';
import { SPECIES } from '../data/trees';
import type { SpeciesStatsByKind, VineStats } from '../data/trees';
import { currentArena, game } from '../state';
import type { EnemyShot, EnemyShotKind, Point, Shockwave, SpeciesKind, Tree } from '../types';
import { wake } from './combat';
import { SPRAY, spray } from './effects';
import { addSpeciesTree } from './world';

// ---------- building blocks, shared with the bosses ----------
type ShotOptions = {
  kind: EnemyShotKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
} & Partial<EnemyShot>;

export function shoot(options: ShotOptions): void {
  game.enemyShots.push({ damage: null, gravity: 0, rollSpeed: 0, radius: 0, ...options });
}

export function sendShockwave(
  options: Pick<Shockwave, 'x' | 'direction' | 'speed' | 'life'> & Partial<Shockwave>,
): void {
  game.shockwaves.push({ wait: 0, damage: null, ...options });
}

/** Angle from a point to the player's chest. */
export const angleToPlayer = (x: number, y: number): number =>
  Math.atan2(game.player.y - 26 - y, game.player.x - x);

/** Where a willow's vine grows from. The Mother is much bigger. */
export const vineRoot = (tree: Tree): Point => ({
  x: tree.x,
  y: tree.y - (tree.kind === 'mother' ? 225 : 118),
});

export function throwVine(tree: Tree, stats: VineStats, anger: number): void {
  const { player } = game;
  const root = vineRoot(tree);
  const angle = Math.atan2(player.y - 26 - root.y, player.x + player.vx * 0.15 - root.x); // leads the target a little
  const speed = stats.speed(anger);
  tree.vine = {
    ...root,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    extending: true,
    holding: false,
  };
  sound.burst(900, 0.35, 0.4, 'bandpass');
}

/** Wake saplings around the player, up to five in the world at once. Boss fights only. */
export function summonSaplings(count: number): void {
  const arena = currentArena();
  const room = 5 - game.trees.filter((tree) => tree.kind === 'sapling').length;
  for (let i = 0; i < Math.min(count, room); i++) {
    const side = i % 2 ? -1 : 1;
    const x = clamp(game.player.x + side * rand(190, 330), arena.x + 40, arena.x + arena.w - 40);
    const sapling = addSpeciesTree('sapling', x);
    sapling.summoned = true;
    wake(sapling);
  }
}

// ---------- the attacks ----------
type SpeciesAttacks = {
  readonly [Kind in SpeciesKind]: (tree: Tree, stats: SpeciesStatsByKind[Kind], anger: number) => void;
};

const SPECIES_ATTACKS: SpeciesAttacks = {
  /** Only used by bosses; ordinary saplings just run at you. */
  sapling() {
    summonSaplings(3);
  },

  pine(tree, stats, anger) {
    const y = tree.y - 130;
    const count = stats.needles(anger);
    const speed = stats.speed(anger);
    const aim = angleToPlayer(tree.x, y);
    for (let i = 0; i < count; i++) {
      const angle = aim + (i - (count - 1) / 2) * 0.12;
      shoot({
        kind: 'needle',
        x: tree.x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 3,
      });
    }
    sound.burst(5200, 0.22, 0.2, 'highpass');
  },

  oak(tree, stats, anger) {
    for (const direction of [-1, 1] as const) {
      sendShockwave({ x: tree.x + direction * 40, direction, speed: stats.speed(anger), life: 2.2 });
    }
    game.shake = 10;
    sound.burst(260, 0.5, 0.8);
    spray(tree.x, GROUND_Y, 20, SPRAY.dirt, 200);
  },

  birch(tree, stats, anger) {
    const { player } = game;
    const y = tree.y - 92;
    const speed = stats.bladeSpeed(anger);
    // Each blade flies past you, slows, then returns along the same line. Extra blades go higher.
    const targetX = player.x + directionOf(player.x - tree.x) * 140;
    for (let i = 0; i < stats.blades(anger); i++) {
      const targetY = Math.min(GROUND_Y - 22, player.y - 24) - i * 42;
      const distance = Math.hypot(targetX - tree.x, targetY - y);
      game.blades.push({
        x: tree.x,
        y,
        startX: tree.x,
        startY: y,
        dirX: (targetX - tree.x) / distance,
        dirY: (targetY - y) / distance,
        speed,
        turnTime: (2 * distance) / speed,
        time: 0,
        life: 1,
        vx: 0,
      });
    }
    sound.burst(3200, 0.3, 0.25, 'bandpass');
  },

  willow: throwVine,

  palm(tree, stats, anger) {
    const { player } = game;
    const gravity = 700;
    const x = tree.x + 12;
    const y = tree.y - 140;
    const count = stats.nuts(anger);
    for (let i = 0; i < count; i++) {
      // Choose the landing time and place, then work out the throw that gets there.
      const flightTime = 1.05 + i * 0.14;
      const landingX = player.x + player.vx * 0.35 + (i - (count - 1) / 2) * 62;
      const vx = (landingX - tree.x - 12) / flightTime;
      const vy = (GROUND_Y - 24 - y) / flightTime - (gravity / 2) * flightTime;
      shoot({ kind: 'nut', x, y, vx, vy, gravity, life: 4, damage: stats.damage(anger) });
    }
    sound.burst(700, 0.2, 0.3);
  },

  apple(tree, stats, anger) {
    const direction = directionOf(game.player.x - tree.x);
    for (let i = 0; i < stats.fruit(anger); i++) {
      const rollSpeed = stats.roll(anger) - i * 48;
      shoot({
        kind: 'apple',
        x: tree.x + direction * 26,
        y: tree.y - 84 - i * 12,
        vx: direction * rollSpeed,
        vy: -60 - i * 130,
        rollSpeed,
        gravity: 900,
        life: 4.5,
        damage: stats.damage(anger),
      });
    }
    sound.burst(420, 0.25, 0.35);
  },
};

/** Make `tree` use the attack of `kind`, which need not be its own species. */
export function attackAs<Kind extends SpeciesKind>(kind: Kind, tree: Tree, anger: number): void {
  SPECIES_ATTACKS[kind](tree, SPECIES[kind], anger);
}
