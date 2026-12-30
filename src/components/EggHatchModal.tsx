import { useEffect, useState } from "react";
import type { EggRecord } from "../pet/egg";
import { PERSONALITY_TRAITS } from "../pet/personality";
import { RARITY_META } from "../pet/rarity";
import { getSpecies } from "../pet/species";
import type { PetSummary } from "../pet/world";
import { EggAvatar, SpeciesAvatar } from "./SpeciesAvatar";

interface Props {
  egg: EggRecord;
  hatchedPet: PetSummary | null;
  onTapEgg: () => void;
  onConfirm: (customName: string) => void;
}

export default function EggHatchModal({ egg, hatchedPet, onTapEgg, onConfirm }: Props) {
  const [name, setName] = useState("");
  const rarityMeta = RARITY_META[egg.rarity];
  const speciesDef = getSpecies(egg.species);

  useEffect(() => {
    if (hatchedPet) {
      setName(hatchedPet.name);
    }
  }, [hatchedPet?.id]);

  const revealed = egg.stage === "revealed" && hatchedPet !== null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={revealed ? `New companion hatched: ${speciesDef.name}` : "Mystery egg hatching"}
    >
      <div
        className="pixel-font w-full max-w-md rounded-2xl border border-cyan-200/30 bg-slate-950/95 p-6 text-center shadow-2xl"
        style={{ boxShadow: `0 0 42px ${rarityMeta.glowHex}33` }}
      >
        {!revealed ? (
          <>
            <div className="text-[11px] tracking-[0.3em] text-amber-200 uppercase">
              {egg.source === "initial" ? "Your First Companion Egg" : "Mystery Companion Egg"}
            </div>
            <div className="mt-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-[11px] font-semibold ${rarityMeta.badgeClass}`}
              >
                ✨ {rarityMeta.label} Egg
              </span>
            </div>

            <button
              type="button"
              onClick={onTapEgg}
              aria-label="Tap egg to help hatch"
              className="mx-auto my-5 flex size-32 items-center justify-center rounded-full border border-white/10 bg-white/5 transition hover:scale-105 hover:border-cyan-300/40 active:scale-95"
            >
              <EggAvatar rarity={egg.rarity} progress={egg.progress} sizePx={104} />
            </button>

            <div className="mx-auto h-2.5 w-full max-w-xs overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full transition-all duration-150"
                style={{
                  width: `${Math.round(egg.progress)}%`,
                  backgroundColor: rarityMeta.glowHex,
                }}
              />
            </div>

            <p className="mt-3 text-xs text-slate-300">
              {egg.stage === "cracking"
                ? "It's cracking open! Keep tapping!"
                : "Warming up... tap the egg to help it hatch!"}
            </p>
            <button
              type="button"
              onClick={onTapEgg}
              className="mt-4 w-full rounded-xl border border-cyan-300/45 bg-cyan-400/20 py-2.5 text-xs text-cyan-100 transition hover:bg-cyan-400/30 active:translate-y-0.5"
            >
              🥚 Tap Egg ({Math.round(egg.progress)}%)
            </button>
          </>
        ) : (
          <>
            <div className="text-[11px] tracking-[0.3em] text-amber-300 uppercase">Companion Hatched!</div>
            <div className="mt-2 flex items-center justify-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-0.5 text-[11px] font-semibold ${rarityMeta.badgeClass}`}
              >
                ✨ {rarityMeta.label}
              </span>
              <span className="rounded-full border border-white/15 bg-white/5 px-3 py-0.5 text-[11px] text-cyan-100">
                {speciesDef.emoji} {speciesDef.name}
              </span>
            </div>

            <div className="mx-auto my-4 flex h-28 w-36 items-center justify-center rounded-2xl border border-cyan-200/20 bg-slate-900/90">
              <SpeciesAvatar species={hatchedPet.species} happy animate sizePx={96} />
            </div>

            <p className="text-xs leading-relaxed text-slate-300">{speciesDef.description}</p>

            {/* Name input */}
            <label className="mt-4 block text-left">
              <span className="text-[10px] tracking-wider text-slate-400 uppercase">Companion Name</span>
              <input
                type="text"
                maxLength={16}
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && onConfirm(name)}
                className="mt-1 w-full rounded-xl border border-cyan-300/35 bg-white/5 px-3 py-2 text-center text-sm text-cyan-100 outline-none focus:border-cyan-300"
              />
            </label>

            {/* Unique Personality Reveal */}
            <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-3 text-left">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Unique Personality</span>
                <span className="text-amber-200">{hatchedPet.personalityTag}</span>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[10px]">
                {PERSONALITY_TRAITS.map((t) => {
                  const val = hatchedPet.originalPersonality[t.id];
                  return (
                    <div key={t.id} className="flex items-center justify-between gap-1">
                      <span className="text-slate-400">{t.label}</span>
                      <div className="flex items-center gap-1.5">
                        <div className="h-1.5 w-12 overflow-hidden rounded-full bg-white/10">
                          <div className="h-full bg-cyan-300" style={{ width: `${val}%` }} />
                        </div>
                        <span className="w-6 text-right text-cyan-100">{val}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onConfirm(name)}
              className="mt-4 w-full rounded-xl border border-emerald-300/50 bg-emerald-400/20 py-2.5 text-sm text-emerald-100 transition hover:bg-emerald-400/30 active:translate-y-0.5"
            >
              🎉 Welcome {name.trim() || hatchedPet.name}!
            </button>
          </>
        )}
      </div>
    </div>
  );
}
