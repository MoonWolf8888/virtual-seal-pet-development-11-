import { C, Raster, rgb } from "./raster";
import { RARITY_META, rollPublicRarity, type PublicRarity, type RarityWeights } from "./rarity";
import { pickPublicSpeciesForRarity, type PublicSpeciesId, type SpeciesRarityMap } from "./species";

export interface EggRecord {
  id: string;
  rarity: PublicRarity;
  species: PublicSpeciesId;
  createdAt: number;
  /** 0..100 hatching progress; persisted so interrupted hatches resume. */
  progress: number;
  stage: "incubating" | "cracking" | "revealed";
  hatchedPetId: string | null;
  source: "initial" | "admin";
}

export function makeUniqueId(prefix: string): string {
  const randPart = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${randPart}`;
}

/**
 * Generates a randomized public egg using current rarity weights and species assignments.
 * Never selects Mochi or any developer-exclusive species.
 */
export function createRandomPublicEgg(
  weights: RarityWeights,
  speciesMap: SpeciesRarityMap,
  source: "initial" | "admin" = "admin",
  forcedRarity?: PublicRarity,
  rng = Math.random,
): EggRecord {
  const rarity = forcedRarity ?? rollPublicRarity(weights, rng);
  const species = pickPublicSpeciesForRarity(rarity, speciesMap, rng);
  return {
    id: makeUniqueId("egg"),
    rarity,
    species,
    createdAt: Date.now(),
    progress: 0,
    stage: "incubating",
    hatchedPetId: null,
    source,
  };
}

/** Renders a cute pastel spotted pixel-art egg with wobble and progressive cracks. */
export function drawPixelEgg(
  r: Raster,
  cx: number,
  cy: number,
  scale: number,
  rarity: PublicRarity,
  progress: number,
  time: number,
) {
  const meta = RARITY_META[rarity];
  const baseCol = rgb(meta.eggTint);
  const spotCol = rgb(meta.eggSpot);
  const glowCol = rgb(meta.glowHex);
  const outlineCol = C.ink;

  // Wobble intensifies as the egg gets closer to hatching
  const wobbleAmp = progress < 20 ? 0.06 : progress < 65 ? 0.16 : 0.28;
  const angle = Math.sin(time * (progress < 50 ? 6 : 14)) * wobbleAmp;
  const bounceY = progress > 55 ? -Math.abs(Math.sin(time * 9)) * 2.5 * scale : 0;

  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const reach = Math.ceil(18 * scale);
  const ox = cx;
  const oy = cy + bounceY;

  const spots: [number, number, number][] = [
    [-3.5, -2.5, 2.2],
    [3.8, 1.2, 2.5],
    [-2.2, 4.8, 1.9],
    [2.2, -5.8, 1.6],
  ];

  const rim = 1.05 / scale;

  for (let Y = Math.max(0, Math.floor(oy - reach)); Y <= Math.min(r.h - 1, Math.ceil(oy + reach)); Y++) {
    for (let X = Math.max(0, Math.floor(ox - reach)); X <= Math.min(r.w - 1, Math.ceil(ox + reach)); X++) {
      const dx = (X - ox) / scale;
      const dy = (Y - oy) / scale;
      const lx = dx * cos + dy * sin;
      const ly = -dx * sin + dy * cos;

      // Egg shape: tapered top, rounder bottom
      const taper = 1 + ly * 0.028;
      const rx = 9.6 * taper;
      const ry = 12.2;
      const d = (Math.hypot(lx / rx, ly / ry) - 1) * Math.min(rx, ry);

      if (d <= 0) {
        let c = baseCol;
        if (d > -rim) {
          c = outlineCol;
        } else {
          // Highlight on upper-left
          if (Math.hypot(lx + 3.2, ly + 5.0) < 2.6) c = C.white;
          else {
            for (const [sx, sy, sr] of spots) {
              if (Math.hypot(lx - sx, ly - sy) < sr) {
                c = spotCol;
                break;
              }
            }
          }

          // Progressive crack zigzag across the middle of the shell
          if (progress >= 30) {
            const zig = Math.sin(lx * 1.35) * 1.4 - 0.5;
            const crackDist = Math.abs(ly - zig);
            if (crackDist < 0.75 && Math.abs(lx) < (progress >= 65 ? 8.8 : 5.2)) {
              c = progress >= 75 ? glowCol : outlineCol;
            }
          }
          if (progress >= 65) {
            const branch = Math.abs(lx - 1.5 - (ly + 1) * 0.45);
            if (branch < 0.65 && ly > -5 && ly < 2) {
              c = progress >= 85 ? C.white : outlineCol;
            }
          }
        }
        r.buf[Y * r.w + X] = c;
      }
    }
  }
}
