/*
 * The nine places, in order. Each has its own terrain, artwork, weather and boss.
 *
 * Terrain is made in pieces as the camera approaches. For each piece, `buildTerrain` adds features on top of the
 * ground from x to x + w, and `gapAfter` decides how wide the hole after it is (and may put something in it).
 */
import { chance, elementAt, rand } from '../core/math';
import { GROUND_Y } from '../core/stage';
import { game } from '../state';
import type { BossKind, HeartwoodKind, LedgeStyle, WeaponKind } from '../types';

export type LevelStyle =
  'forest' | 'jungle' | 'farm' | 'winter' | 'cave' | 'desert' | 'space' | 'sea' | 'city';
type TreeProp = 'pine' | 'oak' | 'palm' | 'deadtree';
type JungleProp = 'trunk' | 'fern';
type FarmProp = 'barn' | 'house' | 'silo' | 'windmill' | 'poplar' | 'haystack' | 'corn';
type CaveProp = 'stalagmite' | 'column';
type DesertProp = 'mesa' | 'saguaro';
type SpaceProp = 'spire' | 'dish';
type SeaProp = 'kelp' | 'wreck';
type CityProp = 'tower' | 'ruin' | 'lamppost';
export type PropKind =
  TreeProp | JungleProp | FarmProp | CaveProp | DesertProp | SpaceProp | SeaProp | CityProp;

/** A row of background props that scrolls slower than the world. */
export interface BackgroundLayer {
  /** Scroll speed relative to the world: 0 is fixed to the sky, 1 moves with the ground. */
  readonly parallax: number;
  readonly spacing: number;
  readonly scale: number;
  /** How far the props' feet are below the ground line. */
  readonly sink: number;
  readonly sway: number;
  readonly color: string;
  readonly props: readonly PropKind[];
  /** Color of snow lying on the trees. */
  readonly snow?: string;
  /** Color of rolling hills behind the props. */
  readonly hills?: string;
}

export interface LevelDefinition {
  readonly name: string;
  readonly numeral: string;
  readonly style: LevelStyle;
  /** Distance from the start to the arena. */
  readonly length: number;
  readonly boss: BossKind;
  /** The weapon this place is weak to. It does FAVORED_POWER times its usual damage here. */
  readonly favoredWeapon: WeaponKind;
  /** Which trees grow here. Higher numbers are more common; missing ones never appear. */
  readonly trees: Readonly<Partial<Record<HeartwoodKind, number>>>;
  readonly pitChance: number;
  readonly arenaLedgeHeight: number;
  buildTerrain(x: number, w: number): void;
  gapAfter(x: number): number;

  // Looks. Colors given as "r,g,b" have their transparency added where they are used.
  /** Opacity of the darkness over everything, 0 to 1. */
  readonly darkness: number;
  readonly darknessColor: string;
  readonly sky: readonly [top: string, middle: string, bottom: string];
  readonly skyBottomY: number;
  /** The sun or moon. null shows shafts of light through a canopy instead. */
  readonly orb: {
    readonly x: number;
    readonly y: number;
    readonly radius: number;
    readonly color: string;
  } | null;
  readonly halo: { readonly color: string; readonly radius: number; readonly alpha: number };
  readonly fog: string;
  readonly layers: readonly [far: BackgroundLayer, near: BackgroundLayer];
  /** What lies at the bottom of the pits; null is just darkness. */
  readonly pit: { readonly fill: string; readonly surface: string } | null;
  readonly weather: 'clear' | 'rain' | 'embers' | 'snow';
  /** Whether pairs of eyes watch from the dark behind the trees. */
  readonly watchers: boolean;
  readonly ledgeStyle: LedgeStyle;
}

function addLedge(x: number, y: number, w: number, style: LedgeStyle | null = null): void {
  game.ledges.push({ kind: 'solid', style, x, y, w });
}

