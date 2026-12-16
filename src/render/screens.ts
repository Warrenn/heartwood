/** Full-screen text: title, pause, the test menu, and the end of a run. */
import { clamp } from '../core/math';
import { STAGE_HEIGHT, STAGE_WIDTH, ctx } from '../core/stage';
import { cheatMenuRows } from '../cheats';
import { LEVELS } from '../data/levels';
import { BOSS, SPECIES, SPECIES_KINDS } from '../data/trees';
import { game, worstGrudge } from '../state';
import type { SpeciesKind } from '../types';
import { drawText } from './brushes';
import { COLORS, drawRecipes } from './hud';

const CENTER_X = STAGE_WIDTH / 2;

export function drawScreens(): void {
  if (game.mode === 'play') return;
  ctx.fillStyle = backdrop();
  ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
  switch (game.mode) {
    case 'title':
      drawTitle();
      break;
    case 'pause':
      drawPause();
      break;
    case 'cheat':
      drawCheatMenu();
      break;
    case 'dead':
    case 'won':
      if (game.endTime > 1) drawEnding();
      break;
  }
}

function backdrop(): string {
  if (game.mode === 'dead' || game.mode === 'won') return `rgba(8,1,2,${clamp(game.endTime * 0.3, 0, 0.5)})`;
  return `rgba(2,3,5,${game.mode === 'title' ? 0.45 : 0.72})`;
}

function drawCentered(text: string, y: number, size: number, color: string): void {
  drawText(text, CENTER_X, y, size, color, 'center');
}

const INSTRUCTIONS = [
  'A / D to move     Space to jump     S to drop down     Mouse to aim and fire',
  'Heartwood glows:  amber fires faster,  red levels your weapon,  white chains your shots,  violet pierces,  teal quickens,  pink toughens.',
  'You start with a chainsaw. Your first kill drops a rifle, and enough heartwood of one color builds another gun.',
  'Guns run dry and trees sometimes drop ammo; the chainsaw never runs out. Switch with Tab, 1 to 9, Q and E, or the wheel. Jump again in the air for a second jump.',
  'Kill a kind of tree and the rest of its kind get worse. You can always run past.',
] as const;
const INSTRUCTION_YS = [310, 345, 370, 395, 420] as const;

function drawTitle(): void {
  drawCentered('HEARTWOOD', 190, 68, COLORS.title);
  drawCentered('The forest keeps count.', 228, 21, COLORS.blood);
  INSTRUCTIONS.forEach((line, i) => drawCentered(line, INSTRUCTION_YS[i] ?? 0, 17, COLORS.body));
  if (Math.sin(game.time * 3) > -0.6) drawCentered('Click to enter', 450, 22, COLORS.cream);
}

function drawPause(): void {
  drawCentered('Paused', 170, 46, COLORS.title);
  drawCentered('Click to continue     M to mute', 205, 18, COLORS.body);
  drawRecipes(262);
}

function drawCheatMenu(): void {
  drawCentered('Test menu', 120, 40, COLORS.title);
  cheatMenuRows().forEach(({ key, label, usable }, i) => {
    const y = 170 + i * 29;
    drawText(key, 330, y, 19, usable ? '#ffb13b' : '#5d5f5a', 'right');
    drawText(label, 352, y, 19, usable ? COLORS.cream : '#6d6f69');
  });
  drawCentered(
    "Esc to close     ` to reopen     Cheated runs don't count toward your records",
    435,
    16,
    COLORS.body,
  );
}

// ---------- the end ----------
/** Length of a level including its arena. */
const LEVEL_SPAN = (LEVELS[0]?.length ?? 0) + BOSS.arenaWidth + BOSS.runout;

function drawEnding(): void {
  const worst = worstGrudge();
  drawCentered(game.mode === 'won' ? 'The forest is quiet.' : 'You take root.', 165, 54, COLORS.title);
  const inThisLevel = clamp((game.furthestX - game.levelStartX - 400) / LEVEL_SPAN, 0, 1);
  const reached = game.mode === 'won' ? 1 : (game.levelIndex + inThisLevel) / LEVELS.length;
  const best = game.bestX / (LEVEL_SPAN * LEVELS.length);
  drawJourney(CENTER_X - 180, 188, 360, reached, game.isRecord ? 0 : best);
  drawCentered(journeyCaption(), 222, 16, COLORS.warm);
  drawKills(256, worst);
  if (worst) drawCentered(`${SPECIES[worst].name} hated you most.`, 412, 17, COLORS.body);
  drawCentered('Click to go back in', 446, 21, COLORS.cream);
}

function journeyCaption(): string {
  if (game.isRecord) return 'Your furthest yet';
  return game.bestX ? 'The pale mark is your furthest' : 'How far you got';
}

/** The whole forest, one segment per level. `reached` and `best` are 0 to 1; a `best` of 0 shows no mark. */
function drawJourney(x: number, y: number, width: number, reached: number, best: number): void {
  const segment = width / LEVELS.length;
  LEVELS.forEach((_, i) => {
    ctx.fillStyle = COLORS.empty;
    ctx.fillRect(x + i * segment, y, segment - 4, 9);
    ctx.fillStyle = COLORS.warm;
    ctx.fillRect(x + i * segment, y, (segment - 4) * clamp(reached * LEVELS.length - i, 0, 1), 9);
  });
  if (best <= 0) return;
  ctx.fillStyle = COLORS.cream;
  ctx.fillRect(x + clamp(best, 0, 1) * width - 2, y - 5, 3, 19);
}

/** How many of each you felled, relative to the most. */
function drawKills(top: number, worst: SpeciesKind | null): void {
  const most = Math.max(1, ...Object.values(game.kills));
  const barX = CENTER_X - 98;
  SPECIES_KINDS.forEach((kind, i) => {
    const y = top + i * 20;
    const isWorst = kind === worst;
    drawText(SPECIES[kind].name, CENTER_X - 110, y, 16, isWorst ? COLORS.angry : COLORS.dim, 'right');
    ctx.fillStyle = COLORS.empty;
    ctx.fillRect(barX, y - 10, 270, 9);
    ctx.fillStyle = isWorst ? COLORS.red : '#8f5a55';
    ctx.fillRect(barX, y - 10, (270 * game.kills[kind]) / most, 9);
  });
}
