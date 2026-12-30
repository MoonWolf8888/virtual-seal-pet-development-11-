/**
 * Generates all app icons (PWA, favicon, Electron/Android source) with zero
 * dependencies: a tiny software renderer + Node zlib PNG encoder.
 * Run with: node scripts/make-icons.mjs
 */
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", "icons");
mkdirSync(OUT, { recursive: true });

/* ---------------- PNG encoder ---------------- */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function png(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1);
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/* ---------------- Tiny canvas ---------------- */
function makeCanvas(size) {
  const px = new Uint8Array(size * size * 4);
  const set = (x, y, [r, g, b, a = 255]) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= size || y >= size || a === 0) return;
    const i = (y * size + x) * 4;
    const ia = a / 255;
    px[i] = Math.round(r * ia + px[i] * (1 - ia));
    px[i + 1] = Math.round(g * ia + px[i + 1] * (1 - ia));
    px[i + 2] = Math.round(b * ia + px[i + 2] * (1 - ia));
    px[i + 3] = 255;
  };
  const rect = (x, y, w, h, c) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, c);
  };
  const grad = (x0, y0, x1, y1, stops) => {
    const len = Math.hypot(x1 - x0, y1 - y0) || 1;
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const t = Math.max(0, Math.min(1, ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / (len * len)));
        let a = stops[0];
        let b = stops[stops.length - 1];
        for (let i = 0; i < stops.length - 1; i++) {
          if (t >= stops[i][0] && t <= stops[i + 1][0]) {
            a = stops[i];
            b = stops[i + 1];
            break;
          }
        }
        const k = b[0] === a[0] ? 0 : (t - a[0]) / (b[0] - a[0]);
        set(x, y, [
          Math.round(a[1] + (b[1] - a[1]) * k),
          Math.round(a[2] + (b[2] - a[2]) * k),
          Math.round(a[3] + (b[3] - a[3]) * k),
          255,
        ]);
      }
  };
  const disc = (cx, cy, r, c) => {
    for (let y = -Math.ceil(r); y <= r; y++)
      for (let x = -Math.ceil(r); x <= r; x++) if (x * x + y * y <= r * r) set(cx + x, cy + y, c);
  };
  const ellipse = (cx, cy, rx, ry, c) => {
    for (let y = -Math.ceil(ry); y <= ry; y++)
      for (let x = -Math.ceil(rx); x <= rx; x++) if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1) set(cx + x, cy + y, c);
  };
  const ring = (cx, cy, r, thick, c) => {
    for (let y = -Math.ceil(r); y <= r; y++)
      for (let x = -Math.ceil(r); x <= r; x++) {
        const d = Math.hypot(x, y);
        if (d <= r && d > r - thick) set(cx + x, cy + y, c);
      }
  };
  const rrect = (x, y, w, h, rad, c) => {
    rect(x + rad, y, w - rad * 2, h, c);
    rect(x, y + rad, w, h - rad * 2, c);
    for (const [cx, cy] of [
      [x + rad, y + rad],
      [x + w - rad, y + rad],
      [x + rad, y + h - rad],
      [x + w - rad, y + h - rad],
    ])
      disc(cx, cy, rad, c);
  };
  const inRRect = (px, py, x, y, w, h, rad) => {
    const qx = Math.abs(px - (x + w / 2)) - (w / 2 - rad);
    const qy = Math.abs(py - (y + h / 2)) - (h / 2 - rad);
    const ax = Math.max(qx, 0);
    const ay = Math.max(qy, 0);
    return ax * ax + ay * ay <= rad * rad && qx <= rad && qy <= rad;
  };
  const rrectRing = (x, y, w, h, rad, thick, c) => {
    for (let py = Math.floor(y - 1); py <= y + h + 1; py++) {
      for (let px = Math.floor(x - 1); px <= x + w + 1; px++) {
        if (inRRect(px, py, x, y, w, h, rad) && !inRRect(px, py, x + thick, y + thick, w - thick * 2, h - thick * 2, Math.max(0, rad - thick))) {
          set(px, py, c);
        }
      }
    }
  };
  const poly = (pts, c) => {
    const minY = Math.min(...pts.map((p) => p[1]));
    const maxY = Math.max(...pts.map((p) => p[1]));
    for (let y = minY; y <= maxY; y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[(i + 1) % pts.length];
        if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) xs.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i < xs.length; i += 2) rect(Math.ceil(xs[i]), y, Math.floor(xs[i + 1] - xs[i]) + 1, 1, c);
    }
  };
  return { px, set, rect, grad, disc, ellipse, ring, rrect, rrectRing, poly };
}

