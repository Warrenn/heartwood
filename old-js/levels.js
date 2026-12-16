'use strict';
// The three places. Each has its own terrain (build/gap), artwork and weather. Loaded before game.js, so anything
// from that file (ctx, G, rand, GY...) may only be used inside functions.

const LEVELS = [
  {
    name: 'The Pinewood', style: 'forest', length: 8000, boss: 'redwood', trees: { pine: 3, oak: 2, birch: 1.2 }, pits: 0.6,
    dark: 0.83, shade: '2,4,7', sky: ['#0b1119', '#1d2a30', '#0c1113'], horizon: 540, orb: [735, 92, 34, '#b9bda8'], halo: '180,190,170', haloSize: 190, haloAlpha: 0.22, fog: 'rgba(95,120,125,.07)',
    layers: [
      { par: 0.18, gap: 92, scale: 1.25, sink: 10, colour: '#17222a', sway: 0.018, props: ['oak', 'pine', 'oak', 'pine', 'oak', 'pine', 'oak'] },
      { par: 0.42, gap: 150, scale: 1.75, sink: 30, colour: '#0f181d', sway: 0.018, props: ['oak', 'pine', 'oak', 'pine', 'oak', 'pine', 'oak'] },
    ],
    pit: null, ledge: 'plank', arenaLedge: 88,
    build(x, w) { if (rand() < 0.5) G.ledges.push({ x: x + rand(90, w - 230), y: GY - rand(72, 98), w: rand(110, 170) }); },
    gap: () => rand(75, 125),
  },
  {
    name: 'The Drowned Jungle', style: 'jungle', length: 8000, boss: 'mother', trees: { palm: 3, willow: 2.6, birch: 1.2 }, pits: 1,
    dark: 0.8, shade: '1,8,5', sky: ['#06150f', '#1d4a35', '#2f5c3c'], orb: null, halo: '120,210,140', fog: 'rgba(110,190,130,.09)',
    layers: [
      { par: 0.18, gap: 105, scale: 1.3, sink: 10, colour: '#173a2a', sway: 0.008, props: ['palm', 'trunk', 'palm', 'trunk', 'fern', 'trunk', 'palm'] },
      { par: 0.42, gap: 150, scale: 1.75, sink: 30, colour: '#0b2118', sway: 0.008, props: ['trunk', 'fern', 'trunk', 'palm', 'fern', 'trunk', 'fern'] },
    ],
    pit: ['#0c2b26', '#4fae8c'], weather: 'rain', ledge: 'branch',
    build(x, w) {
      if (rand() < 0.5) { // a mushroom that throws you up to a canopy path over the trouble below
        const mx = x + rand(40, 110);
        G.ledges.push({ kind: 'shroom', x: mx, y: GY - 30, w: 62 }, { kind: 'canopy', x: mx + 95, y: GY - 188, w: rand(230, Math.max(240, w - 260)) });
      } else if (rand() < 0.6) G.ledges.push({ x: x + rand(90, w - 230), y: GY - rand(74, 96), w: rand(110, 170) });
    },
    gap(x) { // wide water, crossed on lily pads that sink if you linger
      const n = rand() < 0.55 ? 2 : 1, space = rand(64, 92), w = 78;
      for (let i = 0; i < n; i++) G.ledges.push({ kind: 'pad', x: x + space + i * (w + space), y: GY + 5, base: GY + 5, w, load: 0 });
      return n * (w + space) + space;
    },
  },
  {
    name: 'The Burning Harvest', style: 'farm', length: 8000, boss: 'king', trees: { apple: 3, oak: 1.5, birch: 1.2, pine: 0.8 }, pits: 0.22,
    dark: 0.5, shade: '18,6,4', sky: ['#2b1226', '#a4431f', '#e08a3a'], orb: [620, 318, 74, '#ffb054'], halo: '255,150,70', fog: 'rgba(255,170,90,.07)',
    layers: [
      { par: 0.14, gap: 215, scale: 0.95, sink: -8, colour: '#5c2a1c', sway: 0, hills: '#7a3a20', props: ['barn', 'windmill', 'poplar', 'silo', 'house', 'windmill', 'poplar'] },
      { par: 0.4, gap: 140, scale: 1.1, sink: 12, colour: '#34170f', sway: 0.01, props: ['corn', 'corn', 'deadtree', 'corn', 'haystack', 'corn', 'corn'] },
    ],
    pit: ['#2a120a', '#8a4a24'], weather: 'embers', ledge: 'bale',
    build(x, w) {
      if (rand() < 0.75) {
        const bx = x + rand(90, w - 250);
        G.ledges.push({ x: bx, y: GY - 80, w: 120 });
        if (rand() < 0.4) G.ledges.push({ x: bx + 60, y: GY - 160, w: 60 });
      }
      if (rand() < 0.8) G.corn.push({ x: x + rand(20, w * 0.4), w: rand(190, Math.min(400, w * 0.55)) });
      if (rand() < 0.45) G.crows.push({ x: x + rand(60, w - 60) });
    },
    gap: () => rand(75, 115),
  },
  {
    name: 'The Dead of Winter', style: 'winter', length: 8000, boss: 'pale', trees: { pine: 3, birch: 2, oak: 1.5, willow: 1 }, pits: 0.6,
    dark: 0.68, shade: '4,8,16', sky: ['#0a1424', '#33465c', '#5d7183'], orb: [735, 92, 34, '#dfe8ea'], halo: '190,215,235', fog: 'rgba(190,215,235,.08)',
    layers: [
      { par: 0.18, gap: 88, scale: 1.2, sink: 8, colour: '#2c3e50', snow: '#4d6276', sway: 0.01, props: ['pine', 'pine', 'oak', 'pine', 'pine', 'pine', 'oak'] },
      { par: 0.42, gap: 165, scale: 1.75, sink: 30, colour: '#15212d', snow: '#536a7e', sway: 0.01, props: ['pine', 'pine', 'pine', 'oak', 'pine', 'pine', 'pine'] },
    ],
    pit: ['#0c1a28', '#86b4cc'], weather: 'snow', ledge: 'log',
    build(x, w) {
      if (rand() < 0.5) G.ledges.push({ x: x + rand(90, w - 230), y: GY - rand(72, 98), w: rand(110, 170) });
      if (rand() < 0.7) G.ice.push({ x: x + rand(50, w * 0.45), w: rand(170, 310) });
    },
    gap: () => rand(75, 125),
  },
];
const iceAt = x => G.ice.some(i => x > i.x && x < i.x + i.w);

