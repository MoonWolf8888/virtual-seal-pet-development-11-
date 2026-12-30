import { Painter, blend, seeded, shadow } from "./paint";
import { rgb, type Raster } from "./raster";
import type { LandHabitat } from "./species";
import type { Particle } from "./water";

/**
 * Homes of the land animals. Pets walk on a band of ground that has depth
 * (a bigger y is closer to you). The meadow and the ice have a pond.
 */

export interface Treat { x: number; y: number; z: number; vz: number; rest: number; kind: "carrot" | "berry" | "fish" }
export interface LandBall { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; hits: number }
interface Butterfly { x: number; y: number; t: number; tint: number }

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Where paws can touch the ground. */
export function groundRange(h: number) {
  return { top: Math.round(h * 0.63), bottom: h - 7 };
}

function pondShape(w: number, h: number) {
  return { cx: w * 0.67, cy: h * 0.77, rx: w * 0.21, ry: h * 0.085 };
}

function nearPond(x: number, y: number, w: number, h: number, grow: number) {
  const p = pondShape(w, h);
  return Math.hypot((x - p.cx) / (p.rx * grow), (y - p.cy) / (p.ry * grow)) < 1;
}

const DAY = {
  sky: ["#9fd4fb", "#b3dffc", "#c9eafd", "#e0f4fd", "#fdf3e4"].map((c) => rgb(c)),
  hillFar: rgb("#a9dcc3"),
  hillNear: rgb("#8fd3a4"),
  grass: ["#9fe0a0", "#8ed694", "#7dca88"].map((c) => rgb(c)),
  tuft: rgb("#5fb274"),
  water: rgb("#86d3f2"),
  waterLight: rgb("#c4eefb"),
  bank: rgb("#e2d3a4"),
  trunk: rgb("#a97c5d"),
  trunkDark: rgb("#85603f"),
  blossom: ["#ffc9de", "#ffb3d1", "#ffe3ee"].map((c) => rgb(c)),
  burrow: rgb("#c79d77"),
  hole: rgb("#5d4338"),
  flowers: ["#ff9ec4", "#ffffff", "#ffd86b", "#c9a7ff"].map((c) => rgb(c)),
  cloud: rgb("#ffffff"),
  lily: rgb("#5fbb83"),
};

const NIGHT: typeof DAY = {
  sky: ["#151b45", "#1c2455", "#272f66", "#353b77", "#4a4785"].map((c) => rgb(c)),
  hillFar: rgb("#2f4a70"),
  hillNear: rgb("#2f5a66"),
  grass: ["#37705f", "#306556", "#29594d"].map((c) => rgb(c)),
  tuft: rgb("#234c44"),
  water: rgb("#34609a"),
  waterLight: rgb("#7fb0dc"),
  bank: rgb("#6d6a6e"),
  trunk: rgb("#5d4a55"),
  trunkDark: rgb("#463745"),
  blossom: ["#93769f", "#80648f", "#a98bb2"].map((c) => rgb(c)),
  burrow: rgb("#69576a"),
  hole: rgb("#2a2036"),
  flowers: ["#a96f9d", "#a9b4d6", "#ab9868", "#8573b8"].map((c) => rgb(c)),
  cloud: rgb("#3b437c"),
  lily: rgb("#2f6b5b"),
};

const SUN = rgb("#fff0a8");
const SUN_CORE = rgb("#ffe27a");
const MOON = rgb("#f4f1da");
const STAR = rgb("#dfe6ff");
const INK = rgb("#3a2f45");
const FIREFLY = rgb("#fff3a0");
const SNOW = rgb("#ffffff");
const WINGS = ["#ff9ec4", "#ffd86b", "#b9a2ff"].map((c) => rgb(c));

const TREATS: Record<LandHabitat, Treat["kind"]> = { meadow: "berry", field: "carrot", ice: "fish" };

export class LandScene {
  treats: Treat[] = [];
  ball: LandBall | null = null;
  particles: Particle[] = [];
  readonly hasPond: boolean;
  private butterflies: Butterfly[] = [0, 1, 2].map((tint) => ({ x: rand(20, 110), y: rand(50, 90), t: rand(0, 9), tint }));
  /** The scenery never moves, so it is painted once per size and time of day. */
  private scenery: { key: string; buf: Uint32Array } | null = null;

