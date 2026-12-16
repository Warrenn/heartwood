/** Ground, pits, ice, scarecrows, ledges, and the things that pass in front of the player. */
import { hash } from '../core/math';
import { GROUND_Y, STAGE_HEIGHT, STAGE_WIDTH, ctx } from '../core/stage';
import { currentLevel } from '../data/levels';
import type { LevelStyle } from '../data/levels';
import { game } from '../state';
import type { IcePatch, Ledge, LedgeStyle, Span } from '../types';
import { fillOval, fillPolygon, isOnScreen, leaf } from './brushes';
import { drawStalk } from './props';
import { drawSmokeFront, drawWind } from './weather';

/** How far down the soil is painted. */
const SOIL_DEPTH = 140;

export function drawGround(): void {
  const level = currentLevel();
  const { cameraX } = game;
  if (level.pit) drawPitBottom(level.pit.fill, level.pit.surface);
  for (const ground of game.grounds) {
    if (isOnScreen(ground.x - cameraX, ground.w)) SOIL[level.style](ground, ground.x - cameraX);
  }
  for (const patch of game.ice) if (isOnScreen(patch.x - cameraX, patch.w)) drawIce(patch);
  for (const { x } of game.scarecrows) if (isOnScreen(x - cameraX - 40, 80)) drawScarecrow(x);
  for (const ledge of game.ledges) if (isOnScreen(ledge.x - cameraX, ledge.w)) drawLedge(ledge);
}

/** Water, mud or ice at the bottom of the pits, with a moving surface. */
function drawPitBottom(fill: string, surface: string): void {
  ctx.fillStyle = fill;
  ctx.fillRect(-20, GROUND_Y + 34, STAGE_WIDTH + 40, STAGE_HEIGHT);
  ctx.strokeStyle = surface;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let x = -20; x <= STAGE_WIDTH + 20; x += 12) {
    ctx.lineTo(x, GROUND_Y + 35 + Math.sin((x + game.cameraX) * 0.06 + game.time * 2) * 2.5);
  }
  ctx.stroke();
}