// ---------- background props, painted once per level ----------
const PROPS = {
  pine: (c, L) => paintTree(c, 'pine', L), oak: (c, L) => paintTree(c, 'oak', L), palm: (c, L) => paintTree(c, 'palm', L), deadtree: (c, L) => paintTree(c, 'apple', L),
  trunk(c) { // a jungle giant: no top in sight, lianas hanging off it
    c.beginPath(); c.moveTo(-46, 20); c.quadraticCurveTo(-20, -20, -17, -90); c.lineTo(-14, -242); c.lineTo(17, -242); c.lineTo(18, -90); c.quadraticCurveTo(24, -18, 52, 20); c.fill();
    c.lineWidth = 7; c.beginPath(); c.moveTo(10, -180); c.quadraticCurveTo(60, -200, 110, -236); c.moveTo(-10, -150); c.quadraticCurveTo(-60, -180, -120, -226); c.stroke();
    c.lineWidth = 1.8; c.beginPath();
    for (let i = 0; i < 8; i++) { const x = rand(-110, 110), y = -rand(60, 170); c.moveTo(x, -242); c.quadraticCurveTo(x + rand(-14, 14), y - 50, x + rand(-6, 6), y); }
    c.stroke();
    for (let i = 0; i < 12; i++) leaf(c, rand(-140, 140), -rand(195, 240), rand(34, 58), rand(0.2, 2.9));
  },
  fern(c) {
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI * (0.08 + 0.84 * i / 8), l = rand(75, 125), ex = Math.cos(a) * l, ey = Math.sin(a) * l * 0.85;
      c.lineWidth = 3; c.beginPath(); c.moveTo(0, 14); c.quadraticCurveTo(ex * 0.5, ey * 1.15, ex, ey * 0.8 + 10); c.stroke();
      for (let k = 0.25; k < 1; k += 0.1) leaf(c, ex * k, 14 + (ey * 0.95 - 8) * k, 20 * (1.15 - k), a + 1.2), leaf(c, ex * k, 14 + (ey * 0.95 - 8) * k, 20 * (1.15 - k), a - 1.2);
    }
  },
  barn(c) {
    c.beginPath(); c.moveTo(-80, 10); c.lineTo(-80, -70); c.lineTo(-58, -108); c.lineTo(0, -132); c.lineTo(58, -108); c.lineTo(80, -70); c.lineTo(80, 10); c.fill();
    c.fillStyle = '#2a0f0a'; c.fillRect(-24, -48, 48, 58); c.fillRect(-10, -104, 20, 20);
    c.fillStyle = '#ffb054'; c.fillRect(-7, -101, 14, 14); // someone left a light on
  },
  house(c) {
    c.beginPath(); c.moveTo(-52, 10); c.lineTo(-52, -66); c.lineTo(-62, -66); c.lineTo(0, -116); c.lineTo(62, -66); c.lineTo(52, -66); c.lineTo(52, 10); c.fill(); c.fillRect(24, -124, 13, 40);
    c.fillStyle = '#ffb054'; c.fillRect(-32, -50, 15, 18); c.fillStyle = '#2a0f0a'; c.fillRect(16, -50, 15, 18); c.fillRect(-8, -30, 16, 40);
  },
  silo(c) { c.fillRect(-25, -125, 50, 135); c.beginPath(); c.arc(0, -125, 25, Math.PI, 0); c.fill(); c.fillRect(32, -62, 46, 72); c.beginPath(); c.moveTo(27, -62); c.lineTo(55, -88); c.lineTo(83, -62); c.fill(); },
  windmill(c) { c.beginPath(); c.moveTo(-22, 10); c.lineTo(-11, -135); c.lineTo(11, -135); c.lineTo(22, 10); c.fill(); c.beginPath(); c.arc(0, -135, 13, 0, 7); c.fill(); },
  poplar(c) { c.fillRect(-3, -40, 6, 50); c.beginPath(); c.ellipse(0, -88, 17, 66, 0, 0, 7); c.fill(); c.fillRect(37, -25, 5, 35); c.beginPath(); c.ellipse(40, -62, 13, 48, 0, 0, 7); c.fill(); },
  haystack(c) { c.beginPath(); c.ellipse(0, 10, 72, 66, 0, Math.PI, 0); c.fill(); c.fillRect(-2, -78, 4, 30); },
  corn(c) { for (let x = -85; x <= 85; x += 9) stalk(c, x + rand(-3, 3), 12, rand(72, 104), rand(-5, 5)); },
};
function paintTree(c, kind, L) {
  const segs = makeShape(kind); strokeShape(c, segs, 0, 0, 190);
  if (L.snow) { c.strokeStyle = L.snow; strokeShape(c, snowOn(segs), 0, 0, 190); }
}
// The upper edge of every flattish branch, for laying snow on a tree.
const snowOn = segs => segs.filter(([x1, y1, x2, y2, w]) => w > 1.5 && Math.abs(x2 - x1) > Math.abs(y2 - y1) * 0.6).map(([x1, y1, x2, y2, w]) => [x1, y1 - w * 0.4 - 0.8, x2, y2 - w * 0.4 - 0.8, Math.max(1.6, w * 0.5)]);
function leaf(c, x, y, l, a) { c.beginPath(); c.ellipse(x + Math.cos(a) * l / 2, y + Math.sin(a) * l / 2, l / 2, l * 0.17, a, 0, 7); c.fill(); }
function stalk(c, x, y, h, lean) {
  c.lineWidth = 2.6; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x, y - h * 0.5, x + lean, y - h); c.stroke();
  c.lineWidth = 2; c.beginPath();
  for (let k = 0.25, d = 1; k < 0.95; k += 0.17, d = -d) { const lx = x + lean * k * k, ly = y - h * k; c.moveTo(lx, ly); c.quadraticCurveTo(lx + d * 9, ly - 13, lx + d * 17, ly - 2); }
  c.stroke(); c.fillRect(x + lean - 2.5, y - h - 7, 5, 12);
}
const spriteCache = [];
const spritesFor = level => spriteCache[level] ||= LEVELS[level].layers.map(L => L.props.map(name => {
  const cv = document.createElement('canvas'), c = cv.getContext('2d');
  cv.width = 640; cv.height = 520; c.setTransform(2, 0, 0, 2, 320, 480); c.lineCap = 'round';
  c.fillStyle = c.strokeStyle = L.colour; PROPS[name](c, L);
  return cv;
}));