  constructor(readonly theme: LandHabitat) {
    this.hasPond = theme !== "field";
  }

  /** `grow` above 1 includes the bank, below 1 only the middle of the pond. */
  inPond(x: number, y: number, w: number, h: number, grow = 1) {
    return this.hasPond && nearPond(x, y, w, h, grow);
  }

  pondSpot(w: number, h: number) {
    const p = pondShape(w, h);
    const a = rand(0, Math.PI * 2);
    const d = Math.sqrt(Math.random()) * 0.55;
    return { x: p.cx + Math.cos(a) * p.rx * d, y: p.cy + Math.sin(a) * p.ry * d };
  }

  /** A random dry spot. */
  drySpot(w: number, h: number) {
    const g = groundRange(h);
    for (let i = 0; i < 20; i++) {
      const x = rand(18, w - 18);
      const y = rand(g.top + 3, g.bottom);
      if (!this.inPond(x, y, w, h, 1.35)) return { x, y };
    }
    return { x: w * 0.25, y: h * 0.8 };
  }

  /** Moves a point that is in the pond to the nearest bank. */
  outOfPond(x: number, y: number, w: number, h: number) {
    if (!this.inPond(x, y, w, h, 1.18)) return { x, y };
    const p = pondShape(w, h);
    const dx = (x - p.cx) / (p.rx * 1.18);
    const dy = (y - p.cy) / (p.ry * 1.18);
    const d = Math.hypot(dx, dy) || 0.01;
    return { x: p.cx + (dx / d) * p.rx * 1.18, y: p.cy + (dy / d || 1) * p.ry * 1.18 };
  }

  dropTreat(w: number, h: number, x?: number) {
    if (this.treats.length >= 8) return;
    let spot = this.drySpot(w, h);
    if (x !== undefined) spot = this.outOfPond(clamp(x, 16, w - 16), spot.y, w, h);
    this.treats.push({ ...spot, z: spot.y - 6, vz: 0, rest: 0, kind: TREATS[this.theme] });
  }

  throwBall(w: number, h: number) {
    this.ball = { ...this.drySpot(w, h), z: h * 0.4, vx: rand(-14, 14), vy: rand(-4, 4), vz: 0, t: 0, hits: 0 };
  }

  clear() {
    this.treats = [];
    this.ball = null;
    this.particles = [];
  }

  resize(dx: number, w: number, h: number) {
    const g = groundRange(h);
    for (const o of [...this.treats, ...(this.ball ? [this.ball] : [])]) {
      o.x = clamp(o.x + dx, 14, w - 14);
      o.y = clamp(o.y, g.top, g.bottom);
    }
    for (const o of [...this.butterflies, ...this.particles]) o.x += dx;
  }

  update(dt: number, w: number, h: number) {
    const g = groundRange(h);
    for (const t of this.treats) {
      if (t.z > 0) {
        t.vz -= 95 * dt;
        t.z = Math.max(0, t.z + t.vz * dt);
      } else t.rest += dt;
    }
    this.treats = this.treats.filter((t) => t.rest < 25);

    const b = this.ball;
    if (b) {
      b.t += dt;
      b.vz -= 110 * dt;
      b.z += b.vz * dt;
      if (b.z <= 0) {
        b.z = 0;
        b.vz = b.vz < -14 ? -b.vz * 0.68 : 0;
      }
      const drag = b.z > 0 ? 0.2 : 1.1;
      b.vx *= Math.exp(-drag * dt);
      b.vy *= Math.exp(-drag * dt);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < 14 || b.x > w - 14) b.vx *= -0.9;
      if (b.y < g.top || b.y > g.bottom) b.vy *= -0.9;
      b.x = clamp(b.x, 14, w - 14);
      b.y = clamp(b.y, g.top, g.bottom);
    }

