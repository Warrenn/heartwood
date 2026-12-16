/** Everything that stays visible in the dark. Drawn after the darkness, on top of it. */
import { clamp, hash } from '../core/math';
import { GROUND_Y, STAGE_WIDTH, ctx } from '../core/stage';
import { currentLevel } from '../data/levels';
import {
  CROWS,
  FISH,
  FLOOD,
  OWL,
  SCORCH,
  crowPerches,
  WALK,
  WALL,
  WHIRL,
  footY,
  isBoss,
  statsOf,
} from '../data/trees';
import type { EnemyShot, DangerZone, Wall } from '../types';
import type { Face } from '../data/trees';
import { GLOW } from '../data/tuning';
import { vineRoot } from '../sim/species-attacks';
import { GUN_HEIGHT } from '../sim/weapons';
import { game, totalAnger } from '../state';
import type {
  Bullet,
  EnemyShotKind,
  Hazard,
  Pickup,
  Point,
  RootFoot,
  ScorchZone,
  Tree,
  Vine,
} from '../types';
import { drawEyes, drawFlame, drawText, fillDot, fillOval, fillPolygon } from './brushes';
import { drawShield } from './player';
import { isWindingUp } from './trees';
import { drawPrecipitation } from './weather';
import { GUN_ART, drawSpecialShots } from './weapons';

const DANGER = '#ff2a1a';

export function drawGlows(): void {
  drawWatchers();
  drawScarecrowEyes();
  for (const tree of game.trees) if (tree.burnTime > 0) drawBurning(tree);
  for (const tree of game.trees) drawTreeGlow(tree);
  for (const pickup of game.pickups) drawPickup(pickup);
  ctx.lineCap = 'round';
  for (const tree of game.trees) if (tree.vine) drawVine(tree, tree.vine);
  drawBlades();
  drawNeedles();
  drawBullets();
  drawSpecialShots();
  drawEnemyShots();
  drawPerchedCrows();
  drawOwlHole();
  drawFishBurrows();
  for (const hazard of game.hazards) drawHazard(hazard);
  for (const tree of game.trees) {
    if (isBoss(tree) && tree.walk)
      tree.walk.feet.forEach((foot) => foot.progress < 1 && drawFootWarning(foot));
  }
  for (const zone of game.scorchZones) drawScorchZone(zone);
  for (const wall of game.walls) drawWall(wall);
  for (const zone of game.zones) drawDangerZone(zone);
  drawGroundFires();
  drawPrecipitation();
  drawShockwaves();
}

/** How directly the flashlight points at something, as a cosine: 1 is dead center. */
function litness(screenX: number, y: number): number {
  const { player, cameraX } = game;
  const angle = Math.atan2(y - (player.y - GUN_HEIGHT), screenX - (player.x - cameraX));
  return Math.cos(angle - player.aim);
}

// ---------- eyes in the dark ----------
/** More of them the angrier the forest gets. They shut their eyes when lit. None in the Burning Harvest. */
function drawWatchers(): void {
  if (!currentLevel().watchers) return;
  const spacing = 90;
  const offset = game.cameraX * 0.42;
  const presence = 0.07 + totalAnger() * 0.05;
  for (let i = Math.floor(offset / spacing) - 1; i * spacing < offset + STAGE_WIDTH + spacing; i++) {
    if (hash(i * 3.3) > presence) continue;
    const x = i * spacing + hash(i) * 60 - offset;
    const y = 235 + hash(i + 9) * 140;
    const isLit = game.mode === 'play' && litness(x, y) > 0.9;
    const isBlinking = Math.sin(game.time * 0.7 + i * 2) > 0.93;
    if (isLit || isBlinking) continue;
    drawEyes(x, y, 5, 1.7, `rgba(205,190,140,${0.3 + 0.2 * Math.sin(game.time + i)})`);
  }
}

/** Only when your light is off them. */
function drawScarecrowEyes(): void {
  for (const scarecrow of game.scarecrows) {
    const x = scarecrow.x - game.cameraX;
    const y = GROUND_Y - 93;
    const isLit = litness(x, y) > 0.93 && Math.abs(x - (game.player.x - game.cameraX)) < 420;
    if (isLit || x <= -40 || x >= STAGE_WIDTH + 40) continue;
    drawEyes(x + (game.player.x < scarecrow.x ? -2 : 2), y, 3.8, 1.9, '#ffcf6a');
  }
}

// ---------- trees ----------
/** Flames climb the tree, dying down as the burn runs out. */
function drawBurning(tree: Tree): void {
  const { halfWidth, height } = statsOf(tree);
  const count = tree.kind === 'sapling' ? 3 : isBoss(tree) ? 11 : 7;
  const fade = Math.min(1, tree.burnTime);
  ctx.shadowColor = GLOW.ember;
  ctx.shadowBlur = 12;
  for (let i = 0; i < count; i++) {
    const x = tree.x - game.cameraX + (hash(tree.seed + i) - 0.5) * halfWidth * 2;
    const y = footY(tree) - (height * 0.85 * i) / count;
    drawFlame(x, y, (6 + halfWidth * 0.22) * fade, (14 + halfWidth * 0.6) * fade, tree.seed + i * 1.7);
  }
  ctx.shadowBlur = 0;
}

/** Eyes, heartwood and health bar. */
function drawTreeGlow(tree: Tree): void {
  const stats = statsOf(tree);
  const x = tree.x - game.cameraX;
  if (x < -90 || x > STAGE_WIDTH + 90 || (isBoss(tree) && !tree.awake)) return;
  if (!stats.face) {
    if (tree.awake) drawEyes(x, tree.y - 25, 3.6, 1.8, '#ffdf9a');
    return;
  }
  if (stats.drops) drawHeartwood(tree, x, GLOW[stats.drops]);
  if (tree.awake) drawTreeEyes(tree, x, stats.face, stats.scale);
  ctx.shadowBlur = 0;
  if (tree.kind === 'king') drawBurningCrown(tree, x);
  if (tree.hp < tree.maxHp && !isBoss(tree)) {
    const y = tree.y - stats.height - 24;
    ctx.fillStyle = '#000a';
    ctx.fillRect(x - 24, y, 48, 4);
    ctx.fillStyle = '#a2222b';
    ctx.fillRect(x - 24, y, (48 * tree.hp) / tree.maxHp, 4);
  }
}