// ---------- soil ----------
/** `ground` is in world coordinates, for repeatable noise; `x` is its left edge on screen. */
const SOIL: Readonly<Record<LevelStyle, (ground: Span, x: number) => void>> = {
  sea(ground, x) {
    ctx.fillStyle = '#0d2a33';
    ctx.fillRect(x, GROUND_Y, ground.w, SOIL_DEPTH);
    // Pale sand, rippled, with shells lying on it
    ctx.fillStyle = '#6c9c98';
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 10);
    for (let i = 0; i <= ground.w; i += 18) {
      ctx.lineTo(x + Math.min(i, ground.w), GROUND_Y - 1 - 3 * hash(Math.floor((ground.x + i) / 18)));
    }
    ctx.lineTo(x + ground.w, GROUND_Y + 10);
    ctx.fill();
    ctx.fillStyle = '#d8c9b0';
    for (let i = 22; i < ground.w - 10; i += 71) {
      const r = hash(ground.x + i);
      fillOval(ctx, x + i + r * 20, GROUND_Y - 1, 4 + r * 3, 2.2);
    }
    ctx.fillStyle = '#081c23';
    for (let i = 30; i < ground.w - 30; i += 89) {
      const r = hash(ground.x + i + 4);
      fillOval(ctx, x + i + r * 30, GROUND_Y + 34 + r * 50, 10 + r * 14, 4 + r * 4);
    }
  },

  city(ground, x) {
    ctx.fillStyle = '#17181a';
    ctx.fillRect(x, GROUND_Y, ground.w, SOIL_DEPTH);
    // The road, with what is left of its markings
    ctx.fillStyle = '#34363a';
    ctx.fillRect(x, GROUND_Y, ground.w, 7);
    ctx.fillStyle = '#8c8a62';
    for (let i = 20; i < ground.w - 30; i += 64) {
      if (hash(ground.x + i) > 0.3) ctx.fillRect(x + i, GROUND_Y + 2, 26, 2);
    }
    // Pipes and cracks below
    ctx.strokeStyle = '#2a2c2f';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 62);
    ctx.lineTo(x + ground.w, GROUND_Y + 62);
    ctx.stroke();
    ctx.strokeStyle = '#0c0d0e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 30; i < ground.w - 30; i += 77) {
      const r = hash(ground.x + i + 2);
      ctx.moveTo(x + i, GROUND_Y + 7);
      ctx.lineTo(x + i + 10 - r * 20, GROUND_Y + 24);
      ctx.lineTo(x + i + r * 16, GROUND_Y + 40 + r * 14);
    }
    ctx.stroke();
  },

  cave(ground, x) {
    ctx.fillStyle = '#14151a';
    ctx.fillRect(x, GROUND_Y, ground.w, SOIL_DEPTH);
    ctx.fillStyle = '#3a3d47';
    ctx.fillRect(x, GROUND_Y, ground.w, 6);
    // Loose stones on top, seams of crystal below
    ctx.fillStyle = '#4b4f5a';
    for (let i = 10; i < ground.w - 6; i += 31) {
      const r = hash(ground.x + i);
      fillOval(ctx, x + i + r * 12, GROUND_Y - 1, 4 + r * 5, 2.5 + r * 2);
    }
    ctx.strokeStyle = '#2f6f78';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 26; i < ground.w - 30; i += 83) {
      const r = hash(ground.x + i + 3);
      ctx.moveTo(x + i, GROUND_Y + 24 + r * 30);
      ctx.lineTo(x + i + 14, GROUND_Y + 36 + r * 34);
      ctx.lineTo(x + i + 9, GROUND_Y + 54 + r * 40);
    }
    ctx.stroke();
  },

  desert(ground, x) {
    ctx.fillStyle = '#6b4424';
    ctx.fillRect(x, GROUND_Y, ground.w, SOIL_DEPTH);
    // Sand, rippled along the top
    ctx.fillStyle = '#c99a58';
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 12);
    for (let i = 0; i <= ground.w; i += 16) {
      ctx.lineTo(x + Math.min(i, ground.w), GROUND_Y - 1 - 2.5 * hash(Math.floor((ground.x + i) / 16)));
    }
    ctx.lineTo(x + ground.w, GROUND_Y + 12);
    ctx.fill();
    ctx.strokeStyle = '#8a5c30';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 14; i < ground.w - 30; i += 52) {
      const r = hash(ground.x + i);
      ctx.moveTo(x + i, GROUND_Y + 24 + r * 60);
      ctx.quadraticCurveTo(x + i + 14, GROUND_Y + 20 + r * 60, x + i + 28, GROUND_Y + 25 + r * 60);
    }
    ctx.stroke();
  },

  space(ground, x) {
    ctx.fillStyle = '#1b1826';
    ctx.fillRect(x, GROUND_Y, ground.w, SOIL_DEPTH);
    ctx.fillStyle = '#7d7a90';
    ctx.fillRect(x, GROUND_Y, ground.w, 5);
    // Craters
    ctx.fillStyle = '#100e18';
    for (let i = 30; i < ground.w - 30; i += 97) {
      const r = hash(ground.x + i);
      fillOval(ctx, x + i + r * 30, GROUND_Y + 30 + r * 50, 12 + r * 16, 4 + r * 5);
    }
    ctx.fillStyle = '#5a5870';
    for (let i = 12; i < ground.w - 8; i += 43) {
      const r = hash(ground.x + i + 7);
      fillOval(ctx, x + i + r * 14, GROUND_Y + 2, 7 + r * 6, 1.8);
    }
  },

  forest(ground, x) {
    ctx.fillStyle = '#15120f';
    ctx.fillRect(x, GROUND_Y, ground.w, SOIL_DEPTH);
    ctx.fillStyle = '#2c2a20';
    ctx.fillRect(x, GROUND_Y, ground.w, 5);
    // Grass
    ctx.strokeStyle = '#39382a';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let i = 4; i < ground.w; i += 9) {
      const r = hash(ground.x + i);
      ctx.moveTo(x + i, GROUND_Y + 1);
      ctx.lineTo(x + i + r * 8 - 4, GROUND_Y - 3 - r * 9);
    }
    ctx.stroke();
    // Roots
    ctx.strokeStyle = '#241d17';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 20; i < ground.w - 20; i += 47) {
      const r = hash(ground.x + i + 5);
      ctx.moveTo(x + i, GROUND_Y + 8);
      ctx.quadraticCurveTo(x + i + 18, GROUND_Y + 30 + r * 20, x + i + r * 30 - 10, GROUND_Y + 50 + r * 36);
    }
    ctx.stroke();
  },

  winter(ground, x) {
    ctx.fillStyle = '#1b2530';
    ctx.fillRect(x, GROUND_Y, ground.w, SOIL_DEPTH);
    // Snow, uneven above and below
    ctx.fillStyle = '#c9d8e2';
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 16);
    for (let i = 0; i <= ground.w; i += 14) {
      ctx.lineTo(x + Math.min(i, ground.w), GROUND_Y - 2 - 3 * hash(Math.floor((ground.x + i) / 14)));
    }
    ctx.lineTo(x + ground.w, GROUND_Y + 16);
    for (let i = ground.w; i >= 0; i -= 18) {
      ctx.lineTo(x + i, GROUND_Y + 12 + 9 * hash(Math.floor((ground.x + i) / 18) + 5));
    }
    ctx.fill();
    // Cracks in the frozen earth
    ctx.strokeStyle = '#34424f';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 30; i < ground.w - 30; i += 70) {
      const r = hash(ground.x + i);
      ctx.moveTo(x + i, GROUND_Y + 44 + r * 20);
      ctx.lineTo(x + i + 24, GROUND_Y + 50 + r * 26);
    }
    ctx.stroke();
  },

  jungle(ground, x) {
    ctx.fillStyle = '#1a1f12';
    ctx.fillRect(x, GROUND_Y, ground.w, SOIL_DEPTH);
    // Moss, ragged below
    ctx.fillStyle = '#33561f';
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y - 2);
    ctx.lineTo(x + ground.w, GROUND_Y - 2);
    for (let i = ground.w; i >= 0; i -= 11) ctx.lineTo(x + i, GROUND_Y + 8 + 16 * hash(ground.x + i));
    ctx.fill();
    // Ferns
    ctx.fillStyle = '#2c4d22';
    for (let i = 16; i < ground.w - 10; i += 58) {
      const r = hash(ground.x + i);
      if (r > 0.75) continue;
      for (let k = -2; k <= 2; k++) leaf(ctx, x + i, GROUND_Y + 3, 17 + r * 16, -Math.PI / 2 + k * 0.5);
    }
    // Roots trailing into the water
    ctx.strokeStyle = '#3f5a2c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const right = x + ground.w;
    for (const [rootX, side] of [
      [x + 5, -1],
      [x + 14, -1],
      [right - 5, 1],
      [right - 14, 1],
    ] as const) {
      ctx.moveTo(rootX, GROUND_Y + 6);
      ctx.quadraticCurveTo(rootX + side * 11, GROUND_Y + 24, rootX + side * 5, GROUND_Y + 52);
    }
    ctx.stroke();
  },

  farm(ground, x) {
    // Fence, with gaps where it has fallen
    ctx.strokeStyle = '#4b2a18';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 20; i < ground.w - 70; i += 66) {
      const r = hash(Math.floor(ground.x) + i);
      if (r > 0.7) continue;
      ctx.moveTo(x + i, GROUND_Y);
      ctx.lineTo(x + i + r * 5, GROUND_Y - 39);
      ctx.moveTo(x + i, GROUND_Y - 30);
      ctx.lineTo(x + i + 66, GROUND_Y - 28 - r * 5);
      ctx.moveTo(x + i, GROUND_Y - 15);
      ctx.lineTo(x + i + 66, GROUND_Y - 14);
    }
    ctx.stroke();
    ctx.fillStyle = '#2e180e';
    ctx.fillRect(x, GROUND_Y, ground.w, SOIL_DEPTH);
    // Stubble
    ctx.fillStyle = '#7a4d24';
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 9);
    for (let i = 0; i <= ground.w; i += 11) {
      ctx.lineTo(x + Math.min(i, ground.w), GROUND_Y + ((i / 11) % 2 ? 3 : -2));
    }
    ctx.lineTo(x + ground.w, GROUND_Y + 9);
    ctx.fill();
    // Furrows
    ctx.strokeStyle = '#44240f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let y = 24; y < 100; y += 19) {
      ctx.moveTo(x, GROUND_Y + y);
      ctx.lineTo(x + ground.w, GROUND_Y + y);
    }
    ctx.stroke();
  },
};