    for (const f of this.butterflies) {
      f.t += dt;
      f.x = (f.x + (Math.sin(f.t * 0.7 + f.tint) * 9 + 3) * dt + w) % w;
      f.y = clamp(f.y + Math.cos(f.t * 1.3 + f.tint * 2) * 9 * dt, h * 0.4, h * 0.85);
    }
  }

  drawBackground(r: Raster, time: number, night: boolean) {
    const { w, h } = r;
    const key = `${w}x${h}${night}`;
    if (this.scenery?.key !== key) this.scenery = { key, buf: PAINT[this.theme](w, h, night) };
    r.buf.set(this.scenery.buf);

    const pal = night ? NIGHT : DAY;
    if (night && this.theme === "ice") this.drawAurora(r, time);
    for (let i = 0; i < 3; i++) {
      const x = ((time * (1.6 + i * 0.7) + i * w * 0.4) % (w + 30)) - 15;
      r.sprite(x, h * (0.09 + i * 0.075), ["...aaaa....", ".aaaaaaaa..", "aaaaaaaaaaa"], { a: pal.cloud });
    }
    if (!this.hasPond) return;
    const p = pondShape(w, h);
    for (let i = 0; i < 6; i++) {
      const y = p.cy + (i - 2.5) * p.ry * 0.28;
      const x = p.cx + Math.sin(i * 2.4) * p.rx * 0.45 + Math.sin(time * 0.8 + i) * 2;
      const len = 3 + (i % 3);
      if (Math.sin(time * 1.4 + i * 1.9) > -0.3) for (let k = 0; k < len; k++) r.px(x + k, y, pal.waterLight);
    }
  }

  private drawAurora(r: Raster, time: number) {
    const colors = [rgb("#6ff0c0"), rgb("#8fb8ff"), rgb("#c58bff")];
    for (let x = 0; x < r.w; x++) {
      for (let band = 0; band < 3; band++) {
        const y = r.h * (0.1 + band * 0.07) + Math.sin(x * 0.045 + time * 0.35 + band * 2) * 6 + Math.sin(x * 0.11 - time * 0.2) * 2;
        const tall = 9 + Math.sin(x * 0.09 + time * 0.6 + band) * 4;
        for (let k = 0; k < tall; k++) blend(r, x, y - k, colors[band], 0.42 * (1 - k / tall));
      }
    }
  }

  /** Small things in the air: butterflies, fireflies or snow. */
  drawAir(r: Raster, time: number, night: boolean) {
    if (this.theme === "ice") {
      for (let i = 0; i < r.w / 4; i++) {
        const speed = 7 + (i % 5) * 2.5;
        const y = (time * speed + i * 37) % (r.h + 6);
        const x = (((i * 53.7 + Math.sin(time * 0.7 + i) * 6 - time * 3) % r.w) + r.w) % r.w;
        r.px(x, y, SNOW);
        if (i % 4 === 0) blend(r, x + 1, y, SNOW, 0.6);
      }
      return;
    }
    if (night) {
      for (let i = 0; i < 9; i++) {
        const x = r.w * ((i * 0.37 + 0.08) % 1) + Math.sin(time * 0.6 + i * 2) * 7;
        const y = r.h * (0.5 + ((i * 0.23) % 0.4)) + Math.cos(time * 0.8 + i) * 5;
        if (Math.sin(time * 1.7 + i * 1.3) > 0) r.px(x, y, FIREFLY);
      }
      return;
    }
    for (const f of this.butterflies) {
      const open = Math.sin(f.t * 16) > 0;
      r.sprite(f.x, f.y, open ? ["aa.aa", "aakaa", ".aka."] : [".a.a.", ".aka.", "..k.."], { a: WINGS[f.tint], k: INK });
    }
  }

  drawTreat(r: Raster, t: Treat) {
    shadow(r, t.x, t.y, 3, 1);
    if (t.kind === "fish") {
      r.sprite(t.x, t.y - 3 - t.z, ["k..kkkk..", "kkkbbbbk.", ".kbbbbwek", "kkkwwwwk.", "k..kkkk.."], {
        k: rgb("#2f5f8a"), b: rgb("#7cc3ea"), w: rgb("#e4f5fd"), e: rgb("#1b2a44"),
      });
      return;
    }
    const rows = t.kind === "carrot"
      ? [".g.g.", "..g..", ".ooo.", ".loo.", "..o..", "..o.."]
      : ["..g..", ".rrr.", "rlrrr", "rrrrr", ".rrr."];
    r.sprite(t.x, t.y - 3 - t.z, rows, {
      g: rgb("#4fae68"), o: rgb("#ff9a4a"), l: rgb("#ffe0c0"), r: rgb("#f2688f"),
    });
  }

  drawBall(r: Raster, b: LandBall) {
    shadow(r, b.x, b.y, 4, 1.5);
    for (let y = -5; y <= 5; y++) {
      for (let x = -5; x <= 5; x++) {
        const d = Math.hypot(x, y);
        if (d > 5.2) continue;
        const stripe = Math.sin(Math.atan2(y, x) * 3 + b.x * 0.2) > 0;
        r.px(b.x + x, b.y - 5 - b.z + y, d > 4.2 ? INK : stripe ? rgb("#ff9ec4") : rgb("#fff6e8"));
      }
    }
  }
}