/** The glowing knot that tells you which upgrade this tree is carrying. */
function drawHeartwood(tree: Tree, x: number, color: string): void {
  const isBroad = tree.kind === 'oak' || tree.kind === 'willow';
  const scale = isBoss(tree) ? 1.7 : 1;
  ctx.globalAlpha = 0.65 + 0.3 * Math.sin(game.time * (tree.awake ? 6 : 2) + tree.seed);
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  const y = footY(tree) - 17 * (isBoss(tree) ? 1.25 : 1);
  fillOval(ctx, x, y, (isBroad ? 5 : 3.2) * scale, (isBroad ? 7 : 5) * scale);
  ctx.globalAlpha = 1;
}

/** Red and wide before an attack. They open slowly when it first wakes. */
function drawTreeEyes(tree: Tree, x: number, face: Face, scale: number): void {
  const windingUp = isWindingUp(tree);
  const y = footY(tree) + face.eyeY * scale - (windingUp && tree.kind === 'oak' ? 8 : 0);
  const radius = face.eyeRadius * scale * (windingUp ? 1.45 : 1);
  const squint = clamp(1 - tree.awakeTime * 3, 0, 1);
  drawEyes(x, y, face.eyeGap * scale, radius, windingUp ? '#ff3b2e' : '#ffd27a', squint);
}

/** The Burnt King's crown of fire, and the embers showing through his cracks. */
function drawBurningCrown(king: Tree, x: number): void {
  const { time } = game;
  ctx.shadowColor = '#ff7a2e';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#ff8a3a';
  ctx.beginPath();
  for (let i = -4; i <= 4; i++) {
    const flameX = x + i * 17;
    const base = king.y - 235 + Math.abs(i) * 8;
    const height = 26 + 16 * Math.sin(time * 11 + i * 2.3);
    ctx.moveTo(flameX - 7, base);
    ctx.quadraticCurveTo(flameX - 3, base - height * 0.5, flameX + Math.sin(time * 7 + i) * 5, base - height);
    ctx.quadraticCurveTo(flameX + 5, base - height * 0.4, flameX + 7, base);
  }
  ctx.fill();
  ctx.strokeStyle = '#ff6a22';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const [crackX, crackY] of [
    [-34, -18],
    [31, -12],
    [-14, -128],
    [16, -134],
  ] as const) {
    ctx.moveTo(x + crackX, king.y + crackY);
    ctx.lineTo(x + crackX + 5, king.y + crackY - 12);
    ctx.lineTo(x + crackX - 2, king.y + crackY - 21);
    ctx.lineTo(x + crackX + 4, king.y + crackY - 32);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;
}

function drawVine(tree: Tree, vine: Vine): void {
  const root = vineRoot(tree);
  const rootX = root.x - game.cameraX;
  const tipX = vine.x - game.cameraX;
  const sag = vine.holding ? 14 : Math.sin(game.time * 22) * 26;
  ctx.strokeStyle = '#7d9a5f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(rootX, root.y);
  ctx.quadraticCurveTo((rootX + tipX) / 2, (root.y + vine.y) / 2 + sag, tipX, vine.y);
  ctx.stroke();
  // Fingers
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = -1; i <= 1; i++) {
    const angle = Math.atan2(vine.y - root.y, tipX - rootX) + i * 0.6;
    ctx.moveTo(tipX, vine.y);
    ctx.lineTo(tipX + Math.cos(angle) * 13, vine.y + Math.sin(angle) * 13);
  }
  ctx.stroke();
}

// ---------- pickups ----------
/** A heart, centered on (x, y) and about twice `size` across. */
function fillHeart(x: number, y: number, size: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y + size);
  ctx.bezierCurveTo(x - size * 1.5, y - size * 0.1, x - size * 0.9, y - size * 1.2, x, y - size * 0.45);
  ctx.bezierCurveTo(x + size * 0.9, y - size * 1.2, x + size * 1.5, y - size * 0.1, x, y + size);
  ctx.fill();
}

function drawPickup(pickup: Pickup): void {
  const x = pickup.x - game.cameraX;
  const y = pickup.y + Math.sin(pickup.time * 4) * 4;
  const color = GLOW[pickup.kind];
  if (pickup.kind === 'ember') {
    ctx.shadowColor = color;
    ctx.shadowBlur = 20;
    drawFlame(x, pickup.y + 12 + Math.sin(pickup.time * 4) * 4, 15, 30, 0);
  } else if (pickup.kind === 'ammo') {
    // A box of rounds.
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#5a4a32';
    ctx.fillRect(x - 9, y - 6, 18, 12);
    ctx.fillStyle = color;
    for (const offset of [-5, 0, 5]) ctx.fillRect(x + offset - 1.5, y - 4, 3, 8);
  } else if (pickup.kind === 'rifle') {
    // A new gun: lit from below, ringed, and named, so it cannot be mistaken for anything else.
    const pulse = 0.5 + 0.5 * Math.sin(pickup.time * 5);
    const beam = ctx.createLinearGradient(0, y - 70, 0, y + 8);
    beam.addColorStop(0, 'rgba(255,225,140,0)');
    beam.addColorStop(1, 'rgba(255,225,140,.32)');
    ctx.fillStyle = beam;
    ctx.fillRect(x - 16, y - 70, 32, 78);
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y - 2, 21 + pulse * 3, 0, 7);
    ctx.stroke();
    ctx.save();
    ctx.translate(x - 20, y);
    ctx.scale(1.35, 1.35);
    GUN_ART.rifle();
    ctx.restore();
    ctx.shadowBlur = 0;
    drawText('NEW GUN', x, y - 34, 13, '#ffe7a8', 'center');
  } else if (pickup.kind === 'shield') {
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    drawShield(x, y, 0.9, 0);
  } else if (pickup.kind === 'heal' || pickup.kind === 'heart' || pickup.kind === 'vigor') {
    // Hearts are health. A small red one heals; the pink one with a plus, and the big one a boss leaves, raise your most.
    const size =
      pickup.kind === 'heal' ? 8 : pickup.kind === 'vigor' ? 10 : 17 + Math.sin(pickup.time * 9) * 2;
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    fillHeart(x, y, size);
    ctx.shadowBlur = 0;
    if (pickup.kind !== 'heal') {
      ctx.fillStyle = '#fff6ee';
      ctx.fillRect(x - size * 0.32, y - size * 0.1, size * 0.64, size * 0.16);
      ctx.fillRect(x - size * 0.08, y - size * 0.34, size * 0.16, size * 0.64);
    }
  } else {
    const radius = 7;
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    fillOval(ctx, x, y, radius, radius * 1.45, 0.3);
  }
  ctx.shadowBlur = 0;
}