function drawIce(patch: IcePatch): void {
  const x = patch.x - game.cameraX;
  const ice = ctx.createLinearGradient(0, GROUND_Y - 5, 0, GROUND_Y + 13);
  ice.addColorStop(0, '#d9f4ff');
  ice.addColorStop(0.3, '#74b8dc');
  ice.addColorStop(1, '#3f7ea6');
  ctx.fillStyle = ice;
  fillOval(ctx, x + patch.w / 2, GROUND_Y + 3, patch.w / 2 + 6, 10);
  ctx.strokeStyle = 'rgba(255,255,255,.75)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 25; i < patch.w - 30; i += 46) {
    ctx.moveTo(x + i, GROUND_Y + 1);
    ctx.lineTo(x + i + 22, GROUND_Y - 2);
  }
  ctx.stroke();
}

/** It always faces you. Its eyes are in glows.ts. */
function drawScarecrow(worldX: number): void {
  const x = worldX - game.cameraX;
  const y = GROUND_Y;
  const face = game.player.x < worldX ? -1 : 1;
  const headX = x + Math.sin(game.time * 0.8 + worldX) * 2;
  ctx.strokeStyle = '#3a2213';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(headX, y - 88);
  ctx.moveTo(x - 33, y - 69);
  ctx.lineTo(x + 33, y - 73);
  ctx.stroke();
  // Coat
  ctx.fillStyle = '#33303a';
  fillPolygon(ctx, [
    [x - 34, y - 76],
    [x + 34, y - 79],
    [x + 34, y - 64],
    [x + 13, y - 62],
    [x + 16, y - 24],
    [x + 5, y - 31],
    [x - 4, y - 22],
    [x - 15, y - 29],
    [x - 12, y - 61],
    [x - 34, y - 61],
  ]);
  // Sack head and stitched mouth
  ctx.fillStyle = '#b08d58';
  fillOval(ctx, headX + face * 2, y - 91, 10, 12, face * 0.12);
  ctx.strokeStyle = '#2a160b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(headX - 4 + face * 4, y - 85);
  ctx.lineTo(headX + 4 + face * 4, y - 86);
  ctx.stroke();
  // Hat
  ctx.fillStyle = '#241710';
  ctx.fillRect(headX - 17, y - 102, 34, 3.5);
  ctx.fillRect(headX - 9, y - 115, 18, 14);
}

