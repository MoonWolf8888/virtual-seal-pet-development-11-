import { useEffect, useState, type ReactNode } from "react";
import type { CoatName } from "../pet/coats";
import { ABILITIES, GARDEN_FULL_DAYS, GARDEN_PLANTS } from "../pet/leveling";
import { PERSONALITY_TRAITS } from "../pet/personality";
import {
  PUBLIC_RARITIES,
  RARITY_META,
  isRarityValid,
  rarityTotal,
  type PublicRarity,
} from "../pet/rarity";
import { HABITATS, PUBLIC_SPECIES, type PublicSpeciesId } from "../pet/species";
import type { Snapshot, Trick, World } from "../pet/world";
import { SpeciesAvatar } from "./SpeciesAvatar";

interface Props {
  world: World;
  snap: Snapshot;
  act: (fn: () => void) => void;
  tucked: boolean;
  onTuck: (tucked: boolean) => void;
  onLock: () => void;
}

const TRICKS: [Trick, string][] = [
  ["roll", "🌀 barrel roll"],
  ["bark", "📣 voice"],
  ["clap", "👏 happy clap"],
  ["bubbles", "🫧 bubble storm"],
  ["breathe", "💨 get air"],
  ["fishRain", "🐟 fish rain"],
];

type AdminTab = "pets" | "soul" | "rarity" | "tank" | "debug";

