/** The display during play. Amounts are shown as bars and hats, never as numbers. */
import { sound } from '../core/audio';
import { clamp } from '../core/math';
import { STAGE_WIDTH, ctx } from '../core/stage';
import { currentLevel } from '../data/levels';
import { BOSSES, SPECIES } from '../data/trees';
import { AMMO, GLOW, GRAB, PLAYER, SHIELD } from '../data/tuning';
import { MATERIAL_NAMES, WEAPONS, WEAPON_KINDS } from '../data/weapons';
import { builtWeapons, collected, hasAmmo, isFavored, weaponKey } from '../sim/weapons';
import { game } from '../state';
import type { BossTree, Grab } from '../types';
import { drawText, fillOval, fillPolygon } from './brushes';
import { GUN_ART, GUN_LENGTH } from './weapons';

const CENTER_X = STAGE_WIDTH / 2;
export const COLORS = {
  empty: '#343a3c',
  red: '#d13530',
  cream: '#e6dfc6',
  title: '#d9d3bd',
  body: '#b9bbb0',
  dim: '#97998f',
  warm: '#d8a08f',
  angry: '#e2b4a2',
  blood: '#b0685c',
} as const;

export function drawHud(): void {
  const { player, fight } = game;
  drawLives(30);
  drawBlocks('Health', 51, player.hp / 10, player.maxHp / 10, player.hp < 35 ? '#ff3b40' : '#c2434b');
  let y = 51;
  if (game.shield) drawBlocks('Shield', (y += 20), game.shield, SHIELD.hits, GLOW.shield);
  drawAmmo((y += 20));
  drawWeaponSlots(y + 10);
  drawLevelProgress();
  // Said out loud, because silence gives no other sign of why.
  const { silence } = sound;
  if (silence) {
    const note = silence === 'muted' ? 'Sound off: press M' : 'No sound yet: click the game';
    drawText(note, STAGE_WIDTH - 20, 27, 13, COLORS.dim, 'right');
  }
  if (fight) drawBossBar(fight);
  if (game.titleCardTime > 0 && !fight && game.mode !== 'cheat') drawTitleCard();
  if (player.grab && game.mode === 'play') drawStruggle(player.grab);
  if (game.messageTime > 0) {
    ctx.globalAlpha = clamp(game.messageTime, 0, 1);
    drawText(game.message, CENTER_X, 130, 25, COLORS.warm, 'center');
    ctx.globalAlpha = 1;
  }
}

// ---------- bars ----------
interface PipRow {
  readonly count: number;
  readonly color: string;
  readonly width?: number;
  readonly height?: number;
}

/** A row of small bars. Once full it starts again from the left in a paler shade, so there is no ceiling. */
function drawPips(x: number, y: number, value: number, row: PipRow): void {
  const { count, color, width = 9, height = 8 } = row;
  const lap = Math.max(0, Math.ceil(value / count) - 1);
  const inThisLap = value - lap * count;
  for (let i = 0; i < count; i++) {
    const pipX = x + i * (width + 2);
    const top = y - height - 1;
    const filled = width * clamp(inThisLap - i, 0, 1);
    ctx.fillStyle = lap ? color : COLORS.empty;
    ctx.fillRect(pipX, top, width, height);
    ctx.fillStyle = color;
    ctx.fillRect(pipX, top, filled, height);
    if (!lap || inThisLap <= i) continue;
    ctx.fillStyle = `rgba(255,255,255,${Math.min(0.85, 0.35 + lap * 0.2)})`;
    ctx.fillRect(pipX, top, filled, height);
  }
}

/** A labeled row of larger blocks. `value` is in blocks; a fraction part-fills the last one. */
function drawBlocks(label: string, y: number, value: number, count: number, color: string): void {
  drawText(label, 20, y, 15, color);
  const step = Math.min(20, 280 / count); // long rows squeeze to stay clear of the middle
  const width = step - 4;
  for (let i = 0; i < count; i++) {
    const x = 70 + i * step;
    ctx.fillStyle = COLORS.empty;
    ctx.fillRect(x, y - 10, width, 8);
    ctx.fillStyle = color;
    ctx.fillRect(x, y - 10, width * clamp(value - i, 0, 1), 8);
  }
}

// ---------- top left ----------
/** One hat per life. A lost one floats away. */
function drawLives(y: number): void {
  drawText('Lives', 20, y, 15, '#d9c9a0');
  for (let i = 0; i < PLAYER.lives; i++) {
    const isLeft = i < game.lives;
    const isLeaving = i === game.lives && game.lifeLostTime > 0;
    const x = 81 + i * 29;
    const hatY = y - 3 - (isLeaving ? (1.2 - game.lifeLostTime) * 22 : 0);
    ctx.globalAlpha = isLeaving ? clamp(game.lifeLostTime, 0, 1) : 1;
    ctx.fillStyle = isLeft || isLeaving ? '#e6d3a3' : COLORS.empty;
    ctx.fillRect(x - 11, hatY - 1, 22, 3.5);
    ctx.fillRect(x - 6, hatY - 10, 12, 10);
    if (isLeft || isLeaving) {
      ctx.fillStyle = '#8d1f22';
      ctx.fillRect(x - 6, hatY - 4, 12, 2.5);
    }
    ctx.globalAlpha = 1;
  }
}