/* ---------------- Icon artwork (512 units) ---------------- */
function render(size, { maskable = false } = {}) {
  const c = makeCanvas(size);
  const s = size / 512;
  const S = (v) => v * s;
  const C = (hex, a = 255) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16), a];

  // Background: smooth vertical night gradient, then round the corners off.
  const top = [38, 26, 94], mid = [27, 42, 107], bot = [14, 111, 158];
  for (let y = 0; y < size; y++) {
    const t = y / (size - 1);
    const a = t < 0.55 ? top : mid;
    const b = t < 0.55 ? mid : bot;
    const k = t < 0.55 ? t / 0.55 : (t - 0.55) / 0.45;
    const col = a.map((v, i) => Math.round(v + (b[i] - v) * k));
    for (let x = 0; x < size; x++) c.set(x, y, [...col, 255]);
  }
  if (!maskable) {
    const rad = S(112);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const qx = Math.abs(x - size / 2) - (size / 2 - rad);
        const qy = Math.abs(y - size / 2) - (size / 2 - rad);
        const ax = Math.max(qx, 0), ay = Math.max(qy, 0);
        if (ax * ax + ay * ay > rad * rad) c.px[(y * size + x) * 4 + 3] = 0;
      }
  }
  // glow
  for (let y = 60; y < 420; y += 2)
    for (let x = 60; x < 460; x += 2) {
      const d = Math.hypot(x - 256, (y - 220) * 1.1);
      if (d < 300) c.set(x, y, [127, 233, 255, Math.round(46 * (1 - d / 300))]);
    }
  // stars
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 46; i++) {
    const x = rnd() * 512;
    const y = rnd() * 470;
    const r = rnd() < 0.2 ? 2.4 : 1.3;
    c.disc(S(x), S(y), S(r), C("#ffffff", 210));
  }

  // Bubble cube body
  c.rrect(S(118), S(150), S(276), S(240), S(26), C("#0e2148", 235));
  c.rrect(S(132), S(164), S(248), S(26), S(13), C("#3fd2ff", 90));
  c.rrectRing(S(118), S(150), S(276), S(240), S(26), S(7), C("#9fe8ff", 220));

  // Seal: tail flippers + body
  c.ellipse(S(172), S(292), S(30), S(18), C("#d7ecfb"));
  c.ellipse(S(338), S(296), S(26), S(15), C("#d7ecfb"));
  c.ellipse(S(256), S(300), S(92), S(52), C("#eaf6ff"));
  c.ellipse(S(232), S(322), S(58), S(26), C("#ffffff"));
  // head + muzzle
  c.disc(S(316), S(262), S(52), C("#f4fbff"));
  c.ellipse(S(344), S(276), S(24), S(19), C("#e7f3fc"));
  // eyes
  for (const ex of [300, 330]) {
    c.disc(S(ex), S(252), S(9.5), C("#101a3a"));
    c.disc(S(ex + 3.4), S(248.6), S(3), C("#ffffff"));
  }
  // nose + smile
  c.ellipse(S(356), S(272), S(6), S(4.6), C("#101a3a"));
  c.ring(S(352), S(284), S(8), S(2.4), C("#5a7aa8"));
  c.ring(S(344), S(283), S(5), S(2), C("#5a7aa8"));
  c.disc(S(288), S(276), S(7), C("#ffb3cf", 190));

  // Crown
  c.poly(
    [
      [S(292), S(222)],
      [S(292), S(200)],
      [S(303), S(214)],
      [S(316), S(192)],
      [S(329), S(214)],
      [S(340), S(200)],
      [S(340), S(222)],
    ],
    C("#ffd23f"),
  );
  c.rect(S(292), S(218), S(48), S(6), C("#b9821a"));
  c.disc(S(316), S(212), S(2.6), C("#fff3a6"));

  // Bubbles
  c.ring(S(160), S(210), S(12), S(4.5), C("#bff2ff", 230));
  c.ring(S(372), S(196), S(8), S(3.5), C("#bff2ff", 210));
  c.ring(S(384), S(340), S(10), S(3.5), C("#bff2ff", 180));

  return png(size, size, c.px);
}

for (const [name, size, opts] of [
  ["icon-512.png", 512, {}],
  ["icon-192.png", 192, {}],
  ["apple-touch-icon.png", 180, {}],
  ["favicon-32.png", 32, {}],
  ["icon-maskable-512.png", 512, { maskable: true }],
]) {
  writeFileSync(join(OUT, name), render(size, opts));
  console.log("wrote", name);
}