// ---------- projectiles ----------
/** A short line behind each moving thing, all in one stroke. `length` is in seconds of travel. */
function drawStreaks(
  items: readonly (Point & { vx: number; vy: number })[],
  color: string,
  width: number,
  length: number,
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (const { x, y, vx, vy } of items) {
    ctx.moveTo(x - game.cameraX, y);
    ctx.lineTo(x - game.cameraX - vx * length, y - vy * length);
  }
  ctx.stroke();
}

function drawNeedles(): void {
  const needles = game.enemyShots.filter((shot) => shot.kind === 'needle');
  drawStreaks(needles, '#d8e2ad', 2.5, 0.045);
  // The ones that follow you glow red.
  const seekers = game.enemyShots.filter((shot) => shot.kind === 'seeker');
  ctx.shadowColor = DANGER;
  ctx.shadowBlur = 10;
  drawStreaks(seekers, '#ff6a4a', 3.2, 0.06);
  ctx.shadowBlur = 0;
}

/** A thin bright thread from each chained shot to the one ahead of it, while both still fly. */
function drawChains(): void {
  ctx.strokeStyle = 'rgba(255,240,200,.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (const bullet of game.bullets) {
    const { link } = bullet;
    if (!link || bullet.life <= 0 || link.life <= 0) continue;
    ctx.moveTo(bullet.x - game.cameraX, bullet.y);
    ctx.lineTo(link.x - game.cameraX, link.y);
  }
  ctx.stroke();
}

function drawBullets(): void {
  const isPlain = (bullet: Bullet): boolean => bullet.look === 'bullet' && !bullet.reflected;
  const extraWidth = Math.min(4, (game.weaponLevels[game.weapon] ?? 1) * 0.5);
  const plain = game.bullets.filter((bullet) => isPlain(bullet) && !bullet.burning);
  const burning = game.bullets.filter((bullet) => isPlain(bullet) && bullet.burning);
  const needles = game.bullets.filter((bullet) => bullet.reflected === 'needle');
  drawChains();
  drawStreaks(plain, '#ffe3a1', 2 + extraWidth, 0.016);
  drawStreaks(burning, GLOW.ember, 5 + extraWidth, 0.024);
  drawStreaks(needles, GLOW.shield, 2.5, 0.03);
}

/** Spinning crescents of bark, blue once they're yours. */
function drawBlades(): void {
  for (const blade of game.blades) drawBlade(blade, '#ece8d8');
  for (const bullet of game.bullets) if (bullet.reflected === 'blade') drawBlade(bullet, GLOW.shield);
}

function drawBlade({ x, y }: Point, color: string): void {
  ctx.save();
  ctx.translate(x - game.cameraX, y);
  ctx.rotate(game.time * 19);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-13, 0);
  ctx.quadraticCurveTo(0, -15, 13, 0);
  ctx.quadraticCurveTo(0, -6, -13, 0);
  ctx.fill();
  ctx.restore();
}

/** Enemy shots with drawings of their own. Everything else is a glowing orb. */
type UnorbedShot = 'needle' | 'snowball' | 'seeker' | 'bubble' | 'crow' | 'owl' | 'fish' | 'monkey';
const UNORBED: readonly EnemyShotKind[] = [
  'needle',
  'snowball',
  'seeker',
  'bubble',
  'crow',
  'owl',
  'fish',
  'monkey',
];
const isOrb = (kind: EnemyShotKind): kind is Exclude<EnemyShotKind, UnorbedShot> => !UNORBED.includes(kind);

const ORBS: Readonly<Record<Exclude<EnemyShotKind, UnorbedShot>, { color: string; radius: number }>> = {
  fire: { color: '#ff8a3a', radius: 7 },
  spore: { color: '#b7d08a', radius: 9 },
  acid: { color: '#9dff4a', radius: 8 },
  sap: { color: '#e0962a', radius: 9 },
  chill: { color: '#c9f2ff', radius: 13 },
  pollen: { color: '#e8d24a', radius: 7 },
  nut: { color: '#c99a5c', radius: 8 },
  apple: { color: '#ff4a3c', radius: 9 },
  shard: { color: '#bfeaff', radius: 6 },
  pellet: { color: '#c9d08a', radius: 5 },
};

function drawOrb({ x, y }: Point, color: string, radius: number): void {
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  fillDot(ctx, x - game.cameraX, y, radius + Math.sin(game.time * 13 + x * 0.05) * 1.5);
  ctx.shadowBlur = 0;
}

function drawEnemyShots(): void {
  for (const shot of game.enemyShots) if (shot.kind === 'snowball') drawSnowball(shot.x, shot.y, shot.radius);
  for (const shot of game.enemyShots) {
    if (shot.kind === 'bubble') drawBubble(shot.x, shot.y, shot.radius, shot.life);
    if (shot.kind === 'crow') drawCrow(shot.x - game.cameraX, shot.y, shot.vx, shot.vy);
    if (shot.kind === 'owl') drawOwl(shot.x - game.cameraX, shot.y, shot.vx, shot.vy);
    if (shot.kind === 'fish') drawFish(shot);
    if (shot.kind === 'monkey') drawMonkey(shot);
    if (!isOrb(shot.kind)) continue;
    const { color, radius } = ORBS[shot.kind];
    drawOrb(shot, color, radius);
  }
  for (const bullet of game.bullets) {
    if (bullet.reflected && bullet.reflected !== 'needle' && bullet.reflected !== 'blade') {
      drawOrb(bullet, GLOW.shield, 8);
    }
  }
}

