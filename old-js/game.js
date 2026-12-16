'use strict';
// HEARTWOOD - prototype. World units are pixels on a 960x540 stage; y grows downward.

// ---------- tuning: change these to change how the game feels ----------
const W = 960, H = 540, GY = 440, STEP = 1 / 60, METER = 40;
const PLAYER = { speed: 235, accel: 2200, jump: 640, gravity: 1700, hp: 100, lives: 3, iframes: 0.7, pitDamage: 25 };
const GUN = { rate: 4, damage: 12, speed: 950, maxRate: 15 };
const SHIELD = { hits: 3, dropChance: 0.2, bounceSpeed: 560, needle: 1, blade: 2.5, spore: 2, fire: 2.5, nut: 2.5, apple: 2.5, shard: 1.5, snowball: 4 }; // dropped by saplings; a new one restores full durability. needle/blade: bounced damage, as a multiple of your bullet damage
// Fire rounds: dropped by any tree. power multiplies the hit; burn is damage per second as a multiple of bullet damage.
const FIRE = { shots: 50, dropChance: 0.1, power: 2, burn: 1.25, burnTime: 4, spreadGap: 95, catchTime: 0.7 };
const HEAL = { amount: 14, dropChance: 0.2 };
// spread adds pellets (up to maxPellets) but each one hits a little softer; pierce lets a bullet pass through one more tree
const UPGRADE = { rapid: 1.2, damage: 5, maxPellets: 7, pelletGap: 0.055, pelletFalloff: 0.78 };
const GRAB = { struggles: 4, breakDamage: 0.25, maxTime: 3.5, pull: 190, squeezeEvery: 0.85, immunity: 1.5 };
// Every stat takes the species' anger level (a), so this table IS the anger mechanic.
// Health compounds while upgrades add up, so greed always catches up with you eventually.
const SPECIES = {
  sapling: {
    name: 'Saplings', h: 48, hw: 15, killsPerAnger: 6, wake: 300, colour: '#57483a',
    hp: a => 22 * 1.16 ** a, speed: a => Math.min(215, 115 + a * 14), damage: a => 10 + a,
    line: ['The saplings whisper.', 'The saplings are running now.', 'The saplings know your scent.'],
  },
  pine: {
    name: 'Pines', h: 195, hw: 26, killsPerAnger: 1, wake: 430, range: 640, from: 0, drop: 'rapid', colour: '#2b3a31',
    face: { eyeY: -57, gap: 5, r: 2.8, mouthW: 8, mouthY: -40 },
    hp: a => 85 * 1.34 ** a, interval: a => Math.max(0.95, 2.4 - a * 0.22),
    needles: a => Math.min(9, 3 + Math.floor(a / 2)), speed: a => 270 + a * 22, damage: a => 9 + a * 1.5,
    line: ['The pines felt that.', 'The pines are sharpening.', 'Every pine is facing you.'],
  },
  oak: {
    name: 'Oaks', h: 175, hw: 36, killsPerAnger: 1, wake: 270, range: 520, from: 0, drop: 'damage', colour: '#43342a',
    face: { eyeY: -66, gap: 11, r: 4, mouthW: 18, mouthY: -42 },
    hp: a => 190 * 1.34 ** a, interval: a => Math.max(1.2, 2.7 - a * 0.22),
    speed: a => 230 + a * 22, walk: a => a < 2 ? 0 : Math.min(60, 14 + a * 7), damage: a => 22 + a * 2,
    line: ['The oaks groan.', 'The oaks have pulled up their roots.', 'The oaks will not stop walking.'],
  },
  birch: { // keeps its distance, leaps over shots, throws blades that come back
    name: 'Birches', h: 168, hw: 19, killsPerAnger: 1, wake: 380, range: 560, from: 50 * METER, drop: 'spread', colour: '#8f918a',
    face: { eyeY: -64, gap: 4.2, r: 2.6, mouthW: 6, mouthY: -47 },
    hp: a => 75 * 1.34 ** a, interval: a => Math.max(1.3, 3 - a * 0.22), speed: a => 130 + a * 10,
    leapEvery: a => Math.max(0.8, 1.9 - a * 0.13), blades: a => Math.min(3, 1 + Math.floor(a / 3)), bladeSpeed: a => 420 + a * 18,
    damage: a => 12 + a * 1.5,
    line: ['The birches are peeling.', 'The birches have learned your aim.', 'The birches are circling.'],
  },
  willow: { // grabs you and reels you in
    name: 'Willows', h: 180, hw: 30, killsPerAnger: 1, wake: 330, range: 340, from: 0, drop: 'pierce', colour: '#39402f',
    face: { eyeY: -64, gap: 8.5, r: 3.6, mouthW: 13, mouthY: -43 },
    hp: a => 190 * 1.34 ** a, interval: a => Math.max(1.4, 3 - a * 0.2), speed: a => 560 + a * 30, reach: a => 350 + a * 10,
    damage: a => 7 + a,
    line: ['The willows are weeping.', 'The willows are reaching.', 'The willows want you held.'],
  },
  palm: { // lobs coconuts in an arc
    name: 'Palms', h: 192, hw: 21, killsPerAnger: 1, wake: 430, range: 600, from: 0, drop: 'swift', colour: '#6a6040',
    face: { eyeY: -60, gap: 5, r: 2.9, mouthW: 8, mouthY: -42 },
    hp: a => 100 * 1.34 ** a, interval: a => Math.max(1.1, 2.6 - a * 0.2), nuts: a => Math.min(5, 2 + Math.floor(a / 2)), damage: a => 12 + a * 1.5,
    line: ['The palms are counting.', 'The palms have your range.', 'The palms never miss now.'],
  },
  apple: { // bowls apples along the ground
    name: 'Apples', h: 165, hw: 32, killsPerAnger: 1, wake: 380, range: 600, from: 0, drop: 'vigor', colour: '#5e4032',
    face: { eyeY: -58, gap: 9.5, r: 3.6, mouthW: 15, mouthY: -38 },
    hp: a => 135 * 1.34 ** a, interval: a => Math.max(1.3, 2.9 - a * 0.2), fruit: a => Math.min(4, 1 + Math.floor((a + 1) / 2)), roll: a => 215 + a * 14, damage: a => 13 + a * 1.5,
    line: ['The apples are souring.', 'The apples have gone to rot.', 'The whole orchard is ripe for you.'],
  },
};
// Bosses. attacks name entries in BOSS_ATTACK; below half health they also borrow from your most angered species.
const BOSSES = {
  redwood: {
    name: 'The Redwood', boss: true, shape: 'redwood', at: 1180, scale: 1, h: 440, hw: 62, hp: 2000, interval: 2.3, drop: 'heart', colour: '#4d2b22',
    face: { eyeY: -158, gap: 27, r: 9, mouthW: 42, mouthY: -98 }, attacks: ['roots', 'cones', 'needles'], line: 'Something very old opens its eyes.',
  },
  mother: {
    name: 'The Drowned Mother', boss: true, shape: 'willow', at: 800, scale: 1.95, h: 340, hw: 52, hp: 4600, interval: 2.2, drop: 'heart', colour: '#3d3a26',
    face: { eyeY: -64, gap: 8.5, r: 4, mouthW: 13, mouthY: -43 }, attacks: ['grab', 'spores', 'under', 'brood'], line: 'She has been holding the others.',
  },
  king: {
    name: 'The Burnt King', boss: true, shape: 'oak', at: 1050, scale: 1.4, h: 240, hw: 46, hp: 12500, interval: 1.9, drop: 'heart', colour: '#2a2220',
    face: { eyeY: -66, gap: 11, r: 4.4, mouthW: 18, mouthY: -42 }, attacks: ['leap', 'scorch', 'fire', 'leap', 'embers'], line: 'He is still burning.',
  },
  pale: {
    name: 'The Pale Pine', boss: true, shape: 'pale', at: 1120, scale: 1, h: 430, hw: 40, hp: 17000, interval: 1.9, drop: 'heart', colour: '#5f7688',
    face: { eyeY: -112, gap: 16, r: 7, mouthW: 24, mouthY: -70 }, attacks: ['icicles', 'snowball', 'shards', 'blizzard', 'frost'], line: 'It was here before the others.',
  },
};
const SWIFT = { speed: 0.07, max: 5 }, VIGOR = { health: 10, max: 5, heal: 25 };
const KINDS = { ...SPECIES, ...BOSSES };
const BOSS = { arena: 1500, runout: 800, phaseTwo: 0.5, hpPerAnger: 0.035, bounceBonus: 2, heart: 20 };
// The Redwood walks on four roots in phase two: trunk height off the ground, stride, seconds per step, damage under a foot.
const WALK = { lift: 92, rise: 1.6, feet: [-98, -36, 36, 98], stride: 95, step: 0.62, warn: 0.5, swing: 0.5, damage: 16 }; // a landing spot is marked for warn + swing seconds
// The Burnt King sets whole strips of the arena alight.
const SCORCH = { strips: 5, warn: 2.2, burn: 4.5, damage: 9 };
const GLOW = { rapid: '#ffb13b', damage: '#ff4a3d', spread: '#f4f1e4', pierce: '#b48cff', heart: '#ff9d7a', swift: '#4fe3c1', vigor: '#ff6fa0', ember: '#ff7a1f', heal: '#9fd8a0', shield: '#8cc8f0' };

// ---------- helpers ----------
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const store = {
  get(k) { try { return +localStorage.getItem('heartwood.' + k) || 0; } catch { return 0; } },
  set(k, v) { try { localStorage.setItem('heartwood.' + k, v); } catch { /* storage unavailable */ } },
};

const canvas = document.getElementById('c'), ctx = canvas.getContext('2d');
const dark = document.createElement('canvas'), dctx = dark.getContext('2d');
dark.width = W / 2; dark.height = H / 2;
let view = 1;
function resize() {
  const s = Math.min(innerWidth / W, innerHeight / H), dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.style.width = W * s + 'px'; canvas.style.height = H * s + 'px';
  canvas.width = Math.round(W * s * dpr); canvas.height = Math.round(H * s * dpr);
  view = canvas.width / W;
}
addEventListener('resize', resize); resize();

// ---------- input ----------
const keys = {}, mouse = { x: W * 0.7, y: 350, down: false };
let G, muted = false;
addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat || cheatTyping(e)) return;
  keys[e.code] = true;
  if (['Space', 'KeyW', 'ArrowUp'].includes(e.code)) G.p.buffer = 0.12;
  if (G.mode === 'play') {
    const n = /^Digit([1-9])$/.exec(e.code);
    if (n) selectWeapon(WEAPON_KEYS[n[1] - 1]);
    if (e.code === 'KeyQ') cycleWeapon(-1);
    if (e.code === 'KeyE') cycleWeapon(1);
  }
  if (e.code === 'KeyM') { muted = !muted; sound.setMute(); }
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (G.mode === 'play') G.mode = 'pause'; else if (G.mode === 'pause') G.mode = 'play';
  }
  if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyR') advance();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('mousemove', e => {
  const r = canvas.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) / r.width * W; mouse.y = (e.clientY - r.top) / r.height * H;
});
addEventListener('mousedown', e => { if (e.button === 0) { mouse.down = true; advance(); } });
addEventListener('mouseup', e => { if (e.button === 0) mouse.down = false; });
addEventListener('wheel', e => { if (G.mode === 'play' && !(G.swapT > 0.8)) cycleWeapon(e.deltaY > 0 ? 1 : -1); }, { passive: true });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
  mouse.down = false;
  if (G.mode === 'play') G.mode = 'pause';
});
// Practice: open index.html#2, #3 or #4 (or use the cheat menu) to start on that level with a typical kit. Practice runs don't touch your records.
function startRun(pick) {
  const level = clamp(pick ?? (parseInt(location.hash.slice(1), 10) || 1) - 1, 0, LEVELS.length - 1), g = G = newGame(level);
  g.mode = 'play'; g.card = 3.6;
  if (level) {
    g.practice = true; g.p.max = g.p.hp = PLAYER.hp + BOSS.heart * level; g.shield = SHIELD.hits;
    g.rapid = g.damage = 2 * level; g.spread = level; g.pierce = level - 1;
    g.swift = level - 1; g.levels.rifle = 1 + g.damage; g.embers = level - 1; forge(true);
    g.kills = tally({ sapling: 12 * level, pine: 2 * level, oak: 2 * level, birch: level, willow: level - 1, palm: level - 1 });
    g.anger = { ...g.kills, sapling: 2 * level };
  }
  generate();
  return g;
}
function advance() {
  sound.start();
  if (G.mode === 'title' || ((G.mode === 'dead' || G.mode === 'won') && G.deadT > 1.2)) { G = startRun(); }
  else if (G.mode === 'pause') G.mode = 'play';
}

// ---------- sound: all synthesized ----------
const sound = {
  ac: null,
  start() {
    if (this.ac) { this.ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ac = this.ac = new AC();
    this.out = ac.createGain(); this.out.connect(ac.destination); this.setMute();
    this.noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    for (const f of [41, 43.3, 61.5]) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'triangle'; o.frequency.value = f; g.gain.value = 0.09;
      o.connect(g).connect(this.out); o.start();
    }
    const wind = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    const lfo = ac.createOscillator(), lg = ac.createGain();
    wind.buffer = this.noise; wind.loop = true; f.type = 'bandpass'; f.frequency.value = 380; f.Q.value = 2.5;
    g.gain.value = 0.07; lfo.frequency.value = 0.09; lg.gain.value = 210;
    lfo.connect(lg).connect(f.frequency); wind.connect(f).connect(g).connect(this.out); wind.start(); lfo.start();
  },
  setMute() { if (this.ac) this.out.gain.value = muted ? 0 : 0.8; },
  burst(freq, dur, vol, type = 'lowpass') {
    if (!this.ac) return;
    const ac = this.ac, t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = this.noise; f.type = type; f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.15), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(this.out); s.start(t, rand(1)); s.stop(t + dur);
  },
  tone(from, to, dur, vol, type = 'sine') {
    if (!this.ac) return;
    const ac = this.ac, t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + dur);
  },
  shot() { this.burst(2600, 0.16, 0.35); this.tone(150, 45, 0.12, 0.35); },
  creak() { for (let i = 0; i < 4; i++) setTimeout(() => this.tone(rand(70, 130), rand(50, 160), 0.16, 0.09, 'sawtooth'), i * rand(60, 130)); },
  scream() { this.tone(520, 70, 0.8, 0.13, 'sawtooth'); this.tone(557, 64, 0.9, 0.1, 'sawtooth'); this.burst(1400, 0.6, 0.25); },
  heart() { this.tone(62, 38, 0.16, 0.6); setTimeout(() => this.tone(55, 34, 0.18, 0.45), 190); },
};

