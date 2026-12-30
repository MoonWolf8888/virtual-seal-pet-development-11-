import { coatFor, type Coat } from "./coats";
import { C, Raster, rgb } from "./raster";
import { drawSeal, sealPoint, type Look, type SealPose } from "./seal";
import type { SpeciesId } from "./species";

export interface AnimalPose extends SealPose {
  /** Current high-level animation state for species-specific flourishes. */
  anim?: "idle" | "move" | "sleep" | "play";
  /** How far through a barrel roll it is, already included in `angle`. */
  spin?: number;
  /** 0..1 while the pet is curiously watching the cursor. */
  curious?: number;
  /** Standing on the ground instead of swimming. */
  ground?: boolean;
}

/** How far below its centre each land animal's feet are, in sprite units. */
export const FOOT_DEPTH: Partial<Record<SpeciesId, number>> = { bunny: 8.4, penguin: 10.6, swan: 12.4, duckling: 9.8 };

/** Where the mouth is, in sprite units ahead of the centre. Rays and jellies face you. */
export const MOUTH_REACH: Partial<Record<SpeciesId, number>> = { jellyfish: 4, manta: 3 };

/** Tilts less than other animals, but still does full barrel rolls. */
function steady(p: AnimalPose, amount: number): AnimalPose {
  const spin = p.spin ?? 0;
  return { ...p, angle: (p.angle + spin) * amount - spin };
}

interface Palette {
  base: number;
  soft: number;
  hi: number;
  accent: number;
  accentHi: number;
  outline: number;
}

const PALETTES: Record<Exclude<SpeciesId, "mochi" | "seal">, Palette> = {
  bunny: {
    base: rgb("#fce7f3"),
    soft: rgb("#ffffff"),
    hi: rgb("#ffffff"),
    accent: rgb("#f9a8d4"),
    accentHi: rgb("#fbcfe8"),
    outline: rgb("#7c4d6b"),
  },
  axolotl: {
    base: rgb("#ffb7d5"),
    soft: rgb("#ffe4f0"),
    hi: rgb("#fff5f9"),
    accent: rgb("#fb7185"),
    accentHi: rgb("#fda4af"),
    outline: rgb("#882d56"),
  },
  jellyfish: {
    base: rgb("#d8b4fe"),
    soft: rgb("#f3e8ff"),
    hi: rgb("#ffffff"),
    accent: rgb("#a5f3fc"),
    accentHi: rgb("#fbcfe8"),
    outline: rgb("#5b348a"),
  },
  manta: {
    base: rgb("#7f8df0"),
    soft: rgb("#ffffff"),
    hi: rgb("#a9b5ff"),
    accent: rgb("#c3cbff"),
    accentHi: rgb("#e6e9ff"),
    outline: rgb("#2f3278"),
  },
  penguin: {
    base: rgb("#7aa2d4"),
    soft: rgb("#ffffff"),
    hi: rgb("#f8fafc"),
    accent: rgb("#ffb347"),
    accentHi: rgb("#fde68a"),
    outline: rgb("#233858"),
  },
  swan: {
    base: rgb("#f8fafc"),
    soft: rgb("#e2e8f0"),
    hi: rgb("#ffffff"),
    accent: rgb("#fb923c"),
    accentHi: rgb("#fed7aa"),
    outline: rgb("#52637a"),
  },
  otter: {
    base: rgb("#d4a373"),
    soft: rgb("#faedcd"),
    hi: rgb("#fffdf5"),
    accent: rgb("#f4a261"),
    accentHi: rgb("#fbcfe8"),
    outline: rgb("#633d22"),
  },
  duckling: {
    base: rgb("#fde047"),
    soft: rgb("#fef08a"),
    hi: rgb("#fefce8"),
    accent: rgb("#fb923c"),
    accentHi: rgb("#fdba74"),
    outline: rgb("#854d0e"),
  },
  whale: {
    base: rgb("#7dd3fc"),
    soft: rgb("#ede9fe"),
    hi: rgb("#f0f9ff"),
    accent: rgb("#bae6fd"),
    accentHi: rgb("#ffffff"),
    outline: rgb("#1e4e79"),
  },
};

const PUBLIC_SEAL_COAT: Coat = {
  base: rgb("#a8dadc"),
  soft: rgb("#e6f7f8"),
  hi: rgb("#ffffff"),
  spot: rgb("#76b6c4"),
  shade: rgb("#457b9d"),
};

function safeFacing(f: number) {
  return Math.abs(f) < 0.3 ? (f < 0 ? -0.3 : 0.3) : f;
}

