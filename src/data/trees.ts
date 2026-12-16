/*
 * Every tree in the forest.
 *
 * SPECIES is the anger mechanic: each stat is a function of the species' anger level, which rises as you kill its kind.
 * Health compounds (1.34 per level) while your upgrades only add up, so greed always catches up with you.
 */
import type { BossKind, BossTree, HeartwoodKind, PickupKind, SpeciesKind, Tree, TreeKind } from '../types';

/** A stat that depends on the species' anger level (0 and up). */
export type AngerStat = (anger: number) => number;

/** Positions are relative to the foot of the trunk, before `scale`. */
export interface Face {
  readonly eyeY: number;
  readonly eyeGap: number;
  readonly eyeRadius: number;
  readonly mouthWidth: number;
  readonly mouthY: number;
}
interface TreeStats {
  readonly name: string;
  readonly height: number;
  /** Half the width of the part bullets can hit. */
  readonly halfWidth: number;
  readonly color: string;
  readonly scale: number;
  readonly drops: PickupKind | null;
  readonly face: Face | null;
}
export interface SpeciesStats extends TreeStats {
  readonly killsPerAnger: number;
  /** How close you can get before it wakes. */
  readonly wakeRange: number;
  readonly hp: AngerStat;
  readonly damage: AngerStat;
  readonly speed?: AngerStat;
  /** Said at anger 1, 2, and 3 or more. */
  readonly warnings: readonly [string, string, string];
}
export interface SaplingStats extends SpeciesStats {
  readonly speed: AngerStat;
}
export interface HeartwoodStats extends SpeciesStats {
  readonly face: Face;
  /** It only attacks within this distance. */
  readonly range: number;
  /** Seconds between attacks. */
  readonly interval: AngerStat;
  /** It never grows before this x. */
  readonly growsFrom: number;
}
export interface PineStats extends HeartwoodStats {
  readonly needles: AngerStat;
  readonly speed: AngerStat;
}
export interface OakStats extends HeartwoodStats {
  readonly speed: AngerStat;
  /** Walking speed; 0 means it is still rooted. */
  readonly walk: AngerStat;
}
export interface BirchStats extends HeartwoodStats {
  readonly speed: AngerStat;
  readonly leapEvery: AngerStat;
  readonly blades: AngerStat;
  readonly bladeSpeed: AngerStat;
}
/** What a grabbing vine needs to know. The Drowned Mother has her own version. */
export interface VineStats {
  readonly interval: AngerStat;
  readonly speed: AngerStat;
  readonly reach: AngerStat;
  readonly damage: AngerStat;
}
export interface WillowStats extends HeartwoodStats, VineStats {
  readonly speed: AngerStat;
}
export interface PalmStats extends HeartwoodStats {
  readonly nuts: AngerStat;
}
export interface AppleStats extends HeartwoodStats {
  readonly fruit: AngerStat;
  readonly roll: AngerStat;
}
/** Which stats belong to which species. Lets `SPECIES.birch.blades` exist while `SPECIES.oak.blades` is an error. */
export interface SpeciesStatsByKind {
  readonly sapling: SaplingStats;
  readonly pine: PineStats;
  readonly oak: OakStats;
  readonly birch: BirchStats;
  readonly willow: WillowStats;
  readonly palm: PalmStats;
  readonly apple: AppleStats;
}

