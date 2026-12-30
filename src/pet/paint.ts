import { rgb, type Raster } from "./raster";

/** Seeded random, so scenery looks the same every time. */
export function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NIGHT_SKY = ["#151b45", "#1c2455", "#272f66", "#353b77", "#4a4785"];

/** Paints a backdrop once. At night every colour is dimmed towards moonlight blue. */
export class Painter {
  readonly buf: Uint32Array;
  private colors = new Map<string, number>();

  constructor(
    readonly w: number,
    readonly h: number,
    readonly night: boolean,
    /** Keeps golden scenery golden after dark. */
    private warm = false,
  ) {
    this.buf = new Uint32Array(w * h);
  }

  private color(hex: string, raw = false) {
    const key = raw ? `!${hex}` : hex;
    let c = this.colors.get(key);
    if (c === undefined) {
      c = rgb(hex);
      if (this.night && !raw) {
        const r = Math.round((c & 255) * (this.warm ? 0.45 : 0.34) + 14);
        const g = Math.round(((c >> 8) & 255) * 0.38 + 20);
        const b = Math.round(((c >> 16) & 255) * (this.warm ? 0.36 : 0.5) + 44);
        c = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
      }
      this.colors.set(key, c);
    }
    return c;
  }

  px(x: number, y: number, hex: string, raw = false) {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.buf[y * this.w + x] = this.color(hex, raw);
  }

  oval(cx: number, cy: number, rx: number, ry: number, hex: string, raw = false) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        if (Math.hypot((x - cx) / rx, (y - cy) / ry) <= 1) this.px(x, y, hex, raw);
      }
    }
  }

  rect(x: number, y: number, w: number, h: number, hex: string) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, hex);
  }

  line(x0: number, y0: number, x1: number, y1: number, hex: string, thick = 1) {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5));
    for (let i = 0; i <= steps; i++) {
      const x = x0 + ((x1 - x0) * i) / steps;
      const y = y0 + ((y1 - y0) * i) / steps;
      if (thick <= 1) this.px(x, y, hex);
      else this.oval(x, y, thick / 2, thick / 2, hex);
    }
  }

  sprite(x: number, y: number, rows: string[], pal: Record<string, string>) {
    rows.forEach((row, j) => [...row].forEach((ch, i) => pal[ch] && this.px(x + i, y + j, pal[ch])));
  }

  /** Fills below `top(x)` down to `bottom`, blending the colours with a checkerboard. */
  fill(colors: string[], top: (x: number) => number, bottom = this.h, raw = false) {
    for (let x = 0; x < this.w; x++) {
      const y0 = Math.round(top(x));
      for (let y = y0; y < bottom; y++) {
        const v = Math.min(1, (y - y0) / Math.max(1, bottom - y0)) * (colors.length - 1);
        const i = Math.floor(v);
        const next = v - i > ((x + y) % 2 ? 0.35 : 0.65) ? 1 : 0;
        this.px(x, y, colors[Math.min(colors.length - 1, i + next)], raw);
      }
    }
  }

  /** Daytime colours and a sun, or the night sky with moon and stars. */
  sky(colors: string[], bottom: number, sunX = 0.82) {
    this.fill(this.night ? NIGHT_SKY : colors, () => 0, bottom, true);
    const x = this.w * sunX;
    const y = Math.max(9, bottom * 0.3);
    const size = Math.min(8, bottom * 0.17);
    if (!this.night) {
      this.oval(x, y, size + 2.5, size + 2.5, "#fff0a8");
      this.oval(x, y, size, size, "#ffe27a");
      return;
    }
    const random = seeded(5);
    for (let i = 0; i < (this.w * bottom) / 210; i++) this.px(random() * this.w, random() * bottom * 0.85, "#dfe6ff", true);
    for (let j = -8; j <= 8; j++) {
      for (let i = -8; i <= 8; i++) {
        if (Math.hypot(i, j) <= size && Math.hypot(i - size / 2, j + 2) > size * 0.86) this.px(x + i, y + j, "#f4f1da", true);
      }
    }
  }

  pine(x: number, base: number, height: number, hex: string, snow?: string) {
    this.rect(x - 1, base - 3, 2, 4, "#7a5a44");
    for (let j = 0; j < height; j++) {
      const tier = (j % (height / 3)) / (height / 3);
      const half = (0.25 + tier * 0.75) * (0.35 + (0.65 * j) / height) * height * 0.36;
      for (let i = -half; i <= half; i++) {
        this.px(x + i, base - 3 - height + j, snow && (tier < 0.35 || i < -half + 1.2) ? snow : hex);
      }
    }
  }
}

/** Mixes a colour into what is already drawn. */
export function blend(r: Raster, x: number, y: number, c: number, amount: number) {
  x = Math.round(x);
  y = Math.round(y);
  if (x < 0 || y < 0 || x >= r.w || y >= r.h) return;
  const o = r.buf[y * r.w + x];
  const mix = (s: number) => Math.round(((o >> s) & 255) * (1 - amount) + ((c >> s) & 255) * amount);
  r.buf[y * r.w + x] = ((255 << 24) | (mix(16) << 16) | (mix(8) << 8) | mix(0)) >>> 0;
}

/** Darkens the ground under something. */
export function shadow(r: Raster, cx: number, cy: number, rx: number, ry: number) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      if (Math.hypot((x - cx) / rx, (y - cy) / ry) <= 1) blend(r, x, y, rgb("#1c2740"), 0.26);
    }
  }
}

/** A strand that sways in the current. */
export function weed(r: Raster, x: number, base: number, height: number, time: number, seed: number, dark: number, light: number) {
  for (let i = 0; i < height; i++) {
    const sx = x + Math.sin(time * 1.3 + seed - i * 0.22) * 2.6 * (i / height);
    r.px(sx, base - i, dark);
    if (i < height - 2) r.px(sx + 1, base - i, light);
    if (i > 3 && i % 5 === 0) {
      const side = (i / 5) % 2 ? 2 : -1;
      r.px(sx + side, base - i - 1, light);
      r.px(sx + side * 1.6, base - i - 2, dark);
    }
  }
}
