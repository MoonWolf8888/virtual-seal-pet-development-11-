import { GARDEN_PLANTS, PLANT_GROW_DAYS, plantSproutDay } from "./leveling";
import { rgb, type Raster } from "./raster";

type Kind = "kelp" | "grass" | "coral" | "anemone" | "fern" | "bulb";

interface Plant {
  /** Distance from the middle of the tank, so plants stay put as it resizes. */
  offset: number;
  kind: Kind;
  height: number;
  /** Garden day on which this plant sprouts. */
  sprout: number;
  phase: number;
  alt: boolean;
}

const P = {
  sand: rgb("#7d6e52"),
  sandLight: rgb("#b4a174"),
  pebble: rgb("#7a7894"),
  leaf: rgb("#3fdc8c"),
  leafDark: rgb("#1f9a64"),
  leafLight: rgb("#a6f7c8"),
  kelp: rgb("#2fcf9f"),
  kelpLight: rgb("#8ff3d2"),
  coral: rgb("#ff6fa8"),
  coralLight: rgb("#ffc2da"),
  coralAlt: rgb("#ff9d5c"),
  coralAltLight: rgb("#ffd5ae"),
  anemone: rgb("#b48cff"),
  anemoneAlt: rgb("#ff8ad8"),
  anemoneTip: rgb("#ffe0ff"),
  stem: rgb("#3fbf9a"),
  bulb: rgb("#ffe27a"),
  bulbAlt: rgb("#8ff7ff"),
  bulbCore: rgb("#fffbe0"),
};

function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const KINDS: Kind[] = ["kelp", "grass", "coral", "anemone", "fern", "bulb", "grass", "fern"];
const HEIGHTS: Record<Kind, [number, number]> = {
  kelp: [24, 36],
  grass: [7, 12],
  coral: [10, 16],
  anemone: [8, 12],
  fern: [13, 21],
  bulb: [12, 19],
};