function drawSnowball(worldX: number, y: number, radius: number): void {
  const x = worldX - game.cameraX;
  // Outside winter, what rolls at you is a boulder.
  const isSnow = currentLevel().style === 'winter';
  ctx.fillStyle = isSnow ? '#dcebf5' : '#7c808a';
  fillDot(ctx, x, y, radius);
  ctx.strokeStyle = isSnow ? '#8fb0c6' : '#4a4d57';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const angle = worldX / radius + i * 2.1; // turns as it rolls
    const markX = x + Math.cos(angle) * radius * 0.45;
    const markY = y + Math.sin(angle) * radius * 0.45;
    ctx.beginPath();
    ctx.arc(markX, markY, radius * 0.3, angle, angle + 2.4);
    ctx.stroke();
  }
}

/** A wobbling bubble that swells and turns red in its last moments. */
function drawBubble(worldX: number, y: number, radius: number, life: number): void {
  const x = worldX - game.cameraX;
  const isRipe = life < 0.7;
  const size = radius + Math.sin(game.time * 9 + worldX) * 1.5 + (isRipe ? (0.7 - life) * 10 : 0);
  const color = isRipe && Math.floor(game.time * 14) % 2 ? DANGER : '#bfeaff';
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.lineWidth = 2.5;
  ctx.fillStyle = 'rgba(190,235,255,.14)';
  ctx.beginPath();
  ctx.arc(x, y, size, 0, 7);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, size * 0.62, 3.6, 4.7);
  ctx.stroke();
}

