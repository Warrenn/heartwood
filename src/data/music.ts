/*
 * The music of each level, written down as numbers. core/music.ts plays it; nothing here makes a sound.
 *
 * A theme is a key (`root` and `scale`), a speed (`beat`) and a few parts playing at once. A part is one instrument
 * (`voice`) going round and round a `pattern`. The pattern is a list of notes, one per step: each is a step of the
 * scale counted from the root (0 is the root, 7 is the eighth note of a seven-note scale, so an octave up), or null
 * for a rest.
 */
import type { LevelStyle } from './levels';

export interface Voice {
  /** 'noise' is hiss through a filter, for drums, drips and breath. Everything else is a pitched tone. */
  readonly wave: OscillatorType | 'noise';
  /** Loudness at the top of the note, 0 to 1. */
  readonly volume: number;
  /** Seconds to swell in. */
  readonly attack: number;
  /** Seconds to die away. */
  readonly decay: number;
  /** Octaves above or below the theme's root. */
  readonly octave?: number;
  /** A wobble in pitch: how many times a second, and how far in semitones. */
  readonly vibrato?: { readonly rate: number; readonly depth: number };
  /** The note starts this many semitones off and slides into tune over `slide` seconds. */
  readonly bend?: number;
  readonly slide?: number;
  /** A second copy of the note this many cents out of tune, for a sour, old sound. */
  readonly sour?: number;
  /** Where the low-pass filter sits, in Hz. For noise, the pitch of the hiss. */
  readonly filter?: number;
  /** How much of the note goes into the echo, 0 to 1. */
  readonly echo?: number;
}

export interface Part {
  readonly voice: Voice;
  /** Beats per step of the pattern. */
  readonly step: number;
  readonly pattern: readonly (number | null)[];
  /** The chance each written note is actually played. Below 1 the part never quite repeats. */
  readonly chance?: number;
}

export interface Theme {
  /** The root note, in Hz. */
  readonly root: number;
  /** Semitones above the root, one octave of them. */
  readonly scale: readonly number[];
  /** Seconds per beat. */
  readonly beat: number;
  readonly parts: readonly Part[];
}

const _ = null;