// ---------- tree shapes ----------
function makeShape(kind) {
  const segs = [], add = (x1, y1, x2, y2, w) => segs.push([x1, y1, x2, y2, w]);
  if (kind === 'pine') {
    add(0, 0, 0, -70, 17); add(0, -70, 0, -140, 12); add(0, -140, rand(-5, 5), -198, 6);
    for (let y = -62; y > -190; y -= 11) {
      const len = (200 + y) * 0.44 + 9;
      for (const s of [-1, 1]) {
        const l = len * rand(0.7, 1.15), dy = rand(8, 22);
        add(0, y, s * l, y + dy, 3.5);
        for (let k = 0.35; k < 1; k += 0.22) add(s * l * k, y + dy * k, s * (l * k + 5), y + dy * k + rand(9, 17), 1.6);
      }
    }
  } else if (kind === 'palm') {
    for (let i = 0; i < 9; i++) add(i * i * 0.16, -i * 17, (i + 1) ** 2 * 0.16, -(i + 1) * 17, 15 - i * 0.75);
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI * (i / 8) * 1.3 + 0.47, l = rand(62, 82); let x = 13, y = -153;
      for (let k = 0; k < 5; k++) {
        const nx = x + Math.cos(a) * l / 5, ny = y + Math.sin(a) * l / 5 + k * 4.6 - 2;
        add(x, y, nx, ny, 4.5 - k * 0.7); add(nx, ny, nx - 5, ny + 15 - k, 1.8); add(nx, ny, nx + 5, ny + 15 - k, 1.8); x = nx; y = ny;
      }
    }
  } else if (kind === 'pale') {
    add(0, 0, 0, -160, 66); add(0, -160, 0, -300, 46); add(0, -300, 3, -436, 22);
    for (const [x, w] of [[-62, 18], [-40, 22], [42, 22], [66, 17]]) add(x * 0.3, -16, x, 4, w);
    for (let y = -172; y > -430; y -= 25) for (const d of [-1, 1]) {
      const l = (440 + y) * 0.66 + 26 + rand(-12, 12), drop = 16 + l * 0.22;
      add(0, y, d * l * 0.6, y + drop * 0.5, 9); add(d * l * 0.6, y + drop * 0.5, d * l, y + drop, 6);
      for (let k = 0.3; k < 1.02; k += 0.14) add(d * l * k, y + drop * k, d * (l * k + 5), y + drop * k + rand(15, 27), 2.2);
    }
  } else if (kind === 'redwood') {
    add(0, 0, 0, -200, 124); add(0, -200, 4, -470, 104);
    for (const [x, w] of [[-104, 26], [-78, 34], [82, 34], [108, 24]]) add(x * 0.4, -26, x, 4, w);
    for (let y = -235; y > -440; y -= 34) for (const d of [-1, 1]) {
      const l = rand(95, 165), drop = rand(6, 34);
      add(d * 40, y, d * l, y + drop, 13);
      for (let k = 0.5; k < 1.05; k += 0.12) add(d * l * k, y + drop * k, d * (l * k + 8), y + drop * k + rand(18, 34), 2.5);
    }
  } else if (kind === 'birch') {
    add(0, -10, 3, -80, 14); add(3, -80, -2, -135, 9); add(-2, -135, 2, -170, 4);
    for (let y = -78; y > -160; y -= 13) {
      const side = segs.length % 2 ? 1 : -1, l = rand(24, 44) * (1 + (y + 78) / 190);
      add(0, y, side * l, y - l * 0.8, 3); add(side * l * 0.5, y - l * 0.4, side * l * 1.05, y - l * 0.3, 1.7); add(side * l, y - l * 0.8, side * l * 1.15, y - l * 1.3, 1.5);
    }
  } else if (kind === 'willow') {
    add(0, 0, -3, -60, 36); add(-3, -60, 0, -105, 28); add(-14, 0, -34, 4, 9); add(14, 0, 36, 4, 9);
    for (const a of [-82, -55, -26, 4, 30, 57, 84]) {
      const top = -178 + Math.abs(a) * 0.42 + rand(-5, 5);
      add(0, -98, a * 0.5, top + 14, 9); add(a * 0.5, top + 14, a, top + 8, 5);
      for (let k = 0.4; k <= 1.01; k += 0.2) {
        const x = a * k, y = top + 12, len = rand(45, 95) * (0.6 + Math.abs(a) / 150), lean = rand(-5, 5);
        add(x, y, x + lean, y + len * 0.5, 2); add(x + lean, y + len * 0.5, x + lean * 0.4, y + len, 1.4);
      }
    }
  } else {
    const grow = (x, y, ang, len, w, depth) => {
      const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
      add(x, y, x2, y2, w);
      if (!depth) return;
      for (let i = 0, n = rand() < 0.35 ? 3 : 2; i < n; i++)
        grow(x2, y2, ang + (i - (n - 1) / 2) * rand(0.65, 1.1) + rand(-0.2, 0.2), len * rand(0.6, 0.82), w * 0.6, depth - 1);
    };
    if (kind === 'apple') {
      add(0, 0, 3, -72, 36); add(-14, 0, -36, 5, 9); add(14, 0, 38, 5, 9);
      for (const a of [-2.7, -2, -1.2, -0.45]) grow(2, -66, a, rand(32, 40), 13, 3);
    } else if (kind === 'oak') {
      add(0, 0, 0, -85, 46); add(-20, 0, -44, 5, 11); add(20, 0, 46, 5, 11);
      for (const a of [-2.55, -1.95, -1.25, -0.6]) grow(0, -78, a, rand(34, 46), 16, 3);
    } else {
      add(0, -8, 0, -32, 9);
      for (const a of [-2.3, -1.5, -0.8]) grow(0, -30, a, 12, 3.5, 1);
    }
  }
  return segs;
}
const scenery = Array.from({ length: 7 }, (_, i) => makeShape(i % 2 ? 'pine' : 'oak'));
function strokeShape(c, segs, t, sway, h) {
  const bend = y => Math.sin(t * 1.3 + y * 0.012) * sway * (y / h) ** 2;
  c.lineCap = 'round';
  for (const [x1, y1, x2, y2, w] of segs) {
    c.lineWidth = w; c.beginPath(); c.moveTo(x1 + bend(y1), y1); c.lineTo(x2 + bend(y2), y2); c.stroke();
  }
}

// ---------- game state and world generation ----------
const tally = given => ({ ...Object.fromEntries(Object.keys(SPECIES).map(k => [k, 0])), ...given });
function newGame(level = 0) {
  return {
    level, lives: PLAYER.lives, levelX: -400, arena: null, fight: null, fade: 0, card: 0, hazards: [], fires: [], zones: [],
    mode: 'title', t: 0, deadT: 0, cam: 0, maxX: 200, shake: 0, hitstop: 0, flash: 0, heartT: 0, muzzle: 0,
    p: { x: 200, y: GY, vx: 0, vy: 0, hp: PLAYER.hp, max: PLAYER.hp, inv: 0, ground: true, coyote: 0, buffer: 0, cd: 0, aim: 0, walk: 0, safeX: 200, drop: 0, held: null, free: 0 },
    rapid: 0, damage: 0, spread: 0, pierce: 0, swift: 0, vigor: 0, shield: 0, ember: 0, embers: 0, weapon: 'rifle', levels: { rifle: 1 }, swapT: 0, lostT: 0, wind: null,
    trees: [], bullets: [], needles: [], waves: [], blades: [], bits: [], pickups: [],
    grounds: [], ledges: [], ice: [], corn: [], crows: [], genX: -400,
    kills: tally(), anger: tally(),
    msg: '', msgT: 0, best: store.get('best'), grave: store.get('grave'),
  };
}
function addTree(kind, x) {
  const S = KINDS[kind], rage = Object.values(G.anger).reduce((a, b) => a + b, 0);
  const hp = S.boss ? S.hp * (1 + rage * BOSS.hpPerAnger) : S.hp(G.anger[kind]);
  G.trees.push({ kind, x, y: GY, vx: 0, vy: 0, hp, max: hp, awake: false, wakeT: 0, cd: kind === 'willow' ? 0.65 : rand(0.9, 1.5), hop: 0, hurt: 0, vine: null, seed: rand(100), shape: makeShape(S.shape || kind), ground: true });
  return G.trees[G.trees.length - 1];
}
function generate() {
  const L = LEVELS[G.level];
  while (!G.arena && G.genX < G.cam + W + 500) {
    if (G.genX >= G.levelX + L.length) { buildArena(L); break; }
    const first = G.genX === G.levelX, x = G.genX, w = first ? 1150 : rand(480, 820), far = x / 18000;
    G.grounds.push({ x, w });
    if (!first) {
      L.build(x, w);
      // Angrier species show up more often and in greater numbers.
      if (rand() < 0.72 + far * 0.1) {
        const kinds = Object.keys(SPECIES).filter(k => L.trees[k] && x >= SPECIES[k].from), weight = k => L.trees[k] + G.anger[k] * 0.35;
        let roll = rand(kinds.reduce((sum, k) => sum + weight(k), 0));
        const kind = kinds.find(k => (roll -= weight(k)) < 0) || kinds[0];
        const n = 1 + (rand() < G.anger[kind] * 0.16 ? 1 : 0) + (rand() < (G.anger[kind] - 4) * 0.12 ? 1 : 0);
        for (let i = 0; i < n; i++) addTree(kind, x + w * (i + rand(0.35, 0.75)) / n);
      }
      const n = Math.floor(rand(1, 2.4) + far + G.anger.sapling * 0.25);
      for (let i = 0; i < Math.min(n, 7); i++) addTree('sapling', x + rand(50, w - 50));
    }
    G.genX += w + (first || rand() < L.pits ? L.gap(x + w) : 0);
  }
}
function buildArena(L) {
  const x = G.genX, S = BOSSES[L.boss];
  G.grounds.push({ x, w: BOSS.arena + BOSS.runout });
  for (const lx of S.at > 1100 ? [420, 760] : [330, 1060]) G.ledges.push({ x: x + lx, y: GY - (L.arenaLedge || 80), w: 150 });
  G.arena = { x, w: BOSS.arena, boss: addTree(L.boss, x + S.at), done: false };
  G.genX += BOSS.arena + BOSS.runout;
}
function nextLevel() {
  const p = G.p;
  G.level++; G.levelX = G.genX; G.arena = null; G.card = 3.6;
  for (const k of ['trees', 'bullets', 'needles', 'waves', 'blades', 'bits', 'pickups', 'hazards', 'fires', 'zones', 'grounds', 'ledges', 'ice', 'corn', 'crows']) G[k] = [];
  Object.assign(p, { x: G.levelX + 600, y: GY, vx: 0, vy: 0, safeX: G.levelX + 600, held: null, inv: 1 });
  G.maxX = p.x; G.cam = p.x - W * 0.4;
  generate();
}
const groundAt = x => G.grounds.find(g => x >= g.x && x <= g.x + g.w);

