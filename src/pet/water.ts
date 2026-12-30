import { Painter, blend, seeded, weed } from "./paint";
import { rgb, type Raster } from "./raster";
import type { WaterHabitat } from "./species";

export interface Fish { x: number; y: number; vx: number; t: number; rest: number }
export interface Bubble { x: number; y: number; r: number; v: number; t: number }
export interface Particle { x: number; y: number; vy: number; life: number; kind: "heart" | "z" | "alert" | "crumb" | "note" | "petal" | "quest" }
export interface Ripple { x: number; y: number; r: number }
export interface Ball { x: number; y: number; vx: number; vy: number; t: number; hits: number }

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const FOAM = rgb("#f2fdff");
const GLOW = rgb("#fff3a0");

/** One underwater home and everything floating in it. */
export class WaterScene {
  fish: Fish[] = [];
  bubbles: Bubble[] = [];
  particles: Particle[] = [];
  ripples: Ripple[] = [];
  ball: Ball | null = null;
  emitT = 1;
  private scenery: { key: string; buf: Uint32Array } | null = null;

  constructor(readonly theme: WaterHabitat) {}

  /** Height of the waterline. The dam leaves room for a forest above it. */
  surface(h: number) {
    return this.theme === "dam" ? Math.round(h * 0.34) : this.theme === "pond" ? 17 : 11;
  }

  clear() {
    this.fish = [];
    this.bubbles = [];
    this.particles = [];
    this.ripples = [];
    this.ball = null;
  }

  resize(dx: number, w: number, h: number) {
    for (const f of this.fish) {
      f.x = clamp(f.x + dx, 14, w - 14);
      f.y = Math.min(f.y, h - 22);
    }
    for (const o of [...this.bubbles, ...this.particles, ...this.ripples]) o.x += dx;
    if (this.ball) {
      this.ball.x = clamp(this.ball.x + dx, 14, w - 14);
      this.ball.y = Math.min(this.ball.y, h - 24);
    }
  }

