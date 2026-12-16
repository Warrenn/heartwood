/** Every boss attack. Which boss uses which, and in what order, is set by `attacks` in data/trees.ts. */
import { sound } from '../core/audio';
import { chance, clamp, directionOf, elementAt, rand } from '../core/math';
import { GROUND_Y } from '../core/stage';
import {
  BOSSES,
  BUBBLE,
  CROWS,
  MONKEY,
  FISH,
  OWL,
  FLOOD,
  crowPerches,
  footY,
  MOTHER_VINE,
  SCORCH,
  WALL,
  WHIRL,
} from '../data/trees';
import type { BossAttackKind } from '../data/trees';
import { currentArena, game, say } from '../state';
import type { BossTree, EnemyShot, EnemyShotKind } from '../types';
import { SPRAY, spray } from './effects';
import { angleToPlayer, sendShockwave, shoot, summonSaplings, throwVine } from './species-attacks';
import { startWind } from './weather';

/** Gravity of a leaping boss. */
export const LEAP_GRAVITY = 1500;

/** A fan of `2 * reach + 1` shots, centered on the player. */
function shootFan(
  boss: BossTree,
  kind: EnemyShotKind,
  fan: { height: number; reach: number; gap: number; speed: number } & Pick<EnemyShot, 'life' | 'damage'>,
): void {
  const { height, reach, gap, speed, life, damage } = fan;
  const y = boss.y - height;
  const aim = angleToPlayer(boss.x, y);
  for (let i = -reach; i <= reach; i++) {
    const angle = aim + i * gap;
    shoot({ kind, x: boss.x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life, damage });
  }
}