// ---------- ledges ----------
function drawLedge(ledge: Ledge): void {
  const x = ledge.x - game.cameraX;
  if (ledge.kind === 'mushroom') drawMushroom(ledge, x);
  else if (ledge.kind === 'lilyPad') drawLilyPad(ledge, x);
  else LEDGE_ART[ledge.style ?? currentLevel().ledgeStyle](ledge, x);
}

/** Two splayed legs down to the ground. */
function drawLedgeLegs(ledge: Ledge, x: number, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (const i of [18, ledge.w - 18]) {
    ctx.moveTo(x + i, ledge.y + 13);
    ctx.lineTo(x + i + (i < 30 ? -7 : 7), GROUND_Y + 4);
  }
  ctx.stroke();
}

const LEDGE_ART: Readonly<Record<LedgeStyle, (ledge: Ledge, x: number) => void>> = {
  plank(ledge, x) {
    ctx.fillStyle = '#30261d';
    ctx.fillRect(x, ledge.y, ledge.w, 14);
    ctx.fillStyle = '#4a4634';
    ctx.fillRect(x, ledge.y, ledge.w, 3);
    drawLedgeLegs(ledge, x, '#211a14');
  },

  /** Snow on top, icicles below. */
  log(ledge, x) {
    drawLedgeLegs(ledge, x, '#28303a');
    ctx.fillStyle = '#3d3a3a';
    ctx.fillRect(x, ledge.y, ledge.w, 14);
    ctx.fillStyle = '#d3e0e8';
    ctx.fillRect(x - 2, ledge.y - 2, ledge.w + 4, 6);
    ctx.fillStyle = '#a9cbdc';
    ctx.beginPath();
    for (let i = 8; i < ledge.w - 6; i += 15) {
      const length = 8 + 14 * hash(ledge.x + i);
      ctx.moveTo(x + i - 3, ledge.y + 13);
      ctx.lineTo(x + i, ledge.y + 13 + length);
      ctx.lineTo(x + i + 3, ledge.y + 13);
    }
    ctx.fill();
  },

  /** Hung from above on two lianas. */
  branch(ledge, x) {
    ctx.strokeStyle = '#37502c';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (const i of [12, ledge.w - 12]) {
      ctx.moveTo(x + i, ledge.y);
      ctx.quadraticCurveTo(x + i + Math.sin(game.time + ledge.x) * 5, ledge.y / 2, x + i, -20);
    }
    ctx.stroke();
    ctx.fillStyle = '#3a2c1c';
    ctx.fillRect(x, ledge.y + 1, ledge.w, 11);
    ctx.fillStyle = '#3f6a28';
    ctx.fillRect(x, ledge.y - 1, ledge.w, 5);
    for (let i = 6; i < ledge.w; i += 17) {
      leaf(ctx, x + i, ledge.y + 8, 16 + 10 * hash(ledge.x + i), 1.2 + hash(i) * 0.8);
    }
  },

  canopy(ledge, x) {
    ctx.fillStyle = '#4a3822';
    ctx.fillRect(x, ledge.y, ledge.w, 13);
    ctx.fillStyle = '#4c7a2e';
    ctx.fillRect(x - 4, ledge.y - 2, ledge.w + 8, 6);
    ctx.fillStyle = '#2f5722';
    for (let i = 0; i < ledge.w; i += 13) {
      leaf(ctx, x + i, ledge.y + 8, 26 + 20 * hash(ledge.x + i), 0.7 + hash(i + 2) * 1.7);
    }
    ctx.strokeStyle = '#3f5a2c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 20; i < ledge.w; i += 62) {
      const endY = ledge.y + 60 + 45 * hash(ledge.x + i);
      ctx.moveTo(x + i, ledge.y + 10);
      ctx.quadraticCurveTo(x + i + Math.sin(game.time + i) * 6, ledge.y + 50, x + i, endY);
    }
    ctx.stroke();
  },

  /** A slab of stone on a stalagmite, with crystals growing under it. */
  rock(ledge, x) {
    const middle = x + ledge.w / 2;
    ctx.fillStyle = '#2a2d36';
    ctx.beginPath();
    ctx.moveTo(middle - 26, GROUND_Y + 4);
    ctx.lineTo(middle - 9, ledge.y + 10);
    ctx.lineTo(middle + 9, ledge.y + 10);
    ctx.lineTo(middle + 26, GROUND_Y + 4);
    ctx.fill();
    ctx.fillStyle = '#4a4e5a';
    ctx.beginPath();
    ctx.moveTo(x - 3, ledge.y);
    ctx.lineTo(x + ledge.w + 3, ledge.y);
    ctx.lineTo(x + ledge.w - 8, ledge.y + 13);
    ctx.lineTo(x + ledge.w * 0.6, ledge.y + 19);
    ctx.lineTo(x + ledge.w * 0.3, ledge.y + 15);
    ctx.lineTo(x + 8, ledge.y + 17);
    ctx.fill();
    ctx.fillStyle = '#6d7280';
    ctx.fillRect(x - 3, ledge.y, ledge.w + 6, 3);
    ctx.fillStyle = '#5fd0d8';
    ctx.beginPath();
    for (let i = 16; i < ledge.w - 10; i += 34) {
      const length = 9 + 12 * hash(ledge.x + i);
      ctx.moveTo(x + i - 4, ledge.y + 14);
      ctx.lineTo(x + i + 2, ledge.y + 14 + length);
      ctx.lineTo(x + i + 5, ledge.y + 14);
    }
    ctx.fill();
  },

  /** A shelf of layered red rock on a wind-cut column, narrowest in the middle. */
  sandstone(ledge, x) {
    const middle = x + ledge.w / 2;
    ctx.fillStyle = '#7a3f24';
    ctx.beginPath();
    ctx.moveTo(middle - 30, ledge.y + 12);
    ctx.quadraticCurveTo(middle - 6, (ledge.y + GROUND_Y) / 2, middle - 24, GROUND_Y + 4);
    ctx.lineTo(middle + 24, GROUND_Y + 4);
    ctx.quadraticCurveTo(middle + 6, (ledge.y + GROUND_Y) / 2, middle + 30, ledge.y + 12);
    ctx.fill();
    ctx.fillStyle = '#a85a30';
    ctx.fillRect(x, ledge.y, ledge.w, 15);
    ctx.fillStyle = '#d08a4a';
    ctx.fillRect(x - 2, ledge.y, ledge.w + 4, 4);
    ctx.fillStyle = '#8a4526';
    ctx.fillRect(x + 4, ledge.y + 8, ledge.w - 8, 2);
  },

  /** A metal pad with running lights, held up by nothing but a glow. */
  hover(ledge, x) {
    const bob = Math.sin(game.time * 2 + ledge.x) * 1.5;
    const y = ledge.y;
    const glow = ctx.createLinearGradient(0, y + 12, 0, y + 46);
    glow.addColorStop(0, 'rgba(125,255,220,.45)');
    glow.addColorStop(1, 'rgba(125,255,220,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.moveTo(x + 22, y + 12);
    ctx.lineTo(x + ledge.w - 22, y + 12);
    ctx.lineTo(x + ledge.w - 40, y + 46 + bob);
    ctx.lineTo(x + 40, y + 46 + bob);
    ctx.fill();
    ctx.fillStyle = '#596270';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + ledge.w, y);
    ctx.lineTo(x + ledge.w - 14, y + 13);
    ctx.lineTo(x + 14, y + 13);
    ctx.fill();
    ctx.fillStyle = '#aab4c2';
    ctx.fillRect(x, y, ledge.w, 3);
    for (let i = 12; i < ledge.w - 6; i += 22) {
      const lit = Math.floor(game.time * 3 + i / 22) % 4 === 0;
      ctx.fillStyle = lit ? '#7dffdc' : '#2f6f66';
      ctx.fillRect(x + i, y + 6, 6, 3);
    }
  },

  /** A plate of table coral on a thick stalk, with weed trailing from its rim. */
  tableCoral(ledge, x) {
    const middle = x + ledge.w / 2;
    ctx.fillStyle = '#a8456a';
    ctx.beginPath();
    ctx.moveTo(middle - 20, GROUND_Y + 4);
    ctx.quadraticCurveTo(middle - 8, ledge.y + 40, middle - 34, ledge.y + 10);
    ctx.lineTo(middle + 34, ledge.y + 10);
    ctx.quadraticCurveTo(middle + 8, ledge.y + 40, middle + 20, GROUND_Y + 4);
    ctx.fill();
    ctx.fillStyle = '#e0668c';
    ctx.beginPath();
    ctx.ellipse(middle, ledge.y + 7, ledge.w / 2 + 3, 8, 0, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#ff9db8';
    ctx.fillRect(x, ledge.y, ledge.w, 3);
    ctx.fillStyle = '#fff0dc';
    for (let i = 10; i < ledge.w - 6; i += 13) {
      ctx.beginPath();
      ctx.arc(x + i + 3 * hash(ledge.x + i), ledge.y + 8 + 3 * hash(i), 1.5, 0, 7);
      ctx.fill();
    }
    ctx.strokeStyle = '#2f9a5a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (const i of [8, ledge.w - 8]) {
      ctx.moveTo(x + i, ledge.y + 10);
      for (let down = 10; down < 44; down += 8) {
        ctx.lineTo(x + i + Math.sin(down * 0.2 + game.time * 2 + i) * 4, ledge.y + 10 + down);
      }
    }
    ctx.stroke();
  },

  /** Builders' scaffolding: steel poles, cross-braces, and a board to stand on. */
  scaffold(ledge, x) {
    ctx.strokeStyle = '#6a7078';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (const i of [8, ledge.w - 8]) {
      ctx.moveTo(x + i, ledge.y - 16);
      ctx.lineTo(x + i, GROUND_Y + 4);
    }
    ctx.stroke();
    ctx.strokeStyle = '#4a5058';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 8, ledge.y + 14);
    ctx.lineTo(x + ledge.w - 8, GROUND_Y);
    ctx.moveTo(x + ledge.w - 8, ledge.y + 14);
    ctx.lineTo(x + 8, GROUND_Y);
    ctx.moveTo(x + 8, ledge.y - 14);
    ctx.lineTo(x + ledge.w - 8, ledge.y - 14);
    ctx.stroke();
    ctx.fillStyle = '#6b5a3a';
    ctx.fillRect(x, ledge.y, ledge.w, 9);
    ctx.fillStyle = '#8f7a4e';
    ctx.fillRect(x, ledge.y, ledge.w, 3);
    // A strip of hazard tape along the edge.
    for (let i = 0; i < ledge.w; i += 16) {
      ctx.fillStyle = (i / 16) % 2 ? '#1c1c1c' : '#c9a52a';
      ctx.fillRect(x + i, ledge.y + 9, Math.min(16, ledge.w - i), 3);
    }
  },

  /** Stacked down to the ground. */
  bale(ledge, x) {
    const rows = Math.round((GROUND_Y - ledge.y) / 40);
    const columns = Math.round(ledge.w / 60);
    const width = ledge.w / columns;
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const baleX = x + column * width;
        const y = ledge.y + row * 40;
        ctx.fillStyle = (row + column) % 2 ? '#a3762c' : '#b5862f';
        ctx.fillRect(baleX + 1, y, width - 2, 39);
        ctx.fillStyle = '#d3a64a';
        ctx.fillRect(baleX + 1, y, width - 2, 4);
        ctx.fillStyle = '#6e4a18'; // twine
        ctx.fillRect(baleX + width * 0.25, y, 2.5, 39);
        ctx.fillRect(baleX + width * 0.72, y, 2.5, 39);
      }
    }
  },
};

