import { useState } from "react";
import { PERSONALITY_TRAITS } from "../pet/personality";
import { RARITY_META } from "../pet/rarity";
import { HABITATS } from "../pet/species";
import type { PetSummary, Snapshot, World } from "../pet/world";
import { SpeciesAvatar } from "./SpeciesAvatar";

interface Props {
  world: World;
  snap: Snapshot;
  act: (fn: () => void) => void;
  onClose: () => void;
}

export default function PetProfileModal({ world, snap, act, onClose }: Props) {
  const [tab, setTab] = useState<"pets" | "personality" | "roaming">("pets");
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const activePet: PetSummary | null =
    snap.pets.find((p) => p.id === snap.activePetId) ?? snap.pets[0] ?? null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label="Companion collection and profile"
    >
      <div className="pixel-font flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-cyan-200/25 bg-slate-950 text-slate-200 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold tracking-wider text-cyan-200 uppercase">
              Companions ({snap.pets.length})
            </h2>
            <p className="text-[10px] text-slate-400">
              {snap.roamingCount} roaming desktop · {Object.values(snap.residents).filter(Boolean).length} homes lived in
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/10 px-2.5 py-1 text-xs text-slate-400 hover:bg-white/5 hover:text-slate-200"
          >
            ✕ close
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 gap-1 border-b border-white/10 bg-slate-900/60 p-1.5 text-xs">
          <button
            type="button"
            onClick={() => setTab("pets")}
            className={`rounded-lg py-1.5 transition ${tab === "pets" ? "bg-cyan-400/20 text-cyan-100" : "text-slate-400 hover:bg-white/5"}`}
          >
            🐾 My Pets
          </button>
          <button
            type="button"
            onClick={() => setTab("personality")}
            className={`rounded-lg py-1.5 transition ${tab === "personality" ? "bg-cyan-400/20 text-cyan-100" : "text-slate-400 hover:bg-white/5"}`}
          >
            💫 Personality
          </button>
          <button
            type="button"
            onClick={() => setTab("roaming")}
            className={`rounded-lg py-1.5 transition ${tab === "roaming" ? "bg-cyan-400/20 text-cyan-100" : "text-slate-400 hover:bg-white/5"}`}
          >
            🖥️ Desktop Settings
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {tab === "pets" && (
            <div className="space-y-2.5">
              {snap.pets.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">
                  No companions hatched yet! Hatch your mystery egg to meet your first friend.
                </p>
              ) : (
                snap.pets.map((pet) => {
                  const selected = pet.id === snap.activePetId;
                  const rarity = RARITY_META[pet.rarity];
                  const canRemove = !pet.isExclusive && snap.pets.length > 1;
                  return (
                    <div
                      key={pet.id}
                      className={`rounded-xl border p-3 transition ${
                        selected
                          ? "border-cyan-300/50 bg-cyan-400/10"
                          : "border-white/10 bg-white/5 hover:border-white/20"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => act(() => world.selectPet(pet.id))}
                          className="flex shrink-0 items-center justify-center rounded-xl border border-white/10 bg-slate-900/90 p-1.5"
                          title={`Select ${pet.name}`}
                        >
                          <SpeciesAvatar
                            species={pet.species}
                            coat={pet.coat}
                            crown={snap.abilities.crown?.on}
                            scarf={snap.abilities.scarf?.on}
                            animate={selected}
                            sizePx={48}
                          />
                        </button>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => act(() => world.selectPet(pet.id))}
                              className="truncate text-sm font-semibold text-cyan-100 hover:underline"
                            >
                              {pet.name}
                            </button>
                            <span className={`rounded-full border px-2 py-0.5 text-[10px] ${rarity.badgeClass}`}>
                              {rarity.label}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              Lv {pet.level} · {pet.speciesName}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-amber-200/90">{pet.personalityTag}</p>
                          <div className="mt-1.5 flex flex-wrap gap-3 text-[10px] text-slate-400">
                            <span>🐟 {Math.round(pet.food)}%</span>
                            <span>💖 {Math.round(pet.joy)}%</span>
                            <span>⚡ {Math.round(pet.energy)}%</span>
                            <span>✨ {pet.xp} XP</span>
                          </div>
                        </div>
                      </div>

                      {/* Independent Display Mode + Actions */}
                      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2 text-[11px]">
                        <div className="flex gap-1 rounded-lg border border-white/10 bg-black/30 p-0.5">
                          <button
                            type="button"
                            onClick={() => act(() => world.setPetDisplayMode(pet.id, "environment"))}
                            className={`rounded-md px-2.5 py-1 transition ${
                              pet.displayMode === "environment"
                                ? "bg-cyan-400/25 text-cyan-100"
                                : "text-slate-400 hover:text-slate-200"
                            }`}
                          >
                            {HABITATS[pet.habitat].emoji} {HABITATS[pet.habitat].name}
                          </button>
                          <button
                            type="button"
                            onClick={() => act(() => world.setPetDisplayMode(pet.id, "roam"))}
                            title={
                              snap.roamUnlocked
                                ? "Let this pet roam over the whole desktop"
                                : `Unlock at a 30-day streak (${snap.roamDays}/30)`
                            }
                            className={`rounded-md px-2.5 py-1 transition ${
                              pet.displayMode === "roam"
                                ? "bg-purple-400/25 text-purple-100"
                                : snap.roamUnlocked
                                  ? "text-slate-400 hover:text-slate-200"
                                  : "text-slate-500 hover:text-slate-300"
                            }`}
                          >
                            {snap.roamUnlocked ? "🌊 Roam Desktop" : `🔒 Roam ${snap.roamDays}/30`}
                          </button>
                        </div>

                        {canRemove && (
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
                            className="rounded-lg border border-rose-400/30 px-2.5 py-1 text-[10px] text-rose-300 hover:bg-rose-500/15"
                          >
                            {confirmRemoveId === pet.id ? "Confirm release?" : "Release"}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === "personality" && activePet && (
            <div className="space-y-4">
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-3">
                <SpeciesAvatar species={activePet.species} coat={activePet.coat} animate sizePx={52} />
                <div>
                  <div className="text-sm font-semibold text-cyan-100">
                    {activePet.name} · {activePet.speciesName}
                  </div>
                  <div className="text-xs text-amber-200">{activePet.personalityTag}</div>
                  <div className="mt-0.5 text-[10px] text-slate-400">
                    Age: {activePet.ageDays === 0 ? "Hatched today" : `${activePet.ageDays}d`} · Total XP: {activePet.xp}
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between text-[11px]">
                  <span className="tracking-wider text-cyan-300 uppercase">10 Innate Traits + Growth</span>
                  <span className="text-[10px] text-slate-400">Permanent soul + lived experience</span>
                </div>
                <div className="space-y-2">
                  {PERSONALITY_TRAITS.map((t) => {
                    const base = (activePet.modifiedPersonality ?? activePet.originalPersonality)[t.id];
                    const bonus = activePet.developmentBonus[t.id];
                    const total = activePet.effectivePersonality[t.id];
                    return (
                      <div key={t.id} className="text-xs">
                        <div className="mb-0.5 flex justify-between">
                          <span className="text-slate-200">
                            {t.label}{" "}
                            <span className="text-[10px] text-slate-500">· {t.hint}</span>
                          </span>
                          <span className="text-cyan-200">
                            {base}
                            {bonus > 0 && <span className="text-emerald-300"> +{bonus}</span>}
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-white/10">
                          <div className="h-full rounded-full bg-cyan-400" style={{ width: `${total}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="mb-2 text-[11px] tracking-wider text-cyan-300 uppercase">
                  Experience & Memories
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-300">
                  <div>🐟 Meals eaten: {Math.floor(activePet.experience.feeding)}</div>
                  <div>⚽ Play sessions: {Math.floor(activePet.experience.playing)}</div>
                  <div>💤 Restful sleep: {Math.floor(activePet.experience.sleeping)}s</div>
                  <div>🧭 Desktop exploring: {Math.floor(activePet.experience.exploring)}s</div>
                  <div>🫶 Near owner: {Math.floor(activePet.experience.nearOwner)}s</div>
                  <div>🌿 Solo wandering: {Math.floor(activePet.experience.independentWandering)}s</div>
                  <div>💬 Pet friendships: {Math.floor(activePet.experience.socialInteractions)}</div>
                  <div>🏡 Home activities: {Math.floor(activePet.experience.environmentalActivities)}</div>
                </div>
              </div>
            </div>
          )}

          {tab === "roaming" && (
            <div className="space-y-4 text-xs">
              <p className="text-[11px] leading-relaxed text-slate-400">
                Customize how roaming companions behave on your desktop so they stay cozy and unobtrusive.
              </p>

              <label className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 p-3">
                <div>
                  <div className="text-slate-200">Pet Chatter</div>
                  <div className="text-[10px] text-slate-400">Little speech bubbles from your pets now and then</div>
                </div>
                <input
                  type="checkbox"
                  checked={snap.roamSettings.chatter}
                  onChange={(e) => act(() => world.setRoamSettings({ chatter: e.target.checked }))}
                  className="size-4 accent-cyan-400"
                />
              </label>

              <label className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 p-3">
                <div>
                  <div className="text-slate-200">Enable Desktop Roaming</div>
                  <div className="text-[10px] text-slate-400">Allow pets set to Roam mode to swim on screen</div>
                </div>
                <input
                  type="checkbox"
                  checked={snap.roamSettings.enabled}
                  onChange={(e) => act(() => world.setRoamSettings({ enabled: e.target.checked }))}
                  className="size-4 accent-cyan-400"
                />
              </label>

              <label className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 p-3">
                <div>
                  <div className="text-slate-200">Desktop Pet Visibility</div>
                  <div className="text-[10px] text-slate-400">Temporarily hide or show roaming companions</div>
                </div>
                <input
                  type="checkbox"
                  checked={snap.roamSettings.desktopVisible}
                  onChange={(e) => act(() => world.setRoamSettings({ desktopVisible: e.target.checked }))}
                  className="size-4 accent-cyan-400"
                />
              </label>

              <label className="block rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="mb-1 flex justify-between">
                  <span>Max Simultaneous Roaming Pets</span>
                  <span className="text-cyan-200">{snap.roamSettings.maxRoamingPets}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={10}
                  step={1}
                  value={snap.roamSettings.maxRoamingPets}
                  onChange={(e) => act(() => world.setRoamSettings({ maxRoamingPets: Number(e.target.value) }))}
                  className="w-full accent-cyan-400"
                />
              </label>

              <label className="block rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="mb-1 flex justify-between">
                  <span>Movement Frequency</span>
                  <span className="text-cyan-200">{snap.roamSettings.movementFrequency.toFixed(1)}×</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={2.0}
                  step={0.1}
                  value={snap.roamSettings.movementFrequency}
                  onChange={(e) => act(() => world.setRoamSettings({ movementFrequency: Number(e.target.value) }))}
                  className="w-full accent-cyan-400"
                />
              </label>

              <label className="block rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="mb-1 flex justify-between">
                  <span>Social & Cursor Interaction Frequency</span>
                  <span className="text-cyan-200">{snap.roamSettings.interactionFrequency.toFixed(1)}×</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={2.0}
                  step={0.1}
                  value={snap.roamSettings.interactionFrequency}
                  onChange={(e) => act(() => world.setRoamSettings({ interactionFrequency: Number(e.target.value) }))}
                  className="w-full accent-cyan-400"
                />
              </label>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