export const BOSS_ATTACKS: Readonly<Record<BossAttackKind, (boss: BossTree) => void>> = {
  // ---------- the Redwood ----------
  /** Three waves to jump in rhythm. */
  roots(boss) {
    const direction = directionOf(game.player.x - boss.x, -1);
    for (let i = 0; i < 3; i++) {
      sendShockwave({
        x: boss.x + direction * 70,
        direction,
        speed: 330,
        life: 4.5,
        wait: i * 0.62,
        damage: 16,
      });
    }
    game.shake = 12;
    sound.burst(240, 0.6, 0.9);
  },

  /** Marked on the ground first. One always lands where you stood. */
  cones() {
    for (let i = 0; i < 7; i++) {
      const x = i ? game.player.x + rand(-330, 330) : game.player.x;
      game.hazards.push({
        type: 'falling',
        icy: false,
        x,
        y: -30,
        delay: 0.75 + i * 0.13,
        damage: 14,
        life: 4,
      });
    }
    sound.creak();
  },

  needles(boss) {
    shootFan(boss, 'needle', { height: 130, reach: 3, gap: 0.1, speed: 330, life: 4, damage: 11 });
    sound.burst(5200, 0.3, 0.25, 'highpass');
  },

  /** The birds that roost in it dive at where you stand, one after another, and climb away. Move, and keep moving. */
  crows(boss) {
    const { player } = game;
    const perches = crowPerches(boss.shape);
    // Birds already in the air are not on their branches to leave them.
    const flying = game.enemyShots.filter((shot) => shot.kind === 'crow').length;
    const count = Math.min(boss.secondPhase ? CROWS : 4, perches.length - flying);
    for (let i = 0; i < count; i++) {
      const [perchX, perchY] = perches[flying + i] ?? [0, -300];
      const x = boss.x + perchX;
      const y = footY(boss) + perchY;
      // Each takes a little longer than the last, so they arrive one after another, each at a spot of its own.
      const diveTime = 1.15 + i * 0.28;
      const targetX = player.x + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 70;
      const drop = GROUND_Y - 42 - y;
      // Rising all the way: fastest downward as it leaves the branch, level at the bottom of the dive, then up and out.
      const gravity = (-2 * drop) / diveTime ** 2;
      shoot({
        kind: 'crow',
        x,
        y,
        vx: (targetX - x) / diveTime,
        vy: -gravity * diveTime,
        gravity,
        radius: 9,
        life: diveTime * 2,
        damage: 10,
      });
    }
    say('Its crows leave the branches.');
    sound.tone(900, 500, 0.25, 0.2, 'sawtooth');
    sound.tone(1000, 560, 0.25, 0.2, 'sawtooth');
  },

  /** The dead owl leaves its hole, dives at you and climbs away, spitting pellets the whole way. It can be shot. */
  owl(boss) {
    if (game.enemyShots.some((shot) => shot.kind === 'owl')) return; // there is only the one
    const x = boss.x + OWL.hole.x;
    const y = footY(boss) + OWL.hole.y;
    const drop = GROUND_Y - 48 - y;
    const gravity = (-2 * drop) / OWL.dive ** 2;
    shoot({
      kind: 'owl',
      x,
      y,
      vx: (game.player.x - x) / OWL.dive,
      vy: -gravity * OWL.dive,
      gravity,
      radius: 14,
      life: OWL.dive * 2,
      damage: OWL.damage,
    });
    say('Something dead climbs out of the hole in it.');
    sound.tone(420, 300, 0.5, 0.25, 'sine');
    sound.tone(300, 210, 0.6, 0.2, 'sine');
  },

  /** Monkeys come down the trunk hand over hand, then run at you and leap. Shoot them on the way down. */
  monkeys(boss) {
    const count = boss.secondPhase ? 5 : 3;
    const trunk = BOSSES[boss.kind].halfWidth * 0.55;
    for (let i = 0; i < count; i++) {
      shoot({
        kind: 'monkey',
        x: boss.x + (i % 2 ? 1 : -1) * trunk,
        // The higher it starts, the later it arrives. A hair of extra size tells them apart.
        y: footY(boss) - 210 - i * 75,
        vx: 0,
        vy: 0,
        radius: 11 + i * 0.01,
        life: MONKEY.life + i * 0.3,
        damage: MONKEY.damage,
      });
    }
    say('Things are climbing down out of it.');
    sound.tone(1100, 1500, 0.12, 0.2, 'square');
    setTimeout(() => sound.tone(1300, 1700, 0.12, 0.2, 'square'), 140);
  },

  /** Globs of sap. Where they land, the ground holds your boots: bad news with the roots coming. */
  sap(boss) {
    const gravity = 700;
    const y = boss.y - 170;
    for (let i = 0; i < 3; i++) {
      const flightTime = 1 + i * 0.2;
      const landingX = game.player.x + (i - 1) * 135;
      const vx = (landingX - boss.x) / flightTime;
      const vy = (GROUND_Y - 10 - y) / flightTime - (gravity / 2) * flightTime;
      shoot({ kind: 'sap', x: boss.x, y, vx, vy, gravity, life: 4, damage: 8 });
    }
    sound.tone(260, 120, 0.4, 0.3);
  },

  // ---------- the Drowned Mother ----------
  /** The swamp comes up over the whole floor. Only the ledges stay dry. */
  flood(boss) {
    if (game.zones.some((zone) => zone.kind === 'flood')) return;
    const arena = currentArena();
    game.zones.push({
      kind: 'flood',
      x: arena.x + arena.w / 2,
      y: GROUND_Y,
      vx: 0,
      radius: arena.w / 2,
      delay: FLOOD.warn,
      life: FLOOD.stay,
      fullLife: FLOOD.stay,
      damage: FLOOD.damage,
    });
    say('The swamp is rising. Climb.');
    boss.cooldown = Math.max(boss.cooldown, FLOOD.warn + 1.2);
    sound.burst(300, 1.6, 0.5, 'lowpass');
  },

  grab(boss) {
    throwVine(boss, MOTHER_VINE, game.anger.willow);
  },

  /** Slow and homing: shoot them, outrun them or bounce them. */
  spores(boss) {
    for (let i = 0; i < 4; i++) {
      const offset = i - 1.5;
      const y = boss.y - 250 - (i % 2) * 30;
      shoot({ kind: 'spore', x: boss.x + offset * 50, y, vx: offset * 60, vy: -40, life: 6, damage: 13 });
    }
    sound.tone(300, 90, 0.6, 0.2);
  },

  /** A slow yellow cloud breathed out at you. It hangs in the air and sinks: get out from under it, or behind your shield. */
  pollen(boss) {
    const y = boss.y - 150;
    const aim = angleToPlayer(boss.x, y);
    const puffs = boss.secondPhase ? 15 : 10;
    for (let i = 0; i < puffs; i++) {
      const angle = aim + rand(-0.6, 0.6);
      const speed = rand(110, 270);
      shoot({
        kind: 'pollen',
        x: boss.x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        gravity: 45,
        life: rand(3.5, 5),
        damage: 11,
      });
    }
    spray(boss.x, y, 30, '#e8d24a', 240);
    sound.burst(2600, 0.7, 0.35, 'highpass');
    sound.tone(140, 60, 0.7, 0.25);
  },

  /** Roots burst up beneath you, step by step, in the direction you are running. */
  under() {
    const { player } = game;
    const direction = directionOf(player.vx);
    for (let i = 0; i < 5; i++) {
      const x = player.x + direction * i * 62;
      game.hazards.push({ type: 'root', icy: false, x, delay: 0.65 + i * 0.17, damage: 17, life: 0.4 });
    }
    sound.creak();
  },

  brood() {
    summonSaplings(3);
  },

  // ---------- the Burnt King ----------
  leap(boss) {
    const { player } = game;
    const arena = currentArena();
    const airTime = 1.2;
    const landingX = clamp(player.x + player.vx * 0.3, arena.x + 90, arena.x + arena.w - 90);
    boss.vy = -0.5 * LEAP_GRAVITY * airTime;
    boss.vx = (landingX - boss.x) / airTime;
    boss.grounded = false;
    boss.leaping = true;
    spray(boss.x, GROUND_Y, 24, SPRAY.dirt, 220);
    sound.burst(500, 0.4, 0.6);
  },

  /** A twisting column of fire that walks after you. It spins you round and stops you shooting: keep ahead of it. */
  whirl(boss) {
    if (game.zones.some((zone) => zone.kind === 'whirl')) return BOSS_ATTACKS.embers(boss);
    const direction = directionOf(game.player.x - boss.x, -1);
    game.zones.push({
      kind: 'whirl',
      x: boss.x + direction * 110,
      y: GROUND_Y,
      vx: 0,
      radius: WHIRL.radius,
      delay: 0.8,
      life: WHIRL.life,
      fullLife: WHIRL.life,
      damage: 0,
    });
    say('The fire stands up and walks.');
    sound.burst(600, 1.2, 0.5, 'bandpass');
  },

  /** Lobbed. Burns where it lands. */
  fire(boss) {
    const gravity = 700;
    const y = boss.y - 190;
    for (let i = 0; i < 4; i++) {
      const flightTime = 1 + i * 0.16;
      const landingX = game.player.x + (i - 1.2) * 75;
      const vx = (landingX - boss.x) / flightTime;
      const vy = (GROUND_Y - 20 - y) / flightTime - (gravity / 2) * flightTime;
      shoot({ kind: 'fire', x: boss.x, y, vx, vy, gravity, life: 4, damage: 15 });
    }
    sound.burst(800, 0.5, 0.5);
  },

  /** The strip you're standing in always burns, but a strip next to it never does. */
  scorch(boss) {
    const { player } = game;
    const arena = currentArena();
    const width = arena.w / SCORCH.strips;
    const strips = Array.from({ length: SCORCH.strips }, (_, i) => i);
    const mine = clamp(Math.floor((player.x - arena.x) / width), 0, SCORCH.strips - 1);
    // The safe strip is the neighbor leading away from him, if there is one on that side.
    const neighbors = [mine - 1, mine + 1].filter((strip) => strips.includes(strip));
    const awayFromBoss = player.x < boss.x ? mine - 1 : mine + 1;
    const safe = neighbors.includes(awayFromBoss) ? awayFromBoss : elementAt(neighbors, 0);
    const others = strips
      .filter((strip) => strip !== mine && strip !== safe)
      .sort(() => rand() - 0.5)
      .slice(0, boss.secondPhase ? 2 : 1);
    for (const strip of [mine, ...others]) {
      game.scorchZones.push({
        x: arena.x + strip * width,
        w: width,
        delay: SCORCH.warn,
        life: SCORCH.burn,
        flee: strip === mine ? directionOf(safe - mine) : 0,
      });
    }
    boss.cooldown = Math.max(boss.cooldown, SCORCH.warn + 0.7); // nothing else while you run
    sound.burst(500, 1.1, 0.4);
    sound.creak();
  },

  /** A flat fan, meant to be bounced. */
  embers(boss) {
    shootFan(boss, 'fire', { height: 92, reach: 2, gap: 0.13, speed: 360, life: 3, damage: 13 });
    sound.burst(1500, 0.35, 0.4);
  },

  // ---------- the Pale Pine ----------
  /** A curtain that sweeps across. Run with it, or through the gap. */
  icicles() {
    const { player } = game;
    const direction = chance(0.5) ? -1 : 1;
    const gap = 2 + Math.floor(rand(6));
    for (let i = 0; i < 10; i++) {
      if (i === gap) continue;
      const x = player.x + direction * (i * 92 - 414);
      game.hazards.push({
        type: 'falling',
        icy: true,
        x,
        y: -30,
        delay: 0.85 + i * 0.15,
        damage: 16,
        life: 4,
      });
    }
    sound.tone(1800, 700, 0.7, 0.1, 'triangle');
  },

  /** Jump it, or put your shoulder into it. */
  snowball(boss) {
    const direction = directionOf(game.player.x - boss.x, -1);
    for (let i = 0; i < (boss.secondPhase ? 2 : 1); i++) {
      const rollSpeed = 250 + i * 95;
      shoot({
        kind: 'snowball',
        x: boss.x + direction * 50,
        y: boss.y - 150,
        vx: direction * rollSpeed,
        vy: -120,
        rollSpeed,
        radius: 20,
        gravity: 1000,
        life: 7,
        damage: 20,
      });
    }
    sound.burst(300, 0.6, 0.6);
  },

  shards(boss) {
    const reach = boss.secondPhase ? 5 : 4;
    shootFan(boss, 'shard', { height: 100, reach, gap: 0.13, speed: 340, life: 3.5, damage: 13 });
    sound.burst(6000, 0.4, 0.25, 'highpass');
  },

  /** A slow, wide breath of cold. Whoever it touches is frozen where they stand: get behind your shield or out of the way. */
  chill(boss) {
    const y = boss.y - 110;
    const aim = angleToPlayer(boss.x, y);
    const puffs = boss.secondPhase ? 7 : 5;
    for (let i = 0; i < puffs; i++) {
      const angle = aim + (i - (puffs - 1) / 2) * 0.16;
      shoot({
        kind: 'chill',
        x: boss.x,
        y,
        vx: Math.cos(angle) * 200,
        vy: Math.sin(angle) * 200,
        radius: 13,
        life: 4,
        damage: 6,
      });
    }
    boss.cooldown = Math.max(boss.cooldown, 1.4);
    sound.burst(3000, 0.9, 0.3, 'highpass');
  },

  /** The ground freezes and the wind drags you toward it. */
  blizzard(boss) {
    startWind(directionOf(boss.x - game.player.x), 4.5, 120);
    game.ice.push({ x: game.player.x - 260, w: 520, meltTime: 8 });
    say('The wind wants you closer.');
    boss.cooldown = Math.max(boss.cooldown, 1.5);
  },

  // ---------- the Stone Father ----------
  /** A slab of floor stands up behind you and slides toward him. Jump it, or be carried into him. */
  wall(boss) {
    const { player } = game;
    const arena = currentArena();
    const direction = directionOf(boss.x - player.x);
    const x = clamp(player.x - direction * 250, arena.x + 30, arena.x + arena.w - 30);
    const stopX = boss.x - direction * (BOSSES[boss.kind].halfWidth + WALL.width / 2 + 6);
    game.walls.push({
      x,
      direction,
      stopX,
      delay: WALL.warn,
      life: Math.abs(stopX - x) / WALL.speed + 0.7,
    });
    say('The floor stands up behind you.');
    boss.cooldown = Math.max(boss.cooldown, 1.5);
    sound.creak();
  },

  // ---------- the Old Saguaro ----------
  /** Needles thrown up and out that bend toward you. They stop turning late, so sidestep at the last moment. */
  seekers(boss) {
    const count = boss.secondPhase ? 6 : 4;
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI / 2 + (i - (count - 1) / 2) * 0.42;
      const speed = 250 + (i % 2) * 40;
      shoot({
        kind: 'seeker',
        x: boss.x,
        y: boss.y - 300,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 4.6,
        damage: 12,
      });
    }
    sound.burst(4800, 0.4, 0.3, 'highpass');
    sound.tone(900, 1500, 0.3, 0.12, 'triangle');
  },
  /** A fan too wide to sidestep: get behind the shield, or over it. */
  spines(boss) {
    const reach = boss.secondPhase ? 6 : 5;
    shootFan(boss, 'needle', { height: 150, reach, gap: 0.2, speed: 310, life: 4, damage: 11 });
    sound.burst(5600, 0.35, 0.3, 'highpass');
  },

  // ---------- the Visitor ----------
  /** Heaved up in an arc. Each glob leaves a pool that burns anything standing in it. */
  acid(boss) {
    const gravity = 700;
    const y = boss.y - 112;
    const globs = boss.secondPhase ? 5 : 4;
    for (let i = 0; i < globs; i++) {
      const flightTime = 0.95 + i * 0.17;
      const landingX = game.player.x + (i - (globs - 1) / 2) * 95 + rand(-20, 20);
      const vx = (landingX - boss.x) / flightTime;
      const vy = (GROUND_Y - 10 - y) / flightTime - (gravity / 2) * flightTime;
      shoot({ kind: 'acid', x: boss.x, y, vx, vy, gravity, life: 4, damage: 14 });
    }
    spray(boss.x, y, 16, '#9dff4a', 200);
    sound.tone(210, 70, 0.5, 0.35, 'sawtooth');
    sound.burst(700, 0.4, 0.4);
  },

  /** Tendrils come up out of the ground on both sides of you, closing in, and stay there writhing. Stand your ground in the gap. */
  tendrils(boss) {
    const { player } = game;
    const arena = currentArena();
    const rings = boss.secondPhase ? [300, 220, 140, 85] : [260, 180, 100];
    rings.forEach((offset, ring) => {
      for (const side of [-1, 1]) {
        const x = clamp(player.x + side * offset, arena.x + 20, arena.x + arena.w - 20);
        game.hazards.push({
          type: 'root',
          look: 'tendril',
          icy: false,
          x,
          delay: 0.7 + ring * 0.32,
          damage: 15,
          life: 2.6 - ring * 0.32,
        });
      }
    });
    say('The ground is moving.');
    sound.tone(120, 260, 0.6, 0.3, 'sawtooth');
  },

  /** Bright shards from above, marked first. One always lands where you stood. */
  starfall(boss) {
    const count = boss.secondPhase ? 11 : 8;
    for (let i = 0; i < count; i++) {
      const x = i ? game.player.x + rand(-420, 420) : game.player.x;
      game.hazards.push({
        type: 'falling',
        icy: true,
        x,
        y: -30,
        delay: 0.7 + i * 0.12,
        damage: 15,
        life: 4,
      });
    }
    sound.tone(2200, 500, 0.8, 0.12, 'triangle');
  },

  // ---------- the Old Reef ----------
  /** Fish pour out of the holes in it, hang in the water a moment, then dart at you one after another. */
  fish(boss) {
    const count = boss.secondPhase ? FISH.burrows.length : 5;
    for (let i = 0; i < count; i++) {
      const [burrowX, burrowY] = FISH.burrows[i] ?? [0, -200];
      const x = boss.x + burrowX;
      const y = footY(boss) + burrowY;
      const away = directionOf(game.player.x - boss.x, -1);
      shoot({
        kind: 'fish',
        x,
        y,
        // Nosing out toward you, slowly, until its turn comes.
        vx: away * rand(40, 80),
        vy: rand(-25, 25),
        radius: 9 + i * 0.01,
        life: FISH.dartFor + 0.7 + i * FISH.stagger,
        damage: FISH.damage,
      });
      spray(x, y, 5, '#bfeaff', 90);
    }
    say('Things swim out of the holes in it.');
    sound.burst(700, 0.5, 0.35, 'bandpass');
  },

  /** Slow bubbles that follow you and burst. Shoot them while they are still far away. */
  bubbles(boss) {
    const count = boss.secondPhase ? 6 : 4;
    for (let i = 0; i < count; i++) {
      shoot({
        kind: 'bubble',
        x: boss.x + rand(-130, 130),
        y: boss.y - rand(140, 320),
        vx: rand(-30, 30),
        vy: -rand(10, 40),
        radius: 15,
        life: rand(4.5, 6.5),
        damage: BUBBLE.damage,
      });
    }
    sound.tone(500, 900, 0.5, 0.2);
  },

  /** The water itself pulls you toward it. */
  current(boss) {
    startWind(directionOf(boss.x - game.player.x), 4, 115);
    say('The current drags you in.');
    boss.cooldown = Math.max(boss.cooldown, 1.2);
  },

  // ---------- the Rotting Elm ----------
  /** A breath of gas that rolls along the ground toward you and hangs there. Get above it. */
  gas(boss) {
    const direction = directionOf(game.player.x - boss.x, -1);
    const puffs = boss.secondPhase ? 8 : 6;
    for (let i = 0; i < puffs; i++) {
      const life = 5.6 - i * 0.2;
      game.zones.push({
        kind: 'gas',
        x: boss.x + direction * 60,
        y: GROUND_Y - 36,
        vx: direction * (130 + i * 78),
        radius: 30,
        life,
        fullLife: life,
        damage: 7,
      });
    }
    say('It breathes out.');
    sound.burst(1800, 1.2, 0.35, 'bandpass');
  },

  /** The dead come up on both sides of you, and the ground shakes as they do. */
  horde(boss) {
    summonSaplings(boss.secondPhase ? 5 : 4);
    const direction = directionOf(game.player.x - boss.x, -1);
    sendShockwave({ x: boss.x + direction * 70, direction, speed: 300, life: 4, damage: 15 });
    game.shake = 10;
    sound.scream();
  },

  /** Spikes marching out from the trunk. */
  frost(boss) {
    const direction = directionOf(game.player.x - boss.x, -1);
    for (let i = 0; i < 12; i++) {
      const x = boss.x + direction * (70 + i * 66);
      game.hazards.push({ type: 'root', icy: true, x, delay: 0.7 + i * 0.1, damage: 17, life: 0.35 });
    }
    sound.tone(1400, 300, 0.6, 0.12, 'triangle');
  },
};