/** One box per weapon you own, showing its picture and the key that selects it. The one in hand is lit; empty guns are faint. */
function drawWeaponSlots(top: number): void {
  const width = 32;
  const height = 26;
  builtWeapons().forEach((kind, i) => {
    const inHand = kind === game.weapon;
    const left = 20 + i * (width + 4);
    ctx.fillStyle = inHand ? 'rgba(230,223,198,.16)' : 'rgba(0,0,0,.4)';
    ctx.fillRect(left, top, width, height);
    ctx.strokeStyle = inHand ? COLORS.cream : '#4a4f51';
    ctx.lineWidth = inHand ? 2 : 1;
    ctx.strokeRect(left, top, width, height);
    // The picture, shrunk if the gun is too long for the box.
    const scale = Math.min(1, 26 / GUN_LENGTH[kind]);
    ctx.save();
    ctx.globalAlpha = !hasAmmo(kind) ? 0.25 : inHand ? 1 : 0.75;
    ctx.translate(left + 3 + (26 - GUN_LENGTH[kind] * scale) / 2, top + 17);
    ctx.scale(scale, scale);
    GUN_ART[kind]();
    ctx.restore();
    drawText(String(weaponKey(kind)), left + 3, top + 10, 10, inHand ? COLORS.cream : COLORS.dim);
    // A red corner marks the weapon that does extra damage in this level.
    if (isFavored(kind)) {
      ctx.fillStyle = GLOW.damage;
      fillPolygon(ctx, [
        [left + width - 9, top],
        [left + width, top],
        [left + width, top + 9],
      ]);
    }
  });
}

/** The one supply of ammo every gun fires from. The part that is alight shows orange and is fired first. */
function drawAmmo(y: number): void {
  const blocks = 10;
  const total = (game.ammo / AMMO.max) * blocks;
  const plain = ((game.ammo - game.fireRounds) / AMMO.max) * blocks;
  drawBlocks('Ammo', y, total, blocks, GLOW.ember);
  // Paint the part that isn't burning over the left of the row, leaving the burning part showing on the right.
  for (let i = 0; i < blocks; i++) {
    ctx.fillStyle = COLORS.cream;
    ctx.fillRect(70 + i * 20, y - 10, 16 * clamp(plain - i, 0, 1), 8);
  }
  if (!game.fireRounds) drawText('Ammo', 20, y, 15, COLORS.cream);
}

// ---------- top middle ----------
// ---------- top middle and right ----------
/** How far to the boss. The eyes at the end open when you reach it, and go dark when it falls. */
function drawLevelProgress(): void {
  const level = currentLevel();
  const left = CENTER_X - 90;
  const progress = clamp((game.player.x - game.levelStartX - 400) / level.length, 0, 1);
  drawText(level.name, CENTER_X, 30, 16, '#b9b7a8', 'center');
  ctx.fillStyle = COLORS.empty;
  ctx.fillRect(left, 39, 180, 6);
  ctx.fillStyle = '#b9b7a8';
  ctx.fillRect(left, 39, 180 * progress, 6);
  ctx.fillStyle = game.arena?.cleared ? '#4a5052' : '#e8453f';
  for (const eye of [0, 11]) fillOval(ctx, left + 194 + eye, 42, 4, game.fight ? 3.4 : 1.6);
}

// ---------- middle ----------
function drawBossBar(boss: BossTree): void {
  const { name } = BOSSES[boss.kind];
  const grudge = boss.secondPhase && boss.grudge;
  const title = grudge ? `${name}, with the ${SPECIES[grudge].name.toLowerCase()}' grudge` : name;
  drawText(title, CENTER_X, 497, 18, COLORS.angry, 'center');
  const count = 24;
  const left = CENTER_X - count * 10;
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = COLORS.empty;
    ctx.fillRect(left + i * 20, 508, 16, 9);
    ctx.fillStyle = COLORS.red;
    ctx.fillRect(left + i * 20, 508, 16 * clamp((boss.hp / boss.maxHp) * count - i, 0, 1), 9);
  }
}

function drawTitleCard(): void {
  const { numeral, name } = currentLevel();
  ctx.globalAlpha = clamp(game.titleCardTime, 0, 1);
  drawText(numeral, CENTER_X, 190, 26, COLORS.blood, 'center');
  drawText(name, CENTER_X, 240, 48, COLORS.title, 'center');
  ctx.globalAlpha = 1;
}

function drawStruggle(grab: Grab): void {
  const { player } = game;
  const x = clamp(player.x - game.cameraX, 140, STAGE_WIDTH - 140);
  drawText('Tap jump to tear free', x, player.y - 90, 19, COLORS.cream, 'center');
  const pips = { count: GRAB.struggles, color: GLOW.heal, width: 22, height: 8 };
  drawPips(x - GRAB.struggles * 12 + 1, player.y - 72, grab.struggles, pips);
}

// ---------- shown while paused ----------
/** Every weapon you have or can build: its level if you have it, or how much of which heartwood it still needs. */
export function drawRecipes(top: number): void {
  WEAPON_KINDS.filter((kind) => WEAPONS[kind].recipe || game.weaponLevels[kind]).forEach((kind, i) => {
    const { name, recipe } = WEAPONS[kind];
    const level = game.weaponLevels[kind];
    const y = top + i * 24;
    drawText(`${weaponKey(kind) || '·'}  ${name}`, CENTER_X - 150, y, 17, level ? COLORS.cream : COLORS.dim);
    if (level) {
      drawPips(CENTER_X + 10, y, level, { count: 10, color: GLOW.damage, width: 12, height: 10 });
    } else if (recipe) {
      const { material, count } = recipe;
      const have = Math.min(count, collected(material));
      drawPips(CENTER_X + 10, y, have, { count, color: GLOW[material], width: 26, height: 10 });
      drawText(`needs ${MATERIAL_NAMES[material]}`, CENTER_X + 108, y, 15, GLOW[material]);
    }
  });
}
