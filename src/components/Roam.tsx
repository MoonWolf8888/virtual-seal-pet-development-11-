import { useEffect, useRef } from "react";
import { Raster } from "../pet/raster";
import { unlockAudio } from "../pet/sound";
import { ROAM_PX, type Snapshot, type World } from "../pet/world";

/**
 * The screen-sized canvas the seal swims on once it has the day-30 perk.
 * It sits above the page but below the admin panel and dialogs, and never
 * catches clicks: petting is handled by a window listener instead.
 */
export default function Roam({ world, isDesktop, onChange }: { world: World; isDesktop: boolean; onChange: (s: Snapshot) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    world.roamAllowed = isDesktop;
  }, [world, isDesktop]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    let raster: Raster | null = null;
    let frame = 0;
    let last = performance.now();
    let hud = 0;
    let wasOut = false;

    const fit = () => {
      canvas.width = Math.ceil(window.innerWidth / ROAM_PX);
      canvas.height = Math.ceil(window.innerHeight / ROAM_PX);
      raster = new Raster(ctx, canvas.width, canvas.height);
    };
    fit();
    window.addEventListener("resize", fit);

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const rect = document.querySelector(".screen")?.getBoundingClientRect();
      const tank = rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : null;
      world.updateRoam(dt, window.innerWidth, window.innerHeight, tank);
      if (world.roamState !== "in") {
        world.drawRoam(raster!);
        ctx.putImageData(raster!.image, 0, 0);
        wasOut = true;
      } else if (wasOut) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        wasOut = false;
      }
      hud += dt;
      if (hud > 0.25) {
        hud = 0;
        onChange(world.snapshot());
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    const pet = (e: PointerEvent) => {
      if (world.roamState === "in") return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("button, input, a, [role='dialog'], aside")) return;
      if (world.roamHit(e.clientX, e.clientY)) {
        unlockAudio();
        world.pet();
        onChange(world.snapshot());
      }
    };
    const hover = (e: PointerEvent) => {
      world.setCursor(e.clientX, e.clientY);
      const hit = world.roamState !== "in" && world.roamHit(e.clientX, e.clientY);
      // In the Electron full-desktop overlay, only a pet catches the mouse;
      // everywhere else clicks pass straight through to the desktop.
      (window as unknown as { desktopCompanion?: { setInteractive?: (v: boolean) => void } }).desktopCompanion?.setInteractive?.(!!hit);
      if (e.pointerType !== "mouse") return;
      document.body.style.cursor = hit ? "pointer" : "";
    };
    window.addEventListener("pointerdown", pet);
    window.addEventListener("pointermove", hover);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", fit);
      window.removeEventListener("pointerdown", pet);
      window.removeEventListener("pointermove", hover);
      document.body.style.cursor = "";
    };
  }, [world, onChange]);

  return <canvas ref={canvasRef} className="roam-canvas" aria-hidden />;
}
