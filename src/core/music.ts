/*
 * Plays the themes in data/music.ts. Every note is synthesized, like the sound effects: there are no audio files.
 *
 * Notes are not played "now": the browser is told ahead of time exactly when each one starts, on the audio clock,
 * which keeps the beat steady however unevenly the game's own frames arrive. `Music.scheduleUntil` hands over
 * every note due before a given moment; the game calls it a few times a second with a moment a little in the future.
 */
import { BOSS_MUSIC, MUSIC_MIX } from '../data/music';
import type { Part, Theme, Voice } from '../data/music';

/** Where a part has got to in its pattern, and when its next step falls. */
interface Place {
  step: number;
  time: number;
}

export class Music {
  private readonly bus: GainNode;
  private readonly echo: DelayNode;
  private theme: Theme | null = null;
  private places: Place[] = [];
  private pulse: Place = { step: 0, time: 0 };
  private fighting = false;

  constructor(
    private readonly context: BaseAudioContext,
    output: AudioNode,
    private readonly noise: AudioBuffer,
  ) {
    this.bus = context.createGain();
    this.bus.gain.value = MUSIC_MIX.volume;
    this.bus.connect(output);
    // The echo: a delay that feeds a little of itself back in.
    this.echo = context.createDelay(1);
    this.echo.delayTime.value = MUSIC_MIX.echoTime;
    const feedback = context.createGain();
    feedback.gain.value = MUSIC_MIX.echoFeedback;
    this.echo.connect(feedback).connect(this.echo);
    this.echo.connect(this.bus);
  }

  /** Change what is playing. The old theme's last notes are left to ring out under the new one. */
  play(theme: Theme, options: { fighting: boolean; quiet: boolean }): void {
    const volume = options.quiet ? MUSIC_MIX.titleVolume : MUSIC_MIX.volume;
    this.bus.gain.setTargetAtTime(volume, this.context.currentTime, 0.5);
    this.fighting = options.fighting;
    if (theme === this.theme) return;
    this.theme = theme;
    const start = this.context.currentTime + 0.1;
    this.places = theme.parts.map(() => ({ step: 0, time: start }));
    this.pulse = { step: 0, time: start };
  }

  /** Hand the browser every note that starts before `until`, a time on the audio clock. */
  scheduleUntil(until: number): void {
    const { theme } = this;
    if (!theme) return;
    const beat = theme.beat * (this.fighting ? BOSS_MUSIC.speedUp : 1);
    theme.parts.forEach((part, i) => {
      const place = this.places[i];
      if (place) this.advance(place, part, theme, beat, until);
    });
    const heartbeat: Part = { voice: BOSS_MUSIC.pulse, step: 1, pattern: BOSS_MUSIC.pattern };
    this.advance(this.pulse, heartbeat, theme, beat, until, !this.fighting);
  }

  private advance(place: Place, part: Part, theme: Theme, beat: number, until: number, silent = false): void {
    // Never fall behind: after a pause, carry on from now rather than playing everything that was missed at once.
    if (place.time < this.context.currentTime - 0.5) place.time = this.context.currentTime;
    while (place.time < until) {
      const note = part.pattern[place.step % part.pattern.length];
      const played = note !== null && note !== undefined && Math.random() < (part.chance ?? 1);
      if (played && !silent) this.note(part.voice, pitchOf(theme, note, part.voice.octave ?? 0), place.time);
      place.step++;
      place.time += part.step * beat;
    }
  }

  private note(voice: Voice, pitch: number, at: number): void {
    const { context } = this;
    const end = at + voice.attack + voice.decay;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0.0001, at);
    envelope.gain.exponentialRampToValueAtTime(voice.volume, at + voice.attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    envelope.connect(this.bus);
    if (voice.echo) {
      const send = context.createGain();
      send.gain.value = voice.echo;
      envelope.connect(send).connect(this.echo);
    }
    let into: AudioNode = envelope;
    if (voice.filter) {
      const filter = context.createBiquadFilter();
      filter.type = voice.wave === 'noise' ? 'bandpass' : 'lowpass';
      filter.frequency.value = voice.filter;
      filter.Q.value = voice.wave === 'noise' ? 1.2 : 0.7;
      filter.connect(envelope);
      into = filter;
    }
    if (voice.wave === 'noise') {
      const hiss = context.createBufferSource();
      hiss.buffer = this.noise;
      hiss.loop = true;
      hiss.connect(into);
      hiss.start(at, Math.random());
      hiss.stop(end + 0.05);
      return;
    }
    // One oscillator, or two a little apart for a sour note.
    for (const cents of voice.sour ? [0, voice.sour] : [0]) {
      const tone = context.createOscillator();
      tone.type = voice.wave;
      tone.detune.value = cents;
      if (voice.bend) {
        tone.frequency.setValueAtTime(pitch * 2 ** (voice.bend / 12), at);
        tone.frequency.exponentialRampToValueAtTime(pitch, at + (voice.slide ?? 0.1));
      } else {
        tone.frequency.setValueAtTime(pitch, at);
      }
      if (voice.vibrato) {
        const wobble = context.createOscillator();
        const depth = context.createGain();
        wobble.frequency.value = voice.vibrato.rate;
        depth.gain.value = pitch * (2 ** (voice.vibrato.depth / 12) - 1);
        wobble.connect(depth).connect(tone.frequency);
        wobble.start(at);
        wobble.stop(end + 0.05);
      }
      tone.connect(into);
      tone.start(at);
      tone.stop(end + 0.05);
    }
  }
}

/** The pitch, in Hz, of a step of the theme's scale. Steps past the top of the scale carry on into the next octave. */
function pitchOf(theme: Theme, step: number, octave: number): number {
  const size = theme.scale.length;
  const semitones =
    (theme.scale[((step % size) + size) % size] ?? 0) + 12 * (Math.floor(step / size) + octave);
  return theme.root * 2 ** (semitones / 12);
}