function ellipse(px: number, py: number, cx: number, cy: number, rx: number, ry: number, a = 0) {
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const dx = px - cx;
  const dy = py - cy;
  const u = dx * cos + dy * sin;
  const v = -dx * sin + dy * cos;
  return (Math.hypot(u / rx, v / ry) - 1) * Math.min(rx, ry);
}

function capsule(px: number, py: number, ax: number, ay: number, bx: number, by: number, ra: number, rb = ra) {
  const abx = bx - ax;
  const aby = by - ay;
  const len2 = abx * abx + aby * aby || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / len2));
  const rad = ra + (rb - ra) * t;
  return Math.hypot(px - (ax + abx * t), py - (ay + aby * t)) - rad;
}

function disc(r: Raster, cx: number, cy: number, radius: number, c: number) {
  const reach = Math.ceil(radius);
  for (let y = -reach; y <= reach; y++) {
    for (let x = -reach; x <= reach; x++) {
      if (Math.hypot(x, y) <= radius) r.px(cx + x, cy + y, c);
    }
  }
}

function drawEye(r: Raster, p: AnimalPose, lx: number, ly: number, sizeMul = 1) {
  const dir = p.facing < 0 ? -1 : 1;
  const k = p.scale * sizeMul * (1 + (p.curious ?? 0) * 0.22);
  const pt = sealPoint(p, lx, ly);
  const ex = Math.round(pt.x);
  const ey = Math.round(pt.y);

  if (p.eyes === "open") {
    // below 2.3 pixels a disc turns into a star, so tiny eyes become a neat square instead
    const radius = k < 0.56 ? 1.5 : Math.max(2.3, 2.45 * k);
    disc(r, ex, ey, radius, C.ink);
    const shine = Math.max(1, Math.round(k * 1.05));
    const off = Math.max(1, Math.floor(radius * 0.52));
    for (let y = 0; y < shine; y++) {
      for (let x = 0; x < shine; x++) {
        r.px(ex + dir * (off - x), ey - off + y, C.white);
      }
    }
  } else {
    const half = Math.max(2, Math.round(2.2 * k));
    const bend = p.eyes === "happy" ? 1 : -1;
    for (let x = -half; x <= half; x++) {
      const y = ey + bend * Math.round(((x * x) / (half * half) - 0.5) * 1.8 * k);
      r.px(ex + x, y, C.ink);
      if (k > 1.25) r.px(ex + x, y + 1, C.ink);
    }
  }
}

function drawSmile(r: Raster, p: AnimalPose, lx: number, ly: number, c: number, open = false) {
  const pts = [
    sealPoint(p, lx + 1.4, ly - 0.5),
    sealPoint(p, lx + 0.5, ly + 0.4),
    sealPoint(p, lx - 0.7, ly + 0.3),
    sealPoint(p, lx - 1.4, ly - 0.4),
  ];
  for (let i = 0; i < 3; i++) r.line(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, c);
  if (open) {
    const m = sealPoint(p, lx, ly + 1.0);
    disc(r, Math.round(m.x), Math.round(m.y), Math.max(1, 1.1 * p.scale), C.ink);
  }
}

function drawMiniCrown(r: Raster, p: AnimalPose, topLx: number, topLy: number) {
  const gold = rgb("#ffd23f");
  const hi = rgb("#fff3a6");
  const outline = rgb("#6b3f0b");
  const step = 0.45 / p.scale;
  for (let y = 0; y <= 4.2; y += step) {
    for (let x = -3.8; x <= 3.8; x += step) {
      const peakH = Math.abs(x) < 1.2 ? 4.2 - Math.abs(x) * 1.6 : Math.abs(x) > 2.0 ? 3.5 - Math.abs(Math.abs(x) - 3.0) * 1.8 : 1.8;
      if (y <= peakH) {
        const pt = sealPoint(p, topLx + x, topLy - y);
        r.px(pt.x, pt.y, y < 1.0 ? outline : y > peakH - 0.8 ? hi : gold);
      }
    }
  }
}

function rasterField(
  r: Raster,
  p: AnimalPose,
  reachUnits: number,
  sample: (lx: number, ly: number, rim: number) => number,
) {
  const facing = safeFacing(p.facing);
  const cos = Math.cos(p.angle);
  const sin = Math.sin(p.angle);
  const reach = Math.ceil(reachUnits * p.scale);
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
      const c = sample(lx, ly, rim);
      if (c) r.buf[Y * r.w + X] = c;
    }
  }
}

function paletteWithCoat(pal: Palette, coat?: Coat): Palette {
  if (!coat) return pal;
  return {
    ...pal,
    base: coat.base,
    soft: coat.soft,
    hi: coat.hi,
    outline: coat.shade,
  };
}