  drawBack(r: Raster, time: number, night: boolean) {
    const { w, h } = r;
    const key = `${w}x${h}${night}`;
    if (this.scenery?.key !== key) {
      const p = new Painter(w, h, night);
      ({ classic: () => {}, ocean: paintOcean, pond: paintPond, dam: paintDam })[this.theme](p, this.surface(h));
      this.scenery = { key, buf: p.buf };
    }
    r.buf.set(this.scenery.buf);

    if (this.theme === "ocean") {
      const [dark, light] = night ? [rgb("#1f5a5c"), rgb("#2f7a70")] : [rgb("#2f9e7c"), rgb("#6fd3a0")];
      [0.07, 0.11, 0.55, 0.9, 0.95].forEach((x, i) => weed(r, w * x, h - 9, h * (0.24 + (i % 3) * 0.09), time, i * 1.7, dark, light));
      const far = night ? rgb("#5f86b8") : rgb("#c3efff");
      for (let i = 0; i < 7; i++) {
        const x = ((time * 6 + i * 8) % (w + 70)) - 35;
        const y = h * 0.33 + Math.sin(i * 2.1) * 7 + Math.sin(time * 1.4 + i) * 1.5;
        r.sprite(x, y, Math.sin(time * 9 + i) > 0 ? ["a.aa.", ".aaaa", "a.aa."] : ["..aa.", "aaaaa", "..aa."], { a: far });
      }
      if (night) this.sparkle(r, time, rgb("#8ff5ff"));
    } else if (this.theme === "pond") {
      const [dark, light] = night ? [rgb("#2b5a4a"), rgb("#3f7a5c")] : [rgb("#3c8a5c"), rgb("#7cc47c")];
      [0.3, 0.35, 0.86, 0.92].forEach((x, i) => weed(r, w * x, h - 8, h * (0.17 + (i % 2) * 0.09), time, i * 2.1, dark, light));
      const ink = night ? rgb("#1c3440") : rgb("#2f5a50");
      for (let i = 0; i < 4; i++) {
        const x = w * (0.5 + 0.38 * Math.sin(time * 0.13 + i * 1.9));
        const y = h * (0.42 + 0.09 * i) + Math.sin(time * 0.9 + i) * 3;
        const back = Math.cos(time * 0.13 + i * 1.9) > 0 ? -1 : 1;
        for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) r.px(x + dx, y + dy, ink);
        for (let k = 1; k < 4; k++) r.px(x + (back > 0 ? 1 : 0) + back * k, y + 0.5 + Math.sin(time * 11 + k + i) * 0.8, ink);
      }
      if (night) this.sparkle(r, time, GLOW);
    } else if (this.theme === "dam") {
      const s = this.surface(h);
      // water trickling through the logs
      for (let i = 0; i < 3; i++) {
        const x = w * 0.84 + i * 5;
        for (let y = s - 6; y < s + 13; y++) if ((y - Math.floor(time * 16) + i * 3) % 5 !== 0) blend(r, x + ((y + i) % 2), y, FOAM, night ? 0.3 : 0.6);
      }
      if (night) {
        for (let i = 0; i < 8; i++) {
          if (Math.sin(time * 1.6 + i * 1.4) > 0) r.px(w * ((i * 0.13 + 0.05) % 0.8) + Math.sin(time * 0.6 + i) * 5, s * (0.45 + (i % 4) * 0.12), GLOW);
        }
      }
    }
  }

  private sparkle(r: Raster, time: number, c: number) {
    for (let i = 0; i < r.w / 7; i++) {
      const y = r.h * (0.25 + ((i * 0.37) % 0.6)) + Math.sin(time * 0.5 + i) * 3;
      if (Math.sin(time * 1.3 + i * 2.2) > 0.2) blend(r, r.w * ((i * 0.618) % 1), y, c, 0.75);
    }
  }

  /** Whatever floats on the surface, in front of the animals. */
  drawFront(r: Raster, time: number, night: boolean) {
    const { w, h } = r;
    const s = this.surface(h);
    for (let x = 0; x < w; x++) {
      const y = s + Math.sin(x * 0.17 + time * 1.9) * 0.9;
      blend(r, x, y, FOAM, night ? 0.35 : 0.85);
      if (Math.sin(x * 0.31 - time * 1.3) > 0.35) blend(r, x, y + 2, FOAM, night ? 0.15 : 0.4);
    }
    if (this.theme === "pond") {
      const pad = night ? rgb("#2e6650") : rgb("#6cbf6a");
      const rim = night ? rgb("#214c40") : rgb("#3f8f57");
      const root = night ? rgb("#2a5548") : rgb("#5a9a68");
      [0.13, 0.4, 0.62, 0.86].forEach((at, i) => {
        const x = Math.round(w * at + Math.sin(time * 0.4 + i * 2) * 2);
        const y = s + Math.round(Math.sin(time * 1.1 + i * 1.7) * 0.7);
        const half = 8 + (i % 2) * 3;
        for (let k = 0; k < 13 + (i % 3) * 6; k++) r.px(x + Math.sin(time * 0.9 + i - k * 0.2) * k * 0.13, y + 2 + k, root);
        for (let dx = -half; dx <= half; dx++) {
          if (Math.abs(dx) < half - 1) r.px(x + dx, y - 1, pad);
          r.px(x + dx, y, pad);
          if (Math.abs(dx) < half - 1) r.px(x + dx, y + 1, rim);
        }
        if (i % 2 === 0) {
          r.sprite(x, y - 4, ["...a...", ".a.a.a.", ".abbba.", "aabcbaa", ".aabaa."], {
            a: night ? rgb("#a9709c") : rgb("#ff9ec4"), b: night ? rgb("#c79ac0") : rgb("#ffd3e4"), c: night ? rgb("#c9b478") : rgb("#ffe07a"),
          });
        }
      });
      if (!night) {
        const x = w * (0.5 + 0.4 * Math.sin(time * 0.35));
        const y = 6 + Math.sin(time * 1.7) * 2;
        r.sprite(x, y, Math.sin(time * 40) > 0 ? ["b...b", ".b.b.", "aaaaa"] : [".....", "bb.bb", "aaaaa"], { a: rgb("#3b7fb5"), b: FOAM });
      }
    } else if (this.theme === "dam") {
      ["#e58a4a", "#e8b84f", "#c9643f", "#8fb45a"].forEach((c, i) => {
        const x = (w * 0.76 * ((i * 0.27 + time * 0.012) % 1)) + 4;
        const y = s + Math.sin(x * 0.17 + time * 1.9) * 0.9;
        const col = night ? rgb("#6a5a6a") : rgb(c);
        r.sprite(x, y - 1, [".aa.", "aaaa", ".aa."], { a: col });
      });
    }
  }
}

