/*
 * The one run in progress. `game` is a live binding: importing modules always see the current run.
 * Only run.ts replaces it. Everything else reads and changes its fields.
 */
import { load } from './core/storage';
import { GROUND_Y } from './core/stage';
import { AMMO, PLAYER } from './data/tuning';
import { SPECIES_KINDS } from './data/trees';
import type { Arena, GameState, SpeciesKind, SpeciesTally } from './types';

/** The x at which the world begins. */
const FIRST_LEVEL_X = -400;

export const emptyTally = (given: Partial<SpeciesTally> = {}): SpeciesTally => ({
  sapling: 0,
  pine: 0,
  oak: 0,
  birch: 0,
  willow: 0,
  palm: 0,
  apple: 0,
  ...given,
});

export function createGame(levelIndex = 0): GameState {
  return {
    mode: 'title',
    time: 0,
    endTime: 0,
    levelIndex,
    levelStartX: FIRST_LEVEL_X,
    generatedToX: FIRST_LEVEL_X,
    cameraX: 0,
    furthestX: 200,
    arena: null,
    fight: null,
    player: {
      x: 200,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      hp: PLAYER.hp,
      maxHp: PLAYER.hp,
      invulnerable: 0,
      grounded: true,
      jumping: false,
      coyoteTime: 0,
      jumpBuffer: 0,
      dropTimer: 0,
      fireCooldown: 0,
      aim: 0,
      walkCycle: 0,
      safeX: 200,
      grab: null,
      grabImmunity: 0,
      frozenTime: 0,
      dizzyTime: 0,
      whirlImmunity: 0,
      airJumps: 0,
    },
    lives: PLAYER.lives,
    upgrades: { rapid: 0, damage: 0, spread: 0, pierce: 0, swift: 0, vigor: 0 },
    shield: 0,
    fireRounds: 0,
    embersCollected: 0,
    weapon: 'saw',
    weaponLevels: { saw: 1 },
    ammo: AMMO.max,
    trees: [],
    bullets: [],
    enemyShots: [],
    blades: [],
    shockwaves: [],
    hazards: [],
    fires: [],
    scorchZones: [],
    walls: [],
    zones: [],
    pickups: [],
    particles: [],
    grounds: [],
    ledges: [],
    ice: [],
    corn: [],
    scarecrows: [],
    kills: emptyTally(),
    anger: emptyTally(),
    wind: null,
    gustTimer: 7,
    storm: { nextStrike: 3.5, sinceStrike: 99, x: 0, showsFigure: false, branches: [] },
    blaze: 1,
    shake: 0,
    hitstop: 0,
    hurtFlash: 0,
    muzzleFlash: 0,
    heartbeatTimer: 0,
    titleCardTime: 0,
    fadeTime: 0,
    lifeLostTime: 0,
    weaponSwapTimer: 0,
    message: '',
    messageTime: 0,
    bestX: load('best'),
    graveX: load('grave'),
    practice: false,
    isRecord: false,
    hints: { unguardedBack: false, fireSpreads: false },
  };
}

export let game: GameState = createGame();

export function setGame(next: GameState): void {
  game = next;
}

/** Remove everything standing, flying or burning in the world. Particles are left to fade on their own. */
export function clearWorld(): void {
  game.trees = [];
  game.bullets = [];
  game.enemyShots = [];
  game.blades = [];
  game.shockwaves = [];
  game.hazards = [];
  game.fires = [];
  game.scorchZones = [];
  game.walls = [];
  game.zones = [];
  game.pickups = [];
  game.grounds = [];
  game.ledges = [];
  game.ice = [];
  game.corn = [];
  game.scarecrows = [];
}

/** The current arena. Only call during a boss fight. */
export function currentArena(): Arena {
  if (!game.arena) throw new Error('There is no arena yet.');
  return game.arena;
}

/** How angry the whole forest is. */
export const totalAnger = (): number => SPECIES_KINDS.reduce((total, kind) => total + game.anger[kind], 0);

/** The species you have angered most, or null if none. */
export function worstGrudge(): SpeciesKind | null {
  let worst: SpeciesKind | null = null;
  for (const kind of SPECIES_KINDS) {
    if (game.anger[kind] > (worst ? game.anger[worst] : 0)) worst = kind;
  }
  return worst;
}

/** Show a line of text in the middle of the screen. */
export function say(message: string): void {
  game.message = message;
  game.messageTime = 3.2;
}