/** Main entry point to render any of the 11 species onto a Raster buffer. */
export function drawAnimal(r: Raster, species: SpeciesId, pose: AnimalPose, look: Look = {}) {
  // A curious pet tilts its head to the side.
  const p: AnimalPose =
    (pose.curious ?? 0) > 0.05
      ? { ...pose, angle: pose.angle + Math.sin(pose.phase * 7.2) * 0.085 * (pose.curious ?? 0) }
      : pose;
  if (species === "mochi") {
    drawSeal(r, p, { ...look, coat: look.coat ?? coatFor("white", 0) });
    return;
  }
  if (species === "seal") {
    drawSeal(r, p, { ...look, coat: look.coat ?? PUBLIC_SEAL_COAT });
    return;
  }

  switch (species) {
    case "bunny":
      drawBunny(r, p, look);
      break;
    case "axolotl":
      drawAxolotl(r, p, look);
      break;
    case "jellyfish":
      drawJellyfish(r, p, look);
      break;
    case "manta":
      drawManta(r, p, look);
      break;
    case "penguin":
      if (p.ground) drawStandingPenguin(r, p, look);
      else drawPenguin(r, p, look);
      break;
    case "swan":
      drawSwan(r, p, look);
      break;
    case "otter":
      drawOtter(r, p, look);
      break;
    case "duckling":
      drawDuckling(r, p, look);
      break;
    case "whale":
      drawWhale(r, p, look);
      break;
  }
}

/* ---------- 1. BUNNY ---------- */
function drawBunny(r: Raster, p: AnimalPose, look: Look) {
  const pal = paletteWithCoat(PALETTES.bunny, look.coat);
  const sleep = p.eyes === "closed" && p.wiggle < 1.2;
  const still = sleep || (p.ground && p.anim !== "move");
  const hop = Math.sin(p.phase * 1.2) * (still ? 0.3 : 1.8);
  const earTilt = sleep ? -0.85 : -0.35 + Math.sin(p.phase * 1.1) * 0.18 + p.clap * 0.25;

  rasterField(r, p, 24, (lx, ly, rim) => {
    let color = 0;
    // back ear
    const earBack = ellipse(lx, ly, 6.2, -10.2, 2.3, 6.2, earTilt - 0.2);
    if (earBack <= 0) color = earBack > -rim ? pal.outline : pal.accent;

    // fluffy cotton tail
    const tail = Math.hypot(lx + 11.2, ly - 0.8 - hop * 0.2) - 3.6;
    if (tail <= 0) color = tail > -rim ? pal.outline : pal.hi;

    // hind kicking paw & front paw
    const hindPaw = ellipse(lx, ly, -6.2 - hop * 0.6, 6.4 + hop * 0.4, 3.8, 2.1, 0.35);
    const frontPaw = ellipse(lx, ly, 5.5 + hop * 0.4, 5.8 - hop * 0.3, 3.1, 1.9, -0.3);

    // plump body & baby head
    const body = ellipse(lx, ly, -1.5, 1.4, 9.2, 6.8, -0.08);
    const head = Math.hypot(lx - 8.8, ly + 2.6) - 6.6;
    const snout = ellipse(lx, ly, 13.4, -1.2, 3.2, 2.7, 0);
    const d = Math.min(body, head, snout, hindPaw, frontPaw);

    if (d <= 0) {
      if (d > -rim) color = pal.outline;
      else if (ly > 2.6 || Math.hypot(lx - 12.8, ly + 0.6) < 2.6) color = pal.soft;
      else color = pal.base;
    }

    // near ear with pink inner
    const earFront = ellipse(lx, ly, 7.8, -10.8, 2.6, 6.6, earTilt);
    if (earFront <= 0) {
      if (earFront > -rim) color = pal.outline;
      else if (ellipse(lx, ly, 7.9, -10.5, 1.2, 4.4, earTilt) <= 0) color = pal.accent;
      else color = pal.base;
    }
    return color;
  });

  drawEye(r, p, 11.2, -3.6, 0.95);
  const nose = sealPoint(p, 15.6, -2.0);
  disc(r, Math.round(nose.x), Math.round(nose.y), Math.max(1, 0.95 * p.scale), pal.accent);
  drawSmile(r, p, 13.8, 0.2, pal.outline, p.mouthOpen);
  if (look.crown) drawMiniCrown(r, p, 10.2, -9.2);
}

