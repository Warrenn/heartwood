/** Starting runs and moving between screens. */
import { sound } from './core/audio';
import { clamp } from './core/math';
import { LEVELS } from './data/levels';
import { BOSS } from './data/trees';
import { PLAYER, SHIELD } from './data/tuning';
import { TITLE_CARD_TIME } from './sim/progress';
import { buildWeapons } from './sim/weapons';
import { generateWorld } from './sim/world';
import { createGame, emptyTally, game, setGame } from './state';

/** Opening index.html#2, #3 or #4 starts there. Anything else means the first level. */
const levelFromAddress = (): number => (Number.parseInt(location.hash.slice(1), 10) || 1) - 1;

/** Begin a new run. Starting past the first level is practice: you get a typical kit, and records are left alone. */
export function startRun(requestedLevel = levelFromAddress()): void {
  const levelIndex = clamp(requestedLevel, 0, LEVELS.length - 1);
  setGame(createGame(levelIndex));
  game.mode = 'play';
  game.titleCardTime = TITLE_CARD_TIME;
  if (levelIndex > 0) equipForPractice(levelIndex);
  generateWorld();
}

/** Roughly what a player would have by now, including the anger that comes with it. */
function equipForPractice(levelIndex: number): void {
  const { player, upgrades } = game;
  game.practice = true;
  player.maxHp = PLAYER.hp + BOSS.heartHealth * levelIndex;
  player.hp = player.maxHp;
  game.shield = SHIELD.hits;
  upgrades.rapid = 2 * levelIndex;
  upgrades.damage = 2 * levelIndex;
  upgrades.spread = levelIndex;
  upgrades.pierce = levelIndex - 1;
  upgrades.swift = levelIndex - 1;
  game.embersCollected = levelIndex - 1;
  game.weaponLevels.rifle = 1 + upgrades.damage;
  game.weaponLevels.saw = game.weaponLevels.rifle;
  game.weapon = 'rifle';
  buildWeapons({ announce: false });
  game.kills = emptyTally({
    sapling: 12 * levelIndex,
    pine: 2 * levelIndex,
    oak: 2 * levelIndex,
    birch: levelIndex,
    willow: levelIndex - 1,
    palm: levelIndex - 1,
  });
  game.anger = { ...game.kills, sapling: 2 * levelIndex };
}

/** A click, Space, Enter or R: begin, begin again, or unpause, depending on the screen. */
export function advance(): void {
  sound.start();
  const hasEnded = game.mode === 'dead' || game.mode === 'won';
  if (game.mode === 'title' || (hasEnded && game.endTime > 1.2)) startRun();
  else if (game.mode === 'pause') game.mode = 'play';
}

export function togglePause(): void {
  if (game.mode === 'play') game.mode = 'pause';
  else if (game.mode === 'pause') game.mode = 'play';
}