/** The same garden every time: evenly spread along the floor, sprouting in a shuffled order. */
const PLANTS: Plant[] = (() => {
  const random = seeded(365);
  const order = Array.from({ length: GARDEN_PLANTS }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order.map((rank, i) => {
    const kind = KINDS[Math.floor(random() * KINDS.length)];
    const [low, high] = HEIGHTS[kind];
    return {
      offset: Math.round(-122 + (244 * i) / (GARDEN_PLANTS - 1) + (random() - 0.5) * 3),
      kind,
      height: Math.round(low + random() * (high - low)),
      sprout: plantSproutDay(rank),
      phase: random() * Math.PI * 2,
      alt: random() < 0.5,
    };
  });
})();

const growthOf = (plant: Plant, days: number) => Math.max(0, Math.min(1, (days - plant.sprout + 1) / PLANT_GROW_DAYS));

/** Tops of fully grown plants, where little bubbles can rise from. */
export function plantTops(days: number, w: number, h: number): { x: number; y: number }[] {
  return PLANTS.filter((p) => growthOf(p, days) >= 1)
    .map((p) => ({ x: w / 2 + p.offset, y: h - 2 - p.height }))
    .filter((p) => p.x > 4 && p.x < w - 4);
}

export function drawGarden(r: Raster, days: number, time: number) {
  if (days <= 0) return;
  const floor = r.h - 1;
  const visible: [Plant, number, number][] = [];
  for (const plant of PLANTS) {
    const growth = growthOf(plant, days);
    const x = Math.round(r.w / 2 + plant.offset);
    if (growth > 0 && x > 2 && x < r.w - 3) visible.push([plant, x, growth]);
  }

  // A mound of sand under every plant: together they become the seabed.
  for (const [plant, x, growth] of visible) {
    const spread = 2 + Math.round(growth * 2);
    for (let dx = -spread - 1; dx <= spread + 1; dx++) r.px(x + dx, floor, P.sand);
    for (let dx = -spread + 1; dx <= spread - 1; dx++) r.px(x + dx, floor - 1, P.sandLight);
    if (plant.alt) r.px(x + spread, floor - 1, P.pebble);
  }

  for (const [plant, x, growth] of visible) {
    const height = Math.max(2, Math.round(plant.height * growth));
    const base = floor - 2;
    switch (plant.kind) {
      case "kelp":
        kelp(r, x, base, height, time, plant);
        break;
      case "grass":
        grass(r, x, base, height, time, plant);
        break;
      case "coral":
        coral(r, x, base, height, time, plant);
        break;
      case "anemone":
        anemone(r, x, base, height, time, plant, growth);
        break;
      case "fern":
        fern(r, x, base, height, time, plant);
        break;
      case "bulb":
        bulb(r, x, base, height, time, plant, growth);
        break;
    }
  }
}

/** Sideways drift that grows towards the tip, like plants in a current. */
const sway = (time: number, plant: Plant, i: number, height: number, amount: number) =>
  Math.sin(time * 1.3 + plant.phase - i * 0.25) * amount * (i / Math.max(1, height));

function kelp(r: Raster, x: number, base: number, height: number, time: number, plant: Plant) {
  for (let i = 0; i < height; i++) {
    const sx = x + sway(time, plant, i, height, 2.6);
    r.px(sx, base - i, P.kelp);
    if (i < height - 2) r.px(sx + 1, base - i, P.kelpLight);
    if (i > 3 && i % 4 === 0) {
      const side = (i / 4) % 2 ? 1 : -1;
      r.px(sx + side * 2, base - i, P.leaf);
      r.px(sx + side * 3, base - i - 1, P.leaf);
      r.px(sx + side * 2, base - i + 1, P.leafDark);
    }
  }
}

function grass(r: Raster, x: number, base: number, height: number, time: number, plant: Plant) {
  for (let blade = 0; blade < 4; blade++) {
    const lean = (blade - 1.5) * 0.8;
    const bladeHeight = Math.max(2, Math.round(height * (0.6 + 0.4 * (((blade * 7 + (plant.alt ? 3 : 0)) % 4) / 3))));
    for (let i = 0; i < bladeHeight; i++) {
      const k = i / bladeHeight;
      const sx = x + lean * k * 3 + sway(time, plant, i + blade, bladeHeight, 1.6);
      r.px(sx, base - i, k > 0.7 ? P.leafLight : blade % 2 ? P.leaf : P.leafDark);
    }
  }
}

function coral(r: Raster, x: number, base: number, height: number, time: number, plant: Plant) {
  const color = plant.alt ? P.coralAlt : P.coral;
  const light = plant.alt ? P.coralAltLight : P.coralLight;
  const trunk = Math.max(1, Math.round(height * 0.4));
  for (let i = 0; i < trunk; i++) {
    r.px(x, base - i, color);
    r.px(x + 1, base - i, color);
  }
  const wobble = Math.sin(time * 0.8 + plant.phase) * 0.4;
  const branches: [dir: number, start: number, length: number][] = [
    [-1, trunk * 0.5, height * 0.55],
    [0, trunk, height - trunk],
    [1, trunk * 0.8, height * 0.6],
  ];
  for (const [dir, start, length] of branches) {
    let bx = x + (dir > 0 ? 1 : 0);
    let by = base - Math.round(start);
    for (let j = 0; j < Math.round(length); j++) {
      if (dir !== 0 && j < length * 0.45) bx += dir * 0.7;
      bx += wobble * 0.05;
      by -= 1;
      r.px(bx, by, j >= Math.round(length) - 2 ? light : color);
    }
  }
}

function anemone(r: Raster, x: number, base: number, height: number, time: number, plant: Plant, growth: number) {
  const color = plant.alt ? P.anemoneAlt : P.anemone;
  const stem = Math.max(1, Math.round(height * 0.4));
  for (let i = 0; i < stem; i++) {
    r.px(x, base - i, color);
    r.px(x + 1, base - i, color);
  }
  const top = base - stem;
  const length = Math.max(1, Math.round(height * 0.6));
  for (let t = 0; t < 5; t++) {
    const angle = -1.1 + t * 0.55;
    for (let j = 1; j <= length; j++) {
      const a = angle + Math.sin(time * 2.2 + plant.phase + j * 0.6 + t) * 0.22;
      r.px(x + 0.5 + Math.sin(a) * j, top - Math.cos(a) * j, j === length && growth >= 1 ? P.anemoneTip : color);
    }
  }
}

function fern(r: Raster, x: number, base: number, height: number, time: number, plant: Plant) {
  for (let i = 0; i < height; i++) {
    const sx = x + sway(time, plant, i, height, 1.8);
    r.px(sx, base - i, P.leafDark);
    if (i > 1 && i % 3 === 0) {
      const reach = Math.max(1, Math.round((1 - i / height) * 4) + 1);
      for (let j = 1; j <= reach; j++) {
        const lift = Math.floor(j / 2);
        r.px(sx - j, base - i - lift, P.leaf);
        r.px(sx + j, base - i - lift, P.leaf);
      }
    }
  }
  r.px(x + sway(time, plant, height, height, 1.8), base - height, P.leafLight);
}

function bulb(r: Raster, x: number, base: number, height: number, time: number, plant: Plant, growth: number) {
  let tipX = x;
  for (let i = 0; i < height; i++) {
    tipX = x + Math.sin(i * 0.25 + plant.phase) * 1.2 + sway(time, plant, i, height, 1.5);
    r.px(tipX, base - i, P.stem);
  }
  if (growth < 0.5) return;
  const radius = growth >= 0.85 ? 2 : 1;
  const glow = Math.sin(time * 2 + plant.phase) > 0.2;
  const color = plant.alt ? P.bulbAlt : P.bulb;
  const cy = base - height - radius + 1;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx * dx + dy * dy > radius * radius + 0.5) continue;
      r.px(tipX + dx, cy + dy, dx === 0 && dy === 0 && glow ? P.bulbCore : color);
    }
  }
}
