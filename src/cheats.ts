/**
 * The test menu. Type "trunk" at any time, even on the title screen; after that the ` key reopens it.
 * Cheated runs count as practice, so they never touch your records.
 */
import { sound } from './core/audio';
import { releaseAllInput } from './core/input';
import { GROUND_Y, STAGE_WIDTH } from './core/stage';
import { LEVELS, currentLevel } from './data/levels';
import { AMMO, FIRE, SHIELD } from './data/tuning';
import { WEAPON_KINDS } from './data/weapons';
import { startRun } from './run';
import { cheatFlags } from './sim/combat';
import { buildWeapons } from './sim/weapons';
import { generateWorld } from './sim/world';
import { clearWorld, currentArena, emptyTally, game } from './state';
import type { GameMode } from './types';

const SECRET = 'trunk';

const menu = {
  /** The last few letters typed. */
  typed: '',
  /** Set once the secret has been typed, so ` works from then on. */
  unlocked: false,
  /** The screen to return to. */
  returnTo: 'title' as GameMode,
};

export const isCheatMenuOverTitle = (): boolean => game.mode === 'cheat' && menu.returnTo === 'title';
const isRunUnderway = (): boolean => menu.returnTo === 'play';

// ---------- commands ----------
interface CheatCommand {
  readonly code: string;
  readonly key: string;
  readonly label: () => string;
  readonly isUsable: () => boolean;
  readonly run: () => void;
  /** Go straight back to the game afterward. */
  readonly closesMenu: boolean;
}

const COMMANDS: readonly CheatCommand[] = [
  {
    code: 'KeyB',
    key: 'B',
    label: () => "Jump to this level's boss",
    isUsable: () => isRunUnderway() && !game.fight,
    run: skipToBoss,
    closesMenu: true,
  },
  {
    code: 'KeyH',
    key: 'H',
    label: () => 'Cut the boss to half health',
    isUsable: () => isRunUnderway() && game.fight !== null,
    run() {
      if (game.fight) game.fight.hp = Math.min(game.fight.hp, game.fight.maxHp / 2);
    },
    closesMenu: true,
  },
  {
    code: 'KeyG',
    key: 'G',
    label: () => `Cannot be hurt   ${cheatFlags.invincible ? '(on)' : '(off)'}`,
    isUsable: () => true,
    run() {
      cheatFlags.invincible = !cheatFlags.invincible;
    },
    closesMenu: false,
  },
  {
    code: 'KeyX',
    key: 'X',
    label: () => 'Build every weapon',
    isUsable: isRunUnderway,
    run() {
      for (const kind of WEAPON_KINDS) game.weaponLevels[kind] ||= game.weaponLevels[game.weapon] ?? 1;
    },
    closesMenu: false,
  },
  {
    code: 'KeyU',
    key: 'U',
    label: () => 'One of every upgrade, weapons up a level',
    isUsable: isRunUnderway,
    run: upgradeEverything,
    closesMenu: false,
  },
  {
    code: 'KeyF',
    key: 'F',
    label: () => 'Full health, shield, ammo and fire rounds',
    isUsable: isRunUnderway,
    run() {
      game.player.hp = game.player.maxHp;
      game.shield = SHIELD.hits;
      game.ammo = AMMO.max;
      game.fireRounds = FIRE.shots;
    },
    closesMenu: false,
  },
  {
    code: 'KeyC',
    key: 'C',
    label: () => 'Calm every species',
    isUsable: isRunUnderway,
    run() {
      game.anger = emptyTally();
      game.kills = emptyTally();
    },
    closesMenu: false,
  },
];

function upgradeEverything(): void {
  const { player, upgrades } = game;
  for (const kind of ['rapid', 'damage', 'spread', 'pierce', 'swift'] as const) upgrades[kind]++;
  for (const kind of WEAPON_KINDS) {
    const level = game.weaponLevels[kind];
    if (level) game.weaponLevels[kind] = level + 1;
  }
  player.maxHp += 10;
  player.hp = player.maxHp;
  buildWeapons({ announce: false });
}

function skipToBoss(): void {
  const { player } = game;
  if (game.arena) {
    if (!game.arena.cleared) player.x = Math.max(player.x, game.arena.x + 200);
  } else {
    // Throw away the rest of the level and build the arena right here.
    clearWorld();
    game.generatedToX = game.levelStartX + currentLevel().length;
    game.cameraX = game.generatedToX;
    generateWorld();
    player.x = currentArena().x + 200;
  }
  player.y = GROUND_Y;
  player.vx = 0;
  player.vy = 0;
  player.grab = null;
  player.safeX = player.x;
  game.furthestX = Math.max(game.furthestX, player.x);
  game.cameraX = player.x - STAGE_WIDTH * 0.4;
}

// ---------- the menu itself ----------
/** Give the menu first look at every key press. Returns true if it used the key. */
export function handleCheatKey(event: KeyboardEvent): boolean {
  if (game.mode === 'cheat') {
    pressInMenu(event.code);
    return true;
  }
  const letter = event.key.length === 1 ? event.key.toLowerCase() : '';
  menu.typed = (menu.typed + letter).slice(-SECRET.length);
  const reopened = menu.unlocked && event.code === 'Backquote';
  if (menu.typed !== SECRET && !reopened) return false;
  openMenu();
  return true;
}

function openMenu(): void {
  const staysOnReturn = game.mode === 'title' || game.mode === 'dead' || game.mode === 'won';
  menu.typed = '';
  menu.unlocked = true;
  menu.returnTo = staysOnReturn ? game.mode : 'play';
  releaseAllInput();
  game.mode = 'cheat';
  sound.tone(220, 880, 0.3, 0.2);
}

function pressInMenu(code: string): void {
  if (code === 'Escape' || code === 'Backquote' || code === 'Enter') {
    game.mode = menu.returnTo;
    return;
  }
  const digit = /^Digit([1-9])$/.exec(code)?.[1];
  if (digit && LEVELS[Number(digit) - 1]) {
    startRun(Number(digit) - 1);
    game.practice = true;
    return;
  }
  const command = COMMANDS.find((candidate) => candidate.code === code);
  if (!command?.isUsable()) return;
  game.practice = true;
  command.run();
  if (command.closesMenu) game.mode = 'play';
}

/** What to show for each command, level selection first. */
export const cheatMenuRows = (): { key: string; label: string; usable: boolean }[] => [
  { key: `1 to ${LEVELS.length}`, label: 'Start on that level with a typical kit', usable: true },
  ...COMMANDS.map(({ key, label, isUsable }) => ({ key, label: label(), usable: isUsable() })),
];
