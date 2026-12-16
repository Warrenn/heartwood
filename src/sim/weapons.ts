/** Building, switching and firing weapons. Their numbers are in data/weapons.ts. */
import { sound } from '../core/audio';
import { elementAt, rand } from '../core/math';
import { footY, statsOf } from '../data/trees';
import { currentLevel } from '../data/levels';
import { AMMO, FAVORED_POWER, FIRE, GUN, UPGRADE } from '../data/tuning';
import { WEAPONS, WEAPON_KINDS } from '../data/weapons';
import type { GunStats, MeleeStats, RecipeMaterial } from '../data/weapons';
import { game, say } from '../state';
import type { Bullet, Player, WeaponKind } from '../types';
import { hitTree, isTargetable, weaponDamage } from './combat';
import { shakeAtLeast, spray } from './effects';

/** Height of the gun above the player's feet. */
export const GUN_HEIGHT = 34;

// ---------- building and switching ----------
/** How much of a material has been collected this run. */
export const collected = (material: RecipeMaterial): number =>
  material === 'ember' ? game.embersCollected : game.upgrades[material];

/** The number key that selects a weapon. */
export const weaponKey = (kind: WeaponKind): number => WEAPON_KINDS.indexOf(kind) + 1;
/** Everything you have found or built. All of it comes with you. */
export const builtWeapons = (): WeaponKind[] => WEAPON_KINDS.filter((kind) => game.weaponLevels[kind]);

/** Build every weapon whose recipe is now complete, and find any that belong to this level. Call after collecting anything and on entering a level. */
export function buildWeapons({ announce }: { announce: boolean }): void {
  for (const kind of WEAPON_KINDS) {
    const { name, recipe, fromLevel } = WEAPONS[kind];
    const earned = recipe
      ? collected(recipe.material) >= recipe.count
      : fromLevel !== undefined && game.levelIndex >= fromLevel;
    if (game.weaponLevels[kind] || !earned) continue;
    // It starts at the level of your best weapon, so it is worth picking up at once.
    game.weaponLevels[kind] = Math.max(...Object.values(game.weaponLevels));
    if (!announce) continue;
    say(`${name} ${recipe ? 'built' : 'found'}. Press ${weaponKey(kind)}.`);
    game.messageTime = 4.5;
    sound.tone(330, 880, 0.5, 0.2, 'triangle');
    sound.burst(2400, 0.4, 0.2);
  }
}

export function selectWeapon(kind: WeaponKind | undefined): void {
  if (!kind || !builtWeapons().includes(kind) || game.weapon === kind) return;
  if (!hasAmmo(kind)) {
    sound.tone(180, 140, 0.06, 0.12, 'square'); // an empty click
    return;
  }
  game.weapon = kind;
  game.player.fireCooldown = Math.max(game.player.fireCooldown, 0.15);
  game.weaponSwapTimer = 1;
  sound.tone(700, 420, 0.07, 0.12, 'square');
}

export function cycleWeapon(step: -1 | 1): void {
  // Empty guns are skipped. The held weapon always counts, so the list is never empty.
  const built = builtWeapons().filter((kind) => hasAmmo(kind) || kind === game.weapon);
  const next = (built.indexOf(game.weapon) + step + built.length) % built.length;
  selectWeapon(elementAt(built, next));
}

/** Is this the weapon the current level is weak to? */
export const isFavored = (kind: WeaponKind): boolean => currentLevel().favoredWeapon === kind;

// ---------- ammo ----------
/** The chainsaw always has; guns have until the shared supply runs dry. */
export const hasAmmo = (kind: WeaponKind): boolean => WEAPONS[kind].type === 'melee' || game.ammo > 0;

/** One trigger pull's worth. The burning part of the supply goes first. */
function useAmmo(weapon: GunStats): void {
  const cost = AMMO.max / weapon.ammo;
  game.ammo = Math.max(0, game.ammo - cost);
  game.fireRounds = Math.max(0, Math.min(game.ammo, game.fireRounds - cost));
  if (game.ammo < 0.01) game.ammo = 0;
}

export function addAmmo(amount: number): void {
  game.ammo = Math.min(AMMO.max, game.ammo + amount);
}

/** The rifle your first kill drops. It goes straight into your hands. */
export function takeRifle(): void {
  game.weaponLevels.rifle ??= Math.max(...Object.values(game.weaponLevels));
  selectWeapon('rifle');
  say(`A rifle. Press ${weaponKey('rifle')} for it, ${weaponKey('saw')} for the saw.`);
}

