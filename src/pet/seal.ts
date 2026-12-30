import { coatFor, type Coat } from "./coats";
import { C, Raster, rgb } from "./raster";

export type Eyes = "open" | "closed" | "happy";

export interface SealPose {
  x: number;
  y: number;
  /** Positive values tip the nose downwards. */
  angle: number;
  /** -1 (left) .. 1 (right). Values in between squash the body for a turn. */
  facing: number;
  scale: number;
  phase: number;
  wiggle: number;
  eyes: Eyes;
  mouthOpen: boolean;
  clap: number;
}

function safeFacing(f: number) {
  return Math.abs(f) < 0.3 ? (f < 0 ? -0.3 : 0.3) : f;
}

/** Convert a point in seal space (facing right) to screen space. */
export function sealPoint(p: SealPose, lx: number, ly: number) {
  const cos = Math.cos(p.angle);
  const sin = Math.sin(p.angle);
  return {
    x: p.x + safeFacing(p.facing) * p.scale * (lx * cos - ly * sin),
    y: p.y + p.scale * (lx * sin + ly * cos),
  };
}

/** Approximate signed distance to a rotated ellipse. */
function ellipse(px: number, py: number, cx: number, cy: number, rx: number, ry: number, a: number) {
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const dx = px - cx;
  const dy = py - cy;
  const u = dx * cos + dy * sin;
  const v = -dx * sin + dy * cos;
  return (Math.hypot(u / rx, v / ry) - 1) * Math.min(rx, ry);
}

const SPINE: [number, number, number][] = [
  [-16, 1.5, 1.7],
  [-11, 1.2, 3],
  [-5, 0.6, 5.7],
  [1, 0, 7.4],
  [7, -0.6, 6.6],
  [11, -2.6, 5.8],
];

const SPOTS: [number, number, number][] = [
  [-7, -1.5, 1.3],
  [-2.5, -3.5, 1.7],
  [2.5, -2, 1.1],
  [4.5, -4.5, 1.4],
  [-3, 0.8, 0.9],
];

export interface Look {
  scarf?: boolean;
  crown?: boolean;
  coat?: Coat;
}