/** The Stone Father's wall: a mark on the ground first, then a slab of rock. */
function drawWall(wall: Wall): void {
  const x = wall.x - game.cameraX;
  const half = WALL.width / 2;
  if (wall.delay > 0) {
    ctx.strokeStyle = `rgba(255,80,60,${clamp(1 - wall.delay, 0.2, 0.9)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - half - 8, GROUND_Y - 2);
    ctx.lineTo(x + half + 8, GROUND_Y - 2);
    // An arrow showing which way it will come.
    ctx.moveTo(x + wall.direction * (half + 14), GROUND_Y - 16);
    ctx.lineTo(x + wall.direction * (half + 30), GROUND_Y - 16);
    ctx.lineTo(x + wall.direction * (half + 22), GROUND_Y - 24);
    ctx.stroke();
    return;
  }
  const top = GROUND_Y - WALL.height;
  ctx.fillStyle = '#6a6f7a';
  ctx.beginPath();
  ctx.moveTo(x - half, GROUND_Y);
  ctx.lineTo(x - half, top + 10);
  ctx.lineTo(x - half * 0.4, top);
  ctx.lineTo(x + half * 0.2, top + 8);
  ctx.lineTo(x + half * 0.7, top - 4);
  ctx.lineTo(x + half, top + 12);
  ctx.lineTo(x + half, GROUND_Y);
  ctx.fill();
  ctx.strokeStyle = '#3a3d46';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - half * 0.3, top + 16);
  ctx.lineTo(x + half * 0.2, top + 38);
  ctx.lineTo(x - half * 0.2, top + 60);
  ctx.stroke();
  // The face that pushes is edged in red.
  ctx.strokeStyle = DANGER;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x + wall.direction * half, top + 12);
  ctx.lineTo(x + wall.direction * half, GROUND_Y);
  ctx.stroke();
}

/** One of the Redwood's monkeys: thin, long-armed, eyes lit. Drawn climbing, running on all fours, or spread out mid-leap. */
function drawMonkey(monkey: EnemyShot): void {
  const leaping = monkey.gravity > 0;
  const climbing = !leaping && monkey.vx === 0;
  const stride = Math.sin(game.time * (climbing ? 14 : 22) + monkey.radius * 900);
  const fur = '#6b4a38';
  ctx.save();
  ctx.translate(monkey.x - game.cameraX, monkey.y);
  if (climbing) {
    // Seen from behind, flat against the trunk, hand over hand.
    ctx.strokeStyle = fur;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const side of [-1, 1]) {
      ctx.moveTo(side * 5, -6);
      ctx.lineTo(side * 11, -15 - side * stride * 6);
      ctx.moveTo(side * 4, 7);
      ctx.lineTo(side * 10, 15 + side * stride * 5);
    }
    ctx.moveTo(0, 9);
    ctx.quadraticCurveTo(-12, 20, -7 + stride * 3, 27);
    ctx.stroke();
    ctx.fillStyle = fur;
    fillOval(ctx, 0, 0, 7, 10, 0);
    fillDot(ctx, 0, -12, 6.5);
    fillDot(ctx, -6.5, -13, 2.6);
    fillDot(ctx, 6.5, -13, 2.6);
    // It looks back over its shoulder at you.
    drawMonkeyEyes(game.player.x < monkey.x ? -2.5 : 2.5, -12);
    ctx.restore();
    return;
  }
  if (monkey.vx < 0) ctx.scale(-1, 1);
  if (leaping) ctx.rotate(clamp(monkey.vy / 900, -0.5, 0.5));
  ctx.strokeStyle = fur;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  // Tail, curled up behind
  ctx.moveTo(-9, -2);
  ctx.bezierCurveTo(-22, -4, -24, -20, -15, -19);
  if (leaping) {
    // Arms out in front, claws first; legs trailing.
    ctx.moveTo(7, -3);
    ctx.lineTo(20, -9);
    ctx.moveTo(7, 0);
    ctx.lineTo(21, 1);
    ctx.moveTo(-7, 2);
    ctx.lineTo(-17, 9);
    ctx.moveTo(-6, 4);
    ctx.lineTo(-13, 13);
  } else {
    ctx.moveTo(6, 2);
    ctx.lineTo(9 + stride * 7, 13);
    ctx.moveTo(4, 2);
    ctx.lineTo(5 - stride * 7, 13);
    ctx.moveTo(-6, 3);
    ctx.lineTo(-7 - stride * 7, 13);
    ctx.moveTo(-8, 3);
    ctx.lineTo(-9 + stride * 7, 13);
  }
  ctx.stroke();
  ctx.fillStyle = fur;
  fillOval(ctx, 0, 0, 11, 6.5, -0.15);
  fillDot(ctx, 11, -6, 6.5);
  fillDot(ctx, 7, -11, 2.6);
  ctx.fillStyle = '#7a5a48';
  fillOval(ctx, 14, -4, 4, 3.4, 0);
  // Mouth open, teeth showing
  ctx.fillStyle = '#1a0808';
  fillOval(ctx, 15.5, -3, 2.6, leaping ? 2.6 : 1.4, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(13.6, -4.6, 1.2, 1.6);
  ctx.fillRect(16, -4.6, 1.2, 1.6);
  drawMonkeyEyes(12.5, -8);
  ctx.restore();
}

function drawMonkeyEyes(x: number, y: number): void {
  ctx.fillStyle = DANGER;
  ctx.shadowColor = DANGER;
  ctx.shadowBlur = 8;
  fillDot(ctx, x - 2.2, y, 1.5);
  fillDot(ctx, x + 2.2, y, 1.5);
  ctx.shadowBlur = 0;
}

const FISH_COLORS = ['#ff7f6a', '#ffd23f', '#5fd0e0', '#c77dff', '#7dff9b'] as const;

/** The dark holes in the Old Reef that its fish live in, each with a pair of eyes waiting. */
function drawFishBurrows(): void {
  const reef = game.trees.find((tree) => tree.kind === 'reef' && !tree.dead);
  if (!reef) return;
  const out = game.enemyShots.some((shot) => shot.kind === 'fish');
  FISH.burrows.forEach(([burrowX, burrowY], i) => {
    const x = reef.x + burrowX - game.cameraX;
    const y = footY(reef) + burrowY;
    ctx.fillStyle = '#7a2a40';
    fillOval(ctx, x, y, 12, 10, 0);
    ctx.fillStyle = '#12060c';
    fillOval(ctx, x, y, 9, 7.5, 0);
    if (out || Math.sin(game.time * 0.8 + i * 1.7) > 0.8) return; // gone hunting, or blinking
    ctx.fillStyle = FISH_COLORS[i % FISH_COLORS.length] ?? '#ff7f6a';
    fillDot(ctx, x - 3, y, 1.5);
    fillDot(ctx, x + 3, y, 1.5);
  });
}

/** A small fish with too many teeth. It faces the way it swims, and its tail beats faster once it darts. */
function drawFish(fish: EnemyShot): void {
  const darting = Math.hypot(fish.vx, fish.vy) > 200;
  const seed =
    Math.floor(Math.abs(fish.damage ?? 0) + fish.radius * 7 + fish.life * 0) + (Math.round(fish.y) % 5);
  const color = FISH_COLORS[Math.abs(seed) % FISH_COLORS.length] ?? '#ff7f6a';
  const beat = Math.sin(game.time * (darting ? 34 : 12) + fish.y) * (darting ? 5 : 3);
  ctx.save();
  ctx.translate(fish.x - game.cameraX, fish.y);
  if (fish.vx < 0) ctx.scale(-1, 1);
  ctx.rotate(Math.atan2(fish.vy, Math.abs(fish.vx)));
  if (darting) {
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
  }
  ctx.fillStyle = color;
  fillPolygon(ctx, [
    [-9, 0],
    [-19, -7 + beat],
    [-16, 0],
    [-19, 7 + beat],
  ]);
  fillPolygon(ctx, [
    [-3, -6],
    [2, -13],
    [5, -6],
  ]);
  fillOval(ctx, 0, 0, 12, 7, 0);
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(0,0,0,.22)';
  for (const stripe of [-5, -1]) ctx.fillRect(stripe, -6, 2, 12);
  // The mouth, open, with teeth.
  ctx.fillStyle = '#2a0a12';
  fillPolygon(ctx, [
    [12, -1],
    [4, -4],
    [4, 4],
  ]);
  ctx.fillStyle = '#ffffff';
  for (const toothX of [5, 7.5, 10]) {
    fillPolygon(ctx, [
      [toothX - 1, -3.6 + (toothX - 5) * 0.4],
      [toothX + 1, -3.2 + (toothX - 5) * 0.4],
      [toothX, -1],
    ]);
    fillPolygon(ctx, [
      [toothX - 1, 3.6 - (toothX - 5) * 0.4],
      [toothX + 1, 3.2 - (toothX - 5) * 0.4],
      [toothX, 1],
    ]);
  }
  ctx.fillStyle = '#ffffff';
  fillDot(ctx, 3, -3.5, 2.6);
  ctx.fillStyle = DANGER;
  fillDot(ctx, 3.6, -3.5, 1.3);
  ctx.restore();
}

/** The hole in the Rotting Elm, and the dead owl looking out of it whenever it is not in the air. */
function drawOwlHole(): void {
  const elm = game.trees.find((tree) => tree.kind === 'elm' && !tree.dead);
  if (!elm) return;
  const x = elm.x + OWL.hole.x - game.cameraX;
  const y = footY(elm) + OWL.hole.y;
  ctx.fillStyle = '#3a4030';
  fillOval(ctx, x, y, 23, 28, 0);
  ctx.fillStyle = '#070806';
  fillOval(ctx, x, y + 1, 18, 23, 0);
  if (game.enemyShots.some((shot) => shot.kind === 'owl')) return;
  // At home: a pale face in the dark, turning its head to watch you.
  const look = clamp((game.player.x - elm.x) / 300, -1, 1) * 3;
  const blink = Math.sin(game.time * 0.9) > 0.97;
  ctx.fillStyle = '#6f745a';
  fillOval(ctx, x + look * 0.5, y + 4, 12, 14, 0);
  ctx.fillStyle = '#b9b79a';
  fillOval(ctx, x + look - 5, y - 1, 5.5, 6, 0);
  fillOval(ctx, x + look + 5, y - 1, 5.5, 6, 0);
  if (!blink) drawOwlEyes(x + look, y - 1, 5);
  ctx.fillStyle = '#d8c37a';
  fillPolygon(ctx, [
    [x + look - 2, y + 3],
    [x + look + 2, y + 3],
    [x + look, y + 8],
  ]);
}

/** Two sick green eyes, one of them gone milky. */
function drawOwlEyes(x: number, y: number, gap: number): void {
  ctx.shadowColor = '#b6ff5a';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#b6ff5a';
  fillDot(ctx, x - gap, y, 2.6);
  ctx.fillStyle = '#e6ecd8';
  fillDot(ctx, x + gap, y, 2.6);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#10140a';
  fillDot(ctx, x - gap, y, 1);
}

/** The owl on the wing: broad ragged wings with feathers missing, ribs showing, head always level. */
function drawOwl(x: number, y: number, vx: number, vy: number): void {
  const flap = Math.sin(game.time * 13) * 0.55;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(clamp(Math.atan2(vy, Math.abs(vx)) * 0.25, -0.4, 0.4) * (vx < 0 ? -1 : 1));
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.rotate(-flap);
    ctx.fillStyle = '#7f8567';
    fillPolygon(ctx, [
      [6, -4],
      [40, -12],
      [47, -5],
      [38, -2],
      [41, 5],
      [30, 3],
      [31, 10],
      [21, 5],
      [20, 11],
      [6, 6],
    ]);
    // Bone where the feathers have gone.
    ctx.strokeStyle = '#d9d6bd';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(8, -2);
    ctx.lineTo(40, -10);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#6f745a';
  fillOval(ctx, 0, 3, 10, 14, 0);
  ctx.strokeStyle = '#d9d6bd';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (const ribY of [2, 6, 10]) {
    ctx.moveTo(-5, ribY);
    ctx.quadraticCurveTo(0, ribY + 3, 5, ribY);
  }
  ctx.stroke();
  ctx.fillStyle = '#7d8266';
  fillOval(ctx, 0, -10, 11, 9, 0);
  fillPolygon(ctx, [
    [-10, -14],
    [-7, -22],
    [-3, -16],
  ]);
  fillPolygon(ctx, [
    [10, -14],
    [7, -22],
    [3, -16],
  ]);
  ctx.fillStyle = '#b9b79a';
  fillOval(ctx, -4.5, -10, 4.5, 5, 0);
  fillOval(ctx, 4.5, -10, 4.5, 5, 0);
  drawOwlEyes(0, -10, 4.5);
  ctx.fillStyle = '#d8c37a';
  fillPolygon(ctx, [
    [-2, -7],
    [2, -7],
    [0, -2],
  ]);
  ctx.restore();
}

/** The Redwood's crows, sitting on its branches until it sends them. The ones in the air leave their perches empty. */
function drawPerchedCrows(): void {
  const redwood = game.trees.find((tree) => tree.kind === 'redwood' && !tree.dead);
  if (!redwood) return;
  const flying = game.enemyShots.filter((shot) => shot.kind === 'crow').length;
  const face = game.player.x < redwood.x ? -1 : 1;
  crowPerches(redwood.shape).forEach(([perchX, perchY], i) => {
    if (i < flying || i >= CROWS) return;
    const x = redwood.x + perchX - game.cameraX;
    const y = footY(redwood) + perchY;
    // Now and then one shuffles and looks about.
    const bob = Math.sin(game.time * 1.7 + i * 2.3) > 0.9 ? -1.5 : 0;
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.scale(face * 1.5, 1.5);
    ctx.fillStyle = '#1c1a22';
    ctx.strokeStyle = '#5a5668';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-9, 3); // tail
    ctx.lineTo(-3, -3);
    ctx.lineTo(1, -8); // back of the head
    ctx.lineTo(5, -8);
    ctx.lineTo(6, -3);
    ctx.lineTo(3, 4); // breast
    ctx.lineTo(-3, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = DANGER;
    ctx.shadowColor = DANGER;
    ctx.shadowBlur = 6;
    fillDot(ctx, 3.5, -6, 1.3);
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(5.5, -6.5);
    ctx.lineTo(10, -5);
    ctx.lineTo(5.5, -4);
    ctx.fill();
    ctx.restore();
  });
}

/** A black bird with its wings mid-beat, pointed the way it flies. Its eye and beak glow, so it shows in the dark. */
function drawCrow(x: number, y: number, vx: number, vy: number): void {
  const flap = Math.sin(game.time * 22 + x * 0.01) * 9;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(vx < 0 ? -1.5 : 1.5, 1.5);
  ctx.rotate(Math.atan2(vy, Math.abs(vx)) * 0.6);
  ctx.fillStyle = '#1c1a22';
  ctx.strokeStyle = '#5a5668';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(13, 0);
  ctx.lineTo(2, -4);
  ctx.lineTo(-5, -9 - flap);
  ctx.lineTo(-3, -2);
  ctx.lineTo(-15, -3);
  ctx.lineTo(-11, 2);
  ctx.lineTo(-4, 3);
  ctx.lineTo(-6, 9 + flap * 0.6);
  ctx.lineTo(3, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = DANGER;
  ctx.shadowColor = DANGER;
  ctx.shadowBlur = 8;
  fillDot(ctx, 7, -1.5, 1.8);
  ctx.beginPath();
  ctx.moveTo(12, -1.5);
  ctx.lineTo(19, 0.5);
  ctx.lineTo(12, 2);
  ctx.fill();
  ctx.restore();
}

/** Swamp water over the whole floor: creeping up while it warns, with a line showing how high it will come. */
function drawFlood(zone: DangerZone): void {
  const warning = zone.delay !== undefined && zone.delay > 0;
  const rise = warning ? 1 - (zone.delay ?? 0) / FLOOD.warn : clamp(zone.life * 2, 0, 1);
  const top = GROUND_Y - FLOOD.depth * rise;
  ctx.fillStyle = warning ? 'rgba(70,130,90,.4)' : 'rgba(60,140,95,.62)';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y + 4);
  for (let x = 0; x <= STAGE_WIDTH; x += 24) {
    ctx.lineTo(x, top + Math.sin(x * 0.03 + game.time * 3 + game.cameraX * 0.03) * 2.5);
  }
  ctx.lineTo(STAGE_WIDTH, GROUND_Y + 4);
  ctx.fill();
  ctx.strokeStyle = warning ? DANGER : 'rgba(200,255,220,.7)';
  ctx.lineWidth = 2;
  ctx.setLineDash(warning ? [10, 8] : []);
  ctx.beginPath();
  const lineY = warning ? GROUND_Y - FLOOD.depth : top;
  ctx.moveTo(0, lineY);
  ctx.lineTo(STAGE_WIDTH, lineY);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** A column of fire, wider at the top, twisting as it walks. A faint ring on the ground while it gathers. */
function drawWhirl(zone: DangerZone, x: number): void {
  const gathering = zone.delay !== undefined && zone.delay > 0;
  const grown = gathering ? 0.25 : clamp(zone.life * 2, 0, 1);
  ctx.shadowColor = '#ff7a2a';
  ctx.shadowBlur = 16;
  const rings = 11;
  for (let ring = 0; ring < rings; ring++) {
    const y = GROUND_Y - (ring / (rings - 1)) * WHIRL.height * grown;
    const twist = Math.sin(game.time * 7 + ring * 0.9) * (4 + ring);
    ctx.globalAlpha = gathering ? 0.35 : 0.6;
    ctx.fillStyle = ring % 2 ? '#ffb347' : '#ff5a1f';
    fillOval(ctx, x + twist, y, (10 + ring * 3.2) * (gathering ? 0.6 : 1), 7);
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
}

/** A bubbling green pool on the ground, or a rolling cloud of gas. Both fade as they run out. */
function drawDangerZone(zone: DangerZone): void {
  const x = zone.x - game.cameraX;
  const fade = clamp(zone.life, 0, 1) * clamp((zone.fullLife - zone.life) * 4, 0, 1);
  if (zone.kind === 'flood') return drawFlood(zone);
  if (zone.kind === 'whirl') return drawWhirl(zone, x);
  if (zone.kind === 'sap') {
    ctx.globalAlpha = fade;
    ctx.fillStyle = '#d9902a';
    ctx.shadowColor = '#d9902a';
    ctx.shadowBlur = 8;
    fillOval(ctx, x, GROUND_Y, zone.radius, 5.5);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffd98a';
    fillOval(ctx, x - zone.radius * 0.35, GROUND_Y - 1.5, zone.radius * 0.28, 1.4);
    fillOval(ctx, x + zone.radius * 0.3, GROUND_Y - 0.5, zone.radius * 0.16, 1.1);
    ctx.globalAlpha = 1;
    return;
  }
  if (zone.kind === 'acid') {
    ctx.globalAlpha = fade;
    ctx.fillStyle = '#9dff4a';
    ctx.shadowColor = '#9dff4a';
    ctx.shadowBlur = 14;
    fillOval(ctx, x, GROUND_Y, zone.radius, 5);
    ctx.shadowBlur = 0;
    for (let i = 0; i < 4; i++) {
      const rise = (game.time * 1.3 + hash(zone.x + i)) % 1;
      fillDot(
        ctx,
        x + (hash(zone.x + i * 3) - 0.5) * zone.radius * 1.5,
        GROUND_Y - 4 - rise * 16,
        2.6 * (1 - rise),
      );
    }
  } else {
    ctx.fillStyle = '#a8c43a';
    for (let i = 0; i < 4; i++) {
      ctx.globalAlpha = fade * 0.16;
      const wobble = game.time * 1.2 + i * 1.7 + zone.fullLife;
      fillOval(
        ctx,
        x + Math.cos(wobble) * zone.radius * 0.22,
        zone.y + Math.sin(wobble * 1.3) * zone.radius * 0.16,
        zone.radius * (0.75 + 0.1 * i),
        zone.radius * (0.6 + 0.08 * i),
      );
    }
  }
  ctx.globalAlpha = 1;
}

// ---------- danger on and above the ground ----------
function drawHazard(hazard: Hazard): void {
  const x = hazard.x - game.cameraX;
  if (hazard.delay > 0) {
    ctx.strokeStyle = `rgba(255,80,60,${clamp(1 - hazard.delay, 0.15, 0.9)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, GROUND_Y + 1, 20, 4, 0, 0, 7);
    ctx.stroke();
  } else if (hazard.type === 'root' && hazard.look === 'tendril') {
    drawTendril(x, GROUND_Y, 84 * Math.min(1, hazard.life * 5), 11, hazard.x);
  } else if (hazard.type === 'root') {
    drawSpike(x, hazard.life, hazard.icy ? '#b5e2f7' : '#8a6a4c');
  } else if (hazard.icy) {
    drawIcicle(x, hazard.y);
  } else {
    drawCone(x, hazard.y);
  }
}

/** A fat writhing tendril standing up out of the ground, with a glowing tip. */
export function drawTendril(x: number, footY: number, height: number, width: number, seed: number): void {
  if (height < 2) return;
  const steps = 8;
  const sway = (along: number): number => Math.sin(game.time * 5 + seed + along * 4) * 13 * along;
  ctx.lineCap = 'round';
  for (let step = 0; step < steps; step++) {
    const from = step / steps;
    const to = (step + 1) / steps;
    ctx.strokeStyle = step % 2 ? '#a05ae0' : '#8a45cc';
    ctx.lineWidth = width * (1 - from * 0.75);
    ctx.beginPath();
    ctx.moveTo(x + sway(from), footY - height * from);
    ctx.lineTo(x + sway(to), footY - height * to);
    ctx.stroke();
  }
  ctx.fillStyle = '#7dffb0';
  ctx.shadowColor = '#7dffb0';
  ctx.shadowBlur = 10;
  fillDot(ctx, x + sway(1), footY - height, width * 0.3);
  ctx.shadowBlur = 0;
}

function drawSpike(x: number, life: number, color: string): void {
  const top = GROUND_Y - 82 * Math.min(1, life * 6);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - 15, GROUND_Y + 3);
  ctx.quadraticCurveTo(x - 7, GROUND_Y - 34, x + 5, top);
  ctx.quadraticCurveTo(x + 9, GROUND_Y - 30, x + 15, GROUND_Y + 3);
  ctx.fill();
}