function paintMeadow(w: number, h: number, night: boolean): Uint32Array {
  const buf = new Uint32Array(w * h);
  const pal = night ? NIGHT : DAY;
  const random = seeded(12);
  const px = (x: number, y: number, c: number) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < w && y < h) buf[y * w + x] = c;
  };
  const oval = (cx: number, cy: number, rx: number, ry: number, c: number) => {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        if (Math.hypot((x - cx) / rx, (y - cy) / ry) <= 1) px(x, y, c);
      }
    }
  };
  /** Picks from a colour ramp, blending steps with a checkerboard. */
  const ramp = (colors: number[], t: number, x: number, y: number) => {
    const v = clamp(t, 0, 1) * (colors.length - 1);
    const i = Math.floor(v);
    return colors[Math.min(colors.length - 1, i + (v - i > ((x + y) % 2 ? 0.35 : 0.65) ? 1 : 0))];
  };

  const horizon = h * 0.52;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) buf[y * w + x] = ramp(pal.sky, y / horizon, x, y);

  if (night) {
    for (let i = 0; i < (w * h) / 420; i++) px(random() * w, random() * horizon * 0.85, STAR);
    const mx = w * 0.82;
    const my = h * 0.16;
    for (let y = -7; y <= 7; y++) {
      for (let x = -7; x <= 7; x++) if (Math.hypot(x, y) <= 7 && Math.hypot(x - 3.5, y + 2) > 6) px(mx + x, my + y, MOON);
    }
  } else {
    oval(w * 0.82, h * 0.16, 9, 9, SUN);
    oval(w * 0.82, h * 0.16, 6.5, 6.5, SUN_CORE);
  }

  for (let x = 0; x < w; x++) {
    const far = horizon - 9 - Math.sin(x * 0.036 + 1) * 7 - Math.sin(x * 0.083) * 2.5;
    const near = horizon - 1 - Math.sin(x * 0.05 + 2.4) * 4;
    for (let y = Math.round(far); y < h; y++) px(x, y, pal.hillFar);
    for (let y = Math.round(near); y < h; y++) px(x, y, pal.hillNear);
    const lawn = horizon + 7 + Math.sin(x * 0.07) * 1.5;
    for (let y = Math.round(lawn); y < h; y++) px(x, y, ramp(pal.grass, (y - lawn) / (h - lawn), x, y));
  }

  // blossom tree
  const tx = w * 0.15;
  const ty = h * 0.62;
  for (let y = 0; y < 22; y++) {
    const half = 2 + (y < 3 ? 1 : 0);
    for (let x = -half; x <= half; x++) px(tx + x, ty - y, x > 0 ? pal.trunkDark : pal.trunk);
  }
  for (const [ox, oy, size] of [[-8, -24, 8], [8, -25, 8.5], [0, -32, 10], [0, -22, 8]]) {
    oval(tx + ox, ty + oy, size, size * 0.85, pal.blossom[1]);
    oval(tx + ox - 1.5, ty + oy - 1.5, size * 0.72, size * 0.58, pal.blossom[0]);
  }
  for (let i = 0; i < 26; i++) px(tx + (random() - 0.5) * 28, ty - 18 - random() * 21, pal.blossom[2]);

  // burrow
  oval(w * 0.41, h * 0.605, 11, 7, pal.burrow);
  oval(w * 0.41 + 1, h * 0.62, 5, 5, pal.hole);
  for (let x = Math.round(w * 0.41 - 13); x <= w * 0.41 + 13; x++) {
    for (let y = Math.round(h * 0.625); y < h * 0.67; y++) px(x, y, pal.grass[0]);
  }

  // pond, with lily pads and reeds
  const p = pondShape(w, h);
  oval(p.cx, p.cy, p.rx + 3, p.ry + 2.2, pal.bank);
  oval(p.cx, p.cy, p.rx, p.ry, pal.water);
  oval(p.cx - p.rx * 0.62, p.cy + p.ry * 0.35, 4, 1.7, pal.lily);
  oval(p.cx + p.rx * 0.66, p.cy - p.ry * 0.3, 3.4, 1.5, pal.lily);
  px(p.cx - p.rx * 0.62, p.cy + p.ry * 0.35 - 1, pal.flowers[0]);
  for (const [off, tall] of [[0, 9], [3, 12], [6, 8]]) {
    const x = p.cx + p.rx * 0.72 + off;
    for (let y = 0; y < tall; y++) px(x, p.cy - p.ry * 0.75 - y, pal.tuft);
    px(x, p.cy - p.ry * 0.75 - tall, pal.trunkDark);
    px(x, p.cy - p.ry * 0.75 - tall - 1, pal.trunkDark);
  }

  // tufts and flowers
  const g = groundRange(h);
  for (let i = 0; i < (w * h) / 230; i++) {
    const x = random() * w;
    const y = g.top - 4 + random() * (h - g.top + 2);
    const flower = random() < 0.36;
    const color = pal.flowers[Math.floor(random() * pal.flowers.length)];
    if (nearPond(x, y, w, h, 1.4)) continue;
    if (flower) {
      for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) px(x + ox, y + oy, color);
      px(x, y, SUN_CORE);
    } else {
      px(x - 1, y - 1, pal.tuft);
      px(x, y, pal.tuft);
      px(x + 1, y - 1, pal.tuft);
    }
  }
  return buf;
}