// ---------- instruments ----------
const MUSIC_BOX: Voice = {
  wave: 'sine',
  volume: 0.16,
  attack: 0.005,
  decay: 1.6,
  octave: 2,
  sour: 14,
  echo: 0.45,
};
const CELLO: Voice = {
  wave: 'sawtooth',
  volume: 0.07,
  attack: 1.2,
  decay: 4.5,
  octave: -1,
  filter: 420,
  vibrato: { rate: 4.5, depth: 0.12 },
};
const HAND_DRUM: Voice = {
  wave: 'sine',
  volume: 0.3,
  attack: 0.004,
  decay: 0.22,
  octave: -1,
  bend: 7,
  slide: 0.06,
};
const SHAKER: Voice = { wave: 'noise', volume: 0.05, attack: 0.004, decay: 0.07, filter: 5200 };
const BONE_FLUTE: Voice = {
  wave: 'triangle',
  volume: 0.1,
  attack: 0.12,
  decay: 1.4,
  octave: 1,
  vibrato: { rate: 5.5, depth: 0.25 },
  bend: -1,
  slide: 0.25,
  echo: 0.4,
};
const FIDDLE: Voice = {
  wave: 'sawtooth',
  volume: 0.055,
  attack: 0.09,
  decay: 0.9,
  octave: 1,
  filter: 1900,
  vibrato: { rate: 6, depth: 0.3 },
  sour: 22,
  echo: 0.2,
};
const BANJO: Voice = { wave: 'square', volume: 0.05, attack: 0.003, decay: 0.38, filter: 1500, sour: 9 };
const WASHTUB: Voice = { wave: 'triangle', volume: 0.2, attack: 0.01, decay: 0.5, octave: -2 };
const GLASS: Voice = { wave: 'sine', volume: 0.1, attack: 0.01, decay: 3.4, octave: 3, sour: 6, echo: 0.6 };
const COLD_PAD: Voice = {
  wave: 'triangle',
  volume: 0.06,
  attack: 2.5,
  decay: 5,
  vibrato: { rate: 0.4, depth: 0.15 },
};
const WIND_BREATH: Voice = { wave: 'noise', volume: 0.05, attack: 1.6, decay: 2.6, filter: 700 };
const DRIP: Voice = {
  wave: 'sine',
  volume: 0.14,
  attack: 0.002,
  decay: 0.3,
  octave: 3,
  bend: 5,
  slide: 0.05,
  echo: 0.75,
};
const DEEP: Voice = { wave: 'sine', volume: 0.3, attack: 0.4, decay: 3.2, octave: -2 };
const STONE_KNOCK: Voice = {
  wave: 'noise',
  volume: 0.12,
  attack: 0.002,
  decay: 0.12,
  filter: 320,
  echo: 0.6,
};
const REED: Voice = {
  wave: 'sawtooth',
  volume: 0.05,
  attack: 0.07,
  decay: 1.1,
  octave: 1,
  filter: 1300,
  vibrato: { rate: 6.5, depth: 0.35 },
  bend: 1,
  slide: 0.12,
  echo: 0.3,
};
const DRONE: Voice = { wave: 'sawtooth', volume: 0.05, attack: 1.5, decay: 5, octave: -1, filter: 300 };
const FRAME_DRUM: Voice = {
  wave: 'sine',
  volume: 0.26,
  attack: 0.004,
  decay: 0.3,
  octave: -2,
  bend: 5,
  slide: 0.05,
};
const RATTLE: Voice = { wave: 'noise', volume: 0.04, attack: 0.002, decay: 0.05, filter: 3800 };
const THEREMIN: Voice = {
  wave: 'sine',
  volume: 0.1,
  attack: 0.3,
  decay: 1.8,
  octave: 2,
  vibrato: { rate: 5, depth: 0.4 },
  bend: -3,
  slide: 0.5,
  echo: 0.5,
};
const PING: Voice = { wave: 'sine', volume: 0.09, attack: 0.002, decay: 0.9, octave: 4, echo: 0.8 };
const VOID_PAD: Voice = { wave: 'triangle', volume: 0.07, attack: 3, decay: 6, octave: -1, sour: 30 };
const WHALE: Voice = {
  wave: 'sine',
  volume: 0.12,
  attack: 0.5,
  decay: 2.8,
  bend: 9,
  slide: 2.2,
  vibrato: { rate: 3, depth: 0.2 },
  echo: 0.6,
};
const HARP: Voice = { wave: 'triangle', volume: 0.09, attack: 0.005, decay: 1.3, octave: 1, echo: 0.5 };
const SWELL: Voice = { wave: 'noise', volume: 0.06, attack: 2.2, decay: 2.8, filter: 380 };
const OLD_PIANO: Voice = { wave: 'triangle', volume: 0.13, attack: 0.004, decay: 1.5, sour: 26, echo: 0.35 };
const SIREN: Voice = {
  wave: 'sawtooth',
  volume: 0.028,
  attack: 1.2,
  decay: 2.6,
  octave: 1,
  filter: 900,
  bend: -5,
  slide: 2.4,
  echo: 0.5,
};
const CLANK: Voice = { wave: 'noise', volume: 0.1, attack: 0.002, decay: 0.09, filter: 2400, echo: 0.55 };
const RUMBLE: Voice = { wave: 'sawtooth', volume: 0.08, attack: 0.8, decay: 3.5, octave: -2, filter: 160 };

// ---------- scales ----------
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const HARMONIC_MINOR = [0, 2, 3, 5, 7, 8, 11];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
const PHRYGIAN_DOMINANT = [0, 1, 4, 5, 7, 8, 10];
const WHOLE_TONE = [0, 2, 4, 6, 8, 10];
const LOCRIAN = [0, 1, 3, 5, 6, 8, 10];
const HUNGARIAN_MINOR = [0, 2, 3, 6, 7, 8, 11];
const DIMINISHED = [0, 2, 3, 5, 6, 8, 9, 11];