function paintOcean(p: Painter, surface: number) {
  const { w, h } = p;
  const random = seeded(31);
  p.sky(["#cfeffc", "#e9f8fd"], surface + 1, -1);
  p.fill(["#9ceaf2", "#66cfe9", "#43aede", "#338dcb", "#2c74b4"], () => surface);
  // sunbeams
  for (let y = surface; y < h * 0.72; y++) {
    for (let x = 0; x < w; x++) {
      const beam = (x + y * 0.5 + 200) % 43;
      if (beam < 9 - y * 0.05 && (x + y) % 2) p.px(x, y, y < h * 0.4 ? "#b5f1f7" : "#6cc9ea");
    }
  }
  // distant reef
  for (const [x, rx, ry] of [[0.1, 24, 19], [0.36, 20, 11], [0.78, 30, 24], [1.0, 20, 30]]) p.oval(w * x, h - 8, rx, ry, "#3a86c4");
  for (const [x, rx, ry] of [[0.22, 18, 12], [0.62, 22, 13], [0.92, 18, 17]]) p.oval(w * x, h - 6, rx, ry, "#4793cc");

  const floor = (x: number) => h - 11 + Math.sin(x * 0.07) * 2 + Math.sin(x * 0.19);
  p.fill(["#fbeabd", "#f1d99f", "#e2c283"], floor);
  for (let i = 0; i < w / 3; i++) p.px(random() * w, h - 1 - random() * 8, "#d3ae70");

  // a reef that gets longer in a bigger tank
  const pieces = [fanCoral, tubeCoral, brainCoral, branchCoral, rock];
  let i = 0;
  for (let x = 16; x < w - 6; x += 15 + random() * 8) {
    const y = floor(x) + 2;
    pieces[i++ % pieces.length](p, x, y, random);
  }
  p.sprite(w * 0.47, h - 8, ["..a..", "aaaaa", ".aba.", "aa.aa"], { a: "#ff9a62", b: "#ffc79b" });
  p.sprite(w * 0.7, h - 6, [".aaa.", "ababa", "ababa", ".aaa."], { a: "#ffd9e6", b: "#f2a6c2" });
  p.sprite(w * 0.27, h - 13, [".aaaaaaa.", "aabbbbbaa", "aaaaaaaaa", "ccccdcccc", "aaaadaaaa", "aabbbbbaa", "aaaaaaaaa"], { a: "#8a5a3a", b: "#a9744a", c: "#5f3c28", d: "#ffd86b" });
}

function fanCoral(p: Painter, x: number, base: number) {
  p.line(x, base, x, base - 5, "#c94f8a", 2);
  for (let j = -9; j <= 6; j++) {
    for (let i = -9; i <= 9; i++) {
      const d = Math.hypot(i / 9, j / 9);
      if (d <= 1 && ((i + j) % 3 !== 0 || d > 0.86)) p.px(x + i, base - 11 + j, d > 0.72 ? "#ff9cc4" : "#ee6fa5");
    }
  }
}

function tubeCoral(p: Painter, x: number, base: number) {
  for (const [dx, tall] of [[-5, 12], [0, 17], [5, 9]]) {
    p.rect(x + dx - 2, base - tall, 4, tall, "#a98bf0");
    p.rect(x + dx - 2, base - tall, 1, tall, "#c9b5ff");
    p.rect(x + dx - 2, base - tall, 4, 1, "#dccfff");
    p.rect(x + dx - 1, base - tall, 2, 1, "#6a4fb8");
  }
}

function brainCoral(p: Painter, x: number, base: number) {
  for (let j = -8; j <= 0; j++) {
    for (let i = -10; i <= 10; i++) {
      if (Math.hypot(i / 10, j / 8) <= 1) p.px(x + i, base + j, Math.sin(i * 1.1 + Math.sin(j * 1.3) * 1.6) > 0.45 ? "#e08a3c" : "#ffb866");
    }
  }
}

