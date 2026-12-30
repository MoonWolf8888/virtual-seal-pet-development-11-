import type { PublicRarity } from "./rarity";

export type PublicSpeciesId =
  | "bunny"
  | "axolotl"
  | "seal"
  | "jellyfish"
  | "manta"
  | "penguin"
  | "swan"
  | "otter"
  | "duckling"
  | "whale";

export type SpeciesId = PublicSpeciesId | "mochi";

export type Locomotion =
  | "hop"
  | "undulate"
  | "glide"
  | "pulse"
  | "soar"
  | "dart"
  | "surface"
  | "backfloat"
  | "paddle"
  | "spout";

export type WaterHabitat = "classic" | "ocean" | "pond" | "dam";
export type LandHabitat = "meadow" | "field" | "ice";
/** Where a species lives. */
export type Habitat = WaterHabitat | LandHabitat;

export interface SpeciesDef {
  habitat: Habitat;
  id: SpeciesId;
  name: string;
  emoji: string;
  description: string;
  isExclusive: boolean;
  defaultRarity: PublicRarity | "exclusive";
  locomotion: Locomotion;
  /** Multiplier on base movement speed. */
  speedMul: number;
  /** Preferred vertical zone inside the aquarium (0 = top surface, 1 = seabed). */
  depthRange: [number, number];
  /** Frequency of idle bobbing. */
  bobSpeed: number;
  /** Amplitude of idle bobbing. */
  bobAmp: number;
  /** Sound style when chirping/playing. */
  voice: "bark" | "chirp" | "peep" | "plop";
  /** Starter name suggestions when hatched. */
  sampleNames: string[];
}

export const SPECIES_LIST: SpeciesDef[] = [
  {
    id: "bunny",
    habitat: "field",
    name: "Bunny",
    emoji: "🐰",
    description: "Bouncy pastel bunny with soft floppy ears, at home in a golden straw field.",
    isExclusive: false,
    defaultRarity: "common",
    locomotion: "hop",
    speedMul: 1.05,
    depthRange: [0.35, 0.85],
    bobSpeed: 2.8,
    bobAmp: 1.8,
    voice: "peep",
    sampleNames: ["Clover", "Bunbun", "Pip", "Daisy"],
  },
  {
    id: "axolotl",
    habitat: "pond",
    name: "Axolotl",
    emoji: "🦎",
    description: "Sakura-pink axolotl with feathery gills and a gentle wavy tail.",
    isExclusive: false,
    defaultRarity: "epic",
    locomotion: "undulate",
    speedMul: 0.92,
    depthRange: [0.5, 0.92],
    bobSpeed: 1.8,
    bobAmp: 1.1,
    voice: "chirp",
    sampleNames: ["Lottie", "Peaches", "Sakura", "Noodle"],
  },
  {
    id: "seal",
    habitat: "classic",
    name: "Seal",
    emoji: "🦭",
    description: "Playful pastel harbor seal who loves smooth glides and barrel rolls.",
    isExclusive: false,
    defaultRarity: "uncommon",
    locomotion: "glide",
    speedMul: 1.08,
    depthRange: [0.22, 0.85],
    bobSpeed: 2.0,
    bobAmp: 1.3,
    voice: "bark",
    sampleNames: ["Pebble", "Biscuit", "Harbor", "Puddle"],
  },
  {
    id: "jellyfish",
    habitat: "ocean",
    name: "Jellyfish",
    emoji: "🪼",
    description: "Dreamy lavender-aqua jelly that pulses gently with ribbon tentacles.",
    isExclusive: false,
    defaultRarity: "rare",
    locomotion: "pulse",
    speedMul: 0.76,
    depthRange: [0.2, 0.78],
    bobSpeed: 1.5,
    bobAmp: 2.4,
    voice: "plop",
    sampleNames: ["Jello", "Wisp", "Lumi", "Opal"],
  },
  {
    id: "manta",
    habitat: "ocean",
    name: "Manta Ray",
    emoji: "🌊",
    description: "Smiling pastel ray that glides through the reef on wide, sweeping wings.",
    isExclusive: false,
    defaultRarity: "legendary",
    locomotion: "soar",
    speedMul: 1.18,
    depthRange: [0.25, 0.75],
    bobSpeed: 1.4,
    bobAmp: 1.6,
    voice: "chirp",
    sampleNames: ["Zephyr", "Skye", "Glider", "Ray"],
  },
  {
    id: "penguin",
    habitat: "ice",
    name: "Penguin",
    emoji: "🐧",
    description: "Chubby baby penguin that waddles over the ice and belly-slides to its supper.",
    isExclusive: false,
    defaultRarity: "uncommon",
    locomotion: "dart",
    speedMul: 1.22,
    depthRange: [0.2, 0.86],
    bobSpeed: 2.6,
    bobAmp: 1.4,
    voice: "peep",
    sampleNames: ["Waddles", "Pingu", "Pippin", "Icey"],
  },
  {
    id: "swan",
    habitat: "meadow",
    name: "Swan",
    emoji: "🦢",
    description: "Serene pearl swan with a curved neck and soft ruffled wing plumes.",
    isExclusive: false,
    defaultRarity: "epic",
    locomotion: "surface",
    speedMul: 0.88,
    depthRange: [0.14, 0.52],
    bobSpeed: 1.6,
    bobAmp: 1.0,
    voice: "chirp",
    sampleNames: ["Odette", "Pearl", "Feather", "Cygnet"],
  },
  {
    id: "otter",
    habitat: "dam",
    name: "Otter",
    emoji: "🦦",
    description: "Cozy cocoa sea otter who floats on its back and claps its paws.",
    isExclusive: false,
    defaultRarity: "rare",
    locomotion: "backfloat",
    speedMul: 1.04,
    depthRange: [0.18, 0.76],
    bobSpeed: 2.2,
    bobAmp: 1.5,
    voice: "bark",
    sampleNames: ["Nutmeg", "Shells", "Maple", "Skipper"],
  },
  {
    id: "duckling",
    habitat: "meadow",
    name: "Duckling",
    emoji: "🐥",
    description: "Sunny buttercup duckling that waddles on grass and paddles on the pond.",
    isExclusive: false,
    defaultRarity: "common",
    locomotion: "paddle",
    speedMul: 1.0,
    depthRange: [0.14, 0.6],
    bobSpeed: 3.1,
    bobAmp: 1.5,
    voice: "peep",
    sampleNames: ["Sunny", "Quackers", "Butter", "Ducky"],
  },
  {
    id: "whale",
    habitat: "ocean",
    name: "Baby Whale",
    emoji: "🐳",
    description: "Gentle pastel baby whale who blows adorable little water spouts.",
    isExclusive: false,
    defaultRarity: "mythical",
    locomotion: "spout",
    speedMul: 0.82,
    depthRange: [0.28, 0.8],
    bobSpeed: 1.2,
    bobAmp: 1.4,
    voice: "plop",
    sampleNames: ["Bubbles", "Bluebell", "Starlight", "Baleen"],
  },
  {
    id: "mochi",
    habitat: "classic",
    name: "Mochi (Seal)",
    emoji: "🤍",
    description: "Developer-exclusive white baby seal. Never appears in public eggs.",
    isExclusive: true,
    defaultRarity: "exclusive",
    locomotion: "glide",
    speedMul: 1.08,
    depthRange: [0.22, 0.85],
    bobSpeed: 2.0,
    bobAmp: 1.3,
    voice: "bark",
    sampleNames: ["Mochi"],
  },
];