export const LEVELS: readonly LevelDefinition[] = [
  {
    name: 'The Pinewood',
    numeral: 'I',
    style: 'forest',
    length: 8000,
    boss: 'redwood',
    favoredWeapon: 'rifle',
    trees: { pine: 3, oak: 2, birch: 1.2 },
    pitChance: 0.6,
    arenaLedgeHeight: 88,
    buildTerrain(x, w) {
      if (chance(0.5)) addLedge(x + rand(90, w - 230), GROUND_Y - rand(72, 98), rand(110, 170));
    },
    gapAfter: () => rand(75, 125),
    darkness: 0.83,
    darknessColor: '2,4,7',
    sky: ['#0b1119', '#1d2a30', '#0c1113'],
    skyBottomY: 540,
    orb: { x: 735, y: 92, radius: 34, color: '#b9bda8' },
    halo: { color: '180,190,170', radius: 190, alpha: 0.22 },
    fog: 'rgba(95,120,125,.07)',
    layers: [
      {
        parallax: 0.18,
        spacing: 92,
        scale: 1.25,
        sink: 10,
        sway: 0.018,
        color: '#17222a',
        props: ['oak', 'pine', 'oak', 'pine', 'oak', 'pine', 'oak'],
      },
      {
        parallax: 0.42,
        spacing: 150,
        scale: 1.75,
        sink: 30,
        sway: 0.018,
        color: '#0f181d',
        props: ['oak', 'pine', 'oak', 'pine', 'oak', 'pine', 'oak'],
      },
    ],
    pit: null,
    weather: 'clear',
    watchers: true,
    ledgeStyle: 'plank',
  },
  {
    name: 'The Drowned Jungle',
    numeral: 'II',
    style: 'jungle',
    length: 8000,
    boss: 'mother',
    favoredWeapon: 'saw',
    trees: { palm: 3, willow: 2.6, birch: 1.2 },
    pitChance: 1,
    arenaLedgeHeight: 80,
    buildTerrain(x, w) {
      if (chance(0.5)) {
        // A mushroom that throws you up to a canopy path, over the trouble below.
        const mushroomX = x + rand(40, 110);
        game.ledges.push({ kind: 'mushroom', x: mushroomX, y: GROUND_Y - 30, w: 62, squash: 0 });
        addLedge(mushroomX + 95, GROUND_Y - 188, rand(230, Math.max(240, w - 260)), 'canopy');
      } else if (chance(0.6)) {
        addLedge(x + rand(90, w - 230), GROUND_Y - rand(74, 96), rand(110, 170));
      }
    },
    gapAfter(x) {
      // Wide water, crossed on lily pads that sink if you linger.
      const padCount = chance(0.55) ? 2 : 1;
      const space = rand(64, 92);
      const w = 78;
      const y = GROUND_Y + 5;
      for (let i = 0; i < padCount; i++) {
        game.ledges.push({
          kind: 'lilyPad',
          x: x + space + i * (w + space),
          y,
          restY: y,
          w,
          load: 0,
          stoodOn: 0,
        });
      }
      return padCount * (w + space) + space;
    },
    darkness: 0.8,
    darknessColor: '1,8,5',
    sky: ['#06150f', '#1d4a35', '#2f5c3c'],
    skyBottomY: GROUND_Y + 20,
    orb: null,
    halo: { color: '120,210,140', radius: 212, alpha: 0.3 },
    fog: 'rgba(110,190,130,.09)',
    layers: [
      {
        parallax: 0.18,
        spacing: 105,
        scale: 1.3,
        sink: 10,
        sway: 0.008,
        color: '#173a2a',
        props: ['palm', 'trunk', 'palm', 'trunk', 'fern', 'trunk', 'palm'],
      },
      {
        parallax: 0.42,
        spacing: 150,
        scale: 1.75,
        sink: 30,
        sway: 0.008,
        color: '#0b2118',
        props: ['trunk', 'fern', 'trunk', 'palm', 'fern', 'trunk', 'fern'],
      },
    ],
    pit: { fill: '#0c2b26', surface: '#4fae8c' },
    weather: 'rain',
    watchers: true,
    ledgeStyle: 'branch',
  },
  {
    name: 'The Burning Harvest',
    numeral: 'III',
    style: 'farm',
    length: 8000,
    boss: 'king',
    favoredWeapon: 'frost',
    trees: { apple: 3, oak: 1.5, birch: 1.2, pine: 0.8 },
    pitChance: 0.22,
    arenaLedgeHeight: 80,
    buildTerrain(x, w) {
      if (chance(0.75)) {
        const baleX = x + rand(90, w - 250);
        addLedge(baleX, GROUND_Y - 80, 120);
        if (chance(0.4)) addLedge(baleX + 60, GROUND_Y - 160, 60);
      }
      if (chance(0.8)) game.corn.push({ x: x + rand(20, w * 0.4), w: rand(190, Math.min(400, w * 0.55)) });
      if (chance(0.45)) game.scarecrows.push({ x: x + rand(60, w - 60) });
    },
    gapAfter: () => rand(75, 115),
    darkness: 0.5,
    darknessColor: '18,6,4',
    sky: ['#2b1226', '#a4431f', '#e08a3a'],
    skyBottomY: GROUND_Y + 20,
    orb: { x: 620, y: 318, radius: 74, color: '#ffb054' },
    halo: { color: '255,150,70', radius: 358, alpha: 0.3 },
    fog: 'rgba(255,170,90,.07)',
    layers: [
      {
        parallax: 0.14,
        spacing: 215,
        scale: 0.95,
        sink: -8,
        sway: 0,
        color: '#5c2a1c',
        hills: '#7a3a20',
        props: ['barn', 'windmill', 'poplar', 'silo', 'house', 'windmill', 'poplar'],
      },
      {
        parallax: 0.4,
        spacing: 140,
        scale: 1.1,
        sink: 12,
        sway: 0.01,
        color: '#34170f',
        props: ['corn', 'corn', 'deadtree', 'corn', 'haystack', 'corn', 'corn'],
      },
    ],
    pit: { fill: '#2a120a', surface: '#8a4a24' },
    weather: 'embers',
    watchers: false, // too bright here for anything to hide
    ledgeStyle: 'bale',
  },
  {
    name: 'The Dead of Winter',
    numeral: 'IV',
    style: 'winter',
    length: 8000,
    boss: 'pale',
    favoredWeapon: 'flame',
    trees: { pine: 3, birch: 2, oak: 1.5, willow: 1 },
    pitChance: 0.6,
    arenaLedgeHeight: 80,
    buildTerrain(x, w) {
      if (chance(0.5)) addLedge(x + rand(90, w - 230), GROUND_Y - rand(72, 98), rand(110, 170));
      if (chance(0.85))
        game.ice.push({ x: x + rand(50, w * 0.4), w: Math.min(rand(220, 380), w * 0.55), meltTime: null });
    },
    gapAfter: () => rand(75, 125),
    darkness: 0.68,
    darknessColor: '4,8,16',
    sky: ['#0a1424', '#33465c', '#5d7183'],
    skyBottomY: GROUND_Y + 20,
    orb: { x: 735, y: 92, radius: 34, color: '#dfe8ea' },
    halo: { color: '190,215,235', radius: 278, alpha: 0.3 },
    fog: 'rgba(190,215,235,.08)',
    layers: [
      {
        parallax: 0.18,
        spacing: 88,
        scale: 1.2,
        sink: 8,
        sway: 0.01,
        color: '#2c3e50',
        snow: '#4d6276',
        props: ['pine', 'pine', 'oak', 'pine', 'pine', 'pine', 'oak'],
      },
      {
        parallax: 0.42,
        spacing: 165,
        scale: 1.75,
        sink: 30,
        sway: 0.01,
        color: '#15212d',
        snow: '#536a7e',
        props: ['pine', 'pine', 'pine', 'oak', 'pine', 'pine', 'pine'],
      },
    ],
    pit: { fill: '#0c1a28', surface: '#86b4cc' },
    weather: 'snow',
    watchers: true,
    ledgeStyle: 'log',
  },
  {
    name: 'The Hollow Deep',
    numeral: 'V',
    style: 'cave',
    length: 8000,
    boss: 'stone',
    favoredWeapon: 'piercer',
    trees: { oak: 3, pine: 2, willow: 1.5 },
    pitChance: 0.75,
    arenaLedgeHeight: 84,
    buildTerrain(x, w) {
      // Shelves of rock, sometimes stacked like steps.
      if (chance(0.65)) {
        const shelfX = x + rand(90, w - 250);
        addLedge(shelfX, GROUND_Y - rand(70, 92), rand(110, 160));
        if (chance(0.45)) addLedge(shelfX + 90, GROUND_Y - 165, rand(90, 130));
      }
    },
    gapAfter: () => rand(80, 130),
    darkness: 0.88,
    darknessColor: '2,3,6',
    sky: ['#050609', '#12141c', '#1b1d27'],
    skyBottomY: GROUND_Y + 20,
    orb: null,
    halo: { color: '120,220,230', radius: 230, alpha: 0.16 },
    fog: 'rgba(120,200,220,.05)',
    layers: [
      {
        parallax: 0.18,
        spacing: 120,
        scale: 1.2,
        sink: 10,
        sway: 0,
        color: '#161922',
        props: ['stalagmite', 'column', 'stalagmite', 'stalagmite', 'column', 'stalagmite', 'stalagmite'],
      },
      {
        parallax: 0.42,
        spacing: 190,
        scale: 1.7,
        sink: 30,
        sway: 0,
        color: '#0c0e14',
        props: ['column', 'stalagmite', 'stalagmite', 'column', 'stalagmite', 'column', 'stalagmite'],
      },
    ],
    pit: null,
    weather: 'clear',
    watchers: true,
    ledgeStyle: 'rock',
  },
  {
    name: 'The Thirsting Waste',
    numeral: 'VI',
    style: 'desert',
    length: 8000,
    boss: 'saguaro',
    favoredWeapon: 'scatter',
    trees: { pine: 3, palm: 2, birch: 1.5, apple: 1 },
    pitChance: 0.4,
    arenaLedgeHeight: 80,
    buildTerrain(x, w) {
      if (chance(0.5)) addLedge(x + rand(90, w - 230), GROUND_Y - rand(72, 96), rand(110, 170));
    },
    gapAfter: () => rand(75, 120),
    darkness: 0.42,
    darknessColor: '20,10,4',
    sky: ['#3a2a4a', '#c8743a', '#e8b76a'],
    skyBottomY: GROUND_Y + 20,
    orb: { x: 640, y: 112, radius: 46, color: '#fff0c0' },
    halo: { color: '255,220,150', radius: 330, alpha: 0.34 },
    fog: 'rgba(240,200,140,.07)',
    layers: [
      {
        parallax: 0.12,
        spacing: 330,
        scale: 1.15,
        sink: -6,
        sway: 0,
        color: '#8a4a2c',
        hills: '#a45c34',
        props: ['mesa', 'mesa', 'saguaro', 'mesa', 'saguaro', 'mesa', 'mesa'],
      },
      {
        parallax: 0.4,
        spacing: 210,
        scale: 1.2,
        sink: 14,
        sway: 0,
        color: '#4a2a1c',
        props: ['saguaro', 'deadtree', 'saguaro', 'saguaro', 'deadtree', 'saguaro', 'saguaro'],
      },
    ],
    pit: { fill: '#5a3a1c', surface: '#d0a45c' },
    weather: 'clear',
    watchers: false, // nowhere to hide in the open
    ledgeStyle: 'sandstone',
  },
  {
    name: 'The Silent Orbit',
    numeral: 'VII',
    style: 'space',
    length: 8000,
    boss: 'visitor',
    favoredWeapon: 'gatling',
    trees: { birch: 2.5, willow: 2, apple: 2, oak: 1 },
    pitChance: 0.7,
    arenaLedgeHeight: 84,
    buildTerrain(x, w) {
      // Slabs of rock hanging at different heights.
      if (chance(0.7)) addLedge(x + rand(80, w - 240), GROUND_Y - rand(70, 100), rand(100, 150));
      if (chance(0.4)) addLedge(x + rand(80, w - 200), GROUND_Y - rand(160, 185), rand(90, 120));
    },
    gapAfter: () => rand(90, 140),
    darkness: 0.72,
    darknessColor: '3,2,10',
    sky: ['#030208', '#120a26', '#241640'],
    skyBottomY: GROUND_Y + 20,
    orb: { x: 700, y: 150, radius: 92, color: '#6a4fa0' },
    halo: { color: '150,120,230', radius: 330, alpha: 0.28 },
    fog: 'rgba(150,120,230,.05)',
    layers: [
      {
        parallax: 0.16,
        spacing: 170,
        scale: 1.15,
        sink: 8,
        sway: 0,
        color: '#1c1433',
        props: ['spire', 'spire', 'dish', 'spire', 'spire', 'dish', 'spire'],
      },
      {
        parallax: 0.42,
        spacing: 230,
        scale: 1.6,
        sink: 30,
        sway: 0,
        color: '#0e0a1c',
        props: ['spire', 'dish', 'spire', 'spire', 'spire', 'dish', 'spire'],
      },
    ],
    pit: null,
    weather: 'clear',
    watchers: true,
    ledgeStyle: 'hover',
  },
  {
    name: 'The Sunken Garden',
    numeral: 'VIII',
    style: 'sea',
    length: 8000,
    boss: 'reef',
    favoredWeapon: 'gale',
    trees: { willow: 2.5, oak: 2.2, palm: 2, apple: 1.5 },
    pitChance: 0.65,
    arenaLedgeHeight: 84,
    buildTerrain(x, w) {
      if (chance(0.6)) addLedge(x + rand(90, w - 230), GROUND_Y - rand(72, 98), rand(110, 170));
      if (chance(0.35)) addLedge(x + rand(90, w - 200), GROUND_Y - rand(160, 185), rand(90, 130));
    },
    gapAfter: () => rand(85, 135),
    darkness: 0.7,
    darknessColor: '1,8,14',
    sky: ['#0b3a4a', '#0a2a3a', '#06141f'],
    skyBottomY: GROUND_Y + 20,
    orb: null,
    halo: { color: '120,220,230', radius: 300, alpha: 0.3 },
    fog: 'rgba(90,190,210,.07)',
    layers: [
      {
        parallax: 0.16,
        spacing: 150,
        scale: 1.2,
        sink: 8,
        sway: 0.02,
        color: '#0e3340',
        props: ['kelp', 'kelp', 'wreck', 'kelp', 'deadtree', 'kelp', 'kelp'],
      },
      {
        parallax: 0.42,
        spacing: 190,
        scale: 1.7,
        sink: 30,
        sway: 0.02,
        color: '#081f29',
        props: ['kelp', 'deadtree', 'kelp', 'kelp', 'deadtree', 'kelp', 'kelp'],
      },
    ],
    pit: null,
    weather: 'clear',
    watchers: true,
    ledgeStyle: 'tableCoral',
  },
  {
    name: 'The Empty City',
    numeral: 'IX',
    style: 'city',
    length: 8000,
    boss: 'elm',
    favoredWeapon: 'saw',
    trees: { oak: 3, birch: 2, pine: 2, apple: 1.5, willow: 1 },
    pitChance: 0.5,
    arenaLedgeHeight: 84,
    buildTerrain(x, w) {
      // Scaffolding, sometimes two floors of it.
      if (chance(0.7)) {
        const scaffoldX = x + rand(90, w - 250);
        addLedge(scaffoldX, GROUND_Y - 84, rand(120, 170));
        if (chance(0.5)) addLedge(scaffoldX + 20, GROUND_Y - 168, rand(100, 140));
      }
    },
    gapAfter: () => rand(75, 120),
    darkness: 0.74,
    darknessColor: '4,7,5',
    sky: ['#0c120f', '#2a3a2c', '#56603f'],
    skyBottomY: GROUND_Y + 20,
    orb: { x: 250, y: 140, radius: 30, color: '#c9cfa8' },
    halo: { color: '170,200,140', radius: 230, alpha: 0.22 },
    fog: 'rgba(150,180,120,.08)',
    layers: [
      {
        parallax: 0.14,
        spacing: 150,
        scale: 1.25,
        sink: 6,
        sway: 0,
        color: '#1b241d',
        props: ['tower', 'tower', 'ruin', 'tower', 'tower', 'ruin', 'tower'],
      },
      {
        parallax: 0.42,
        spacing: 210,
        scale: 1.6,
        sink: 28,
        sway: 0,
        color: '#0f1511',
        props: ['ruin', 'lamppost', 'tower', 'lamppost', 'ruin', 'deadtree', 'lamppost'],
      },
    ],
    pit: null,
    weather: 'rain',
    watchers: true,
    ledgeStyle: 'scaffold',
  },
];

export const currentLevel = (): LevelDefinition => elementAt(LEVELS, game.levelIndex);
export const isLastLevel = (): boolean => game.levelIndex === LEVELS.length - 1;