/* ---------- 2. AXOLOTL ---------- */
function drawAxolotl(r: Raster, p: AnimalPose, look: Look) {
  const pal = paletteWithCoat(PALETTES.axolotl, look.coat);
  const wave = (x: number) => Math.sin(p.phase + x * 0.22) * p.wiggle * 0.75 * Math.max(0, (9 - x) / 24);
  const gillFlutter = Math.sin(p.phase * 1.8) * 0.6;

  rasterField(r, p, 26, (lx, ly, rim) => {
    let color = 0;
    const wy = ly - wave(lx);

    // translucent frilly tail fin
    if (lx < 2 && lx > -20) {
      const finR = Math.max(0, (1 - Math.abs(lx + 9) / 11) * 5.2);
      const finD = Math.abs(wy - 0.6) - finR;
      if (finD <= 0) color = finD > -rim * 0.9 ? pal.accent : pal.accentHi;
    }

    // stubby legs
    const leg1 = capsule(lx, wy, 2.5, 3.8, 1.2, 7.2 + Math.sin(p.phase) * 0.9, 1.5);
    const leg2 = capsule(lx, wy, -5.2, 3.6, -6.8, 7.0 - Math.sin(p.phase) * 0.9, 1.5);

    // smooth salamander body + wide cute head
    const spine = capsule(lx, wy, -15, 0.8, 7, -0.4, 2.0, 5.4);
    const head = ellipse(lx, ly, 10.8, -1.6, 6.8, 5.8, 0);
    const d = Math.min(spine, head, leg1, leg2);

    if (d <= 0) {
      if (d > -rim) color = pal.outline;
      else if (wy > 1.8) color = pal.soft;
      else color = pal.base;
    }

    // 3 iconic feathery external gill stalks
    for (const [gx, gy, ga] of [
      [7.2, -6.6, -2.1],
      [6.2, -4.0, -2.5],
      [6.6, -1.2, -2.85],
    ]) {
      const bx = gx + Math.cos(ga) * 4.4;
      const by = gy + Math.sin(ga) * 4.4 + gillFlutter * 0.5;
      const g = capsule(lx, ly, gx, gy, bx, by, 1.25, 0.95);
      if (g <= 0) color = g > -rim * 0.8 ? pal.outline : pal.accent;
    }
    return color;
  });

  drawEye(r, p, 13.0, -3.2, 0.95);
  drawSmile(r, p, 14.8, 0.4, pal.outline, p.mouthOpen);
  if (look.crown) drawMiniCrown(r, p, 11.2, -7.6);
}

/* ---------- 4. JELLYFISH ---------- */
function drawJellyfish(r: Raster, p: AnimalPose, look: Look) {
  const pal = paletteWithCoat(PALETTES.jellyfish, look.coat);
  // Jellyfish stays mostly upright with a gentle tilt
  const gentlePose: AnimalPose = steady(p, 0.25);
  const pulse = Math.sin(p.phase * 1.4);
  const bellRx = 10.2 - pulse * 1.3;
  const bellRy = 8.4 + pulse * 1.1;

  rasterField(r, gentlePose, 24, (lx, ly, rim) => {
    let color = 0;

    // 5 flowing ribbon tentacles below the bell
    if (ly > 0.5 && ly < 16.5) {
      const anchors = [-6.2, -3.1, 0, 3.1, 6.2];
      for (let i = 0; i < anchors.length; i++) {
        const len = i % 2 === 0 ? 15.5 : 12.5;
        if (ly > len) continue;
        const sway = Math.sin(p.phase * 1.6 + ly * 0.35 + i * 1.2) * (1.4 + ly * 0.08);
        const dist = Math.abs(lx - (anchors[i] + sway));
        if (dist <= 0.95) {
          color = i % 2 === 0 ? pal.accent : pal.accentHi;
        }
      }
    }

    // rounded mushroom bell dome
    const dome = ellipse(lx, ly, 0, -2.5, bellRx, bellRy, 0);
    const cutBottom = ly - (1.8 + Math.sin(lx * 0.9 + p.phase) * 0.7);
    const bellD = Math.max(dome, cutBottom);

    if (bellD <= 0) {
      if (bellD > -rim) color = pal.outline;
      else if (ly > 0.4) color = pal.accent;
      else if (ellipse(lx, ly, -2.2, -5.8, 3.8, 2.2, -0.3) <= 0) color = pal.hi;
      else if (ly > -2.0) color = pal.soft;
      else color = pal.base;
    }
    return color;
  });

  drawEye(r, gentlePose, 3.2, -3.2, 0.88);
  drawEye(r, gentlePose, -2.6, -3.2, 0.82);
  drawSmile(r, gentlePose, 0.4, -1.0, pal.outline, p.mouthOpen);
  if (look.crown) drawMiniCrown(r, gentlePose, 0, -11.0);
}