function drawBackground() {
  const L = LEVELS[G.level], sprites = spritesFor(G.level), g = ctx.createLinearGradient(0, 0, 0, L.horizon || GY + 20);
  g.addColorStop(0, L.sky[0]); g.addColorStop(0.65, L.sky[1]); g.addColorStop(1, L.sky[2]);
  ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, H + 40);
  if (L.style === 'winter') { ctx.fillStyle = '#dfe9f2'; for (let i = 0; i < 70; i++) { ctx.globalAlpha = 0.25 + 0.5 * hash(i + Math.floor(G.t * 2 + hash(i) * 9)); ctx.fillRect(hash(i) * W, hash(i + 50) * 260, 1.6, 1.6); } ctx.globalAlpha = 1; drawAurora(); }
  const [ox, oy, or, oc] = L.orb || [480, -40, 1, L.sky[0]], halo = ctx.createRadialGradient(ox, oy, or * 0.8, ox, oy, L.haloSize || or * 2 + 210);
  halo.addColorStop(0, `rgba(${L.halo},${L.haloAlpha || 0.3})`); halo.addColorStop(1, `rgba(${L.halo},0)`);
  ctx.fillStyle = halo; ctx.fillRect(-20, -20, W + 40, H + 40);
  if (L.orb) { ctx.fillStyle = oc; ctx.beginPath(); ctx.arc(ox, oy, or, 0, 7); ctx.fill(); }
  else { // shafts of light through the canopy
    ctx.fillStyle = 'rgba(150,230,160,.055)';
    for (let i = 0; i < 5; i++) { const x = i * 220 - 60 + Math.sin(G.t * 0.2 + i) * 18; ctx.beginPath(); ctx.moveTo(x + 90, -20); ctx.lineTo(x + 150, -20); ctx.lineTo(x + 40, GY); ctx.lineTo(x - 70, GY); ctx.fill(); }
  }
  if (L.style === 'jungle') drawSkyFlash();
  L.layers.forEach((layer, n) => {
    if (n === 1 && L.style === 'jungle') drawStorm();
    if (n === 1 && L.style === 'farm') drawWildfire();
    const { par, gap, scale, sink, sway, hills, props } = layer, off = G.cam * par;
    if (hills) { ctx.fillStyle = hills; ctx.beginPath(); ctx.moveTo(-20, H); for (let x = -20; x <= W + 20; x += 20) ctx.lineTo(x, GY - 34 - 26 * Math.sin((x + off) * 0.006) - 12 * Math.sin((x + off) * 0.015)); ctx.lineTo(W + 20, H); ctx.fill(); }
    for (let i = Math.floor((off - 260) / gap); i * gap < off + W + 260; i++) {
      const r = hash(i + par * 100), s = scale * (0.8 + r * 0.5), pick = Math.floor(hash(i * 1.7 + par * 31) * props.length), x = i * gap + r * gap * 0.45 - off;
      ctx.save(); ctx.translate(x, GY + sink); ctx.transform(s, 0, Math.sin(G.t * 0.6 + i) * sway, s, 0, 0);
      ctx.drawImage(sprites[n][pick], -160, -240, 320, 260);
      if (props[pick] === 'windmill') {
        ctx.translate(0, -135); ctx.rotate(G.t * 0.35 + i); ctx.strokeStyle = ctx.fillStyle = layer.colour; ctx.lineWidth = 4;
        for (let k = 0; k < 4; k++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -82); ctx.stroke(); ctx.globalAlpha = 0.8; ctx.fillRect(1, -80, 15, 60); ctx.globalAlpha = 1; }
      }
      ctx.restore();
    }
    ctx.fillStyle = L.fog;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(((i * 370 + G.t * 9 - off) % 1480 + 1480) % 1480 - 260, GY - 12 + i * 7, 260, 34, 0, 0, 7); ctx.fill(); }
  });
}

