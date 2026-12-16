/*
 * Numbers that decide how the game feels. Safe to change; nothing else needs to be touched.
 * Trees, bosses, weapons and levels have their own files next to this one.
 */
import type { PickupKind, ReflectedKind } from '../types';

export const PLAYER = {
  speed: 235,
  accel: 2200,
  jump: 640,
  /** The second jump, in the air, as a share of the first. */
  airJump: 0.85,
  gravity: 1700,
  hp: 100,
  lives: 3,
  /** Seconds of safety after being hurt. */
  invulnerableTime: 0.7,
  pitDamage: 25,
} as const;

export const GUN = {
  /** Shots per second, before upgrades. */
  rate: 4,
  /** Damage of a level 1 weapon. */
  damage: 12,
  /** Rapid fire stops helping here (shots per second, for the rifle). */
  maxRate: 15,
} as const;

/** What each step of an upgrade does. */
export const UPGRADE = {
  /** Fire rate multiplier per step. */
  rapid: 1.2,
  /** Damage added per weapon level. */
  damage: 5,
  /** Distance between the links of a chain of shots: the gatling packs them tight, other guns string them out. */
  chainGap: { gatling: 13, others: 38 },
  /** White heartwood adds shots up to this many: more pellets for the scattergun, a longer chain for the rest... */
  maxPellets: 7,
  /** ...but each pellet weakens as their number grows. 1 would mean no total gain at all. */
  pelletFalloff: 0.78,
} as const;
export const SWIFT = { speedPerStep: 0.07, maxSteps: 5 } as const;
export const VIGOR = { health: 10, maxSteps: 5, heal: 25 } as const;

/** Dropped by saplings. A new one restores full durability. */
export const SHIELD = {
  hits: 3,
  dropChance: 0.2,
  bounceSpeed: 560,
  /** Damage of a bounced projectile, as a multiple of your own weapon damage. */
  bounceDamage: {
    needle: 1,
    blade: 2.5,
    spore: 2,
    pollen: 1,
    seeker: 1.5,
    acid: 2,
    crow: 1.5,
    owl: 3,
    monkey: 2.5,
    fish: 2,
    pellet: 1,
    sap: 1,
    chill: 2,
    bubble: 2,
    fire: 2.5,
    nut: 2.5,
    apple: 2.5,
    shard: 1.5,
    snowball: 4,
  } satisfies Record<ReflectedKind, number>,
} as const;

/** Damage multiplier for the weapon each level is weak to (`favoredWeapon` in data/levels.ts). */
export const FAVORED_POWER = 2;

/** One supply of ammo, shared by every gun. Boxes are dropped by any tree once you own a gun. */
/** Keeping enemies from standing on top of each other: gaps when planted, and how hard walkers push apart. */
export const CROWD = { treeGap: 170, saplingGap: 75, push: 110 } as const;

export const AMMO = {
  /** A full supply. How many shots that is for each gun is its `ammo` in data/weapons.ts. */
  max: 100,
  dropChance: 0.3,
  /** How much a box gives back. */
  refill: 50,
  /** How much a fire drop adds, on top of setting ammo alight. */
  emberRefill: 25,
} as const;

export const HEAL = { amount: 14, dropChance: 0.2 } as const;

/** Fire drops, left by any tree, and how burning works. */
export const FIRE = {
  /** How much of your ammo a fire drop sets alight. */
  shots: 50,
  dropChance: 0.1,
  /** Multiplies the hit itself. */
  power: 2,
  /** Burn damage per second, as a multiple of your weapon damage. */
  burn: 1.25,
  burnTime: 4,
  /** Fire jumps between trunks closer than this... */
  spreadGap: 95,
  /** ...after heating them for this long. */
  catchTime: 0.7,
} as const;

/** Being held by a willow. */
export const GRAB = {
  /** Jump presses needed to tear free. */
  struggles: 4,
  /** Dealing this share of the tree's health also frees you. */
  breakDamage: 0.25,
  maxTime: 3.5,
  pull: 190,
  squeezeEvery: 0.85,
  immunity: 1.5,
} as const;

/** Glow colors. They double as the player's guide to what a tree is carrying. */
export const GLOW = {
  rapid: '#ffb13b',
  damage: '#ff4a3d',
  spread: '#f4f1e4',
  pierce: '#b48cff',
  heart: '#ff9d7a',
  swift: '#4fe3c1',
  vigor: '#ff6fa0',
  ember: '#ff7a1f',
  heal: '#ff4d5e',
  shield: '#8cc8f0',
  ammo: '#e6dfc6',
  rifle: '#d8c37a',
} as const satisfies Record<PickupKind, string>;