/** A harvested straw field, with bales, standing wheat and a burrow. */
function paintField(w: number, h: number, night: boolean): Uint32Array {
  const p = new Painter(w, h, night, true);
  const random = seeded(23);
  const horizon = h * 0.52;
  p.sky(["#9bd0f3", "#bfe2f3", "#e3efe0", "#fae9bd", "#ffdca0"], Math.round(horizon), 0.8);
  p.fill(["#b9cf8a", "#a8c27c"], (x) => horizon - 10 - Math.sin(x * 0.04) * 5 - Math.sin(x * 0.09 + 1) * 2);
  p.fill(["#efd58c", "#e6c574"], (x) => horizon - 3 - Math.sin(x * 0.033 + 2) * 4);

  // red barn on the hill
  const bx = Math.round(w * 0.6);
  const by = Math.round(horizon - 3);
  p.rect(bx, by - 11, 19, 13, "#cf5f55");
  p.rect(bx, by - 11, 2, 13, "#a94a44");
  for (let i = 0; i < 7; i++) p.rect(bx - 2 + i * 1.6, by - 12 - i, 23 - i * 3.2, 1, i ? "#8a5f58" : "#6d4a46");
  p.rect(bx + 7, by - 6, 6, 8, "#fbeee0");
  p.line(bx + 7, by - 6, bx + 12, by + 1, "#cf5f55");
  p.line(bx + 12, by - 6, bx + 7, by + 1, "#cf5f55");

  // standing wheat along the back
  const edge = h * 0.6;
  for (let x = 0; x < w; x++) {
    const tall = 9 + random() * 7;
    const c = ["#d6a53f", "#e6bd57", "#c79436"][Math.floor(random() * 3)];
    for (let k = 0; k < tall; k++) p.px(x + Math.sin(k * 0.2 + x) * 0.5, edge + 2 - k, c);
    if (random() < 0.62) {
      p.px(x, edge + 1 - tall, "#f8e08e");
      p.px(x, edge - tall, "#fdf0b4");
      p.px(x + 1, edge + 1 - tall, "#e9c462");
    }
  }

  // stubble ground, striped by the harvest
  p.fill(["#f3dc97", "#ebcd7e", "#deb966"], () => edge + 1);
  for (let y = Math.round(edge + 4); y < h; y += 5) {
    for (let x = 0; x < w; x++) if ((x * 7 + y) % 5 < 2) p.px(x, y + Math.sin(x * 0.08 + y) * 1.2, "#d2aa58");
  }
  for (let i = 0; i < (w * h) / 95; i++) {
    const x = random() * w;
    const y = edge + 4 + random() * (h - edge);
    const lean = random() < 0.5 ? -1 : 1;
    p.line(x, y, x + lean * (2 + random() * 3), y - 1 - random() * 2, ["#fff0b8", "#c2943f", "#fae29a"][i % 3]);
  }

  // straw bales: two round, one square
  const round = (x: number, y: number, size: number) => {
    p.oval(x + 1, y + size - 1, size + 1, 2.5, "#b98f45");
    p.oval(x, y, size + 0.8, size + 0.8, "#a87b2e");
    p.oval(x, y, size, size, "#eac565");
    for (let a = 0; a < 26; a += 0.12) p.px(x + Math.cos(a) * a * (size / 27), y + Math.sin(a) * a * (size / 27), a % 0.36 < 0.18 ? "#c99a41" : "#f7dc8c");
  };
  round(w * 0.15, h * 0.58, 11);
  round(w * 0.31, h * 0.605, 7.5);
  const sx = Math.round(w * 0.8);
  const sy = Math.round(h * 0.57);
  for (const [dx, dy] of [[0, 0], [17, 0], [8, -9]]) {
    p.rect(sx + dx, sy + dy, 17, 9, "#a87b2e");
    p.rect(sx + dx + 1, sy + dy + 1, 15, 7, "#ecc96c");
    for (let i = 0; i < 14; i++) p.px(sx + dx + 1 + random() * 15, sy + dy + 1 + random() * 7, i % 2 ? "#f9e19a" : "#cfa049");
    p.rect(sx + dx + 5, sy + dy + 1, 1, 7, "#8a5f33");
    p.rect(sx + dx + 11, sy + dy + 1, 1, 7, "#8a5f33");
  }

  // burrow lined with straw
  const ux = w * 0.53;
  const uy = h * 0.665;
  p.oval(ux, uy, 12, 8, "#c39a5c");
  p.oval(ux - 2, uy - 2, 8, 5, "#d6b070");
  p.oval(ux, uy + 2, 5.5, 5.5, "#5a4030");
  p.rect(ux - 14, uy + 5, 29, 5, "#ecd084");
  for (let i = -12; i < 13; i += 2) p.line(ux + i, uy + 6, ux + i + 2, uy + 4 - (i % 4 ? 1 : 0), "#fff0b8");

  // sunflowers and poppies at the edges
  for (const [at, base, tall] of [[0.035, 0.74, 19], [0.965, 0.76, 21], [0.92, 0.71, 15]]) {
    const x = w * at;
    const y = h * base;
    p.line(x, y, x, y - tall, "#6fa04e", 1);
    p.oval(x + 3, y - tall * 0.45, 2.6, 1.3, "#8abf5f");
    p.oval(x, y - tall, 4.4, 4.4, "#ffc83d");
    p.oval(x, y - tall, 2.3, 2.3, "#7a4b2a");
  }
  for (let i = 0; i < w / 16; i++) {
    const x = random() * w;
    const y = h * 0.72 + random() * h * 0.26;
    p.sprite(x, y, [".a.", "aba", ".a."], { a: i % 2 ? "#f0655a" : "#6f9ee8", b: "#4a3340" });
  }
  return p.buf;
}

