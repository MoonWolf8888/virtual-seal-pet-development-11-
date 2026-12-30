import { useEffect, useRef } from "react";
import { coatFor, type CoatName } from "../pet/coats";
import { drawPixelEgg } from "../pet/egg";
import { Raster } from "../pet/raster";
import type { PublicRarity } from "../pet/rarity";
import { getSpecies, isLandHabitat, type SpeciesId } from "../pet/species";
import { drawAnimal } from "../pet/sprites";

interface AvatarProps {
  species: SpeciesId;
  coat?: CoatName | null;
  crown?: boolean;
  scarf?: boolean;
  happy?: boolean;
  animate?: boolean;
  sizePx?: number;
  className?: string;
}

export function SpeciesAvatar({
  species,
  coat = null,
  crown = false,
  scarf = false,
  happy = false,
  animate = false,
  sizePx = 48,
  className = "",
}: AvatarProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    const W = 52;
    const H = 44;
    canvas.width = W;
    canvas.height = H;
    const raster = new Raster(ctx, W, H);

    let frame = 0;
    let start = performance.now();

    const render = (t: number) => {
      raster.clear();
      drawAnimal(
        raster,
        species,
        {
          x: W / 2 - 2,
          y: H / 2 + 2 + (animate ? Math.sin(t * 2.5) * 1.2 : 0),
          angle: 0,
          facing: 1,
          scale: 0.92,
          phase: t * 3.2,
          wiggle: animate ? 2.2 : 1.2,
          eyes: happy ? "happy" : "open",
          mouthOpen: false,
          clap: happy ? 1 : 0,
          ground: isLandHabitat(getSpecies(species).habitat),
        },
        {
          crown,
          scarf,
          coat: coat ? coatFor(coat, t) : undefined,
        },
      );
      ctx.putImageData(raster.image, 0, 0);
    };

    render(1.2);
    if (animate) {
      const loop = (now: number) => {
        render((now - start) / 1000);
        frame = requestAnimationFrame(loop);
      };
      frame = requestAnimationFrame(loop);
    }
    return () => cancelAnimationFrame(frame);
  }, [species, coat, crown, scarf, happy, animate]);

  return (
    <canvas
      ref={ref}
      style={{ width: sizePx, height: Math.round((sizePx * 44) / 52), imageRendering: "pixelated" }}
      className={className}
      aria-hidden
    />
  );
}

export function EggAvatar({
  rarity,
  progress,
  sizePx = 96,
}: {
  rarity: PublicRarity;
  progress: number;
  sizePx?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const progRef = useRef(progress);
  progRef.current = progress;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    const W = 56;
    const H = 56;
    canvas.width = W;
    canvas.height = H;
    const raster = new Raster(ctx, W, H);

    let frame = 0;
    const start = performance.now();
    const loop = (now: number) => {
      const t = (now - start) / 1000;
      raster.clear();
      drawPixelEgg(raster, W / 2, H / 2 + 3, 1.55, rarity, progRef.current, t);
      ctx.putImageData(raster.image, 0, 0);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [rarity]);

  return (
    <canvas
      ref={ref}
      style={{ width: sizePx, height: sizePx, imageRendering: "pixelated" }}
      aria-hidden
    />
  );
}
