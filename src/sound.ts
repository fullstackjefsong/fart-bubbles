import { burstPower, type GameEvent } from './game';

const chords = [
  [36, 43, 52, 55, 59, 62], [33, 40, 55, 58, 61, 65],
  [38, 45, 53, 57, 60, 64], [31, 38, 53, 57, 59, 64],
  [40, 47, 55, 59, 62, 66], [33, 40, 55, 57, 61, 64],
  [38, 45, 53, 57, 60, 65], [31, 38, 53, 57, 59, 62],
];
const melody = [76, 77, 76, 74, 71, 73, 72, 74, 78, 76, 73, 71, 69, 72, 71, 67];
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);
const beat = 60 / 104;

export class JungleSound {
  private context?: AudioContext;
  private output?: GainNode;
  private music?: GainNode;
  private musicTimer?: number;
  private bar = 0;
  private nextBar = 0;
  private noise?: AudioBuffer;
  muted = false;
  musicMuted = false;

  async unlock(music = true) {
    if (!this.context) {
      const context = new AudioContext();
      const output = context.createGain();
      const music = context.createGain();
      const limiter = context.createDynamicsCompressor();
      output.gain.value = this.muted ? 0 : .65;
      output.connect(limiter).connect(context.destination);
      music.gain.value = this.musicMuted ? 0 : .28;
      music.connect(limiter);
      const noise = context.createBuffer(1, Math.ceil(context.sampleRate * .45), context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      this.context = context;
      this.output = output;
      this.music = music;
      this.noise = noise;
    }
    if (this.context.state !== 'running') await this.context.resume();
    if (music) this.startMusic();
  }

  cue(name: 'open' | 'rise' | 'squeak' | 'boom' | 'tiny' | 'hop') {
    if (this.muted || this.context?.state !== 'running') return;
    const t = this.context.currentTime;
    if (name === 'open') {
      for (const [from, volume] of [[55, .1], [82.4, .05], [110.6, .035]]) this.pad(t, 2.7, from, from * 1.02, volume, 'sawtooth', 420);
      this.pad(t + .3, 2.2, 1568, 1661, .012, 'sine');
      for (const beat of [.55, 1.25, 1.8, 2.2]) {
        this.tone(t + beat, .17, 82, 40, .34, 'sine');
        this.tone(t + beat + .18, .14, 70, 38, .2, 'sine');
      }
    } else if (name === 'rise') {
      this.pad(t, 1.55, 196, 622, .07, 'sawtooth', 1300);
      this.pad(t, 1.55, 98, 311, .06, 'triangle');
      for (let i = 0; i < 9; i++) this.air(t + i * .16, .2, 500 + i * 480, .025 + i * .009);
    } else if (name === 'squeak') {
      this.poot(t, 2.3, .15, .2);
      this.tone(t + .05, .2, 620, 1180, .06, 'sine');
    } else if (name === 'boom') {
      this.poot(t, .52, 1.2, .6);
      this.poot(t + .06, .86, .75, .32);
      this.tone(t, .9, 96, 27, .55, 'sine');
      this.air(t, 1, 280, .55);
      this.air(t + .02, .35, 2400, .2);
      [523, 659, 784, 1047].forEach((note, i) => {
        this.tone(t + .62 + i * .07, .5, note, note * 1.01, .1, 'triangle');
        this.tone(t + 1.02, .7, note, note, .07, 'triangle');
      });
    } else if (name === 'tiny') this.poot(t, 1.35, .14, .1);
    else this.poot(t, 1.7, .08, .08);
  }

  private pad(at: number, duration: number, from: number, to: number, volume: number, type: OscillatorType, cutoff?: number) {
    const context = this.context;
    if (!context || !this.output) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, at);
    oscillator.frequency.exponentialRampToValueAtTime(to, at + duration);
    gain.gain.setValueAtTime(.0001, at);
    gain.gain.linearRampToValueAtTime(volume, at + duration * .75);
    gain.gain.exponentialRampToValueAtTime(.0001, at + duration);
    if (cutoff) {
      const filter = context.createBiquadFilter();
      filter.frequency.value = cutoff;
      oscillator.connect(filter).connect(gain);
    } else oscillator.connect(gain);
    gain.connect(this.output);
    oscillator.start(at);
    oscillator.stop(at + duration);
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.output && this.context) {
      this.output.gain.setTargetAtTime(muted ? 0 : .65, this.context.currentTime, .012);
    }
  }

  setMusicMuted(muted: boolean) {
    this.musicMuted = muted;
    if (this.music && this.context) this.music.gain.setTargetAtTime(muted ? 0 : .28, this.context.currentTime, .03);
    if (!muted) this.startMusic();
  }

  close() {
    if (this.musicTimer !== undefined) globalThis.clearInterval(this.musicTimer);
    if (this.context && this.context.state !== 'closed') {
      void this.context.close().catch(error => console.error('Fart Bubbles could not close audio:', error));
    }
  }

  startMusic() {
    if (this.musicMuted || this.musicTimer !== undefined || this.context?.state !== 'running') return;
    this.queueMusic();
    this.musicTimer = globalThis.setInterval(() => this.queueMusic(), 110);
  }

  private queueMusic() {
    if (this.context?.state !== 'running' || !this.music) return;
    const now = this.context.currentTime;
    if (this.nextBar < now) this.nextBar = now + .045;
    if (this.nextBar - now > .22) return;
    const at = this.nextBar;
    const [root, fifth, ...voicing] = chords[this.bar];
    for (const [offset, note] of [[0, root], [1.73, fifth], [2, root], [3.6, fifth]]) {
      this.tone(at + offset * beat, .27, hz(note), hz(note) * .98, .17, 'sine', undefined, this.music);
    }
    for (const [offset, volume] of [[0, .068], [.73, .052], [1.54, .060], [2.4, .061], [3.21, .051]]) {
      voicing.forEach((note, i) => this.tone(at + offset * beat + i * .013, .29, hz(note), hz(note), volume, 'triangle', 1750, this.music));
    }
    for (let i = 0; i < 8; i++) {
      const t = at + (i * .5 + (i % 2 ? .035 : 0)) * beat;
      this.air(t, .062, i % 2 ? 5400 : 3600, i % 2 ? .13 : .055, this.music);
      if (i === 2 || i === 6) this.tone(t, .037, 780, 450, .066, 'triangle', 1400, this.music);
    }
    for (let i = 0; i < 2; i++) {
      const note = hz(melody[this.bar * 2 + i]);
      this.tone(at + (i ? 2.85 : 1.05) * beat, .33, note, note * .997, .076, 'triangle', 2200, this.music);
    }
    this.nextBar += 4 * beat;
    this.bar = (this.bar + 1) % chords.length;
  }

  play(event: GameEvent) {
    if (this.muted || this.context?.state !== 'running') return;
    const time = this.context.currentTime;
    const pitch = .95 + Math.random() * .1;
    if (event.kind === 'shot') {
      this.poot(time, pitch, .21, .29);
    } else if (event.kind === 'hit') {
      this.tone(time, .095, 295 * pitch, 91 * pitch, .19, 'sine');
      this.air(time, .053, 930, .10);
    } else if (event.kind === 'swap') {
      this.tone(time, .078, 580 * pitch, 1120 * pitch, .093, 'triangle');
    } else if (event.kind === 'pop') {
      const power = burstPower(event.points.length, event.depth, event.special);
      this.poot(time, 1.08 / power ** .28, .115 + .06 * power, .13 + .065 * power);
      const combo = 2 ** (Math.min(event.depth - 1, 5) * 2 / 12);
      const notes = [392, 494, 587, 784, 988];
      this.tone(time, .12, 144, 58, .12, 'sine');
      for (let i = 0; i < Math.min(event.points.length, notes.length); i++) {
        const t = time + i * .042;
        const note = notes[i] * combo * pitch;
        this.air(t, .062, 1650, .13);
        this.tone(t, .081, note * 2.8, note * .93, .12, 'sine');
        this.tone(t + .015, .18, note, note * .998, .074, 'triangle');
      }
      if (event.depth >= 3) this.tone(time + .18, .24, 1175 * combo, 1175 * combo, .08, 'sine');
    } else if (event.kind === 'pickup') {
      [784, 988, 1175, 1568].forEach((note, i) => {
        this.tone(time + i * .055, .2, note, note * 1.004, .1, 'triangle');
        this.tone(time + i * .055, .09, note * 2, note * 2, .045, 'sine');
      });
      this.poot(time + .24, 1.35, .12, .14);
    } else if (event.kind === 'danger') {
      for (const delay of [0, .14, .32]) {
        this.tone(time + delay, .135, 142, 56, .19, 'sine');
        this.air(time + delay, .072, 470, .15);
      }
    } else if (event.kind === 'won') {
      [523, 659, 784, 1047].forEach((note, i) => this.tone(time + i * .085, .27, note, note * 1.012, .13, 'triangle'));
      this.poot(time + .43, .77, .39, .20);
    } else if (event.kind === 'lost') {
      [330, 277, 247].forEach((note, i) => this.tone(time + i * .14, .24, note, note * .84, .13, 'triangle'));
      this.tone(time + .45, .32, 210, 91, .16, 'sawtooth', 430);
    }
  }

  private poot(at: number, pitch: number, duration: number, volume: number) {
    const context = this.context;
    if (!context || !this.output) return;
    const buzz = context.createOscillator();
    const sputter = context.createOscillator();
    const flutter = context.createGain();
    const rasp = context.createBiquadFilter();
    const gain = context.createGain();
    const envelope = this.envelope(context, at, duration, volume);

    // Slow the flutter as the pitch drops so the tail ends in individual sputters.
    buzz.type = 'sawtooth';
    buzz.frequency.setValueAtTime(115 * pitch, at);
    buzz.frequency.linearRampToValueAtTime(140 * pitch, at + duration * .12);
    buzz.frequency.exponentialRampToValueAtTime(51 * pitch, at + duration);
    sputter.type = 'triangle';
    sputter.frequency.setValueAtTime(31 * pitch, at);
    sputter.frequency.exponentialRampToValueAtTime(12 * pitch, at + duration);
    flutter.gain.value = .55;
    gain.gain.value = .43;
    rasp.type = 'lowpass';
    rasp.Q.value = 2;
    rasp.frequency.setValueAtTime(780, at);
    rasp.frequency.exponentialRampToValueAtTime(240, at + duration);
    sputter.connect(gain).connect(flutter.gain);
    buzz.connect(rasp).connect(flutter).connect(envelope).connect(this.output);
    for (const oscillator of [buzz, sputter]) {
      oscillator.start(at);
      oscillator.stop(at + duration);
    }
    this.tone(at, duration * .83, 87 * pitch, 49 * pitch, volume * .51, 'sine');
    this.air(at, duration * .83, 430, volume * .86);
  }

  private envelope(context: AudioContext, at: number, duration: number, peak: number) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(.0001, at);
    gain.gain.exponentialRampToValueAtTime(peak, at + .007);
    gain.gain.exponentialRampToValueAtTime(.0001, at + duration);
    return gain;
  }

  private tone(at: number, duration: number, from: number, to: number, volume: number, type: OscillatorType, cutoff?: number,
    output = this.output) {
    const context = this.context;
    if (!context || !output) return;
    const oscillator = context.createOscillator();
    const gain = this.envelope(context, at, duration, volume);
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, at);
    oscillator.frequency.exponentialRampToValueAtTime(to, at + duration);
    if (cutoff) {
      const filter = context.createBiquadFilter();
      filter.frequency.value = cutoff;
      oscillator.connect(filter).connect(gain);
    } else oscillator.connect(gain);
    gain.connect(output);
    oscillator.start(at);
    oscillator.stop(at + duration);
  }

  private air(at: number, duration: number, frequency: number, volume: number, output = this.output) {
    const context = this.context;
    if (!context || !output || !this.noise) return;
    const source = context.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = .7;
    const gain = this.envelope(context, at, duration, volume);
    source.connect(filter).connect(gain).connect(output);
    source.start(at);
    source.stop(at + duration);
  }
}