export const SPECIES: SpeciesStatsByKind = {
  /** Asleep underground until you come close, then they run at you. */
  sapling: {
    name: 'Saplings',
    height: 48,
    halfWidth: 15,
    scale: 1,
    color: '#57483a',
    face: null,
    drops: null,
    killsPerAnger: 6,
    wakeRange: 300,
    hp: (a) => 22 * 1.16 ** a,
    speed: (a) => Math.min(215, 115 + a * 14),
    damage: (a) => 10 + a,
    warnings: ['The saplings whisper.', 'The saplings are running now.', 'The saplings know your scent.'],
  },
  /** Fires fans of needles. */
  pine: {
    name: 'Pines',
    height: 195,
    halfWidth: 26,
    scale: 1,
    color: '#2b3a31',
    face: { eyeY: -57, eyeGap: 5, eyeRadius: 2.8, mouthWidth: 8, mouthY: -40 },
    drops: 'rapid',
    killsPerAnger: 1,
    wakeRange: 430,
    range: 640,
    growsFrom: 0,
    hp: (a) => 85 * 1.34 ** a,
    interval: (a) => Math.max(0.95, 2.4 - a * 0.22),
    needles: (a) => Math.min(9, 3 + Math.floor(a / 2)),
    speed: (a) => 270 + a * 22,
    damage: (a) => 9 + a * 1.5,
    warnings: ['The pines felt that.', 'The pines are sharpening.', 'Every pine is facing you.'],
  },
  /** Sends shockwaves along the ground. Angry oaks pull up their roots and walk. */
  oak: {
    name: 'Oaks',
    height: 175,
    halfWidth: 36,
    scale: 1,
    color: '#43342a',
    face: { eyeY: -66, eyeGap: 11, eyeRadius: 4, mouthWidth: 18, mouthY: -42 },
    drops: 'damage',
    killsPerAnger: 1,
    wakeRange: 270,
    range: 520,
    growsFrom: 0,
    hp: (a) => 190 * 1.34 ** a,
    interval: (a) => Math.max(1.2, 2.7 - a * 0.22),
    speed: (a) => 230 + a * 22,
    walk: (a) => (a < 2 ? 0 : Math.min(60, 14 + a * 7)),
    damage: (a) => 22 + a * 2,
    warnings: ['The oaks groan.', 'The oaks have pulled up their roots.', 'The oaks will not stop walking.'],
  },
  /** Keeps its distance, leaps over shots, throws blades that come back. */
  birch: {
    name: 'Birches',
    height: 168,
    halfWidth: 19,
    scale: 1,
    color: '#8f918a',
    face: { eyeY: -64, eyeGap: 4.2, eyeRadius: 2.6, mouthWidth: 6, mouthY: -47 },
    drops: 'spread',
    killsPerAnger: 1,
    wakeRange: 380,
    range: 560,
    growsFrom: 2000,
    hp: (a) => 75 * 1.34 ** a,
    interval: (a) => Math.max(1.3, 3 - a * 0.22),
    speed: (a) => 130 + a * 10,
    leapEvery: (a) => Math.max(0.8, 1.9 - a * 0.13),
    blades: (a) => Math.min(3, 1 + Math.floor(a / 3)),
    bladeSpeed: (a) => 420 + a * 18,
    damage: (a) => 12 + a * 1.5,
    warnings: ['The birches are peeling.', 'The birches have learned your aim.', 'The birches are circling.'],
  },
  /** Grabs you and reels you in. */
  willow: {
    name: 'Willows',
    height: 180,
    halfWidth: 30,
    scale: 1,
    color: '#39402f',
    face: { eyeY: -64, eyeGap: 8.5, eyeRadius: 3.6, mouthWidth: 13, mouthY: -43 },
    drops: 'pierce',
    killsPerAnger: 1,
    wakeRange: 330,
    range: 340,
    growsFrom: 0,
    hp: (a) => 190 * 1.34 ** a,
    interval: (a) => Math.max(1.4, 3 - a * 0.2),
    speed: (a) => 560 + a * 30,
    reach: (a) => 350 + a * 10,
    damage: (a) => 7 + a,
    warnings: ['The willows are weeping.', 'The willows are reaching.', 'The willows want you held.'],
  },
  /** Lobs coconuts in an arc. */
  palm: {
    name: 'Palms',
    height: 192,
    halfWidth: 21,
    scale: 1,
    color: '#6a6040',
    face: { eyeY: -60, eyeGap: 5, eyeRadius: 2.9, mouthWidth: 8, mouthY: -42 },
    drops: 'swift',
    killsPerAnger: 1,
    wakeRange: 430,
    range: 600,
    growsFrom: 0,
    hp: (a) => 100 * 1.34 ** a,
    interval: (a) => Math.max(1.1, 2.6 - a * 0.2),
    nuts: (a) => Math.min(5, 2 + Math.floor(a / 2)),
    damage: (a) => 12 + a * 1.5,
    warnings: ['The palms are counting.', 'The palms have your range.', 'The palms never miss now.'],
  },
  /** Bowls apples along the ground. */
  apple: {
    name: 'Apples',
    height: 165,
    halfWidth: 32,
    scale: 1,
    color: '#5e4032',
    face: { eyeY: -58, eyeGap: 9.5, eyeRadius: 3.6, mouthWidth: 15, mouthY: -38 },
    drops: 'vigor',
    killsPerAnger: 1,
    wakeRange: 380,
    range: 600,
    growsFrom: 0,
    hp: (a) => 135 * 1.34 ** a,
    interval: (a) => Math.max(1.3, 2.9 - a * 0.2),
    fruit: (a) => Math.min(4, 1 + Math.floor((a + 1) / 2)),
    roll: (a) => 215 + a * 14,
    damage: (a) => 13 + a * 1.5,
    warnings: [
      'The apples are souring.',
      'The apples have gone to rot.',
      'The whole orchard is ripe for you.',
    ],
  },
};