/** A snowy shore with an igloo and a hole in the ice to swim in. */
function paintIce(w: number, h: number, night: boolean): Uint32Array {
  const p = new Painter(w, h, night);
  const random = seeded(61);
  const horizon = h * 0.52;
  p.sky(["#9ccbf1", "#bcdef7", "#d8edfb", "#eef7fd", "#fdf1f6"], Math.round(horizon), 0.84);

  // icebergs on a strip of cold sea
  const berg = (x: number, wide: number, tall: number) => {
    for (let i = -wide; i <= wide; i++) {
      const u = i / wide;
      const top = tall * (1 - Math.abs(u) ** 1.3) * (0.93 + 0.07 * Math.sin(i * 0.55 + x));
      for (let k = 0; k < top; k++) p.px(x + i, horizon - 1 - k, i < -wide * 0.1 + k * 0.25 ? "#f2faff" : "#a9d3ee");
    }
  };
  berg(w * 0.42, 17, 22);
  berg(w * 0.6, 11, 14);
  berg(w * 0.94, 20, 27);
  p.fill(["#6fb5dd", "#8ccbe9"], () => horizon - 2, Math.round(horizon + 9));
  for (let i = 0; i < w / 6; i++) p.rect(random() * w, horizon - 1 + random() * 5, 3, 1, "#d6f0fb");

  p.fill(["#ffffff", "#eef8fe", "#dcedf9", "#cbe2f3"], (x) => horizon + 4 + Math.sin(x * 0.06 + 1) * 2.5);
  // blue shine and cracks on the ice
  for (let i = 0; i < w / 14; i++) {
    const x = random() * w;
    const y = h * 0.66 + random() * h * 0.3;
    p.oval(x, y, 5 + random() * 7, 1.6, "#c1e1f4");
    p.line(x - 3, y - 0.6, x + 2, y - 0.6, "#ffffff");
  }
  for (let i = 0; i < w / 26; i++) {
    let x = random() * w;
    let y = h * 0.7 + random() * h * 0.26;
    for (let k = 0; k < 3; k++) {
      const nx = x + 3 + random() * 5;
      const ny = y + (random() - 0.5) * 5;
      p.line(x, y, nx, ny, "#a5cfe8");
      x = nx;
      y = ny;
    }
  }

  for (const [at, base, tall] of [[0.05, 0.6, 27], [0.36, 0.585, 19], [0.98, 0.6, 24]]) p.pine(w * at, h * base, tall, "#6fae9f", "#f7fcff");

  // igloo
  const ix = w * 0.2;
  const iy = h * 0.655;
  p.oval(ix + 3, iy, 24, 3, "#bcd9ec");
  for (let y = -17; y <= 0; y++) {
    for (let x = -18; x <= 18; x++) {
      const d = Math.hypot(x / 18, y / 17);
      if (d > 1) continue;
      const row = Math.floor(-y / 4.3);
      const mortar = -y % 4.3 < 1 || Math.abs((x + row * 4) % 8) < 1;
      p.px(ix + x, iy + y, d > 0.94 ? "#8fbdd9" : mortar ? "#bfdcee" : x < -4 ? "#ffffff" : "#e9f5fc");
    }
  }
  p.oval(ix + 14, iy - 4, 7.5, 8, "#8fbdd9");
  p.oval(ix + 14, iy - 4, 6.5, 7, "#f3faff");
  p.oval(ix + 15, iy - 2.6, 4.4, 5.6, "#3f6d94");
  p.rect(ix + 5, iy, 22, 5, "#f4faff");

  // the hole in the ice
  const pond = pondShape(w, h);
  p.oval(pond.cx, pond.cy + 1, pond.rx + 4, pond.ry + 3, "#a9d2ea");
  p.oval(pond.cx, pond.cy, pond.rx + 4, pond.ry + 2.6, "#ffffff");
  p.oval(pond.cx, pond.cy, pond.rx, pond.ry, "#3f94c9");
  p.oval(pond.cx, pond.cy + 1.6, pond.rx - 1, pond.ry - 1.4, "#62b4e0");
  p.oval(pond.cx + pond.rx * 0.6, pond.cy - pond.ry * 0.35, 5, 1.9, "#f4fbff");
  p.oval(pond.cx - pond.rx * 0.65, pond.cy + pond.ry * 0.3, 4, 1.6, "#e3f3fc");

  // ice crystals and snow heaps
  for (const [at, base, tall] of [[0.9, 0.69, 12], [0.95, 0.72, 8], [0.045, 0.78, 9]]) {
    for (const [lean, size] of [[-3, 0.6], [0, 1], [3, 0.7]]) {
      const x = w * at + lean;
      const top = tall * size;
      for (let k = 0; k < top; k++) {
        const half = Math.min(1.6, (top - k) * 0.5);
        for (let i = -half; i <= half; i++) p.px(x + i + (lean * k) / 14, h * base - k, i < 0 ? "#dff5ff" : "#86c6ec");
      }
    }
  }
  for (const [at, base, size] of [[0.33, 0.93, 9], [0.07, 0.97, 13], [0.9, 0.98, 14]]) {
    p.oval(w * at, h * base, size, size * 0.4, "#c9e0f0");
    p.oval(w * at - 1, h * base - 1, size * 0.9, size * 0.34, "#ffffff");
  }
  return p.buf;
}

const PAINT: Record<LandHabitat, (w: number, h: number, night: boolean) => Uint32Array> = {
  meadow: paintMeadow,
  field: paintField,
  ice: paintIce,
};