function branchCoral(p: Painter, x: number, base: number, random: () => number) {
  const grow = (gx: number, gy: number, angle: number, length: number) => {
    const ex = gx + Math.sin(angle) * length;
    const ey = gy - Math.cos(angle) * length;
    p.line(gx, gy, ex, ey, "#ff7f7a", length > 5 ? 2.4 : 1.6);
    if (length < 4) {
      p.px(ex, ey, "#ffd6d0");
      return;
    }
    grow(ex, ey, angle - 0.45 - random() * 0.25, length * 0.68);
    grow(ex, ey, angle + 0.45 + random() * 0.25, length * 0.68);
  };
  grow(x, base, 0, 8);
}

function rock(p: Painter, x: number, base: number) {
  p.oval(x, base - 2, 10, 7, "#6f83a8");
  p.oval(x - 2, base - 4, 7, 4, "#8fa3c4");
  p.oval(x + 8, base, 6, 4, "#5f7298");
  p.line(x - 6, base - 7, x - 1, base - 9, "#6fd3a0");
}

function paintPond(p: Painter, surface: number) {
  const { w, h } = p;
  const random = seeded(44);
  p.sky(["#d9f0e4", "#e9f7e2", "#f5f8da"], surface + 1, -1);
  for (let x = 0; x < w; x += 2) p.line(x, surface, x + Math.sin(x) * 1.5, surface - 4 - Math.abs(Math.sin(x * 0.9)) * 6, x % 4 ? "#a5d39a" : "#8cc48c");
  p.fill(["#c9eec2", "#9cdcb4", "#74c4a8", "#559f90", "#437f7a"], () => surface);
  for (let y = surface; y < h * 0.65; y++) {
    for (let x = 0; x < w; x++) if ((x + y * 0.6) % 51 < 8 - y * 0.06 && (x + y) % 2) p.px(x, y, "#d9f5c9");
  }
  p.oval(w * 0.16, h, 28, 20, "#5a9c86");
  p.oval(w * 0.85, h, 32, 26, "#54957f");

  // cattails rising out of the water
  for (const [at, top] of [[0.045, 6], [0.085, 2], [0.12, 9], [0.95, 4], [0.985, 9]]) {
    const x = w * at;
    p.line(x, h - 6, x + 1, top, "#5f9e58");
    p.line(x + 1, h - 6, x + 2, top + 5, "#7fbb68");
    p.rect(x, top, 3, 6, "#8a5a3c");
    p.px(x + 1, top - 1, "#5f9e58");
  }

  const floor = (x: number) => h - 9 + Math.sin(x * 0.09 + 1) * 1.6;
  p.fill(["#a08c62", "#87744f", "#6d5d42"], floor);

  // sunken mossy log to hide under
  const lx = w * 0.55;
  const ly = h - 14;
  p.line(lx - 17, ly + 1, lx + 17, ly - 2, "#6b4a35", 10);
  p.line(lx - 16, ly - 1, lx + 16, ly - 4, "#8b6446", 5);
  p.oval(lx + 18, ly - 2, 3.4, 5, "#d1a878");
  p.oval(lx + 18, ly - 2, 1.8, 3, "#a67c52");
  for (let i = -15; i < 13; i++) p.rect(lx + i, ly - 6 - (i + 15) * 0.08, 1, 2 + ((i * 7) % 3), i % 3 ? "#7fbf5f" : "#a3d977");
  for (let i = 0; i < 9; i++) p.px(lx - 14 + i * 3, ly - 1 + (i % 3), "#5a3d2b");

  for (let i = 0; i < w / 7; i++) {
    const x = random() * w;
    const size = 1.8 + random() * 2.6;
    const y = h - 2 - random() * 5;
    p.oval(x, y, size * 1.3, size, ["#9aa88f", "#b9bfa2", "#7d8b78"][i % 3]);
    p.px(x - 1, y - size / 2, "#d9dfc4");
  }
  // broad leaves
  for (const at of [0.22, 0.75]) {
    for (const [lean, tall] of [[-7, 13], [0, 19], [7, 14], [-3, 17], [4, 17]]) {
      p.line(w * at, h - 6, w * at + lean, h - 6 - tall, "#4f9a5e");
      p.oval(w * at + lean, h - 6 - tall, 2.6, 4, lean % 2 ? "#7fcb7a" : "#62b36b");
    }
  }
}

