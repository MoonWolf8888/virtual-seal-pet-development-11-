import { getAudioContext, unlockAudio } from "./sound";

/**
 * "Bubble Lullaby": a slow music-box waltz with the warm, slightly wobbly sound
 * of an old tape. Synthesised with Web Audio, so there are no audio files.
 */

const BEAT = 60 / 80; // a gentle 3/4
const BAR = BEAT * 3;

/** Six eighth notes per bar (MIDI numbers). 0 lets the last note ring. */
const SONG: { chord: number[]; bass: number; tune: number[] }[] = [
  // A: the lullaby
  { chord: [60, 64, 67], bass: 48, tune: [76, 0, 0, 0, 79, 0] },
  { chord: [57, 60, 64], bass: 45, tune: [76, 0, 74, 0, 72, 0] },
  { chord: [57, 60, 65], bass: 41, tune: [74, 0, 0, 0, 77, 0] },
  { chord: [59, 62, 67], bass: 43, tune: [76, 0, 74, 0, 0, 0] },
  { chord: [60, 64, 67], bass: 48, tune: [76, 0, 0, 0, 79, 0] },
  { chord: [59, 64, 67], bass: 40, tune: [83, 0, 81, 0, 79, 0] },
  { chord: [57, 60, 65], bass: 41, tune: [81, 0, 77, 0, 74, 0] },
  { chord: [59, 62, 67], bass: 43, tune: [79, 0, 0, 0, 0, 0] },
  // B: the wistful part (that F minor is what tugs at the heart)
  { chord: [57, 60, 65], bass: 41, tune: [81, 0, 0, 0, 84, 0] },
  { chord: [56, 60, 65], bass: 41, tune: [80, 0, 79, 0, 77, 0] },
  { chord: [55, 60, 64], bass: 40, tune: [79, 0, 76, 0, 72, 0] },
  { chord: [55, 61, 64], bass: 45, tune: [73, 0, 0, 0, 76, 0] },
  { chord: [57, 62, 65], bass: 38, tune: [77, 0, 76, 0, 74, 0] },
  { chord: [59, 62, 65], bass: 43, tune: [71, 0, 74, 0, 79, 0] },
  { chord: [60, 64, 67], bass: 48, tune: [76, 0, 72, 0, 0, 0] },
  { chord: [59, 62, 67], bass: 43, tune: [0, 0, 67, 0, 71, 74] },
];

export const SONG_SECONDS = SONG.length * BAR;

const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);

/** The "tape machine": warmth filter, echo, slow pitch wobble and record crackle. */
export function createTape(ctx: BaseAudioContext) {
  const input = ctx.createGain();
  const warmth = ctx.createBiquadFilter();
  warmth.type = "lowpass";
  warmth.frequency.value = 3200;
  const volume = ctx.createGain();
  volume.gain.value = 1.2;
  input.connect(warmth).connect(volume).connect(ctx.destination);

  const echo = ctx.createDelay(1);
  echo.delayTime.value = BEAT * 0.75;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.34;
  const wet = ctx.createGain();
  wet.gain.value = 0.24;
  input.connect(echo).connect(feedback).connect(echo);
  echo.connect(wet).connect(warmth);

  const wobble = ctx.createOscillator();
  wobble.frequency.value = 0.55;
  const depth = ctx.createGain();
  depth.gain.value = 7; // cents
  wobble.connect(depth);
  wobble.start();

  const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() - 0.5) * 0.006; // hiss
    if (Math.random() < 0.00012) data[i] = (Math.random() - 0.5) * 0.35; // pop
  }
  const crackle = ctx.createBufferSource();
  crackle.buffer = noise;
  crackle.loop = true;
  crackle.connect(volume);
  crackle.start();

  return { input, volume, wobble: depth, stop: () => (crackle.stop(), wobble.stop()) };
}

type Tape = ReturnType<typeof createTape>;

function voice(ctx: BaseAudioContext, tape: Tape, freq: number, t: number, peak: number, attack: number, length: number) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.value = freq;
  tape.wobble.connect(osc.detune);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(peak, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(tape.input);
  osc.start(t);
  osc.stop(t + length + 0.05);
}

export function scheduleBar(ctx: BaseAudioContext, tape: Tape, index: number, start: number) {
  const bar = SONG[index % SONG.length];
  bar.tune.forEach((note, i) => {
    if (!note) return;
    // music-box tine: a clear tone, an octave shimmer and a tiny metallic ping
    const t = start + (i * BEAT) / 2 + Math.random() * 0.012;
    voice(ctx, tape, hz(note), t, 0.15, 0.006, 2.1);
    voice(ctx, tape, hz(note) * 2.004, t, 0.035, 0.004, 1.1);
    voice(ctx, tape, hz(note) * 4.2, t, 0.012, 0.002, 0.25);
  });
  // oom, pah, pah
  voice(ctx, tape, hz(bar.bass), start, 0.13, 0.03, BAR * 0.95);
  for (const beat of [1, 2]) {
    bar.chord.forEach((n, i) => voice(ctx, tape, hz(n), start + beat * BEAT + i * 0.018, 0.026, 0.02, BEAT * 1.4));
  }
}

class MusicEngine {
  private timer: number | null = null;
  private tape: Tape | null = null;
  private bar = 0;
  private nextTime = 0;
  private wanted = false;

  constructor() {
    // No music from a minimised window or a phone in your pocket.
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", () => (document.hidden ? this.halt() : this.wanted && this.start()));
    }
  }

  start() {
    this.wanted = true;
    if (this.tape) return;
    unlockAudio();
    const ctx = getAudioContext();
    if (!ctx) return;
    this.tape = createTape(ctx);
    this.bar = 0;
    this.nextTime = ctx.currentTime + 0.1;
    this.schedule();
    this.timer = window.setInterval(() => this.schedule(), 250);
  }

  stop() {
    this.wanted = false;
    this.halt();
  }

  private halt() {
    const tape = this.tape;
    const ctx = getAudioContext();
    if (!tape || !ctx) return;
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    this.tape = null;
    tape.volume.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
    window.setTimeout(() => {
      tape.stop();
      tape.volume.disconnect();
    }, 500);
  }

  private schedule() {
    const ctx = getAudioContext();
    if (!ctx || !this.tape) return;
    // after a stall, carry on from now instead of playing the missed bars at once
    if (this.nextTime < ctx.currentTime) this.nextTime = ctx.currentTime + 0.05;
    while (this.nextTime < ctx.currentTime + 1.5) {
      scheduleBar(ctx, this.tape, this.bar++, this.nextTime);
      this.nextTime += BAR;
    }
  }
}

export const music = new MusicEngine();
