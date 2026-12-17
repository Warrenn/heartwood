import { rand } from './math';
import { Music } from './music';
import type { Theme } from '../data/music';

/** The running audio graph. Browsers only allow it to start after a click or key press. */
interface AudioRig {
  readonly context: AudioContext;
  readonly output: GainNode;
  readonly noise: AudioBuffer;
  readonly music: Music;
}

/** Every sound is synthesized: there are no audio files. All methods are silent no-ops until `start()`. */
class Sound {
  private rig: AudioRig | null = null;
  private muted = false;

  /** Call from a user gesture. Safe to call repeatedly. */
  start(): void {
    if (this.rig) {
      void this.rig.context.resume();
      return;
    }
    if (typeof AudioContext === 'undefined') return;
    const context = new AudioContext();
    const output = context.createGain();
    output.connect(context.destination);
    output.gain.value = this.volume;
    const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    this.rig = { context, output, noise, music: new Music(context, output, noise) };
    this.startDrone(this.rig);
    this.startWind(this.rig);
  }

  /** Why you might be hearing nothing: 'muted' by the M key, or 'waiting' for the first click the browser demands. */
  get silence(): 'muted' | 'waiting' | null {
    if (this.muted) return 'muted';
    return this.rig?.context.state === 'running' ? null : 'waiting';
  }

  /**
   * Say what music should be playing, and keep it supplied with notes. Call a few times a second; it costs nothing
   * when nothing has changed. With no theme (paused), no new notes are handed over and the music stops by itself.
   */
  score(theme: Theme | null, options: { fighting: boolean; quiet: boolean }): void {
    if (!this.rig || !theme) return;
    const { context, music } = this.rig;
    music.play(theme, options);
    music.scheduleUntil(context.currentTime + 0.4);
  }

  toggleMute(): void {
    this.muted = !this.muted;
    if (this.rig) this.rig.output.gain.value = this.volume;
  }

  /** Filtered noise that closes down as it fades: impacts, gunfire, gusts. `frequency` is where the filter starts. */
  burst(frequency: number, duration: number, volume: number, filterType: BiquadFilterType = 'lowpass'): void {
    if (!this.rig) return;
    const { context, output, noise } = this.rig;
    const now = context.currentTime;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = noise;
    filter.type = filterType;
    filter.frequency.setValueAtTime(frequency, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, frequency * 0.15), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(filter).connect(gain).connect(output);
    source.start(now, rand(1));
    source.stop(now + duration);
  }

  /** A note that slides from one pitch to another while fading out. */
  tone(from: number, to: number, duration: number, volume: number, wave: OscillatorType = 'sine'): void {
    if (!this.rig) return;
    const { context, output } = this.rig;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(from, now);
    oscillator.frequency.exponentialRampToValueAtTime(to, now + duration);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(gain).connect(output);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  shot(): void {
    this.burst(2600, 0.16, 0.35);
    this.tone(150, 45, 0.12, 0.35);
  }

  /** Wood under strain. */
  creak(): void {
    for (let i = 0; i < 4; i++) {
      setTimeout(() => this.tone(rand(70, 130), rand(50, 160), 0.16, 0.09, 'sawtooth'), i * rand(60, 130));
    }
  }

  scream(): void {
    this.tone(520, 70, 0.8, 0.13, 'sawtooth');
    this.tone(557, 64, 0.9, 0.1, 'sawtooth');
    this.burst(1400, 0.6, 0.25);
  }

  heartbeat(): void {
    this.tone(62, 38, 0.16, 0.6);
    setTimeout(() => this.tone(55, 34, 0.18, 0.45), 190);
  }

  private get volume(): number {
    return this.muted ? 0 : 0.8;
  }

  /** Three detuned low notes that never stop. */
  private startDrone({ context, output }: AudioRig): void {
    for (const frequency of [41, 43.3, 61.5]) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'triangle';
      oscillator.frequency.value = frequency;
      gain.gain.value = 0.09;
      oscillator.connect(gain).connect(output);
      oscillator.start();
    }
  }

  /** Looping noise through a filter that a very slow oscillator sweeps up and down. */
  private startWind({ context, output, noise }: AudioRig): void {
    const wind = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    const sweep = context.createOscillator();
    const sweepDepth = context.createGain();
    wind.buffer = noise;
    wind.loop = true;
    filter.type = 'bandpass';
    filter.frequency.value = 380;
    filter.Q.value = 2.5;
    gain.gain.value = 0.07;
    sweep.frequency.value = 0.09;
    sweepDepth.gain.value = 210;
    sweep.connect(sweepDepth).connect(filter.frequency);
    wind.connect(filter).connect(gain).connect(output);
    wind.start();
    sweep.start();
  }
}

export const sound = new Sound();