function drawIcicle(x: number, y: number): void {
  const half = (color: string, left: number): void => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x + left, y - 22);
    ctx.lineTo(x + 9, y - 22);
    ctx.lineTo(x, y + 24);
    ctx.fill();
  };
  half('#c8ecff', -9);
  half('#7fb9d8', 1); // shaded side
}

function drawCone(x: number, y: number): void {
  ctx.fillStyle = '#a8734a';
  fillOval(ctx, x, y, 9, 15);
  ctx.strokeStyle = '#4a2c1a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = -8; i <= 8; i += 5) {
    ctx.moveTo(x - 8, y + i - 3);
    ctx.lineTo(x, y + i + 2);
    ctx.lineTo(x + 8, y + i - 3);
  }
  ctx.stroke();
}

/** Where the Redwood's foot will land: a beam, and a ring that closes on the spot as the foot comes down. */
function drawFootWarning(foot: RootFoot): void {
  const x = foot.to - game.cameraX;
  const elapsed = WALK.warn - foot.wait + foot.progress * WALK.swing;
  const k = clamp(elapsed / (WALK.warn + WALK.swing), 0, 1);
  const blink = 0.75 + 0.25 * Math.sin(game.time * 26);
  const beam = ctx.createLinearGradient(0, GROUND_Y - 190, 0, GROUND_Y);
  beam.addColorStop(0, 'rgba(255,60,40,0)');
  beam.addColorStop(1, `rgba(255,60,40,${(0.4 + k * 0.45) * blink})`);
  ctx.fillStyle = beam;
  ctx.fillRect(x - 27, GROUND_Y - 190, 54, 190);
  ctx.fillStyle = `rgba(255,70,45,${(0.7 + k * 0.3) * blink})`;
  fillOval(ctx, x, GROUND_Y + 2, 29, 8);
  ctx.strokeStyle = DANGER;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(x, GROUND_Y + 2, 29 + (1 - k) * 46, 8 + (1 - k) * 11, 0, 0, 7);
  ctx.stroke();
}