export const SPECIES_KINDS = [
  'sapling',
  'pine',
  'oak',
  'birch',
  'willow',
  'palm',
  'apple',
] as const satisfies readonly SpeciesKind[];
export const HEARTWOOD_KINDS = [
  'pine',
  'oak',
  'birch',
  'willow',
  'palm',
  'apple',
] as const satisfies readonly HeartwoodKind[];

// ---------- bosses ----------
/** Each is implemented in sim/boss-attacks.ts. */
export type BossAttackKind =
  | 'roots'
  | 'cones'
  | 'needles' // the Redwood
  | 'grab'
  | 'spores'
  | 'pollen'
  | 'under'
  | 'brood' // the Drowned Mother
  | 'leap'
  | 'scorch'
  | 'fire'
  | 'embers' // the Burnt King
  | 'icicles'
  | 'snowball'
  | 'shards'
  | 'blizzard'
  | 'frost' // the Pale Pine
  | 'spines' // the Old Saguaro
  | 'starfall' // the Visitor
  | 'current' // the Old Reef
  | 'horde' // the Rotting Elm
  | 'wall' // the Stone Father
  | 'seekers' // the Old Saguaro
  | 'acid' // the Visitor
  | 'bubbles' // the Old Reef
  | 'gas' // the Rotting Elm
  | 'crows'
  | 'owl' // the Rotting Elm
  | 'monkeys' // the Redwood
  | 'fish' // the Old Reef
  | 'sap' // the Redwood
  | 'flood' // the Drowned Mother
  | 'whirl' // the Burnt King
  | 'chill' // the Pale Pine
  | 'tendrils'; // the Visitor

export interface BossStats extends TreeStats {
  readonly face: Face;
  readonly hp: number;
  /** Seconds between attacks. */
  readonly interval: number;
  /** Which tree skeleton it is drawn from. */
  readonly shape:
    | 'redwood'
    | 'willow'
    | 'oak'
    | 'pale'
    | 'birch'
    | 'monolith'
    | 'giantCactus'
    | 'giantCoral'
    | 'alienGiant';
  /** Where it stands, measured from the arena's left edge. */
  readonly arenaX: number;
  /** Attacks in order, repeating. */
  readonly attacks: readonly BossAttackKind[];
  readonly entrance: string;
}

