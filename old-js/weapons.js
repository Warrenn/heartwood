'use strict';
// Weapons are built by collecting heartwood. Loaded before game.js, so its globals may only be used inside functions.
//
// power   damage per trigger pull, as a multiple of the weapon level's base damage (see weaponDamage)
// rate    pulls per second before Rapid fire; cap is the most it will actually fire, with the excess turned into damage
// recipe  heartwood collected this run; reaching it forges the weapon (the wood is not used up)
const WEAPONS = {
  rifle: { name: 'Rifle', recipe: {}, power: 1, rate: 4, cap: 15, pellets: 1, gap: 0.055, speed: 950, life: 0.9, wobble: 0.018, pierce: 0 },
  scatter: { name: 'Scattergun', recipe: { spread: 2 }, power: 5.4, rate: 1.4, cap: 5, pellets: 7, gap: 0.1, speed: 900, life: 0.3, wobble: 0.05, pierce: 0, kick: 110 },
  gatling: { name: 'Gatling', recipe: { rapid: 3 }, power: 0.55, rate: 10, cap: 22, pellets: 1, gap: 0.05, speed: 1000, life: 0.75, wobble: 0.085, pierce: 0, slow: 0.55 },
  piercer: { name: 'Heartpiercer', recipe: { pierce: 2 }, power: 5.4, rate: 1, cap: 3.2, pellets: 1, gap: 0.04, speed: 1700, life: 0.7, wobble: 0.002, pierce: 4, kick: 60, look: 'beam' },
  saw: { name: 'Chainsaw', recipe: { damage: 3 }, power: 1.2, rate: 12, cap: 20, melee: 74 },
  flame: { name: 'Flamethrower', recipe: { ember: 2 }, power: 0.27, rate: 16, cap: 24, pellets: 1, gap: 0.12, speed: 520, life: 0.42, wobble: 0.13, pierce: 2, burn: true, look: 'flame' },
};
const WEAPON_KEYS = Object.keys(WEAPONS);
const WOOD = { spread: 'white', rapid: 'amber', pierce: 'violet', damage: 'red', ember: 'flame' };

const weaponDamage = () => GUN.damage + UPGRADE.damage * (G.levels[G.weapon] - 1); // the weapon's level IS its damage
const collected = wood => wood === 'ember' ? G.embers : G[wood];
function forge(quiet) {
  for (const key of WEAPON_KEYS) {
    const W = WEAPONS[key];
    if (G.levels[key] || Object.entries(W.recipe).some(([wood, n]) => collected(wood) < n)) continue;
    G.levels[key] = Math.max(...Object.values(G.levels)); // forged at the level of your best, so it is worth picking up at once
    if (quiet) continue;
    say(`${W.name} built. Press ${WEAPON_KEYS.indexOf(key) + 1}.`); G.msgT = 4.5; sound.tone(330, 880, 0.5, 0.2, 'triangle'); sound.burst(2400, 0.4, 0.2);
  }
}
function selectWeapon(key) {
  if (!G.levels[key] || G.weapon === key) return;
  G.weapon = key; G.p.cd = Math.max(G.p.cd, 0.15); G.swapT = 1; sound.tone(700, 420, 0.07, 0.12, 'square');
}
function cycleWeapon(step) {
  const own = WEAPON_KEYS.filter(k => G.levels[k]); selectWeapon(own[(own.indexOf(G.weapon) + step + own.length) % own.length]);
}