/** The ground and every ledge above the strip: they all burn. */
function drawScorchZone(zone: ScorchZone): void {
  const left = zone.x - game.cameraX;
  drawScorchedSurface(zone, left, left + zone.w, GROUND_Y);
  for (const ledge of game.ledges) {
    if (ledge.x + ledge.w <= zone.x || ledge.x >= zone.x + zone.w) continue;
    const ledgeLeft = Math.max(ledge.x, zone.x) - game.cameraX;
    const ledgeRight = Math.min(ledge.x + ledge.w, zone.x + zone.w) - game.cameraX;
    drawScorchedSurface(zone, ledgeLeft, ledgeRight, ledge.y);
  }
}

function drawScorchedSurface(zone: ScorchZone, left: number, right: number, y: number): void {
  if (right < -20 || left > STAGE_WIDTH + 20) return;
  const width = right - left;
  if (zone.delay > 0) {
    // It heats up first, throwing sparks.
    const heat = 1 - zone.delay / SCORCH.warn;
    const alpha = 0.25 + heat * 0.4 + 0.12 * Math.sin(game.time * 22);
    ctx.fillStyle = `rgba(255,${60 + heat * 70},30,${alpha})`;
    ctx.fillRect(left, y - 2, width, 7);
    for (let i = 0; i < width / 22; i++) {
      const rise = (game.time * (0.7 + hash(i + zone.x)) + hash(i)) % 1;
      ctx.fillRect(left + i * 22 + hash(i + 4) * 18, y - rise * 55 * heat, 2, 5);
    }
    if (zone.flee && y === GROUND_Y) drawFleeArrows(zone.flee, left, right);
    return;
  }
  const fade = Math.min(1, zone.life * 2, (SCORCH.burn - zone.life) * 5);
  const count = Math.ceil(width / 23);
  for (let i = 0; i < count; i++) {
    drawFlame(left + ((i + 0.5) * width) / count, y + 3, 17, (26 + hash(i + zone.x) * 20) * fade, i * 2.1);
  }
}