export const BOSSES: Readonly<Record<BossKind, BossStats>> = {
  redwood: {
    name: 'The Redwood',
    shape: 'redwood',
    arenaX: 1180,
    scale: 1,
    height: 440,
    halfWidth: 62,
    hp: 2000,
    interval: 2.3,
    drops: 'heart',
    color: '#4d2b22',
    face: { eyeY: -158, eyeGap: 27, eyeRadius: 9, mouthWidth: 42, mouthY: -98 },
    attacks: ['roots', 'crows', 'monkeys', 'cones', 'sap'],
    entrance: 'Something very old opens its eyes.',
  },
  mother: {
    name: 'The Drowned Mother',
    shape: 'willow',
    arenaX: 800,
    scale: 1.95,
    height: 340,
    halfWidth: 52,
    hp: 4600,
    interval: 2.2,
    drops: 'heart',
    color: '#3d3a26',
    face: { eyeY: -64, eyeGap: 8.5, eyeRadius: 4, mouthWidth: 13, mouthY: -43 },
    attacks: ['grab', 'pollen', 'flood', 'spores', 'brood'],
    entrance: 'She has been holding the others.',
  },
  king: {
    name: 'The Burnt King',
    shape: 'oak',
    arenaX: 1050,
    scale: 1.4,
    height: 240,
    halfWidth: 46,
    hp: 12500,
    interval: 1.9,
    drops: 'heart',
    color: '#2a2220',
    face: { eyeY: -66, eyeGap: 11, eyeRadius: 4.4, mouthWidth: 18, mouthY: -42 },
    attacks: ['leap', 'scorch', 'whirl', 'fire', 'embers'],
    entrance: 'He is still burning.',
  },
  pale: {
    name: 'The Pale Pine',
    shape: 'pale',
    arenaX: 1120,
    scale: 1,
    height: 430,
    halfWidth: 40,
    hp: 17000,
    interval: 1.9,
    drops: 'heart',
    color: '#5f7688',
    face: { eyeY: -112, eyeGap: 16, eyeRadius: 7, mouthWidth: 24, mouthY: -70 },
    attacks: ['icicles', 'chill', 'snowball', 'blizzard', 'frost'],
    entrance: 'It was here before the others.',
  },
  stone: {
    name: 'The Stone Father',
    shape: 'monolith',
    arenaX: 1180,
    scale: 1,
    height: 440,
    halfWidth: 58,
    hp: 21000,
    interval: 1.9,
    drops: 'heart',
    color: '#5d626e',
    face: { eyeY: -158, eyeGap: 27, eyeRadius: 9, mouthWidth: 42, mouthY: -98 },
    attacks: ['wall', 'snowball', 'cones', 'wall'],
    entrance: 'The cave floor was never a floor.',
  },
  saguaro: {
    name: 'The Old Saguaro',
    shape: 'giantCactus',
    arenaX: 1150,
    scale: 1,
    height: 400,
    halfWidth: 44,
    hp: 25000,
    interval: 1.8,
    drops: 'heart',
    color: '#3e6a3a',
    face: { eyeY: -122, eyeGap: 20, eyeRadius: 8, mouthWidth: 30, mouthY: -74 },
    attacks: ['seekers', 'spines', 'brood', 'seekers'],
    entrance: 'It has gone a hundred years without a drink.',
  },
  visitor: {
    name: 'The Visitor',
    shape: 'alienGiant',
    arenaX: 1120,
    scale: 1,
    height: 410,
    halfWidth: 70,
    hp: 30000,
    interval: 1.7,
    drops: 'heart',
    color: '#7a3fb5',
    face: { eyeY: -222, eyeGap: 36, eyeRadius: 10, mouthWidth: 42, mouthY: -152 },
    attacks: ['acid', 'tendrils', 'starfall', 'shards'],
    entrance: 'It did not grow here.',
  },
  reef: {
    name: 'The Old Reef',
    shape: 'giantCoral',
    arenaX: 1150,
    scale: 1,
    height: 400,
    halfWidth: 54,
    hp: 34000,
    interval: 1.7,
    drops: 'heart',
    color: '#b8405a',
    face: { eyeY: -112, eyeGap: 22, eyeRadius: 8, mouthWidth: 34, mouthY: -68 },
    attacks: ['bubbles', 'fish', 'current', 'grab'],
    entrance: 'Everything that sank here is part of it now.',
  },
  elm: {
    name: 'The Rotting Elm',
    shape: 'oak',
    arenaX: 1120,
    scale: 2.1,
    height: 370,
    halfWidth: 48,
    hp: 38000,
    interval: 1.6,
    drops: 'heart',
    color: '#5f6b4a',
    face: { eyeY: -66, eyeGap: 11, eyeRadius: 4.4, mouthWidth: 18, mouthY: -42 },
    attacks: ['gas', 'owl', 'horde', 'roots'],
    entrance: 'It ate the street, and it is still hungry.',
  },
};

/** The Drowned Mother's vine: faster and longer than any willow's. */
export const MOTHER_VINE: VineStats = {
  interval: SPECIES.willow.interval,
  speed: (a) => 640 + a * 18,
  reach: () => 640,
  damage: (a) => 9 + a * 0.5,
};

/** Rules shared by all bosses. */
export const BOSS = {
  arenaWidth: 1500,
  /** Clear ground after the arena. */
  runout: 800,
  /** Below this share of health the second phase begins. */
  secondPhaseAt: 0.5,
  /** Extra health per point of anger, all species together. */
  hpPerAnger: 0.035,
  /** Projectiles bounced off the shield hurt bosses this much more. */
  bounceBonus: 2,
  /** Maximum health gained from a boss's heart. */
  heartHealth: 20,
} as const;

/** The Redwood's second phase: it walks on four roots. A landing spot is marked for `warn` + `swing` seconds. */
export const WALK = {
  /** Height of the trunk off the ground. */
  lift: 92,
  /** Seconds spent tearing itself out of the earth. */
  rise: 1.6,
  /** Resting place of each root, relative to the trunk. */
  feet: [-98, -36, 36, 98],
  /** After foot i, foot `nextFoot[i]` moves. */
  nextFoot: [2, 3, 1, 0],
  stride: 95,
  stepEvery: 0.62,
  warn: 0.5,
  swing: 0.5,
  damage: 16,
} as const;

