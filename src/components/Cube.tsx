import { useLayoutEffect, useEffect, useRef } from "react";
import { Raster } from "../pet/raster";
import { unlockAudio } from "../pet/sound";
import { HABITATS, type Habitat } from "../pet/species";
import type { Snapshot, World } from "../pet/world";

interface Props {
  world: World;
  lightsOff: boolean;
  hidden?: boolean;
  view: Habitat;
  onChange: (s: Snapshot) => void;
}

/** The acrylic box on its stand, showing one of the homes. Its size follows the world's tank size. */
export default function Cube({ world, lightsOff, hidden = false, view, onChange }: Props) {
  const displayRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cubeRef = useRef<HTMLDivElement>(null);
  const pressing = useRef(false);

  // Game loop. A layout effect, so the tank has its real size before the first paint.
  useLayoutEffect(() => {
    const display = displayRef.current!;
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    let raster = new Raster(ctx, world.w, world.h);

    // The canvas and CSS sizes are set here only, never by React, so they can't fall out of step.
    const fit = () => {
      canvas.width = world.w;
      canvas.height = world.h;
      raster = new Raster(ctx, world.w, world.h);
      display.style.setProperty("--tw", String(world.w));
      display.style.setProperty("--th", String(world.h));
    };
    const paint = () => {
      world.draw(raster);
      ctx.putImageData(raster.image, 0, 0);
    };
    fit();
    paint();

    let frame = 0;
    let last = performance.now();
    let hud = 0;
    let saveT = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      world.update(dt);
      if (world.w !== raster.w || world.h !== raster.h) fit();
      display.classList.toggle("growing", world.growing !== 0);
      paint();
      hud += dt;
      saveT += dt;
      if (hud > 0.25) {
        hud = 0;
        onChange(world.snapshot());
      }
      if (saveT > 5) {
        saveT = 0;
        world.save();
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    const save = () => world.save();
    window.addEventListener("pagehide", save);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pagehide", save);
      world.save();
    };
  }, [world, onChange]);

  // Subtle 3D tilt that follows the mouse
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || pressing.current) return;
      const el = cubeRef.current;
      if (!el) return;
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      el.style.transform = `perspective(1400px) rotateY(${nx * 7}deg) rotateX(${-ny * 5}deg)`;
    };
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, []);

  const toGrid = (e: React.PointerEvent<HTMLCanvasElement>) => ({
    x: (e.nativeEvent.offsetX / e.currentTarget.clientWidth) * world.w,
    y: (e.nativeEvent.offsetY / e.currentTarget.clientHeight) * world.h,
  });

  return (
    <div
      ref={displayRef}
      className={hidden ? "hidden" : `display ${view === "classic" ? "" : "display-painted"}`}
      style={{ "--stand": HABITATS[view].stand } as React.CSSProperties}
    >
      <div ref={cubeRef} className="cube">
        <div className="cube-edge cube-edge-left" />
        <div className="cube-edge cube-edge-right" />
        <div className="cube-base" />
        <div className={`screen ${lightsOff && view === "classic" ? "screen-night" : ""}`}>
          <canvas
            ref={canvasRef}
            className="pixels"
            aria-label={`The ${HABITATS[view].name}. Tap a pet to stroke it, tap anywhere else to call it.`}
            onPointerDown={(e) => {
              unlockAudio();
              // petting the seal while it swims in front of the tank isn't a tap on the water
              if (world.roamHit(e.clientX, e.clientY)) return;
              const { x, y } = toGrid(e);
              if (world.hitsSeal(x, y)) {
                pressing.current = true;
                world.pet();
              } else {
                world.tapWater(x, y);
              }
            }}
            onPointerMove={(e) => {
              if (!pressing.current) return;
              const { x, y } = toGrid(e);
              if (world.hitsSeal(x, y)) world.pet();
            }}
            onPointerUp={() => (pressing.current = false)}
            onPointerCancel={() => (pressing.current = false)}
            onPointerLeave={() => (pressing.current = false)}
          />
          <div className="pixel-grid" />
        </div>
        <svg className="scratches" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <path d="M36 30q-2 2 0 4M43 29q-3 1-2 4M62 14q2 1 3 0M83 63q2-1 2-3M20 71l1 .6" />
        </svg>
        <div className="glare" />
      </div>
      <div className="stand" />
    </div>
  );
}