function drawMushroom(ledge: Extract<Ledge, { kind: 'mushroom' }>, x: number): void {
  const squash = Math.max(0, ledge.squash);
  const centerX = x + ledge.w / 2;
  const y = ledge.y + squash * 16;
  ctx.fillStyle = '#b9ac8a';
  ctx.fillRect(centerX - 9, y + 6, 18, GROUND_Y - y - 4);
  ctx.fillStyle = '#c24a7a';
  ctx.beginPath();
  ctx.ellipse(centerX, y + 11, ledge.w / 2 + 5 + squash * 8, 16, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#f3d6df';
  for (const [dx, dy] of [
    [-18, 5],
    [-3, 0],
    [14, 4],
  ] as const)
    fillOval(ctx, centerX + dx, y + dy, 4.5, 2.8);
}

function drawLilyPad(ledge: Extract<Ledge, { kind: 'lilyPad' }>, x: number): void {
  const centerX = x + ledge.w / 2;
  const aboutToSink = ledge.load > 0.35 && ledge.load < 0.8;
  const tremble = aboutToSink ? Math.sin(game.time * 40) * 1.5 : 0;
  ctx.fillStyle = '#3f8a45';
  ctx.beginPath();
  ctx.ellipse(centerX + tremble, ledge.y + 4, ledge.w / 2 + 4, 8, 0, 0.25, 6.1);
  ctx.lineTo(centerX, ledge.y + 4); // the notch
  ctx.fill();
  ctx.fillStyle = '#62b05c';
  ctx.fillRect(x + 6 + tremble, ledge.y, ledge.w - 16, 3);
  ctx.fillStyle = '#e4a6c6';
  for (let k = -1; k <= 1; k++) leaf(ctx, x + ledge.w - 12, ledge.y + 2, 10, -Math.PI / 2 + k * 0.6);
}

// ---------- in front of the player ----------
/** Corn you can lose things in, leaves hanging across the jungle, smoke and blowing snow. */
export function drawForeground(): void {
  for (const patch of game.corn) if (isOnScreen(patch.x - game.cameraX, patch.w)) drawCorn(patch);
  const { style } = currentLevel();
  if (style === 'farm') drawSmokeFront();
  if (style === 'winter') drawWind();
  if (style === 'jungle') drawHangingLeaves();
}

function drawCorn(patch: Span): void {
  const movers = [game.player, ...game.trees.filter((tree) => tree.kind === 'sapling' && tree.awake)];
  for (let i = 0; i < patch.w; i += 15) {
    const x = patch.x + i;
    const r = hash(x);
    const stirred = movers.some((mover) => Math.abs(mover.x - x) < 24); // it gives them away
    const color = r < 0.5 ? '#a07c30' : '#836423';
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    const lean = Math.sin(game.time * (stirred ? 17 : 1.4) + x) * (stirred ? 8 : 4);
    drawStalk(ctx, x - game.cameraX, GROUND_Y + 4, 60 + r * 26, lean);
  }
}

/** Moves faster than the world, as things close to the eye do. */
function drawHangingLeaves(): void {
  const spacing = 130;
  const offset = game.cameraX * 1.25;
  ctx.fillStyle = '#04100a';
  ctx.strokeStyle = '#04100a';
  for (let i = Math.floor(offset / spacing) - 1; i * spacing < offset + STAGE_WIDTH + spacing; i++) {
    const x = i * spacing + hash(i) * 70 - offset;
    const sway = Math.sin(game.time * 0.7 + i) * 0.06;
    for (let k = -2; k <= 2; k++) {
      leaf(ctx, x, -14, 80 + 50 * hash(i + k * 3 + 2), Math.PI / 2 + k * 0.52 + sway);
    }
    if (hash(i + 5) >= 0.4) continue;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + 40, -20);
    ctx.quadraticCurveTo(x + 48 + sway * 200, 80, x + 40 + sway * 300, 130 + 70 * hash(i + 8));
    ctx.stroke();
  }
}
