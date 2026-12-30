import type { CoatName } from "./coats";
import { createRandomPublicEgg, makeUniqueId, type EggRecord } from "./egg";
import {
  expansionTierForLevel,
  levelFor,
  tankSize,
  tankSizeForExpansionTier,
  tankStepFor,
  type AbilityId,
} from "./leveling";
import {
  defaultMochiPersonality,
  freshExperience,
  generateRandomPersonality,
  sanitizeExperience,
  sanitizePersonality,
  type Personality,
  type PetExperience,
} from "./personality";
import {
  DEFAULT_RARITY_WEIGHTS,
  sanitizeRarityWeights,
  type Rarity,
  type RarityWeights,
} from "./rarity";
import {
  DEFAULT_SPECIES_RARITY,
  getSpecies,
  pickStarterName,
  sanitizeSpeciesRarityMap,
  type SpeciesId,
  type SpeciesRarityMap,
} from "./species";
import { readSave, writeSave, type SaveData } from "./storage";

export const SAVE_VERSION = 3;

export type SealSize = "tiny" | "normal" | "giant";
export type PetDisplayMode = "environment" | "roam";
export type AppMode = "dev" | "public";
export type Trick = "roll" | "bark" | "clap" | "bubbles" | "breathe" | "fishRain";

export interface PetRecord {
  id: string;
  name: string;
  species: SpeciesId;
  rarity: Rarity;
  isExclusive: boolean;
  originalPersonality: Personality;
  modifiedPersonality: Personality | null;
  experience: PetExperience;
  food: number;
  joy: number;
  energy: number;
  eaten: number;
  level: number;
  born: number;
  displayMode: PetDisplayMode;
  /** Optional coat override; null uses species natural pastel palette. */
  coat: CoatName | null;
  size: SealSize;
}

export interface RoamSettings {
  enabled: boolean;
  desktopVisible: boolean;
  maxRoamingPets: number;
  /** 0.5 (calm) .. 2.0 (lively) */
  movementFrequency: number;
  /** 0.5 (quiet) .. 2.0 (chatty/social) */
  interactionFrequency: number;
  /** Whether pets show little speech bubbles. */
  chatter: boolean;
}

export interface DecorationSettings {
  showClassicSeaweed: boolean;
  showPebbles: boolean;
  gardenDaysOverride: number | null;
}

export interface AdminState {
  appMode: AppMode;
  level: number;
  abilities: Partial<Record<AbilityId, boolean>>;
  tank: number | null;
  garden: number | null;
  roam: boolean | null;
  endlessFood: boolean;
  endlessJoy: boolean;
  endlessEnergy: boolean;
  turbo: boolean;
  size: SealSize;
  coat: CoatName;
  coatVersion: number;
}

export interface CompanionSave {
  saveVersion: number;
  pets: PetRecord[];
  activePetId: string;
  /** True once the one-time initial public egg has been generated. Never resets. */
  initialEggGenerated: boolean;
  /** Currently incubating or hatching egg, persisted across restarts. */
  activeEgg: EggRecord | null;
  /** Independent aquarium visibility toggle. */
  aquariumHidden: boolean;
  lightsOff: boolean;
  sound: boolean;
  /** Nostalgic background music. */
  music: boolean;
  /** Consecutive active days. */
  streak: number;
  /** Lifetime active days (never resets). */
  lifetimeDays: number;
  /** Permanent progression level (never resets). */
  earnedLevel: number;
  /** Last calendar date YYYY-MM-DD counted for streak/lifetime progression. */
  lastDay: string;
  /** Levels whose milestone rewards/expansions were already granted, preventing duplicates. */
  rewardedLevels: number[];
  /** Saved aquarium pixel dimensions (expands at milestone levels 5, 10, 15, 20...). */
  aquariumW: number;
  aquariumH: number;
  customAquariumW: number | null;
  customAquariumH: number | null;
  seenGarden: number;
  decorations: DecorationSettings;
  roamSettings: RoamSettings;
  rarityWeights: RarityWeights;
  speciesRarityMap: SpeciesRarityMap;
  pendingLevel: number;
  pendingTank: number;
  admin: AdminState;
  last: number;
}

