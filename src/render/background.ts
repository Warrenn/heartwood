/** Sky, distant props and fog: everything behind the trees. */
import { elementAt, hash } from '../core/math';
import { GROUND_Y, STAGE_HEIGHT, STAGE_WIDTH, ctx } from '../core/stage';
import { currentLevel } from '../data/levels';
import type { BackgroundLayer, LevelDefinition } from '../data/levels';
import { game } from '../state';
import { fillDot, fillOval, fillPolygon, strokeLine, wrap } from './brushes';
import { PROP_FRAME, propSurfaces } from './props';
import { drawAurora, drawLightningBolt, drawSkyFlash, drawStars, drawWildfire, fillStage } from './weather';

export function drawBackground(): void {
  const level = currentLevel();
  const [farLayer, nearLayer] = level.layers;
  const [farProps = [], nearProps = []] = propSurfaces(game.levelIndex);
  drawSky(level);
  if (level.style === 'jungle') drawSkyFlash();
  if (level.style === 'cave') drawCaveRoof();
  drawLayer(farLayer, farProps, level.fog);
  if (level.style === 'jungle') drawLightningBolt();
  if (level.style === 'farm') drawWildfire();
  drawLayer(nearLayer, nearProps, level.fog);
  if (level.style === 'sea') drawBubbles();
}

/** Strings of bubbles rising from the sea bed. */
function drawBubbles(): void {
  ctx.strokeStyle = 'rgba(190,235,245,.35)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 26; i++) {
    const speed = 26 + hash(i) * 34;
    const y = GROUND_Y - wrap(game.time * speed + hash(i + 3) * 500, 460);
    const x =
      wrap(hash(i + 7) * 1400 - game.cameraX * 0.5, STAGE_WIDTH + 60) - 30 + Math.sin(y * 0.05 + i) * 5;
    ctx.beginPath();
    ctx.arc(x, y, 1.5 + hash(i + 11) * 3.5, 0, 7);
    ctx.stroke();
  }
}

function drawSky(level: LevelDefinition): void {
  const [top, middle, bottom] = level.sky;
  const sky = ctx.createLinearGradient(0, 0, 0, level.skyBottomY);
  sky.addColorStop(0, top);
  sky.addColorStop(0.65, middle);
  sky.addColorStop(1, bottom);
  ctx.fillStyle = sky;
  fillStage();
  if (level.style === 'space') drawStars();
  if (level.style === 'winter') {
    drawStars();
    drawAurora();
  }
  const { orb, halo } = level;
  const { x, y, radius } = orb ?? { x: 480, y: -40, radius: 1 };
  const glow = ctx.createRadialGradient(x, y, radius * 0.8, x, y, halo.radius);
  glow.addColorStop(0, `rgba(${halo.color},${halo.alpha})`);
  glow.addColorStop(1, `rgba(${halo.color},0)`);
  ctx.fillStyle = glow;
  fillStage();
  if (orb) {
    ctx.fillStyle = orb.color;
    fillDot(ctx, x, y, radius);
  } else {
    drawLightShafts();
  }
}

/** A roof of rock with teeth hanging from it, sliding by more slowly than the floor. */
function drawCaveRoof(): void {
  const spacing = 46;
  const offset = game.cameraX * 0.3;
  ctx.fillStyle = '#07080b';
  ctx.beginPath();
  ctx.moveTo(-20, -10);
  for (let i = Math.floor(offset / spacing) - 1; i * spacing < offset + STAGE_WIDTH + spacing; i++) {
    const x = i * spacing - offset;
    ctx.lineTo(x, 34 + 30 * hash(i * 1.3));
    ctx.lineTo(x + spacing * 0.5, 60 + 110 * hash(i) ** 2);
  }
  ctx.lineTo(STAGE_WIDTH + 20, -10);
  ctx.fill();
}

/** Light falling through the canopy. */
function drawLightShafts(): void {
  ctx.fillStyle = 'rgba(150,230,160,.055)';
  for (let i = 0; i < 5; i++) {
    const x = i * 220 - 60 + Math.sin(game.time * 0.2 + i) * 18;
    fillPolygon(ctx, [
      [x + 90, -20],
      [x + 150, -20],
      [x + 40, GROUND_Y],
      [x - 70, GROUND_Y],
    ]);
  }
}

function drawLayer(layer: BackgroundLayer, surfaces: readonly HTMLCanvasElement[], fog: string): void {
  const { parallax, spacing, scale, sink, sway, hills, props } = layer;
  const offset = game.cameraX * parallax;
  if (hills) drawHills(hills, offset);
  for (let i = Math.floor((offset - 260) / spacing); i * spacing < offset + STAGE_WIDTH + 260; i++) {
    // Position i always gets the same prop, size and placement, so the scenery holds still as you walk.
    const variation = hash(i + parallax * 100);
    const size = scale * (0.8 + variation * 0.5);
    const pick = Math.floor(hash(i * 1.7 + parallax * 31) * props.length);
    ctx.save();
    ctx.translate(i * spacing + variation * spacing * 0.45 - offset, GROUND_Y + sink);
    ctx.transform(size, 0, Math.sin(game.time * 0.6 + i) * sway, size, 0, 0);
    ctx.drawImage(elementAt(surfaces, pick), PROP_FRAME.x, PROP_FRAME.y, PROP_FRAME.w, PROP_FRAME.h);
    if (props[pick] === 'windmill') drawWindmillSails(layer.color, i);
    ctx.restore();
  }
  ctx.fillStyle = fog;
  for (let i = 0; i < 4; i++) {
    fillOval(ctx, wrap(i * 370 + game.time * 9 - offset, 1480) - 260, GROUND_Y - 12 + i * 7, 260, 34);
  }
}

function drawHills(color: string, offset: number): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-20, STAGE_HEIGHT);
  for (let x = -20; x <= STAGE_WIDTH + 20; x += 20) {
    ctx.lineTo(x, GROUND_Y - 34 - 26 * Math.sin((x + offset) * 0.006) - 12 * Math.sin((x + offset) * 0.015));
  }
  ctx.lineTo(STAGE_WIDTH + 20, STAGE_HEIGHT);
  ctx.fill();
}

function drawWindmillSails(color: string, seed: number): void {
  ctx.translate(0, -135);
  ctx.rotate(game.time * 0.35 + seed);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  for (let sail = 0; sail < 4; sail++) {
    ctx.rotate(Math.PI / 2);
    strokeLine(ctx, 0, 0, 0, -82);
    ctx.globalAlpha = 0.8;
    ctx.fillRect(1, -80, 15, 60);
    ctx.globalAlpha = 1;
  }
}
