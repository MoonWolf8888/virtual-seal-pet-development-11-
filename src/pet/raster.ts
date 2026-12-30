/** Size of the original, smallest tank. */
export const SIZE = 128;

/** Colours are packed as 0xAABBGGRR for direct writes into ImageData. */
export const rgb = (hex: string, a = 255) => {
  const n = parseInt(hex.slice(1), 16);
  return ((a << 24) | ((n & 0xff) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
};

export const C = {
  white: rgb("#e6fbff"),
  light: rgb("#9deeff"),
  cyan: rgb("#3fd2ff"),
  blue: rgb("#1f93f0"),
  mid: rgb("#1a6fd0"),
  dim: rgb("#1d4c9c"),
  faint: rgb("#26408a", 190),
  ink: rgb("#0c1438"),
  teal: rgb("#2ff0ee"),
};

export class Raster {
  image: ImageData;
  buf: Uint32Array;
  readonly w: number;
  readonly h: number;

  constructor(ctx: CanvasRenderingContext2D, w = SIZE, h = SIZE) {
    this.w = w;
    this.h = h;
    this.image = ctx.createImageData(w, h);
    this.buf = new Uint32Array(this.image.data.buffer);
  }

  clear() {
    this.buf.fill(0);
  }

  px(x: number, y: number, c: number) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.buf[y * this.w + x] = c;
  }

  line(x0: number, y0: number, x1: number, y1: number, c: number) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      this.px(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, c);
    }
  }

  ring(cx: number, cy: number, r: number, c: number, thick = 1) {
    const R = Math.ceil(r + 1);
    for (let y = -R; y <= R; y++) {
      for (let x = -R; x <= R; x++) {
        const d = Math.hypot(x, y);
        if (d <= r + 0.4 && d > r + 0.4 - thick) this.px(Math.round(cx) + x, Math.round(cy) + y, c);
      }
    }
  }

  /** Draw a tiny bitmap. Each character maps to a colour in `pal`. */
  sprite(x: number, y: number, rows: string[], pal: Record<string, number>, flip = false) {
    const w = rows[0].length;
    const ox = Math.round(x - w / 2);
    const oy = Math.round(y - rows.length / 2);
    for (let j = 0; j < rows.length; j++) {
      for (let i = 0; i < w; i++) {
        const c = pal[rows[j][flip ? w - 1 - i : i]];
        if (c !== undefined) this.px(ox + i, oy + j, c);
      }
    }
  }
}