export const THEMES: Readonly<Record<LevelStyle, Theme>> = {
  /** A music box playing a lullaby by itself in the dark, a little out of tune, over one long low string. */
  forest: {
    root: 110,
    scale: MINOR,
    beat: 0.62,
    parts: [
      {
        voice: MUSIC_BOX,
        step: 1,
        pattern: [
          0,
          2,
          4,
          7,
          4,
          2,
          5,
          _,
          4,
          2,
          1,
          2,
          0,
          _,
          _,
          _,
          0,
          2,
          4,
          7,
          9,
          7,
          5,
          _,
          4,
          5,
          4,
          1,
          0,
          _,
          _,
          _,
        ],
        chance: 0.93,
      },
      { voice: CELLO, step: 8, pattern: [0, 5, 3, 4] },
      { voice: MUSIC_BOX, step: 4, pattern: [_, 11, _, 9, _, 11, _, 8], chance: 0.6 },
    ],
  },

  /** Drums a long way off that never stop, a shaker like insects, and a flute that keeps sliding flat. */
  jungle: {
    root: 98,
    scale: PHRYGIAN,
    beat: 0.4,
    parts: [
      { voice: HAND_DRUM, step: 1, pattern: [0, _, _, 0, _, 0, _, _, 0, _, 4, _, 0, _, _, 4] },
      { voice: SHAKER, step: 0.5, pattern: [0, 0, _, 0, 0, _, 0, 0], chance: 0.85 },
      {
        voice: BONE_FLUTE,
        step: 2,
        pattern: [7, _, 8, 7, _, 5, 4, _, _, 7, 10, 8, _, 7, _, _, 4, _, 5, 4, _, 1, 0, _],
        chance: 0.9,
      },
      { voice: CELLO, step: 16, pattern: [0, 1] },
    ],
  },

  /** A barn dance with nobody at it: a sour fiddle and a broken banjo in a slow three-time. */
  farm: {
    root: 123.5,
    scale: HARMONIC_MINOR,
    beat: 0.46,
    parts: [
      { voice: WASHTUB, step: 1, pattern: [0, _, _, 4, _, _, 0, _, _, 3, _, _] },
      { voice: BANJO, step: 1, pattern: [_, 2, 4, _, 4, 6, _, 2, 4, _, 5, 7], chance: 0.9 },
      {
        voice: FIDDLE,
        step: 1,
        pattern: [7, _, 8, 9, _, 8, 7, _, 6, 4, _, _, 9, _, 10, 11, _, 9, 8, 7, 6, 7, _, _],
        chance: 0.95,
      },
    ],
  },

  /** Almost nothing: notes like struck ice a long way apart, a pad that never settles, and breath. */
  winter: {
    root: 130.8,
    scale: WHOLE_TONE,
    beat: 0.85,
    parts: [
      {
        voice: GLASS,
        step: 1,
        pattern: [
          0,
          _,
          _,
          4,
          _,
          _,
          _,
          2,
          _,
          _,
          5,
          _,
          _,
          _,
          _,
          _,
          3,
          _,
          _,
          1,
          _,
          _,
          6,
          _,
          _,
          _,
          4,
          _,
          _,
          _,
          _,
          _,
        ],
        chance: 0.85,
      },
      { voice: COLD_PAD, step: 8, pattern: [0, 2, 1, 4] },
      { voice: WIND_BREATH, step: 6, pattern: [0, _, 0] },
    ],
  },

  /** Water dripping into the dark, something very low breathing under the floor, and knocks you did not make. */
  cave: {
    root: 82.4,
    scale: LOCRIAN,
    beat: 0.7,
    parts: [
      { voice: DEEP, step: 4, pattern: [0, _, 4, _, 0, _, 1, _] },
      {
        voice: DRIP,
        step: 0.5,
        pattern: [_, 0, _, _, _, 4, _, _, _, _, 2, _, _, _, _, _, 6, _, _, _, 1, _, _, _],
        chance: 0.7,
      },
      { voice: STONE_KNOCK, step: 1, pattern: [_, _, _, 0, _, _, _, _, _, 0, 0, _, _, _, _, _], chance: 0.6 },
      { voice: COLD_PAD, step: 12, pattern: [4, 1] },
    ],
  },

  /** A reed pipe wandering over one unending low note, a slow frame drum, and a rattle like a snake's. */
  desert: {
    root: 110,
    scale: PHRYGIAN_DOMINANT,
    beat: 0.5,
    parts: [
      { voice: DRONE, step: 8, pattern: [0, 0, 4, 0] },
      { voice: FRAME_DRUM, step: 1, pattern: [0, _, _, 0, _, _, 0, _, 0, _, _, 0, _, 0, _, _] },
      {
        voice: RATTLE,
        step: 0.25,
        pattern: [
          _,
          _,
          _,
          _,
          _,
          _,
          _,
          _,
          0,
          0,
          0,
          0,
          0,
          0,
          _,
          _,
          _,
          _,
          _,
          _,
          _,
          _,
          _,
          _,
          _,
          _,
          _,
          _,
          _,
          _,
          _,
          _,
        ],
        chance: 0.8,
      },
      {
        voice: REED,
        step: 1,
        pattern: [
          7,
          8,
          9,
          8,
          7,
          _,
          5,
          4,
          _,
          7,
          _,
          _,
          8,
          9,
          11,
          9,
          8,
          7,
          _,
          5,
          6,
          5,
          4,
          _,
          2,
          1,
          0,
          _,
          _,
          _,
          _,
          _,
        ],
        chance: 0.95,
      },
    ],
  },

  /** No beat at all: a thin voice sliding between notes, pings that come back as echoes, and a chord that is wrong. */
  space: {
    root: 92.5,
    scale: WHOLE_TONE,
    beat: 0.9,
    parts: [
      { voice: VOID_PAD, step: 8, pattern: [0, 3, 1, 4] },
      { voice: THEREMIN, step: 2, pattern: [6, _, 9, _, 8, _, _, 5, _, 7, _, _, 10, _, 6, _], chance: 0.85 },
      {
        voice: PING,
        step: 1,
        pattern: [0, _, _, _, _, 3, _, _, _, _, _, 0, _, _, _, _, _, _, 5, _, _, _, _, _],
        chance: 0.75,
      },
    ],
  },

  /** Something huge calling from below, slow harp notes like light through water, and the swell going over. */
  sea: {
    root: 87.3,
    scale: HUNGARIAN_MINOR,
    beat: 0.75,
    parts: [
      { voice: SWELL, step: 6, pattern: [0, 0] },
      {
        voice: HARP,
        step: 1,
        pattern: [0, 2, 4, 7, 9, 7, 4, 2, _, _, _, _, 1, 3, 5, 8, 10, 8, 5, 3, _, _, _, _],
        chance: 0.92,
      },
      { voice: WHALE, step: 8, pattern: [4, _, 7, 2], chance: 0.9 },
      { voice: DEEP, step: 12, pattern: [0, 5] },
    ],
  },

  /** A piano nobody has tuned playing the same few bars, a siren far away winding up and down, and things falling. */
  city: {
    root: 103.8,
    scale: DIMINISHED,
    beat: 0.55,
    parts: [
      { voice: RUMBLE, step: 8, pattern: [0, 0, 3, 1] },
      {
        voice: OLD_PIANO,
        step: 1,
        pattern: [
          0,
          3,
          1,
          _,
          0,
          3,
          2,
          _,
          0,
          4,
          1,
          _,
          7,
          6,
          _,
          _,
          0,
          3,
          1,
          _,
          0,
          3,
          2,
          _,
          8,
          7,
          4,
          _,
          1,
          0,
          _,
          _,
        ],
        chance: 0.93,
      },
      { voice: CLANK, step: 1, pattern: [_, _, _, _, 0, _, _, _, _, _, _, 0, _, _, 0, _], chance: 0.65 },
      { voice: SIREN, step: 12, pattern: [9, 7], chance: 0.8 },
    ],
  },
};

/** What a boss fight adds to whatever is playing: a heartbeat on every beat, and everything a little faster. */
export const BOSS_MUSIC = {
  speedUp: 0.82,
  pulse: {
    wave: 'sine',
    volume: 0.34,
    attack: 0.004,
    decay: 0.2,
    octave: -2,
    bend: 6,
    slide: 0.05,
  } satisfies Voice as Voice,
  pattern: [0, 0, null, null] as readonly (number | null)[],
} as const;

/** How loud the music is against the sound effects, and how its echo is set. */
export const MUSIC_MIX = { volume: 0.55, titleVolume: 0.3, echoTime: 0.37, echoFeedback: 0.42 } as const;
