/*
 * The vocabulary of the game. Start here: if you know these types, the rest of the code reads easily.
 *
 * Units, everywhere: positions in pixels, speeds in pixels per second, times in SECONDS, angles in radians.
 * Fields named `life` count down and the thing is removed at 0. Fields named `...Timer` / `cooldown` count down to an event.
 */
import type { Direction } from './core/math';

// ---------- names ----------
/** Trees that carry glowing heartwood, i.e. every species except saplings. */
export type HeartwoodKind = 'pine' | 'oak' | 'birch' | 'willow' | 'palm' | 'apple';
/** Every ordinary tree. Each species has its own anger level. */
export type SpeciesKind = 'sapling' | HeartwoodKind;
export type BossKind =
  'redwood' | 'mother' | 'king' | 'pale' | 'stone' | 'saguaro' | 'visitor' | 'reef' | 'elm';
export type TreeKind = SpeciesKind | BossKind;

export type WeaponKind =
  'rifle' | 'scatter' | 'gatling' | 'piercer' | 'saw' | 'flame' | 'gale' | 'frost' | 'vine';

/** Permanent upgrades, one per heartwood color. `damage` also levels the held weapon. */
export type UpgradeKind = 'rapid' | 'damage' | 'spread' | 'pierce' | 'swift' | 'vigor';
/** Everything that can be picked up. `ember` is fire rounds, `heart` is dropped by bosses, `rifle` by your first kill. */
export type PickupKind = UpgradeKind | 'ember' | 'heal' | 'shield' | 'heart' | 'ammo' | 'rifle';

/** One number per species. Used for kill counts and anger levels. */
export type SpeciesTally = Record<SpeciesKind, number>;

/**
 * title -> play -> dead | won -> play ...
 * `pause` and `cheat` freeze the simulation and return to where they came from.
 */
export type GameMode = 'title' | 'play' | 'pause' | 'cheat' | 'dead' | 'won';

// ---------- shapes ----------
export interface Point {
  x: number;
  y: number;
}
export interface Moving extends Point {
  vx: number;
  vy: number;
}
/** A horizontal stretch of the world, from x to x + w. */
export interface Span {
  x: number;
  w: number;
}
/** One branch: a line from (x1, y1) to (x2, y2), relative to the foot of the tree. */
export type Segment = readonly [x1: number, y1: number, x2: number, y2: number, width: number];
export type TreeShape = readonly Segment[];

// ---------- trees ----------
interface TreeBase extends Moving {
  hp: number;
  maxHp: number;
  /** Sleeping trees look like scenery and do nothing. */
  awake: boolean;
  awakeTime: number;
  /** Time to the next attack. The last 0.6 seconds are shown to the player as a warning. */
  cooldown: number;
  /** Time to the next hop or leap. */
  hopTimer: number;
  /** Above 0 while flashing red from a hit. */
  hurtFlash: number;
  grounded: boolean;
  dead: boolean;
  /** Height of the trunk's base above `y`. Only the Redwood ever lifts itself up. */
  lift: number;
  vine: Vine | null;
  /** Time left on fire. */
  burnTime: number;
  /** How long a burning neighbor has been heating this tree. */
  heat: number;
  /** Trees catch fire from a neighbor only once, or a pair would relight each other forever. */
  caughtFire: boolean;
  /** Speed at which a blast from the Gale Gun is sliding it along the ground. Fades quickly. */
  shove: number;
  /** Time left frozen solid by the Freeze Ray: it can't move or attack. */
  frozenTime: number;
  /** Time left tied down by the Vine Gun: it can't move, but it can still attack. */
  boundTime: number;
  /** Blown off the edge of a pit and on its way down. */
  falling: boolean;
  /** Called up by a boss, so killing it angers nobody. */
  summoned: boolean;
  /** Random number that makes this tree's sway and markings its own. */
  readonly seed: number;
  readonly shape: TreeShape;
  /** What the place has left on its branches (moss, scorching, snow), worked out the first time it is drawn. */
  trim: TreeShape | null;
}
export interface SpeciesTree extends TreeBase {
  readonly kind: SpeciesKind;
}
export interface BossTree extends TreeBase {
  readonly kind: BossKind;
  /** True once below half health. */
  secondPhase: boolean;
  /** The species you angered most, whose attack the boss borrows in its second phase. */
  grudge: SpeciesKind | null;
  /** Index of the last attack in its rotation; -1 before the first. */
  turn: number;
  /** In mid-air (the Burnt King). */
  leaping: boolean;
  /** Has frozen the whole arena (the Pale Pine). */
  arenaFrozen: boolean;
  /** The Redwood's legs, once it has pulled them out of the ground. */
  walk: RootWalk | null;
}
export type Tree = SpeciesTree | BossTree;

