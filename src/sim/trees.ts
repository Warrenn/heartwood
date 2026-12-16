/** How ordinary trees move and decide to attack. */
import { sound } from '../core/audio';
import { chance, clamp, directionOf, rand } from '../core/math';
import { GROUND_Y, STAGE_HEIGHT } from '../core/stage';
import { SPECIES, isBoss, statsOf } from '../data/trees';
import { game } from '../state';
import { CROWD } from '../data/tuning';
import type { HeartwoodKind, SpeciesTree, Tree, TreeKind } from '../types';
import { updateBoss } from './bosses';
import { breakFree, hurtPlayer, wake } from './combat';
import { SPRAY, spray } from './effects';
import { attackAs } from './species-attacks';
import { updateVine } from './vines';
import { groundAt } from './world';

const TREE_GRAVITY = 1500;
/** Share of its sliding speed a shoved tree loses each second. */
const SHOVE_FRICTION = 5;

export function updateTree(tree: Tree, dt: number): void {
  if (isBoss(tree)) {
    updateBoss(tree, dt);
    return;
  }
  if (tree.falling) {
    fall(tree, dt);
    return;
  }
  slide(tree, dt);
  if (tree.boundTime > 0) tree.boundTime -= dt;
  if (tree.frozenTime > 0) {
    tree.frozenTime -= dt;
    return;
  }
  const distance = Math.abs(game.player.x - tree.x);
  if (!tree.awake) {
    if (distance < SPECIES[tree.kind].wakeRange) wake(tree);
    return;
  }
  tree.awakeTime += dt;
  keepApart(tree, dt);
  if (tree.kind === 'sapling') updateSapling(tree, dt);
  else updateHeartwoodTree(tree, tree.kind, dt);
}

/** Kinds that walk. Only these shuffle aside; rooted ones hold their ground. */
const WALKERS: readonly TreeKind[] = ['sapling', 'oak', 'birch'];

/** Walkers that end up on top of another tree ease away from it, so a pack arrives as a line and not a heap. */
function keepApart(tree: SpeciesTree, dt: number): void {
  if (!WALKERS.includes(tree.kind) || !tree.grounded) return;
  const mine = SPECIES[tree.kind].halfWidth;
  for (const other of game.trees) {
    if (other === tree || other.dead || isBoss(other) || other.falling) continue;
    const room = (mine + SPECIES[other.kind].halfWidth) * 0.9 + 8;
    const dx = tree.x - other.x;
    if (Math.abs(dx) >= room) continue;
    // Two in exactly the same spot part by their seeds.
    const away = dx === 0 ? (tree.seed > other.seed ? 1 : -1) : Math.sign(dx);
    const nextX = tree.x + away * CROWD.push * dt;
    if (groundAt(nextX)) tree.x = nextX;
  }
}

/** Carry a tree along after a blast from the Gale Gun, slowing to a stop within about a second. */
function slide(tree: SpeciesTree, dt: number): void {
  if (!tree.shove) return;
  tree.x += tree.shove * dt;
  tree.shove -= tree.shove * SHOVE_FRICTION * dt;
  if (Math.abs(tree.shove) < 5) tree.shove = 0;
  // Saplings fall by their own rules. Any other tree goes over once its trunk is past the edge.
  if (tree.kind === 'sapling' || groundAt(tree.x)) return;
  tree.falling = true;
  if (game.player.grab?.tree === tree) breakFree(game.player);
  sound.creak();
}

/** Drop into the pit, still drifting the way it was blown. Like a sapling lost to a pit, it angers nobody. */
function fall(tree: SpeciesTree, dt: number): void {
  tree.vy += TREE_GRAVITY * dt;
  tree.x += tree.shove * dt;
  tree.y += tree.vy * dt;
  if (tree.y > STAGE_HEIGHT + statsOf(tree).height) tree.dead = true;
}

