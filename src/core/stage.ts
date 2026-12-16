/*
 * The canvas and the coordinate system.
 * World units are pixels on a 960x540 stage; x grows to the right, y grows DOWNWARD, so "above" means a smaller y.
 * The stage is scaled to fit the window, so nothing else needs to know the real screen size.
 */
export const STAGE_WIDTH = 960;
export const STAGE_HEIGHT = 540;
/** The y of the ground surface. Things standing on the ground have y === GROUND_Y. */
export const GROUND_Y = 440;

function context2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot draw on a 2D canvas.');
  return context;
}

function findCanvas(): HTMLCanvasElement {
  const element = document.getElementById('c');
  if (!element) throw new Error('index.html must contain <canvas id="c">.');
  return element as HTMLCanvasElement;
}

export const canvas = findCanvas();
/** The visible stage. */
export const ctx = context2d(canvas);

/** Creates an off-screen canvas, for artwork painted once and reused. */
export function createSurface(
  width: number,
  height: number,
): { surface: HTMLCanvasElement; pen: CanvasRenderingContext2D } {
  const surface = document.createElement('canvas');
  const pen = context2d(surface);
  surface.width = width;
  surface.height = height;
  return { surface, pen };
}

let pixelsPerUnit = 1;
/** Real canvas pixels per world unit. */
export const viewScale = (): number => pixelsPerUnit;

function fitToWindow(): void {
  const scale = Math.min(innerWidth / STAGE_WIDTH, innerHeight / STAGE_HEIGHT);
  const density = Math.min(devicePixelRatio || 1, 2);
  canvas.style.width = `${STAGE_WIDTH * scale}px`;
  canvas.style.height = `${STAGE_HEIGHT * scale}px`;
  canvas.width = Math.round(STAGE_WIDTH * scale * density);
  canvas.height = Math.round(STAGE_HEIGHT * scale * density);
  pixelsPerUnit = canvas.width / STAGE_WIDTH;
}
addEventListener('resize', fitToWindow);
fitToWindow();
