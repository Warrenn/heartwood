/** Things trees leave behind. */
import { sound } from '../core/audio';
import { GROUND_Y } from '../core/stage';
import { BOSS } from '../data/trees';
import { AMMO, FIRE, GLOW, HEAL, SHIELD, VIGOR } from '../data/tuning';
import { WEAPONS } from '../data/weapons';
import { game, say } from '../state';
import type { Pickup, PickupKind, Player } from '../types';
import { spray } from './effects';
import { addAmmo, buildWeapons, takeRifle } from './weapons';

export function updatePickups(dt: number): void {
  const { player } = game;
  for (const pickup of game.pickups) {
    pickup.time += dt;
    pickup.vy = Math.min(pickup.vy + 600 * dt, 300);
    pickup.y += pickup.vy * dt;
    if (pickup.y > GROUND_Y - 20) {
      pickup.y = GROUND_Y - 20;
      pickup.vy = 0;
    }
    const distance = Math.hypot(player.x - pickup.x, player.y - 25 - pickup.y);
    // Drift toward the player so a drop can't be stranded over a pit. A boss's heart comes from any distance.
    if (pickup.kind === 'heart' && pickup.time > 0.9) drift(pickup, player, 2.5 * dt);
    else if (pickup.time > 0.5 && distance < 130) drift(pickup, player, 6 * dt);
    if (game.mode === 'play' && pickup.time > 0.3 && distance < 32) take(pickup);
  }
}

function drift(pickup: Pickup, player: Player, amount: number): void {
  pickup.vy = 0;
  pickup.x += (player.x - pickup.x) * amount;
  pickup.y += (player.y - 25 - pickup.y) * amount;
}

function take(pickup: Pickup): void {
  pickup.taken = true;
  sound.tone(220, 660, 0.35, 0.2);
  spray(pickup.x, pickup.y, 16, GLOW[pickup.kind], 130);
  applyPickup(pickup.kind);
  buildWeapons({ announce: true });
}

function applyPickup(kind: PickupKind): void {
  const { player, upgrades } = game;
  switch (kind) {
    case 'heal':
      player.hp = Math.min(player.maxHp, player.hp + HEAL.amount);
      break;
    case 'heart':
      player.maxHp += BOSS.heartHealth;
      player.hp = player.maxHp;
      game.shield = SHIELD.hits;
      say('Its heart beats in you now.');
      break;
    case 'vigor':
      if (upgrades.vigor < VIGOR.maxSteps) {
        upgrades.vigor++;
        player.maxHp += VIGOR.health;
        player.hp += VIGOR.health;
      }
      player.hp = Math.min(player.maxHp, player.hp + VIGOR.heal);
      break;
    case 'shield':
      game.shield = SHIELD.hits;
      break;
    case 'ammo':
      addAmmo(AMMO.refill);
      break;
    case 'rifle':
      takeRifle();
      break;
    case 'ember':
      addAmmo(AMMO.emberRefill);
      game.fireRounds = Math.min(game.ammo, FIRE.shots);
      game.embersCollected++;
      say('Your ammo burns.');
      sound.burst(900, 0.5, 0.4);
      break;
    case 'damage': // levels the weapon in your hands, so choose before you grab it
      upgrades.damage++;
      game.weaponLevels[game.weapon] = (game.weaponLevels[game.weapon] ?? 0) + 1;
      say(`The ${WEAPONS[game.weapon].name.toLowerCase()} hits harder.`);
      break;
    case 'rapid':
    case 'spread':
    case 'pierce':
    case 'swift':
      upgrades[kind]++;
      break;
  }
}