function paintDam(p: Painter, surface: number) {
  const { w, h } = p;
  const random = seeded(77);
  p.sky(["#bfe5ee", "#d9f1e6", "#f3f5d9"], surface + 1, 0.55);
  // a forest in three layers
  for (const [step, tall, color] of [[7, 0.72, "#a8d3b4"], [10, 0.62, "#79b58f"], [15, 0.56, "#4f9270"]] as [number, number, string][]) {
    for (let x = random() * 5; x < w + 5; x += step * (0.75 + random() * 0.5)) p.pine(x, surface + 1, surface * tall * (0.75 + random() * 0.4), color);
  }
  p.rect(0, surface - 2, w, 3, "#6cab6b");
  for (let x = 0; x < w; x += 3) p.px(x, surface - 3, "#8cc97c");

  p.fill(["#a5e0d6", "#74c3c4", "#529fab", "#3f7f90"], () => surface);
  for (let y = surface; y < h * 0.8; y++) {
    for (let x = 0; x < w * 0.8; x++) if ((x + y * 0.5) % 47 < 7 && (x + y) % 2) p.px(x, y, "#b4ebdf");
  }
  p.oval(w * 0.12, h, 26, 17, "#4b8c98");
  p.oval(w * 0.5, h, 30, 12, "#4b8c98");

  // riverbed
  p.fill(["#9c8a70", "#7d6d58"], (x) => h - 8 + Math.sin(x * 0.11) * 1.4);
  for (let i = 0; i < w / 4; i++) {
    const x = random() * w;
    const size = 1.6 + random() * 2.8;
    const y = h - 1 - random() * 6;
    p.oval(x, y, size * 1.4, size, ["#b9ad9a", "#8f959b", "#cbbf9f", "#7f7a74"][i % 4]);
    p.px(x - 1, y - size / 2, "#e6dcc6");
  }
  for (const at of [0.1, 0.33]) {
    for (let k = -3; k <= 3; k++) p.line(w * at + k, h - 6, w * at + k * 2.6, h - 15 - (3 - Math.abs(k)) * 2, k % 2 ? "#5fa56a" : "#86c67a");
  }

  // sunken log on the left
  p.line(w * 0.12, h - 9, w * 0.33, h - 14, "#6f4d36", 7);
  p.line(w * 0.12, h - 11, w * 0.32, h - 16, "#946a48", 3);
  p.oval(w * 0.33, h - 14, 2.6, 3.8, "#e0ba8a");
  p.oval(w * 0.33, h - 14, 1.2, 2, "#b38555");

  // the dam: a sloping pile of log ends with sticks poking out
  const top = surface - 13;
  const rows = Math.ceil((h - top) / 8);
  for (let y = top; y < h; y++) p.rect(w * 0.81 + (h - y) * 0.13, y, w, 1, "#432e22");
  for (let row = 0; row <= rows; row++) {
    const y = h - 3 - row * 8;
    for (let x = w * 0.8 + row * 1.1 + (row % 2) * 4.6; x < w + 6; x += 9.6) {
      const size = 4 + random() * 0.9;
      p.oval(x, y, size + 0.6, size + 0.6, "#7a5438");
      p.oval(x, y, size - 0.7, size - 0.7, "#e6bf90");
      p.oval(x, y, size - 2, size - 2, "#c4935f");
      p.oval(x, y, size - 2.9, size - 2.9, "#e6bf90");
      p.px(x, y, "#8a6040");
    }
  }
  for (const [x0, y0, x1, y1] of [[0.77, 0.3, 0.97, 0.45], [0.8, 0.22, 1, 0.31], [0.77, 0.62, 0.95, 0.52], [0.76, 0.86, 0.96, 0.72], [0.88, 0.17, 0.93, 0.42]]) {
    p.line(w * x0, h * y0, w * x1, h * y1, "#7a553a", 2.4);
    p.line(w * x0, h * y0 - 1, w * x1, h * y1 - 1, "#a87b53");
  }
  p.sprite(w * 0.79, h * 0.285, [".aa", "aab", ".b."], { a: "#8fd07a", b: "#5fa56a" });
  p.sprite(w * 0.9, top - 3, ["a.a.", "aaaa", ".aa."], { a: "#7cc06d" });
}