/** Arrows streaming toward the strip that stays safe. */
function drawFleeArrows(direction: number, left: number, right: number): void {
  ctx.strokeStyle = '#ffe9b0';
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const along = (i / 6 + game.time * 0.9) % 1;
    const x = direction > 0 ? left + along * (right - left) : right - along * (right - left);
    ctx.moveTo(x - direction * 8, GROUND_Y - 112);
    ctx.lineTo(x + direction * 5, GROUND_Y - 100);
    ctx.lineTo(x - direction * 8, GROUND_Y - 88);
  }
  ctx.stroke();
}

function drawGroundFires(): void {
  ctx.fillStyle = '#ff8a3a';
  ctx.beginPath();
  for (const fire of game.fires) {
    for (let i = -1; i <= 1; i++) {
      const x = fire.x - game.cameraX + i * 11;
      const height = (17 + 9 * Math.sin(game.time * 14 + i * 2 + fire.x)) * Math.min(1, fire.life * 2);
      ctx.moveTo(x - 6, GROUND_Y + 2);
      ctx.quadraticCurveTo(x - 3, GROUND_Y - height * 0.5, x, GROUND_Y - height);
      ctx.quadraticCurveTo(x + 4, GROUND_Y - height * 0.4, x + 6, GROUND_Y + 2);
    }
  }
  ctx.fill();
}

/** Roots breaking the surface, the tallest in front. */
function drawShockwaves(): void {
  ctx.strokeStyle = '#a3644c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (const wave of game.shockwaves) {
    if (wave.wait > 0) continue;
    for (let i = 0; i < 4; i++) {
      const x = wave.x - game.cameraX - wave.direction * i * 10;
      const height = (30 - i * 6) * (0.8 + 0.3 * Math.sin(game.time * 30 + i));
      ctx.moveTo(x, GROUND_Y + 2);
      ctx.lineTo(x + wave.direction * 7, GROUND_Y - height);
    }
  }
  ctx.stroke();
}