/* ---------- 5. MANTA RAY ---------- */
/** Seen from the front, like the jellyfish: a wide pair of wings around a smiling white tummy. */
function drawManta(r: Raster, p: AnimalPose, look: Look) {
  const pal = paletteWithCoat(PALETTES.manta, look.coat);
  const asleep = p.eyes === "closed" && p.wiggle < 1.2;
  const side = p.facing < 0 ? -1 : 1;
  const calm = steady(p, 0.4);
  const front: AnimalPose = { ...calm, facing: 1, angle: calm.angle * side + p.facing * (asleep ? 0 : 0.17) };
  const beat = asleep ? 1.4 : 5 + p.clap * 1.5;
  const wing = (u: number) => Math.sin(p.phase * 1.15 - u * 1.1) * beat * u * u;
  const sway = Math.sin(p.phase * 0.9) * 1.6;

  rasterField(r, front, 27, (lx, ly, rim) => {
    let color = 0;
    const tail = Math.min(
      capsule(lx, ly, 0, 6, sway * 0.5, 13, 1.5, 0.9),
      capsule(lx, ly, sway * 0.5, 13, sway * 1.6, 20, 0.9, 0.55),
    );
    if (tail <= 0) color = pal.outline;

    // the two little scoops on its head
    const horn = capsule(Math.abs(lx), ly, 3.6, -4, 4.4, -9.2, 2, 1.35);
    if (horn <= 0) color = horn > -rim ? pal.outline : ly < -7.6 ? pal.accent : pal.base;

    // wings: a smooth kite whose tips trail behind the beat
    const u = Math.abs(lx) / 20;
    if (u <= 1) {
      const y = ly - wing(u);
      const top = -6.6 + 6.8 * u ** 1.5;
      const bottom = 0.9 + 7.4 * (1 - u) ** 1.45;
      const inside = Math.min(y - top, bottom - y);
      if (inside >= 0) {
        if (inside < rim * 1.05 || u > 0.97) color = pal.outline;
        else if (ellipse(lx, y, 0, 2.6, 8.2, 5) <= 0) {
          const gill = Math.abs(lx) > 3.4 && Math.abs(lx) < 6.2 && Math.abs((y - 3.4) % 1.9) < 0.75 && y > 3 && y < 6.4;
          color = gill ? pal.accent : pal.soft;
        } else if (y - top < rim * 2.1) color = pal.hi;
        else if (u > 0.78 || Math.hypot(Math.abs(lx) - 11.5, y + 0.4) < 1.1 || Math.hypot(Math.abs(lx) - 8.6, y + 2.6) < 0.8) color = pal.accent;
        else color = pal.base;
      }
    }
    return color;
  });

  drawEye(r, front, -5.8, -2.2, 0.78);
  drawEye(r, front, 5.8, -2.2, 0.78);
  const smile = [[-2.2, 0.4], [-1.1, 1.5], [1.1, 1.5], [2.2, 0.4]].map(([x, y]) => sealPoint(front, x, y));
  for (let i = 0; i < 3; i++) r.line(smile[i].x, smile[i].y, smile[i + 1].x, smile[i + 1].y, pal.outline);
  if (p.mouthOpen) {
    const m = sealPoint(front, 0, 2);
    disc(r, Math.round(m.x), Math.round(m.y), Math.max(1, 1.3 * p.scale), C.ink);
  }
  if (look.crown) drawMiniCrown(r, front, 0, -6.2);
}

/* ---------- 6. PENGUIN ---------- */
function drawPenguin(r: Raster, p: AnimalPose, look: Look) {
  const pal = paletteWithCoat(PALETTES.penguin, look.coat);
  const flap = Math.sin(p.phase * 2.2) * (p.eyes === "closed" ? 0.2 : 0.75 + p.clap * 0.5);

  rasterField(r, p, 24, (lx, ly, rim) => {
    let color = 0;

    // orange webbed feet kicking at the back
    const foot1 = ellipse(lx, ly, -11.5, 3.2 + Math.sin(p.phase * 2) * 1.1, 2.6, 1.5, 0.3);
    const foot2 = ellipse(lx, ly, -11.0, 0.8 - Math.sin(p.phase * 2) * 1.1, 2.4, 1.4, -0.2);
    if (Math.min(foot1, foot2) <= 0) color = Math.min(foot1, foot2) > -rim ? pal.outline : pal.accent;

    // apricot beak at the front
    const beak = ellipse(lx, ly, 16.2, -1.6, 2.9, 1.8, 0.08);
    if (beak <= 0) color = beak > -rim ? pal.outline : pal.accent;

    // chubby egg body + round baby head
    const body = ellipse(lx, ly, -1.2, 0.8, 9.8, 7.2, 0);
    const head = Math.hypot(lx - 9.2, ly + 2.2) - 6.6;
    const d = Math.min(body, head);

    if (d <= 0) {
      if (d > -rim) color = pal.outline;
      else {
        // snowy white belly and cute cheek mask
        const whiteBelly = ellipse(lx, ly, -0.2, 3.2, 7.6, 4.6, 0) <= 0;
        const whiteFace = Math.hypot(lx - 11.2, ly + 0.8) < 4.5;
        color = whiteBelly || whiteFace ? pal.soft : pal.base;
      }
    }

    // stubby side flipper
    const flipper = ellipse(lx, ly, 1.2, 2.6 + flap * 1.6, 5.4, 2.2, 0.4 + flap);
    if (flipper <= 0) color = flipper > -rim ? pal.outline : pal.base;
    return color;
  });

  drawEye(r, p, 11.8, -2.8, 0.92);
  if (look.crown) drawMiniCrown(r, p, 9.2, -8.8);
}

