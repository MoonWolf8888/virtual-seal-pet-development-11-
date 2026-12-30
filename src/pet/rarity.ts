export type PublicRarity = "common" | "uncommon" | "rare" | "epic" | "legendary" | "mythical";
export type Rarity = PublicRarity | "exclusive";

export type RarityWeights = Record<PublicRarity, number>;

export const PUBLIC_RARITIES: PublicRarity[] = [
  "common",
  "uncommon",
  "rare",
  "epic",
  "legendary",
  "mythical",
];

export const DEFAULT_RARITY_WEIGHTS: RarityWeights = {
  common: 45,
  uncommon: 25,
  rare: 15,
  epic: 9,
  legendary: 5,
  mythical: 1,
};

export interface RarityMeta {
  id: Rarity;
  label: string;
  badgeClass: string;
  glowHex: string;
  eggTint: string;
  eggSpot: string;
}

export const RARITY_META: Record<Rarity, RarityMeta> = {
  common: {
    id: "common",
    label: "Common",
    badgeClass: "border-slate-300/35 bg-slate-400/15 text-slate-200",
    glowHex: "#cbd5e1",
    eggTint: "#f1f5f9",
    eggSpot: "#94a3b8",
  },
  uncommon: {
    id: "uncommon",
    label: "Uncommon",
    badgeClass: "border-emerald-300/40 bg-emerald-400/15 text-emerald-200",
    glowHex: "#6ee7b7",
    eggTint: "#d1fae5",
    eggSpot: "#34d399",
  },
  rare: {
    id: "rare",
    label: "Rare",
    badgeClass: "border-sky-300/45 bg-sky-400/15 text-sky-200",
    glowHex: "#7dd3fc",
    eggTint: "#e0f2fe",
    eggSpot: "#38bdf8",
  },
  epic: {
    id: "epic",
    label: "Epic",
    badgeClass: "border-purple-300/50 bg-purple-500/20 text-purple-200",
    glowHex: "#d8b4fe",
    eggTint: "#f3e8ff",
    eggSpot: "#c084fc",
  },
  legendary: {
    id: "legendary",
    label: "Legendary",
    badgeClass: "border-amber-300/55 bg-amber-400/20 text-amber-200",
    glowHex: "#fcd34d",
    eggTint: "#fef3c7",
    eggSpot: "#f59e0b",
  },
  mythical: {
    id: "mythical",
    label: "Mythical",
    badgeClass: "border-pink-300/60 bg-pink-500/25 text-pink-100",
    glowHex: "#f9a8d4",
    eggTint: "#fce7f3",
    eggSpot: "#f472b6",
  },
  exclusive: {
    id: "exclusive",
    label: "Dev Exclusive",
    badgeClass: "border-cyan-300/60 bg-cyan-500/20 text-cyan-100",
    glowHex: "#67e8f9",
    eggTint: "#cffafe",
    eggSpot: "#22d3ee",
  },
};

export function rarityTotal(weights: RarityWeights): number {
  let sum = 0;
  for (const r of PUBLIC_RARITIES) {
    const v = Number(weights[r]);
    if (Number.isFinite(v) && v > 0) sum += v;
  }
  return Math.round(sum * 100) / 100;
}

export function isRarityValid(weights: RarityWeights): boolean {
  return Math.abs(rarityTotal(weights) - 100) < 0.05;
}

export function sanitizeRarityWeights(input?: Partial<RarityWeights> | null): RarityWeights {
  if (!input) return { ...DEFAULT_RARITY_WEIGHTS };
  const next: RarityWeights = { ...DEFAULT_RARITY_WEIGHTS };
  for (const r of PUBLIC_RARITIES) {
    const v = Number(input[r]);
    if (Number.isFinite(v) && v >= 0) next[r] = v;
  }
  return rarityTotal(next) > 0 ? next : { ...DEFAULT_RARITY_WEIGHTS };
}

export function rollPublicRarity(weights: RarityWeights, rng = Math.random): PublicRarity {
  const safe = sanitizeRarityWeights(weights);
  const total = rarityTotal(safe);
  let roll = rng() * total;
  for (const r of PUBLIC_RARITIES) {
    roll -= safe[r];
    if (roll <= 0) return r;
  }
  return "common";
}
