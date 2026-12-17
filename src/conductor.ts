/** Chooses the music for wherever the game is. Runs on its own timer, so the rest of the game need not know about it. */
import { sound } from './core/audio';
import { currentLevel } from './data/levels';
import { THEMES } from './data/music';
import { game } from './state';

/** Milliseconds between looks at the game. Notes are handed over 0.4 seconds ahead, so this must stay well below that. */
const EVERY = 120;

export function startConductor(): void {
  setInterval(() => {
    const paused = game.mode === 'pause' || game.mode === 'cheat';
    const theme = paused ? null : THEMES[currentLevel().style];
    sound.score(theme, {
      fighting: game.fight !== null && game.mode === 'play',
      quiet: game.mode === 'title',
    });
  }, EVERY);
}