// ---------- storm and wildfire ----------
// Strikes are 8-15 seconds apart with two soft pulses each, to stay easy on the eyes.
function updateWeather(dt) {
  if (LEVELS[G.level].style === 'winter') { // gusts shove you toward the way you came
    G.gust ??= 7; G.gust -= dt;
    if (G.gust <= 0 && !G.wind) { G.gust = rand(12, 18); if (!G.fight) blow(-1, 3.2, 75); }
  }
  if (G.wind) { G.wind.t += dt; if (G.wind.t > G.wind.last) G.wind = null; }
  G.blaze = clamp((G.blaze ?? 1) + (G.fight ? -dt : dt) * 0.8, 0, 1); // the far fire dies down during a boss, so only the King's own flames look dangerous
  if (LEVELS[G.level].style !== 'jungle') return;
  G.storm ||= { wait: 3.5, t: 99 };
  const w = G.storm; w.t += dt; w.wait -= dt;
  if (w.wait > 0) return;
  w.wait = rand(8, 15); w.t = 0; w.x = rand(120, W - 120); w.shape = rand() < 0.5; w.paths = [];
  const fork = (x, y, end, lean, width) => {
    const path = [[x, y]];
    while (y < end) { y += rand(14, 30); x += rand(-20, 20) + lean; path.push([x, y]); if (width > 2 && rand() < 0.24) fork(x, y, y + rand(50, 130), rand(-14, 14), width * 0.45); }
    w.paths.push({ path, width });
  };
  fork(w.x, -20, GY - 40, rand(-4, 4), 4);
  setTimeout(() => { if (G.mode === 'play') { sound.burst(170, 2.6, 0.75); sound.burst(420, 0.7, 0.3); } }, rand(350, 1300));
}
function blow(dir, last, push) { G.wind = { dir, last, push, t: 0 }; sound.burst(700, last, 0.35, 'bandpass'); }
// Rises over the first 0.8s, so the snow streaks warn you before you feel it.
const gale = () => !G.wind ? 0 : clamp(G.wind.t / 0.8, 0, 1) ** 2 * clamp((G.wind.last - G.wind.t) * 2, 0, 1);
function drawGale() {
  if (!G.wind) return;
  const k = Math.min(1, gale() + clamp(G.wind.t * 2, 0, 0.35)), strong = G.wind.push > 90;
  ctx.fillStyle = `rgba(214,230,242,${k * (strong ? 0.3 : 0.13)})`; ctx.fillRect(-20, -20, W + 40, H + 40);
  ctx.strokeStyle = `rgba(240,248,255,${0.5 * k})`; ctx.lineWidth = 2; ctx.beginPath();
  for (let i = 0; i < 70; i++) { const y = hash(i) * H, x = ((hash(i + 9) * 1200 + G.wind.dir * G.t * (900 + hash(i + 4) * 700)) % 1200 + 1200) % 1200 - 120; ctx.moveTo(x, y); ctx.lineTo(x - G.wind.dir * (40 + 50 * hash(i + 2)), y - 5); }
  ctx.stroke();
}
function drawAurora() {
  for (const [n, colour] of [[0, '90,230,170'], [1, '110,170,255'], [2, '190,120,240']]) {
    for (let x = -20; x < W + 20; x += 12) {
      const y = 58 + n * 30 + Math.sin(x * 0.006 + G.t * 0.22 + n * 2 - G.cam * 0.0004) * 34 + Math.sin(x * 0.017 - G.t * 0.15 + n) * 12, a = 0.42 + 0.3 * Math.sin(x * 0.011 + G.t * 0.5 + n * 3), tall = 95 + 30 * Math.sin(x * 0.03 + G.t * 0.8);
      const g = ctx.createLinearGradient(0, y - tall, 0, y + 14); g.addColorStop(0, `rgba(${colour},0)`); g.addColorStop(0.85, `rgba(${colour},${Math.max(0, a)})`); g.addColorStop(1, `rgba(${colour},0)`);
      ctx.fillStyle = g; ctx.fillRect(x, y - tall, 12, tall + 14);
    }
  }
}
function lightning() { // brightness of the current strike, 0 to 1
  const t = G.storm ? G.storm.t : 99;
  return LEVELS[G.level].style !== 'jungle' || t > 1.4 ? 0 : Math.max(Math.exp(-t * 13), t > 0.2 ? 0.8 * Math.exp(-(t - 0.2) * 5) : 0);
}
let motherSprite;
function drawSkyFlash() { // behind every tree, so they stand out black against it
  const k = lightning(); if (k < 0.02) return;
  ctx.fillStyle = `rgba(170,215,225,${k * 0.55})`; ctx.fillRect(-20, -20, W + 40, H + 40);
}
function drawStorm() { // between the far and near trees
  const k = lightning(); if (k < 0.02) return;
  if (G.storm.shape && !G.arena) { // something enormous, only there while the sky is lit
    if (!motherSprite) {
      motherSprite = document.createElement('canvas'); motherSprite.width = 640; motherSprite.height = 520;
      const c = motherSprite.getContext('2d'); c.setTransform(2, 0, 0, 2, 320, 480); c.fillStyle = c.strokeStyle = '#0a1a16'; strokeShape(c, makeShape('willow'), 0, 0, 180);
      c.lineWidth = 1; for (const x of [-72, -44, 48, 78]) { c.beginPath(); c.moveTo(x, -135); c.lineTo(x, -72); c.stroke(); c.beginPath(); c.arc(x, -70, 3, 0, 7); c.fill(); c.fillRect(x - 3, -68, 6, 18); }
    }
    ctx.globalAlpha = Math.min(1, k * 1.5); const x = W - G.storm.x; ctx.drawImage(motherSprite, x - 350, GY - 520, 700, 569); ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = `rgba(240,252,255,${Math.min(1, k * 1.4)})`; ctx.lineJoin = 'round'; ctx.shadowColor = '#bfefff'; ctx.shadowBlur = 22;
  for (const { path, width } of G.storm.paths) { ctx.lineWidth = width; ctx.beginPath(); for (const [x, y] of path) ctx.lineTo(x, y); ctx.stroke(); }
  ctx.shadowBlur = 0;
}
const closeness = () => clamp((G.cam - G.levelX) / LEVELS[G.level].length, 0, 1); // how near the boss you are
let puff;
document.querySelector('canvas').addEventListener('contextrestored', () => { spriteCache.length = 0; motherSprite = puff = null; });
function drawPuff(x, y, r, alpha) {
  if (!puff) {
    puff = document.createElement('canvas'); puff.width = puff.height = 64; const c = puff.getContext('2d'), g = c.createRadialGradient(32, 32, 2, 32, 32, 32);
    g.addColorStop(0, 'rgba(30,16,16,1)'); g.addColorStop(0.5, 'rgba(34,18,17,.55)'); g.addColorStop(1, 'rgba(38,20,18,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  }
  ctx.globalAlpha = alpha; ctx.drawImage(puff, x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1;
}
function drawWildfire() { // between the far farm and the near corn
  const k = closeness(), off = G.cam * 0.2, glow = ctx.createLinearGradient(0, GY - 230, 0, GY + 10), beat = 0.85 + 0.15 * Math.sin(G.t * 3.1) * Math.sin(G.t * 7.3);
  glow.addColorStop(0, 'rgba(255,90,20,0)'); glow.addColorStop(1, `rgba(255,110,30,${(0.22 + 0.38 * k) * beat})`);
  ctx.fillStyle = glow; ctx.fillRect(-20, GY - 230, W + 40, 250);
  for (let i = Math.floor((off - 200) / 310); i * 310 < off + W + 300; i++) { // smoke columns leaning with the wind
    if (hash(i + 70) > 0.5 + k * 0.5) continue;
    const x = i * 310 + hash(i) * 180 - off, n = 15;
    for (let j = 0; j < n; j++) { const q = ((j / n + G.t * 0.045 + hash(i)) % 1); drawPuff(x + q * q * 210 + Math.sin(G.t * 0.7 + j * 2 + i) * 12 * q, GY - 30 - q * 400, 24 + q * 95, (0.75 - q * 0.65) * Math.min(1, q * 8)); }
  }
  if (G.blaze > 0.03) for (let i = Math.floor((off - 30) / 24); i * 24 < off + W + 30; i++) { // the fire line, broken at first and solid by the end
    const patch = 0.5 + 0.5 * Math.sin(i * 0.21) * Math.sin(i * 0.083 + 2); if (patch > 0.5 + k * 0.5) continue;
    drawFlame(i * 24 - off + hash(i) * 12, GY - 6, 17 + 10 * k, (26 + hash(i + 3) * 36) * (1 + k * 0.6) * (G.blaze ?? 1), i * 1.9);
  }
}
function drawSmokeFront() { // thin haze drifting past in front, kept high so it never hides the fight
  const k = closeness();
  for (let i = 0; i < 9; i++) { const x = ((hash(i) * 1500 + G.t * (26 + hash(i + 4) * 30) - G.cam * 0.9) % 1500 + 1500) % 1500 - 260; drawPuff(x, 40 + hash(i + 8) * 150, 130 + hash(i + 2) * 90, 0.16 + 0.22 * k); }
}

// ---------- ground ----------
const SOIL = {
  forest(g, x) {
    ctx.fillStyle = '#15120f'; ctx.fillRect(x, GY, g.w, 140); ctx.fillStyle = '#2c2a20'; ctx.fillRect(x, GY, g.w, 5);
    ctx.strokeStyle = '#39382a'; ctx.lineWidth = 1.3; ctx.beginPath();
    for (let i = 4; i < g.w; i += 9) { const r = hash(g.x + i); ctx.moveTo(x + i, GY + 1); ctx.lineTo(x + i + r * 8 - 4, GY - 3 - r * 9); }
    ctx.stroke();
    ctx.strokeStyle = '#241d17'; ctx.lineWidth = 3; ctx.beginPath();
    for (let i = 20; i < g.w - 20; i += 47) { const r = hash(g.x + i + 5); ctx.moveTo(x + i, GY + 8); ctx.quadraticCurveTo(x + i + 18, GY + 30 + r * 20, x + i + r * 30 - 10, GY + 50 + r * 36); }
    ctx.stroke();
  },
  winter(g, x) {
    ctx.fillStyle = '#1b2530'; ctx.fillRect(x, GY, g.w, 140);
    ctx.fillStyle = '#c9d8e2'; ctx.beginPath(); ctx.moveTo(x, GY + 16);
    for (let i = 0; i <= g.w; i += 14) ctx.lineTo(x + Math.min(i, g.w), GY - 2 - 3 * hash(Math.floor((g.x + i) / 14)));
    ctx.lineTo(x + g.w, GY + 16);
    for (let i = g.w; i >= 0; i -= 18) ctx.lineTo(x + i, GY + 12 + 9 * hash(Math.floor((g.x + i) / 18) + 5));
    ctx.fill();
    ctx.strokeStyle = '#34424f'; ctx.lineWidth = 2.5; ctx.beginPath();
    for (let i = 30; i < g.w - 30; i += 70) { const r = hash(g.x + i); ctx.moveTo(x + i, GY + 44 + r * 20); ctx.lineTo(x + i + 24, GY + 50 + r * 26); }
    ctx.stroke();
  },
  jungle(g, x) {
    ctx.fillStyle = '#1a1f12'; ctx.fillRect(x, GY, g.w, 140);
    ctx.fillStyle = '#33561f'; ctx.beginPath(); ctx.moveTo(x, GY - 2);
    ctx.lineTo(x + g.w, GY - 2); for (let i = g.w; i >= 0; i -= 11) ctx.lineTo(x + i, GY + 8 + 16 * hash(g.x + i)); ctx.fill();
    ctx.fillStyle = '#2c4d22';
    for (let i = 16; i < g.w - 10; i += 58) { const r = hash(g.x + i); if (r > 0.75) continue; for (let k = -2; k <= 2; k++) leaf(ctx, x + i, GY + 3, 17 + r * 16, -Math.PI / 2 + k * 0.5); }
    ctx.strokeStyle = '#3f5a2c'; ctx.lineWidth = 2; ctx.beginPath(); // roots trailing into the water
    for (const [ex, d] of [[x + 5, -1], [x + 14, -1], [x + g.w - 5, 1], [x + g.w - 14, 1]]) { ctx.moveTo(ex, GY + 6); ctx.quadraticCurveTo(ex + d * 11, GY + 24, ex + d * 5, GY + 52); }
    ctx.stroke();
  },
  farm(g, x) {
    ctx.strokeStyle = '#4b2a18'; ctx.lineWidth = 4; ctx.beginPath(); // fence line, with gaps where it has fallen
    for (let i = 20; i < g.w - 70; i += 66) { const r = hash(Math.floor(g.x) + i); if (r > 0.7) continue; ctx.moveTo(x + i, GY); ctx.lineTo(x + i + r * 5, GY - 39); ctx.moveTo(x + i, GY - 30); ctx.lineTo(x + i + 66, GY - 28 - r * 5); ctx.moveTo(x + i, GY - 15); ctx.lineTo(x + i + 66, GY - 14); }
    ctx.stroke();
    ctx.fillStyle = '#2e180e'; ctx.fillRect(x, GY, g.w, 140);
    ctx.fillStyle = '#7a4d24'; ctx.beginPath(); ctx.moveTo(x, GY + 9);
    for (let i = 0; i <= g.w; i += 11) ctx.lineTo(x + Math.min(i, g.w), GY + (i / 11 % 2 ? 3 : -2)); ctx.lineTo(x + g.w, GY + 9); ctx.fill();
    ctx.strokeStyle = '#44240f'; ctx.lineWidth = 3; ctx.beginPath();
    for (let y = 24; y < 100; y += 19) { ctx.moveTo(x, GY + y); ctx.lineTo(x + g.w, GY + y); }
    ctx.stroke();
  },
};
const LEDGE = {
  plank(l, x) {
    ctx.fillStyle = '#30261d'; ctx.fillRect(x, l.y, l.w, 14); ctx.fillStyle = '#4a4634'; ctx.fillRect(x, l.y, l.w, 3);
    ctx.strokeStyle = '#211a14'; ctx.lineWidth = 5; ctx.beginPath(); for (const i of [18, l.w - 18]) { ctx.moveTo(x + i, l.y + 13); ctx.lineTo(x + i + (i < 30 ? -7 : 7), GY + 4); } ctx.stroke();
  },
  log(l, x) {
    ctx.strokeStyle = '#28303a'; ctx.lineWidth = 5; ctx.beginPath(); for (const i of [18, l.w - 18]) { ctx.moveTo(x + i, l.y + 13); ctx.lineTo(x + i + (i < 30 ? -7 : 7), GY + 4); } ctx.stroke();
    ctx.fillStyle = '#3d3a3a'; ctx.fillRect(x, l.y, l.w, 14); ctx.fillStyle = '#d3e0e8'; ctx.fillRect(x - 2, l.y - 2, l.w + 4, 6);
    ctx.fillStyle = '#a9cbdc'; ctx.beginPath(); for (let i = 8; i < l.w - 6; i += 15) { const h = 8 + 14 * hash(l.x + i); ctx.moveTo(x + i - 3, l.y + 13); ctx.lineTo(x + i, l.y + 13 + h); ctx.lineTo(x + i + 3, l.y + 13); } ctx.fill();
  },
  branch(l, x) {
    ctx.strokeStyle = '#37502c'; ctx.lineWidth = 2.5; ctx.beginPath(); for (const i of [12, l.w - 12]) { ctx.moveTo(x + i, l.y); ctx.quadraticCurveTo(x + i + Math.sin(G.t + l.x) * 5, l.y / 2, x + i, -20); } ctx.stroke();
    ctx.fillStyle = '#3a2c1c'; ctx.fillRect(x, l.y + 1, l.w, 11); ctx.fillStyle = '#3f6a28'; ctx.fillRect(x, l.y - 1, l.w, 5);
    for (let i = 6; i < l.w; i += 17) leaf(ctx, x + i, l.y + 8, 16 + 10 * hash(l.x + i), 1.2 + hash(i) * 0.8);
  },
  canopy(l, x) {
    ctx.fillStyle = '#4a3822'; ctx.fillRect(x, l.y, l.w, 13); ctx.fillStyle = '#4c7a2e'; ctx.fillRect(x - 4, l.y - 2, l.w + 8, 6); ctx.fillStyle = '#2f5722';
    for (let i = 0; i < l.w; i += 13) leaf(ctx, x + i, l.y + 8, 26 + 20 * hash(l.x + i), 0.7 + hash(i + 2) * 1.7);
    ctx.strokeStyle = '#3f5a2c'; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 20; i < l.w; i += 62) { ctx.moveTo(x + i, l.y + 10); ctx.quadraticCurveTo(x + i + Math.sin(G.t + i) * 6, l.y + 50, x + i, l.y + 60 + 45 * hash(l.x + i)); } ctx.stroke();
  },
  shroom(l, x) {
    const squash = Math.max(0, l.squash || 0), cx = x + l.w / 2, y = l.y + squash * 16;
    ctx.fillStyle = '#b9ac8a'; ctx.fillRect(cx - 9, y + 6, 18, GY - y - 4);
    ctx.fillStyle = '#c24a7a'; ctx.beginPath(); ctx.ellipse(cx, y + 11, l.w / 2 + 5 + squash * 8, 16, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#f3d6df'; for (const [dx, dy] of [[-18, 5], [-3, 0], [14, 4]]) { ctx.beginPath(); ctx.ellipse(cx + dx, y + dy, 4.5, 2.8, 0, 0, 7); ctx.fill(); }
  },
  pad(l, x) {
    const cx = x + l.w / 2, warn = l.load > 0.35 && l.load < 0.8 ? Math.sin(G.t * 40) * 1.5 : 0;
    ctx.fillStyle = '#3f8a45'; ctx.beginPath(); ctx.ellipse(cx + warn, l.y + 4, l.w / 2 + 4, 8, 0, 0.25, 6.1); ctx.lineTo(cx, l.y + 4); ctx.fill();
    ctx.fillStyle = '#62b05c'; ctx.fillRect(x + 6 + warn, l.y, l.w - 16, 3);
    ctx.fillStyle = '#e4a6c6'; for (let k = -1; k <= 1; k++) leaf(ctx, x + l.w - 12, l.y + 2, 10, -Math.PI / 2 + k * 0.6);
  },
  bale(l, x) {
    const rows = Math.round((GY - l.y) / 40), cols = Math.round(l.w / 60), bw = l.w / cols;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const bx = x + c * bw, y = l.y + r * 40;
      ctx.fillStyle = (r + c) % 2 ? '#a3762c' : '#b5862f'; ctx.fillRect(bx + 1, y, bw - 2, 39); ctx.fillStyle = '#d3a64a'; ctx.fillRect(bx + 1, y, bw - 2, 4);
      ctx.fillStyle = '#6e4a18'; ctx.fillRect(bx + bw * 0.25, y, 2.5, 39); ctx.fillRect(bx + bw * 0.72, y, 2.5, 39);
    }
  },
};
function drawGround() {
  const L = LEVELS[G.level], onScreen = (x, w) => x < W + 40 && x + w > -40;
  if (L.pit) {
    ctx.fillStyle = L.pit[0]; ctx.fillRect(-20, GY + 34, W + 40, H);
    ctx.strokeStyle = L.pit[1]; ctx.lineWidth = 2.5; ctx.beginPath();
    for (let x = -20; x <= W + 20; x += 12) ctx.lineTo(x, GY + 35 + Math.sin((x + G.cam) * 0.06 + G.t * 2) * 2.5);
    ctx.stroke();
  }
  for (const g of G.grounds) if (onScreen(g.x - G.cam, g.w)) SOIL[L.style](g, g.x - G.cam);
  for (const i of G.ice) {
    const x = i.x - G.cam; if (!onScreen(x, i.w)) continue;
    const g = ctx.createLinearGradient(0, GY - 5, 0, GY + 13); g.addColorStop(0, '#d9f4ff'); g.addColorStop(0.3, '#74b8dc'); g.addColorStop(1, '#3f7ea6');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x + i.w / 2, GY + 3, i.w / 2 + 6, 10, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.6; ctx.beginPath(); for (let k = 25; k < i.w - 30; k += 46) { ctx.moveTo(x + k, GY + 1); ctx.lineTo(x + k + 22, GY - 2); } ctx.stroke();
  }
  for (const c of G.crows) if (onScreen(c.x - G.cam - 40, 80)) drawScarecrow(c);
  for (const l of G.ledges) if (onScreen(l.x - G.cam, l.w)) LEDGE[l.kind || L.ledge](l, l.x - G.cam);
}
function drawScarecrow(c) { // it always faces you
  const x = c.x - G.cam, f = G.p.x < c.x ? -1 : 1, sway = Math.sin(G.t * 0.8 + c.x) * 2;
  ctx.strokeStyle = '#3a2213'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x, GY); ctx.lineTo(x + sway, GY - 88); ctx.moveTo(x - 33, GY - 69); ctx.lineTo(x + 33, GY - 73); ctx.stroke();
  ctx.fillStyle = '#33303a'; ctx.beginPath(); ctx.moveTo(x - 34, GY - 76); ctx.lineTo(x + 34, GY - 79); ctx.lineTo(x + 34, GY - 64); ctx.lineTo(x + 13, GY - 62); ctx.lineTo(x + 16, GY - 24); ctx.lineTo(x + 5, GY - 31); ctx.lineTo(x - 4, GY - 22); ctx.lineTo(x - 15, GY - 29); ctx.lineTo(x - 12, GY - 61); ctx.lineTo(x - 34, GY - 61); ctx.fill();
  ctx.fillStyle = '#b08d58'; ctx.beginPath(); ctx.ellipse(x + sway + f * 2, GY - 91, 10, 12, f * 0.12, 0, 7); ctx.fill();
  ctx.strokeStyle = '#2a160b'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + sway - 4 + f * 4, GY - 85); ctx.lineTo(x + sway + 4 + f * 4, GY - 86); ctx.stroke();
  ctx.fillStyle = '#241710'; ctx.fillRect(x + sway - 17, GY - 102, 34, 3.5); ctx.fillRect(x + sway - 9, GY - 115, 18, 14);
}

// Drawn over the player: corn you can lose things in, leaves hanging across the jungle.
function drawForeground() {
  const L = LEVELS[G.level];
  for (const c of G.corn) {
    const x0 = c.x - G.cam; if (x0 > W + 40 || x0 + c.w < -40) continue;
    for (let i = 0; i < c.w; i += 15) {
      const x = c.x + i, r = hash(x), stir = [G.p, ...G.trees.filter(t => t.kind === 'sapling' && t.awake)].some(o => Math.abs(o.x - x) < 24); // it gives them away
      ctx.strokeStyle = ctx.fillStyle = r < 0.5 ? '#a07c30' : '#836423';
      stalk(ctx, x - G.cam, GY + 4, 60 + r * 26, Math.sin(G.t * (stir ? 17 : 1.4) + x) * (stir ? 8 : 4));
    }
  }
  if (L.style === 'farm') drawSmokeFront();
  if (L.style === 'winter') drawGale();
  if (L.style !== 'jungle') return;
  ctx.fillStyle = '#04100a'; ctx.strokeStyle = '#04100a';
  for (let i = Math.floor(G.cam * 1.25 / 130) - 1; i * 130 < G.cam * 1.25 + W + 130; i++) {
    const x = i * 130 + hash(i) * 70 - G.cam * 1.25, sway = Math.sin(G.t * 0.7 + i) * 0.06;
    for (let k = -2; k <= 2; k++) leaf(ctx, x, -14, 80 + 50 * hash(i + k * 3 + 2), Math.PI / 2 + k * 0.52 + sway);
    if (hash(i + 5) < 0.4) { ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + 40, -20); ctx.quadraticCurveTo(x + 48 + sway * 200, 80, x + 40 + sway * 300, 130 + 70 * hash(i + 8)); ctx.stroke(); }
  }
}