function fireWeapon(p, sx, sy) {
  const W = WEAPONS[G.weapon], want = W.rate * Math.min(GUN.maxRate / GUN.rate, UPGRADE.rapid ** G.rapid), rate = Math.min(W.cap, want);
  p.cd = 1 / rate;
  const extra = Math.min(UPGRADE.maxPellets - 1, G.spread), fire = G.ember > 0;
  const total = weaponDamage() * W.power * want / rate * (1 + extra) ** (1 - UPGRADE.pelletFalloff) * (fire ? FIRE.power : 1);
  if (fire) { // fast weapons sip fire rounds rather than gulp them
    G.ember -= Math.min(1, GUN.rate / W.rate); if (G.ember < 0.01) G.ember = 0;
    if (W.rate < 8) sound.burst(1300, 0.28, 0.3);
  }
  const burn = fire || !!W.burn, cos = Math.cos(p.aim), sin = Math.sin(p.aim);
  if (W.kick && !p.held) { p.vx -= cos * W.kick; if (!p.ground) p.vy -= sin * W.kick; }
  if (W.melee) sawTick(p, sx, sy, cos, sin, total, burn);
  else {
    const n = W.pellets + extra;
    for (let i = 0; i < n; i++) {
      const a = p.aim + rand(-W.wobble, W.wobble) + (i - (n - 1) / 2) * W.gap * (W.pellets > 1 ? 7 / n : 1), v = W.speed * (W.look === 'flame' ? rand(0.75, 1.1) : 1);
      G.bullets.push({ x: sx + Math.cos(a) * 10, y: sy + Math.sin(a) * 10, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: W.life, full: W.life, dmg: total / n, burn, look: W.look, pierce: W.pierce + G.pierce, hit: [] });
    }
  }
  if (!W.melee && W.look !== 'flame') G.muzzle = 0.05;
  G.shake = Math.max(G.shake, { scatter: 7, piercer: 8, gatling: 2, saw: 1.5, flame: 0.8 }[G.weapon] || 2 + Math.min(3, G.levels[G.weapon] * 0.3));
  ({
    scatter() { sound.burst(1700, 0.32, 0.6); sound.tone(110, 34, 0.25, 0.5); }, gatling() { sound.burst(3000, 0.08, 0.22); sound.tone(190, 70, 0.06, 0.18); },
    piercer() { sound.burst(3600, 0.45, 0.45); sound.tone(900, 50, 0.4, 0.3, 'sawtooth'); }, saw() { sound.tone(rand(88, 104), 76, 0.1, 0.13, 'sawtooth'); sound.burst(1900, 0.07, 0.08); },
    flame() { sound.burst(rand(600, 1000), 0.16, 0.16); },
  }[G.weapon] || (() => sound.shot()))();
}
function sawTick(p, sx, sy, cos, sin, dmg, burn) {
  for (const t of [...G.trees]) {
    const S = KINDS[t.kind];
    if (t.dead || (t.kind === 'sapling' && !t.awake) || (S.boss && !G.fight)) continue;
    for (let d = 12; d <= WEAPONS.saw.melee; d += 10) {
      const x = sx + cos * d, y = sy + sin * d;
      if (Math.abs(x - t.x) >= S.hw + 4 || y > footing(t) || y < footing(t) - S.h) continue;
      hitTree(t, dmg, x, y, cos, burn, false); spray(x, y, 4, '#c9a06a', 210); break;
    }
  }
}