/** The same penguin upright, for waddling around on land. */
function drawStandingPenguin(r: Raster, p: AnimalPose, look: Look) {
  const pal = paletteWithCoat(PALETTES.penguin, look.coat);
  const step = p.anim === "move" ? Math.sin(p.phase * 2) * 1.3 : 0;
  const flap = p.clap > 0 ? 0.9 + Math.sin(p.phase * 5) * 0.4 : 0.15 + Math.abs(step) * 0.12;

  rasterField(r, p, 22, (lx, ly, rim) => {
    let color = 0;
    const feet = Math.min(
      ellipse(lx, ly, -1.6, 9.6 - Math.max(0, step), 2.8, 1.4),
      ellipse(lx, ly, 3.2, 9.6 + Math.min(0, step), 2.8, 1.4),
    );
    if (feet <= 0) color = feet > -rim ? pal.outline : pal.accent;

    const backWing = ellipse(lx, ly, 6.4 + flap * 1.5, 1.4 - flap * 1.4, 1.9, 4.4, -0.25 - flap);
    if (backWing <= 0) color = backWing > -rim ? pal.outline : pal.base;

    const d = Math.min(ellipse(lx, ly, 0.4, 2.2, 7, 7.6), Math.hypot(lx - 1, ly + 6.2) - 6.4);
    if (d <= 0) {
      const belly = ellipse(lx, ly, 2.2, 3.4, 4.9, 5.6) <= 0;
      const face = Math.min(Math.hypot(lx - 3.8, ly + 5.4) - 3.6, Math.hypot(lx - 1.4, ly + 4.6) - 2.8) <= 0;
      color = d > -rim ? pal.outline : belly || face ? pal.soft : pal.base;
    }

    const beak = ellipse(lx, ly, 7.4, -5, 2.5, 1.4, 0.1);
    if (beak <= 0) color = beak > -rim * 0.7 ? pal.outline : pal.accent;

    const wing = ellipse(lx, ly, -5.4 - flap * 1.5, 1.8 - flap * 1.4, 2.1, 4.8, 0.25 + flap);
    if (wing <= 0) color = wing > -rim ? pal.outline : pal.base;
    return color;
  });

  drawEye(r, p, 4, -6.6, 0.85);
  if (look.crown) drawMiniCrown(r, p, 1, -12);
}