/** A willow's grabbing vine. It flies out, then either holds the player or reels back in. */
export interface Vine extends Moving {
  /** Flying outward. When false and not holding, it is on its way back. */
  extending: boolean;
  holding: boolean;
}

export interface RootWalk {
  /** Time spent rising so far; walking starts at WALK.rise. */
  riseTime: number;
  nextFoot: number;
  stepTimer: number;
  readonly feet: RootFoot[];
}
export interface RootFoot {
  x: number;
  from: number;
  to: number;
  /** 0 = just leaving the ground, 1 = planted. */
  progress: number;
  /** The landing spot is marked for this long before the foot moves. */
  wait: number;
  height: number;
}

// ---------- the player ----------
export interface Player extends Moving {
  hp: number;
  maxHp: number;
  /** Time left during which nothing can hurt the player. */
  invulnerable: number;
  grounded: boolean;
  jumping: boolean;
  /** You can still jump for a moment after walking off an edge. */
  coyoteTime: number;
  /** A jump pressed slightly early is remembered for this long. */
  jumpBuffer: number;
  /** While above 0, the player falls through ledges. */
  dropTimer: number;
  fireCooldown: number;
  /** Direction of the gun, in radians. */
  aim: number;
  walkCycle: number;
  /** Where to put the player back after falling into a pit. */
  safeX: number;
  /** Set while a willow has hold of the player. */
  grab: Grab | null;
  /** Willows can't grab again until this runs out. */
  grabImmunity: number;
  /** Seconds left reeling after the firewhirl spun you: you cannot shoot. */
  dizzyTime: number;
  /** Seconds until the firewhirl can catch you again. */
  whirlImmunity: number;
  /** Jumps made in the air since last standing on something. One is allowed. */
  airJumps: number;
  /** Seconds left frozen solid by the Pale Pine's breath: no moving, jumping or shooting. */
  frozenTime: number;
}
export interface Grab {
  readonly tree: Tree;
  time: number;
  /** The tree's health when it caught you: enough damage breaks its grip. */
  readonly startHp: number;
  struggles: number;
  squeezeTimer: number;
}

// ---------- projectiles and dangers ----------
export type EnemyShotKind =
  | 'needle'
  | 'nut'
  | 'apple'
  | 'spore'
  | 'pollen'
  | 'fire'
  | 'shard'
  | 'snowball'
  | 'seeker' // a needle that turns to follow you
  | 'acid' // leaves a pool where it lands
  | 'bubble' // drifts after you and bursts
  | 'crow' // swoops down and climbs away again
  | 'sap' // leaves a sticky pool where it lands
  | 'chill' // freezes you where you stand
  | 'owl' // swoops like a crow, spitting pellets as it goes
  | 'pellet' // what the owl spits
  | 'monkey' // climbs down the Redwood, runs at you and leaps
  | 'fish'; // noses out of the reef, then darts at you in a straight line
/** Enemy projectiles the shield can throw back. */
export type ReflectedKind = EnemyShotKind | 'blade';