// ---------- art ----------
const GUN_ART = { // drawn at the shoulder, pointing right
  rifle() { box('#75777a', 8, -4, 19, 4); box('#4a3323', 6, -2, 8, 6); },
  scatter() { box('#6a6c70', 8, -5, 20, 3.4); box('#85878b', 8, -1.4, 20, 3.4); box('#5a3a22', 2, -2, 10, 7); },
  gatling() { const k = Math.floor(G.t * 30 * (mouse.down ? 1 : 0)) % 2; box('#54565b', 4, -6, 12, 11); for (let i = 0; i < 3; i++) box((i + k) % 2 ? '#93969b' : '#6c6f74', 15, -5 + i * 3, 17, 2.2); },
  piercer() { box('#3e3550', 4, -4, 30, 5); box(GLOW.pierce, 10, -2.4, 24, 1.8); box('#5a3a22', 2, -1, 8, 7); },
  saw() {
    box('#c2542a', 2, -7, 14, 12); const j = mouse.down ? rand(-0.8, 0.8) : 0; box('#9fa3a8', 15, -4 + j, 46, 7);
    ctx.fillStyle = '#d9dde0'; for (let i = 0; i < 10; i++) { const x = 16 + ((i * 4.7 + (mouse.down ? G.t * 190 : 0)) % 45); ctx.fillRect(x, -6 + j, 2.2, 2.4); ctx.fillRect(x, 3 + j, 2.2, 2.4); }
  },
  flame() { box('#7a3a22', 2, -1, 12, 8); box('#85878b', 8, -4, 22, 4); box(GLOW.ember, 30, -4.5, 3, 5); },
};
function box(colour, x, y, w, h) { ctx.fillStyle = colour; ctx.fillRect(x, y, w, h); }
function drawSpecialShots() {
  for (const b of G.bullets) {
    if (b.look === 'flame') {
      const k = 1 - b.life / b.full; ctx.globalAlpha = 0.85 * (1 - k * 0.8); ctx.fillStyle = k < 0.3 ? '#ffe0a0' : k < 0.65 ? '#ff9a3a' : '#d8481c';
      ctx.beginPath(); ctx.arc(b.x - G.cam, b.y - k * 10, 4 + k * 15, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    } else if (b.look === 'beam') {
      ctx.strokeStyle = b.burn ? GLOW.ember : GLOW.pierce; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 14; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(b.x - G.cam, b.y); ctx.lineTo(b.x - G.cam - b.vx * 0.07, b.y - b.vy * 0.07); ctx.stroke();
      ctx.shadowBlur = 0; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    }
  }
}
function drawArsenal() { // bottom left, current weapon brightest
  const own = WEAPON_KEYS.filter(k => G.levels[k]);
  own.forEach((k, i) => {
    const on = k === G.weapon, y = H - 10 - (own.length - 1 - i) * 15;
    text(`${WEAPON_KEYS.indexOf(k) + 1}`, 20, y, 13, on ? '#e6dfc6' : '#8a8c86'); text(WEAPONS[k].name, 36, y, on ? 14.5 : 13, on ? '#e6dfc6' : '#8a8c86');
    drawPips(130, y, G.levels[k], 10, on ? GLOW.damage : '#7d3a36', 7, 7);
  });
}
function drawRecipes(y) { // on the pause screen
  WEAPON_KEYS.slice(1).forEach((k, i) => {
    const W = WEAPONS[k], [wood, n] = Object.entries(W.recipe)[0], have = Math.min(n, collected(wood));
    text(`${i + 2}  ${W.name}`, W2 - 150, y + i * 24, 17, G.levels[k] ? '#e6dfc6' : '#97998f');
    if (G.levels[k]) drawPips(W2 + 10, y + i * 24, G.levels[k], 10, GLOW.damage, 12, 10);
    else { drawPips(W2 + 10, y + i * 24, have, n, GLOW[wood], 26, 10); text(`needs ${WOOD[wood]}`, W2 + 108, y + i * 24, 15, GLOW[wood]); }
  });
}
const W2 = 480;

// ---------- cheat menu ----------
// Type "trunk" at any time, even on the title screen. After that the ` key reopens it. Cheated runs never touch your records.
const cheat = { typed: '', known: false, god: false, back: 'title' };
const CHEATS = [
  ['1 to 4', 'Start on that level with a typical kit', null],
  ['B', 'Jump to this level\'s boss', 'KeyB'],
  ['H', 'Cut the boss to half health', 'KeyH'],
  ['G', 'Cannot be hurt', 'KeyG'],
  ['X', 'Build every weapon', 'KeyX'],
  ['U', 'One of every upgrade, weapons up a level', 'KeyU'],
  ['F', 'Full health, shield and fire rounds', 'KeyF'],
  ['C', 'Calm every species', 'KeyC'],
];
function cheatTyping(e) { // returns true if the menu used the key
  if (G.mode === 'cheat') { cheatKey(e.code); return true; }
  cheat.typed = (cheat.typed + (e.key.length === 1 ? e.key.toLowerCase() : '')).slice(-5);
  if (cheat.typed !== 'trunk' && !(cheat.known && e.code === 'Backquote')) return false;
  cheat.typed = ''; cheat.known = true; cheat.back = G.mode === 'title' || G.mode === 'dead' || G.mode === 'won' ? G.mode : 'play';
  for (const k in keys) keys[k] = false;
  mouse.down = false; G.mode = 'cheat'; sound.tone(220, 880, 0.3, 0.2);
  return true;
}
function cheatKey(code) {
  const running = cheat.back === 'play', digit = /^Digit([1-9])$/.exec(code), resume = () => { G.practice = true; G.mode = 'play'; };
  if (code === 'Escape' || code === 'Backquote' || code === 'Enter') { G.mode = cheat.back; return; }
  if (digit && LEVELS[digit[1] - 1]) { startRun(digit[1] - 1); G.practice = true; return; }
  if (code === 'KeyG') { cheat.god = !cheat.god; G.practice = true; return; }
  if (!running) return;
  G.practice = true;
  if (code === 'KeyB' && !G.fight) { skipToBoss(); resume(); }
  if (code === 'KeyH' && G.fight) { G.fight.hp = Math.min(G.fight.hp, G.fight.max / 2); resume(); }
  if (code === 'KeyX') { for (const k of WEAPON_KEYS) G.levels[k] ||= G.levels[G.weapon]; }
  if (code === 'KeyU') { for (const k of ['rapid', 'damage', 'spread', 'pierce', 'swift']) G[k]++; for (const k in G.levels) G.levels[k]++; G.p.max += 10; G.p.hp = G.p.max; forge(true); }
  if (code === 'KeyF') { G.p.hp = G.p.max; G.shield = SHIELD.hits; G.ember = FIRE.shots; }
  if (code === 'KeyC') G.anger = tally(), G.kills = tally();
}
function skipToBoss() {
  if (G.arena) { if (!G.arena.done) G.p.x = Math.max(G.p.x, G.arena.x + 200); }
  else {
    for (const k of ['trees', 'bullets', 'needles', 'waves', 'blades', 'pickups', 'hazards', 'fires', 'zones', 'grounds', 'ledges', 'ice', 'corn', 'crows']) G[k] = [];
    G.genX = G.levelX + LEVELS[G.level].length; G.cam = G.genX; generate(); G.p.x = G.arena.x + 200;
  }
  Object.assign(G.p, { y: GY, vx: 0, vy: 0, held: null, safeX: G.p.x }); G.maxX = Math.max(G.maxX, G.p.x); G.cam = G.p.x - W * 0.4;
}
function drawCheats() {
  text('Test menu', W / 2, 120, 40, '#d9d3bd', 'center');
  const running = cheat.back === 'play';
  CHEATS.forEach(([key, what, code], i) => {
    const usable = code === null || code === 'KeyG' || (running && (code !== 'KeyH' || G.fight) && (code !== 'KeyB' || !G.fight)), state = code === 'KeyG' ? (cheat.god ? '   (on)' : '   (off)') : '';
    text(key, 330, 170 + i * 29, 19, usable ? '#ffb13b' : '#5d5f5a', 'right'); text(what + state, 352, 170 + i * 29, 19, usable ? '#e6dfc6' : '#6d6f69');
  });
  text('Esc to close     ` to reopen     Cheated runs don\'t count toward your records', W / 2, 435, 16, '#b9bbb0', 'center');
}
