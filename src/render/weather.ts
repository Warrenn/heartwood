/** Drawing weather: lightning, wildfire, smoke, wind, northern lights, and whatever is falling. */
import { clamp, hash } from '../core/math';
import { GROUND_Y, STAGE_HEIGHT, STAGE_WIDTH, ctx } from '../core/stage';
import { currentLevel } from '../data/levels';
import { lightningBrightness, windStrength } from '../sim/weather';
import { levelProgress } from '../sim/world';
import { game } from '../state';
import { drawFlame, wrap } from './brushes';
import { motherSilhouette, smokePuff } from './props';

/** Covers the stage with a margin, so screen shake never shows an edge. */
export function fillStage(): void {
  ctx.fillRect(-20, -20, STAGE_WIDTH + 40, STAGE_HEIGHT + 40);
}

// ---------- jungle: lightning ----------
/** Behind every tree, so they stand out black against it. */
export function drawSkyFlash(): void {
  const brightness = lightningBrightness();
  if (brightness < 0.02) return;
  ctx.fillStyle = `rgba(170,215,225,${brightness * 0.55})`;
  fillStage();
}

/** Between the far and near trees. */
export function drawLightningBolt(): void {
  const brightness = lightningBrightness();
  if (brightness < 0.02) return;
  const { storm } = game;
  if (storm.showsFigure && !game.arena) {
    // Something enormous, only there while the sky is lit.
    const figure = motherSilhouette();
    ctx.globalAlpha = Math.min(1, brightness * 1.5);
    ctx.drawImage(figure, STAGE_WIDTH - storm.x - 350, GROUND_Y - 520, 700, 569);
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = `rgba(240,252,255,${Math.min(1, brightness * 1.4)})`;
  ctx.lineJoin = 'round';
  ctx.shadowColor = '#bfefff';
  ctx.shadowBlur = 22;
  for (const { points, width } of storm.branches) {
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
}

// ---------- farm: fire and smoke ----------
function drawSmoke(x: number, y: number, radius: number, alpha: number): void {
  const puff = smokePuff();
  ctx.globalAlpha = alpha;
  ctx.drawImage(puff, x - radius, y - radius, radius * 2, radius * 2);
  ctx.globalAlpha = 1;
}

/** Between the far farm and the near corn. Grows as you approach the King. */
export function drawWildfire(): void {
  const progress = levelProgress();
  const offset = game.cameraX * 0.2;
  drawFireGlow(progress);
  drawSmokeColumns(progress, offset);
  if (game.blaze > 0.03) drawFireLine(progress, offset);
}

function drawFireGlow(progress: number): void {
  const glow = ctx.createLinearGradient(0, GROUND_Y - 230, 0, GROUND_Y + 10);
  const flicker = 0.85 + 0.15 * Math.sin(game.time * 3.1) * Math.sin(game.time * 7.3);
  glow.addColorStop(0, 'rgba(255,90,20,0)');
  glow.addColorStop(1, `rgba(255,110,30,${(0.22 + 0.38 * progress) * flicker})`);
  ctx.fillStyle = glow;
  ctx.fillRect(-20, GROUND_Y - 230, STAGE_WIDTH + 40, 250);
}

/** Columns leaning with the wind. */
function drawSmokeColumns(progress: number, offset: number): void {
  const spacing = 310;
  const puffs = 15;
  for (let i = Math.floor((offset - 200) / spacing); i * spacing < offset + STAGE_WIDTH + 300; i++) {
    if (hash(i + 70) > 0.5 + progress * 0.5) continue;
    const x = i * spacing + hash(i) * 180 - offset;
    for (let j = 0; j < puffs; j++) {
      const rise = (j / puffs + game.time * 0.045 + hash(i)) % 1; // 0 at the ground, 1 at the top
      const drift = rise * rise * 210 + Math.sin(game.time * 0.7 + j * 2 + i) * 12 * rise;
      const alpha = (0.75 - rise * 0.65) * Math.min(1, rise * 8);
      drawSmoke(x + drift, GROUND_Y - 30 - rise * 400, 24 + rise * 95, alpha);
    }
  }
}

/** Broken at first, a solid wall by the end. */
function drawFireLine(progress: number, offset: number): void {
  const spacing = 24;
  for (let i = Math.floor((offset - 30) / spacing); i * spacing < offset + STAGE_WIDTH + 30; i++) {
    const patch = 0.5 + 0.5 * Math.sin(i * 0.21) * Math.sin(i * 0.083 + 2);
    if (patch > 0.5 + progress * 0.5) continue;
    const height = (26 + hash(i + 3) * 36) * (1 + progress * 0.6) * game.blaze;
    drawFlame(i * spacing - offset + hash(i) * 12, GROUND_Y - 6, 17 + 10 * progress, height, i * 1.9);
  }
}

/** Thin haze drifting past in front, kept high so it never hides the fight. */
export function drawSmokeFront(): void {
  const progress = levelProgress();
  for (let i = 0; i < 9; i++) {
    const x = wrap(hash(i) * 1500 + game.time * (26 + hash(i + 4) * 30) - game.cameraX * 0.9, 1500) - 260;
    drawSmoke(x, 40 + hash(i + 8) * 150, 130 + hash(i + 2) * 90, 0.16 + 0.22 * progress);
  }
}

// ---------- winter: wind and northern lights ----------
/** A whitening of the air and streaks of snow, visible slightly before the push is felt. */
export function drawWind(): void {
  const { wind } = game;
  if (!wind) return;
  const strength = Math.min(1, windStrength() + clamp(wind.time * 2, 0, 0.35));
  const isBlizzard = wind.push > 90;
  ctx.fillStyle = `rgba(214,230,242,${strength * (isBlizzard ? 0.3 : 0.13)})`;
  fillStage();
  ctx.strokeStyle = `rgba(240,248,255,${0.5 * strength})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 70; i++) {
    const y = hash(i) * STAGE_HEIGHT;
    const x = wrap(hash(i + 9) * 1200 + wind.direction * game.time * (900 + hash(i + 4) * 700), 1200) - 120;
    ctx.moveTo(x, y);
    ctx.lineTo(x - wind.direction * (40 + 50 * hash(i + 2)), y - 5);
  }
  ctx.stroke();
}

export function drawStars(): void {
  ctx.fillStyle = '#dfe9f2';
  for (let i = 0; i < 70; i++) {
    ctx.globalAlpha = 0.25 + 0.5 * hash(i + Math.floor(game.time * 2 + hash(i) * 9)); // twinkle
    ctx.fillRect(hash(i) * STAGE_WIDTH, hash(i + 50) * 260, 1.6, 1.6);
  }
  ctx.globalAlpha = 1;
}

/** Three curtains of light, drawn as thin vertical strips. */
export function drawAurora(): void {
  const stripWidth = 12;
  const { time, cameraX } = game;
  ['90,230,170', '110,170,255', '190,120,240'].forEach((color, n) => {
    for (let x = -20; x < STAGE_WIDTH + 20; x += stripWidth) {
      const slowWave = Math.sin(x * 0.006 + time * 0.22 + n * 2 - cameraX * 0.0004) * 34;
      const fastWave = Math.sin(x * 0.017 - time * 0.15 + n) * 12;
      const bottom = 58 + n * 30 + slowWave + fastWave;
      const alpha = 0.42 + 0.3 * Math.sin(x * 0.011 + time * 0.5 + n * 3);
      const height = 95 + 30 * Math.sin(x * 0.03 + time * 0.8);
      const strip = ctx.createLinearGradient(0, bottom - height, 0, bottom + 14);
      strip.addColorStop(0, `rgba(${color},0)`);
      strip.addColorStop(0.85, `rgba(${color},${Math.max(0, alpha)})`);
      strip.addColorStop(1, `rgba(${color},0)`);
      ctx.fillStyle = strip;
      ctx.fillRect(x, bottom - height, stripWidth, height + 14);
    }
  });
}

// ---------- falling through the air ----------
/** Snow, rain or embers, drawn over the darkness. Each flake's path is computed from the time, so none are stored. */
export function drawPrecipitation(): void {
  const { weather } = currentLevel();
  const { time, cameraX } = game;
  if (weather === 'snow') {
    ctx.fillStyle = 'rgba(225,238,248,.6)';
    for (let i = 0; i < 110; i++) {
      const y = ((hash(i) * 600 + time * (34 + hash(i + 3) * 55)) % 600) - 30;
      const x =
        hash(i + 7) * 1100 - cameraX * (0.5 + hash(i + 1) * 0.5) - time * 22 + Math.sin(time * 0.9 + i) * 16;
      const size = 1.2 + hash(i + 11) * 2;
      ctx.fillRect(wrap(x, 1000) - 20, y, size, size);
    }
  } else if (weather === 'rain') {
    ctx.strokeStyle = 'rgba(160,190,185,.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 70; i++) {
      const y = ((hash(i) * 700 + time * (620 + hash(i + 3) * 260)) % 600) - 40;
      const x = wrap(hash(i + 7) * 1100 - cameraX * 0.7 - y * 0.12, 1000) - 20;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 2.5, y + 19);
    }
    ctx.stroke();
  } else if (weather === 'embers') {
    for (let i = 0; i < 45; i++) {
      const y = 560 - ((hash(i) * 600 + time * (28 + hash(i + 3) * 60)) % 600);
      const x = wrap(hash(i + 7) * 1100 - cameraX * 0.6 + Math.sin(time + i) * 22, 1000) - 20;
      const alpha = 0.25 + 0.35 * hash(i + Math.floor(time * 6));
      ctx.fillStyle = `rgba(255,${120 + i * 2},60,${alpha})`;
      ctx.fillRect(x, y, 2.2, 2.2);
    }
  }
}
