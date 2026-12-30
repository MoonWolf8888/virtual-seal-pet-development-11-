/** Tiny WebAudio synth so the seal can bark without any audio files. */
let ctx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(v: boolean) {
  enabled = v;
}

/** Must be called from a user gesture before anything can be heard. */
export function unlockAudio() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
  } catch {
    ctx = null;
  }
}

/** The shared AudioContext, once created by a user gesture. */
export function getAudioContext(): AudioContext | null {
  return ctx;
}

function tone(type: OscillatorType, from: number, to: number, dur: number, vol: number, delay = 0, filter?: number) {
  if (!ctx || !enabled || ctx.state !== "running") return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node: AudioNode = osc;
  if (filter) {
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = filter;
    f.Q.value = 2;
    osc.connect(f);
    node = f;
  }
  node.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  bark() {
    tone("sawtooth", 520, 330, 0.14, 0.18, 0, 800);
    tone("sawtooth", 560, 300, 0.2, 0.18, 0.19, 800);
  },
  chirp() {
    tone("triangle", 500, 900, 0.12, 0.08);
    tone("triangle", 800, 1100, 0.14, 0.07, 0.11);
  },
  chomp() {
    tone("square", 220, 90, 0.08, 0.06);
    tone("square", 180, 80, 0.08, 0.05, 0.11);
  },
  plop() {
    tone("sine", 300, 720, 0.09, 0.09);
  },
  boing() {
    tone("sine", 240, 520, 0.16, 0.08);
  },
  levelUp() {
    [523, 659, 784, 1047].forEach((f, i) => tone("triangle", f, f, 0.14, 0.1, i * 0.1, 2200));
  },
  crack() {
    tone("square", 420, 160, 0.06, 0.07, 0, 1400);
    tone("triangle", 640, 260, 0.05, 0.06, 0.05, 1800);
  },
  hatch() {
    [523, 659, 784, 988, 1319].forEach((f, i) => tone("triangle", f, f * 1.03, 0.18, 0.11, i * 0.08, 2400));
  },
  peep() {
    tone("sine", 680, 960, 0.09, 0.07);
    tone("sine", 860, 1180, 0.1, 0.06, 0.09);
  },
};
