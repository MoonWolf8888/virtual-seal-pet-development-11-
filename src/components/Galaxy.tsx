import { useEffect, useRef } from "react";

/** Seeded random, so the sky looks the same on every visit. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Warm and cool stars are mixed together, so no single colour gives a star away.
const COOL_TINTS = ["255, 255, 255", "185, 215, 255", "214, 196, 255", "160, 240, 255"];
const WARM_TINTS = ["255, 244, 214", "255, 226, 166", "255, 207, 128", "255, 188, 112"];
const TINTS = [...COOL_TINTS, ...WARM_TINTS];

const NEBULAE: [x: number, y: number, radius: number, rgb: string, alpha: number][] = [
  [0.12, 0.2, 0.42, "128, 60, 200", 0.34],
  [0.9, 0.12, 0.34, "24, 132, 196", 0.28],
  [0.84, 0.76, 0.44, "196, 52, 148", 0.24],
  [0.16, 0.88, 0.36, "52, 76, 204", 0.28],
  // A faint amber cloud makes warm stars feel like part of the sky.
  [0.72, 0.16, 0.3, "196, 132, 72", 0.12],
  [0.38, 0.58, 0.32, "164, 96, 168", 0.1],
];

interface Twinkle {
  x: number;
  y: number;
  size: number;
  tint: string;
  speed: number;
  phase: number;
}

/** Everything that never moves: deep space, nebula clouds and the milky way. */
function paintSky(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const random = seeded(7);
  const tint = () => TINTS[Math.floor(random() * TINTS.length)];

  const base = ctx.createLinearGradient(0, 0, w, h);
  base.addColorStop(0, "#070417");
  base.addColorStop(0.5, "#0b0824");
  base.addColorStop(1, "#04030d");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  const glow = (x: number, y: number, r: number, rgb: string, alpha: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  ctx.globalCompositeOperation = "lighter";
  for (const [x, y, r, rgb, alpha] of NEBULAE) glow(x * w, y * h, r * Math.max(w, h), rgb, alpha);

  // The milky way: a diagonal band of cloud and star dust.
  const bell = () => (random() + random() + random() - 1.5) / 1.5;
  const band = Math.min(w, h) * 0.22;
  const dx = w * 1.2;
  const dy = -h * 0.84;
  const length = Math.hypot(dx, dy);
  const along = (t: number, off: number) =>
    [-0.1 * w + dx * t - (dy / length) * off, 0.92 * h + dy * t + (dx / length) * off] as const;

  for (let i = 0; i < 60; i++) {
    const [x, y] = along(random(), bell() * band * 0.6);
    glow(x, y, band * (0.4 + random() * 0.7), i % 3 ? "112, 104, 232" : "214, 128, 214", 0.06);
  }
  for (let i = (w * h) / 240; i > 0; i--) {
    const [x, y] = along(random(), bell() * band);
    ctx.fillStyle = `rgba(${tint()}, ${0.12 + random() * 0.5})`;
    ctx.fillRect(x, y, 1, 1);
  }
  for (let i = (w * h) / 1700; i > 0; i--) {
    const size = random() < 0.08 ? 2 : 1;
    ctx.fillStyle = `rgba(${tint()}, ${0.2 + random() * 0.6})`;
    ctx.fillRect(random() * w, random() * h, size, size);
  }

  // A scattering of ordinary bright stars, including warm ones. They share
  // the same cross shape and glow as the star used by the hidden panel.
  const brightCount = Math.max(18, Math.round((w * h) / 42000));
  for (let i = 0; i < brightCount; i++) {
    const x = Math.round(random() * w);
    const y = Math.round(random() * h);
    const color = random() < 0.52 ? WARM_TINTS[Math.floor(random() * WARM_TINTS.length)] : COOL_TINTS[Math.floor(random() * COOL_TINTS.length)];
    const arm = random() < 0.35 ? 4 : 3;
    glow(x, y, arm * 2.2, color, 0.16);
    ctx.fillStyle = `rgba(${color}, ${0.5 + random() * 0.35})`;
    ctx.fillRect(x - arm, y, arm * 2 + 1, 1);
    ctx.fillRect(x, y - arm, 1, arm * 2 + 1);
    ctx.fillRect(x - 1, y - 1, 3, 3);
  }
  ctx.globalCompositeOperation = "source-over";
}

function makeTwinkles(w: number, h: number): Twinkle[] {
  const random = seeded(21);
  return Array.from({ length: Math.round((w * h) / 9000) }, () => ({
    x: Math.round(random() * w),
    y: Math.round(random() * h),
    size: random() < 0.1 ? 3 : random() < 0.4 ? 2 : 1,
    tint: random() < 0.48 ? WARM_TINTS[Math.floor(random() * WARM_TINTS.length)] : COOL_TINTS[Math.floor(random() * COOL_TINTS.length)],
    speed: 0.5 + random() * 1.8,
    phase: random() * Math.PI * 2,
  }));
}

export default function Galaxy() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sky = document.createElement("canvas");
    let twinkles: Twinkle[] = [];
    let w = 0;
    let h = 0;
    let dpr = 1;
    let frame = 0;
    let last = 0;

    const draw = (time: number) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(sky, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (const s of twinkles) {
        ctx.fillStyle = `rgba(${s.tint}, ${0.2 + 0.8 * Math.abs(Math.sin(time * s.speed + s.phase))})`;
        if (s.size === 3) {
          ctx.fillRect(s.x - 3, s.y, 7, 1);
          ctx.fillRect(s.x, s.y - 3, 1, 7);
          ctx.fillRect(s.x - 1, s.y - 1, 3, 3);
        } else {
          ctx.fillRect(s.x, s.y, s.size, s.size);
        }
      }
      // a shooting star every few seconds
      const t = (time % 8) / 0.9;
      if (t < 1 && !still) {
        const random = seeded(Math.floor(time / 8) + 3);
        const x = w * (0.3 + random() * 0.7) - t * 220;
        const y = h * random() * 0.45 + t * 120;
        const trail = ctx.createLinearGradient(x, y, x + 80, y - 44);
        trail.addColorStop(0, `rgba(220, 240, 255, ${1 - t})`);
        trail.addColorStop(1, "rgba(220, 240, 255, 0)");
        ctx.strokeStyle = trail;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 80, y - 44);
        ctx.stroke();
      }
    };

    const build = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = sky.width = Math.round(w * dpr);
      canvas.height = sky.height = Math.round(h * dpr);
      const skyCtx = sky.getContext("2d")!;
      skyCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintSky(skyCtx, w, h);
      twinkles = makeTwinkles(w, h);
      draw(last / 1000);
    };

    const loop = (now: number) => {
      // 30 fps is plenty for twinkling
      if (now - last > 32) {
        last = now;
        draw(now / 1000);
      }
      frame = requestAnimationFrame(loop);
    };

    build();
    window.addEventListener("resize", build);
    if (!still) frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", build);
    };
  }, []);

  return <canvas ref={ref} className="pointer-events-none fixed inset-0 z-0 h-full w-full" aria-hidden />;
}