export interface Bullet extends Moving {
  life: number;
  /** The `life` it started with, so flames can be drawn fading. */
  readonly fullLife: number;
  readonly damage: number;
  readonly burning: boolean;
  readonly look: 'bullet' | 'beam' | 'flame' | 'gust' | 'frost' | 'vine';
  /** Speed it shoves a tree back at. 0 for almost everything. */
  readonly knockback: number;
  /** Seconds it freezes a tree for. 0 for almost everything. */
  readonly freeze: number;
  /** Seconds it ties a tree down for. 0 for almost everything. */
  readonly bind: number;
  /** How many more trees it can pass through. */
  pierceLeft: number;
  readonly alreadyHit: Tree[];
  /** Set when this is an enemy projectile bounced off the shield. */
  readonly reflected: ReflectedKind | null;
  /** The shot ahead of this one in a chain, when white heartwood has chained them. Only for drawing. */
  readonly link?: Bullet | undefined;
}
export interface EnemyShot extends Moving {
  readonly kind: EnemyShotKind;
  life: number;
  /** null means "whatever a pine does at its current anger when this lands". */
  readonly damage: number | null;
  gravity: number;
  /** Speed it keeps while rolling along the ground; 0 if it doesn't roll. */
  readonly rollSpeed: number;
  /** 0 for anything small enough to treat as a point. Snowballs grow. */
  radius: number;
}
/** A birch's blade: flies out, slows, and returns along the same line. Its position is computed from `time`. */
export interface Blade extends Point {
  readonly startX: number;
  readonly startY: number;
  readonly dirX: number;
  readonly dirY: number;
  readonly speed: number;
  /** Time at which it turns back. */
  readonly turnTime: number;
  /** Changes sign on the way back. */
  vx: number;
  time: number;
  life: number;
}
/** Runs along the ground. Jump it. */
export interface Shockwave {
  x: number;
  readonly direction: Direction;
  readonly speed: number;
  life: number;
  /** Delay before it appears. */
  wait: number;
  /** null means "whatever an oak does at its current anger". */
  readonly damage: number | null;
}
interface HazardBase {
  readonly x: number;
  /** The spot is marked on the ground until this runs out. */
  delay: number;
  life: number;
  readonly damage: number;
  readonly icy: boolean;
  /** Roots that are something else: the Visitor's tendrils. */
  readonly look?: 'tendril';
}
/** Strikes from above or below, so the shield can't stop it. */
export type Hazard =
  (HazardBase & { readonly type: 'falling'; y: number }) | (HazardBase & { readonly type: 'root' });
/** A slab of rock the Stone Father raises behind you. It slides toward him, shoving you along; jump over it. */
export interface Wall {
  x: number;
  /** Which way it slides. */
  readonly direction: Direction;
  /** Where it stops, just short of the boss. */
  readonly stopX: number;
  /** The spot is marked on the ground until this runs out; then it bursts up. */
  delay: number;
  life: number;
}
/** Somewhere that hurts to stand in: a pool of acid on the ground, or a drifting cloud of gas. */
export interface DangerZone extends Point {
  /**
   * acid: a burning pool. gas: a drifting cloud. sap: a sticky pool that slows you. flood: water over the whole
   * floor. whirl: a column of fire that follows you.
   */
  readonly kind: 'acid' | 'gas' | 'sap' | 'flood' | 'whirl';
  /** Seconds of warning before it can hurt. */
  delay?: number;
  vx: number;
  radius: number;
  life: number;
  readonly fullLife: number;
  readonly damage: number;
}
/** A small patch of burning ground. */
export interface GroundFire {
  readonly x: number;
  life: number;
}
/** A strip of arena the Burnt King sets alight. */
export interface ScorchZone extends Span {
  delay: number;
  life: number;
  /** Which way the arrows tell the player to run, or 0 for none. */
  readonly flee: Direction | 0;
}

// ---------- terrain and scenery ----------
export type LedgeStyle =
  | 'plank'
  | 'log'
  | 'branch'
  | 'canopy'
  | 'bale'
  | 'rock' // the cave
  | 'sandstone' // the desert
  | 'hover' // space
  | 'tableCoral' // the sea
  | 'scaffold'; // the city
