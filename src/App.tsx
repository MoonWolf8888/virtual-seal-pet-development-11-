import { useCallback, useEffect, useState, type ReactNode } from "react";
import AdminPanel from "./components/AdminPanel";
import Cube from "./components/Cube";
import EggHatchModal from "./components/EggHatchModal";
import Galaxy from "./components/Galaxy";
import PasscodeGate from "./components/PasscodeGate";
import PetProfileModal from "./components/PetProfileModal";
import Roam from "./components/Roam";
import SecretStar from "./components/SecretStar";
import SpeechBubble from "./components/SpeechBubble";
import { SpeciesAvatar } from "./components/SpeciesAvatar";
import { RARITY_META } from "./pet/rarity";
import { setSoundEnabled, unlockAudio } from "./pet/sound";
import { music } from "./pet/music";
import { ALL_HABITATS, HABITATS } from "./pet/species";
import { hostApi } from "./pet/storage";
import { World, type Milestone, type Snapshot } from "./pet/world";

export default function App() {
  const [world] = useState(() => new World());
  const [snap, setSnap] = useState<Snapshot>(() => world.snapshot());
  const refresh = useCallback(() => setSnap(world.snapshot()), [world]);

  const [isDesktop, setIsDesktop] = useState(() => window.matchMedia("(pointer: fine)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(pointer: fine)");
    const onChange = () => setIsDesktop(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const [admin, setAdmin] = useState<"closed" | "gate" | "open" | "tucked">("closed");
  const [profileOpen, setProfileOpen] = useState(false);

  // In the packaged Windows app, "Desktop Roaming" opens a transparent overlay
  // over the whole desktop (Desktop Goose style). In a browser it roams in-window.
  const desktopCompanion = (
    window as unknown as { desktopCompanion?: { start: () => void; stop: () => void } }
  ).desktopCompanion;
  const inDesktopShell = !!desktopCompanion;
  const anyDesktopRoamer = snap.pets.some((p) => p.displayMode === "roam");
  useEffect(() => {
    if (!inDesktopShell || !desktopCompanion) return;
    if (anyDesktopRoamer) desktopCompanion.start();
    else desktopCompanion.stop();
  }, [inDesktopShell, anyDesktopRoamer, desktopCompanion]);

  useEffect(() => setSoundEnabled(snap.sound), [snap.sound]);

  // Browsers only allow audio after a gesture, so music begins on the first click or key press.
  useEffect(() => {
    const startMusic = () => {
      if (world.state.music) music.start();
      window.removeEventListener("pointerdown", startMusic);
      window.removeEventListener("keydown", startMusic);
    };
    window.addEventListener("pointerdown", startMusic);
    window.addEventListener("keydown", startMusic);
    return () => {
      window.removeEventListener("pointerdown", startMusic);
      window.removeEventListener("keydown", startMusic);
    };
  }, [world]);

  const act = useCallback(
    (fn: () => void) => {
      unlockAudio();
      fn();
      refresh();
    },
    [refresh],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      const k = e.key.toLowerCase();
      if (k === "r") {
        act(() => world.setHome(snap.displayMode === "roam" ? "tank" : "roam"));
      } else if (k === "h") {
        act(() => world.setAquariumHidden(!snap.aquariumHidden));
      } else if (k === "f") {
        act(() => world.feed());
      } else if (k === "b") {
        act(() => world.toggleBall());
      } else if (k === "l") {
        act(() => world.toggleLights());
      } else if (k === "p") {
        act(() => world.pet());
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [act, world, snap.displayMode, snap.aquariumHidden]);

  // Commands sent by the VS Code extension.
  useEffect(() => {
    if (!hostApi) return;
    const onMessage = (e: MessageEvent<{ type?: string }>) => {
      const type = e.data?.type;
      if (type === "feed") act(() => world.feed());
      else if (type === "play") act(() => world.toggleBall());
      else if (type === "lights") act(() => world.toggleLights());
      else if (type === "toggleAquarium") act(() => world.setAquariumHidden(!world.state.aquariumHidden));
      else if (type === "restoreAquarium") act(() => world.setAquariumHidden(false));
    };
    window.addEventListener("message", onMessage);
    hostApi.postMessage({ type: "ready" });
    return () => window.removeEventListener("message", onMessage);
  }, [act, world]);

  const renameActive = (name: string) => {
    if (!snap.id) return;
    world.renamePet(snap.id, name);
    refresh();
  };

  const m = snap.milestone;
  const activeRarity = RARITY_META[snap.rarity];
  const hatchedPet =
    snap.activeEgg?.hatchedPetId
      ? snap.allOwnedPets.find((p) => p.id === snap.activeEgg?.hatchedPetId) ?? null
      : null;

  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const home = HABITATS[snap.view];
  const activeHome = snap.pets.find((p) => p.id === snap.id)?.habitat ?? "classic";
  let tankLine = `${home.name.toLowerCase()} ${snap.tankW} × ${snap.tankH} · expands at Lv ${snap.nextExpansionLevel}`;
  if (snap.plants > 0 && (snap.view === "classic" || snap.view === "ocean")) tankLine += ` · ${plural(snap.plants, "plant")}`;

  return (
    <>
      <Galaxy />
      {!inDesktopShell && <Roam world={world} isDesktop={isDesktop} onChange={setSnap} />}
      <main
        className={`room relative z-10 flex min-h-dvh flex-col items-center justify-center overflow-x-hidden px-4 py-5 ${
          admin === "open" ? "room-admin pb-[54dvh] lg:pr-[406px] lg:pb-5" : ""
        }`}
      >
        <SecretStar onOpen={() => setAdmin((current) => (current === "closed" ? "gate" : current))} />

        {/* Keep Cube mounted so simulation runs even when aquariumHidden is true */}
        {!snap.aquariumHidden && (
          <header className="mb-3 flex flex-col items-center">
            {snap.id ? (
              <label className="group flex items-center gap-2">
                <span className="sr-only">Companion name</span>
                <input
                  value={snap.name}
                  maxLength={16}
                  spellCheck={false}
                  onChange={(e) => renameActive(e.target.value)}
                  onBlur={(e) => !e.target.value.trim() && renameActive(snap.speciesName)}
                  onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                  style={{ width: `${Math.max(4, snap.name.length) + 1}ch` }}
                  className="pixel-font rounded-md border border-transparent bg-transparent text-center text-2xl text-cyan-200 outline-none hover:border-cyan-200/20 focus:border-cyan-300/60"
                />
                <span aria-hidden className="text-xs text-cyan-100/40 group-hover:text-cyan-100/80">
                  ✎
                </span>
              </label>
            ) : (
              <div className="pixel-font text-xl text-cyan-200">Mystery Companion</div>
            )}

            <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5">
              {snap.id && (
                <span
                  className={`pixel-font inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] ${activeRarity.badgeClass}`}
                >
                  {snap.speciesEmoji} {snap.speciesName} · {activeRarity.label}
                </span>
              )}

              <span
                className="pixel-font inline-flex items-center gap-1 rounded-full border border-amber-200/25 bg-amber-300/10 px-2.5 py-0.5 text-[11px] text-amber-200"
                title={`Current streak: ${snap.streak}d · Lifetime active days: ${snap.lifetimeDays}d`}
              >
                🔥 {snap.streak}d · 📅 {snap.lifetimeDays}d
              </span>

              <span
                className="pixel-font inline-flex items-center gap-1 rounded-full border border-cyan-300/25 bg-cyan-300/10 px-2.5 py-0.5 text-[11px] text-cyan-100"
                title={`${snap.levelBenefit} · Next level in ${snap.daysToNextLevel} streak days`}
              >
                Lv {snap.level} · {snap.levelTitle}
              </span>
            </div>

            {/* Quick Multi-Pet Switcher Strip when owning multiple visible pets */}
            {snap.pets.length > 1 && (
              <div
                className="mt-2.5 flex max-w-[460px] flex-wrap items-center justify-center gap-1.5"
                role="tablist"
                aria-label="Owned companions"
              >
                {snap.pets.map((pet) => {
                  const selected = pet.id === snap.activePetId;
                  return (
                    <button
                      key={pet.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => act(() => world.selectPet(pet.id))}
                      className={`pixel-font inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition ${
                        selected
                          ? "border-cyan-300/60 bg-cyan-400/20 text-cyan-100 shadow-sm"
                          : "border-white/10 bg-white/5 text-slate-300 hover:border-white/25 hover:bg-white/10"
                      }`}
                    >
                      <span>{pet.speciesEmoji}</span>
                      <span>{pet.name}</span>
                      {pet.isRoamingNow && <span className="text-[9px] text-purple-300">🌊</span>}
                    </button>
                  );
                })}
              </div>
            )}

            <p className="pixel-font mt-1.5 text-xs text-slate-400" aria-live="polite">
              {snap.status}
            </p>
          </header>
        )}

        {/* The habitat switcher is a developer preview tool: it stays hidden from
            players and only appears once the Admin panel has been unlocked. */}
        {!snap.aquariumHidden && (admin === "open" || admin === "tucked") && (
          <div role="group" aria-label="Environment (developer)" className="pixel-font mb-2 flex max-w-full flex-wrap justify-center gap-0.5 rounded-2xl border border-amber-300/20 bg-slate-950/60 p-1 text-xs">
            {ALL_HABITATS.map((h) => (
              <button
                key={h}
                type="button"
                aria-pressed={snap.view === h}
                aria-label={`${HABITATS[h].name}, ${plural(snap.residents[h], "pet")}`}
                title={HABITATS[h].name}
                onClick={() => act(() => world.setView(h))}
                className={`rounded-full py-1 whitespace-nowrap transition ${
                  snap.view === h
                    ? "bg-cyan-400/25 px-3 text-cyan-50"
                    : `px-2 hover:bg-white/10 ${snap.residents[h] ? "text-slate-300" : "opacity-40 hover:opacity-80"}`
                }`}
              >
                {HABITATS[h].emoji}
                {snap.view === h && ` ${HABITATS[h].name}`}
                {snap.residents[h] > 0 && <span className="ml-1 text-[10px] opacity-80">{snap.residents[h]}</span>}
              </button>
            ))}
          </div>
        )}

        <Cube
          view={snap.view}
          world={world}
          lightsOff={snap.lightsOff}
          hidden={snap.aquariumHidden}
          onChange={setSnap}
        />

        {!snap.aquariumHidden ? (
          <section className="mt-4 w-full max-w-[460px]">
            <div className="grid grid-cols-3 gap-4">
              <Meter label="tummy" value={snap.food} />
              <Meter label="joy" value={snap.joy} />
              <Meter label="energy" value={snap.energy} />
            </div>

            <div className="mt-3.5 grid grid-cols-5 gap-2">
              <Button icon={home.food} label="feed" onClick={() => act(() => world.feed())} />
              <Button
                icon="⚽"
                label={snap.hasBall ? "put away" : "play"}
                active={snap.hasBall}
                onClick={() => act(() => world.toggleBall())}
              />
              <Button
                icon={snap.lightsOff ? "☀️" : "🌙"}
                label={snap.lightsOff ? "wake" : "sleep"}
                active={snap.lightsOff}
                onClick={() => act(() => world.toggleLights())}
              />
              <Button
                icon={snap.sound ? "🔊" : "🔇"}
                label="sound"
                onClick={() =>
                  act(() => {
                    world.stats.sound = !world.stats.sound;
                    world.save();
                  })
                }
              />
              <Button
                icon="🎵"
                label="music"
                active={snap.music}
                onClick={() =>
                  act(() => {
                    const next = !world.state.music;
                    world.state.music = next;
                    world.save();
                    if (next) music.start();
                    else music.stop();
                  })
                }
              />
            </div>

            {/* Independent Display Mode Switcher (Environment Mode vs Desktop Roaming Mode) */}
            {snap.id && (
              <div
                role="group"
                aria-label="Pet display mode"
                className="pixel-font mt-2.5 grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-white/5 p-1 text-xs"
              >
                <button
                  type="button"
                  aria-pressed={snap.displayMode === "environment"}
                  onClick={() => act(() => world.setPetDisplayMode(snap.id, "environment"))}
                  className={`rounded-lg py-2 transition ${
                    snap.displayMode === "environment"
                      ? "bg-cyan-400/20 text-cyan-100"
                      : "text-slate-400 hover:bg-white/5"
                  }`}
                >
                  🏠 Stay in {HABITATS[activeHome].name}
                </button>
                <button
                  type="button"
                  aria-pressed={snap.displayMode === "roam"}
                  onClick={() => act(() => world.setPetDisplayMode(snap.id, "roam"))}
                  title={
                    snap.roamUnlocked
                      ? "Let this pet roam over the whole desktop"
                      : `Unlock at a 30-day streak (${snap.roamDays}/30 days)`
                  }
                  className={`rounded-lg py-2 transition ${
                    snap.displayMode === "roam"
                      ? "bg-purple-400/25 text-purple-100"
                      : snap.roamUnlocked
                        ? "text-slate-400 hover:bg-white/5"
                        : "text-slate-500 hover:bg-white/5"
                  }`}
                >
                  {snap.roamUnlocked ? "🌊 Desktop Roaming" : `🔒 Roam · ${snap.roamDays}/30`}
                </button>
              </div>
            )}
            {snap.id && !snap.roamUnlocked && (
              <p className="pixel-font mt-1.5 text-center text-[10px] leading-relaxed text-slate-500">
                🌊 Desktop Roaming unlocks after a{" "}
                <span className="text-cyan-300/80">30-day streak</span> · {snap.roamDays}/30 days
              </p>
            )}

            {/* Companion Menu & Hide Aquarium Controls */}
            <div className="pixel-font mt-2 grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setProfileOpen(true)}
                className="rounded-xl border border-cyan-300/25 bg-cyan-400/10 py-2 text-cyan-100 transition hover:bg-cyan-400/20"
              >
                🐾 Pets & Soul ({snap.pets.length})
              </button>
              <button
                type="button"
                onClick={() => act(() => world.setAquariumHidden(true))}
                className="rounded-xl border border-white/15 bg-white/5 py-2 text-slate-300 transition hover:border-white/30 hover:bg-white/10"
              >
                🪟 Hide {home.name}
              </button>
            </div>

            <p className="mt-3 text-center text-xs leading-relaxed text-slate-400">
              Tap a companion to pet · {home.land ? "tap the ground to call · tap the sky to drop food" : "tap water to call · tap the surface to drop food"}
              <br />
              {snap.eaten} meals · {snap.ageDays === 0 ? "hatched today" : `${plural(snap.ageDays, "day")} old`} · next level in {plural(snap.daysToNextLevel, "day")}
              <br />
              {tankLine}
            </p>
          </section>
        ) : (
          /* System Tray / Floating Companion Bar when Aquarium is Hidden */
          <div
            role="region"
            aria-label="Hidden aquarium tray controls"
            className="pixel-font fixed bottom-4 left-4 z-40 flex items-center gap-3 rounded-2xl border border-cyan-300/35 bg-slate-950/90 px-4 py-2.5 text-xs text-slate-200 shadow-2xl backdrop-blur-md"
          >
            {snap.id && <SpeciesAvatar species={snap.species} animate sizePx={36} />}
            <div>
              <div className="font-semibold text-cyan-100">
                {snap.name} · <span className="text-slate-400">{home.name} Hidden</span>
              </div>
              <div className="text-[10px] text-slate-400">
                Simulation active · {snap.roamingCount} roaming desktop
              </div>
            </div>
            <div className="flex gap-1.5 pl-2">
              <button
                type="button"
                onClick={() => setProfileOpen(true)}
                className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] text-slate-200 hover:bg-white/10"
              >
                🐾 Pets
              </button>
              <button
                type="button"
                onClick={() => act(() => world.setAquariumHidden(false))}
                className="rounded-lg border border-cyan-300/50 bg-cyan-400/20 px-3 py-1.5 text-[11px] font-semibold text-cyan-100 hover:bg-cyan-400/30"
              >
                🪟 Restore {home.name}
              </button>
            </div>
          </div>
        )}

      </main>

      <SpeechBubble world={world} />

      {/* Egg & Hatching Modal */}
      {snap.activeEgg && (
        <EggHatchModal
          egg={snap.activeEgg}
          hatchedPet={hatchedPet}
          onTapEgg={() => act(() => world.tapEgg())}
          onConfirm={(customName) => act(() => world.confirmHatchedEgg(customName))}
        />
      )}

      {/* Multi-Pet Profile & Personality Modal */}
      {profileOpen && (
        <PetProfileModal
          world={world}
          snap={snap}
          act={act}
          onClose={() => setProfileOpen(false)}
        />
      )}

      {/* Admin Passcode & Panel */}
      {admin === "gate" && (
        <PasscodeGate
          onUnlock={() => {
            setAdmin("open");
            window.scrollTo(0, 0);
          }}
          onCancel={() => setAdmin("closed")}
        />
      )}
      {(admin === "open" || admin === "tucked") && (
        <AdminPanel
          world={world}
          snap={snap}
          act={act}
          tucked={admin === "tucked"}
          onTuck={(tucked) => setAdmin(tucked ? "tucked" : "open")}
          onLock={() => setAdmin("closed")}
        />
      )}

      {/* Level Up & Milestone Aquarium Expansion Modal */}
      {m && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={m.level ? `Reached level ${m.level.level}` : "Aquarium milestone expansion"}
        >
          <div className="pixel-font w-full max-w-sm rounded-2xl border border-cyan-200/30 bg-slate-950/95 p-6 text-center shadow-2xl shadow-cyan-500/30">
            {m.level ? (
              <>
                <div className="text-[11px] tracking-[0.35em] text-amber-300">LEVEL UP</div>
                <div className="mt-3 text-5xl" aria-hidden>
                  🎉
                </div>
                <h2 className="mt-2 text-xl text-cyan-100">
                  Lv {m.level.level} · {m.level.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{m.level.benefit}</p>
              </>
            ) : (
              <>
                <div className="text-[11px] tracking-[0.35em] text-amber-300">MILESTONE EXPANSION</div>
                <div className="mt-3 text-5xl" aria-hidden>
                  🫧
                </div>
              </>
            )}
            {m.tank && <TankNews tank={m.tank} />}
            <div className="mt-4 flex flex-wrap justify-center gap-2 text-[11px]">
              {m.food > 0 && (
                <span className="rounded-full border border-emerald-300/30 bg-emerald-400/10 px-2.5 py-1 text-emerald-200">
                  +{m.food} belly
                </span>
              )}
              {m.joy > 0 && (
                <span className="rounded-full border border-pink-300/30 bg-pink-400/10 px-2.5 py-1 text-pink-200">
                  +{m.joy} joy
                </span>
              )}
              {m.energy > 0 && (
                <span className="rounded-full border border-sky-300/30 bg-sky-400/10 px-2.5 py-1 text-sky-200">
                  +{m.energy} energy
                </span>
              )}
            </div>
            <p className="mt-3 text-[11px] text-slate-500">
              streak day {snap.streak} · lifetime day {snap.lifetimeDays}
            </p>
            <button
              type="button"
              onClick={() => act(() => world.clearMilestone())}
              className="mt-4 w-full rounded-xl border border-cyan-300/40 bg-cyan-400/20 py-2.5 text-sm text-cyan-100 transition hover:bg-cyan-400/30 active:translate-y-0.5"
            >
              {m.tank ? "Watch it expand!" : "Nice!"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function TankNews({ tank }: { tank: NonNullable<Milestone["tank"]> }) {
  return (
    <div className="mt-4 rounded-xl border border-cyan-300/25 bg-cyan-400/10 p-3 text-left">
      <div className="flex items-baseline justify-between gap-2 text-xs text-cyan-100">
        <span>🫧 Milestone Level {tank.level} Expansion</span>
        <span className="text-cyan-200/70">
          {tank.w} × {tank.h}
        </span>
      </div>
      <p className="mt-2 text-[11px] leading-snug text-slate-400">
        All of your homes grew, with every pet and decoration kept. Next expansion at Level {tank.level + 5}.
      </p>
    </div>
  );
}

function Meter({ label, value }: { label: string; value: number }) {
  const cells = 10;
  const filled = Math.ceil(value / cells);
  const low = value < 25;
  return (
    <div role="meter" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className={`pixel-font mb-1 text-[11px] ${low ? "text-rose-300" : "text-slate-400"}`}>{label}</div>
      <div className="flex gap-[2px]">
        {Array.from({ length: cells }, (_, i) => (
          <span
            key={i}
            className={`h-2.5 flex-1 ${
              i < filled
                ? low
                  ? "bg-rose-400 shadow-[0_0_6px_#fb7185]"
                  : "bg-cyan-300 shadow-[0_0_6px_#22d3ee99]"
                : "bg-white/10"
            }`}
          />
        ))}
      </div>
    </div>
  );
}

function Button({
  icon,
  label,
  onClick,
  active,
}: {
  icon: ReactNode;
  label: string;
  onClick: () => void;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`pixel-font flex flex-col items-center gap-1 rounded-xl border py-2.5 text-xs transition active:translate-y-0.5 ${
        active
          ? "border-cyan-300/60 bg-cyan-400/15 text-cyan-100"
          : "border-white/10 bg-white/5 text-slate-300 hover:border-cyan-300/40 hover:bg-cyan-400/10"
      }`}
    >
      <span className="text-xl leading-none" aria-hidden>
        {icon}
      </span>
      {label}
    </button>
  );
}