export const defaultAdminState = (): AdminState => ({
  appMode: "dev",
  level: 0,
  abilities: {},
  tank: null,
  garden: null,
  roam: null,
  endlessFood: false,
  endlessJoy: false,
  endlessEnergy: false,
  turbo: false,
  size: "normal",
  coat: "white",
  coatVersion: 2,
});

export const defaultRoamSettings = (): RoamSettings => ({
  enabled: true,
  desktopVisible: true,
  maxRoamingPets: 4,
  movementFrequency: 1.0,
  interactionFrequency: 1.0,
  chatter: true,
});

export const defaultDecorations = (): DecorationSettings => ({
  showClassicSeaweed: true,
  showPebbles: true,
  gardenDaysOverride: null,
});

export function createMochiRecord(overrides?: Partial<PetRecord>): PetRecord {
  return {
    id: "mochi-dev",
    name: "Mochi",
    species: "mochi",
    rarity: "exclusive",
    isExclusive: true,
    originalPersonality: defaultMochiPersonality(),
    modifiedPersonality: null,
    experience: freshExperience(),
    food: 75,
    joy: 80,
    energy: 90,
    eaten: 0,
    level: 1,
    born: Date.now(),
    displayMode: "environment",
    coat: "white",
    size: "normal",
    ...overrides,
  };
}

export function createNewPetRecord(params: {
  species: SpeciesId;
  rarity: Rarity;
  name?: string;
  personality?: Personality;
  displayMode?: PetDisplayMode;
}): PetRecord {
  const def = getSpecies(params.species);
  const isExclusive = def.isExclusive;
  return {
    id: isExclusive ? makeUniqueId("mochi") : makeUniqueId("pet"),
    name: params.name?.trim() || pickStarterName(params.species),
    species: params.species,
    rarity: isExclusive ? "exclusive" : params.rarity,
    isExclusive,
    originalPersonality: params.personality
      ? sanitizePersonality(params.personality)
      : isExclusive
        ? defaultMochiPersonality()
        : generateRandomPersonality(),
    modifiedPersonality: null,
    experience: freshExperience(),
    food: 80,
    joy: 85,
    energy: 95,
    eaten: 0,
    level: 1,
    born: Date.now(),
    displayMode: params.displayMode ?? "environment",
    coat: isExclusive ? "white" : null,
    size: "normal",
  };
}

function sanitizePetRecord(raw: Partial<PetRecord>): PetRecord {
  const sp = getSpecies(String(raw.species || "seal"));
  const isExclusive = sp.isExclusive;
  const orig = sanitizePersonality(
    raw.originalPersonality,
    isExclusive ? defaultMochiPersonality() : undefined,
  );
  const mod = raw.modifiedPersonality ? sanitizePersonality(raw.modifiedPersonality, orig) : null;
  const clamp100 = (v: unknown, def: number) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : def;
  };
  return {
    id: typeof raw.id === "string" && raw.id ? raw.id : makeUniqueId("pet"),
    name: typeof raw.name === "string" && raw.name.trim() ? raw.name.trim().slice(0, 16) : pickStarterName(sp.id),
    species: sp.id,
    rarity: isExclusive ? "exclusive" : (raw.rarity ?? sp.defaultRarity),
    isExclusive,
    originalPersonality: orig,
    modifiedPersonality: mod,
    experience: sanitizeExperience(raw.experience),
    food: clamp100(raw.food, 75),
    joy: clamp100(raw.joy, 80),
    energy: clamp100(raw.energy, 90),
    eaten: Math.max(0, Math.floor(Number(raw.eaten) || 0)),
    level: Math.max(1, Math.floor(Number(raw.level) || 1)),
    born: Number(raw.born) > 0 ? Number(raw.born) : Date.now(),
    displayMode: raw.displayMode === "roam" ? "roam" : "environment",
    coat: raw.coat ?? (isExclusive ? "white" : null),
    size: raw.size === "tiny" || raw.size === "giant" ? raw.size : "normal",
  };
}

