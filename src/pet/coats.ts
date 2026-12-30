import { C, rgb } from "./raster";

export type CoatName = "white" | "ocean" | "gold" | "pink" | "disco";

export interface Coat {
  base: number;
  soft: number;
  hi: number;
  spot: number;
  shade: number;
}

// Neutral white fur with cool gray shading keeps the flippers and spots distinct.
const WHITE: Coat = { base: rgb("#f5f7fa"), soft: rgb("#e2e8ee"), hi: rgb("#ffffff"), spot: rgb("#b8c5d1"), shade: rgb("#8498aa") };
const OCEAN: Coat = { base: C.cyan, soft: C.light, hi: C.white, spot: C.blue, shade: C.mid };
const GOLD: Coat = { base: rgb("#ffc93c"), soft: rgb("#ffe59a"), hi: rgb("#fffbe8"), spot: rgb("#e8901c"), shade: rgb("#b3640f") };
const PINK: Coat = { base: rgb("#ff8fc8"), soft: rgb("#ffc4e1"), hi: rgb("#fff0f8"), spot: rgb("#e2559c"), shade: rgb("#b0367a") };

function hsl(h: number, s: number, l: number) {
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const v = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(v * 255).toString(16).padStart(2, "0");
  };
  return rgb(`#${f(0)}${f(8)}${f(4)}`);
}

export function coatFor(name: CoatName, time: number): Coat {
  if (name === "ocean") return OCEAN;
  if (name === "gold") return GOLD;
  if (name === "pink") return PINK;
  if (name === "disco") {
    const h = (time * 70) % 360;
    return {
      base: hsl(h, 0.95, 0.62),
      soft: hsl(h, 0.95, 0.8),
      hi: hsl(h, 0.9, 0.94),
      spot: hsl((h + 140) % 360, 0.85, 0.55),
      shade: hsl(h, 0.8, 0.42),
    };
  }
  return WHITE;
}
