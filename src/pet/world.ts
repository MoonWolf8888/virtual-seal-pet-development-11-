import { chatLine, type ChatMoment } from "./chat";
import { coatFor, type CoatName } from "./coats";
import { createRandomPublicEgg, drawPixelEgg, makeUniqueId, type EggRecord } from "./egg";
import { drawGarden, plantTops } from "./garden";
import {
  ABILITIES,
  DAYS_PER_LEVEL,
  GARDEN_FULL_DAYS,
  MAX_LEVEL,
  ROAM_DAYS,
  TANK_MAX_STEP,
  daysUntilNextLevel,
  expansionTierForLevel,
  gardenDaysFor,
  isMilestoneExpansionLevel,
  levelByNumber,
  loginTransition,
  plantsSprouted,
  tankSize,
  tankSizeForExpansionTier,
  todayStr,
  type AbilityId,
  type LevelDef,
} from "./leveling";
import { LandScene, groundRange } from "./land";
import { shadow } from "./paint";
import {
  developmentBonuses,
  effectivePersonality,
  generateRandomPersonality,
  personalitySummary,
  sanitizePersonality,
  totalExperiencePoints,
  type Personality,
  type PersonalityTrait,
  type PetExperience,
} from "./personality";
import { C, Raster, rgb } from "./raster";
import {
  DEFAULT_RARITY_WEIGHTS,
  sanitizeRarityWeights,
  type PublicRarity,
  type Rarity,
  type RarityWeights,
} from "./rarity";
import {
  createMochiRecord,
  createNewPetRecord,
  defaultAdminState,
  freshCompanionSave,
  loadAndMigrateSave,
  type AdminState,
  type AppMode,
  type CompanionSave,
  type DecorationSettings,
  type PetDisplayMode,
  type PetRecord,
  type RoamSettings,
  type SealSize,
  type Trick,
} from "./saveSchema";
import { sealPoint } from "./seal";
import { sfx } from "./sound";
import {
  ALL_HABITATS,
  HABITATS,
  LAND_HABITATS,
  WATER_HABITATS,
  getSpecies,
  isLandHabitat,
  type Habitat,
  type LandHabitat,
  type PublicSpeciesId,
  type WaterHabitat, type SpeciesId, type SpeciesRarityMap } from "./species";
import { FOOT_DEPTH, MOUTH_REACH, drawAnimal, type AnimalPose } from "./sprites";
import { readBackupSave, writeSave, type SaveData } from "./storage";
import { WaterScene, type Bubble, type Particle } from "./water";

export type {
  AdminState,
  AppMode,
  DecorationSettings,
  PetDisplayMode,
  PetRecord,
  RoamSettings,
  SealSize,
  Trick,
};

export interface Milestone {
  level: { level: number; title: string; benefit: string } | null;
  tank: { level: number; w: number; h: number } | null;
  roam: boolean;
  food: number;
  joy: number;
  energy: number;
}

export interface PetSummary {
  id: string;
  name: string;
  species: SpeciesId;
  speciesName: string;
  speciesEmoji: string;
  habitat: Habitat;
  rarity: Rarity;
  isExclusive: boolean;
  food: number;
  joy: number;
  energy: number;
  eaten: number;
  level: number;
  ageDays: number;
  displayMode: PetDisplayMode;
  isRoamingNow: boolean;
  coat: CoatName | null;
  size: SealSize;
  originalPersonality: Personality;
  modifiedPersonality: Personality | null;
  effectivePersonality: Personality;
  developmentBonus: Personality;
  personalityTag: string;
  experience: PetExperience;
  xp: number;
  status: string;
}

export interface Snapshot {
  // Active pet convenience fields (preserving existing UI bindings)
  id: string;
  name: string;
  species: SpeciesId;
  speciesName: string;
  speciesEmoji: string;
  rarity: Rarity;
  food: number;
  joy: number;
  energy: number;
  eaten: number;
  born: number;
  ageDays: number;
  status: string;
  displayMode: PetDisplayMode;
  roaming: boolean;
  /** Desktop roaming unlocks after a 30-day streak (or an admin override). */
  roamUnlocked: boolean;
  roamDays: number;
  /** The environment on screen, and how many pets live in each. */
  view: Habitat;
  residents: Record<Habitat, number>;
  // Multi-pet collection
  pets: PetSummary[];
  allOwnedPets: PetSummary[];
  activePetId: string;
  roamingCount: number;
  // Egg & Hatching
  activeEgg: EggRecord | null;
  initialEggGenerated: boolean;
  // Aquarium & Display
  aquariumHidden: boolean;
  lightsOff: boolean;
  sound: boolean;
  music: boolean;
  hasBall: boolean;
  tankStep: number;
  tankW: number;
  tankH: number;
  tankFull: boolean;
  nextExpansionLevel: number;
  gardenDays: number;
  plants: number;
  decorations: DecorationSettings;
  roamSettings: RoamSettings;
  // Progression
  streak: number;
  lifetimeDays: number;
  level: number;
  daysToNextLevel: number;
  levelTitle: string;
  levelBenefit: string;
  milestone: Milestone | null;
  abilities: Record<AbilityId, { on: boolean; earned: boolean }>;
  // Rarity & Admin
  rarityWeights: RarityWeights;
  speciesRarityMap: SpeciesRarityMap;
  admin: AdminState;
  appMode: AppMode;
  isDevMode: boolean;
  errorLog: string[];
}

const SURFACE = 11;
/** Hearts and notes need warmer colours to show up on painted scenery. */
const WARM = { heart: rgb("#ff6fa5"), light: rgb("#fff8ef") };
const ON_SNOW = { heart: rgb("#ff6fa5"), light: rgb("#5b86b5") };
/** Glowing outlines in the original tank, pale ones in the painted waters. */
const NEON_BUBBLE = { line: C.blue, shine: C.cyan };
const SNACK_FISH = { a: rgb("#f08a4b"), b: rgb("#ffc266"), k: C.ink };
const SHRIMP = { dark: rgb("#e0705f"), light: rgb("#ffb3a0") };
const PALE_BUBBLE = { line: rgb("#e2f9ff"), shine: rgb("#ffffff") };
/** Screen pixels per art pixel while roaming. */
export const ROAM_PX = 2;

const SIZE_FACTOR: Record<SealSize, number> = { tiny: 0.68, normal: 1, giant: 1.42 };

type ActorMode = "swim" | "chase" | "breathe" | "sleep" | "curious" | "play" | "social";

interface PetActor {
  id: string;
  mode: ActorMode;
  modeT: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  dir: number;
  facing: number;
  angle: number;
  phase: number;
  happyT: number;
  spinT: number;
  chompT: number;
  blinkT: number;
  nextBreath: number;
  hopCooldown: number;
  /** Height above the grass, for land animals. */
  hopZ: number;
  hopVZ: number;
  /** Standing around before the next stroll. */
  pauseT: number;
  /** On the pond rather than on the grass. */
  floating: boolean;
  socialCooldown: number;
  /** Seconds left of the "watching what the human is doing" pose. */
  curiousT: number;
  autoSlept: boolean;
  debugAnim: "idle" | "move" | "sleep" | "play" | null;
  debugAnimT: number;
  // Roaming coordinates
  roamState: "in" | "out" | "returning";
  roamX: number;
  roamY: number;
  roamVX: number;
  roamVY: number;
  roamTX: number;
  roamTY: number;
  roamIdleT: number;
}

interface Plankton { x: number; y: number; s: number }

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const approach = (v: number, target: number, rate: number, dt: number) =>
  v + (target - v) * (1 - Math.exp(-rate * dt));

export class World {
  state: CompanionSave = loadAndMigrateSave();
  time = 0;
  milestone: Milestone | null = null;
  w: number;
  h: number;
  growing = 0;

  /** Desktop roaming availability (always true on desktop/web, configurable via roamSettings). */
  roamAllowed = true;

  private wf: number;
  private hf: number;
  private holdTank: { w: number; h: number } | null = null;
  private gardenShown: number;
  private notice = "";
  private noticeT = 0;
  private petCooldown = 0;
  private lastInteractedPetId: string | null = null;

  private actors = new Map<string, PetActor>();
  /** What a pet is saying right now, and when the next idle remark is due. */
  private speech: { petId: string; text: string; age: number; life: number } | null = null;
  private chatT = 4;
  private greeted = false;
  private lastLine = "";
  /** Every home keeps its own food, ball, bubbles and scenery. */
  private waters = Object.fromEntries(WATER_HABITATS.map((h) => [h, new WaterScene(h)])) as Record<WaterHabitat, WaterScene>;
  private lands = Object.fromEntries(LAND_HABITATS.map((h) => [h, new LandScene(h)])) as Record<LandHabitat, LandScene>;
  private plankton: Plankton[];
  /** An environment opened by hand. Forgotten as soon as another pet is selected. */
  private viewChoice: { habitat: Habitat; petId: string } | null = null;

  private roamBubbles: Bubble[] = [];
  private roamParticles: Particle[] = [];

  private cursorX = -9999;
  private cursorY = -9999;
  private cursorSpeed = 0;
  private errorLog: string[] = [];

  /** Back-compat getter so components reading world.stats still work cleanly. */
  get stats() {
    const world = this;
    const active = this.getActivePet();
    return {
      get name() {
        return active?.name ?? "Companion";
      },
      set name(v: string) {
        if (active) world.renamePet(active.id, v);
      },
      get sound() {
        return world.state.sound;
      },
      set sound(v: boolean) {
        world.state.sound = v;
      },
      get lightsOff() {
        return world.state.lightsOff;
      },
      set lightsOff(v: boolean) {
        world.state.lightsOff = v;
      },
      get streak() {
        return world.state.streak;
      },
      get admin() {
        return world.state.admin;
      },
    };
  }

  /** "out" whenever at least one pet is roaming or returning on the screen overlay. */
  get roamState(): "in" | "out" | "returning" {
    for (const pet of this.visiblePets()) {
      const a = this.actorFor(pet);
      if (a.roamState === "out") return "out";
      if (a.roamState === "returning") return "returning";
    }
    return "in";
  }

  constructor() {
    const target = this.targetAquariumSize();
    this.w = target.w;
    this.h = target.h;
    this.wf = target.w;
    this.hf = target.h;
    this.gardenShown = Math.min(this.state.seenGarden, this.gardenDays());
    this.plankton = Array.from({ length: Math.round((this.w * this.h) / 1024) }, () => this.newPlankton());

    for (const pet of this.state.pets) {
      this.actorFor(pet);
    }
    this.ensureModeConsistency();
  }

  private logError(msg: string) {
    const stamp = new Date().toLocaleTimeString();
    this.errorLog = [`[${stamp}] ${msg}`, ...this.errorLog].slice(0, 25);
  }