// ---------- simulation ----------
function say(text) { G.msg = text; G.msgT = 3.2; }
function spray(x, y, n, color, speed = 160) {
  for (let i = 0; i < n; i++) G.bits.push({ x, y, vx: rand(-speed, speed), vy: rand(-speed * 1.3, speed * 0.4), life: rand(0.3, 0.9), color, r: rand(1, 3.2) });
}
const facing = p => Math.cos(p.aim) < 0 ? -1 : 1;
const bulletDamage = weaponDamage; // bounces and burns scale with the weapon you hold
const shielded = fromX => G.mode === 'play' && G.shield > 0 && (fromX - G.p.x) * facing(G.p) >= 0;
// Mirror a projectile off the shield, whose surface is square to your aim. It becomes one of your bullets.
function bounce(type, vx, vy) {
  const p = G.p, nx = Math.cos(p.aim), ny = Math.sin(p.aim), d = Math.hypot(vx, vy) || 1, dot = (vx * nx + vy * ny) / d;
  const a = (dot < 0 ? Math.atan2(vy / d - 2 * dot * ny, vx / d - 2 * dot * nx) : p.aim) + rand(-0.04, 0.04);
  G.bullets.push({ type, x: p.x + facing(p) * 16, y: p.y - 28, vx: Math.cos(a) * SHIELD.bounceSpeed, vy: Math.sin(a) * SHIELD.bounceSpeed, life: 1.4, dmg: bulletDamage() * SHIELD[type], pierce: 0, hit: [] });
  spray(p.x + facing(p) * 16, p.y - 28, 4, GLOW.shield, 120); sound.tone(1250, 620, 0.14, 0.14, 'triangle');
}
// fromX is where the attack came from. The shield only covers the side you aim at; no fromX (pits) can't be blocked.
function hurt(dmg, fromX, knockback = true) {
  const p = G.p;
  if (p.inv > 0 || G.mode !== 'play' || cheat.god) return;
  const face = facing(p), blocked = shielded(fromX);
  p.inv = PLAYER.iframes; G.shake = blocked ? 5 : 9;
  if (fromX !== undefined && knockback) { p.vx = Math.sign(p.x - fromX || 1) * 230; p.vy = Math.min(p.vy, -150); }
  if (blocked) {
    G.shield--;
    spray(p.x + face * 14, p.y - 28, G.shield ? 8 : 26, GLOW.shield, G.shield ? 130 : 230);
    sound.burst(1800, 0.12, 0.4); sound.tone(340, 120, 0.2, 0.3, 'triangle');
    if (!G.shield) { say('Your shield splinters.'); sound.burst(900, 0.45, 0.5); }
    return;
  }
  if (G.shield && fromX !== undefined && !G.warned) { G.warned = true; say('Your back is bare.'); }
  p.hp -= dmg; G.flash = 0.35;
  spray(p.x, p.y - 28, 14, '#8d1119'); sound.burst(700, 0.25, 0.5); sound.tone(190, 60, 0.25, 0.3, 'square');
  if (p.hp <= 0 && G.lives > 1) { // up again on the spot, with everything you were carrying
    G.lives--; G.lostT = 1.2; p.hp = p.max; p.inv = 2.5; G.shake = 18; G.hitstop = 0.25;
    if (p.held) { release(); p.inv = 2.5; }
    sound.scream(); spray(p.x, p.y - 40, 40, '#8d1119', 260); say(G.lives === 1 ? 'The roots have tasted you. Last life.' : 'The roots let go. This time.');
    return;
  }
  if (p.hp <= 0) {
    G.lives = 0; p.hp = 0; G.mode = 'dead'; G.deadT = 0; sound.scream();
    G.record = G.maxX > G.best;
    if (G.practice) G.record = false;
    else { if (G.record) store.set('best', G.maxX); store.set('grave', p.x); }
  }
}
function wake(t) {
  if (t.awake) return;
  t.awake = true; sound.creak();
  if (t.kind === 'sapling') { t.vy = -330; t.ground = false; spray(t.x, GY, 12, '#2b2018'); }
}
function hitTree(t, dmg, x, y, dir, burn, bounced) {
  t.hp -= dmg * (KINDS[t.kind].boss && bounced ? BOSS.bounceBonus : 1); t.hurt = 0.08; wake(t);
  if (t.kind === 'sapling') t.vx += Math.sign(dir) * 60;
  spray(x, y, 5, '#7c1018', 110); sound.burst(420, 0.07, 0.25);
  if (burn) { t.burn = FIRE.burnTime; spray(x, y, 4, GLOW.ember, 140); }
  if (t.hp <= 0) killTree(t);
}
function killTree(t) {
  if (KINDS[t.kind].boss) { killBoss(t); return; }
  if (rand() < FIRE.dropChance) G.pickups.push({ type: 'ember', x: t.x + 26, y: t.y - 30, vy: -240, t: 0 });
  const S = KINDS[t.kind], small = t.kind === 'sapling';
  t.dead = true; if (!t.summoned) G.kills[t.kind]++;
  spray(t.x, t.y - S.h * 0.4, small ? 14 : 46, '#7c1018', small ? 150 : 260);
  spray(t.x, t.y - S.h * 0.5, small ? 6 : 24, '#3a2c20', 220);
  if (S.drop) {
    G.pickups.push({ type: S.drop, x: t.x, y: GY - 60, vy: -220, t: 0 });
    G.shake = 13; G.hitstop = 0.07; sound.scream();
  } else {
    sound.burst(1100, 0.2, 0.25);
    const roll = rand(), type = roll < SHIELD.dropChance ? 'shield' : roll < SHIELD.dropChance + HEAL.dropChance ? 'heal' : null;
    if (type) G.pickups.push({ type, x: t.x, y: t.y - 25, vy: -160, t: 0 });
  }
  const level = Math.floor(G.kills[t.kind] / S.killsPerAnger);
  if (level > G.anger[t.kind]) { G.anger[t.kind] = level; say(S.line[Math.min(level - 1, S.line.length - 1)]); }
}
function release() { // tear loose with a small hop
  const p = G.p;
  if (p.held.vine) { p.held.vine.hold = false; p.held.vine.out = false; }
  p.held = null; p.free = GRAB.immunity; p.vy = -420; p.coyote = p.buffer = 0;
  spray(p.x, p.y - 28, 12, '#7d9a5f'); sound.burst(1500, 0.2, 0.35);
}
function dragPlayer(dt) {
  const p = G.p, t = p.held;
  p.inv -= dt; p.cd -= dt; p.heldT += dt;
  if (p.buffer > 0) { p.buffer = 0; p.struggle++; G.shake = 4; sound.creak(); }
  if (t.dead || p.struggle >= GRAB.struggles || p.heldT > GRAB.maxTime || p.heldHp - t.hp > t.max * GRAB.breakDamage * (KINDS[t.kind].boss ? 0.15 : 1)) { release(); return; }
  const dx = t.x - p.x, dy = t.y - 45 - p.y, d = Math.hypot(dx, dy), step = Math.min(d, GRAB.pull * dt);
  if (d > 1) { p.x += dx / d * step; p.y += dy / d * step; }
  p.vx = p.vy = 0; p.ground = false;
  p.squeeze -= dt;
  if (p.squeeze <= 0) { p.squeeze = GRAB.squeezeEvery; p.inv = 0; hurt(SPECIES.willow.damage(G.anger.willow)); }
}
function movePlayer(dt) { // returns false if the player fell into a pit
  const p = G.p, dir = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  const jumpHeld = keys.Space || keys.KeyW || keys.ArrowUp;
  const icy = p.ground && p.y === GY && iceAt(p.x), dv = PLAYER.accel * dt * (icy ? 0.16 : p.ground ? 1 : 0.65);
  p.vx += clamp(dir * PLAYER.speed * (mouse.down && WEAPONS[G.weapon].slow || 1) * (1 + SWIFT.speed * Math.min(SWIFT.max, G.swift)) - p.vx, -dv, dv);
  p.inv -= dt; p.buffer -= dt; p.cd -= dt; p.drop -= dt; p.free -= dt;
  if (G.wind) p.x += G.wind.dir * G.wind.push * gale() * dt;
  p.coyote = p.ground ? 0.09 : p.coyote - dt;
  if (p.buffer > 0 && p.coyote > 0) { p.vy = -PLAYER.jump; p.buffer = p.coyote = 0; p.ground = false; p.jumping = true; }
  if (p.jumping && !jumpHeld && p.vy < -220) p.vy = -220;
  if (p.vy >= 0) p.jumping = false;
  if (keys.KeyS || keys.ArrowDown) p.drop = 0.18;
  const oldY = p.y;
  p.vy = Math.min(p.vy + PLAYER.gravity * dt, 900);
  p.x = Math.max(p.x + p.vx * dt, G.levelX + 420, G.maxX - 800, G.fight ? G.arena.x + 30 : -Infinity);
  if (G.arena) p.x = Math.min(p.x, G.arena.x + G.arena.w - 30);
  p.y += p.vy * dt; p.ground = false;
  const g = groundAt(p.x);
  if (g && p.y >= GY && oldY <= GY + 14) {
    p.y = GY; p.vy = 0; p.ground = true; p.safeX = clamp(p.x, g.x + 30, g.x + g.w - 30);
  } else if (p.vy >= 0 && p.drop <= 0) {
    for (const l of G.ledges) if (p.x > l.x - 8 && p.x < l.x + l.w + 8 && oldY <= l.y + 1 && p.y >= l.y) {
      if (l.kind === 'pad' && l.y > GY + 45) continue; // gone under
      p.y = l.y; p.vy = 0;
      if (l.kind === 'shroom') { p.vy = -960; l.squash = 1; p.coyote = p.buffer = 0; sound.tone(130, 420, 0.25, 0.35); } else p.ground = true;
      if (l.kind === 'pad') l.stood = 0.15;
    }
  }
  if (p.y > H + 90) {
    p.inv = 0; hurt(PLAYER.pitDamage);
    if (G.mode === 'play') { p.x = p.safeX; p.y = GY; p.vx = p.vy = 0; p.inv = Math.max(p.inv, 1.3); }
    return false;
  }
  p.walk += Math.abs(p.vx) * dt * 0.055;
  return true;
}
function updatePlayer(dt) {
  const p = G.p;
  if (p.held) dragPlayer(dt); else if (!movePlayer(dt)) return;
  if (G.mode !== 'play') return;
  G.maxX = Math.max(G.maxX, p.x);
  const sx = p.x, sy = p.y - 34;
  p.aim = Math.atan2(mouse.y - sy, mouse.x + G.cam - sx);
  if (mouse.down && p.cd <= 0) fireWeapon(p, sx, sy);
}
function moveBirch(t, dt, dx, dist, S, a) {
  const toward = Math.sign(dx) || 1, want = dist < 190 ? -toward : dist > 320 ? toward : 0;
  if (t.ground) t.vx += clamp(want * S.speed(a) - t.vx, -800 * dt, 800 * dt);
  t.hop -= dt;
  const shot = t.ground && t.hop <= 0 && G.bullets.some(b => (t.x - b.x) * b.vx > 0 && Math.abs(t.x - b.x) < 210 && b.y > t.y - S.h && b.y < t.y);
  if (shot) { t.vy = -600; t.vx = (rand() < 0.5 ? -1 : 1) * 170; t.ground = false; t.hop = S.leapEvery(a); spray(t.x, GY, 8, '#2b2018'); sound.creak(); }
  const nx = t.x + t.vx * dt;
  if (groundAt(nx - 22) && groundAt(nx + 22)) t.x = nx; else t.vx = 0;
  t.vy += 1500 * dt; t.y += t.vy * dt;
  if (t.y >= GY) { t.y = GY; t.vy = 0; t.ground = true; }
}
const vineRoot = t => ({ x: t.x, y: t.y - (t.kind === 'mother' ? 225 : 118) });
function updateVine(t, dt, S, a) {
  const p = G.p, v = t.vine, root = vineRoot(t);
  if (v.hold) { v.x = p.x; v.y = p.y - 26; return; }
  if (v.out) {
    v.x += v.vx * dt; v.y += v.vy * dt;
    if (Math.hypot(v.x - root.x, v.y - root.y) > S.reach(a) || v.y > GY) v.out = false;
    if (Math.hypot(v.x - p.x, v.y - (p.y - 26)) < 27 && p.inv <= 0 && p.free <= 0 && !p.held) {
      const shield = G.shield;
      hurt(S.damage(a), t.x, false);
      v.out = false;
      if (G.shield === shield && G.mode === 'play') { // not blocked: caught
        v.hold = true;
        Object.assign(p, { held: t, heldT: 0, heldHp: t.hp, struggle: 0, squeeze: GRAB.squeezeEvery, buffer: 0 });
        sound.scream();
      }
    }
    return;
  }
  const dx = root.x - v.x, dy = root.y - v.y, d = Math.hypot(dx, dy), step = 620 * dt;
  if (d <= step) { t.vine = null; t.cd = S.interval(a); } else { v.x += dx / d * step; v.y += dy / d * step; }
}
const ATTACK = { // S and a are the species' tuning and anger, so bosses can borrow these
  pine(t, S, a) {
    const p = G.p, dx = p.x - t.x;
    const y = t.y - 130, n = S.needles(a), base = Math.atan2(p.y - 26 - y, dx);
    for (let i = 0; i < n; i++) {
      const ang = base + (i - (n - 1) / 2) * 0.12;
      G.needles.push({ x: t.x, y, vx: Math.cos(ang) * S.speed(a), vy: Math.sin(ang) * S.speed(a), life: 3 });
    }
    sound.burst(5200, 0.22, 0.2, 'highpass');
  },
  birch(t, S, a) {
    const p = G.p, dx = p.x - t.x;
    // Each blade flies past you, slows, then returns along the same line.
    const n = S.blades(a), y = t.y - 92, v = S.bladeSpeed(a);
    for (let i = 0; i < n; i++) {
      const ex = p.x + Math.sign(dx || 1) * 140, ey = Math.min(GY - 22, p.y - 24) - i * 42, d = Math.hypot(ex - t.x, ey - y);
      G.blades.push({ x: t.x, y, x0: t.x, y0: y, dx: (ex - t.x) / d, dy: (ey - y) / d, v, turn: 2 * d / v, t: 0, life: 1, vx: 0 });
    }
    sound.burst(3200, 0.3, 0.25, 'bandpass');
  },
  willow(t, S, a) {
    const p = G.p;
    const o = vineRoot(t), ang = Math.atan2(p.y - 26 - o.y, p.x + p.vx * 0.15 - o.x);
    t.vine = { x: o.x, y: o.y, vx: Math.cos(ang) * S.speed(a), vy: Math.sin(ang) * S.speed(a), out: true, hold: false };
    sound.burst(900, 0.35, 0.4, 'bandpass');
  },
  oak(t, S, a) {
    for (const dir of [-1, 1]) G.waves.push({ x: t.x + dir * 40, dir, v: S.speed(a), life: 2.2 });
    G.shake = 10; sound.burst(260, 0.5, 0.8); spray(t.x, GY, 20, '#2b2018', 200);
  },
  palm(t, S, a) {
    const p = G.p, n = S.nuts(a), y = t.y - 140;
    for (let i = 0; i < n; i++) { const T = 1.05 + i * 0.14, x = p.x + p.vx * 0.35 + (i - (n - 1) / 2) * 62; G.needles.push({ type: 'nut', x: t.x + 12, y, vx: (x - t.x - 12) / T, vy: (GY - 24 - y) / T - 350 * T, g: 700, life: 4, dmg: S.damage(a) }); }
    sound.burst(700, 0.2, 0.3);
  },
  apple(t, S, a) {
    const dir = Math.sign(G.p.x - t.x) || 1;
    for (let i = 0; i < S.fruit(a); i++) G.needles.push({ type: 'apple', x: t.x + dir * 26, y: t.y - 84 - i * 12, vx: dir * (S.roll(a) - i * 48), vy: -60 - i * 130, roll: S.roll(a) - i * 48, g: 900, life: 4.5, dmg: S.damage(a) });
    sound.burst(420, 0.25, 0.35);
  },
  sapling(t) { summon(t, 3); },
};
function summon(t, n) {
  const room = 5 - G.trees.filter(o => o.kind === 'sapling').length;
  for (let i = 0; i < Math.min(n, room); i++) {
    const x = clamp(G.p.x + (i % 2 ? -1 : 1) * rand(190, 330), G.arena.x + 40, G.arena.x + G.arena.w - 40);
    const t = addTree('sapling', x);
    t.summoned = true; // the boss made you do it: no anger for these
    wake(t);
  }
}
const BOSS_ATTACK = {
  roots(t) { // three waves to jump in rhythm
    const dir = Math.sign(G.p.x - t.x) || -1;
    for (let i = 0; i < 3; i++) G.waves.push({ x: t.x + dir * 70, dir, v: 330, life: 4.5, wait: i * 0.62, dmg: 16 });
    G.shake = 12; sound.burst(240, 0.6, 0.9);
  },
  cones(t) { // marked on the ground first; one always lands where you stood
    for (let i = 0; i < 7; i++) G.hazards.push({ type: 'cone', x: i ? G.p.x + rand(-330, 330) : G.p.x, y: -30, delay: 0.75 + i * 0.13, dmg: 14, life: 4 });
    sound.creak();
  },
  needles(t) {
    const y = t.y - 130, base = Math.atan2(G.p.y - 26 - y, G.p.x - t.x);
    for (let i = -3; i <= 3; i++) G.needles.push({ x: t.x, y, vx: Math.cos(base + i * 0.1) * 330, vy: Math.sin(base + i * 0.1) * 330, life: 4, dmg: 11 });
    sound.burst(5200, 0.3, 0.25, 'highpass');
  },
  grab(t) { ATTACK.willow(t, MOTHER_VINE, G.anger.willow); },
  spores(t) { // slow and homing: shoot them, outrun them or bounce them
    for (let i = 0; i < 4; i++) G.needles.push({ type: 'spore', x: t.x + (i - 1.5) * 50, y: t.y - 250 - (i % 2) * 30, vx: (i - 1.5) * 60, vy: -40, life: 6, dmg: 13 });
    sound.tone(300, 90, 0.6, 0.2);
  },
  under(t) { // roots burst up beneath you, step by step
    const dir = Math.sign(G.p.vx) || 1;
    for (let i = 0; i < 5; i++) G.hazards.push({ type: 'root', x: G.p.x + dir * i * 62, delay: 0.65 + i * 0.17, dmg: 17, life: 0.4 });
    sound.creak();
  },
  brood(t) { summon(t, 3); },
  icicles(t) { // a curtain that sweeps across; run with it or through the gap
    const dir = rand() < 0.5 ? -1 : 1, gap = 2 + Math.floor(rand(6));
    for (let i = 0; i < 10; i++) if (i !== gap) G.hazards.push({ type: 'cone', skin: 'ice', x: G.p.x + dir * (i * 92 - 414), y: -30, delay: 0.85 + i * 0.15, dmg: 16, life: 4 });
    sound.tone(1800, 700, 0.7, 0.1, 'triangle');
  },
  snowball(t) { // jump it, or put your shoulder into it
    const dir = Math.sign(G.p.x - t.x) || -1;
    for (let i = 0; i < (t.second ? 2 : 1); i++) G.needles.push({ type: 'snowball', x: t.x + dir * 50, y: t.y - 150, vx: dir * (250 + i * 95), vy: -120, roll: 250 + i * 95, r: 20, g: 1000, life: 7, dmg: 20 });
    sound.burst(300, 0.6, 0.6);
  },
  shards(t) {
    const y = t.y - 100, base = Math.atan2(G.p.y - 26 - y, G.p.x - t.x), n = t.second ? 5 : 4;
    for (let i = -n; i <= n; i++) G.needles.push({ type: 'shard', x: t.x, y, vx: Math.cos(base + i * 0.13) * 340, vy: Math.sin(base + i * 0.13) * 340, life: 3.5, dmg: 13 });
    sound.burst(6000, 0.4, 0.25, 'highpass');
  },
  blizzard(t) { // the ground freezes and the wind drags you toward it
    blow(Math.sign(t.x - G.p.x) || 1, 4.5, 120); G.ice.push({ x: G.p.x - 260, w: 520, melt: 8 });
    say('The wind wants you closer.'); t.cd = Math.max(t.cd, 1.5);
  },
  frost(t) { // spikes marching out from the trunk
    const dir = Math.sign(G.p.x - t.x) || -1;
    for (let i = 0; i < 12; i++) G.hazards.push({ type: 'root', skin: 'ice', x: t.x + dir * (70 + i * 66), delay: 0.7 + i * 0.1, dmg: 17, life: 0.35 });
    sound.tone(1400, 300, 0.6, 0.12, 'triangle');
  },
  leap(t) {
    const T = 1.2, x = clamp(G.p.x + G.p.vx * 0.3, G.arena.x + 90, G.arena.x + G.arena.w - 90);
    t.vy = -0.5 * 1500 * T; t.vx = (x - t.x) / T; t.ground = false; t.leaping = true;
    spray(t.x, GY, 24, '#2b2018', 220); sound.burst(500, 0.4, 0.6);
  },
  fire(t) { // lobbed; burns where it lands
    for (let i = 0; i < 4; i++) {
      const T = 1 + i * 0.16, x = G.p.x + (i - 1.2) * 75, y = t.y - 190;
      G.needles.push({ type: 'fire', x: t.x, y, vx: (x - t.x) / T, vy: (GY - 20 - y) / T - 350 * T, g: 700, life: 4, dmg: 15 });
    }
    sound.burst(800, 0.5, 0.5);
  },
  scorch(t) { // the strip you're standing in always burns, but a strip next to it never does
    const n = SCORCH.strips, w = G.arena.w / n, mine = clamp(Math.floor((G.p.x - G.arena.x) / w), 0, n - 1);
    const sides = [mine - 1, mine + 1].filter(i => i >= 0 && i < n), away = G.p.x < t.x ? mine - 1 : mine + 1, safe = sides.includes(away) ? away : sides[0]; // away from him if there is room
    const others = [...Array(n).keys()].filter(i => i !== mine && i !== safe).sort(() => rand() - 0.5).slice(0, t.second ? 2 : 1);
    for (const i of [mine, ...others]) G.zones.push({ x: G.arena.x + i * w, w, delay: SCORCH.warn, life: SCORCH.burn, flee: i === mine ? Math.sign(safe - mine) : 0 });
    t.cd = Math.max(t.cd, SCORCH.warn + 0.7); // nothing else while you run
    sound.burst(500, 1.1, 0.4); sound.creak();
  },
  embers(t) { // flat fan, meant to be bounced
    const y = t.y - 92, base = Math.atan2(G.p.y - 26 - y, G.p.x - t.x);
    for (let i = -2; i <= 2; i++) G.needles.push({ type: 'fire', x: t.x, y, vx: Math.cos(base + i * 0.13) * 360, vy: Math.sin(base + i * 0.13) * 360, life: 3, dmg: 13 });
    sound.burst(1500, 0.35, 0.4);
  },
};
const MOTHER_VINE = { ...SPECIES.willow, speed: a => 640 + a * 18, reach: () => 640, damage: a => 9 + a * 0.5 };
const worstGrudge = () => Object.keys(G.anger).reduce((best, k) => G.anger[k] > (best ? G.anger[best] : 0) ? k : best, null);
const footing = t => t.y - (t.lift || 0); // bottom of the trunk
function walkRedwood(t, dt) {
  const p = G.p;
  if (t.rise < WALK.rise) { // tearing itself out of the ground
    t.rise += dt; const k = clamp(t.rise / WALK.rise, 0, 1); t.lift = WALK.lift * k * k * (3 - 2 * k);
    G.shake = Math.max(G.shake, 7); spray(t.x + rand(-110, 110), GY, 2, '#2b2018', 260);
    if (t.rise >= WALK.rise) say(t.grudge ? `It remembers the ${SPECIES[t.grudge].name.toLowerCase()}.` : 'It does not know your name.');
    return;
  }
  t.stepT -= dt;
  if (t.stepT <= 0) {
    const i = t.nextFoot, dx = p.x - t.x, go = clamp(dx, -WALK.stride, WALK.stride);
    let to = t.x + WALK.feet[i] + go;
    if (Math.abs(p.x - to) < 55) to = p.x; // no resting underneath it
    Object.assign(t.feet[i], { from: t.feet[i].x, to: clamp(to, G.arena.x + 20, G.arena.x + G.arena.w - 20), t: 0, wait: WALK.warn });
    t.nextFoot = [2, 3, 1, 0][i]; t.stepT = WALK.step;
  }
  for (const o of t.feet) {
    if (o.t >= 1) continue;
    if (o.wait > 0) { o.wait -= dt; continue; } // marked, still planted
    o.t = Math.min(1, o.t + dt / WALK.swing);
    o.x = o.from + (o.to - o.from) * o.t; o.up = Math.sin(o.t * Math.PI) * 66;
    if (o.t < 1) continue;
    o.up = 0; G.shake = Math.max(G.shake, 5); spray(o.x, GY, 7, '#2b2018', 130); sound.burst(190, 0.22, 0.5);
    if (Math.abs(p.x - o.x) < 27 && p.y > GY - 45) hurt(WALK.damage);
  }
  const mid = t.feet.reduce((a, o) => a + o.x, 0) / 4;
  t.x += (clamp(mid, G.arena.x + 130, G.arena.x + G.arena.w - 130) - t.x) * Math.min(1, dt * 3);
}
function updateBoss(t, dt, S) {
  const p = G.p;
  if (!G.fight) return;
  t.wakeT += dt;
  if (!t.second && t.hp < t.max * BOSS.phaseTwo) {
    t.second = true; t.grudge = worstGrudge(); G.shake = 16; sound.scream(); t.cd = Math.max(t.cd, 1);
    if (t.kind === 'redwood') {
      t.rise = 0; t.nextFoot = 1; t.stepT = 0; t.cd = WALK.rise + 1;
      t.feet = WALK.feet.map(o => ({ x: t.x + o, from: 0, to: 0, t: 1, up: 0 }));
      say('It pulls up its roots.');
    } else say(t.grudge ? `It remembers the ${SPECIES[t.grudge].name.toLowerCase()}.` : 'It does not know your name.');
  }
  if (t.feet) walkRedwood(t, dt);
  if (t.kind === 'pale' && t.second && !t.froze) { t.froze = true; G.ice.push({ x: G.arena.x, w: G.arena.w }); }
  if (t.leaping) {
    t.vy += 1500 * dt; t.x += t.vx * dt; t.y += t.vy * dt;
    if (t.y >= GY) {
      t.y = GY; t.vy = 0; t.ground = true; t.leaping = false; G.shake = 16; sound.burst(220, 0.6, 1);
      for (const dir of [-1, 1]) G.waves.push({ x: t.x + dir * 50, dir, v: 300, life: 2.5, dmg: 16 });
      spray(t.x, GY, 30, '#ff7a2e', 240);
      if (t.second) for (const d of [-60, 0, 60]) G.fires.push({ x: t.x + d, life: 2.6 });
    }
  } else if (t.kind === 'king' && Math.abs(p.x - t.x) > 110) t.x += Math.sign(p.x - t.x) * (t.second ? 62 : 42) * dt;
  if (t.kind === 'king' && Math.abs(p.x - t.x) < 42 && p.y - 50 < t.y && p.y > t.y - 180) hurt(16, t.x);
  if (t.vine) {
    updateVine(t, dt, MOTHER_VINE, G.anger.willow);
    if (!t.vine) t.cd = S.interval * 0.6;
    return;
  }
  if (t.leaping) return;
  t.cd -= dt;
  if (t.cd > 0) return;
  t.cd = S.interval * (t.second ? 0.78 : 1);
  t.turn = (t.turn ?? -1) + 1;
  // Second phase: every third attack is the grudge.
  if (t.second && t.grudge && t.turn % 3 === 2) ATTACK[t.grudge](t, t.grudge === 'willow' ? MOTHER_VINE : SPECIES[t.grudge], Math.min(6, G.anger[t.grudge]));
  else BOSS_ATTACK[S.attacks[t.turn % S.attacks.length]](t);
}
function killBoss(t) {
  t.dead = true; G.fight = null; G.arena.done = true; G.arena.doneT = 0;
  G.shake = 24; G.hitstop = 0.18; sound.scream(); sound.burst(180, 1.4, 1);
  for (let i = 0; i < 7; i++) spray(t.x + rand(-50, 50), t.y - rand(20, 260), 26, i % 2 ? '#7c1018' : '#3a2c20', 300);
  for (const k of ['needles', 'waves', 'blades', 'hazards', 'fires', 'zones']) G[k] = [];
  for (const o of G.trees) if (o.kind === 'sapling' && o.awake) { o.dead = true; spray(o.x, o.y - 20, 10, '#3a2c20'); }
  G.p.inv = 2;
  if (G.level < LEVELS.length - 1) { G.pickups.push({ type: 'heart', x: t.x, y: GY - 120, vy: -260, t: 0 }); say(`${BOSSES[t.kind].name} falls.`); }
}
function updateLedges(dt) {
  for (const l of G.ledges) {
    if (l.squash > 0) l.squash -= dt * 5;
    if (l.kind !== 'pad') continue;
    l.load = clamp(l.load + (l.stood > 0 ? dt : -dt * 0.8), 0, 1.6); l.stood -= dt;
    l.y = l.base + Math.sin(G.t * 2 + l.x) * 1.2 + Math.min(4, l.load * 10) + Math.max(0, l.load - 0.8) * 95; // holds for 0.8s, then goes down
  }
}
function updateLevel(dt) {
  updateLedges(dt);
  const p = G.p, A = G.arena;
  G.card -= dt;
  if (G.fade > 0) {
    const before = G.fade; G.fade += dt;
    if (before < 0.6 && G.fade >= 0.6) nextLevel();
    if (G.fade > 1.5) G.fade = 0;
    return;
  }
  if (!A) return;
  if (!G.fight && !A.done && p.x > A.x + 400) {
    G.fight = A.boss; G.fight.cd = 1.8; wake(G.fight); say(BOSSES[A.boss.kind].line); sound.scream(); G.shake = 12;
  }
  if (!A.done) return;
  A.doneT += dt;
  if (G.level === LEVELS.length - 1) {
    if (A.doneT > 2.6) {
      G.mode = 'won'; G.deadT = 0; G.record = !G.practice && G.maxX > G.best;
      if (G.record) store.set('best', G.maxX);
      if (!G.practice) store.set('grave', 0);
    }
  } else if (A.doneT > 1 && p.x > A.x + A.w - 130 && !G.pickups.some(k => k.type === 'heart')) G.fade = dt;
}
// A burning tree heats its neighbours until they catch. Each tree catches this way only once, or pairs would relight each other forever.
function spreadFire(t, dt) {
  for (const o of G.trees) {
    if (o === t || o.dead || o.burn > 0 || o.caught || (o.kind === 'sapling' && !o.awake)) continue; // buried saplings are safe
    if (Math.abs(o.x - t.x) - KINDS[o.kind].hw - KINDS[t.kind].hw > FIRE.spreadGap || (KINDS[o.kind].boss && !G.fight)) continue;
    o.heat = (o.heat || 0) + dt;
    if (rand() < 0.35) { // sparks drift across as a warning
      const dir = Math.sign(o.x - t.x);
      G.bits.push({ x: t.x + dir * KINDS[t.kind].hw, y: t.y - rand(20, KINDS[t.kind].h * 0.7), vx: dir * rand(90, 190), vy: -rand(70, 170), life: rand(0.4, 0.8), color: GLOW.ember, r: rand(1.5, 3) });
    }
    if (o.heat < FIRE.catchTime) continue;
    o.caught = true; o.burn = FIRE.burnTime; wake(o);
    spray(o.x, o.y - KINDS[o.kind].h * 0.4, 14, GLOW.ember, 170); sound.burst(1000, 0.45, 0.35);
    if (!G.spreadSeen) { G.spreadSeen = true; say('The fire is spreading.'); }
  }
}
function updateTree(t, dt) {
  const S = KINDS[t.kind], a = G.anger[t.kind], p = G.p, dx = p.x - t.x, dist = Math.abs(dx);
  if (S.boss) { updateBoss(t, dt, S); return; }
  if (!t.awake) { if (dist < S.wake) wake(t); return; }
  t.wakeT += dt;
  if (t.kind === 'sapling') {
    t.hop -= dt;
    const dir = Math.sign(dx) || 1;
    if (t.ground) {
      t.vx += clamp(dir * S.speed(a) - t.vx, -700 * dt, 700 * dt);
      const edge = !groundAt(t.x + dir * 26);
      if (edge || (dist < 110 && t.hop <= 0)) { t.vy = edge ? -520 : -380; t.vx = dir * (S.speed(a) + 70); t.hop = rand(0.9, 1.7); t.ground = false; }
    }
    const oldY = t.y;
    t.vy += 1500 * dt; t.x += t.vx * dt; t.y += t.vy * dt;
    if (groundAt(t.x) && t.y >= GY && oldY <= GY + 14) { t.y = GY; t.vy = 0; t.ground = true; } else t.ground = false;
    if (t.y > H + 80) t.dead = true; // lost to a pit: nobody blames you
    if (t.wakeT > 0.35 && dist < 24 && p.y > t.y - S.h && p.y - 48 < t.y) hurt(S.damage(a), t.x);
    return;
  }
  if (t.kind === 'oak' && S.walk(a) && dist > 70 && t.cd > 0.7) {
    const nx = t.x + Math.sign(dx) * S.walk(a) * dt;
    if (groundAt(nx - 35) && groundAt(nx + 35)) t.x = nx;
  }
  if (t.kind === 'birch') moveBirch(t, dt, dx, dist, S, a);
  if (t.vine) { updateVine(t, dt, S, a); return; }
  if (dist > S.range) { t.cd = Math.max(t.cd, 0.8); return; }
  t.cd -= dt;
  if (t.cd > 0) return;
  t.cd = S.interval(a);
  ATTACK[t.kind](t, S, a);
}
function update(dt) {
  G.t += dt; G.swapT -= dt * 2; G.lostT -= dt; updateWeather(dt);
  G.shake = Math.max(0, G.shake - dt * 28); G.flash -= dt; G.muzzle -= dt; G.msgT -= dt;
  const p = G.p;
  if (G.mode === 'dead' || G.mode === 'won') G.deadT += dt;
  if (G.mode === 'play') {
    if (G.hitstop > 0) { G.hitstop -= dt; return; }
    updatePlayer(dt);
    for (const t of [...G.trees]) {
      if (!t.dead) updateTree(t, dt);
      if (t.dead || !(t.burn > 0)) continue;
      t.burn -= dt; t.hp -= bulletDamage() * FIRE.burn * dt;
      if (rand() < 0.25) G.bits.push({ x: t.x + rand(-1, 1) * KINDS[t.kind].hw, y: t.y - rand(KINDS[t.kind].h), vx: rand(-20, 20), vy: -rand(120, 220), life: rand(0.3, 0.7), color: GLOW.ember, r: rand(1.5, 3) });
      spreadFire(t, dt);
      if (t.hp <= 0) killTree(t);
    }
    updateLevel(dt);
    if (p.hp < 35) { G.heartT -= dt; if (G.heartT <= 0) { G.heartT = 0.55 + p.hp / 70; sound.heart(); } }
  }
  for (const t of G.trees) t.hurt -= dt;
  for (const b of G.bullets) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (b.y > GY && groundAt(b.x)) { b.life = 0; spray(b.x, GY, 3, '#2b2018', 90); continue; }
    for (const t of G.trees) {
      const S = KINDS[t.kind];
      if (t.dead || (t.kind === 'sapling' && !t.awake) || b.hit.includes(t) || (S.boss && !G.fight)) continue;
      if (Math.abs(b.x - t.x) < S.hw && b.y < footing(t) && b.y > footing(t) - S.h) {
        b.hit.push(t); if (b.pierce-- <= 0) b.life = 0;
        hitTree(t, b.dmg, b.x, b.y, b.vx, b.burn, b.type);
        if (b.life <= 0) break;
      }
    }
  }
  for (const n of G.needles) {
    if (n.type === 'spore') {
      const d = Math.hypot(p.x - n.x, p.y - 26 - n.y) || 1;
      n.vx += clamp((p.x - n.x) / d * 165 - n.vx, -190 * dt, 190 * dt); n.vy += clamp((p.y - 26 - n.y) / d * 165 - n.vy, -190 * dt, 190 * dt);
      const b = G.bullets.find(b => b.life > 0 && Math.hypot(b.x - n.x, b.y - n.y) < 20);
      if (b) { b.life = 0; n.life = 0; spray(n.x, n.y, 10, '#b7d08a'); continue; }
    }
    n.vy += (n.g || 0) * dt;
    n.x += n.vx * dt; n.y += n.vy * dt; n.life -= dt;
    if (n.roll && n.y > GY - (n.r || 10) && n.y < GY + 16 && groundAt(n.x)) { if (n.r) n.r = Math.min(27, n.r + dt * 5); n.y = GY - (n.r || 10); n.vy = 0; n.vx = Math.sign(n.vx) * n.roll; }
    if (n.y > GY && groundAt(n.x)) { n.life = 0; if (n.type === 'nut') spray(n.x, GY, 9, '#c9a06a'); if (n.type === 'fire') { G.fires.push({ x: n.x, life: 2.6 }); spray(n.x, GY, 8, '#ff7a2e'); } }
    else if (Math.abs(n.x - p.x) < (n.r ? n.r + 7 : n.type ? 17 : 11) && n.y > p.y - 50 && n.y - (n.r || 0) < p.y) {
      const caught = shielded(n.x - n.vx);
      hurt(n.dmg ?? SPECIES.pine.damage(G.anger.pine), n.x - n.vx, false); n.life = 0;
      if (caught) bounce(n.type || 'needle', n.vx, n.vy);
    }
  }
  // Cones fall from above and roots strike from below, so the shield can't stop either.
  for (const h of G.hazards) {
    if (h.delay > 0) { h.delay -= dt; if (h.delay <= 0 && h.type === 'root') { spray(h.x, GY, 8, '#2b2018'); sound.burst(400, 0.2, 0.35); } continue; }
    h.life -= dt;
    if (h.type === 'cone') {
      h.y += 640 * dt;
      if (Math.abs(h.x - p.x) < 20 && h.y > p.y - 56 && h.y < p.y) { hurt(h.dmg); h.life = 0; }
      if (h.y > GY) { h.life = 0; spray(h.x, GY, 7, h.skin ? '#c8ecff' : '#5a3a26'); sound.burst(600, 0.1, 0.25); }
    } else if (Math.abs(h.x - p.x) < 21 && p.y > GY - 78) hurt(h.dmg);
  }
  for (const z of G.zones) {
    if (z.delay > 0) { z.delay -= dt; if (z.delay <= 0) { G.shake = 9; sound.burst(700, 0.9, 0.7); } continue; }
    z.life -= dt;
    if (z.life < SCORCH.burn - 0.2 && p.x > z.x && p.x < z.x + z.w && (p.ground || p.y > GY - 18)) hurt(SCORCH.damage); // ledges burn too
  }
  for (const h of G.fires) { h.life -= dt; if (Math.abs(h.x - p.x) < 19 && p.y > GY - 18) hurt(9); }
  for (const b of G.blades) {
    b.t += dt;
    const along = b.v * (b.t - b.t * b.t / (2 * b.turn));
    b.vx = b.dx * (1 - b.t / b.turn); // sign flips on the way back, so the shield has to face the other way
    b.x = b.x0 + b.dx * along; b.y = b.y0 + b.dy * along;
    if (b.t > b.turn * 2) b.life = 0;
    else if (Math.abs(b.x - p.x) < 16 && b.y > p.y - 54 && b.y < p.y + 4) {
      const from = b.x - Math.sign(b.vx) * 60, caught = shielded(from);
      if (p.inv > 0 && !caught) continue;
      hurt(SPECIES.birch.damage(G.anger.birch), from, false); b.life = 0;
      if (caught) bounce('blade', b.vx, b.dy * Math.sign(1 - b.t / b.turn) * Math.abs(b.vx / b.dx));
    }
  }
  for (const w of G.waves) {
    if (w.wait > 0) { w.wait -= dt; continue; }
    w.x += w.dir * w.v * dt; w.life -= dt;
    if (!groundAt(w.x)) w.life = 0;
    else if (Math.abs(w.x - p.x) < 17 && p.y > GY - 24 && p.y <= GY) hurt(w.dmg ?? SPECIES.oak.damage(G.anger.oak), w.x - w.dir * 40);
  }
  for (const k of G.pickups) {
    k.t += dt; k.vy = Math.min(k.vy + 600 * dt, 300); k.y += k.vy * dt;
    if (k.y > GY - 20) { k.y = GY - 20; k.vy = 0; }
    const d = Math.hypot(p.x - k.x, p.y - 25 - k.y);
    // Drift toward the player so a drop can't be stranded over a pit.
    if (k.type === 'heart' && k.t > 0.9) { k.vy = 0; k.x += (p.x - k.x) * 2.5 * dt; k.y += (p.y - 25 - k.y) * 2.5 * dt; }
    else if (k.t > 0.5 && d < 130) { k.vy = 0; k.x += (p.x - k.x) * 6 * dt; k.y += (p.y - 25 - k.y) * 6 * dt; }
    if (G.mode === 'play' && k.t > 0.3 && d < 32) {
      k.got = true; sound.tone(220, 660, 0.35, 0.2); spray(k.x, k.y, 16, GLOW[k.type], 130);
      if (k.type === 'heal') p.hp = Math.min(p.max, p.hp + HEAL.amount);
      else if (k.type === 'heart') { p.max += BOSS.heart; p.hp = p.max; G.shield = SHIELD.hits; say('Its heart beats in you now.'); }
      else if (k.type === 'vigor') { if (G.vigor < VIGOR.max) { G.vigor++; p.max += VIGOR.health; p.hp += VIGOR.health; } p.hp = Math.min(p.max, p.hp + VIGOR.heal); }
      else if (k.type === 'shield') G.shield = SHIELD.hits;
      else if (k.type === 'ember') { G.ember = FIRE.shots; G.embers++; say('Your bullets burn.'); sound.burst(900, 0.5, 0.4); }
      else { G[k.type]++; if (k.type === 'damage') { G.levels[G.weapon]++; say(`The ${WEAPONS[G.weapon].name.toLowerCase()} hits harder.`); } }
      forge();
    }
  }
  for (const b of G.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 620 * dt; b.life -= dt; }
  const alive = o => o.life > 0, min = G.maxX - 1500;
  for (const k of ['bullets', 'needles', 'waves', 'blades', 'bits', 'hazards', 'fires', 'zones']) G[k] = G[k].filter(alive);
  G.trees = G.trees.filter(t => !t.dead && t.x > min);
  G.pickups = G.pickups.filter(k => !k.got && k.x > min);
  G.grounds = G.grounds.filter(g => g.x + g.w > min); G.ledges = G.ledges.filter(l => l.x + l.w > min);
  G.ice = G.ice.filter(i => !i.melt || (i.melt -= dt) > 0);
  for (const k of ['ice', 'corn', 'crows']) G[k] = G[k].filter(o => o.x + (o.w || 0) > min);
  const look = clamp((mouse.x - W / 2) * 0.14, -60, 60);
  const aimCam = G.fight ? clamp(p.x - W * 0.45 + look, G.arena.x, G.arena.x + G.arena.w - W) : Math.max(0, p.x - W * 0.4 + look);
  G.cam += (aimCam - G.cam) * Math.min(1, dt * 6);
  generate();
}