export const HABITATS: Record<Habitat, { name: string; emoji: string; food: string; land: boolean; stand: string }> = {
  classic: { name: "Aquarium", emoji: "🐠", food: "🐟", land: false, stand: "#c0dfde" },
  ocean: { name: "Ocean", emoji: "🐚", food: "🐟", land: false, stand: "#e6cc96" },
  pond: { name: "Lily Pond", emoji: "🍃", food: "🦐", land: false, stand: "#93b585" },
  dam: { name: "Forest Dam", emoji: "🌲", food: "🐟", land: false, stand: "#95694a" },
  ice: { name: "Icy Shore", emoji: "❄️", food: "🐟", land: true, stand: "#cfe6f4" },
  field: { name: "Straw Field", emoji: "🌾", food: "🥕", land: true, stand: "#cfa362" },
  meadow: { name: "Meadow", emoji: "🌿", food: "🫐", land: true, stand: "#d3a878" },
};

export const WATER_HABITATS: WaterHabitat[] = ["classic", "ocean", "pond", "dam"];
export const LAND_HABITATS: LandHabitat[] = ["ice", "field", "meadow"];
export const ALL_HABITATS: Habitat[] = [...WATER_HABITATS, ...LAND_HABITATS];

export const isLandHabitat = (h: Habitat): h is LandHabitat => HABITATS[h].land;

export const PUBLIC_SPECIES: SpeciesDef[] = SPECIES_LIST.filter((s) => !s.isExclusive);

export const PUBLIC_SPECIES_IDS: PublicSpeciesId[] = PUBLIC_SPECIES.map((s) => s.id as PublicSpeciesId);

export type SpeciesRarityMap = Record<PublicSpeciesId, PublicRarity>;

export const DEFAULT_SPECIES_RARITY: SpeciesRarityMap = {
  bunny: "common",
  duckling: "common",
  seal: "uncommon",
  penguin: "uncommon",
  otter: "rare",
  jellyfish: "rare",
  swan: "epic",
  axolotl: "epic",
  manta: "legendary",
  whale: "mythical",
};

export function getSpecies(id: string): SpeciesDef {
  return SPECIES_LIST.find((s) => s.id === id) ?? SPECIES_LIST[2]; // fallback to public seal
}

export function sanitizeSpeciesRarityMap(input?: Partial<SpeciesRarityMap> | null): SpeciesRarityMap {
  const next: SpeciesRarityMap = { ...DEFAULT_SPECIES_RARITY };
  if (!input) return next;
  for (const id of PUBLIC_SPECIES_IDS) {
    const val = input[id];
    if (
      val === "common" ||
      val === "uncommon" ||
      val === "rare" ||
      val === "epic" ||
      val === "legendary" ||
      val === "mythical"
    ) {
      next[id] = val;
    }
  }
  return next;
}

/**
 * Selects a public species eligible for `rarity`.
 * Guarantees `mochi` (and any exclusive species) is NEVER returned.
 */
export function pickPublicSpeciesForRarity(
  rarity: PublicRarity,
  map: SpeciesRarityMap,
  rng = Math.random,
): PublicSpeciesId {
  const matching = PUBLIC_SPECIES_IDS.filter((id) => map[id] === rarity);
  const pool = matching.length > 0 ? matching : PUBLIC_SPECIES_IDS;
  const idx = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
  return pool[idx];
}

export function pickStarterName(speciesId: SpeciesId, rng = Math.random): string {
  if (speciesId === "mochi") return "Mochi";
  const def = getSpecies(speciesId);
  const clean = def.sampleNames.map((n) => n.trim().replace(/^[0-9-]+/, "")).filter(Boolean);
  const list = clean.length ? clean : [def.name];
  return list[Math.floor(rng() * list.length)];
}