export function freshCompanionSave(): CompanionSave {
  // Brand-new players get exactly one starter egg on first launch — never Mochi.
  const starterEgg = createRandomPublicEgg(
    { ...DEFAULT_RARITY_WEIGHTS },
    { ...DEFAULT_SPECIES_RARITY },
    "initial",
  );
  return {
    saveVersion: SAVE_VERSION,
    pets: [],
    activePetId: "",
    initialEggGenerated: true,
    activeEgg: starterEgg,
    aquariumHidden: false,
    lightsOff: false,
    sound: true,
    music: true,
    streak: 0,
    lifetimeDays: 0,
    earnedLevel: 1,
    lastDay: "",
    rewardedLevels: [1],
    aquariumW: 128,
    aquariumH: 128,
    customAquariumW: null,
    customAquariumH: null,
    seenGarden: 0,
    decorations: defaultDecorations(),
    roamSettings: defaultRoamSettings(),
    rarityWeights: { ...DEFAULT_RARITY_WEIGHTS },
    speciesRarityMap: { ...DEFAULT_SPECIES_RARITY },
    pendingLevel: 0,
    pendingTank: 0,
    admin: defaultAdminState(),
    last: Date.now(),
  };
}

/**
 * Loads and migrates any existing v1/v2 single-seal save or v3 multi-pet save
 * without ever losing player progress or Mochi's data.
 */
