export type PersonalityTrait =
  | "energy"
  | "curiosity"
  | "affection"
  | "playfulness"
  | "independence"
  | "sociability"
  | "boldness"
  | "patience"
  | "mischief"
  | "adaptability";

export type Personality = Record<PersonalityTrait, number>;

export const PERSONALITY_TRAITS: {
  id: PersonalityTrait;
  label: string;
  highWord: string;
  lowWord: string;
  hint: string;
}[] = [
  { id: "energy", label: "Energy", highWord: "Spirited", lowWord: "Mellow", hint: "Movement speed and stamina" },
  { id: "curiosity", label: "Curiosity", highWord: "Curious", lowWord: "Content", hint: "Investigates taps and cursor" },
  { id: "affection", label: "Affection", highWord: "Cuddly", lowWord: "Reserved", hint: "Follows cursor and loves petting" },
  { id: "playfulness", label: "Playfulness", highWord: "Playful", lowWord: "Serene", hint: "Ball chasing and spontaneous flips" },
  { id: "independence", label: "Independence", highWord: "Free-spirited", lowWord: "Clingy", hint: "Wanders widely on its own" },
  { id: "sociability", label: "Sociability", highWord: "Friendly", lowWord: "Shy", hint: "Greets and plays with other pets" },
  { id: "boldness", label: "Boldness", highWord: "Bold", lowWord: "Timid", hint: "Approaches fast cursor movements" },
  { id: "patience", label: "Patience", highWord: "Patient", lowWord: "Eager", hint: "Stays calm while waiting for treats" },
  { id: "mischief", label: "Mischief", highWord: "Cheeky", lowWord: "Polite", hint: "Blows extra bubbles and nudges pals" },
  { id: "adaptability", label: "Adaptability", highWord: "Adaptable", lowWord: "Cozy", hint: "Thrives in tank or desktop roaming" },
];

export interface PetExperience {
  feeding: number;
  playing: number;
  sleeping: number;
  exploring: number;
  nearOwner: number;
  independentWandering: number;
  socialInteractions: number;
  environmentalActivities: number;
}

export function freshExperience(): PetExperience {
  return {
    feeding: 0,
    playing: 0,
    sleeping: 0,
    exploring: 0,
    nearOwner: 0,
    independentWandering: 0,
    socialInteractions: 0,
    environmentalActivities: 0,
  };
}

export function sanitizeExperience(raw?: Partial<PetExperience> | null): PetExperience {
  const base = freshExperience();
  if (!raw) return base;
  for (const key of Object.keys(base) as (keyof PetExperience)[]) {
    const v = Number(raw[key]);
    if (Number.isFinite(v) && v >= 0) base[key] = v;
  }
  return base;
}

export function totalExperiencePoints(exp: PetExperience): number {
  return Math.floor(
    exp.feeding * 5 +
      exp.playing * 4 +
      exp.sleeping * 0.4 +
      exp.exploring * 0.3 +
      exp.nearOwner * 0.5 +
      exp.independentWandering * 0.25 +
      exp.socialInteractions * 6 +
      exp.environmentalActivities * 3,
  );
}

const clampTrait = (v: number) => Math.max(0, Math.min(100, Math.round(v)));

/** Generates 10 independently randomized attributes from 0 to 100. */
export function generateRandomPersonality(rng = Math.random): Personality {
  return {
    energy: Math.floor(rng() * 101),
    curiosity: Math.floor(rng() * 101),
    affection: Math.floor(rng() * 101),
    playfulness: Math.floor(rng() * 101),
    independence: Math.floor(rng() * 101),
    sociability: Math.floor(rng() * 101),
    boldness: Math.floor(rng() * 101),
    patience: Math.floor(rng() * 101),
    mischief: Math.floor(rng() * 101),
    adaptability: Math.floor(rng() * 101),
  };
}

/** Signature gentle personality for developer-exclusive Mochi when migrating an existing save. */
export function defaultMochiPersonality(): Personality {
  return {
    energy: 68,
    curiosity: 78,
    affection: 92,
    playfulness: 84,
    independence: 52,
    sociability: 86,
    boldness: 64,
    patience: 75,
    mischief: 58,
    adaptability: 88,
  };
}

export function sanitizePersonality(raw?: Partial<Personality> | null, fallback?: Personality): Personality {
  const base = fallback ? { ...fallback } : generateRandomPersonality();
  if (!raw) return base;
  for (const { id } of PERSONALITY_TRAITS) {
    const v = Number(raw[id]);
    if (Number.isFinite(v)) base[id] = clampTrait(v);
  }
  return base;
}

/**
 * Computes subtle behavioral development bonuses (+0..+15) earned from lived experience,
 * without mutating originalPersonality or modifiedPersonality.
 */
export function developmentBonuses(exp: PetExperience): Personality {
  const cap = (v: number) => Math.min(15, Math.round(v));
  return {
    energy: cap(exp.playing * 0.15 + exp.exploring * 0.02),
    curiosity: cap(exp.exploring * 0.03 + exp.environmentalActivities * 0.2),
    affection: cap(exp.nearOwner * 0.06 + exp.feeding * 0.25),
    playfulness: cap(exp.playing * 0.3),
    independence: cap(exp.independentWandering * 0.04),
    sociability: cap(exp.socialInteractions * 0.45),
    boldness: cap(exp.exploring * 0.025 + exp.nearOwner * 0.03),
    patience: cap(exp.sleeping * 0.04 + exp.feeding * 0.15),
    mischief: cap(exp.playing * 0.18 + exp.socialInteractions * 0.25),
    adaptability: cap(exp.environmentalActivities * 0.25 + exp.exploring * 0.02),
  };
}

/** Effective personality used by live pet AI = (modified ?? original) + experience development. */
export function effectivePersonality(
  original: Personality,
  modified: Personality | null,
  exp: PetExperience,
): Personality {
  const base = modified ?? original;
  const bonus = developmentBonuses(exp);
  const out = {} as Personality;
  for (const { id } of PERSONALITY_TRAITS) {
    out[id] = clampTrait(base[id] + bonus[id]);
  }
  return out;
}

/** Short human-readable personality summary for UI cards. */
export function personalitySummary(p: Personality): string {
  const sorted = [...PERSONALITY_TRAITS].sort((a, b) => p[b.id] - p[a.id]);
  const top1 = sorted[0];
  const top2 = sorted[1];
  return `${top1.highWord} & ${top2.highWord}`;
}