// ---------- drawing ----------
function eyes(x, y, gap, r, color, squint = 0) {
  ctx.fillStyle = color;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + s * gap, y, r * 1.35, Math.max(0.4, r * 0.72 * (1 - squint)), s * -0.5, 0, 7); ctx.fill(); }
}
const isTell = t => t.awake && t.kind !== 'sapling' && !t.vine && t.cd < 0.6;
function drawTree(t) {
  const S = KINDS[t.kind], x = t.x - G.cam;
  if (x < -340 || x > W + 340 || (t.kind === 'sapling' && !t.awake)) return;
  ctx.save(); ctx.translate(x, footing(t)); ctx.scale(S.scale || 1, S.scale || 1);
  const tell = isTell(t) ? 1 - t.cd / 0.6 : 0;
  if (tell) ctx.translate(rand(-2, 2) * tell, t.kind === 'oak' ? -tell * 9 : 0);
  ctx.strokeStyle = t.hurt > 0 ? '#6e2c2c' : S.colour;
  if (t.kind === 'sapling' || t.kind === 'birch' || t.kind === 'king') { // running roots
    ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath();
    for (let i = -1; i <= 1; i++) { const k = Math.sin(G.t * 17 + i * 2.1 + t.seed) * 7; ctx.moveTo(0, -11); ctx.quadraticCurveTo(i * 9, -10, i * 9 + k, 0); }
    ctx.stroke();
  }
  strokeShape(ctx, t.shape, G.t * (t.awake ? 2.6 : 1) + t.seed, t.awake ? 8 : 2, S.h);
  if (LEVELS[G.level].style === 'winter' && t.hurt <= 0) { ctx.strokeStyle = '#c4d5e0'; strokeShape(ctx, t.snow ||= snowOn(t.shape.filter(g => S.boss ? g[1] < -50 : true)), G.t * (t.awake ? 2.6 : 1) + t.seed, t.awake ? 8 : 2, S.h); ctx.strokeStyle = S.colour; }
  if (t.kind === 'apple') { ctx.fillStyle = '#c8322a'; for (let i = 0; i < 13; i++) { ctx.beginPath(); ctx.arc((hash(t.seed + i) - 0.5) * 120, -88 - hash(t.seed + i + 20) * 50, 4.5, 0, 7); ctx.fill(); } }
  if (t.kind === 'palm') { ctx.fillStyle = '#8a6237'; for (const [cx, cy] of [[5, -143], [15, -139], [23, -145]]) { ctx.beginPath(); ctx.arc(cx, cy, 6.5, 0, 7); ctx.fill(); } }
  if (t.feet) { // root legs, bending outward at the knee
    for (const [i, o] of t.feet.entries()) {
      const hip = WALK.feet[i] * 0.5, fx = o.x - t.x, fy = t.lift - o.up, knee = (hip + fx) / 2 + Math.sign(WALK.feet[i]) * 26;
      ctx.strokeStyle = o.t < 1 ? '#a8452f' : S.colour; // the leg about to move shows red
      ctx.lineWidth = 25; ctx.beginPath(); ctx.moveTo(hip, -14); ctx.quadraticCurveTo(knee, fy * 0.3 - 8, fx, fy - 9); ctx.stroke();
      ctx.lineWidth = 9; ctx.beginPath();
      for (const d of [-20, 0, 20]) { ctx.moveTo(fx, fy - 12); ctx.lineTo(fx + d, fy - 1); }
      ctx.stroke();
    }
  }
  if (t.kind === 'mother') { // strangler vines and flowers
    ctx.lineWidth = 3.2; ctx.strokeStyle = t.hurt > 0 ? '#8e4040' : '#4f8a35';
    for (let v = 0; v < 3; v++) { ctx.beginPath(); for (let y = 2; y > -112; y -= 5) ctx.lineTo(Math.sin(y * 0.062 + v * 2.1) * (19 - Math.abs(y + 55) * 0.05), y); ctx.stroke(); }
    ctx.fillStyle = '#3f7a2a'; for (let i = 0; i < 26; i++) { const y = -4 - i * 4.2; leaf(ctx, Math.sin(y * 0.062 + (i % 3) * 2.1) * 18, y, 12, i * 2.4); }
    for (let i = 0; i < 30; i++) { const a = (hash(i) - 0.5) * 168; leaf(ctx, a, -172 + Math.abs(a) * 0.42 + hash(i + 9) * 14, 15 + 10 * hash(i + 3), 0.5 + hash(i + 5) * 2.1); }
    for (const [fx, fy, fr, fc] of [[-58, -146, 9, '#d8437f'], [-27, -163, 11, '#e8622f'], [8, -172, 9, '#d8437f'], [39, -156, 11, '#c23ab0'], [70, -143, 8, '#e8622f'], [-19, -92, 7, '#d8437f'], [18, -14, 7, '#c23ab0']]) {
      const open = 1 + 0.14 * Math.sin(G.t * 1.6 + fx); ctx.fillStyle = fc; for (let k = 0; k < 6; k++) leaf(ctx, fx, fy, fr * open, k * Math.PI / 3 + fx);
      ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.arc(fx, fy, fr * 0.27, 0, 7); ctx.fill();
    }
  }
  if (t.kind === 'king') { // a scarecrow that grew too big for its field
    const flap = Math.sin(G.t * 3) * 3 + clamp(-t.vx * 0.03, -10, 10), straw = (x, y, a, n, len) => { ctx.strokeStyle = '#d9a640'; ctx.lineWidth = 1.7; for (let i = 0; i < n; i++) { const q = a + (i / (n - 1) - 0.5) * 1.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(q) * len * (0.7 + 0.5 * hash(i + x)), y + Math.sin(q) * len * (0.7 + 0.5 * hash(i + y))); ctx.stroke(); } }; // one path per straw: a fan in a single path crashes some graphics drivers
    ctx.strokeStyle = '#4a2f1c'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(-76, -33); ctx.lineTo(76, -37); ctx.stroke();
    straw(-74, -33, Math.PI, 9, 19); straw(74, -37, 0, 9, 19);
    ctx.fillStyle = t.hurt > 0 ? '#7a3430' : '#54333a'; ctx.beginPath(); ctx.moveTo(-72, -43); ctx.lineTo(-24, -42); ctx.lineTo(24, -44); ctx.lineTo(72, -47); ctx.lineTo(73, -25); ctx.lineTo(30, -23); ctx.lineTo(38 + flap, 3); ctx.lineTo(27 + flap, -5); ctx.lineTo(18 + flap, 5); ctx.lineTo(6, -5); ctx.lineTo(-6, 4); ctx.lineTo(-17 + flap, -6); ctx.lineTo(-27 + flap, 4); ctx.lineTo(-37 + flap, -4); ctx.lineTo(-29, -22); ctx.lineTo(-73, -21); ctx.fill();
    ctx.strokeStyle = '#6f4a4c'; ctx.lineWidth = 1.5; ctx.beginPath(); for (let x = -60; x < 70; x += 15) { ctx.moveTo(x, -43); ctx.lineTo(x, -24); } ctx.moveTo(-70, -34); ctx.lineTo(70, -37); ctx.stroke();
    ctx.fillStyle = '#8a6a34'; ctx.fillRect(-29, -20, 58, 4); // rope belt
    ctx.fillStyle = '#b08d58'; ctx.beginPath(); ctx.moveTo(-25, -83); ctx.quadraticCurveTo(0, -95, 25, -83); ctx.quadraticCurveTo(31, -60, 20, -41); ctx.quadraticCurveTo(0, -35, -20, -41); ctx.quadraticCurveTo(-31, -60, -25, -83); ctx.fill();
    ctx.fillStyle = '#8f6f42'; ctx.fillRect(9, -82, 11, 10); ctx.strokeStyle = '#3a2413'; ctx.lineWidth = 1.2; ctx.strokeRect(9, -82, 11, 10);
    straw(-14, -40, Math.PI * 0.6, 7, 13); straw(14, -40, Math.PI * 0.4, 7, 13);
  }
  if (t.kind === 'pale') { // glazed in ice
    ctx.fillStyle = 'rgba(190,232,250,.28)'; ctx.beginPath(); ctx.moveTo(-33, 0); ctx.lineTo(-30, -160); ctx.lineTo(-10, -160); ctx.lineTo(-16, 0); ctx.fill();
    ctx.fillStyle = '#cdeeff'; ctx.beginPath(); for (let i = 0; i < 24; i++) { const x = (hash(i) - 0.5) * 300, y = -175 - (1 - Math.abs(x) / 160) * 200 * hash(i + 7), q = 13 + 18 * hash(i + 3); ctx.moveTo(x - 3.5, y); ctx.lineTo(x, y + q); ctx.lineTo(x + 3.5, y); } ctx.fill();
    ctx.beginPath(); for (let i = -3; i <= 3; i++) { ctx.moveTo(i * 9 - 5, -430); ctx.lineTo(i * 11, -462 + Math.abs(i) * 8); ctx.lineTo(i * 9 + 5, -430); } ctx.fill();
  }
  if (t.kind === 'mother') { // the ones she kept
    ctx.fillStyle = '#0b1210'; ctx.strokeStyle = '#4c5f48'; ctx.lineWidth = 1;
    for (const [hx, len] of [[-74, 62], [-48, 84], [46, 72], [76, 52]]) {
      const sway = Math.sin(G.t * 0.9 + hx) * 4, y = -142 + len;
      ctx.beginPath(); ctx.moveTo(hx, -128); ctx.lineTo(hx + sway, y); ctx.stroke();
      ctx.beginPath(); ctx.arc(hx + sway, y + 3, 3.2, 0, 7); ctx.fill(); ctx.fillRect(hx + sway - 3, y + 5, 6, 12); ctx.fillRect(hx + sway - 2.5, y + 16, 2, 8); ctx.fillRect(hx + sway + 0.7, y + 16, 2, 8);
    }
  }
  if (t.kind === 'birch') { // dark scars in pale bark
    ctx.strokeStyle = '#15171a'; ctx.lineWidth = 2; ctx.beginPath();
    for (let y = -20; y > -130; y -= 9) { const h = hash(t.seed + y), x = h < 0.5 ? -5 : 1; ctx.moveTo(x, y); ctx.lineTo(x + 3 + h * 4, y - 1); }
    ctx.stroke();
  }
  if (t.kind !== 'sapling' && t.awake) { // jagged mouth, opens wide before an attack
    const { mouthW: mw, mouthY: my } = S.face, open = (Math.min(6, mw * 0.8) + tell * 9) * (t.kind === 'redwood' ? 2.4 : 1) + Math.sin(G.t * 5) * 1.2;
    ctx.fillStyle = '#090304'; ctx.beginPath(); ctx.moveTo(-mw, my);
    for (let i = 1; i <= 6; i++) ctx.lineTo(-mw + mw * i / 3, my + (i % 2 ? -open * 0.5 : open * 0.1));
    for (let i = 5; i >= 0; i--) ctx.lineTo(-mw + mw * i / 3, my + (i % 2 ? open * 1.5 : open * 0.7));
    ctx.fill();
  }
  ctx.restore();
}
function hat(x, y) { ctx.fillStyle = '#17181b'; ctx.fillRect(x - 11, y - 1, 22, 3); ctx.fillRect(x - 6, y - 8, 12, 8); }
function drawHattedTree(x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.strokeStyle = '#4b3a30';
  strokeShape(ctx, scenery[0], G.t, 4, 190); ctx.scale(2, 2); hat(0, -42); ctx.restore();
}
function drawShield(x, y, s, wear) { // a slab of bark; wear counts the hits taken
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath(); ctx.moveTo(-8, -13); ctx.quadraticCurveTo(0, -17, 8, -13); ctx.lineTo(8, 3); ctx.quadraticCurveTo(6, 12, 0, 16); ctx.quadraticCurveTo(-6, 12, -8, 3); ctx.closePath();
  ctx.fillStyle = '#5b4632'; ctx.fill(); ctx.strokeStyle = GLOW.shield; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.strokeStyle = '#130d08'; ctx.lineWidth = 1.8; ctx.beginPath();
  if (wear > 0) { ctx.moveTo(8, -8); ctx.lineTo(1, -5); ctx.lineTo(3, 0); ctx.lineTo(-3, 4); }
  if (wear > 1) { ctx.moveTo(-7, -11); ctx.lineTo(-3, -4); ctx.lineTo(-7, 1); ctx.moveTo(1, 14); ctx.lineTo(2, 7); ctx.lineTo(7, 4); }
  ctx.stroke(); ctx.restore();
}
function drawPlayer() {
  const p = G.p, x = p.x - G.cam, face = facing(p);
  if (G.mode === 'title') return;
  if (G.mode === 'dead') {
    ctx.fillStyle = '#0d0e10'; ctx.beginPath(); ctx.ellipse(x, p.y - 5, 25, 7, 0, 0, 7); ctx.fill();
    if (G.deadT > 0.5) drawHattedTree(x, p.y, clamp((G.deadT - 0.5) / 2.2, 0.01, 1) * 0.75);
    return;
  }
  if (p.inv > 0 && !p.held && Math.floor(G.t * 18) % 2) return;
  ctx.save(); ctx.translate(x, p.y); ctx.scale(face, 1);
  const k = p.ground ? Math.sin(p.walk) * Math.min(1, Math.abs(p.vx) / 120) : 0.7, dir = Math.sign(p.vx) * face || 1;
  ctx.strokeStyle = '#1d2025'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, -21); ctx.lineTo(s * k * 6 * dir + 2, -11); ctx.lineTo(s * k * 11 * dir, -2); ctx.stroke(); }
  const flap = Math.sin(G.t * 8) * 1.5 - clamp(p.vx * face, -200, 200) * 0.05;
  ctx.fillStyle = '#3d4148'; ctx.beginPath(); ctx.moveTo(-7, -42); ctx.lineTo(7, -42); ctx.lineTo(9, -15); ctx.lineTo(-10 + flap, -11); ctx.fill();
  ctx.fillStyle = '#b09a86'; ctx.beginPath(); ctx.arc(1, -47, 6, 0, 7); ctx.fill();
  hat(0, -51);
  if (G.shield) drawShield(11, -25, 0.95, SHIELD.hits - G.shield);
  if (p.held) { // vines around the chest
    ctx.strokeStyle = '#7d9a5f'; ctx.lineWidth = 2.5; ctx.beginPath();
    for (const y of [-37, -30, -23]) { ctx.moveTo(-10, y); ctx.quadraticCurveTo(0, y + 5, 10, y - 2); }
    ctx.stroke();
  }
  ctx.translate(0, -34); ctx.rotate(face > 0 ? p.aim : Math.PI - p.aim);
  ctx.strokeStyle = '#4c5159'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(13, 1); ctx.stroke();
  GUN_ART[G.weapon]();
  if (G.muzzle > 0) { ctx.fillStyle = '#ffe2a0'; ctx.beginPath(); ctx.moveTo(27, -5); ctx.lineTo(27 + rand(13, 24), -2); ctx.lineTo(27, 2); ctx.fill(); }
  ctx.restore();
}
function drawGrave() { // the tree that grew where you last died
  const x = G.grave - G.cam;
  if (G.grave && G.mode !== 'dead' && !G.practice && x > -150 && x < W + 150 && groundAt(G.grave)) drawHattedTree(x, GY, 0.75);
}
function drawDarkness() {
  const c = dctx, p = G.p, px = p.x - G.cam, py = p.y - 34;
  c.setTransform(0.5, 0, 0, 0.5, 0, 0); c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, W, H); c.fillStyle = `rgba(${LEVELS[G.level].shade},${LEVELS[G.level].dark * (1 - 0.6 * lightning())})`; c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, a) => {
    if (x < -r || x > W + r) return;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  };
  if (G.mode !== 'title') hole(px, py, 125, 0.75);
  if (G.mode === 'play' || G.mode === 'pause') {
    const flick = hash(Math.floor(G.t * 14)) < 0.035 ? 0.45 : 1;
    const g = c.createRadialGradient(px, py, 10, px, py, 560);
    g.addColorStop(0, `rgba(0,0,0,${0.95 * flick})`); g.addColorStop(0.6, `rgba(0,0,0,${0.7 * flick})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.globalAlpha = 0.62;
    for (const s of [0.36, 0.27]) { c.beginPath(); c.moveTo(px, py); c.arc(px, py, 560, p.aim - s, p.aim + s); c.fill(); }
    c.globalAlpha = 1;
  }
  if (G.muzzle > 0) hole(px, py, 290, 0.6);
  for (const k of G.pickups) hole(k.x - G.cam, k.y, 85, 0.8);
  for (const t of G.trees) if (t.burn > 0) hole(t.x - G.cam, t.y - KINDS[t.kind].h * 0.4, 90 + KINDS[t.kind].h * 0.6, 0.75 * Math.min(1, t.burn));
  for (const t of G.trees) if (t.awake) hole(t.x - G.cam, t.y - (KINDS[t.kind].boss ? 130 : 60), KINDS[t.kind].boss ? 330 : t.kind === 'sapling' ? 45 : 120, isTell(t) ? 0.7 : KINDS[t.kind].boss ? 0.55 : 0.35);
  for (const h of G.hazards) hole(h.x - G.cam, h.delay > 0 ? GY : h.type === 'cone' ? h.y : GY - 30, 60, 0.7);
  for (const h of G.fires) hole(h.x - G.cam, GY - 10, 75, 0.7);
  for (const z of G.zones) for (const k of [0.2, 0.8]) hole(z.x + z.w * k - G.cam, GY - 20, 170, z.delay > 0 ? 0.3 : 0.6);
  for (const n of G.needles) if (n.type) hole(n.x - G.cam, n.y, 60, 0.6);
  for (const b of G.blades) hole(b.x - G.cam, b.y, 50, 0.6);
  for (const t of G.trees) if (t.vine) hole(t.vine.x - G.cam, t.vine.y, 70, 0.6);
  for (const w of G.waves) if (!(w.wait > 0)) hole(w.x - G.cam, GY - 8, 60, 0.8);
  ctx.drawImage(dark, 0, 0, W, H);
}
function drawFlame(x, y, w, h, seed) {
  const tip = Math.sin(G.t * 9 + seed) * w * 0.35; h *= 0.85 + 0.2 * Math.sin(G.t * 13 + seed * 2);
  for (const [k, color] of [[1, GLOW.ember], [0.55, '#ffd98a']]) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x + tip * k, y - h * k);
    ctx.quadraticCurveTo(x + w * 0.9 * k, y - h * 0.4 * k, x + w * 0.5 * k, y); ctx.lineTo(x - w * 0.5 * k, y);
    ctx.quadraticCurveTo(x - w * 0.9 * k, y - h * 0.4 * k, x + tip * k, y - h * k); ctx.fill();
  }
}
function drawGlows() { // everything here stays visible in the dark
  const p = G.p, px = p.x - G.cam, py = p.y - 34;
  // Watchers: more of them the angrier the forest gets. They shut their eyes when lit.
  const total = Object.values(G.anger).reduce((a, b) => a + b, 0), off = G.cam * 0.42;
  for (let i = Math.floor(off / 90) - 1; i * 90 < off + W + 90; i++) {
    if (hash(i * 3.3) > 0.07 + total * 0.05) continue;
    const x = i * 90 + hash(i) * 60 - off, y = 235 + hash(i + 9) * 140;
    const lit = G.mode === 'play' && Math.cos(Math.atan2(y - py, x - px) - p.aim) > 0.9;
    if (lit || Math.sin(G.t * 0.7 + i * 2) > 0.93) continue;
    eyes(x, y, 5, 1.7, `rgba(205,190,140,${0.3 + 0.2 * Math.sin(G.t + i)})`);
  }
  for (const c of G.crows) { // scarecrow eyes: only when your light is off them
    const x = c.x - G.cam, y = GY - 93, lit = Math.cos(Math.atan2(y - py, x - px) - p.aim) > 0.93 && Math.abs(x - px) < 420;
    if (!lit && x > -40 && x < W + 40) eyes(x + (G.p.x < c.x ? -2 : 2), y, 3.8, 1.9, '#ffcf6a');
  }
  for (const t of G.trees) if (t.burn > 0) { // flames climb the tree, dying down as the burn runs out
    const S = KINDS[t.kind], n = t.kind === 'sapling' ? 3 : S.boss ? 11 : 7, fade = Math.min(1, t.burn);
    ctx.shadowColor = GLOW.ember; ctx.shadowBlur = 12;
    for (let i = 0; i < n; i++) drawFlame(t.x - G.cam + (hash(t.seed + i) - 0.5) * S.hw * 2, footing(t) - S.h * 0.85 * i / n, (6 + S.hw * 0.22) * fade, (14 + S.hw * 0.6) * fade, t.seed + i * 1.7);
    ctx.shadowBlur = 0;
  }
  for (const t of G.trees) {
    const x = t.x - G.cam;
    if (x < -90 || x > W + 90 || (KINDS[t.kind].boss && !t.awake)) continue;
    if (t.kind === 'sapling') { if (t.awake) eyes(x, t.y - 25, 3.6, 1.8, '#ffdf9a'); continue; }
    const S = KINDS[t.kind], oak = t.kind === 'oak', big = oak || t.kind === 'willow', F = S.face, k = S.scale || 1, K = S.boss ? 1.7 : 1, tell = isTell(t);
    // Heartwood knot: the glow tells you which upgrade this tree is carrying.
    ctx.globalAlpha = 0.65 + 0.3 * Math.sin(G.t * (t.awake ? 6 : 2) + t.seed); ctx.fillStyle = GLOW[S.drop];
    ctx.shadowColor = GLOW[S.drop]; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.ellipse(x, footing(t) - 17 * (S.boss ? 1.25 : 1), (big ? 5 : 3.2) * K, (big ? 7 : 5) * K, 0, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
    if (t.awake) eyes(x, footing(t) + F.eyeY * k - (tell && oak ? 8 : 0), F.gap * k, F.r * k * (tell ? 1.45 : 1), tell ? '#ff3b2e' : '#ffd27a', clamp(1 - t.wakeT * 3, 0, 1));
    ctx.shadowBlur = 0;
    if (t.kind === 'king') { // burning crown and cracks
      ctx.shadowColor = '#ff7a2e'; ctx.shadowBlur = 16; ctx.fillStyle = '#ff8a3a'; ctx.beginPath();
      for (let i = -4; i <= 4; i++) { const fx = x + i * 17, top = t.y - 235 + Math.abs(i) * 8, h = 26 + 16 * Math.sin(G.t * 11 + i * 2.3); ctx.moveTo(fx - 7, top); ctx.quadraticCurveTo(fx - 3, top - h * 0.5, fx + Math.sin(G.t * 7 + i) * 5, top - h); ctx.quadraticCurveTo(fx + 5, top - h * 0.4, fx + 7, top); }
      ctx.fill();
      ctx.strokeStyle = '#ff6a22'; ctx.lineWidth = 2; ctx.beginPath();
      for (const [cx, cy] of [[-34, -18], [31, -12], [-14, -128], [16, -134]]) { ctx.moveTo(x + cx, t.y + cy); ctx.lineTo(x + cx + 5, t.y + cy - 12); ctx.lineTo(x + cx - 2, t.y + cy - 21); ctx.lineTo(x + cx + 4, t.y + cy - 32); }
      ctx.stroke(); ctx.shadowBlur = 0;
    }
    if (t.hp < t.max && !S.boss) { ctx.fillStyle = '#000a'; ctx.fillRect(x - 24, t.y - S.h - 24, 48, 4); ctx.fillStyle = '#a2222b'; ctx.fillRect(x - 24, t.y - S.h - 24, 48 * t.hp / t.max, 4); }
  }
  for (const k of G.pickups) {
    if (k.type === 'ember') {
      ctx.shadowColor = GLOW.ember; ctx.shadowBlur = 20; drawFlame(k.x - G.cam, k.y + 12 + Math.sin(k.t * 4) * 4, 15, 30, 0); ctx.shadowBlur = 0; continue;
    }
    if (k.type === 'shield') {
      ctx.shadowColor = GLOW.shield; ctx.shadowBlur = 18; drawShield(k.x - G.cam, k.y + Math.sin(k.t * 4) * 4, 0.9, 0); ctx.shadowBlur = 0; continue;
    }
    const x = k.x - G.cam, y = k.y + Math.sin(k.t * 4) * 4, r = k.type === 'heal' ? 4 : k.type === 'heart' ? 13 + Math.sin(k.t * 9) * 2 : 7;
    ctx.fillStyle = GLOW[k.type]; ctx.shadowColor = GLOW[k.type]; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 1.45, 0.3, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  }
  ctx.lineCap = 'round';
  for (const t of G.trees) if (t.vine) {
    const o = vineRoot(t), v = t.vine, x1 = o.x - G.cam, x2 = v.x - G.cam, sag = v.hold ? 14 : Math.sin(G.t * 22) * 26;
    ctx.strokeStyle = '#7d9a5f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x1, o.y); ctx.quadraticCurveTo((x1 + x2) / 2, (o.y + v.y) / 2 + sag, x2, v.y); ctx.stroke();
    ctx.lineWidth = 2; ctx.beginPath();
    for (let i = -1; i <= 1; i++) { const a = Math.atan2(v.y - o.y, x2 - x1) + i * 0.6; ctx.moveTo(x2, v.y); ctx.lineTo(x2 + Math.cos(a) * 13, v.y + Math.sin(a) * 13); }
    ctx.stroke();
  }
  for (const b of [...G.blades, ...G.bullets.filter(b => b.type === 'blade')]) { // spinning crescent of bark, blue once it's yours
    ctx.save(); ctx.translate(b.x - G.cam, b.y); ctx.rotate(G.t * 19); ctx.fillStyle = b.type ? GLOW.shield : '#ece8d8';
    ctx.beginPath(); ctx.moveTo(-13, 0); ctx.quadraticCurveTo(0, -15, 13, 0); ctx.quadraticCurveTo(0, -6, -13, 0); ctx.fill(); ctx.restore();
  }
  ctx.strokeStyle = '#d8e2ad'; ctx.lineWidth = 2.5; ctx.beginPath();
  for (const n of G.needles) if (!n.type) { ctx.moveTo(n.x - G.cam, n.y); ctx.lineTo(n.x - G.cam - n.vx * 0.045, n.y - n.vy * 0.045); }
  ctx.stroke();
  ctx.strokeStyle = '#ffe3a1'; ctx.lineWidth = 2 + Math.min(4, G.levels[G.weapon] * 0.5); ctx.beginPath();
  for (const b of G.bullets) if (!b.type && !b.burn && !b.look) { ctx.moveTo(b.x - G.cam, b.y); ctx.lineTo(b.x - G.cam - b.vx * 0.016, b.y - b.vy * 0.016); }
  ctx.stroke();
  ctx.strokeStyle = GLOW.ember; ctx.lineWidth = 5 + Math.min(4, G.levels[G.weapon] * 0.5); ctx.beginPath();
  for (const b of G.bullets) if (b.burn && !b.look) { ctx.moveTo(b.x - G.cam, b.y); ctx.lineTo(b.x - G.cam - b.vx * 0.024, b.y - b.vy * 0.024); }
  ctx.stroke();
  ctx.strokeStyle = GLOW.shield; ctx.lineWidth = 2.5; ctx.beginPath();
  for (const b of G.bullets) if (b.type === 'needle') { ctx.moveTo(b.x - G.cam, b.y); ctx.lineTo(b.x - G.cam - b.vx * 0.03, b.y - b.vy * 0.03); }
  ctx.stroke();
  drawSpecialShots();
  const orb = (o, color, rad) => { ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(o.x - G.cam, o.y, rad + Math.sin(G.t * 13 + o.x * 0.05) * 1.5, 0, 7); ctx.fill(); ctx.shadowBlur = 0; };
  const ORB = { fire: ['#ff8a3a', 7], spore: ['#b7d08a', 9], nut: ['#c99a5c', 8], apple: ['#ff4a3c', 9], shard: ['#bfeaff', 6] };
  for (const n of G.needles) if (n.type === 'snowball') {
    const x = n.x - G.cam; ctx.fillStyle = '#dcebf5'; ctx.beginPath(); ctx.arc(x, n.y, n.r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8fb0c6'; ctx.lineWidth = 3; for (let i = 0; i < 3; i++) { const a = n.x / n.r + i * 2.1; ctx.beginPath(); ctx.arc(x + Math.cos(a) * n.r * 0.45, n.y + Math.sin(a) * n.r * 0.45, n.r * 0.3, a, a + 2.4); ctx.stroke(); }
  }
  for (const n of G.needles) if (n.type && n.type !== 'snowball') orb(n, ...ORB[n.type]);
  for (const b of G.bullets) if (b.type && b.type !== 'needle' && b.type !== 'blade') orb(b, GLOW.shield, 8);
  for (const h of G.hazards) {
    const x = h.x - G.cam;
    if (h.delay > 0) { // warning mark
      ctx.strokeStyle = `rgba(255,80,60,${clamp(1 - h.delay, 0.15, 0.9)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, GY + 1, 20, 4, 0, 0, 7); ctx.stroke();
    } else if (h.type === 'cone') {
      if (h.skin) { ctx.fillStyle = '#c8ecff'; ctx.beginPath(); ctx.moveTo(x - 9, h.y - 22); ctx.lineTo(x + 9, h.y - 22); ctx.lineTo(x, h.y + 24); ctx.fill(); ctx.fillStyle = '#7fb9d8'; ctx.beginPath(); ctx.moveTo(x + 1, h.y - 22); ctx.lineTo(x + 9, h.y - 22); ctx.lineTo(x, h.y + 24); ctx.fill(); continue; }
      ctx.fillStyle = '#a8734a'; ctx.beginPath(); ctx.ellipse(x, h.y, 9, 15, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#4a2c1a'; ctx.lineWidth = 1.5; ctx.beginPath(); for (let i = -8; i <= 8; i += 5) { ctx.moveTo(x - 8, h.y + i - 3); ctx.lineTo(x, h.y + i + 2); ctx.lineTo(x + 8, h.y + i - 3); } ctx.stroke();
    } else {
      const top = GY - 82 * Math.min(1, h.life * 6);
      ctx.fillStyle = h.skin ? '#b5e2f7' : '#8a6a4c'; ctx.beginPath(); ctx.moveTo(x - 15, GY + 3); ctx.quadraticCurveTo(x - 7, GY - 34, x + 5, top); ctx.quadraticCurveTo(x + 9, GY - 30, x + 15, GY + 3); ctx.fill();
    }
  }
  for (const t of G.trees) if (t.feet) for (const o of t.feet) if (o.t < 1) {
    const x = o.to - G.cam, k = clamp((WALK.warn - o.wait + o.t * WALK.swing) / (WALK.warn + WALK.swing), 0, 1), blink = 0.75 + 0.25 * Math.sin(G.t * 26);
    const beam = ctx.createLinearGradient(0, GY - 190, 0, GY); beam.addColorStop(0, 'rgba(255,60,40,0)'); beam.addColorStop(1, `rgba(255,60,40,${(0.4 + k * 0.45) * blink})`);
    ctx.fillStyle = beam; ctx.fillRect(x - 27, GY - 190, 54, 190);
    ctx.fillStyle = `rgba(255,70,45,${(0.7 + k * 0.3) * blink})`; ctx.beginPath(); ctx.ellipse(x, GY + 2, 29, 8, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ff2a1a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(x, GY + 2, 29 + (1 - k) * 46, 8 + (1 - k) * 11, 0, 0, 7); ctx.stroke(); // closes on the spot as the foot comes down
  }
  for (const z of G.zones) {
    const x = z.x - G.cam, ledges = G.ledges.filter(l => l.x + l.w > z.x && l.x < z.x + z.w).map(l => [Math.max(l.x, z.x) - G.cam, Math.min(l.x + l.w, z.x + z.w) - G.cam, l.y]);
    for (const [a, b, y] of [[x, x + z.w, GY], ...ledges]) {
      if (b < -20 || a > W + 20) continue;
      if (z.delay > 0) { // the ground heats up first
        const k = 1 - z.delay / SCORCH.warn;
        ctx.fillStyle = `rgba(255,${60 + k * 70},30,${0.25 + k * 0.4 + 0.12 * Math.sin(G.t * 22)})`; ctx.fillRect(a, y - 2, b - a, 7);
        for (let i = 0; i < (b - a) / 22; i++) { const q = (G.t * (0.7 + hash(i + z.x)) + hash(i)) % 1; ctx.fillRect(a + i * 22 + hash(i + 4) * 18, y - q * 55 * k, 2, 5); }
        if (z.flee && y === GY) { // arrows toward the strip that stays safe
          ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = 5; ctx.beginPath();
          for (let i = 0; i < 6; i++) { const q = ((i / 6 + G.t * 0.9) % 1), ax = z.flee > 0 ? a + q * (b - a) : b - q * (b - a); ctx.moveTo(ax - z.flee * 8, GY - 112); ctx.lineTo(ax + z.flee * 5, GY - 100); ctx.lineTo(ax - z.flee * 8, GY - 88); }
          ctx.stroke();
        }
      } else {
        const fade = Math.min(1, z.life * 2, (SCORCH.burn - z.life) * 5);
        for (let i = 0, n = Math.ceil((b - a) / 23); i < n; i++) drawFlame(a + (i + 0.5) * (b - a) / n, y + 3, 17, (26 + hash(i + z.x) * 20) * fade, i * 2.1);
      }
    }
  }
  ctx.fillStyle = '#ff8a3a'; ctx.beginPath();
  for (const h of G.fires) for (let i = -1; i <= 1; i++) { const x = h.x - G.cam + i * 11, t = (17 + 9 * Math.sin(G.t * 14 + i * 2 + h.x)) * Math.min(1, h.life * 2); ctx.moveTo(x - 6, GY + 2); ctx.quadraticCurveTo(x - 3, GY - t * 0.5, x, GY - t); ctx.quadraticCurveTo(x + 4, GY - t * 0.4, x + 6, GY + 2); }
  ctx.fill();
  const weather = LEVELS[G.level].weather;
  if (weather === 'snow') {
    ctx.fillStyle = 'rgba(225,238,248,.6)';
    for (let i = 0; i < 110; i++) { const y = (hash(i) * 600 + G.t * (34 + hash(i + 3) * 55)) % 600 - 30, x = ((hash(i + 7) * 1100 - G.cam * (0.5 + hash(i + 1) * 0.5) - G.t * 22 + Math.sin(G.t * 0.9 + i) * 16) % 1000 + 1000) % 1000 - 20, z = 1.2 + hash(i + 11) * 2; ctx.fillRect(x, y, z, z); }
  } else if (weather === 'rain') {
    ctx.strokeStyle = 'rgba(160,190,185,.16)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 0; i < 70; i++) { const y = (hash(i) * 700 + G.t * (620 + hash(i + 3) * 260)) % 600 - 40, x = ((hash(i + 7) * 1100 - G.cam * 0.7 - y * 0.12) % 1000 + 1000) % 1000 - 20; ctx.moveTo(x, y); ctx.lineTo(x - 2.5, y + 19); }
    ctx.stroke();
  } else if (weather === 'embers') {
    for (let i = 0; i < 45; i++) { const y = 560 - (hash(i) * 600 + G.t * (28 + hash(i + 3) * 60)) % 600, x = ((hash(i + 7) * 1100 - G.cam * 0.6 + Math.sin(G.t + i) * 22) % 1000 + 1000) % 1000 - 20; ctx.fillStyle = `rgba(255,${120 + i * 2},60,${0.25 + 0.35 * hash(i + Math.floor(G.t * 6))})`; ctx.fillRect(x, y, 2.2, 2.2); }
  }
  ctx.strokeStyle = '#a3644c'; ctx.lineWidth = 4; ctx.beginPath();
  for (const w of G.waves) if (!(w.wait > 0)) for (let i = 0; i < 4; i++) {
    const x = w.x - G.cam - w.dir * i * 10, h = (30 - i * 6) * (0.8 + 0.3 * Math.sin(G.t * 30 + i));
    ctx.moveTo(x, GY + 2); ctx.lineTo(x + w.dir * 7, GY - h);
  }
  ctx.stroke();
}
function text(s, x, y, size, color, align = 'left') {
  ctx.font = `${size}px Georgia, "Times New Roman", serif`; ctx.textAlign = align;
  ctx.fillStyle = '#000b'; ctx.fillText(s, x + 1, y + 1.5); ctx.fillStyle = color; ctx.fillText(s, x, y);
}
function drawBlocks(label, y, value, count, color) { // value is in blocks; a fraction part-fills the last one
  text(label, 20, y, 15, color);
  const step = Math.min(20, 280 / count), bw = step - 4; // long rows squeeze to stay clear of the distance
  for (let i = 0; i < count; i++) {
    const x = 70 + i * step;
    ctx.fillStyle = '#343a3c'; ctx.fillRect(x, y - 10, bw, 8);
    ctx.fillStyle = color; ctx.fillRect(x, y - 10, bw * clamp(value - i, 0, 1), 8);
  }
}
// Small bars. When a row is full it starts again from the left in a paler shade, so there is no ceiling.
function drawPips(x, y, value, count, color, w = 9, h = 8) {
  const lap = Math.max(0, Math.ceil(value / count) - 1), fill = value - lap * count;
  for (let i = 0; i < count; i++) {
    const px = x + i * (w + 2);
    ctx.fillStyle = lap ? color : '#343a3c'; ctx.fillRect(px, y - h - 1, w, h);
    ctx.fillStyle = color; ctx.fillRect(px, y - h - 1, w * clamp(fill - i, 0, 1), h);
    if (lap && fill > i) { ctx.fillStyle = `rgba(255,255,255,${Math.min(0.85, 0.35 + lap * 0.2)})`; ctx.fillRect(px, y - h - 1, w * clamp(fill - i, 0, 1), h); }
  }
}
function drawLives(y) { // one hat per life
  text('Lives', 20, y, 15, '#d9c9a0');
  for (let i = 0; i < PLAYER.lives; i++) {
    const on = i < G.lives, going = i === G.lives && G.lostT > 0, x = 81 + i * 29, yy = y - 3 - (going ? (1.2 - G.lostT) * 22 : 0);
    ctx.globalAlpha = going ? clamp(G.lostT, 0, 1) : 1; ctx.fillStyle = on || going ? '#e6d3a3' : '#343a3c';
    ctx.fillRect(x - 11, yy - 1, 22, 3.5); ctx.fillRect(x - 6, yy - 10, 12, 10);
    if (on || going) { ctx.fillStyle = '#8d1f22'; ctx.fillRect(x - 6, yy - 4, 12, 2.5); }
    ctx.globalAlpha = 1;
  }
}
const LEVEL_SPAN = () => LEVELS[0].length + BOSS.arena + BOSS.runout;
function drawJourney(x, y, w, at, mark) { // the whole forest, one segment per level
  const n = LEVELS.length, sw = w / n;
  for (let i = 0; i < n; i++) { ctx.fillStyle = '#343a3c'; ctx.fillRect(x + i * sw, y, sw - 4, 9); ctx.fillStyle = '#d8a08f'; ctx.fillRect(x + i * sw, y, (sw - 4) * clamp(at * n - i, 0, 1), 9); }
  if (mark > 0) { ctx.fillStyle = '#e6dfc6'; ctx.fillRect(x + clamp(mark, 0, 1) * w - 2, y - 5, 3, 19); }
}
function drawHud() {
  const p = G.p;
  drawLives(30);
  drawBlocks('Health', 51, p.hp / 10, p.max / 10, p.hp < 35 ? '#ff3b40' : '#c2434b');
  const stats = [['Rapid', G.rapid, Math.ceil(Math.log(GUN.maxRate / GUN.rate) / Math.log(UPGRADE.rapid)), GLOW.rapid], ['Spread', G.spread, UPGRADE.maxPellets - 1, GLOW.spread], ['Pierce', G.pierce, 6, GLOW.pierce]];
  if (G.swift) stats.push(['Swift', G.swift, SWIFT.max, GLOW.swift]);
  if (G.vigor) stats.push(['Vigor', G.vigor, VIGOR.max, GLOW.vigor]);
  stats.forEach(([name, v, n, c], i) => { const x = i % 2 ? 182 : 20, y = 71 + (i >> 1) * 19; text(name, x, y, 15, c); drawPips(x + 50, y, name === 'Pierce' ? v : Math.min(v, n), n, c); });
  drawArsenal();
  let y = 71 + (Math.ceil(stats.length / 2) - 1) * 19;
  if (G.shield) drawBlocks('Shield', y += 20, G.shield, SHIELD.hits, GLOW.shield);
  if (G.ember) drawBlocks('Fire', y += 20, G.ember / FIRE.shots * 10, 10, GLOW.ember);
  text(LEVELS[G.level].name, W / 2, 30, 16, '#b9b7a8', 'center');
  { // how far to the boss; the eyes at the end open when you reach it
    const left = W / 2 - 90, k = clamp((p.x - G.levelX - 400) / LEVELS[G.level].length, 0, 1), done = G.arena && G.arena.done;
    ctx.fillStyle = '#343a3c'; ctx.fillRect(left, 39, 180, 6); ctx.fillStyle = '#b9b7a8'; ctx.fillRect(left, 39, 180 * k, 6);
    ctx.fillStyle = done ? '#4a5052' : '#e8453f'; for (const e of [0, 11]) { ctx.beginPath(); ctx.ellipse(left + 194 + e, 42, 4, G.fight ? 3.4 : 1.6, 0, 0, 7); ctx.fill(); }
  }
  text('Anger', W - 20, 27, 14, '#97998f', 'right');
  Object.keys(SPECIES).filter(k => G.anger[k] || k === 'sapling' || LEVELS[G.level].trees[k]).forEach((k, i) => {
    const a = G.anger[k], y = 47 + i * 19;
    text(SPECIES[k].name, W - 100, y, 15, a ? '#e2b4a2' : '#97998f', 'right');
    drawPips(W - 92, y, a, 5, '#d13530', 12, 7);
  });
  if (G.fight) {
    text(G.fight.second && G.fight.grudge ? `${BOSSES[G.fight.kind].name}, with the ${SPECIES[G.fight.grudge].name.toLowerCase()}' grudge` : BOSSES[G.fight.kind].name, W / 2, 497, 18, '#e2b4a2', 'center');
    const n = 24, left = W / 2 - n * 10;
    for (let i = 0; i < n; i++) { ctx.fillStyle = '#343a3c'; ctx.fillRect(left + i * 20, 508, 16, 9); ctx.fillStyle = '#d13530'; ctx.fillRect(left + i * 20, 508, 16 * clamp(G.fight.hp / G.fight.max * n - i, 0, 1), 9); }
  }
  if (G.card > 0 && !G.fight && G.mode !== 'cheat') {
    ctx.globalAlpha = clamp(G.card, 0, 1);
    text(['I', 'II', 'III', 'IV'][G.level], W / 2, 190, 26, '#b0685c', 'center'); text(LEVELS[G.level].name, W / 2, 240, 48, '#d9d3bd', 'center');
    ctx.globalAlpha = 1;
  }
  if (p.held && G.mode === 'play') { const x = clamp(p.x - G.cam, 140, W - 140); text('Tap jump to tear free', x, p.y - 90, 19, '#e6dfc6', 'center'); drawPips(x - GRAB.struggles * 12 + 1, p.y - 72, p.struggle, GRAB.struggles, '#9fd8a0', 22, 8); }
  if (G.msgT > 0) { ctx.globalAlpha = clamp(G.msgT, 0, 1); text(G.msg, W / 2, 130, 25, '#d8a08f', 'center'); ctx.globalAlpha = 1; }
}
function drawOverlay() {
  if (G.mode === 'play') return;
  ctx.fillStyle = G.mode === 'dead' || G.mode === 'won' ? `rgba(8,1,2,${clamp(G.deadT * 0.3, 0, 0.5)})` : `rgba(2,3,5,${G.mode === 'title' ? 0.45 : 0.72})`; ctx.fillRect(0, 0, W, H);
  if (G.mode === 'title') {
    text('HEARTWOOD', W / 2, 190, 68, '#d9d3bd', 'center');
    text('The forest keeps count.', W / 2, 228, 21, '#b0685c', 'center');
    text('A / D to move     Space to jump     S to drop down     Mouse to aim and fire', W / 2, 310, 17, '#b9bbb0', 'center');
    text('Heartwood glows:  amber fires faster,  red levels your weapon,  white spreads,  violet pierces,  teal quickens,  pink toughens.', W / 2, 345, 17, '#b9bbb0', 'center');
    text('Collect enough of one color and it builds a new weapon. Switch with 1 to 6, Q and E, or the wheel.', W / 2, 370, 17, '#b9bbb0', 'center');
    text('Kill a kind of tree and the rest of its kind get worse. You can always run past.', W / 2, 395, 17, '#b9bbb0', 'center');
    if (Math.sin(G.t * 3) > -0.6) text('Click to enter', W / 2, 450, 22, '#e6dfc6', 'center');
  } else if (G.mode === 'pause') {
    text('Paused', W / 2, 170, 46, '#d9d3bd', 'center'); text('Click to continue     M to mute', W / 2, 205, 18, '#b9bbb0', 'center'); drawRecipes(262);
  } else if (G.mode === 'cheat') {
    drawCheats();
  } else if (G.deadT > 1) {
    const k = G.kills, worst = worstGrudge();
    text(G.mode === 'won' ? 'The forest is quiet.' : 'You take root.', W / 2, 165, 54, '#d9d3bd', 'center');
    const whole = LEVEL_SPAN() * LEVELS.length, far = G.mode === 'won' ? 1 : (G.level + clamp((G.maxX - G.levelX - 400) / LEVEL_SPAN(), 0, 1)) / LEVELS.length;
    drawJourney(W / 2 - 180, 188, 360, far, G.record ? 0 : G.best / whole);
    text(G.record ? 'Your furthest yet' : G.best ? 'The pale mark is your furthest' : 'How far you got', W / 2, 222, 16, '#d8a08f', 'center');
    const top = Math.max(1, ...Object.values(k));
    Object.keys(SPECIES).forEach((n, i) => { const y = 256 + i * 20; text(SPECIES[n].name, W / 2 - 110, y, 16, n === worst ? '#e2b4a2' : '#97998f', 'right'); ctx.fillStyle = '#343a3c'; ctx.fillRect(W / 2 - 98, y - 10, 270, 9); ctx.fillStyle = n === worst ? '#d13530' : '#8f5a55'; ctx.fillRect(W / 2 - 98, y - 10, 270 * k[n] / top, 9); });
    if (worst) text(`${SPECIES[worst].name} hated you most.`, W / 2, 412, 17, '#b9bbb0', 'center');
    text('Click to go back in', W / 2, 446, 21, '#e6dfc6', 'center');
  }
}
function render() {
  ctx.setTransform(view, 0, 0, view, 0, 0);
  ctx.save();
  if (G.mode !== 'pause' && G.mode !== 'cheat') ctx.translate(rand(-G.shake, G.shake) * 0.5, rand(-G.shake, G.shake) * 0.5);
  drawBackground(); drawGrave(); G.trees.forEach(drawTree); drawGround(); drawPlayer(); drawForeground();
  for (const b of G.bits) { ctx.fillStyle = b.color; ctx.fillRect(b.x - G.cam, b.y, b.r, b.r); }
  if (G.mode !== 'title') drawDarkness();
  drawGlows();
  ctx.restore();
  if (G.flash > 0) { // red closes in from the edges so the fight stays readable
    const g = ctx.createRadialGradient(W / 2, H / 2, 230, W / 2, H / 2, 580);
    g.addColorStop(0, 'rgba(140,10,15,0)'); g.addColorStop(1, `rgba(150,10,15,${G.flash * 2})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  if (G.mode !== 'title' && !(G.mode === 'cheat' && cheat.back === 'title')) drawHud();
  if (G.fade > 0) { ctx.fillStyle = `rgba(0,0,0,${G.fade < 0.6 ? G.fade / 0.6 : clamp(1 - (G.fade - 0.7) / 0.8, 0, 1)})`; ctx.fillRect(0, 0, W, H); if (G.fade > 0.6) drawHud(); }
  drawOverlay();
}

// ---------- main loop ----------
G = newGame(); generate();
let last = performance.now(), acc = 0;
function frame(now) {
  acc += clamp((now - last) / 1000, 0, 0.1); last = now;
  while (acc >= STEP) { if (G.mode !== 'pause' && G.mode !== 'cheat') update(STEP); acc -= STEP; }
  render(); requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
