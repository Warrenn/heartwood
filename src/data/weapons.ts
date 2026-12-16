/*
 * You start with the Chainsaw alone, and your first kill drops the Rifle. Most other weapons are built by collecting heartwood. The wood is not used up, so one color can serve several purposes.
 * Every gun fires from the same supply of ammo, topped up by boxes that trees drop; the chainsaw needs none.
 * Damage per pull = weapon damage (from its level) x power. See sim/weapons.ts.
 */
import type { UpgradeKind, WeaponKind } from '../types';

/** Pickups that can build a weapon. `ember` counts fire drops. */
export type RecipeMaterial =
  Extract<UpgradeKind, 'rapid' | 'damage' | 'spread' | 'pierce' | 'swift'> | 'ember';
export interface Recipe {
  readonly material: RecipeMaterial;
  readonly count: number;
}

interface WeaponBase {
  readonly name: string;
  /** null for weapons that aren't built: the chainsaw you start with, the rifle, and any found on the way. */
  readonly recipe: Recipe | null;
  /** Found on reaching this level (0 is the first), instead of being built. */
  readonly fromLevel?: number;
  /** Damage per trigger pull, as a multiple of the level's base damage, shared between its pellets. */
  readonly power: number;
  /** Pulls per second before Rapid fire. */
  readonly rate: number;
  /** The most it will actually fire. Any Rapid fire beyond this becomes extra damage instead. */
  readonly maxRate: number;
  /** Walking speed multiplier while firing. */
  readonly moveScale: number;
  /** Sets trees alight even without fire rounds. */
  readonly ignites: boolean;
  /** Screen shake per shot. null grows with the weapon's level. */
  readonly shake: number | null;
}
export interface GunStats extends WeaponBase {
  readonly type: 'gun';
  readonly look: 'bullet' | 'beam' | 'flame' | 'gust' | 'frost' | 'vine';
  readonly pellets: number;
  /** Angle between pellets. */
  readonly pelletGap: number;
  /** Random aiming error. */
  readonly wobble: number;
  readonly speed: number;
  /** Seconds before a shot vanishes. With `speed`, this sets the range. */
  readonly life: number;
  readonly pierce: number;
  /** How hard it pushes you back. */
  readonly kick: number;
  /** Trigger pulls a full supply of ammo lasts this gun. Hungrier guns have smaller numbers. */
  readonly ammo: number;
  /** Speed it shoves trees back at. Bosses don't budge. */
  readonly knockback: number;
  /** Seconds it freezes a tree solid. Bosses don't freeze. */
  readonly freeze: number;
  /** Seconds it ties a tree to the spot: it can still attack. Bosses tear free at once. */
  readonly bind: number;
}
export interface MeleeStats extends WeaponBase {
  readonly type: 'melee';
  readonly reach: number;
}
export type WeaponStats = GunStats | MeleeStats;

const gunDefaults = {
  type: 'gun',
  look: 'bullet',
  moveScale: 1,
  ignites: false,
  pierce: 0,
  kick: 0,
  knockback: 0,
  freeze: 0,
  bind: 0,
  shake: null,
} as const;

export const WEAPONS: Readonly<Record<WeaponKind, WeaponStats>> = {
  rifle: {
    ...gunDefaults,
    name: 'Rifle',
    ammo: 60,
    recipe: null,
    power: 1,
    rate: 4,
    maxRate: 15,
    pellets: 1,
    pelletGap: 0.055,
    wobble: 0.018,
    speed: 950,
    life: 0.9,
  },
  scatter: {
    ...gunDefaults,
    name: 'Scattergun',
    ammo: 18,
    recipe: { material: 'spread', count: 2 },
    power: 5.4,
    rate: 1.4,
    maxRate: 5,
    pellets: 7,
    pelletGap: 0.1,
    wobble: 0.05,
    speed: 900,
    life: 0.3,
    kick: 110,
    shake: 7,
  },
  gatling: {
    ...gunDefaults,
    name: 'Gatling',
    ammo: 240,
    recipe: { material: 'rapid', count: 3 },
    power: 0.55,
    rate: 10,
    maxRate: 22,
    pellets: 1,
    pelletGap: 0.05,
    wobble: 0.085,
    speed: 1000,
    life: 0.75,
    moveScale: 0.55,
    shake: 2,
  },
  piercer: {
    ...gunDefaults,
    name: 'Heartpiercer',
    ammo: 12,
    recipe: { material: 'pierce', count: 2 },
    look: 'beam',
    power: 5.4,
    rate: 1,
    maxRate: 3.2,
    pellets: 1,
    pelletGap: 0.04,
    wobble: 0.002,
    speed: 1700,
    life: 0.7,
    pierce: 4,
    kick: 60,
    shake: 8,
  },
  saw: {
    type: 'melee',
    name: 'Chainsaw',
    recipe: null,
    power: 1.2,
    rate: 12,
    maxRate: 20,
    reach: 74,
    moveScale: 1,
    ignites: false,
    shake: 1.5,
  },
  flame: {
    ...gunDefaults,
    name: 'Flamethrower',
    ammo: 260,
    recipe: { material: 'ember', count: 2 },
    look: 'flame',
    power: 0.27,
    rate: 16,
    maxRate: 24,
    pellets: 1,
    pelletGap: 0.12,
    wobble: 0.13,
    speed: 520,
    life: 0.42,
    pierce: 2,
    ignites: true,
    shake: 0.8,
  },
  // A wide blast of air: little damage, but it throws back everything in front of you.
  gale: {
    ...gunDefaults,
    name: 'Gale Gun',
    ammo: 14,
    recipe: { material: 'swift', count: 2 },
    look: 'gust',
    power: 1.6,
    rate: 1.5,
    maxRate: 4,
    pellets: 5,
    pelletGap: 0.16,
    wobble: 0.03,
    speed: 620,
    life: 0.3,
    pierce: 6,
    kick: 90,
    knockback: 520,
    shake: 6,
  },
  // Found in the Burning Harvest. Barely hurts, but whatever it hits stands frozen.
  frost: {
    ...gunDefaults,
    name: 'Freeze Ray',
    recipe: null,
    fromLevel: 2,
    ammo: 12,
    look: 'frost',
    power: 0.8,
    rate: 2,
    maxRate: 4,
    pellets: 1,
    pelletGap: 0.05,
    wobble: 0.004,
    speed: 1500,
    life: 0.6,
    freeze: 5,
    shake: 3,
  },
  // Found in the Drowned Jungle. Ties a tree to the spot, though it can still attack from there.
  vine: {
    ...gunDefaults,
    name: 'Vine Gun',
    recipe: null,
    fromLevel: 1,
    ammo: 12,
    look: 'vine',
    power: 0.8,
    rate: 2,
    maxRate: 4,
    pellets: 1,
    pelletGap: 0.05,
    wobble: 0.006,
    speed: 1100,
    life: 0.6,
    bind: 6,
    shake: 2,
  },
};

/** In the order of the number keys that select them. */
export const WEAPON_KINDS = [
  'rifle',
  'scatter',
  'gatling',
  'piercer',
  'saw',
  'flame',
  'gale',
  'frost',
  'vine',
] as const satisfies readonly WeaponKind[];

export const MATERIAL_NAMES: Readonly<Record<RecipeMaterial, string>> = {
  spread: 'white',
  rapid: 'amber',
  pierce: 'violet',
  damage: 'red',
  ember: 'flame',
  swift: 'teal',
};