// ---------- firing ----------
export function fireWeapon(player: Player): void {
  const weapon = WEAPONS[game.weapon];
  if (!hasAmmo(game.weapon)) {
    selectWeapon('saw');
    return;
  }
  // Fire rate beyond what the weapon can manage is not wasted: it becomes damage.
  const wantedRate = weapon.rate * Math.min(GUN.maxRate / GUN.rate, UPGRADE.rapid ** game.upgrades.rapid);
  const rate = Math.min(weapon.maxRate, wantedRate);
  player.fireCooldown = 1 / rate;

  const extraPellets = Math.min(UPGRADE.maxPellets - 1, game.upgrades.spread);
  const hasFireRounds = weapon.type === 'gun' && game.fireRounds > 0;
  const damage =
    ((weaponDamage() * weapon.power * wantedRate) / rate) *
    (1 + extraPellets) ** (1 - UPGRADE.pelletFalloff) *
    (hasFireRounds ? FIRE.power : 1) *
    (isFavored(game.weapon) ? FAVORED_POWER : 1);
  const burning = hasFireRounds || weapon.ignites;

  if (weapon.type === 'melee') {
    cut(weapon, player, damage, burning);
  } else {
    if (weapon.kick && !player.grab) {
      player.vx -= Math.cos(player.aim) * weapon.kick;
      if (!player.grounded) player.vy -= Math.sin(player.aim) * weapon.kick;
    }
    // Only the scattergun spreads wider. Every other gun fires its extra shots as a chain, one behind another.
    if (game.weapon === 'scatter')
      shootPellets(weapon, player, weapon.pellets + extraPellets, 1, damage, burning);
    else shootPellets(weapon, player, weapon.pellets, 1 + extraPellets, damage, burning);
    useAmmo(weapon);
    if (!hasAmmo(game.weapon)) {
      say('Out of ammo.');
      selectWeapon('saw');
    }
    if (weapon.look === 'bullet' || weapon.look === 'beam') game.muzzleFlash = 0.05;
  }
  shakeAtLeast(weapon.shake ?? 2 + Math.min(3, (game.weaponLevels[game.weapon] ?? 1) * 0.3));
  FIRING_SOUNDS[game.weapon]();
}

function shootPellets(
  weapon: GunStats,
  player: Player,
  count: number,
  links: number,
  damage: number,
  burning: boolean,
): void {
  // Extra pellets make a shotgun's cone denser, not wider.
  const gap = weapon.pelletGap * (weapon.pellets > 1 ? 7 / count : 1);
  for (let i = 0; i < count; i++) {
    const angle = player.aim + rand(-weapon.wobble, weapon.wobble) + (i - (count - 1) / 2) * gap;
    let ahead: Bullet | undefined;
    // The lead shot starts furthest out, so the whole chain is in front of the muzzle.
    for (let link = links - 1; link >= 0; link--)
      ahead = shootOne(weapon, player, angle, link, damage / (count * links), burning, ahead);
  }
}

function shootOne(
  weapon: GunStats,
  player: Player,
  angle: number,
  link: number,
  damage: number,
  burning: boolean,
  ahead: Bullet | undefined,
): Bullet {
  const speed = weapon.speed * (weapon.look === 'flame' ? rand(0.75, 1.1) : 1);
  const start = 10 + link * (game.weapon === 'gatling' ? UPGRADE.chainGap.gatling : UPGRADE.chainGap.others);
  const bullet: Bullet = {
    x: player.x + Math.cos(angle) * start,
    y: player.y - GUN_HEIGHT + Math.sin(angle) * start,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    life: weapon.life,
    fullLife: weapon.life,
    damage,
    burning,
    look: weapon.look,
    knockback: weapon.knockback,
    freeze: weapon.freeze,
    bind: weapon.bind,
    pierceLeft: weapon.pierce + game.upgrades.pierce,
    alreadyHit: [],
    reflected: null,
    link: ahead,
  };
  game.bullets.push(bullet);
  return bullet;
}

/** The chainsaw hurts every tree its blade touches, checking points along its length. */
function cut(weapon: MeleeStats, player: Player, damage: number, burning: boolean): void {
  const cos = Math.cos(player.aim);
  const sin = Math.sin(player.aim);
  for (const tree of [...game.trees]) {
    if (!isTargetable(tree)) continue;
    const { halfWidth, height } = statsOf(tree);
    for (let along = 12; along <= weapon.reach; along += 10) {
      const x = player.x + cos * along;
      const y = player.y - GUN_HEIGHT + sin * along;
      const inside = Math.abs(x - tree.x) < halfWidth + 4 && y <= footY(tree) && y >= footY(tree) - height;
      if (!inside) continue;
      hitTree(tree, { damage, x, y, directionX: cos, burning, reflected: false });
      spray(x, y, 4, '#c9a06a', 210); // sawdust
      break;
    }
  }
}

const FIRING_SOUNDS: Readonly<Record<WeaponKind, () => void>> = {
  rifle() {
    sound.shot();
  },
  scatter() {
    sound.burst(1700, 0.32, 0.6);
    sound.tone(110, 34, 0.25, 0.5);
  },
  gatling() {
    sound.burst(3000, 0.08, 0.22);
    sound.tone(190, 70, 0.06, 0.18);
  },
  piercer() {
    sound.burst(3600, 0.45, 0.45);
    sound.tone(900, 50, 0.4, 0.3, 'sawtooth');
  },
  saw() {
    sound.tone(rand(88, 104), 76, 0.1, 0.13, 'sawtooth');
    sound.burst(1900, 0.07, 0.08);
  },
  flame() {
    sound.burst(rand(600, 1000), 0.16, 0.16);
  },
  vine() {
    sound.tone(520, 180, 0.2, 0.25, 'sawtooth');
    sound.burst(900, 0.12, 0.25);
  },
  frost() {
    sound.tone(1500, 520, 0.28, 0.22, 'sine');
    sound.burst(4200, 0.16, 0.2);
  },
  gale() {
    sound.burst(700, 0.4, 0.55);
    sound.tone(160, 60, 0.3, 0.35, 'sine');
  },
};