/* ---------- 7. SWAN ---------- */
function drawSwan(r: Raster, p: AnimalPose, look: Look) {
  const pal = paletteWithCoat(PALETTES.swan, look.coat);
  // Swans glide gracefully near horizontal
  const serenePose: AnimalPose = steady(p, 0.35);
  const sleep = p.eyes === "closed" && p.wiggle < 1.2;
  const neckBob = Math.sin(p.phase * 1.2) * 0.6;
  const headX = sleep ? 4.5 : 10.4;
  const headY = sleep ? -4.2 : -8.6 + neckBob;

  rasterField(r, serenePose, 25, (lx, ly, rim) => {
    let color = 0;

    // legs, only when out of the water
    if (p.ground) {
      const step = p.anim === "move" ? Math.sin(p.phase * 2) * 1.6 : 0;
      const legs = Math.min(
        capsule(lx, ly, -3.5, 8, -3.5 + step, 11.4, 0.8),
        capsule(lx, ly, 0.5, 8, 0.5 - step, 11.4, 0.8),
        ellipse(lx, ly, -2.8 + step, 11.8, 2, 0.9),
        ellipse(lx, ly, 1.2 - step, 11.8, 2, 0.9),
      );
      if (legs <= 0) color = pal.accent;
    }

    // peach bill
    if (!sleep) {
      const bill = ellipse(lx, ly, headX + 5.0, headY + 0.8, 2.8, 1.5, 0.12);
      if (bill <= 0) color = bill > -rim ? pal.outline : pal.accent;
    }

    // buoyant feathered body + upturned tail plumes + curved S-neck + round head
    const body = ellipse(lx, ly, -2.5, 3.6, 10.2, 5.8, 0);
    const tailPlume = ellipse(lx, ly, -12.0, 0.6, 3.8, 2.4, -0.55);
    const neck1 = capsule(lx, ly, 4.8, 1.8, headX - 1.2, (1.8 + headY) * 0.5, 2.4, 2.1);
    const neck2 = capsule(lx, ly, headX - 1.2, (1.8 + headY) * 0.5, headX, headY, 2.1, 2.2);
    const head = Math.hypot(lx - headX, ly - headY) - 4.2;
    const d = Math.min(body, tailPlume, neck1, neck2, head);

    if (d <= 0) {
      if (d > -rim) color = pal.outline;
      else if (ly > 6.2) color = pal.soft;
      else color = pal.hi;
    }

    // layered scalloped wing in the middle of the body
    const wing = ellipse(lx, ly, -2.8, 2.6 + Math.sin(p.phase) * 0.4, 6.8, 3.6, -0.12);
    if (wing <= 0 && d <= -rim) {
      color = wing > -rim * 0.9 ? pal.soft : pal.base;
    }
    return color;
  });

  drawEye(r, serenePose, headX + 1.4, headY - 0.8, 0.8);
  if (look.crown) drawMiniCrown(r, serenePose, headX, headY - 4.2);
}

/* ---------- 8. OTTER ---------- */
function drawOtter(r: Raster, p: AnimalPose, look: Look) {
  const pal = paletteWithCoat(PALETTES.otter, look.coat);
  const wave = (x: number) => Math.sin(p.phase + x * 0.18) * p.wiggle * 0.65 * Math.max(0, (8 - x) / 22);

  rasterField(r, p, 26, (lx, ly, rim) => {
    let color = 0;
    const wy = ly - wave(lx);

    // fluffy rudder tail & hind paw
    const tail = capsule(lx, wy, -11, 1.0, -19.5, 2.2, 2.8, 1.4);
    const hindFoot = ellipse(lx, wy, -10.5, 5.2, 3.2, 1.8, 0.4);

    // cozy elongated otter body + round head + tiny ear
    const body = capsule(lx, wy, -11, 0.8, 6.5, -0.4, 5.2, 6.0);
    const head = Math.hypot(lx - 11.2, ly + 2.6) - 6.4;
    const ear = Math.hypot(lx - 8.2, ly + 8.0) - 2.2;
    const d = Math.min(tail, hindFoot, body, head, ear);

    if (d <= 0) {
      if (d > -rim) color = pal.outline;
      else {
        const creamChest = ellipse(lx, wy, 2.5, 3.4, 6.8, 3.2, 0) <= 0;
        const creamMuzzle = ellipse(lx, ly, 14.2, -1.2, 3.8, 3.2, 0) <= 0;
        color = creamChest || creamMuzzle ? pal.soft : pal.base;
      }
    }

    // cute little paw (and pastel shell when happy/clapping!)
    const pawY = 3.2 + Math.sin(p.phase * 2.5) * (0.6 + p.clap * 1.2);
    const paw = ellipse(lx, ly, 5.8, pawY, 3.2, 1.8, 0.3);
    if (paw <= 0) color = paw > -rim ? pal.outline : pal.base;

    if (p.clap > 0 || p.eyes === "happy") {
      const shell = Math.hypot(lx - 8.2, ly - 1.8) - 2.3;
      if (shell <= 0) color = shell > -rim * 0.8 ? pal.outline : pal.accentHi;
    }
    return color;
  });

  drawEye(r, p, 12.8, -3.8, 0.92);
  const nose = sealPoint(p, 16.8, -2.2);
  disc(r, Math.round(nose.x), Math.round(nose.y), Math.max(1, 1.05 * p.scale), pal.outline);
  drawSmile(r, p, 15.0, 0.1, pal.outline, p.mouthOpen);
  if (look.crown) drawMiniCrown(r, p, 11.2, -9.0);
}