export function loadAndMigrateSave(): CompanionSave {
  const fresh = freshCompanionSave();
  const raw = readSave();
  if (!raw) return fresh;

  const away = Math.max(0, (Date.now() - Number(raw.last || Date.now())) / 1000);
  const decay = (v: number, rate: number, floor: number) =>
    Math.max(Math.min(v, floor), v - away * rate);

  // Check if this is already a v3 multi-pet save
  if (Number(raw.saveVersion) >= 3 && Array.isArray(raw.pets)) {
    const pets = (raw.pets as Partial<PetRecord>[]).map((p) => {
      const clean = sanitizePetRecord(p);
      clean.food = decay(clean.food, 0.005, 18);
      clean.joy = decay(clean.joy, 0.0035, 25);
      clean.energy = Math.min(100, clean.energy + away * 0.02);
      return clean;
    });
    // Mochi is developer-exclusive: existing saves keep them, but loading never
    // injects Mochi into a save that doesn't already have one (new players hatch an egg).
    const adminRaw = (raw.admin as Partial<AdminState> | undefined) ?? {};
    const earnedLevel = Math.max(1, Math.floor(Number(raw.earnedLevel) || 1));
    const tierSize = tankSizeForExpansionTier(expansionTierForLevel(earnedLevel));

    return {
      ...fresh,
      saveVersion: SAVE_VERSION,
      pets,
      activePetId:
        typeof raw.activePetId === "string" && pets.some((p) => p.id === raw.activePetId)
          ? raw.activePetId
          : (pets[0]?.id ?? ""),
      initialEggGenerated: Boolean(raw.initialEggGenerated),
      activeEgg: (raw.activeEgg as EggRecord | null) ?? null,
      aquariumHidden: Boolean(raw.aquariumHidden),
      lightsOff: Boolean(raw.lightsOff),
      sound: raw.sound !== false,
      music: raw.music !== false,
      streak: Math.max(0, Math.floor(Number(raw.streak) || 0)),
      lifetimeDays: Math.max(
        Math.floor(Number(raw.streak) || 0),
        Math.floor(Number(raw.lifetimeDays) || 0),
      ),
      earnedLevel,
      lastDay: typeof raw.lastDay === "string" ? raw.lastDay : "",
      rewardedLevels: Array.isArray(raw.rewardedLevels)
        ? (raw.rewardedLevels as number[]).filter((n) => Number.isFinite(n))
        : [1],
      aquariumW: Math.max(tierSize.w, Math.floor(Number(raw.aquariumW) || 128)),
      aquariumH: Math.max(tierSize.h, Math.floor(Number(raw.aquariumH) || 128)),
      customAquariumW: Number(raw.customAquariumW) > 0 ? Number(raw.customAquariumW) : null,
      customAquariumH: Number(raw.customAquariumH) > 0 ? Number(raw.customAquariumH) : null,
      seenGarden: Math.max(0, Number(raw.seenGarden) || 0),
      decorations: {
        ...defaultDecorations(),
        ...((raw.decorations as Partial<DecorationSettings> | undefined) ?? {}),
      },
      roamSettings: {
        ...defaultRoamSettings(),
        ...((raw.roamSettings as Partial<RoamSettings> | undefined) ?? {}),
      },
      rarityWeights: sanitizeRarityWeights(raw.rarityWeights as Partial<RarityWeights> | undefined),
      speciesRarityMap: sanitizeSpeciesRarityMap(
        raw.speciesRarityMap as Partial<SpeciesRarityMap> | undefined,
      ),
      pendingLevel: Math.max(0, Math.floor(Number(raw.pendingLevel) || 0)),
      pendingTank: Math.max(0, Math.floor(Number(raw.pendingTank) || 0)),
      admin: {
        ...fresh.admin,
        ...adminRaw,
        appMode: adminRaw.appMode === "public" ? "public" : "dev",
      },
      last: Date.now(),
    };
  }

  // Migrate legacy v1 / v2 single-seal save seamlessly into v3!
  const legacyAdmin = (raw.admin as Partial<AdminState> | undefined) ?? {};
  let coat: CoatName = legacyAdmin.coat ?? "white";
  if (!legacyAdmin.coatVersion && legacyAdmin.coat === "ocean") {
    coat = "white";
  }
  const streak = Math.max(0, Math.floor(Number(raw.streak) || 0));
  const legacyLevel = Math.max(
    levelFor(streak).level,
    Math.floor(1 + streak / 5),
  );
  const legacyStepSize = tankSize(tankStepFor(streak));
  const milestoneSize = tankSizeForExpansionTier(expansionTierForLevel(legacyLevel));

  const mochi = createMochiRecord({
    name: typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : "Mochi",
    food: decay(Number(raw.food ?? 70), 0.006, 15),
    joy: decay(Number(raw.joy ?? 75), 0.004, 25),
    energy: Math.min(100, Number(raw.energy ?? 90) + away * 0.02),
    eaten: Math.max(0, Math.floor(Number(raw.eaten) || 0)),
    level: legacyLevel,
    born: Number(raw.born) > 0 ? Number(raw.born) : Date.now(),
    displayMode: raw.home === "roam" && streak >= 30 ? "roam" : "environment",
    coat,
    size: legacyAdmin.size === "tiny" || legacyAdmin.size === "giant" ? legacyAdmin.size : "normal",
  });
  mochi.experience.feeding = mochi.eaten;

  const rewardedLevels: number[] = [];
  for (let l = 1; l <= legacyLevel; l++) rewardedLevels.push(l);

  const migrated: CompanionSave = {
    ...fresh,
    saveVersion: SAVE_VERSION,
    pets: [mochi],
    activePetId: mochi.id,
    initialEggGenerated: false,
    activeEgg: null,
    aquariumHidden: false,
    lightsOff: Boolean(raw.lightsOff),
    sound: raw.sound !== false,
    music: raw.music !== false,
    streak,
    lifetimeDays: streak,
    earnedLevel: legacyLevel,
    lastDay: typeof raw.lastDay === "string" ? raw.lastDay : "",
    rewardedLevels,
    aquariumW: Math.max(legacyStepSize.w, milestoneSize.w),
    aquariumH: Math.max(legacyStepSize.h, milestoneSize.h),
    seenGarden: Math.max(0, Number(raw.seenGarden) || 0),
    pendingLevel: Math.max(0, Math.floor(Number(raw.pendingLevel) || 0)),
    pendingTank: Math.max(0, Math.floor(Number(raw.pendingTank) || 0)),
    admin: {
      ...fresh.admin,
      ...legacyAdmin,
      coat,
      coatVersion: 2,
      appMode: legacyAdmin.appMode === "public" ? "public" : "dev",
    },
    last: Date.now(),
  };

  writeSave(migrated as unknown as SaveData);
  return migrated;
}