export default function AdminPanel({ world, snap, act, tucked, onTuck, onLock }: Props) {
  const [tab, setTab] = useState<AdminTab>("pets");
  const [eggRarityChoice, setEggRarityChoice] = useState<"random" | PublicRarity>("random");

  // Pet creation state
  const [newSpecies, setNewSpecies] = useState<PublicSpeciesId>("bunny");
  const [newRarity, setNewRarity] = useState<PublicRarity>("common");
  const [newName, setNewName] = useState("");
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // Selected pet for Personality & Stats editor
  const [selectedPetId, setSelectedPetId] = useState<string>(snap.activePetId || "mochi-dev");
  const [showSaveJson, setShowSaveJson] = useState(false);

  useEffect(() => {
    if (!snap.allOwnedPets.some((p) => p.id === selectedPetId) && snap.allOwnedPets.length > 0) {
      setSelectedPetId(snap.activePetId || snap.allOwnedPets[0].id);
    }
  }, [snap.allOwnedPets, snap.activePetId, selectedPetId]);

  const targetPet =
    snap.allOwnedPets.find((p) => p.id === selectedPetId) ?? snap.allOwnedPets[0] ?? null;

  if (tucked) {
    return (
      <button
        type="button"
        onClick={() => onTuck(false)}
        className="pixel-font fixed right-3 bottom-3 z-40 rounded-full border border-amber-300/40 bg-slate-950/95 px-4 py-2 text-xs text-amber-200 shadow-lg"
      >
        ▲ admin ({snap.isDevMode ? "dev" : "public"})
      </button>
    );
  }

  const admin = snap.admin;
  const weightSum = rarityTotal(snap.rarityWeights);
  const weightsOk = isRarityValid(snap.rarityWeights);

  const handleHatchEgg = (instant: boolean) => {
    const forced = eggRarityChoice === "random" ? undefined : eggRarityChoice;
    act(() => world.hatchRandomEgg({ forcedRarity: forced, instant }));
  };

  return (
    <aside
      aria-label="Admin panel"
      className="pixel-font fixed inset-x-0 bottom-0 z-40 h-[54dvh] overflow-y-auto overscroll-contain border-t border-amber-300/30 bg-slate-950 text-slate-300 shadow-2xl lg:inset-y-0 lg:left-auto lg:h-auto lg:w-[390px] lg:border-t-0 lg:border-l"
    >
      {/* Top Sticky Header */}
      <div className="sticky top-0 z-20 flex items-center justify-between border-b border-white/10 bg-slate-950/95 px-4 py-3 backdrop-blur-xs">
        <h2 className="text-sm tracking-[0.25em] text-amber-300">ADMIN</h2>
        <div className="flex gap-2 text-xs">
          <Chip onClick={() => onTuck(true)}>hide</Chip>
          <Chip onClick={onLock}>🔒 lock</Chip>
        </div>
      </div>

      <div className="space-y-4 p-4">
        {/* 1. Mode Switcher: Dev Mode vs Public Mode */}
        <div className="rounded-2xl border border-cyan-400/20 bg-slate-900/90 p-3.5 shadow-lg shadow-black/40">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold tracking-wider text-cyan-200 uppercase">
              Application Mode
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                snap.isDevMode
                  ? "border border-purple-400/40 bg-purple-500/20 text-purple-200"
                  : "border border-emerald-400/40 bg-emerald-500/20 text-emerald-200"
              }`}
            >
              {snap.isDevMode ? "🛠️ Dev Mode" : "👥 Public Mode"}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-black/50 p-1">
            <button
              type="button"
              aria-pressed={snap.isDevMode}
              onClick={() => act(() => world.setAppMode("dev"))}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium transition ${
                snap.isDevMode
                  ? "border border-purple-400/50 bg-purple-600/30 text-purple-100"
                  : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
              }`}
            >
              <span>🛠️</span>
              <span>Dev Mode</span>
            </button>
            <button
              type="button"
              aria-pressed={!snap.isDevMode}
              onClick={() => act(() => world.setAppMode("public"))}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium transition ${
                !snap.isDevMode
                  ? "border border-emerald-400/50 bg-emerald-600/30 text-emerald-100"
                  : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
              }`}
            >
              <span>👥</span>
              <span>Public Mode</span>
            </button>
          </div>

          <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
            {snap.isDevMode
              ? "🛠️ Dev Mode: Developer cheats, overrides, and exclusive Mochi are active."
              : "👥 Public Mode: Cheats & Mochi are hidden so you experience public pets and egg hatching as a player."}
          </p>
        </div>

        {/* 2. Prominent Random Egg Hatcher (especially handy in Public Mode!) */}
        <div
          className={`rounded-2xl border p-3.5 shadow-lg ${
            !snap.isDevMode
              ? "border-emerald-300/45 bg-emerald-950/35"
              : "border-amber-300/25 bg-slate-900/75"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold tracking-wider text-amber-200 uppercase">
              🥚 Public Egg Hatcher
            </span>
            <select
              aria-label="Egg rarity pool"
              value={eggRarityChoice}
              onChange={(e) => setEggRarityChoice(e.target.value as "random" | PublicRarity)}
              className="rounded-lg border border-white/15 bg-slate-950 px-2 py-1 text-[10px] text-cyan-100 outline-none"
            >
              <option value="random">Random Rarity (%)</option>
              {PUBLIC_RARITIES.map((r) => (
                <option key={r} value={r}>
                  Force {RARITY_META[r].label}
                </option>
              ))}
            </select>
          </div>
          <p className="mt-1 text-[10px] text-slate-400">
            Rolls from the 10 public species (Bunny, Axolotl, Seal, Jellyfish, Manta Ray, Penguin, Swan, Otter, Duckling, Baby Whale). Never hatches Mochi.
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleHatchEgg(false)}
              className="rounded-xl border border-emerald-300/50 bg-emerald-400/20 px-2.5 py-2.5 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-400/30 active:translate-y-0.5"
            >
              🥚 Hatch Random Egg
            </button>
            <button
              type="button"
              onClick={() => handleHatchEgg(true)}
              className="rounded-xl border border-cyan-300/40 bg-cyan-400/15 px-2.5 py-2.5 text-xs text-cyan-100 transition hover:bg-cyan-400/25 active:translate-y-0.5"
            >
              ⚡ Instant Hatch
            </button>
          </div>
        </div>

        {/* Section Navigation Tabs */}
        <div className="grid grid-cols-5 gap-1 rounded-xl border border-white/10 bg-slate-900/80 p-1 text-[10px]">
          {(
            [
              ["pets", "🐾 Pets"],
              ["soul", "💫 Soul"],
              ["rarity", "🎲 Odds"],
              ["tank", "🏠 Homes"],
              ["debug", "🔧 Debug"],
            ] as [AdminTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`rounded-lg py-1.5 text-center transition ${
                tab === id ? "bg-amber-300/20 text-amber-200" : "text-slate-400 hover:bg-white/5"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* TAB 1: PET MANAGEMENT & EXCLUSIVE ANIMALS */}
        {tab === "pets" && (
          <div className="space-y-5">
            <Section title="create specific companion">
              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className="block">
                  <span className="mb-1 block text-[10px] text-slate-400">Species (10 Public)</span>
                  <select
                    value={newSpecies}
                    onChange={(e) => {
                      const sp = e.target.value as PublicSpeciesId;
                      setNewSpecies(sp);
                      setNewRarity(snap.speciesRarityMap[sp]);
                    }}
                    className="w-full rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs text-cyan-100"
                  >
                    {PUBLIC_SPECIES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.emoji} {s.name} ({HABITATS[s.habitat].name})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-[10px] text-slate-400">Rarity</span>
                  <select
                    value={newRarity}
                    onChange={(e) => setNewRarity(e.target.value as PublicRarity)}
                    className="w-full rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs text-cyan-100"
                  >
                    {PUBLIC_RARITIES.map((r) => (
                      <option key={r} value={r}>
                        {RARITY_META[r].label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={16}
                  placeholder="Optional custom name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="min-w-0 flex-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs text-cyan-100 outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    act(() =>
                      world.createPet({
                        species: newSpecies,
                        rarity: newRarity,
                        name: newName,
                      }),
                    );
                    setNewName("");
                  }}
                  className="rounded-lg border border-cyan-300/40 bg-cyan-400/20 px-3 py-1.5 text-xs text-cyan-100 hover:bg-cyan-400/30"
                >
                  + Add Pet
                </button>
              </div>
            </Section>

            <Section title={`owned pets (${snap.allOwnedPets.length})`}>
              <div className="space-y-2">
                {snap.allOwnedPets.map((pet) => {
                  const isSelected = pet.id === snap.activePetId;
                  const rMeta = RARITY_META[pet.rarity];
                  return (
                    <div
                      key={pet.id}
                      className={`rounded-xl border p-2.5 ${
                        isSelected ? "border-cyan-300/50 bg-cyan-400/10" : "border-white/10 bg-white/5"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <SpeciesAvatar species={pet.species} coat={pet.coat} sizePx={40} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <input
                              value={pet.name}
                              maxLength={16}
                              aria-label={`Rename ${pet.name}`}
                              onChange={(e) => act(() => world.renamePet(pet.id, e.target.value))}
                              className="w-24 rounded border border-transparent bg-transparent px-1 text-xs font-semibold text-cyan-100 outline-none hover:border-white/20 focus:border-cyan-300"
                            />
                            <span className={`rounded-full border px-1.5 py-0.5 text-[9px] ${rMeta.badgeClass}`}>
                              {rMeta.label}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {pet.speciesName} · Lv {pet.level} · {pet.displayMode === "roam" ? "🌊 Roam" : `${HABITATS[pet.habitat].emoji} ${HABITATS[pet.habitat].name}`}
                          </div>
                        </div>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
                        <Chip
                          onClick={() => {
                            setSelectedPetId(pet.id);
                            act(() => world.selectPet(pet.id));
                          }}
                        >
                          {isSelected ? "✓ Active" : "Select"}
                        </Chip>
                        <Chip
                          onClick={() => {
                            setSelectedPetId(pet.id);
                            setTab("soul");
                          }}
                        >
                          Edit Soul
                        </Chip>
                        <Chip
                          onClick={() =>
                            act(() =>
                              world.setPetDisplayMode(
                                pet.id,
                                pet.displayMode === "roam" ? "environment" : "roam",
                              ),
                            )
                          }
                        >
                          {pet.displayMode === "roam" ? "Send Home" : "To Desktop"}
                        </Chip>
                        {!pet.isExclusive && (
                          <>
                            <Chip onClick={() => act(() => world.duplicatePet(pet.id))}>Clone</Chip>
                            <button
                              type="button"
                              onBlur={() => setConfirmRemoveId(null)}
                              onClick={() => {
                                if (confirmRemoveId !== pet.id) {
                                  setConfirmRemoveId(pet.id);
                                  return;
                                }
                                setConfirmRemoveId(null);
                                act(() => world.removePet(pet.id));
                              }}
                              className="rounded-lg border border-rose-400/30 px-2 py-1 text-[10px] text-rose-300 hover:bg-rose-500/15"
                            >
                              {confirmRemoveId === pet.id ? "Confirm?" : "Remove"}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Section>

            <Section title="exclusive animals">
              <div className="rounded-xl border border-cyan-300/25 bg-cyan-400/5 p-3 text-[11px] leading-relaxed text-slate-300">
                <div className="font-semibold text-cyan-200">🤍 Mochi (Developer-Exclusive Seal)</div>
                <p className="mt-1 text-[10px] text-slate-400">
                  Mochi's identity is permanently protected, visible in Dev Mode, hidden in Public Mode, and strictly excluded from all public egg pools.
                </p>
                <div className="mt-2">
                  <Chip onClick={() => act(() => world.ensureMochiExists())}>Verify Mochi Present</Chip>
                </div>
              </div>
            </Section>
          </div>
        )}

        {/* TAB 2: PERSONALITY EDITOR & PET STATISTICS */}
        {tab === "soul" && targetPet && (
          <div className="space-y-5">
            <label className="block">
              <span className="mb-1 block text-[10px] tracking-wider text-cyan-300 uppercase">
                Editing Companion
              </span>
              <select
                value={targetPet.id}
                onChange={(e) => setSelectedPetId(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs text-cyan-100"
              >
                {snap.allOwnedPets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.speciesEmoji} {p.name} ({p.speciesName} · {RARITY_META[p.rarity].label})
                  </option>
                ))}
              </select>
            </label>

            <Section title="personality editor (0–100)">
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>Summary: {targetPet.personalityTag}</span>
                <span>{targetPet.modifiedPersonality ? "Modified Active" : "Original Active"}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Chip onClick={() => act(() => world.randomizePetPersonality(targetPet.id))}>
                  🎲 Randomize All 10
                </Chip>
                <Chip onClick={() => act(() => world.restoreOriginalPersonality(targetPet.id))}>
                  ↩ Restore Original
                </Chip>
              </div>
              <div className="space-y-2.5 pt-1">
                {PERSONALITY_TRAITS.map((t) => {
                  const orig = targetPet.originalPersonality[t.id];
                  const cur = (targetPet.modifiedPersonality ?? targetPet.originalPersonality)[t.id];
                  const bonus = targetPet.developmentBonus[t.id];
                  return (
                    <Slider
                      key={t.id}
                      label={t.label}
                      value={cur}
                      max={100}
                      readout={`${cur} (orig ${orig}${bonus ? ` +${bonus} xp` : ""})`}
                      hint={t.hint}
                      onChange={(v) => act(() => world.setPetPersonalityTrait(targetPet.id, t.id, v))}
                    />
                  );
                })}
              </div>
            </Section>

            <Section title="pet statistics & look">
              <Slider
                label="Tummy"
                value={Math.round(targetPet.food)}
                max={100}
                readout={`${Math.round(targetPet.food)}%`}
                hint="Fullness meter"
                onChange={(food) => act(() => world.setPetStats(targetPet.id, { food }))}
              />
              <Slider
                label="Joy"
                value={Math.round(targetPet.joy)}
                max={100}
                readout={`${Math.round(targetPet.joy)}%`}
                hint="Happiness meter"
                onChange={(joy) => act(() => world.setPetStats(targetPet.id, { joy }))}
              />
              <Slider
                label="Energy"
                value={Math.round(targetPet.energy)}
                max={100}
                readout={`${Math.round(targetPet.energy)}%`}
                hint="Stamina meter"
                onChange={(energy) => act(() => world.setPetStats(targetPet.id, { energy }))}
              />
              <div className="grid grid-cols-3 gap-2">
                <Chip onClick={() => act(() => world.fillMeters(targetPet.id))}>Fill 100%</Chip>
                <Chip onClick={() => act(() => world.setPetStats(targetPet.id, { level: targetPet.level + 1 }))}>
                  Lv +1 ({targetPet.level})
                </Chip>
                <Chip onClick={() => act(() => world.setPetStats(targetPet.id, { bonusXp: 25 }))}>
                  +25 XP ({targetPet.xp})
                </Chip>
              </div>
              <Choice
                label="Size"
                options={["tiny", "normal", "giant"]}
                value={targetPet.size}
                onChange={(size) => act(() => world.setPetStats(targetPet.id, { size }))}
              />
              <Choice
                label="Coat Override"
                options={["natural", "white", "ocean", "gold", "pink", "disco"]}
                value={targetPet.coat ?? "natural"}
                onChange={(c) => {
                  const coatVal = c === "natural" ? null : (c as CoatName);
                  act(() => {
                    if (targetPet.species === "mochi" && coatVal) {
                      world.setAdmin({ coat: coatVal });
                    }
                    world.setPetStats(targetPet.id, { coat: coatVal });
                  });
                }}
              />
            </Section>
          </div>
        )}

        {/* TAB 3: RARITY & PROGRESSION MANAGEMENT */}
        {tab === "rarity" && (
          <div className="space-y-5">
            <Section title="rarity probabilities">
              <div
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] ${
                  weightsOk
                    ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-200"
                    : "border-amber-400/40 bg-amber-400/15 text-amber-200"
                }`}
              >
                Total Probability: <strong>{weightSum}%</strong>{" "}
                {weightsOk ? "✓ Balanced (100%)" : "(Auto-normalized when rolling)"}
              </div>
              {PUBLIC_RARITIES.map((r) => (
                <Slider
                  key={r}
                  label={RARITY_META[r].label}
                  value={snap.rarityWeights[r]}
                  max={100}
                  readout={`${snap.rarityWeights[r]}%`}
                  hint=""
                  onChange={(v) =>
                    act(() => world.setRarityWeights({ ...snap.rarityWeights, [r]: v }))
                  }
                />
              ))}
              <Chip onClick={() => act(() => world.resetRarityWeights())}>
                Reset Default Probabilities (45/25/15/9/5/1)
              </Chip>
            </Section>

            <Section title="species rarity assignments">
              <div className="space-y-1.5">
                {PUBLIC_SPECIES.map((sp) => (
                  <div key={sp.id} className="flex items-center justify-between gap-2 text-xs">
                    <span>
                      {sp.emoji} {sp.name}
                    </span>
                    <select
                      value={snap.speciesRarityMap[sp.id as PublicSpeciesId]}
                      onChange={(e) =>
                        act(() =>
                          world.setSpeciesRarity(
                            sp.id as PublicSpeciesId,
                            e.target.value as PublicRarity,
                          ),
                        )
                      }
                      className="rounded-lg border border-white/15 bg-slate-900 px-2 py-1 text-[11px] text-cyan-100"
                    >
                      {PUBLIC_RARITIES.map((r) => (
                        <option key={r} value={r}>
                          {RARITY_META[r].label}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </Section>

            <Section title="consecutive-day progression">
              <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-[11px] text-slate-300">
                <div>🔥 Current Streak: {snap.streak}d</div>
                <div>📅 Lifetime Active Days: {snap.lifetimeDays}d (never resets)</div>
                <div>⭐ Earned Level: Lv {snap.level} (next in {snap.daysToNextLevel}d)</div>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[-1, 1, 5, 25].map((d) => (
                  <Chip key={d} onClick={() => act(() => world.shiftStreak(d))}>
                    {d > 0 ? `+${d}d` : `${d}d`}
                  </Chip>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Chip onClick={() => act(() => world.testLevelReward())}>🎁 Test Level Up</Chip>
                <Chip onClick={() => act(() => world.testAquariumExpansion())}>
                  🫧 Test Milestone Expand
                </Chip>
              </div>
            </Section>
          </div>
        )}

        {/* TAB 4: AQUARIUM EDITOR, DISPLAY & HACKS */}
        {tab === "tank" && (
          <div className="space-y-5">
            <div className="grid grid-cols-[2fr_1fr] gap-2">
              <button
                type="button"
                onClick={() => act(() => world.unlockEverything())}
                className="rounded-xl border border-amber-300/60 bg-amber-300/20 py-2.5 text-xs text-amber-100 hover:bg-amber-300/30"
              >
                ✨ unlock everything
              </button>
              <Chip onClick={() => act(() => world.backToNormal())}>back to normal</Chip>
            </div>

            <Section title="display management">
              <Switch
                label="Hide Homes"
                hint="Hides every home without forcing pets into roaming"
                checked={snap.aquariumHidden}
                onChange={(v) => act(() => world.setAquariumHidden(v))}
              />
              <Switch
                label="Enable Desktop Roaming"
                hint="Master switch: allow pets in Roam mode to wander on screen"
                checked={snap.roamSettings.enabled}
                onChange={(v) => act(() => world.setRoamSettings({ enabled: v }))}
              />
              <Switch
                label="Unlock Roaming Early (dev)"
                hint={`Normally earned with a 30-day streak · current ${snap.roamDays}/30`}
                checked={snap.roamUnlocked}
                onChange={(v) => act(() => world.setAdmin({ roam: v }))}
              />
              <Switch
                label="Desktop Pet Visibility"
                hint="Show or hide roaming companions"
                checked={snap.roamSettings.desktopVisible}
                onChange={(v) => act(() => world.setRoamSettings({ desktopVisible: v }))}
              />
            </Section>

            <Section title="home size & aquarium decorations">
              <Slider
                label="Custom Width"
                value={snap.tankW}
                min={128}
                max={256}
                readout={`${snap.tankW}px`}
                hint="Milestone expansions happen at Lv 5, 10, 15, 20..."
                onChange={(w) => act(() => world.setCustomAquariumDimensions(w, snap.tankH))}
              />
              <Slider
                label="Custom Height"
                value={snap.tankH}
                min={128}
                max={176}
                readout={`${snap.tankH}px`}
                hint=""
                onChange={(h) => act(() => world.setCustomAquariumDimensions(snap.tankW, h))}
              />
              <Slider
                label="Seabed Garden"
                value={Math.min(snap.gardenDays, GARDEN_FULL_DAYS)}
                max={GARDEN_FULL_DAYS}
                readout={`${snap.plants}/${GARDEN_PLANTS} plants`}
                hint="Kelp, coral, anemones & glowing bulbs"
                onChange={(garden) => act(() => world.setAdmin({ garden }))}
              />
              <Switch
                label="Classic Seaweed"
                hint="Center swaying seaweed stalks"
                checked={snap.decorations.showClassicSeaweed}
                onChange={(v) => act(() => world.setDecorations({ showClassicSeaweed: v }))}
              />
              <Switch
                label="Seabed Pebbles"
                hint="Decorative floor stones"
                checked={snap.decorations.showPebbles}
                onChange={(v) => act(() => world.setDecorations({ showPebbles: v }))}
              />
            </Section>

            <Section title="abilities & dev hacks">
              {ABILITIES.map(({ ability, level, title, benefit }) => {
                const { on, earned } = snap.abilities[ability];
                return (
                  <Switch
                    key={ability}
                    label={title}
                    hint={benefit}
                    tag={`Lv ${level} · ${earned ? "earned" : on ? "unlocked" : "locked"}`}
                    checked={on}
                    onChange={(next) => act(() => world.setAbility(ability, next))}
                  />
                );
              })}
              <Switch
                label="Endless tummy"
                hint="Never gets hungry (Dev Mode)"
                checked={admin.endlessFood}
                onChange={(v) => act(() => world.setAdmin({ endlessFood: v }))}
              />
              <Switch
                label="Endless joy"
                hint="Always happy (Dev Mode)"
                checked={admin.endlessJoy}
                onChange={(v) => act(() => world.setAdmin({ endlessJoy: v }))}
              />
              <Switch
                label="Endless energy"
                hint="Never sleepy (Dev Mode)"
                checked={admin.endlessEnergy}
                onChange={(v) => act(() => world.setAdmin({ endlessEnergy: v }))}
              />
              <Switch
                label="Turbo swim"
                hint="Zoom zoom (Dev Mode)"
                checked={admin.turbo}
                onChange={(v) => act(() => world.setAdmin({ turbo: v }))}
              />
            </Section>
          </div>
        )}

        {/* TAB 5: DEBUGGING & SAVE DATA */}
        {tab === "debug" && (
          <div className="space-y-5">
            <Section title="test animations & behavior">
              <div className="grid grid-cols-4 gap-1.5">
                {(["idle", "move", "sleep", "play"] as const).map((anim) => (
                  <Chip
                    key={anim}
                    onClick={() => act(() => world.triggerDebugAnim(snap.activePetId, anim))}
                  >
                    {anim}
                  </Chip>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {TRICKS.map(([id, label]) => (
                  <Chip key={id} onClick={() => act(() => world.trick(id))}>
                    {label}
                  </Chip>
                ))}
              </div>
              <Chip onClick={() => act(() => world.triggerSocialInteraction())}>
                💬 Test Multi-Pet Social Interaction
              </Chip>
            </Section>

            <Section title="save data & backups">
              <div className="grid grid-cols-2 gap-2">
                <Chip onClick={() => setShowSaveJson((v) => !v)}>
                  {showSaveJson ? "Hide Save JSON" : "Inspect Save JSON"}
                </Chip>
                <Chip onClick={() => act(() => world.restoreFromBackup())}>
                  ↩ Restore Backup
                </Chip>
              </div>
              {showSaveJson && (
                <pre className="max-h-48 overflow-auto rounded-xl border border-white/10 bg-black/70 p-2.5 text-[9px] text-cyan-200">
                  {world.exportSaveJson()}
                </pre>
              )}
              <button
                type="button"
                onBlur={() => setConfirmReset(false)}
                onClick={() => {
                  if (!confirmReset) return setConfirmReset(true);
                  setConfirmReset(false);
                  act(() => world.resetSeal());
                }}
                className="w-full rounded-lg border border-rose-400/30 py-2 text-xs text-rose-300 hover:bg-rose-500/10"
              >
                {confirmReset ? "tap again to erase all data" : "factory reset save"}
              </button>
            </Section>

            <Section title="error log">
              {snap.errorLog.length === 0 ? (
                <p className="rounded-lg border border-white/10 bg-white/5 p-2.5 text-[10px] text-emerald-300">
                  ✓ No runtime or save errors recorded.
                </p>
              ) : (
                <div className="space-y-1 rounded-lg border border-rose-400/30 bg-rose-950/30 p-2 text-[10px] text-rose-200">
                  {snap.errorLog.map((err, i) => (
                    <div key={i}>{err}</div>
                  ))}
                </div>
              )}
            </Section>
          </div>
        )}
      </div>
    </aside>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-[10px] tracking-[0.25em] text-cyan-300/80 uppercase">{title}</h3>
      <div className="space-y-2.5">{children}</div>
    </section>
  );
}

function Chip({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-xs text-slate-300 hover:border-cyan-300/40 hover:bg-cyan-400/10 active:translate-y-0.5"
    >
      {children}
    </button>
  );
}

function Switch({
  label,
  hint,
  tag,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  tag?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center gap-3 text-left"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-xs text-slate-200">
          {label}
          {tag && <span className="ml-2 text-[10px] text-slate-500">{tag}</span>}
        </span>
        <span className="block text-[10px] leading-snug text-slate-500">{hint}</span>
      </span>
      <span className={`relative h-5 w-9 shrink-0 rounded-full transition ${checked ? "bg-cyan-400" : "bg-white/15"}`}>
        <span className={`absolute top-0.5 size-4 rounded-full bg-white transition-all ${checked ? "left-4.5" : "left-0.5"}`} />
      </span>
    </button>
  );
}

function Slider({
  label,
  value,
  min = 0,
  max,
  readout,
  hint,
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max: number;
  readout: string;
  hint: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 flex justify-between gap-2 text-xs">
        <span className="text-slate-200">{label}</span>
        <span className="text-cyan-200">{readout}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-cyan-400"
        aria-label={label}
      />
      {hint && <span className="block text-[10px] text-slate-500">{hint}</span>}
    </label>
  );
}

function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: T[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label}>
      <div className="mb-1.5 text-xs">{label}</div>
      <div className="flex flex-wrap overflow-hidden rounded-lg border border-white/10">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === value}
            onClick={() => onChange(option)}
            className={`flex-1 px-1.5 py-1.5 text-[11px] ${
              option === value ? "bg-cyan-400/25 text-cyan-100" : "text-slate-400 hover:bg-white/5"
            }`}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}