export function drawSeal(r: Raster, p: SealPose, look: Look = {}) {
  const coat = look.coat ?? coatFor("white", 0);
  const wave = (x: number) =>
    Math.sin(p.phase + x * 0.17) * p.wiggle * Math.max(0, Math.min(1, (6 - x) / 20));

  const spine = SPINE.map(([x, y, rad]) => [x, y + wave(x), rad] as const);
  const tail = spine[0];
  const flutter = Math.sin(p.phase - 3.4) * 0.22;
  const flipA = 2.25 + Math.sin(p.phase * 0.9) * 0.3 + Math.sin(p.phase * 4) * 0.7 * p.clap;
  const flipX = 3 + Math.cos(flipA) * 5;
  const flipY = 3.8 + Math.sin(flipA) * 5;

  const facing = safeFacing(p.facing);
  const cos = Math.cos(p.angle);
  const sin = Math.sin(p.angle);
  const reach = Math.ceil(27 * p.scale);
  const x0 = Math.max(0, Math.floor(p.x - reach));
  const x1 = Math.min(r.w - 1, Math.ceil(p.x + reach));
  const y0 = Math.max(0, Math.floor(p.y - reach));
  const y1 = Math.min(r.h - 1, Math.ceil(p.y + reach));
  const rim = 1.05 / p.scale;

  for (let Y = y0; Y <= y1; Y++) {
    for (let X = x0; X <= x1; X++) {
      const u = (X - p.x) / (facing * p.scale);
      const v = (Y - p.y) / p.scale;
      const lx = u * cos + v * sin;
      const ly = -u * sin + v * cos;
      let color = 0;

      // far-side flipper
      const far = ellipse(lx, ly, flipX + 3.5, flipY - 0.5, 4.6, 2, flipA - 0.35);
      if (far <= 0) color = coat.shade;

      // hind flippers
      const hind = Math.min(
        ellipse(lx, ly, tail[0] - 3.3, tail[1] - 2.4, 5, 2, 0.55 + flutter),
        ellipse(lx, ly, tail[0] - 3.3, tail[1] + 2.4, 5, 2, -0.55 + flutter),
      );
      if (hind <= 0) color = hind > -rim ? coat.base : coat.spot;

      // body: chain of tapered capsules, plus head and snout
      let d = 1e9;
      let belly = 0;
      for (let i = 0; i < spine.length - 1; i++) {
        const a = spine[i];
        const b = spine[i + 1];
        const abx = b[0] - a[0];
        const aby = b[1] - a[1];
        const t = Math.max(0, Math.min(1, ((lx - a[0]) * abx + (ly - a[1]) * aby) / (abx * abx + aby * aby)));
        const rad = a[2] + (b[2] - a[2]) * t;
        const cy = a[1] + aby * t;
        const dist = Math.hypot(lx - a[0] - abx * t, ly - cy) - rad;
        if (dist < d) {
          d = dist;
          belly = (ly - cy) / rad;
        }
      }
      const head = Math.hypot(lx - 12.3, ly + 4) - 7.6;
      const snout = ellipse(lx, ly, 18.2, -1.4, 3.5, 3.1, 0);
      const hd = Math.min(head, snout);
      if (hd < d) {
        d = hd;
        belly = (ly + 3.4) / 7.6;
      }

      if (d <= 0) {
        if (d > -rim) color = belly > 0.3 ? coat.hi : coat.soft;
        else if (belly > 0.42) color = coat.soft;
        else {
          color = coat.base;
          for (const [sx, sy, sr] of SPOTS) {
            if (Math.hypot(lx - sx, ly - sy - wave(sx)) < sr) color = coat.spot;
          }
        }
        // muzzle patch
        if (ellipse(lx, ly, 18.4, -0.8, 3, 2.4, 0) < 0 && d <= -rim) color = coat.soft;
      }

      // near-side flipper, outlined so it reads against the body
      const near = ellipse(lx, ly, flipX, flipY, 6, 2.5, flipA);
      if (near <= 0) color = near > -rim ? coat.hi : coat.spot;
      else if (near <= rim && d < -rim) color = coat.shade;

      if (color) r.buf[Y * r.w + X] = color;
    }
  }

  if (look.scarf) drawScarf(r, p);
  drawFace(r, p, coat);
  if (look.crown) drawCrown(r, p);
}

/** Fills a patch given in seal space, solid at any size. */
function patch(r: Raster, p: SealPose, x0: number, x1: number, y0: number, y1: number, color: (x: number, y: number) => number) {
  const step = 0.4 / p.scale;
  for (let y = y0; y <= y1; y += step) {
    for (let x = x0; x <= x1; x += step) {
      const c = color(x, y);
      const at = sealPoint(p, x, y);
      if (c) r.px(at.x, at.y, c);
    }
  }
}

function drawScarf(r: Raster, p: SealPose) {
  patch(r, p, 3.4, 5.8, -7, 5, (x) => (x > 5 ? C.white : C.teal));
  patch(r, p, 4, 6.4, 5, 9, (_, y) => (y > 8 ? C.white : C.teal));
}

const CROWN_GOLD = rgb("#ffd23f");
const CROWN_LIGHT = rgb("#fff3a6");
const CROWN_SHADE = rgb("#d99a12");
const CROWN_OUTLINE = rgb("#6b3f0b");

type CrownPoint = readonly [number, number];

/** A classic three-point crown, filled in seal space so it follows its pose. */
const CROWN_SHAPE: CrownPoint[] = [
  [8.5, -11.1],
  [8.5, -16.7],
  [11.2, -13.3],
  [13.5, -18.1],
  [15.8, -13.3],
  [18.5, -16.7],
  [18.5, -11.1],
];