/** Runs at you, jumping gaps and pouncing when close. */
function updateSapling(tree: SpeciesTree, dt: number): void {
  const { player } = game;
  const stats = SPECIES.sapling;
  const anger = game.anger.sapling;
  const speed = stats.speed(anger);
  const distance = Math.abs(player.x - tree.x);
  const direction = directionOf(player.x - tree.x);
  tree.hopTimer -= dt;
  if (tree.boundTime > 0) {
    tree.vx = 0; // tied down: it can only bite what comes within reach
  } else if (tree.grounded) {
    tree.vx += clamp(direction * speed - tree.vx, -700 * dt, 700 * dt);
    const atEdge = !groundAt(tree.x + direction * 26);
    if (atEdge || (distance < 110 && tree.hopTimer <= 0)) {
      tree.vy = atEdge ? -520 : -380;
      tree.vx = direction * (speed + 70);
      tree.hopTimer = rand(0.9, 1.7);
      tree.grounded = false;
    }
  }
  const previousY = tree.y;
  tree.vy += TREE_GRAVITY * dt;
  tree.x += tree.vx * dt;
  tree.y += tree.vy * dt;
  tree.grounded = groundAt(tree.x) !== undefined && tree.y >= GROUND_Y && previousY <= GROUND_Y + 14;
  if (tree.grounded) {
    tree.y = GROUND_Y;
    tree.vy = 0;
  }
  if (tree.y > STAGE_HEIGHT + 80) tree.dead = true; // lost to a pit: nobody blames you
  const touching = distance < 24 && player.y > tree.y - stats.height && player.y - 48 < tree.y;
  if (tree.awakeTime > 0.35 && touching) hurtPlayer(stats.damage(anger), tree.x);
}

function updateHeartwoodTree(tree: SpeciesTree, kind: HeartwoodKind, dt: number): void {
  const stats = SPECIES[kind];
  const anger = game.anger[kind];
  const distance = Math.abs(game.player.x - tree.x);
  if (kind === 'oak') walkOak(tree, dt);
  if (kind === 'birch') moveBirch(tree, dt);
  if (tree.vine) {
    updateVine(tree, tree.vine, dt, SPECIES.willow, anger);
    return;
  }
  if (distance > stats.range) {
    tree.cooldown = Math.max(tree.cooldown, 0.8); // don't attack the instant you step into range
    return;
  }
  tree.cooldown -= dt;
  if (tree.cooldown > 0) return;
  tree.cooldown = stats.interval(anger);
  attackAs(kind, tree, anger);
}

/** Angry oaks walk toward you, but stand still to attack and never step off an edge. */
function walkOak(tree: SpeciesTree, dt: number): void {
  const speed = SPECIES.oak.walk(game.anger.oak);
  const dx = game.player.x - tree.x;
  if (!speed || Math.abs(dx) <= 70 || tree.cooldown <= 0.7 || tree.boundTime > 0) return;
  const nextX = tree.x + Math.sign(dx) * speed * dt;
  if (groundAt(nextX - 35) && groundAt(nextX + 35)) tree.x = nextX;
}

/** Stays at a comfortable distance and leaps away from shots. */
function moveBirch(tree: SpeciesTree, dt: number): void {
  const { speed, leapEvery, height } = SPECIES.birch;
  const anger = game.anger.birch;
  const dx = game.player.x - tree.x;
  const distance = Math.abs(dx);
  const toward = directionOf(dx);
  const isBound = tree.boundTime > 0;
  const wanted = isBound ? 0 : distance < 190 ? -toward : distance > 320 ? toward : 0;
  if (isBound && tree.grounded) tree.vx = 0;
  if (tree.grounded) tree.vx += clamp(wanted * speed(anger) - tree.vx, -800 * dt, 800 * dt);
  tree.hopTimer -= dt;
  if (tree.grounded && !isBound && tree.hopTimer <= 0 && isBulletComing(tree, height)) {
    tree.vy = -600;
    tree.vx = (chance(0.5) ? -1 : 1) * 170;
    tree.grounded = false;
    tree.hopTimer = leapEvery(anger);
    spray(tree.x, GROUND_Y, 8, SPRAY.dirt);
    sound.creak();
  }
  const nextX = tree.x + tree.vx * dt;
  if (groundAt(nextX - 22) && groundAt(nextX + 22)) tree.x = nextX;
  else tree.vx = 0;
  tree.vy += TREE_GRAVITY * dt;
  tree.y += tree.vy * dt;
  if (tree.y < GROUND_Y) return;
  tree.y = GROUND_Y;
  tree.vy = 0;
  tree.grounded = true;
}

const isBulletComing = (tree: Tree, height: number): boolean =>
  game.bullets.some((bullet) => {
    const ahead = tree.x - bullet.x;
    const approaching = ahead * bullet.vx > 0 && Math.abs(ahead) < 210;
    return approaching && bullet.y > tree.y - height && bullet.y < tree.y;
  });
