import levelsJson from "./levels.json";

export type AbilityId = "bigMeals" | "slowHunger" | "charmer" | "scarf" | "bubbles" | "crown" | "legend";

export interface LevelDef {
  level: number;
  days: number;
  title: string;
  benefit: string;
  ability?: AbilityId;
}

export const LEVELS = (levelsJson as { levels: LevelDef[] }).levels;

export const MAX_LEVEL = LEVELS[LEVELS.length - 1].level;

/** Levels that hand out a lasting ability. */
export const ABILITIES = LEVELS.filter((l): l is LevelDef & { ability: AbilityId } => !!l.ability);

export const DAYS_PER_LEVEL = 5;

export function levelByNumber(level: number): LevelDef {
  const clamped = Math.max(1, Math.floor(level));
  const exact = LEVELS.find((l) => l.level === clamped);
  if (exact) return exact;
  if (clamped > MAX_LEVEL) {
    return {
      level: clamped,
      days: clamped * DAYS_PER_LEVEL,
      title: clamped >= 20 ? "Mythic Keeper" : clamped >= 15 ? "Starlight Keeper" : "Companion Master",
      benefit: clamped % 5 === 0 ? "Milestone aquarium expansion unlocked!" : "All companion perks active",
    };
  }
  return LEVELS[0];
}

export function daysUntilNextLevel(streak: number): number {
  const s = Math.max(0, Math.floor(streak));
  const rem = s % DAYS_PER_LEVEL;
  return rem === 0 ? DAYS_PER_LEVEL : DAYS_PER_LEVEL - rem;
}

export function isMilestoneExpansionLevel(level: number): boolean {
  return level >= 5 && level % 5 === 0;
}

export const MILESTONE_TANK_SIZES: { w: number; h: number }[] = [
  { w: 128, h: 128 }, // Tier 0 (Levels 1-4)
  { w: 150, h: 134 }, // Tier 1 (Level 5)
  { w: 172, h: 140 }, // Tier 2 (Level 10)
  { w: 194, h: 146 }, // Tier 3 (Level 15)
  { w: 216, h: 151 }, // Tier 4 (Level 20)
  { w: 236, h: 156 }, // Tier 5 (Level 25)
  { w: 256, h: 160 }, // Tier 6+ (Level 30+)
];

export function expansionTierForLevel(level: number): number {
  return Math.max(0, Math.floor(Math.max(1, level) / 5));
}

export function tankSizeForExpansionTier(tier: number): { w: number; h: number } {
  const idx = Math.max(0, Math.min(MILESTONE_TANK_SIZES.length - 1, Math.floor(tier)));
  return { ...MILESTONE_TANK_SIZES[idx] };
}

export function levelFor(streak: number): LevelDef {
  let best = LEVELS[0];
  for (const l of LEVELS) if (streak >= l.days) best = l;
  return best;
}

export function todayStr(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function shiftDay(dayStr: string, offset: number): string {
  const [y, m, d] = dayStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + offset);
  return todayStr(dt);
}

export interface LoginTransition {
  /** How long the streak played for, after this login counts. */
  streak: number;
  /** Previous level of the seal. */
  prevLevel: number;
  /** New level after this login. */
  newLevel: number;
  def: LevelDef;
  /** True the very first time the seal is ever seen. */
  firstEver: boolean;
}

/**
 * Decides how a login on `today` changes the player's streak.
 * Returns null when the seal has already logged in today.
 */
export function loginTransition(
  lastDay: string,
  lastStreak: number,
  today = todayStr(),
): LoginTransition | null {
  if (lastDay === today) return null;
  if (!lastDay) {
    return { streak: 1, prevLevel: 1, newLevel: 1, def: levelFor(1), firstEver: true };
  }
  const yesterday = shiftDay(today, -1);
  const streak = lastDay === yesterday ? lastStreak + 1 : 1;
  const prevLevel = levelFor(lastStreak).level;
  const def = levelFor(streak);
  return { streak, prevLevel, newLevel: def.level, def, firstEver: false };
}

/** True when the seal has just earned a new level this login. */
export function levelUp(t: LoginTransition): boolean {
  return !t.firstEver && t.newLevel > t.prevLevel;
}

export function levelLabel(def: LevelDef): string {
  return `Lv ${def.level} · ${def.title}`;
}

/* ---------- tank & garden ---------- */

/** The tank grows one step for every 5 streak days, until a full year. */
export const TANK_STEP_DAYS = 5;
export const TANK_MAX_DAYS = 365;
export const TANK_MAX_STEP = Math.floor(TANK_MAX_DAYS / TANK_STEP_DAYS); // 73

/** Streak days needed before the seal may leave the tank. */
export const ROAM_DAYS = 30;

/** Tank size in tank pixels: from the original cube to twice as wide. */
export const TANK_START = { w: 128, h: 128 };
export const TANK_FULL = { w: 256, h: 160 };

export function tankStepFor(streak: number): number {
  return Math.min(TANK_MAX_STEP, Math.floor(Math.max(0, streak) / TANK_STEP_DAYS));
}

export function tankSize(step: number): { w: number; h: number } {
  const t = Math.max(0, Math.min(TANK_MAX_STEP, step)) / TANK_MAX_STEP;
  return {
    w: Math.round(TANK_START.w + (TANK_FULL.w - TANK_START.w) * t),
    h: Math.round(TANK_START.h + (TANK_FULL.h - TANK_START.h) * t),
  };
}

/** Days until the next expansion, or null once the tank is full size. */
export function daysToNextTank(streak: number): number | null {
  if (tankStepFor(streak) >= TANK_MAX_STEP) return null;
  return TANK_STEP_DAYS - (Math.max(0, streak) % TANK_STEP_DAYS);
}

/** Plants only start growing once the tank is fully grown. */
export function gardenDaysFor(streak: number): number {
  return Math.max(0, streak - TANK_MAX_DAYS);
}

export const GARDEN_PLANTS = 40;
export const PLANT_GROW_DAYS = 6;

/** Garden day on which plant number `order` sprouts: about three every two days. */
export function plantSproutDay(order: number): number {
  return 1 + Math.floor(order / 1.5);
}

export const GARDEN_FULL_DAYS = plantSproutDay(GARDEN_PLANTS - 1) + PLANT_GROW_DAYS - 1;

export function plantsSprouted(gardenDays: number): number {
  let count = 0;
  for (let i = 0; i < GARDEN_PLANTS; i++) if (gardenDays >= plantSproutDay(i)) count++;
  return count;
}