function insideCrown(x: number, y: number) {
  let inside = false;
  for (let i = 0, j = CROWN_SHAPE.length - 1; i < CROWN_SHAPE.length; j = i++) {
    const [xi, yi] = CROWN_SHAPE[i];
    const [xj, yj] = CROWN_SHAPE[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function drawCrown(r: Raster, p: SealPose) {
  const at = (lx: number, ly: number) => sealPoint(p, lx, ly - 0.9);
  // Sample finely enough that the crown stays solid when the seal grows.
  const step = 0.4 / p.scale;
  for (let ly = -17.4; ly <= -10; ly += step) {
    for (let lx = 8.2; lx <= 18.8; lx += step) {
      if (!insideCrown(lx, ly - 0.9)) continue;
      const point = at(lx, ly);
      r.px(point.x, point.y, ly > -11.6 ? CROWN_SHADE : CROWN_GOLD);
    }
  }

  // Dark silhouette and a band make the shape readable against the fur.
  for (let i = 0; i < CROWN_SHAPE.length; i++) {
    const a = sealPoint(p, ...CROWN_SHAPE[i]);
    const b = sealPoint(p, ...CROWN_SHAPE[(i + 1) % CROWN_SHAPE.length]);
    r.line(a.x, a.y, b.x, b.y, CROWN_OUTLINE);
  }
  const bandLeft = at(8.8, -11.5);
  const bandRight = at(18.2, -11.5);
  r.line(bandLeft.x, bandLeft.y, bandRight.x, bandRight.y, CROWN_OUTLINE);

  // Light catches the three points and the little jewels on the band.
  for (const [x, y] of [
    [8.9, -14.8],
    [13.5, -16.2],
    [18.1, -14.8],
  ] as CrownPoint[]) {
    const tip = at(x, y);
    const below = at(x, y + 1.5);
    r.line(tip.x, tip.y, below.x, below.y, CROWN_LIGHT);
  }
  for (const x of [10.7, 13.5, 16.3]) {
    const jewel = at(x, -10.9);
    r.px(jewel.x, jewel.y, CROWN_LIGHT);
    r.px(jewel.x, jewel.y + 1, CROWN_OUTLINE);
  }
}

function disc(r: Raster, cx: number, cy: number, radius: number, c: number) {
  const reach = Math.ceil(radius);
  for (let y = -reach; y <= reach; y++) {
    for (let x = -reach; x <= reach; x++) if (Math.hypot(x, y) <= radius) r.px(cx + x, cy + y, c);
  }
}

/** Every feature scales with the body, so the seal stays baby-faced at any size. */
function drawFace(r: Raster, p: SealPose, coat: Coat) {
  const dir = p.facing < 0 ? -1 : 1;
  const k = p.scale;
  const at = (lx: number, ly: number) => sealPoint(p, lx, ly);

  // eye
  const e = at(14.2, -5);
  const ex = Math.round(e.x);
  const ey = Math.round(e.y);
  if (p.eyes === "open") {
    const radius = Math.max(1.5, 2.5 * k);
    disc(r, ex, ey, radius, C.ink);
    const shine = Math.max(1, Math.round(k * 1.1));
    const off = Math.max(1, Math.round(radius * 0.5));
    for (let y = 0; y < shine; y++) {
      for (let x = 0; x < shine; x++) r.px(ex + dir * (off - x), ey - off + y, C.white);
    }
    if (radius > 2.6) r.px(ex - dir * off, ey + off, C.light);
  } else {
    // a curved lid: up when happy, down when asleep
    const half = Math.max(2, Math.round(2.4 * k));
    const bend = p.eyes === "happy" ? 1 : -1;
    for (let x = -half; x <= half; x++) {
      const y = ey + bend * Math.round(((x * x) / (half * half) - 0.5) * 1.9 * k);
      r.px(ex + x, y, C.ink);
      if (k > 1.25) r.px(ex + x, y + 1, C.ink);
    }
  }

  // button nose
  const n = at(19.9, -2.6);
  disc(r, Math.round(n.x), Math.round(n.y), Math.max(1, 1.05 * k), C.ink);

  // little smile
  const smile = [at(20, -0.6), at(18.8, 0.5), at(17.2, 0.3), at(16.4, -0.7)];
  for (let i = 0; i < 3; i++) r.line(smile[i].x, smile[i].y, smile[i + 1].x, smile[i + 1].y, coat.shade);
  if (p.mouthOpen) {
    const m = at(18.5, 1.3);
    disc(r, Math.round(m.x), Math.round(m.y), Math.max(1, 1.2 * k), C.ink);
  }

}