/** The Stone Father's sliding wall. */
export const WALL = {
  speed: 150,
  width: 30,
  /** Lower than your jump, so you can go over it. */
  height: 80,
  /** Seconds the spot is marked before it bursts up. */
  warn: 0.9,
  /** Damage for being pinned against him. */
  crush: 18,
} as const;

/** Where the Visitor's stalks end, relative to its foot. Each carries an eye. */
export const VISITOR_EYES: readonly (readonly [number, number])[] = [
  [-165, -350],
  [-72, -402],
  [76, -398],
  [160, -356],
];

/**
 * The dead owl that lives in the Rotting Elm. `hole` is where it sits, relative to the Elm's foot. It dives to head
 * height in `dive` seconds and climbs away for as long again, spitting a pellet every `spit` seconds (`spitAngry` in
 * the Elm's second phase).
 */
export const OWL = {
  hole: { x: 0, y: -232 },
  dive: 1.5,
  spit: 0.42,
  spitAngry: 0.28,
  pelletSpeed: 310,
  damage: 14,
  pelletDamage: 7,
} as const;

/**
 * The fish that live in the Old Reef. `burrows` are the holes they come out of, relative to its foot. Each noses
 * out and hangs in the water, then darts in a straight line at where you are: that is the moment to move.
 */
export const FISH = {
  burrows: [
    [-62, -205],
    [48, -238],
    [-22, -305],
    [74, -172],
    [-88, -262],
    [14, -178],
    [92, -292],
  ],
  /** Seconds between one fish leaving and the next. */
  stagger: 0.32,
  /** Seconds a fish swims on after it darts. */
  dartFor: 2.1,
  dartSpeed: 400,
  damage: 10,
} as const satisfies { burrows: readonly (readonly [number, number])[] } & Record<string, unknown>;

/**
 * The monkeys that live up the Redwood. They climb down its trunk, run at you along the ground, and leap once they
 * are within `leapFrom` of you. A leap can be walked under or jumped; they give up after `life` seconds.
 */
export const MONKEY = {
  climb: 240,
  run: 225,
  leapFrom: 125,
  leapUp: 250,
  leapGravity: 950,
  life: 7,
  damage: 9,
  /** Height of its middle above the ground while it runs. */
  ride: 14,
} as const;

/** How many crows roost in the Redwood. */
export const CROWS = 6;

/** Where the Redwood's crows sit: on top of its big branches, relative to its foot. Lowest branches first. */
export function crowPerches(
  shape: readonly (readonly [number, number, number, number, number])[],
): [number, number][] {
  return shape
    .filter(([, y1, , , width]) => width === 13 && y1 < -200)
    .map(([x1, y1, x2, y2]): [number, number] => [x1 + (x2 - x1) * 0.72, y1 + (y2 - y1) * 0.72 - 9])
    .filter((_, i) => i % 2 === 0)
    .slice(0, CROWS);
}

/** The Drowned Mother's flood: how deep, how long the warning, how long it stays. */
export const FLOOD = { depth: 30, warn: 1.4, stay: 3, damage: 10 } as const;

/**
 * The Burnt King's firewhirl. It does not burn: it spins you around, flings you out the far side, and leaves you
 * too dizzy to shoot. Once it has had you it cannot catch you again for a while.
 */
export const WHIRL = { speed: 105, height: 150, radius: 30, life: 6, dizzy: 2, immunity: 5 } as const;

/** How slowly you wade through the Redwood's sap, and how long the Pale Pine's breath holds you. */
export const SAP_SPEED = 85;
export const CHILL_TIME = 1.5;

/** The Old Reef's bubbles hurt anything this close when they burst. */
export const BUBBLE = { blast: 78, damage: 16 } as const;

/** The Burnt King sets whole strips of the arena alight. */
export const SCORCH = { strips: 5, warn: 2.2, burn: 4.5, damage: 9 } as const;

// ---------- lookups ----------
const TREE_STATS: Readonly<Record<TreeKind, SpeciesStats | BossStats>> = { ...SPECIES, ...BOSSES };

/** The stats every tree has. For species- or boss-specific ones, use SPECIES[kind] or BOSSES[kind]. */
export const statsOf = (tree: Tree): TreeStats => TREE_STATS[tree.kind];
export const isBoss = (tree: Tree): tree is BossTree => tree.kind in BOSSES;

/** y of the bottom of the trunk. */
export const footY = (tree: Tree): number => tree.y - tree.lift;