interface LedgeBase extends Span {
  y: number;
}
export type Ledge =
  | (LedgeBase & {
      readonly kind: 'solid';
      /** null uses the level's own look. */ readonly style: LedgeStyle | null;
    })
  | (LedgeBase & {
      readonly kind: 'mushroom';
      /** 1 right after a bounce, then falls to 0. */ squash: number;
    })
  | (LedgeBase & {
      readonly kind: 'lilyPad';
      readonly restY: number;
      /** Builds up while stood on; past 0.8 the pad sinks. */
      load: number;
      /** Above 0 while someone is on it. */
      stoodOn: number;
    });
export interface IcePatch extends Span {
  /** Time until it melts, or null if it never does. */
  meltTime: number | null;
}
export interface Pickup extends Point {
  readonly kind: PickupKind;
  vy: number;
  time: number;
  taken: boolean;
}
export interface Particle extends Moving {
  life: number;
  readonly color: string;
  readonly size: number;
}

// ---------- level flow and weather ----------
export interface Arena extends Span {
  readonly boss: BossTree;
  cleared: boolean;
  clearedTime: number;
}
export interface Wind {
  readonly direction: Direction;
  readonly duration: number;
  /** Speed it pushes the player at full strength. */
  readonly push: number;
  time: number;
}
export interface LightningBranch {
  readonly points: readonly (readonly [x: number, y: number])[];
  readonly width: number;
}
export interface Storm {
  nextStrike: number;
  /** Time since the last strike. */
  sinceStrike: number;
  x: number;
  /** Whether this flash also shows something enormous among the trees. */
  showsFigure: boolean;
  branches: LightningBranch[];
}

// ---------- everything ----------
/** The whole state of one run. Starting over means making a new one of these. */
export interface GameState {
  mode: GameMode;
  time: number;
  /** Time since the run ended. */
  endTime: number;

  // Where we are
  levelIndex: number;
  levelStartX: number;
  /** The world exists up to this x; more is made as the camera approaches. */
  generatedToX: number;
  cameraX: number;
  furthestX: number;
  arena: Arena | null;
  /** The boss, while the fight is on. */
  fight: BossTree | null;

  // The player and what they carry
  player: Player;
  lives: number;
  upgrades: Record<UpgradeKind, number>;
  /** Hits the shield can still take. */
  shield: number;
  /** How much of `ammo` is alight. The burning part is fired first. */
  fireRounds: number;
  embersCollected: number;
  weapon: WeaponKind;
  /** Weapons built so far and their levels. A missing entry means not built. */
  weaponLevels: Partial<Record<WeaponKind, number>>;
  /** The one supply every gun fires from, 0 to AMMO.max. */
  ammo: number;

  // Everything in the world
  trees: Tree[];
  bullets: Bullet[];
  enemyShots: EnemyShot[];
  blades: Blade[];
  shockwaves: Shockwave[];
  hazards: Hazard[];
  fires: GroundFire[];
  scorchZones: ScorchZone[];
  walls: Wall[];
  zones: DangerZone[];
  pickups: Pickup[];
  particles: Particle[];
  grounds: Span[];
  ledges: Ledge[];
  ice: IcePatch[];
  corn: Span[];
  scarecrows: { readonly x: number }[];

  // How the forest feels about you
  kills: SpeciesTally;
  /** The central mechanic: killing a species raises its anger, and every stat in SPECIES depends on it. */
  anger: SpeciesTally;

  // Weather
  wind: Wind | null;
  gustTimer: number;
  storm: Storm;
  /** Height of the background fire, 0 to 1. Dies down during boss fights. */
  blaze: number;

  // Screen effects and messages
  shake: number;
  /** While above 0 the world is frozen for impact. */
  hitstop: number;
  hurtFlash: number;
  muzzleFlash: number;
  heartbeatTimer: number;
  /** Time left to show the level's name. */
  titleCardTime: number;
  /** Progress of the fade between levels; 0 when not fading. */
  fadeTime: number;
  lifeLostTime: number;
  weaponSwapTimer: number;
  message: string;
  messageTime: number;

  // Records
  readonly bestX: number;
  readonly graveX: number;
  /** Practice and cheated runs never touch saved records. */
  practice: boolean;
  isRecord: boolean;
  /** One-time hints already given. */
  hints: { unguardedBack: boolean; fireSpreads: boolean };
}