  save() {
    try {
      this.state.last = Date.now();
      writeSave(this.state as unknown as SaveData);
    } catch (e) {
      this.logError(`Save error: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  /* ---------- Mode, Visibility & Pet Ownership ---------- */

  isDevMode(): boolean {
    return (this.state.admin.appMode ?? "dev") !== "public";
  }

  setAppMode(mode: AppMode) {
    this.state.admin.appMode = mode;
    this.ensureModeConsistency();
    this.save();
  }

  /**
   * Pets visible in the current mode:
   * - Dev Mode: all owned pets (including developer-exclusive Mochi + public pets).
   * - Public Mode: only non-exclusive public pets.
   */
  visiblePets(): PetRecord[] {
    if (this.isDevMode()) return this.state.pets;
    return this.state.pets.filter((p) => !p.isExclusive);
  }

  getActivePet(): PetRecord | null {
    const vis = this.visiblePets();
    if (!vis.length) return null;
    return vis.find((p) => p.id === this.state.activePetId) ?? vis[0];
  }

  /** The environment on screen: the selected pet's home, unless another was opened by hand. */
  view(): Habitat {
    const active = this.getActivePet();
    if (this.viewChoice && this.viewChoice.petId === (active?.id ?? "")) return this.viewChoice.habitat;
    return active ? getSpecies(active.species).habitat : "classic";
  }

  /** Opens an environment and selects one of the pets living there. */
  setView(habitat: Habitat) {
    if (habitat === this.view()) return;
    const resident = this.petsIn(habitat)[0];
    this.viewChoice = null;
    if (this.view() !== habitat) {
      if (resident) this.selectPet(resident.id);
      else this.viewChoice = { habitat, petId: this.getActivePet()?.id ?? "" };
    }
  }

  private petsIn(habitat: Habitat): PetRecord[] {
    return this.visiblePets().filter((p) => getSpecies(p.species).habitat === habitat);
  }

  private isLand(pet: PetRecord) {
    return isLandHabitat(getSpecies(pet.species).habitat);
  }

  /** The water a sea animal lives in. */
  private tankOf(pet: PetRecord): WaterScene {
    return this.waters[getSpecies(pet.species).habitat as WaterHabitat];
  }

  /** The ground a land animal lives on. */
  private groundOf(pet: PetRecord): LandScene {
    return this.lands[getSpecies(pet.species).habitat as LandHabitat];
  }

  private scene(habitat: Habitat): WaterScene | LandScene {
    return isLandHabitat(habitat) ? this.lands[habitat] : this.waters[habitat];
  }

  /**
   * Ensures activePetId points to a valid visible pet, and in Public Mode generates
   * the one-time initial egg if the player has never received one yet.
   */
  private ensureModeConsistency() {
    // Recall any hidden-mode pets from roaming
    const visIds = new Set(this.visiblePets().map((p) => p.id));
    for (const [id, actor] of this.actors) {
      if (!visIds.has(id) && actor.roamState !== "in") {
        actor.roamState = "in";
      }
    }

    const vis = this.visiblePets();
    if (vis.length > 0) {
      if (!vis.some((p) => p.id === this.state.activePetId)) {
        this.state.activePetId = vis[0].id;
      }
    } else if (!this.isDevMode() && !this.state.initialEggGenerated && !this.state.activeEgg) {
      // First public launch! Generate exactly one initial egg and mark permanently.
      this.state.activeEgg = createRandomPublicEgg(
        this.state.rarityWeights,
        this.state.speciesRarityMap,
        "initial",
      );
      this.state.initialEggGenerated = true;
      this.save();
    }
  }

  selectPet(petId: string) {
    if (this.state.pets.some((p) => p.id === petId)) {
      this.state.activePetId = petId;
      this.save();
    }
  }

  renamePet(petId: string, name: string) {
    const pet = this.state.pets.find((p) => p.id === petId);
    if (!pet) return;
    pet.name = name.slice(0, 16);
    this.save();
  }

  removePet(petId: string): boolean {
    const idx = this.state.pets.findIndex((p) => p.id === petId);
    if (idx < 0) return false;
    const pet = this.state.pets[idx];
    // Protect Mochi's developer identity unless explicitly recreated; never delete the last visible pet if avoidable
    if (pet.id === "mochi-dev") {
      this.notice = "Mochi is protected · switch to Public Mode to hide Mochi";
      this.noticeT = 5;
      return false;
    }
    this.state.pets.splice(idx, 1);
    this.actors.delete(petId);
    this.ensureModeConsistency();
    this.save();
    return true;
  }

  createPet(params: {
    species: SpeciesId;
    rarity?: Rarity;
    name?: string;
    displayMode?: PetDisplayMode;
  }): PetRecord {
    const def = getSpecies(params.species);
    const rarity: Rarity = def.isExclusive
      ? "exclusive"
      : params.rarity && params.rarity !== "exclusive"
        ? params.rarity
        : this.state.speciesRarityMap[params.species as PublicSpeciesId] ?? "common";
    const pet = createNewPetRecord({
      species: params.species,
      rarity,
      name: params.name,
      displayMode: params.displayMode,
    });
    this.state.pets.push(pet);
    this.actorFor(pet);
    if (this.isDevMode() || !pet.isExclusive) {
      this.state.activePetId = pet.id;
    }
    this.confettiAt(this.w / 2, this.h / 2);
    sfx.hatch();
    this.save();
    return pet;
  }

  duplicatePet(petId: string): PetRecord | null {
    const src = this.state.pets.find((p) => p.id === petId);
    if (!src) return null;
    if (src.isExclusive) {
      this.notice = "Mochi is one-of-a-kind!";
      this.noticeT = 4;
      return null;
    }
    const copy: PetRecord = {
      ...src,
      id: makeUniqueId("pet"),
      name: `${src.name.slice(0, 12)} II`,
      originalPersonality: { ...src.originalPersonality },
      modifiedPersonality: src.modifiedPersonality ? { ...src.modifiedPersonality } : null,
      experience: { ...src.experience },
      born: Date.now(),
    };
    this.state.pets.push(copy);
    this.actorFor(copy);
    this.state.activePetId = copy.id;
    this.save();
    return copy;
  }

  ensureMochiExists() {
    if (!this.state.pets.some((p) => p.id === "mochi-dev")) {
      const mochi = createMochiRecord();
      this.state.pets.unshift(mochi);
      this.actorFor(mochi);
      this.save();
    }
  }

  /* ---------- Egg & Hatching System ---------- */

  /**
   * Starts hatching a randomized public egg (never Mochi!).
   * Works in both Public Mode and Dev Mode.
   */
  hatchRandomEgg(options?: { forcedRarity?: PublicRarity; instant?: boolean }): PetRecord | null {
    const egg = createRandomPublicEgg(
      this.state.rarityWeights,
      this.state.speciesRarityMap,
      "admin",
      options?.forcedRarity,
    );

    if (options?.instant) {
      const pet = createNewPetRecord({
        species: egg.species,
        rarity: egg.rarity,
      });
      this.state.pets.push(pet);
      this.actorFor(pet);
      this.state.activePetId = pet.id;
      this.notice = `Hatched ${pet.name} the ${getSpecies(pet.species).name}!`;
      this.noticeT = 6;
      this.confettiAt(this.w / 2, this.h / 2);
      sfx.hatch();
      this.save();
      return pet;
    }

    this.state.activeEgg = egg;
    sfx.plop();
    this.save();
    return null;
  }

  /** Player taps the incubating egg to coax it open faster! */
  tapEgg() {
    const egg = this.state.activeEgg;
    if (!egg || egg.stage === "revealed") return;
    egg.progress = Math.min(100, egg.progress + 24);
    if (egg.progress >= 40 && egg.stage === "incubating") {
      egg.stage = "cracking";
    }
    sfx.crack();
    if (egg.progress >= 100) {
      this.finalizeEggReveal(egg);
    } else {
      this.save();
    }
  }

  /* ---------- Chatting with the human ---------- */

  private say(pet: PetRecord, moment: ChatMoment) {
    if (!this.state.roamSettings.chatter) return;
    const text = chatLine(moment, pet.species, this.lastLine);
    this.lastLine = text;
    this.speech = { petId: pet.id, text, age: 0, life: 3.2 + text.length * 0.06 };
    // chatty personalities speak up more often
    const t = this.traitsFor(pet);
    this.chatT = rand(26, 44) * (1.3 - (t.sociability + t.affection) / 400);
  }

  /** A reaction to something the player just did; it never interrupts a fresh bubble. */
  private react(pet: PetRecord, moment: ChatMoment, chance: number) {
    if ((!this.speech || this.speech.age > 2.5) && Math.random() < chance) this.say(pet, moment);
  }

  private canBeSeen(pet: PetRecord) {
    if (this.actorFor(pet).roamState !== "in") return true;
    return !this.state.aquariumHidden && getSpecies(pet.species).habitat === this.view();
  }

  private updateChat(dt: number) {
    if (this.speech) {
      this.speech.age += dt;
      if (this.speech.age > this.speech.life || !this.state.roamSettings.chatter) this.speech = null;
      return;
    }
    if (this.milestone || this.state.activeEgg) return;
    this.chatT -= dt;
    if (this.chatT > 0) return;
    const pets = this.visiblePets().filter((p) => this.canBeSeen(p));
    if (!pets.length) return;
    const pet = pets[Math.floor(Math.random() * pets.length)];
    const moment: ChatMoment =
      this.actorFor(pet).mode === "sleep" ? "dreaming"
      : !this.greeted ? "hello"
      : pet.food < 35 ? "hungry"
      : pet.energy < 30 ? "sleepy"
      : pet.joy < 40 ? "lonely"
      : "idle";
    this.greeted = true;
    this.say(pet, moment);
  }

  /** Light chat tick for the read-only desktop overlay (no simulation or saving). */
  chatTick(dt: number) {
    this.updateChat(dt);
  }

  /** Where to draw the bubble: screen pixels for a roaming pet, else a fraction of the home's picture. */
  speechSpot(): { text: string; age: number; roaming: boolean; x: number; y: number } | null {
    const pet = this.speech && this.visiblePets().find((p) => p.id === this.speech!.petId);
    if (!this.speech || !pet || !this.canBeSeen(pet) || this.milestone || this.state.activeEgg) return null;
    const a = this.actorFor(pet);
    const scale = this.petScale(pet);
    const { text, age } = this.speech;
    if (a.roamState !== "in") return { text, age, roaming: true, x: a.roamX, y: a.roamY - 34 * scale };
    return { text, age, roaming: false, x: a.x / this.w, y: (this.bodyY(pet, a) - 15 * scale) / this.h };
  }

  private updateEgg(dt: number) {
    const egg = this.state.activeEgg;
    if (!egg || egg.stage === "revealed") return;
    egg.progress = Math.min(100, egg.progress + dt * 20);
    if (egg.progress >= 40 && egg.stage === "incubating") {
      egg.stage = "cracking";
      sfx.crack();
    }
    if (egg.progress >= 100) {
      this.finalizeEggReveal(egg);
    }
  }

  private finalizeEggReveal(egg: EggRecord) {
    if (egg.hatchedPetId && this.state.pets.some((p) => p.id === egg.hatchedPetId)) {
      egg.stage = "revealed";
      this.save();
      return;
    }
    const pet = createNewPetRecord({
      species: egg.species,
      rarity: egg.rarity,
    });
    this.state.pets.push(pet);
    this.actorFor(pet);
    egg.hatchedPetId = pet.id;
    egg.stage = "revealed";
    this.state.activePetId = pet.id;
    this.confettiAt(this.w / 2, this.h / 2);
    sfx.hatch();
    this.save();
  }

  /** Completes the egg reveal modal and saves any custom name chosen by the player. */
  confirmHatchedEgg(customName?: string) {
    const egg = this.state.activeEgg;
    if (!egg) return;
    if (egg.hatchedPetId && customName?.trim()) {
      this.renamePet(egg.hatchedPetId, customName.trim());
    }
    this.state.activeEgg = null;
    this.save();
  }

  /* ---------- Personality & Stats Management ---------- */

  setPetPersonalityTrait(petId: string, trait: PersonalityTrait, value: number) {
    const pet = this.state.pets.find((p) => p.id === petId);
    if (!pet) return;
    const current = pet.modifiedPersonality
      ? { ...pet.modifiedPersonality }
      : { ...pet.originalPersonality };
    current[trait] = Math.max(0, Math.min(100, Math.round(value)));
    pet.modifiedPersonality = sanitizePersonality(current, pet.originalPersonality);
    this.save();
  }

  randomizePetPersonality(petId: string) {
    const pet = this.state.pets.find((p) => p.id === petId);
    if (!pet) return;
    pet.modifiedPersonality = generateRandomPersonality();
    this.save();
  }

  restoreOriginalPersonality(petId: string) {
    const pet = this.state.pets.find((p) => p.id === petId);
    if (!pet) return;
    pet.modifiedPersonality = null;
    this.save();
  }

  setPetStats(
    petId: string,
    patch: Partial<Pick<PetRecord, "food" | "joy" | "energy" | "level" | "coat" | "size">> & {
      ageDays?: number;
      bonusXp?: number;
    },
  ) {
    const pet = this.state.pets.find((p) => p.id === petId);
    if (!pet) return;
    if (patch.food !== undefined) pet.food = clamp(patch.food, 0, 100);
    if (patch.joy !== undefined) pet.joy = clamp(patch.joy, 0, 100);
    if (patch.energy !== undefined) pet.energy = clamp(patch.energy, 0, 100);
    if (patch.level !== undefined) pet.level = Math.max(1, Math.floor(patch.level));
    if (patch.coat !== undefined) pet.coat = patch.coat;
    if (patch.size !== undefined) pet.size = patch.size;
    if (patch.ageDays !== undefined) {
      pet.born = Date.now() - Math.max(0, patch.ageDays) * 86_400_000;
    }
    if (patch.bonusXp !== undefined && patch.bonusXp > 0) {
      pet.experience.playing += Math.ceil(patch.bonusXp / 4);
    }
    this.save();
  }

  /* ---------- Display Modes & Hideable Aquarium ---------- */

  /** Hides or restores the aquarium WITHOUT forcing environment pets into roaming mode. */
  setAquariumHidden(hidden: boolean) {
    this.state.aquariumHidden = hidden;
    this.save();
  }

  /** Desktop roaming is earned with a 30-day streak; the admin panel can override it. */
  roamUnlocked(): boolean {
    return this.state.admin.roam === true || this.state.streak >= ROAM_DAYS;
  }

  setPetDisplayMode(petId: string, mode: PetDisplayMode) {
    const pet = this.state.pets.find((p) => p.id === petId);
    if (!pet) return;
    if (mode === "roam" && !this.roamUnlocked()) {
      this.notice = `🔒 Desktop Roaming unlocks at a ${ROAM_DAYS}-day streak · ${Math.min(this.state.streak, ROAM_DAYS)}/${ROAM_DAYS}`;
      this.noticeT = 4.5;
      this.save();
      return;
    }
    pet.displayMode = mode;
    this.save();
  }

  /** Back-compat helper for active pet's display mode toggle. */
  setHome(mode: "tank" | "roam") {
    const active = this.getActivePet();
    if (active) {
      this.setPetDisplayMode(active.id, mode === "roam" ? "roam" : "environment");
    }
  }

  setRoamSettings(patch: Partial<RoamSettings>) {
    this.state.roamSettings = { ...this.state.roamSettings, ...patch };
    this.save();
  }

  setDecorations(patch: Partial<DecorationSettings>) {
    this.state.decorations = { ...this.state.decorations, ...patch };
    this.save();
  }

  setRarityWeights(weights: RarityWeights) {
    this.state.rarityWeights = sanitizeRarityWeights(weights);
    this.save();
  }

  resetRarityWeights() {
    this.state.rarityWeights = { ...DEFAULT_RARITY_WEIGHTS };
    this.save();
  }

  setSpeciesRarity(species: PublicSpeciesId, rarity: PublicRarity) {
    this.state.speciesRarityMap = { ...this.state.speciesRarityMap, [species]: rarity };
    this.save();
  }

  setCursor(x: number, y: number) {
    const dist = Math.hypot(x - this.cursorX, y - this.cursorY);
    this.cursorSpeed = clamp(dist, 0, 120);
    this.cursorX = x;
    this.cursorY = y;
  }

  /* ---------- Levels, Progression & Milestone Aquarium Expansion ---------- */

  level(): LevelDef {
    const base = this.state.earnedLevel;
    if (!this.isDevMode()) return levelByNumber(base);
    return levelByNumber(Math.max(base, this.state.admin.level));
  }

  has(id: AbilityId): boolean {
    if (!this.isDevMode()) return this.levelGrants(id);
    return this.state.admin.abilities[id] ?? this.levelGrants(id);
  }

  private levelGrants(id: AbilityId) {
    const current = this.level().level;
    return ABILITIES.some((a) => a.ability === id && current >= a.level);
  }

  tankStep(): number {
    if (this.isDevMode() && this.state.admin.tank !== null) {
      return this.state.admin.tank;
    }
    return expansionTierForLevel(this.level().level) * 12;
  }

  private targetAquariumSize(): { w: number; h: number } {
    if (this.isDevMode()) {
      if (this.state.customAquariumW && this.state.customAquariumH) {
        return {
          w: clamp(Math.round(this.state.customAquariumW), 112, 280),
          h: clamp(Math.round(this.state.customAquariumH), 112, 190),
        };
      }
      if (this.state.admin.tank !== null) {
        return tankSize(this.state.admin.tank);
      }
    }
    const milestone = tankSizeForExpansionTier(expansionTierForLevel(this.state.earnedLevel));
    return {
      w: Math.max(this.state.aquariumW, milestone.w),
      h: Math.max(this.state.aquariumH, milestone.h),
    };
  }

  gardenDays(): number {
    if (this.isDevMode() && this.state.admin.garden !== null) {
      return this.state.admin.garden;
    }
    if (this.state.decorations.gardenDaysOverride !== null && this.isDevMode()) {
      return this.state.decorations.gardenDaysOverride;
    }
    return gardenDaysFor(this.state.lifetimeDays);
  }

  clearMilestone() {
    this.milestone = null;
    if (this.holdTank) {
      this.holdTank = null;
      this.wallBubbles();
    }
  }

  private checkDailyProgression() {
    const s = this.state;
    const today = todayStr();
    const t = loginTransition(s.lastDay, s.streak, today);
    if (t) {
      const prevStreak = s.streak;
      s.lastDay = today;
      s.lifetimeDays += 1;
      s.streak = t.streak;

      if (!t.firstEver && t.streak === 1 && prevStreak >= 2) {
        this.notice = "streak reset to day 1 · levels & lifetime days kept!";
        this.noticeT = 8;
      }

      // Every 5 consecutive active days grants +1 level (never resets!)
      if (s.streak > 0 && s.streak % DAYS_PER_LEVEL === 0) {
        this.grantOneLevel();
      }
      this.save();
    }

    if (s.pendingLevel || s.pendingTank) {
      const lv = s.pendingLevel || s.earnedLevel;
      const expand = s.pendingTank > 0 || isMilestoneExpansionLevel(lv);
      this.triggerMilestoneModal(s.pendingLevel ? levelByNumber(lv) : null, expand ? lv : null);
      s.pendingLevel = 0;
      s.pendingTank = 0;
      this.save();
    }
  }

  private grantOneLevel() {
    const s = this.state;
    const nextLv = s.earnedLevel + 1;
    s.earnedLevel = nextLv;

    for (const pet of s.pets) {
      pet.level = Math.max(pet.level, pet.level + 1);
    }

    const alreadyRewarded = s.rewardedLevels.includes(nextLv);
    if (!alreadyRewarded) {
      s.rewardedLevels.push(nextLv);
      const expand = isMilestoneExpansionLevel(nextLv);
      if (expand) {
        const nextSize = tankSizeForExpansionTier(expansionTierForLevel(nextLv));
        s.aquariumW = Math.max(s.aquariumW, nextSize.w);
        s.aquariumH = Math.max(s.aquariumH, nextSize.h);
      }
      this.triggerMilestoneModal(levelByNumber(nextLv), expand ? nextLv : null);
    }
  }

  private triggerMilestoneModal(def: LevelDef | null, expandAtLevel: number | null) {
    if (!def && expandAtLevel === null) return;
    let food = 0;
    let joy = 0;
    let energy = 0;
    if (def) {
      food += 20;
      joy += 20;
      energy += 25;
    }
    if (expandAtLevel !== null) {
      joy += 15;
      energy += 15;
      this.holdTank ??= { w: this.w, h: this.h };
    }

    for (const pet of this.state.pets) {
      pet.food = Math.min(100, pet.food + food);
      pet.joy = Math.min(100, pet.joy + joy);
      pet.energy = Math.min(100, pet.energy + energy);
    }

    const target = this.targetAquariumSize();
    this.milestone = {
      level: def ? { level: def.level, title: def.title, benefit: def.benefit } : null,
      tank: expandAtLevel !== null ? { level: expandAtLevel, w: target.w, h: target.h } : null,
      roam: false,
      food,
      joy,
      energy,
    };
    this.confettiAt(this.w / 2, this.h / 2);
    sfx.levelUp();
  }

  /* ---------- Admin Progression, Aquarium & Debug Controls ---------- */

  setAdmin(patch: Partial<AdminState>) {
    this.state.admin = { ...this.state.admin, ...patch };
    this.ensureModeConsistency();
    this.save();
  }

  setAbility(id: AbilityId, on: boolean) {
    const abilities = { ...this.state.admin.abilities };
    if (on === this.levelGrants(id)) delete abilities[id];
    else abilities[id] = on;
    this.setAdmin({ abilities });
  }

  unlockEverything() {
    this.setAdmin({
      appMode: "dev",
      level: MAX_LEVEL,
      abilities: {},
      tank: TANK_MAX_STEP,
      garden: GARDEN_FULL_DAYS,
      roam: true,
    });
    this.trick("roll");
    this.confettiAt(this.w / 2, this.h / 2);
    sfx.levelUp();
  }

  backToNormal() {
    const curMode = this.state.admin.appMode ?? "dev";
    this.state.customAquariumW = null;
    this.state.customAquariumH = null;
    this.setAdmin({ ...defaultAdminState(), appMode: curMode });
  }

  shiftStreak(days: number) {
    const s = this.state;
    const prevStreak = s.streak;
    s.streak = Math.max(1, s.streak + days);
    if (days > 0) {
      s.lifetimeDays += days;
      const crossed = Math.floor(s.streak / DAYS_PER_LEVEL) - Math.floor(prevStreak / DAYS_PER_LEVEL);
      for (let i = 0; i < crossed; i++) {
        this.grantOneLevel();
      }
    }
    this.save();
  }

  setProgression(patch: { streak?: number; lifetimeDays?: number; earnedLevel?: number }) {
    const s = this.state;
    if (patch.streak !== undefined) s.streak = Math.max(0, Math.floor(patch.streak));
    if (patch.lifetimeDays !== undefined) s.lifetimeDays = Math.max(0, Math.floor(patch.lifetimeDays));
    if (patch.earnedLevel !== undefined) {
      s.earnedLevel = Math.max(1, Math.floor(patch.earnedLevel));
      const nextSize = tankSizeForExpansionTier(expansionTierForLevel(s.earnedLevel));
      s.aquariumW = Math.max(s.aquariumW, nextSize.w);
      s.aquariumH = Math.max(s.aquariumH, nextSize.h);
    }
    this.save();
  }

  testLevelReward() {
    this.grantOneLevel();
    this.save();
  }

  testAquariumExpansion() {
    const s = this.state;
    const nextMilestone = (Math.floor(s.earnedLevel / 5) + 1) * 5;
    s.earnedLevel = nextMilestone;
    const nextSize = tankSizeForExpansionTier(expansionTierForLevel(nextMilestone));
    s.aquariumW = Math.max(s.aquariumW + 16, nextSize.w);
    s.aquariumH = Math.max(s.aquariumH + 6, nextSize.h);
    this.triggerMilestoneModal(levelByNumber(nextMilestone), nextMilestone);
    this.save();
  }

  setCustomAquariumDimensions(w: number | null, h: number | null) {
    this.state.customAquariumW = w;
    this.state.customAquariumH = h;
    this.save();
  }

  fillMeters(petId?: string) {
    const targets = petId
      ? this.state.pets.filter((p) => p.id === petId)
      : this.visiblePets();
    for (const pet of targets) {
      pet.food = 100;
      pet.joy = 100;
      pet.energy = 100;
    }
    this.save();
  }

  resetSeal() {
    this.state = freshCompanionSave();
    this.actors.clear();
    for (const pet of this.state.pets) this.actorFor(pet);
    for (const h of ALL_HABITATS) this.scene(h).clear();
    this.viewChoice = null;
    this.milestone = null;
    this.holdTank = null;
    this.save();
  }

  triggerDebugAnim(petId: string, anim: "idle" | "move" | "sleep" | "play") {
    const pet = this.state.pets.find((p) => p.id === petId) ?? this.getActivePet();
    if (!pet) return;
    const a = this.actorFor(pet);
    a.debugAnim = anim;
    a.debugAnimT = 4.0;
    if (anim === "play") {
      a.happyT = 3.0;
      a.spinT = 1.0;
      this.playPetVoice(pet);
    } else if (anim === "sleep") {
      a.mode = "sleep";
    } else if (anim === "move") {
      a.mode = "swim";
      this.wanderActor(pet, a);
    }
  }

  triggerSocialInteraction() {
    const shared = [this.view(), ...ALL_HABITATS].find((h) => this.petsIn(h).length > 1);
    const vis = shared ? this.petsIn(shared) : [];
    if (vis.length < 2) {
      this.notice = "Two pets need to share a home to test this!";
      this.noticeT = 4;
      return;
    }
    const [p1, p2] = vis;
    const a1 = this.actorFor(p1);
    const a2 = this.actorFor(p2);
    if (a1.roamState === "out" && a2.roamState === "out") {
      const mx = (a1.roamX + a2.roamX) / 2;
      const my = (a1.roamY + a2.roamY) / 2;
      a1.roamTX = mx - 24;
      a1.roamTY = my;
      a2.roamTX = mx + 24;
      a2.roamTY = my;
    } else {
      a1.tx = this.w / 2 - 16;
      a1.ty = this.isLand(p1) ? this.h * 0.93 : this.h / 2;
      a2.tx = this.w / 2 + 16;
      a2.ty = a1.ty;
    }
    this.celebrateSocialPair(p1, a1, p2, a2);
  }

  exportSaveJson(): string {
    return JSON.stringify(this.state, null, 2);
  }

  restoreFromBackup(): boolean {
    const backup = readBackupSave();
    if (!backup) {
      this.notice = "No backup save found yet";
      this.noticeT = 4;
      return false;
    }
    writeSave(backup);
    this.state = loadAndMigrateSave();
    this.actors.clear();
    for (const p of this.state.pets) this.actorFor(p);
    this.notice = "Restored from backup save!";
    this.noticeT = 5;
    return true;
  }

  /* ---------- Player Care & Interactions ---------- */

  feed(x?: number) {
    const view = this.view();
    if (isLandHabitat(view)) {
      this.lands[view].dropTreat(this.w, this.h, x);
      sfx.plop();
      return;
    }
    const tank = this.waters[view];
    const top = tank.surface(this.h);
    if (tank.fish.length >= 8) return;
    const at = clamp(x ?? rand(24, this.w - 24), 14, this.w - 14);
    tank.fish.push({ x: at, y: top + 3, vx: Math.random() < 0.5 ? -6 : 6, t: rand(0, 6), rest: 0 });
    tank.ripples.push({ x: at, y: top, r: 1 });
    sfx.plop();
  }

  toggleBall() {
    const view = this.view();
    if (isLandHabitat(view)) {
      const land = this.lands[view];
      if (land.ball) land.ball = null;
      else {
        this.state.lightsOff = false;
        land.throwBall(this.w, this.h);
        sfx.boing();
      }
      return;
    }
    const tank = this.waters[view];
    const top = tank.surface(this.h);
    if (tank.ball) {
      tank.ball = null;
      return;
    }
    if (this.state.lightsOff) this.state.lightsOff = false;
    tank.ball = { x: rand(34, this.w - 34), y: top + 6, vx: rand(-12, 12), vy: 4, t: 0, hits: 0 };
    sfx.plop();
  }

  toggleLights() {
    this.state.lightsOff = !this.state.lightsOff;
    if (!this.state.lightsOff) {
      for (const p of this.visiblePets()) {
        const a = this.actorFor(p);
        if (a.mode === "sleep") {
          a.mode = "swim";
          a.autoSlept = false;
          this.wanderActor(p, a);
        }
      }
      sfx.chirp();
    }
    this.save();
  }

  trick(trick: Trick) {
    const pet = this.getActivePet();
    if (!pet) return;
    const a = this.actorFor(pet);
    if (this.state.lightsOff) this.toggleLights();
    switch (trick) {
      case "roll":
        a.spinT = 1;
        break;
      case "bark":
        a.chompT = 0.7;
        this.emitPetParticle(a, "note");
        this.playPetVoice(pet);
        break;
      case "clap":
        a.happyT = 2.5;
        for (let i = 0; i < 3; i++) this.emitPetParticle(a, "heart");
        break;
      case "bubbles":
        if (this.isLand(pet)) {
          for (let i = 0; i < this.w * 0.2; i++) {
            this.groundOf(pet).particles.push({ x: rand(4, this.w - 4), y: rand(-10, this.h * 0.6), vy: rand(9, 18), life: rand(3, 6), kind: "petal" });
          }
          break;
        }
        for (let i = 0; i < Math.round(this.w * 0.2); i++) {
          this.tankOf(pet).bubbles.push({
            x: rand(8, this.w - 8),
            y: rand(this.h * 0.45, this.h - 4),
            r: rand(1, 3.6),
            v: rand(10, 22),
            t: rand(0, 6),
          });
        }
        sfx.plop();
        break;
      case "breathe":
        if (this.isLand(pet)) {
          a.hopVZ = 62;
          break;
        }
        this.tankOf(pet).ball = null;
        a.nextBreath = 0;
        a.mode = "swim";
        break;
      case "fishRain":
        for (let i = 0; i < 6; i++) this.feed(18 + (i * (this.w - 36)) / 5);
        break;
    }
  }

  hitsSeal(x: number, y: number): boolean {
    // Check tank pets from front to back
    const vis = this.petsIn(this.view());
    for (let i = vis.length - 1; i >= 0; i--) {
      const pet = vis[i];
      const a = this.actorFor(pet);
      if (a.roamState !== "in") continue;
      const scale = this.petScale(pet);
      if (Math.hypot(x - a.x, y - this.bodyY(pet, a)) < 18 * scale) {
        this.lastInteractedPetId = pet.id;
        return true;
      }
    }
    return false;
  }

  roamHit(x: number, y: number): boolean {
    const vis = this.visiblePets();
    for (let i = vis.length - 1; i >= 0; i--) {
      const pet = vis[i];
      const a = this.actorFor(pet);
      if (a.roamState === "in") continue;
      const scale = this.petScale(pet);
      if (Math.hypot(x - a.roamX, y - a.roamY) < 42 * scale) {
        this.lastInteractedPetId = pet.id;
        return true;
      }
    }
    return false;
  }

  pet(targetPetId?: string) {
    if (this.petCooldown > 0) return;
    this.petCooldown = 0.3;

    const id = targetPetId ?? this.lastInteractedPetId ?? this.state.activePetId;
    const pet = this.visiblePets().find((p) => p.id === id) ?? this.getActivePet();
    if (!pet) return;

    this.state.activePetId = pet.id;
    const a = this.actorFor(pet);
    const traits = this.traitsFor(pet);

    const baseGain = 3 + (this.has("charmer") ? 2 : 0) + Math.round(traits.affection / 35);
    const gain = baseGain * (this.has("legend") ? 2 : 1);
    pet.joy = Math.min(100, pet.joy + (a.mode === "sleep" ? 2 : gain));
    pet.experience.nearOwner += 2.5;
    this.react(pet, a.mode === "sleep" ? "dreaming" : "petted", 0.45);

    this.emitPetParticle(a, "heart");
    if (a.mode !== "sleep") {
      if (a.happyT <= 0) {
        this.playPetVoice(pet);
        if (Math.random() < 0.3 + (traits.playfulness / 200) && a.spinT <= 0) {
          a.spinT = 1;
        }
      }
      a.happyT = 1.9;
    }
    this.save();
  }

  tapWater(x: number, y: number) {
    if (this.state.activeEgg && this.state.activeEgg.stage !== "revealed") {
      this.tapEgg();
      return;
    }
    const view = this.view();
    if (isLandHabitat(view)) {
      this.tapGround(view, x, y);
      return;
    }
    const tank = this.waters[view];
    const top = tank.surface(this.h);
    tank.ripples.push({ x, y, r: 1 });
    if (y < top + 13) {
      this.feed(x);
      return;
    }
    sfx.plop();
    tank.bubbles.push({ x, y, r: 2, v: 9, t: 0 });

    // Curious pets in the tank swim over to inspect the tap!
    for (const pet of this.petsIn(view)) {
      const a = this.actorFor(pet);
      if (a.roamState !== "in" || a.mode === "sleep" || tank.fish.length) continue;
      const traits = this.traitsFor(pet);
      if (pet.id === this.state.activePetId || Math.random() * 100 < traits.curiosity + 25) {
        a.tx = clamp(x + rand(-10, 10), 22, this.w - 22);
        a.ty = clamp(y + rand(-8, 8), top + 15, this.h - 24);
        a.mode = "curious";
        a.modeT = 0;
      }
    }
  }

  /** Tapping the sky drops a treat; tapping the ground calls curious animals over. */
  private tapGround(view: LandHabitat, x: number, y: number) {
    if (y < this.h * 0.35) {
      this.feed(x);
      return;
    }
    sfx.plop();
    const g = groundRange(this.h);
    for (const pet of this.petsIn(view)) {
      const a = this.actorFor(pet);
      if (a.roamState !== "in" || a.mode === "sleep" || this.lands[view].treats.length) continue;
      if (pet.id !== this.state.activePetId && Math.random() * 100 > this.traitsFor(pet).curiosity + 25) continue;
      a.tx = clamp(x + rand(-8, 8), 18, this.w - 18);
      a.ty = clamp(y + rand(-4, 4), g.top, g.bottom);
      if (!this.canSwim(pet)) Object.assign(a, this.dryTarget(pet, a.tx, a.ty));
      a.pauseT = 0;
      a.mode = "curious";
      a.modeT = 0;
    }
  }

  /* ---------- Actor & Simulation Internals ---------- */

  private actorFor(pet: PetRecord): PetActor {
    let a = this.actors.get(pet.id);
    if (!a) {
      const sp = getSpecies(pet.species);
      const top = isLandHabitat(sp.habitat) ? 0 : this.waters[sp.habitat].surface(this.h);
      const minY = top + 16 + sp.depthRange[0] * (this.h - 31 - top);
      const maxY = top + 16 + sp.depthRange[1] * (this.h - 31 - top);
      const startX = rand(28, Math.max(32, this.w - 28));
      const startY = rand(minY, Math.max(minY + 4, maxY));
      a = {
        id: pet.id,
        mode: "swim",
        modeT: rand(0, 3),
        x: startX,
        y: startY,
        vx: rand(-6, 6),
        vy: 0,
        tx: rand(28, Math.max(32, this.w - 28)),
        ty: startY,
        dir: Math.random() < 0.5 ? -1 : 1,
        facing: 1,
        angle: 0,
        phase: rand(0, 6.28),
        happyT: 0,
        spinT: 0,
        chompT: 0,
        blinkT: rand(2, 5),
        nextBreath: rand(22, 48),
        hopCooldown: rand(0.2, 0.8),
        hopZ: 0,
        hopVZ: 0,
        pauseT: 0,
        floating: false,
        socialCooldown: rand(4, 10),
        curiousT: 0,
        autoSlept: false,
        debugAnim: null,
        debugAnimT: 0,
        roamState: "in",
        roamX: 300,
        roamY: 260,
        roamVX: 0,
        roamVY: 0,
        roamTX: 400,
        roamTY: 300,
        roamIdleT: 0,
      };
      this.actors.set(pet.id, a);
      if (isLandHabitat(sp.habitat)) {
        Object.assign(a, this.lands[sp.habitat].drySpot(this.w, this.h));
        this.wanderActor(pet, a);
      }
    }
    return a;
  }

  private traitsFor(pet: PetRecord): Personality {
    return effectivePersonality(pet.originalPersonality, pet.modifiedPersonality, pet.experience);
  }

  private petScale(pet: PetRecord): number {
    const grown = 0.9 + Math.min(1, pet.eaten / 40) * 0.25;
    const sizeKey = this.isDevMode() ? pet.size : "normal";
    return grown * SIZE_FACTOR[sizeKey];
  }

  private petCoat(pet: PetRecord): CoatName | null {
    if (pet.species === "mochi") {
      return this.isDevMode() ? this.state.admin.coat : "white";
    }
    if (!this.isDevMode()) return null;
    return pet.coat;
  }

  private playPetVoice(pet: PetRecord) {
    const v = getSpecies(pet.species).voice;
    if (v === "bark") sfx.bark();
    else if (v === "peep") sfx.peep();
    else if (v === "plop") sfx.plop();
    else sfx.chirp();
  }

  private emitPetParticle(a: PetActor, kind: Particle["kind"]) {
    if (a.roamState !== "in") {
      this.roamParticles.push({
        x: a.roamX + rand(-12, 12),
        y: a.roamY - 26,
        vy: -14,
        life: 1.6,
        kind,
      });
    } else {
      const pet = this.state.pets.find((p) => p.id === a.id);
      const land = pet !== undefined && this.isLand(pet);
      (land ? this.groundOf(pet) : pet ? this.tankOf(pet) : this.waters.classic).particles.push({
        x: a.x + rand(-8, 8),
        y: (land ? this.bodyY(pet, a) : a.y) - 12,
        vy: -8,
        life: 1.5,
        kind,
      });
    }
  }

  private confettiAt(cx: number, cy: number) {
    const into = this.scene(this.view()).particles;
    for (let i = 0; i < 12; i++) {
      into.push({
        x: cx + rand(-18, 18),
        y: cy + rand(-14, 10),
        vy: -rand(4, 11),
        life: rand(1, 1.9),
        kind: i % 3 === 0 ? "note" : "heart",
      });
    }
  }

  private wallBubbles() {
    for (let i = 0; i < 9; i++) {
      for (const x of [rand(3, 7), this.w - rand(3, 7)]) {
        for (const h of WATER_HABITATS) this.waters[h].bubbles.push({
          x,
          y: this.h - 4 - i * ((this.h - 20) / 9),
          r: rand(1, 2.8),
          v: rand(14, 22),
          t: rand(0, 6),
        });
      }
    }
  }

  private newPlankton(): Plankton {
    return { x: rand(0, this.w), y: rand(16, this.h - 8), s: rand(0.5, 2) };
  }

  /** Only bunnies keep their paws dry. */
  private canSwim(pet: PetRecord) {
    return pet.species !== "bunny";
  }

  private dryTarget(pet: PetRecord, x: number, y: number) {
    const dry = this.groundOf(pet).outOfPond(x, y, this.w, this.h);
    return { tx: dry.x, ty: dry.y };
  }

  /** Penguins in a hurry lie down and slide. */
  private sliding(pet: PetRecord, a: PetActor) {
    return pet.species === "penguin" && !a.floating && (a.mode === "chase" || a.mode === "play") && Math.hypot(a.vx, a.vy) > 17;
  }

  /** The middle of a pet's body. A land animal's own position is where its feet are. */
  private bodyY(pet: PetRecord, a: PetActor) {
    if (!this.isLand(pet)) return a.y;
    const scale = this.petScale(pet);
    return a.y - (a.floating ? 4.5 : this.sliding(pet, a) ? 7.4 : FOOT_DEPTH[pet.species] ?? 9) * scale - a.hopZ;
  }

  private wanderActor(pet: PetRecord, a: PetActor) {
    const sp = getSpecies(pet.species);
    if (isLandHabitat(sp.habitat)) {
      const land = this.lands[sp.habitat];
      const likesPond = !land.hasPond ? 0 : pet.species === "swan" ? 0.7 : pet.species === "duckling" ? 0.4 : pet.species === "penguin" ? 0.3 : 0;
      const spot = Math.random() < likesPond ? land.pondSpot(this.w, this.h) : land.drySpot(this.w, this.h);
      a.tx = spot.x;
      a.ty = spot.y;
      return;
    }
    const top = this.waters[sp.habitat].surface(this.h);
    const traits = this.traitsFor(pet);
    const span = traits.independence > 60 ? 22 : 34;
    const mid = this.w / 2;
    a.tx = a.x < mid ? rand(mid, Math.max(mid + 6, this.w - span)) : rand(span, Math.max(span + 6, mid));
    const usableH = Math.max(30, this.h - 38 - (top + 14));
    const minY = top + 14 + sp.depthRange[0] * usableH;
    const maxY = top + 14 + sp.depthRange[1] * usableH;
    a.ty = rand(minY, Math.max(minY + 4, maxY));
  }

  /** Should this pet currently be roaming on the desktop? */
  private shouldPetRoam(pet: PetRecord, roamingIndex: number): boolean {
    const rs = this.state.roamSettings;
    if (!this.roamAllowed || !rs.enabled || !rs.desktopVisible) return false;
    if (pet.displayMode !== "roam") return false;
    if (roamingIndex >= rs.maxRoamingPets) return false;
    if (this.milestone || this.state.activeEgg) return false;
    // Note: hiding the aquarium does NOT force environment pets out, and roaming pets stay out!
    return true;
  }

  update(dt: number) {
    this.checkDailyProgression();
    this.updateChat(dt);
    this.updateEgg(dt);
    this.updateTankSize(dt);
    this.updateGardenGrowth(dt);

    this.time += dt;
    this.noticeT -= dt;
    this.petCooldown -= dt;
    this.cursorSpeed *= Math.exp(-5 * dt);

    const isDev = this.isDevMode();
    const admin = this.state.admin;
    const vis = this.visiblePets();

    let roamIdx = 0;
    for (const pet of vis) {
      const a = this.actorFor(pet);
      const traits = this.traitsFor(pet);

      a.modeT += dt;
      a.happyT -= dt;
      a.chompT -= dt;
      a.blinkT -= dt;
      a.hopCooldown -= dt;
      a.socialCooldown -= dt;
      if (a.blinkT < -0.14) a.blinkT = rand(2.2, 5.2);
      if (a.debugAnimT > 0) {
        a.debugAnimT -= dt;
        if (a.debugAnimT <= 0) a.debugAnim = null;
      }

      // Independent stat simulation per pet
      const sleeping = a.mode === "sleep";
      const appetite = (this.has("slowHunger") ? 0.6 : 1) * (1 - traits.patience * 0.002);
      const joyDecay = (pet.food < 20 ? 0.11 : 0.05) * (1 - traits.adaptability * 0.003);

      pet.food = isDev && admin.endlessFood ? 100 : Math.max(0, pet.food - dt * (sleeping ? 0.025 : 0.075) * appetite);
      pet.joy = isDev && admin.endlessJoy ? 100 : Math.max(0, pet.joy - dt * joyDecay);
      pet.energy =
        isDev && admin.endlessEnergy
          ? 100
          : clamp(
              pet.energy + dt * (sleeping ? 1.5 : a.mode === "play" ? -0.32 : -0.065 * (1.2 - traits.energy * 0.004)),
              0,
              100,
            );

      // Experience development tracking
      if (sleeping) pet.experience.sleeping += dt;
      else if (a.roamState === "out") pet.experience.exploring += dt;
      else pet.experience.independentWandering += dt * (traits.independence / 100);

      // Roaming vs Environment state transitions
      const wantsRoam = pet.displayMode === "roam";
      const canRoamNow =
        this.shouldPetRoam(pet, wantsRoam ? roamIdx : 999) &&
        !this.state.lightsOff &&
        pet.energy >= 10 &&
        !this.scene(getSpecies(pet.species).habitat).ball &&
        !(this.isLand(pet) ? this.groundOf(pet).treats : this.tankOf(pet).fish).length;
      if (wantsRoam) roamIdx++;

      if (a.roamState === "in" && canRoamNow) {
        this.launchPetToRoam(a);
      } else if (a.roamState === "out" && !canRoamNow) {
        a.roamState = "returning";
      }

      if (a.roamState === "in") {
        if (this.isLand(pet)) {
          this.thinkOnLand(pet, a, traits, dt);
          this.moveOnLand(pet, a, traits, dt);
        } else {
          this.thinkInTank(pet, a, traits, dt);
          this.moveInTank(pet, a, traits, dt);
        }
      }
    }

    for (const h of WATER_HABITATS) this.updateWater(this.waters[h], this.petsIn(h), dt);
    for (const h of LAND_HABITATS) this.updateLand(this.lands[h], this.petsIn(h), dt);
    for (const h of ALL_HABITATS) this.checkTankSocialInteractions(this.petsIn(h));
    for (const pl of this.plankton) pl.x = (pl.x + pl.s * dt + this.w) % this.w;
  }

  /* ---------- Land animals ---------- */

  private thinkOnLand(pet: PetRecord, a: PetActor, traits: Personality, dt: number) {
    const { treats, ball } = this.groundOf(pet);
    a.pauseT -= dt;
    if (a.debugAnim === "sleep") {
      a.mode = "sleep";
      return;
    }
    if (a.mode === "sleep") {
      const rested = a.autoSlept ? pet.energy > 92 : a.debugAnimT <= 0;
      const smellsFood = treats.length > 0 && pet.food < 45 && pet.energy >= 12;
      if (!this.state.lightsOff && (rested || smellsFood)) {
        a.mode = "swim";
        a.autoSlept = false;
        this.wanderActor(pet, a);
      }
      return;
    }
    if (this.state.lightsOff || pet.energy < 10) {
      a.autoSlept = !this.state.lightsOff;
      a.mode = "sleep";
      a.modeT = 0;
      return;
    }

    if (treats.length) a.mode = "chase";
    else if (a.mode === "chase" || a.mode === "breathe") {
      a.mode = "swim";
      this.wanderActor(pet, a);
    } else if (ball && a.mode === "swim" && Math.random() * 100 < traits.playfulness + 35) {
      a.mode = "play";
      a.modeT = 0;
    }

    switch (a.mode) {
      case "swim": {
        // "swim" is the everyday stroll, on land too
        if (a.pauseT > 0) break;
        if (Math.hypot(a.tx - a.x, a.ty - a.y) < 4 || a.modeT > 9) {
          a.modeT = 0;
          a.pauseT = rand(0.6, 3.4) * (1.35 - traits.energy / 100);
          if (Math.random() * 100 < traits.playfulness * 0.2 && pet.joy > 40) {
            a.spinT = 1;
            pet.experience.playing += 0.5;
          }
          pet.experience.environmentalActivities += 0.3;
          this.wanderActor(pet, a);
        }
        break;
      }
      case "curious": {
        if (Math.hypot(a.tx - a.x, a.ty - a.y) < 8 && a.modeT < 10) {
          a.modeT = 10;
          this.emitPetParticle(a, "alert");
          this.playPetVoice(pet);
          pet.experience.exploring += 1.5;
        }
        if (a.modeT > 11.3) {
          a.mode = "swim";
          this.wanderActor(pet, a);
        }
        break;
      }
      case "play": {
        if (!ball) {
          a.mode = "swim";
          this.wanderActor(pet, a);
          break;
        }
        a.tx = ball.x;
        a.ty = ball.y;
        break;
      }
      case "chase": {
        const best = treats.reduce((p, t) => (Math.hypot(t.x - a.x, t.y - a.y) < Math.hypot(p.x - a.x, p.y - a.y) ? t : p));
        a.tx = best.x;
        a.ty = best.y;
        break;
      }
      case "social": {
        if (a.modeT > 2.2) {
          a.mode = "swim";
          this.wanderActor(pet, a);
        }
        break;
      }
    }
  }

  private moveOnLand(pet: PetRecord, a: PetActor, traits: Personality, dt: number) {
    const sp = getSpecies(pet.species);
    const dx = a.tx - a.x;
    const dy = a.ty - a.y;
    const dist = Math.hypot(dx, dy) || 1;
    const chasing = a.mode === "chase" || a.mode === "play";
    const resting = a.mode === "sleep" || a.mode === "social" || a.happyT > 0 || dist < 2 || (a.mode === "swim" && a.pauseT > 0);
    const tired = pet.energy < 28 ? 0.62 : 1;
    const boost = this.isDevMode() && this.state.admin.turbo ? 2.2 : 1;
    const speed = (chasing ? 34 : a.mode === "curious" ? 26 : 15) * sp.speedMul * (0.8 + traits.energy * 0.0045) * tired * boost;
    const grounded = a.hopZ <= 0 && a.hopVZ <= 0;

    if (sp.locomotion === "hop") {
      // bunnies only move while they're in the air
      if (grounded) {
        a.vx = 0;
        a.vy = 0;
        if (!resting && a.hopCooldown <= 0) {
          const stride = Math.min(speed * 1.7, dist * 2.4);
          a.vx = (dx / dist) * stride;
          a.vy = (dy / dist) * stride;
          a.hopVZ = chasing ? 26 : 23;
          a.hopCooldown = 0.52 + (chasing ? rand(0, 0.08) : rand(0.1, 0.5));
        }
      }
    } else {
      const v = resting ? 0 : Math.min(speed * (a.floating ? 0.8 : 1), dist * 3);
      const grip = a.floating ? 1.6 : 7;
      a.vx = approach(a.vx, (dx / dist) * v, grip, dt);
      a.vy = approach(a.vy, (dy / dist) * v, grip, dt);
    }

    // a flip needs some air under it
    if (a.spinT > 0.95 && grounded && a.mode !== "sleep") a.hopVZ = 52;
    if (a.hopZ > 0 || a.hopVZ > 0) {
      a.hopVZ -= 105 * dt;
      a.hopZ += a.hopVZ * dt;
      if (a.hopZ <= 0) {
        a.hopZ = 0;
        a.hopVZ = 0;
      }
    }

    const land = this.groundOf(pet);
    const g = groundRange(this.h);
    a.x = clamp(a.x + a.vx * dt, 14, this.w - 14);
    a.y = clamp(a.y + a.vy * dt, g.top, g.bottom);
    if (!this.canSwim(pet)) Object.assign(a, land.outOfPond(a.x, a.y, this.w, this.h));
    a.floating = this.canSwim(pet) && land.inPond(a.x, a.y, this.w, this.h, 0.92);

    if (!resting && Math.abs(dx) > 3) a.dir = dx > 0 ? 1 : -1;
    a.facing = approach(a.facing, a.dir, 9, dt);
    const v = Math.hypot(a.vx, a.vy);
    const waddles = v > 3 && !a.floating && sp.locomotion !== "hop";
    a.angle = approach(a.angle, waddles ? Math.sin(a.phase * 2) * 0.1 : 0, 14, dt);
    a.phase += dt * (a.mode === "sleep" ? 1.2 : 1.8 + v * 0.24);
    if (a.spinT > 0) a.spinT = Math.max(0, a.spinT - dt);
  }

  private updateLand(m: LandScene, pets: PetRecord[], dt: number) {
    m.update(dt, this.w, this.h);
    for (const pet of pets) {
      const a = this.actorFor(pet);
      if (a.roamState !== "in" || a.mode === "sleep") continue;

      const i = a.mode === "chase" ? m.treats.findIndex((t) => t.z < 4 && Math.hypot(t.x - a.x, (t.y - a.y) * 1.5) < 9) : -1;
      if (i >= 0) {
        const [t] = m.treats.splice(i, 1);
        pet.food = Math.min(100, pet.food + (this.has("bigMeals") ? 22 : 15));
        pet.joy = Math.min(100, pet.joy + 4);
        pet.eaten += 1;
        pet.experience.feeding += 1;
        this.react(pet, "fed", 0.5);
        a.chompT = 0.5;
        a.happyT = 1.2;
        for (let k = 0; k < 4; k++) {
          m.particles.push({ x: t.x + rand(-4, 4), y: t.y - rand(1, 6), vy: rand(-8, 4), life: 0.6, kind: "crumb" });
        }
        this.emitPetParticle(a, "heart");
        sfx.chomp();
        this.save();
      }

      const b = m.ball;
      if (b && a.mode === "play" && b.t > 0.5 && b.z < 12 && Math.hypot(b.x - a.x, (b.y - a.y) * 1.5) < 10) {
        b.t = 0;
        b.hits += 1;
        const away = b.x > this.w - 34 ? -1 : b.x < 34 ? 1 : a.dir;
        b.vx = away * rand(22, 42);
        b.vy = rand(-14, 14);
        b.vz = rand(38, 58);
        pet.joy = Math.min(100, pet.joy + (this.has("legend") ? 5 : 2.5));
        pet.experience.playing += 1;
        sfx.boing();
        if (b.hits % 4 === 0) {
          this.emitPetParticle(a, "note");
          this.playPetVoice(pet);
        }
        if (b.hits >= 14) {
          m.ball = null;
          a.happyT = 2;
        }
      }
    }

    const sleeper = pets.find((p) => {
      const a = this.actorFor(p);
      return a.roamState === "in" && a.mode === "sleep" && Math.random() < dt * 0.7;
    });
    if (sleeper) this.emitPetParticle(this.actorFor(sleeper), "z");

    for (const p of m.particles) {
      p.life -= dt;
      p.y += p.vy * dt;
      if (p.kind !== "crumb") p.x += Math.sin(this.time * 3 + p.y * 0.2) * dt * 6;
    }
    m.particles = m.particles.filter((p) => p.life > 0);
  }

  private thinkInTank(pet: PetRecord, a: PetActor, traits: Personality, dt: number) {
    const tank = this.tankOf(pet);
    const top = tank.surface(this.h);
    if (a.debugAnim === "sleep") {
      a.mode = "sleep";
      return;
    }

    if (a.mode === "sleep") {
      if (a.autoSlept && pet.energy > 92 && !this.state.lightsOff) {
        a.mode = "swim";
        a.autoSlept = false;
        this.wanderActor(pet, a);
      } else if (tank.fish.length && pet.food < 45 && pet.energy >= 12 && !this.state.lightsOff) {
        a.mode = "chase";
        a.autoSlept = false;
      } else {
        a.tx = clamp(a.x, 26, this.w - 26);
        a.ty = this.h - 23;
      }
      return;
    }

    if (this.state.lightsOff || pet.energy < 10) {
      a.autoSlept = !this.state.lightsOff;
      a.mode = "sleep";
      a.modeT = 0;
      a.tx = clamp(a.x, 28, this.w - 28);
      a.ty = this.h - 23;
      return;
    }

    if (tank.fish.length) {
      a.mode = "chase";
    } else if (a.mode === "chase") {
      a.mode = "swim";
      this.wanderActor(pet, a);
    } else if (tank.ball && a.mode === "swim" && Math.random() * 100 < traits.playfulness + 35) {
      a.mode = "play";
      a.modeT = 0;
    }

    switch (a.mode) {
      case "swim": {
        a.nextBreath -= dt;
        if (a.nextBreath <= 0) {
          a.mode = "breathe";
          a.modeT = 0;
          a.tx = clamp(a.x + a.dir * 16, 28, this.w - 28);
          a.ty = top + 16;
          break;
        }
        const arrived = Math.hypot(a.tx - a.x, a.ty - a.y) < 7;
        if (arrived || a.modeT > 8) {
          a.modeT = 0;
          const roll = Math.random() * 100;
          if (roll < traits.playfulness * 0.22 && pet.joy > 40) {
            a.spinT = 1;
            pet.experience.playing += 0.5;
          } else if (roll < traits.mischief * 0.35 + 15) {
            this.blowPetBubbles(pet, a);
            pet.experience.environmentalActivities += 0.5;
          }
          this.wanderActor(pet, a);
        }
        break;
      }
      case "breathe": {
        if (Math.hypot(a.tx - a.x, a.ty - a.y) > 5 && a.modeT < 5) break;
        if (a.modeT < 5) {
          a.modeT = 5;
          tank.ripples.push({ x: a.x + a.dir * 10, y: top, r: 1 });
          pet.experience.environmentalActivities += 1;
        }
        if (a.modeT > 7.2) {
          a.nextBreath = rand(28, 56);
          this.blowPetBubbles(pet, a);
          a.mode = "swim";
          this.wanderActor(pet, a);
        }
        break;
      }
      case "curious": {
        const near = Math.hypot(a.tx - a.x, a.ty - a.y) < 12;
        if (near && a.modeT < 10) {
          a.modeT = 10;
          this.emitPetParticle(a, "alert");
          this.playPetVoice(pet);
          pet.experience.exploring += 1.5;
        }
        if (a.modeT > 11.3) {
          a.mode = "swim";
          this.wanderActor(pet, a);
        }
        break;
      }
      case "play": {
        const b = tank.ball;
        if (!b) {
          a.mode = "swim";
          this.wanderActor(pet, a);
          break;
        }
        if (b.x > a.x + 6) a.dir = 1;
        else if (b.x < a.x - 6) a.dir = -1;
        const sc = this.petScale(pet);
        a.tx = clamp(b.x - a.dir * 14 * sc, 20, this.w - 20);
        a.ty = clamp(b.y + 7, 26, this.h - 22);
        break;
      }
      case "chase": {
        let best = tank.fish[0];
        for (const f of tank.fish) {
          if (Math.hypot(f.x - a.x, f.y - a.y) < Math.hypot(best.x - a.x, best.y - a.y)) best = f;
        }
        if (best.x > a.x + 5) a.dir = 1;
        else if (best.x < a.x - 5) a.dir = -1;
        const sc = this.petScale(pet);
        a.tx = best.x - a.dir * (MOUTH_REACH[pet.species] ?? 16) * sc;
        a.ty = best.y + 1;
        break;
      }
      case "social": {
        if (a.modeT > 2.2) {
          a.mode = "swim";
          this.wanderActor(pet, a);
        }
        break;
      }
    }
  }

  private moveInTank(pet: PetRecord, a: PetActor, traits: Personality, dt: number) {
    const tank = this.tankOf(pet);
    const top = tank.surface(this.h);
    const sp = getSpecies(pet.species);
    const dx = a.tx - a.x;
    const dy = a.ty - a.y;
    const dist = Math.hypot(dx, dy) || 1;
    const tired = pet.energy < 28 ? 0.62 : 1;
    const energyFactor = 0.8 + (traits.energy / 100) * 0.45;
    const boost = this.isDevMode() && this.state.admin.turbo ? 2.4 : 1;

    const baseSpeedMap: Record<ActorMode, number> = {
      swim: 13,
      chase: 30,
      breathe: 18,
      sleep: 11,
      curious: 24,
      play: 30,
      social: 8,
    };

    let max = baseSpeedMap[a.mode] * sp.speedMul * energyFactor * tired * boost;
    if (a.happyT > 0) max *= 0.45;

    // Species-specific locomotion flavor!
    if (sp.locomotion === "pulse" && a.mode !== "sleep") {
      const pulseBoost = Math.max(0, Math.sin(a.phase * 1.4)) * 1.45 + 0.35;
      max *= pulseBoost;
    }

    const speed = Math.min(max, dist * 1.8 * boost);
    a.vx = approach(a.vx, (dx / dist) * speed, 2.6 * boost, dt);
    a.vy = approach(a.vy, (dy / dist) * speed, 2.6 * boost, dt);

    const sc = this.petScale(pet);
    const margin = Math.max(16, 24 * sc);
    a.x = clamp(a.x + a.vx * dt, margin, Math.max(margin + 1, this.w - margin));
    a.y = clamp(a.y + a.vy * dt, top + 14, this.h - 19);

    if ((a.mode === "swim" || a.mode === "curious" || a.mode === "breathe") && Math.abs(dx) > 7) {
      a.dir = dx > 0 ? 1 : -1;
    }
    a.facing = approach(a.facing, a.dir, 7, dt);

    let pitch = clamp(Math.atan2(a.vy, Math.abs(a.vx) + 6), -0.68, 0.68);
    if (a.mode === "breathe" && a.modeT >= 5) pitch = -0.95;
    if (a.mode === "sleep") pitch = dist < 8 ? 0.02 : pitch * 0.4;
    a.angle = approach(a.angle, pitch, 4, dt);

    const v = Math.hypot(a.vx, a.vy);
    a.phase += dt * (a.mode === "sleep" && v < 4 ? 1.2 : 2.3 + v * 0.2);
    if (a.spinT > 0) a.spinT = Math.max(0, a.spinT - dt);
  }

  private checkTankSocialInteractions(vis: PetRecord[]) {
    if (vis.length < 2) return;
    for (let i = 0; i < vis.length; i++) {
      const p1 = vis[i];
      const a1 = this.actorFor(p1);
      if (a1.roamState !== "in" || a1.mode === "sleep" || a1.socialCooldown > 0) continue;
      for (let j = i + 1; j < vis.length; j++) {
        const p2 = vis[j];
        const a2 = this.actorFor(p2);
        if (a2.roamState !== "in" || a2.mode === "sleep" || a2.socialCooldown > 0) continue;
        if (Math.hypot(a1.x - a2.x, a1.y - a2.y) < 26) {
          const soc = (this.traitsFor(p1).sociability + this.traitsFor(p2).sociability) / 2;
          if (Math.random() * 100 < soc * 0.08 * this.state.roamSettings.interactionFrequency) {
            this.celebrateSocialPair(p1, a1, p2, a2);
          }
        }
      }
    }
  }

  private celebrateSocialPair(p1: PetRecord, a1: PetActor, p2: PetRecord, a2: PetActor) {
    a1.socialCooldown = rand(14, 26);
    a2.socialCooldown = rand(14, 26);
    a1.happyT = 1.6;
    a2.happyT = 1.6;
    if (a1.roamState === "in" && a2.roamState === "in") {
      a1.dir = a2.x >= a1.x ? 1 : -1;
      a2.dir = -a1.dir;
      a1.mode = "social";
      a2.mode = "social";
      a1.modeT = 0;
      a2.modeT = 0;
    }
    p1.joy = Math.min(100, p1.joy + 4);
    p2.joy = Math.min(100, p2.joy + 4);
    p1.experience.socialInteractions += 1;
    p2.experience.socialInteractions += 1;
    this.emitPetParticle(a1, "heart");
    this.emitPetParticle(a2, "note");
    sfx.chirp();
  }

  private blowPetBubbles(pet: PetRecord, a: PetActor) {
    const tank = this.tankOf(pet);
    const sc = this.petScale(pet);
    const m = sealPoint(this.actorPose(pet, a), 18, -1);
    const burst = this.has("bubbles") ? 4 : 2;
    for (let i = 0; i < burst; i++) {
      tank.bubbles.push({
        x: m.x + rand(-2, 2) * sc,
        y: m.y - i * 5,
        r: rand(1, 2.5),
        v: rand(8, 13),
        t: rand(0, 6),
      });
    }
  }

  /* ---------- Desktop Roaming Multi-Pet Simulation ---------- */

  private launchPetToRoam(a: PetActor) {
    const vw = typeof window !== "undefined" ? window.innerWidth : 1000;
    const vh = typeof window !== "undefined" ? window.innerHeight : 700;
    const rect = typeof document !== "undefined" ? document.querySelector(".screen")?.getBoundingClientRect() : null;
    a.roamX = rect ? rect.left + rect.width / 2 + rand(-30, 30) : vw / 2 + rand(-60, 60);
    a.roamY = rect ? rect.top + rect.height / 2 + rand(-20, 20) : vh / 2 + rand(-40, 40);
    a.roamVX = 0;
    a.roamVY = 0;
    a.roamTX = rand(80, Math.max(85, vw - 80));
    a.roamTY = rand(80, Math.max(85, vh - 80));
    a.roamIdleT = 0;
    a.roamState = "out";
    sfx.plop();
  }

  updateRoam(dt: number, vw: number, vh: number, tank: { x: number; y: number } | null) {
    const vis = this.visiblePets();
    const rs = this.state.roamSettings;
    const outPets: { pet: PetRecord; actor: PetActor }[] = [];

    for (const pet of vis) {
      const a = this.actorFor(pet);
      if (a.roamState === "in") continue;

      const traits = this.traitsFor(pet);
      const sp = getSpecies(pet.species);

      if (a.roamState === "returning") {
        a.roamTX = tank ? tank.x : vw / 2;
        a.roamTY = tank ? tank.y : vh / 2;
      } else {
        outPets.push({ pet, actor: a });

        // Cursor awareness!
        const cursorDist = Math.hypot(this.cursorX - a.roamX, this.cursorY - a.roamY);
        if (cursorDist < 180 && this.cursorX > 0) {
          pet.experience.nearOwner += dt * 0.6;
          if (this.cursorSpeed > 45 && traits.boldness < 38) {
            // Timid pet gently drifts away from sudden fast cursor
            a.roamTX = clamp(a.roamX + (a.roamX - this.cursorX) * 0.8, 60, Math.max(61, vw - 60));
            a.roamTY = clamp(a.roamY + (a.roamY - this.cursorY) * 0.8, 60, Math.max(61, vh - 60));
          } else if (cursorDist > 55 && (traits.curiosity > 65 || traits.affection > 70) && Math.random() < dt * 0.7) {
            // Curious/affectionate pet checks out the cursor unobtrusively (staying ~55px offset)
            const angle = Math.atan2(a.roamY - this.cursorY, a.roamX - this.cursorX);
            a.roamTX = clamp(this.cursorX + Math.cos(angle) * 62, 60, Math.max(61, vw - 60));
            a.roamTY = clamp(this.cursorY + Math.sin(angle) * 62, 60, Math.max(61, vh - 60));
          }
        }
      }

      const dx = a.roamTX - a.roamX;
      const dy = a.roamTY - a.roamY;
      const dist = Math.hypot(dx, dy) || 1;

      if (a.roamState === "out" && dist < 38) {
        a.roamIdleT += dt;
        const pauseNeeded = clamp(2.8 - rs.movementFrequency * 1.1 - traits.energy * 0.01, 0.2, 4.0);
        if (a.roamIdleT >= pauseNeeded) {
          a.roamIdleT = 0;
          a.roamTX = rand(65, Math.max(70, vw - 65));
          a.roamTY = rand(65, Math.max(70, vh - 65));
        }
      }

      const boost = this.isDevMode() && this.state.admin.turbo ? 2.2 : 1;
      const freqMul = 0.65 + rs.movementFrequency * 0.45;
      let max = (a.roamState === "returning" ? 240 : 135 * sp.speedMul * freqMul) * boost;
      if (sp.locomotion === "pulse") {
        max *= Math.max(0.35, Math.sin(a.phase * 1.4) * 1.35 + 0.4);
      }

      const speed = a.roamIdleT > 0 && a.roamState === "out" ? 8 : Math.min(max, dist * 2.1);
      a.roamVX = approach(a.roamVX, (dx / dist) * speed, 2.4, dt);
      a.roamVY = approach(a.roamVY, (dy / dist) * speed, 2.4, dt);
      a.roamX = clamp(a.roamX + a.roamVX * dt, 34, Math.max(35, vw - 34));
      a.roamY = clamp(a.roamY + a.roamVY * dt, 34, Math.max(35, vh - 34));

      if (Math.abs(a.roamVX) > 5) a.facing = Math.sign(a.roamVX);
      const v = Math.hypot(a.roamVX, a.roamVY);
      a.phase += dt * (2.2 + v * 0.028);
      if (a.spinT > 0) a.spinT = Math.max(0, a.spinT - dt);
      if (a.roamState === "out" && Math.random() < dt * 0.05 * (traits.playfulness / 60) && a.spinT <= 0) {
        a.spinT = 1;
      }

      // Curious about what the human is doing with the cursor: stop, watch, tilt, wonder.
      a.curiousT = Math.max(0, a.curiousT - dt);
      if (a.roamState === "out" && this.cursorX > -100) {
        const watchDist = Math.hypot(this.cursorX - a.roamX, this.cursorY - a.roamY);
        if (watchDist < 250 && this.cursorSpeed > 5 && traits.curiosity > 28 && Math.random() < dt * (0.5 + traits.curiosity / 110)) {
          a.curiousT = 1.7;
          this.react(pet, "curious", 0.4);
        }
        if (a.curiousT > 0) {
          a.roamTX = a.roamX;
          a.roamTY = a.roamY;
          if (Math.abs(this.cursorX - a.roamX) > 14) a.facing = this.cursorX > a.roamX ? 1 : -1;
          a.roamVY *= 0.82;
          if (Math.random() < dt * 1.1) {
            this.roamParticles.push({
              x: a.roamX + a.facing * 9,
              y: a.roamY - 28,
              vy: -6,
              life: 1.2,
              kind: "quest",
            });
          }
        }
      }

      if (!isLandHabitat(sp.habitat) && Math.random() < dt * 0.4) {
        this.roamBubbles.push({
          x: a.roamX + a.facing * 24,
          y: a.roamY - 6,
          r: rand(1, 2.4),
          v: rand(14, 22),
          t: rand(0, 6),
        });
      }

      if (a.roamState === "returning") {
        const homeX = tank ? tank.x : vw / 2;
        const homeY = tank ? tank.y : vh / 2;
        if (!tank || Math.hypot(homeX - a.roamX, homeY - a.roamY) < 28) {
          a.roamState = "in";
          a.x = clamp(this.w / 2 + rand(-18, 18), 24, this.w - 24);
          a.y = clamp(this.h / 2 + rand(-12, 12), 28, this.h - 24);
          a.vx = 0;
          a.vy = 0;
          if (isLandHabitat(sp.habitat)) Object.assign(a, this.lands[sp.habitat].drySpot(this.w, this.h));
          a.mode = "swim";
          this.wanderActor(pet, a);
        }
      }
    }

    // Social interactions among roaming pets!
    for (let i = 0; i < outPets.length; i++) {
      for (let j = i + 1; j < outPets.length; j++) {
        const { pet: p1, actor: a1 } = outPets[i];
        const { pet: p2, actor: a2 } = outPets[j];
        if (a1.socialCooldown > 0 || a2.socialCooldown > 0) continue;
        if (Math.hypot(a1.roamX - a2.roamX, a1.roamY - a2.roamY) < 68) {
          const soc = (this.traitsFor(p1).sociability + this.traitsFor(p2).sociability) / 2;
          if (Math.random() * 100 < soc * 0.12 * rs.interactionFrequency) {
            this.celebrateSocialPair(p1, a1, p2, a2);
          }
        }
      }
    }

    for (const b of this.roamBubbles) {
      b.t += dt;
      b.y -= b.v * dt;
      b.x += Math.sin(b.t * 2.5) * dt * 4;
    }
    this.roamBubbles = this.roamBubbles.filter((b) => b.y > 4);
    for (const p of this.roamParticles) {
      p.life -= dt;
      p.y += p.vy * dt;
      p.x += Math.sin(this.time * 3 + p.y * 0.2) * dt * 5;
    }
    this.roamParticles = this.roamParticles.filter((p) => p.life > 0);
  }

  /* ---------- Tank Objects & Resizing ---------- */

  private updateTankSize(dt: number) {
    const target = this.holdTank ?? this.targetAquariumSize();
    const dw = target.w - this.wf;
    const dh = target.h - this.hf;
    const dist = Math.hypot(dw, dh);
    if (dist < 0.01) {
      this.growing = 0;
      return;
    }
    this.growing = dw + dh > 0 ? 1 : -1;
    const step = Math.min(dist, Math.max(dist * 2.5 * dt, 4 * dt));
    this.wf += (dw / dist) * step;
    this.hf += (dh / dist) * step;
    const w = Math.round(this.wf);
    const h = Math.round(this.hf);
    if (w !== this.w || h !== this.h) this.resizeAquarium(w, h);
  }

  private resizeAquarium(w: number, h: number) {
    const dx = (w - this.w) / 2;
    for (const scene of ALL_HABITATS) this.scene(scene).resize(dx, w, h);
    const land = new Set(this.state.pets.filter((p) => this.isLand(p)).map((p) => p.id));
    const g = groundRange(h);
    for (const a of this.actors.values()) {
      if (land.has(a.id)) {
        a.x = clamp(a.x + dx, 14, w - 14);
        a.tx = clamp(a.tx + dx, 14, w - 14);
        a.y = clamp(a.y, g.top, g.bottom);
        a.ty = clamp(a.ty, g.top, g.bottom);
        continue;
      }
      a.x = clamp(a.x + dx, 18, w - 18);
      a.tx = clamp(a.tx + dx, 18, w - 18);
      a.y = Math.min(a.y, h - 20);
      a.ty = Math.min(a.ty, h - 20);
    }
    for (const pl of this.plankton) {
      pl.x = clamp(pl.x + dx, 0, w - 1);
      pl.y = Math.min(pl.y, h - 8);
    }
    this.w = w;
    this.h = h;
    const want = Math.round((w * h) / 1024);
    while (this.plankton.length < want) this.plankton.push(this.newPlankton());
    this.plankton.length = Math.min(this.plankton.length, want);
  }

  private updateGardenGrowth(dt: number) {
    const s = this.state;
    const target = this.gardenDays();
    if (target !== s.seenGarden) {
      s.seenGarden = target;
      this.save();
    }
    const diff = target - this.gardenShown;
    this.gardenShown = Math.abs(diff) < 0.01 ? target : approach(this.gardenShown, target, 1.8, dt);
  }

  private updateWater(tank: WaterScene, vis: PetRecord[], dt: number) {
    const top = tank.surface(this.h);
    for (const f of tank.fish) {
      f.t += dt;
      const floor = this.h - 22;
      if (f.y < floor) f.y += dt * (f.y < top + 29 ? 9 : 5);
      else f.rest += dt;
      f.x += f.vx * dt * (f.y >= floor ? 0.2 : 1);
      if (f.x < 16) f.vx = Math.abs(f.vx);
      if (f.x > this.w - 16) f.vx = -Math.abs(f.vx);
    }

    // Any chasing pet in the tank can eat a fish!
    for (const pet of vis) {
      const a = this.actorFor(pet);
      if (a.roamState !== "in" || a.mode !== "chase" || !tank.fish.length) continue;
      const mouth = sealPoint(this.actorPose(pet, a), MOUTH_REACH[pet.species] ?? 16, 0);
      const idx = tank.fish.findIndex((f) => Math.hypot(f.x - mouth.x, f.y - mouth.y) < 8.5);
      if (idx >= 0) {
        const f = tank.fish[idx];
        tank.fish.splice(idx, 1);
        pet.food = Math.min(100, pet.food + (this.has("bigMeals") ? 22 : 15));
        pet.joy = Math.min(100, pet.joy + 4);
        pet.eaten += 1;
        pet.experience.feeding += 1;
        this.react(pet, "fed", 0.5);
        a.chompT = 0.5;
        a.happyT = 1.2;
        for (let k = 0; k < 4; k++) {
          tank.particles.push({
            x: f.x + rand(-4, 4),
            y: f.y + rand(-3, 3),
            vy: rand(-8, 8),
            life: 0.6,
            kind: "crumb",
          });
        }
        this.emitPetParticle(a, "heart");
        sfx.chomp();
        this.save();
      }
    }

    const b = tank.ball;
    if (b) {
      b.t += dt;
      b.vy += 16 * dt;
      b.vx *= 1 - 0.25 * dt;
      b.vy *= 1 - 0.6 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < 14 || b.x > this.w - 14) {
        b.vx *= -0.9;
        b.x = clamp(b.x, 14, this.w - 14);
      }
      if (b.y > this.h - 24) {
        b.y = this.h - 24;
        b.vy = -Math.abs(b.vy) * 0.8 - 8;
      }
      if (b.y < top + 5) {
        b.y = top + 5;
        b.vy = Math.abs(b.vy) * 0.5;
      }
      for (const pet of vis) {
        const a = this.actorFor(pet);
        if (a.roamState !== "in" || a.mode === "sleep" || b.t <= 0.55) continue;
        const nose = sealPoint(this.actorPose(pet, a), MOUTH_REACH[pet.species] ?? 16, -3);
        if (Math.hypot(b.x - nose.x, b.y - nose.y) < 10) {
          b.t = 0;
          b.hits += 1;
          b.vy = -rand(24, 34);
          b.vx = a.dir * rand(8, 22) * (b.x > this.w - 36 || b.x < 36 ? -1 : 1);
          pet.joy = Math.min(100, pet.joy + (this.has("legend") ? 5 : 2.5));
          pet.experience.playing += 1;
          sfx.boing();
          if (b.hits % 4 === 0) {
            this.emitPetParticle(a, "note");
            this.playPetVoice(pet);
          }
          if (b.hits >= 14) {
            tank.ball = null;
            a.happyT = 2;
            a.spinT = 1;
            break;
          }
        }
      }
    }

    tank.emitT -= dt;
    if (tank.emitT <= 0) {
      tank.emitT = (rand(1.8, 3.8) * (this.has("bubbles") ? 0.45 : 1) * 128) / this.w;
      const sleepers = vis.map((p) => ({ p, a: this.actorFor(p) })).filter((x) => x.a.roamState === "in" && x.a.mode === "sleep");
      if (sleepers.length > 0 && Math.random() < 0.65) {
        const pick = sleepers[Math.floor(Math.random() * sleepers.length)];
        tank.particles.push({
          x: pick.a.x + pick.a.dir * 8,
          y: pick.a.y - 10,
          vy: -6,
          life: 2.3,
          kind: "z",
        });
      } else {
        const tops = tank.theme === "classic" && this.gardenShown > 0 && Math.random() < 0.45 ? plantTops(this.gardenShown, this.w, this.h) : [];
        const plant = tops[Math.floor(Math.random() * tops.length)];
        if (plant) tank.bubbles.push({ x: plant.x, y: plant.y, r: rand(0.8, 1.8), v: rand(5, 9), t: rand(0, 6) });
        else tank.bubbles.push({ x: rand(16, this.w - 16), y: this.h - 10, r: rand(1, 3.5), v: rand(6, 11), t: rand(0, 6) });
      }
    }

    for (const bub of tank.bubbles) {
      bub.t += dt;
      bub.y -= bub.v * dt;
      bub.x += Math.sin(bub.t * 2.5) * dt * 4;
    }
    tank.bubbles = tank.bubbles.filter((bub) => bub.y > top + 3);
    for (const p of tank.particles) {
      p.life -= dt;
      p.y += p.vy * dt;
      if (p.kind === "z" || p.kind === "heart") p.x += Math.sin(this.time * 3 + p.y * 0.2) * dt * 5;
    }
    tank.particles = tank.particles.filter((p) => p.life > 0);
    for (const rp of tank.ripples) rp.r += dt * 18;
    tank.ripples = tank.ripples.filter((rp) => rp.r < 13);
    tank.fish = tank.fish.filter((f) => f.rest < 25);
  }

  /* ---------- Rendering ---------- */

  private actorPose(pet: PetRecord, a: PetActor): AnimalPose {
    const sp = getSpecies(pet.species);
    const sleeping = a.mode === "sleep" || a.debugAnim === "sleep";
    const resting = sleeping && Math.hypot(a.vx, a.vy) < 4;
    const happy = a.happyT > 0 || a.debugAnim === "play";
    let eyes: AnimalPose["eyes"] = "open";
    if (sleeping || a.blinkT < 0) eyes = "closed";
    else if (happy || a.spinT > 0) eyes = "happy";
    const spin = a.spinT > 0 ? (1 - a.spinT) * Math.PI * 2 : 0;

    return {
      x: a.x,
      y: a.y + Math.sin(this.time * (sleeping ? 1.0 : sp.bobSpeed) + a.phase * 0.2) * (sleeping ? 0.8 : sp.bobAmp),
      spin,
      angle: a.angle - spin,
      facing: a.facing,
      scale: this.petScale(pet),
      phase: a.phase,
      wiggle: resting ? 0.6 : 2.6,
      eyes,
      mouthOpen: a.chompT > 0 ? Math.sin(a.chompT * 28) > 0 : a.mode === "curious" && a.modeT >= 10,
      clap: happy ? 1 : 0,
      anim: sleeping ? "sleep" : happy ? "play" : Math.hypot(a.vx, a.vy) > 4 ? "move" : "idle",
    };
  }

  private roamActorPose(pet: PetRecord, a: PetActor): AnimalPose {
    const sp = getSpecies(pet.species);
    const happy = a.happyT > 0 || a.debugAnim === "play";
    let eyes: AnimalPose["eyes"] = "open";
    if (a.blinkT < 0) eyes = "closed";
    else if (happy || a.spinT > 0) eyes = "happy";
    const spin = a.spinT > 0 ? (1 - a.spinT) * Math.PI * 2 : 0;

    return {
      x: a.roamX,
      y: a.roamY + Math.sin(this.time * sp.bobSpeed) * (sp.bobAmp * 1.4),
      spin,
      angle: (isLandHabitat(sp.habitat) ? Math.sin(a.phase * 2) * 0.09 : clamp(Math.atan2(a.roamVY, Math.abs(a.roamVX) + 8), -0.65, 0.65)) - spin,
      ground: isLandHabitat(sp.habitat),
      facing: a.facing,
      scale: this.petScale(pet) * 2.05,
      phase: a.phase,
      wiggle: 2.6,
      eyes,
      mouthOpen: a.chompT > 0 ? Math.sin(a.chompT * 28) > 0 : false,
      clap: happy ? 1 : 0,
      curious: clamp(a.curiousT, 0, 1.7) / 1.7,
      anim: happy ? "play" : a.curiousT > 0 ? "idle" : Math.hypot(a.roamVX, a.roamVY) > 10 ? "move" : "idle",
    };
  }

  private landPose(pet: PetRecord, a: PetActor): AnimalPose {
    const pose = this.actorPose(pet, a);
    const moving = getSpecies(pet.species).locomotion === "hop" ? a.hopZ > 0 : Math.hypot(a.vx, a.vy) > 3;
    return {
      ...pose,
      y: this.bodyY(pet, a) + (a.floating ? Math.sin(this.time * 1.8 + a.phase * 0.1) * 0.7 : 0),
      ground: !a.floating && !this.sliding(pet, a),
      anim: a.mode === "sleep" ? "sleep" : moving ? "move" : pose.anim === "play" ? "play" : "idle",
    };
  }

  private drawLand(r: Raster, view: LandHabitat) {
    const t = this.time;
    const night = this.state.lightsOff;
    const m = this.lands[view];
    m.drawBackground(r, t, night);

    // everything on the ground, back to front
    const things: { y: number; draw: () => void }[] = m.treats.map((o) => ({ y: o.y, draw: () => m.drawTreat(r, o) }));
    const ball = m.ball;
    if (ball) things.push({ y: ball.y, draw: () => m.drawBall(r, ball) });
    for (const pet of this.petsIn(view)) {
      const a = this.actorFor(pet);
      if (a.roamState === "in") things.push({ y: a.y, draw: () => this.drawLandPet(r, pet, a) });
    }
    things.sort((a, b) => a.y - b.y).forEach((o) => o.draw());

    m.drawAir(r, t, night);
    this.drawParticles(r, m.particles, view === "ice" ? ON_SNOW : WARM);
  }

  private drawLandPet(r: Raster, pet: PetRecord, a: PetActor) {
    const scale = this.petScale(pet);
    const waterline = Math.round(a.y + 1);
    // whatever is under water stays hidden: put the pond back over it afterwards
    const pond = a.floating && a.hopZ < 1 ? r.buf.slice(waterline * r.w) : null;
    if (!pond) shadow(r, a.x, a.y, Math.max(3, 9 * scale - a.hopZ * 0.25), 2.2 * scale);
    const coat = this.petCoat(pet);
    drawAnimal(r, pet.species, this.landPose(pet, a), {
      scarf: this.has("scarf"),
      crown: this.has("crown"),
      coat: coat ? coatFor(coat, this.time) : undefined,
    });
    if (pond) {
      r.buf.set(pond, waterline * r.w);
      const half = 9 * scale + Math.sin(this.time * 3) * 1.2;
      for (let x = -half; x <= half; x++) if (Math.abs(x) > half * 0.35) r.px(a.x + x, waterline, C.white);
    }
  }

  draw(r: Raster) {
    const view = this.view();
    if (isLandHabitat(view)) {
      this.drawLand(r, view);
      return;
    }
    const tank = this.waters[view];
    const classic = view === "classic";
    const top = tank.surface(r.h);
    const t = this.time;
    const w = r.w;
    const h = r.h;
    const mid = w / 2;
    if (classic) this.drawClassicTank(r);
    else tank.drawBack(r, t, this.state.lightsOff);
    if (classic || view === "ocean") drawGarden(r, this.gardenShown, t);

    for (const rp of tank.ripples) {
      const c = classic ? (rp.r < 7 ? C.cyan : C.dim) : PALE_BUBBLE.line;
      for (let a = 0; a < Math.PI * 2; a += 1 / rp.r) {
        const y = rp.y + Math.sin(a) * rp.r * 0.6;
        if (y > top - 2) r.px(rp.x + Math.cos(a) * rp.r, y, c);
      }
    }

    const bubble = classic ? NEON_BUBBLE : PALE_BUBBLE;
    for (const b of tank.bubbles) {
      if (b.r < 1.2) r.px(b.x, b.y, bubble.line);
      else if (b.r < 2.2) r.sprite(b.x, b.y, [".aa.", "a..a", "a..a", ".aa."], { a: bubble.line });
      else {
        r.ring(b.x, b.y, b.r + 0.7, bubble.line, 1.6);
        r.px(b.x - 1, b.y - 2, bubble.shine);
      }
    }

    for (const f of tank.fish) {
      const flip = f.vx < 0;
      if (view === "pond") {
        const kick = Math.sin(f.t * 10) > 0;
        r.sprite(f.x, f.y, ["..aaa..k", ".abbbaak", "abaaabb.", "ab...a.a", kick ? "a......." : ".a......"], { a: SHRIMP.dark, b: SHRIMP.light, k: C.ink }, flip);
        continue;
      }
      const tailUp = Math.sin(f.t * 12) > 0;
      r.sprite(
        f.x,
        f.y,
        tailUp
          ? ["a...bbb..", "aa.bbbbb.", ".aabbbbkb", "aa.bbbbb.", "a...bbb.."]
          : [".a..bbb..", ".a.bbbbb.", ".aabbbbkb", ".a.bbbbb.", ".a..bbb.."],
        classic ? { a: C.blue, b: C.teal, k: C.ink } : SNACK_FISH,
        flip,
      );
    }

    // Draw all visible pets currently inside the aquarium (active pet drawn last so it's on top!)
    const vis = this.petsIn(view);
    const sorted = [...vis].sort((a, b) =>
      a.id === this.state.activePetId ? 1 : b.id === this.state.activePetId ? -1 : 0,
    );
    for (const pet of sorted) {
      const a = this.actorFor(pet);
      if (a.roamState !== "in") continue;
      const coatName = this.petCoat(pet);
      drawAnimal(r, pet.species, this.actorPose(pet, a), {
        scarf: this.has("scarf"),
        crown: this.has("crown"),
        coat: coatName ? coatFor(coatName, t) : undefined,
      });
    }

    // If an egg is incubating, also nestle a cute glowing egg near the tank center!
    const egg = this.state.activeEgg;
    if (egg && egg.stage !== "revealed" && this.visiblePets().length === 0) {
      drawPixelEgg(r, mid, h - 24, 1.35, egg.rarity, egg.progress, t);
    }

    const b = tank.ball;
    if (b) {
      for (let y = -5; y <= 5; y++) {
        for (let x = -5; x <= 5; x++) {
          const d = Math.hypot(x, y);
          if (d > 5.2) continue;
          const stripe = Math.sin(Math.atan2(y, x) * 3 + b.x * 0.2) > 0;
          r.px(b.x + x, b.y + y, d > 4.2 ? C.white : stripe ? C.teal : C.mid);
        }
      }
    }

    if (!classic) tank.drawFront(r, t, this.state.lightsOff);
    this.drawParticles(r, tank.particles, classic ? undefined : WARM);
  }

  /** The original neon tank, just as it was. */
  private drawClassicTank(r: Raster) {
    const t = this.time;
    const w = r.w;
    const h = r.h;
    const mid = w / 2;
    r.clear();

    for (const pl of this.plankton) {
      if (Math.sin(t * pl.s + pl.y) > -0.2) r.px(pl.x, pl.y + Math.sin(t * 0.6 + pl.s * 9) * 2, C.faint);
    }

    if (this.state.lightsOff) {
      for (let y = -6; y <= 6; y++) {
        for (let x = -6; x <= 6; x++) {
          if (Math.hypot(x, y) <= 6 && Math.hypot(x - 3, y + 2) > 5.2) r.px(w - 24 + x, 28 + y, C.light);
        }
      }
      [[20, 30], [42, 22], [76, 36], [88, 20], [30, 52]].forEach(([x, y], i) => {
        r.px((x * w) / 128, y, Math.sin(t * 2 + i * 2) > 0 ? C.light : C.dim);
      });
    }

    this.drawSurface(r);

    if (this.state.decorations.showClassicSeaweed) {
      this.drawWeed(r, mid - 31, h - 1, 24, 0);
      this.drawWeed(r, mid - 28, h - 13, 17, 1.7);
      this.drawWeed(r, mid + 29, h - 1, 27, 3.1);
    }
    if (this.state.decorations.showPebbles) {
      for (const off of [-48, -14, 16, 44]) {
        const px = Math.round(mid + off);
        if (px > 6 && px < w - 6) {
          r.px(px, h - 1, C.dim);
          r.px(px + 1, h - 1, C.mid);
        }
      }
    }
  }

  drawRoam(r: Raster) {
    r.clear();
    const vis = this.visiblePets();
    const small = <T extends { x: number; y: number }>(o: T): T => ({
      ...o,
      x: o.x / ROAM_PX,
      y: o.y / ROAM_PX,
    });

    for (const b of this.roamBubbles.map(small)) {
      if (b.r < 1.2) r.px(b.x, b.y, C.blue);
      else if (b.r < 2.2) r.sprite(b.x, b.y, [".aa.", "a..a", "a..a", ".aa."], { a: C.blue });
      else {
        r.ring(b.x, b.y, b.r + 0.7, C.blue, 1.6);
        r.px(b.x - 1, b.y - 2, C.cyan);
      }
    }

    for (const pet of vis) {
      const a = this.actorFor(pet);
      if (a.roamState === "in") continue;
      const pose = this.roamActorPose(pet, a);
      const coatName = this.petCoat(pet);
      drawAnimal(
        r,
        pet.species,
        { ...small(pose), scale: pose.scale / ROAM_PX },
        {
          scarf: this.has("scarf"),
          crown: this.has("crown"),
          coat: coatName ? coatFor(coatName, this.time) : undefined,
        },
      );
    }

    this.drawParticles(r, this.roamParticles.map(small));
  }

  private drawParticles(r: Raster, particles: Particle[], colors: { heart: number; light: number } = { heart: C.teal, light: C.light }) {
    for (const p of particles) {
      if (p.kind === "heart") {
        r.sprite(p.x, p.y, [".aa.aa.", "abaaaaa", "aaaaaaa", ".aaaaa.", "..aaa..", "...a..."], { a: colors.heart, b: C.white });
      } else if (p.kind === "petal") {
        r.sprite(p.x, p.y, ["aa.", ".aa"], { a: colors.heart });
      } else if (p.kind === "z") {
        const big = p.life < 1.3;
        r.sprite(p.x, p.y, big ? ["aaaaa", "...a.", "..a..", ".a...", "aaaaa"] : ["aaa", ".a.", "aaa"], { a: colors.light });
      } else if (p.kind === "alert") {
        r.sprite(p.x, p.y, ["aa", "aa", "aa", "aa", "..", "aa"], { a: C.white });
      } else if (p.kind === "note") {
        r.sprite(p.x, p.y, ["..aaaa", "..a..a", "..a..a", "aaa.aa", "aaa.aa"], { a: colors.light });
      } else if (p.kind === "quest") {
        r.sprite(p.x, p.y, [".aaa.", "a...a", "....a", "..aa.", ".....", "..a.."], { a: colors.light });
      } else {
        r.px(p.x, p.y, colors.light);
      }
    }
  }

  private drawSurface(r: Raster) {
    const off = Math.floor(this.time * 3) % 32;
    for (let i = -1; i * 32 < r.w + 32; i++) {
      const x = i * 32 + off;
      const bob = (k: number) => Math.round(Math.sin(this.time * 2 + (x + k) * 0.12) * 0.8);
      const fishy = ["aa.a", "aaaa", "....", "bbb.", "b.bb"];
      r.sprite(x + 2, 6 + bob(2), fishy, { a: C.blue, b: C.mid });
      r.sprite(x + 9, 6 + bob(9), fishy, { a: C.blue, b: C.mid });
      r.sprite(x + 16, 6 + bob(16), [".a.", "a.a", ".a."], { a: C.cyan });
      r.sprite(x + 24, 5 + bob(24), fishy, { a: C.mid, b: C.blue });
    }
    for (let x = 0; x < r.w; x++) {
      r.px(x, SURFACE + Math.sin(x * 0.18 + this.time * 2.2) * 0.9, C.dim);
    }
  }

  private drawWeed(r: Raster, x: number, base: number, h: number, seed: number) {
    for (let i = 0; i < h; i++) {
      const k = i / h;
      const sx = x + Math.sin(this.time * 1.4 + seed - i * 0.24) * 2.4 * k;
      r.px(sx, base - i, C.teal);
      if (i < h - 3) r.px(sx + 1, base - i, C.cyan);
    }
  }

  /* ---------- Snapshot Builder ---------- */

  private summarizePet(pet: PetRecord): PetSummary {
    const a = this.actorFor(pet);
    const sp = getSpecies(pet.species);
    const eff = this.traitsFor(pet);
    const bonus = developmentBonuses(pet.experience);

    let status = `is ${sp.locomotion === "hop" ? "hopping happily" : sp.locomotion === "pulse" ? "drifting & pulsing" : sp.locomotion === "soar" ? "gliding gracefully" : "paddling around"}`;
    if (isLandHabitat(sp.habitat)) {
      status = a.floating
        ? sp.habitat === "ice" ? "is having an icy swim" : "is gliding on the pond"
        : sp.locomotion === "hop" ? `is hopping through the ${sp.habitat === "field" ? "straw" : "grass"}` : "is waddling around";
      if (a.mode === "swim" && a.pauseT > 0 && !a.floating) status = { meadow: "is sniffing the flowers", field: "is nibbling some straw", ice: "is watching the snow" }[sp.habitat];
    }
    if (a.roamState !== "in" && a.happyT > 0) status = "loves that!";
    else if (a.roamState === "returning") status = "is heading home";
    else if (a.roamState === "out") status = "is roaming the desktop!";
    else if (a.mode === "sleep") status = "is snoozing peacefully";
    else if (a.happyT > 0) status = "loves that!";
    else if (a.mode === "social") status = "is chatting with a friend!";
    else if (a.mode === "chase") status = "is chasing a treat!";
    else if (a.mode === "play") status = "is bopping the ball!";
    else if (a.mode === "breathe") status = "came up for air";
    else if (a.mode === "curious") status = "is curious about that!";
    else if (pet.food < 25) status = "is getting hungry";
    else if (pet.energy < 25) status = "is getting sleepy";
    else if (pet.joy < 30) status = "would love some attention";

    return {
      id: pet.id,
      name: pet.name,
      species: pet.species,
      speciesName: sp.name,
      speciesEmoji: sp.emoji,
      habitat: sp.habitat,
      rarity: pet.rarity,
      isExclusive: pet.isExclusive,
      food: pet.food,
      joy: pet.joy,
      energy: pet.energy,
      eaten: pet.eaten,
      level: pet.level,
      ageDays: Math.floor((Date.now() - pet.born) / 86_400_000),
      displayMode: pet.displayMode,
      isRoamingNow: a.roamState !== "in",
      coat: pet.coat,
      size: pet.size,
      originalPersonality: pet.originalPersonality,
      modifiedPersonality: pet.modifiedPersonality,
      effectivePersonality: eff,
      developmentBonus: bonus,
      personalityTag: personalitySummary(eff),
      experience: pet.experience,
      xp: totalExperiencePoints(pet.experience),
      status,
    };
  }

  snapshot(): Snapshot {
    const s = this.state;
    const allSummaries = s.pets.map((p) => this.summarizePet(p));
    const visSummaries = this.isDevMode()
      ? allSummaries
      : allSummaries.filter((p) => !p.isExclusive);
    const active =
      visSummaries.find((p) => p.id === s.activePetId) ??
      visSummaries[0] ??
      null;

    const def = this.level();
    const earned = s.earnedLevel;
    const garden = this.gardenDays();
    const nextExpLv = (Math.floor(def.level / 5) + 1) * 5;

    const view = this.view();
    let topStatus = active?.status ?? "An egg is waiting to hatch!";
    if (this.noticeT > 0) topStatus = this.notice;
    else if (this.growing && !this.milestone) topStatus = "your pets' homes are growing!";
    else if (active && view !== active.habitat) topStatus = `the ${HABITATS[view].name} is waiting for its first animal`;

    return {
      id: active?.id ?? "",
      name: active?.name ?? "Mystery Egg",
      species: active?.species ?? "seal",
      speciesName: active?.speciesName ?? "Egg",
      speciesEmoji: active?.speciesEmoji ?? "🥚",
      rarity: active?.rarity ?? "common",
      food: active?.food ?? 80,
      joy: active?.joy ?? 80,
      energy: active?.energy ?? 90,
      eaten: active?.eaten ?? 0,
      born: s.pets.find((p) => p.id === active?.id)?.born ?? Date.now(),
      ageDays: active?.ageDays ?? 0,
      status: topStatus,
      displayMode: active?.displayMode ?? "environment",
      roaming: active?.isRoamingNow ?? false,
      roamUnlocked: this.roamUnlocked(),
      roamDays: Math.min(this.state.streak, ROAM_DAYS),
      view,
      residents: Object.fromEntries(ALL_HABITATS.map((h) => [h, visSummaries.filter((p) => p.habitat === h).length])) as Record<Habitat, number>,
      pets: visSummaries,
      allOwnedPets: allSummaries,
      activePetId: active?.id ?? "",
      roamingCount: visSummaries.filter((p) => p.isRoamingNow).length,
      activeEgg: s.activeEgg ? { ...s.activeEgg } : null,
      initialEggGenerated: s.initialEggGenerated,
      aquariumHidden: s.aquariumHidden,
      lightsOff: s.lightsOff,
      sound: s.sound,
      music: s.music,
      hasBall: !!this.scene(view).ball,
      tankStep: this.tankStep(),
      tankW: this.w,
      tankH: this.h,
      tankFull: this.w >= 256,
      nextExpansionLevel: nextExpLv,
      gardenDays: garden,
      plants: plantsSprouted(garden),
      decorations: { ...s.decorations },
      roamSettings: { ...s.roamSettings },
      streak: s.streak,
      lifetimeDays: s.lifetimeDays,
      level: def.level,
      daysToNextLevel: daysUntilNextLevel(s.streak),
      levelTitle: def.title,
      levelBenefit: def.benefit,
      milestone: this.milestone,
      abilities: Object.fromEntries(
        ABILITIES.map((ab) => [ab.ability, { on: this.has(ab.ability), earned: earned >= ab.level }]),
      ) as Snapshot["abilities"],
      rarityWeights: { ...s.rarityWeights },
      speciesRarityMap: { ...s.speciesRarityMap },
      admin: { ...s.admin },
      appMode: s.admin.appMode ?? "dev",
      isDevMode: this.isDevMode(),
      errorLog: [...this.errorLog],
    };
  }
}