/* ---------- 9. DUCKLING ---------- */
function drawDuckling(r: Raster, p: AnimalPose, look: Look) {
  const pal = paletteWithCoat(PALETTES.duckling, look.coat);
  const duckPose: AnimalPose = steady(p, 0.45);
  const kick = Math.sin(p.phase * 2.6) * (p.eyes === "closed" || (p.ground && p.anim !== "move") ? 0.2 : 2.0);

  rasterField(r, duckPose, 24, (lx, ly, rim) => {
    let color = 0;

    // paddling orange webbed feet underneath
    const footA = ellipse(lx, ly, -3.5 + kick, 8.6, 2.5, 1.4, 0.25);
    const footB = ellipse(lx, ly, 1.8 - kick, 8.6, 2.5, 1.4, -0.25);
    if (Math.min(footA, footB) <= 0) {
      color = Math.min(footA, footB) > -rim ? pal.outline : pal.accent;
    }

    // tangerine bill
    const bill = ellipse(lx, ly, 14.2, -3.6, 3.1, 1.9, 0.05);
    if (bill <= 0) color = bill > -rim ? pal.outline : pal.accent;

    // round fluffy body + perked tail + round baby head + top tuft
    const body = ellipse(lx, ly, -2.2, 2.4, 8.8, 6.2, 0);
    const tail = ellipse(lx, ly, -10.4, -0.4, 3.2, 2.2, -0.5);
    const head = Math.hypot(lx - 7.4, ly + 4.4) - 6.3;
    const tuft = ellipse(lx, ly, 6.2, -11.0, 1.6, 2.2, -0.4);
    const d = Math.min(body, tail, head, tuft);

    if (d <= 0) {
      if (d > -rim) color = pal.outline;
      else if (ly > 5.0) color = pal.soft;
      else if (ly < -7.5) color = pal.hi;
      else color = pal.base;
    }

    // cute little fluttering wing
    const wing = ellipse(lx, ly, -2.2, 2.2 + Math.sin(p.phase * 2.2) * (0.5 + p.clap), 4.8, 2.8, -0.15);
    if (wing <= 0 && d <= -rim) {
      color = wing > -rim * 0.85 ? pal.outline : pal.soft;
    }
    return color;
  });

  drawEye(r, duckPose, 9.6, -5.2, 0.92);
  if (look.crown) drawMiniCrown(r, duckPose, 7.4, -10.8);
}

/* ---------- 10. BABY WHALE ---------- */
function drawWhale(r: Raster, p: AnimalPose, look: Look) {
  const pal = paletteWithCoat(PALETTES.whale, look.coat);
  const flukeBeat = Math.sin(p.phase * 1.4) * 2.2;

  rasterField(r, p, 27, (lx, ly, rim) => {
    let color = 0;

    // horizontal tail flukes at the back
    const flukeA = ellipse(lx, ly, -17.5, -1.6 + flukeBeat, 4.2, 1.9, 0.45);
    const flukeB = ellipse(lx, ly, -17.5, 2.2 + flukeBeat, 4.2, 1.9, -0.45);
    if (Math.min(flukeA, flukeB) <= 0) {
      color = Math.min(flukeA, flukeB) > -rim ? pal.outline : pal.base;
    }

    // chubby round melon forehead + body + tapered tail stock
    const melon = ellipse(lx, ly, 4.2, -0.6, 12.2, 8.4, 0);
    const peduncle = capsule(lx, ly, -4, 0.4, -15.5, 0.4 + flukeBeat * 0.6, 5.8, 2.2);
    const d = Math.min(melon, peduncle);

    if (d <= 0) {
      if (d > -rim) color = pal.outline;
      else if (ly > 2.2 && lx > -8) {
        // grooved pastel-lilac whale belly
        const groove = Math.abs(Math.sin(ly * 1.5)) < 0.28 && lx > -2 && lx < 12;
        color = groove ? pal.accent : pal.soft;
      } else if (ellipse(lx, ly, 6.5, -6.2, 5.2, 2.0, -0.15) <= 0) {
        color = pal.hi;
      } else {
        color = pal.base;
      }
    }

    // cute side pectoral fin
    const fin = ellipse(lx, ly, 1.2, 6.2 + Math.sin(p.phase) * 0.8, 4.8, 2.2, 0.45);
    if (fin <= 0) color = fin > -rim ? pal.outline : pal.base;

    // adorable water spout puff when happy/clapping or periodically
    if (p.clap > 0 || Math.sin(p.phase * 0.35) > 0.78) {
      const s1 = capsule(lx, ly, 6.5, -9.2, 5.0, -14.2, 0.9, 1.3);
      const s2 = capsule(lx, ly, 6.5, -9.2, 8.4, -14.0, 0.9, 1.3);
      if (Math.min(s1, s2) <= 0) color = pal.accentHi;
    }
    return color;
  });

  drawEye(r, p, 10.6, -1.8, 0.95);
  drawSmile(r, p, 12.8, 2.0, pal.outline, p.mouthOpen);
  if (look.crown) drawMiniCrown(r, p, 6.5, -9.0);
}
