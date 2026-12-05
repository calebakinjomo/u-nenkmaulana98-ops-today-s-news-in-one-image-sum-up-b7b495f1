// main.ts — "Today's News in One Image" (make.fun, program/v1).
// Renders a newspaper-style front page summing up Sunday 6 December 2026
// from news.json and writes /output/entry.png (1024x1024, <= 1 MiB).
//
// Dependency-free, pure Node stdlib: hand-rolled PNG encoder (node:zlib
// deflate + manual PNG chunks) and an embedded 5x7 bitmap font. No network,
// no external files at runtime except news.json, which ships in this repo.
// Run:  node main.ts        (Node 22.18+; on 22.6-22.17 use
//                             node --experimental-strip-types main.ts)
//
// ALL news content lives in news.json. To update the page, edit news.json
// only — see SUNDAY-UPDATE.md. Never edit story text in this file.

import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// ---------------------------------------------------------------- font ---
// 5x7 bitmap font. Each glyph is 7 rows; each row is a 5-bit number, bit 4
// (value 16) = leftmost pixel. Space between glyphs is 1 pixel column.
const FONT: Record<string, number[]> = {
  " ": [0, 0, 0, 0, 0, 0, 0],
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 21, 10], X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
  a: [0, 0, 14, 1, 15, 17, 15], b: [16, 16, 30, 17, 17, 17, 30],
  c: [0, 0, 14, 17, 16, 17, 14], d: [1, 1, 15, 17, 17, 17, 15],
  e: [0, 0, 14, 17, 31, 16, 14], f: [6, 9, 8, 30, 8, 8, 8],
  g: [0, 15, 17, 17, 15, 1, 14], h: [16, 16, 30, 17, 17, 17, 17],
  i: [4, 0, 12, 4, 4, 4, 14], j: [4, 0, 4, 4, 4, 20, 8],
  k: [16, 16, 18, 20, 24, 20, 18], l: [12, 4, 4, 4, 4, 4, 14],
  m: [0, 0, 26, 21, 21, 21, 21], n: [0, 0, 30, 17, 17, 17, 17],
  o: [0, 0, 14, 17, 17, 17, 14], p: [0, 0, 30, 17, 17, 30, 16],
  q: [0, 0, 15, 17, 17, 15, 1], r: [0, 0, 22, 25, 16, 16, 16],
  s: [0, 0, 15, 16, 14, 1, 30], t: [8, 8, 28, 8, 8, 8, 6],
  u: [0, 0, 17, 17, 17, 19, 13], v: [0, 0, 17, 17, 17, 10, 4],
  w: [0, 0, 17, 21, 21, 21, 10], x: [0, 0, 17, 10, 4, 10, 17],
  y: [0, 0, 17, 17, 15, 1, 14], z: [0, 0, 31, 2, 4, 8, 31],
  "0": [14, 17, 19, 21, 25, 17, 14], "1": [4, 12, 4, 4, 4, 4, 14],
  "2": [14, 17, 1, 6, 8, 16, 31], "3": [31, 2, 4, 2, 1, 17, 14],
  "4": [2, 6, 10, 18, 31, 2, 2], "5": [31, 16, 30, 1, 1, 17, 14],
  "6": [6, 8, 16, 30, 17, 17, 14], "7": [31, 1, 2, 4, 8, 8, 8],
  "8": [14, 17, 17, 14, 17, 17, 14], "9": [14, 17, 17, 15, 1, 2, 12],
  ".": [0, 0, 0, 0, 0, 12, 12], ",": [0, 0, 0, 0, 12, 4, 8],
  ";": [0, 0, 12, 0, 12, 4, 8], "!": [4, 4, 4, 4, 4, 0, 4],
  "?": [14, 17, 1, 2, 4, 0, 4], "'": [4, 4, 8, 0, 0, 0, 0],
  '"': [10, 10, 10, 0, 0, 0, 0], "-": [0, 0, 0, 14, 0, 0, 0],
  "(": [2, 4, 8, 8, 8, 4, 2], ")": [8, 4, 2, 2, 2, 4, 8],
  "/": [1, 1, 2, 2, 4, 8, 8], "&": [12, 18, 20, 8, 21, 18, 13],
  "%": [25, 25, 2, 4, 8, 19, 19], "$": [4, 15, 20, 14, 5, 30, 4],
  "#": [10, 10, 31, 10, 31, 10, 10], "@": [14, 17, 23, 21, 23, 16, 14],
  "+": [0, 4, 4, 31, 4, 4, 0], "*": [0, 4, 21, 14, 21, 4, 0],
  "=": [0, 0, 31, 0, 31, 0, 0], "_": [0, 0, 0, 0, 0, 0, 31],
  ":": [0, 12, 0, 0, 0, 12, 0], "\u2022": [0, 0, 4, 14, 14, 4, 0],
  "\u00a3": [6, 8, 8, 30, 8, 8, 28],
};

// Normalise typographic punctuation to the glyphs above.
function clean(s: string): string {
  return s
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[^\x20-\x7e\u2022\u00a3]/g, "");
}

function textWidth(s: string, scale: number): number {
  return s.length === 0 ? 0 : s.length * 6 * scale - scale;
}

// ------------------------------------------------------------ PNG out ---
const CRC_TABLE: number[] = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}

// Encode an RGB buffer (width*height*3) as a PNG. Deterministic: no
// ancillary chunks, fixed filter (none), fixed zlib level.
function encodePNG(w: number, h: number, rgb: Buffer): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type 2 = RGB
  const raw = Buffer.alloc(h * (1 + w * 3));
  for (let y = 0; y < h; y++) {
    raw[y * (1 + w * 3)] = 0; // filter: none
    rgb.copy(raw, y * (1 + w * 3) + 1, y * w * 3, (y + 1) * w * 3);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ------------------------------------------------------------- canvas ---
const W = 1024;
const H = 1024;
const PAPER: [number, number, number] = [248, 244, 232];
const INK: [number, number, number] = [26, 26, 26];
const RED: [number, number, number] = [163, 22, 33];
const MUTED: [number, number, number] = [92, 86, 76];
const CARD: [number, number, number] = [255, 253, 246];
const RULE: [number, number, number] = [26, 26, 26];

type RGB = [number, number, number];

class Canvas {
  buf: Buffer;
  // Optional clip rectangle: px() refuses to paint outside it.
  private clip: [number, number, number, number] | null = null;
  constructor() {
    this.buf = Buffer.alloc(W * H * 3);
    for (let i = 0; i < W * H; i++) {
      this.buf[i * 3] = PAPER[0];
      this.buf[i * 3 + 1] = PAPER[1];
      this.buf[i * 3 + 2] = PAPER[2];
    }
  }
  setClip(x: number, y: number, w: number, h: number): void {
    this.clip = [Math.floor(x), Math.floor(y), Math.ceil(x + w), Math.ceil(y + h)];
  }
  clearClip(): void {
    this.clip = null;
  }
  px(x: number, y: number, c: RGB): void {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    if (this.clip && (x < this.clip[0] || x >= this.clip[2] || y < this.clip[1] || y >= this.clip[3])) return;
    const i = (y * W + x) * 3;
    this.buf[i] = c[0]; this.buf[i + 1] = c[1]; this.buf[i + 2] = c[2];
  }
  rect(x: number, y: number, w: number, h: number, c: RGB): void {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(W, Math.ceil(x + w));
    const y1 = Math.min(H, Math.ceil(y + h));
    for (let yy = y0; yy < y1; yy++) {
      for (let xx = x0; xx < x1; xx++) this.px(xx, yy, c);
    }
  }
  hline(x: number, y: number, w: number, t: number, c: RGB): void {
    this.rect(x, y, w, t, c);
  }
  vline(x: number, y: number, h: number, t: number, c: RGB): void {
    this.rect(x, y, t, h, c);
  }
  // Outline box (border thickness t).
  frame(x: number, y: number, w: number, h: number, t: number, c: RGB): void {
    this.rect(x, y, w, t, c);
    this.rect(x, y + h - t, w, t, c);
    this.rect(x, y, t, h, c);
    this.rect(x + w - t, y, t, h, c);
  }
  circle(cx: number, cy: number, r: number, c: RGB): void {
    const r2 = r * r;
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const dx = x - cx, dy = y - cy;
        if (dx * dx + dy * dy <= r2) this.px(x, y, c);
      }
    }
  }
  // Bresenham line, thickness t. Coordinates are rounded: the callers
  // pass fractional scene geometry, and Bresenham only terminates on
  // integer endpoints.
  line(x0: number, y0: number, x1: number, y1: number, t: number, c: RGB): void {
    x0 = Math.round(x0); y0 = Math.round(y0);
    x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy, x = x0, y = y0;
    for (;;) {
      this.rect(x - Math.floor(t / 2), y - Math.floor(t / 2), t, t, c);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x += sx; }
      if (e2 <= dx) { err += dx; y += sy; }
    }
  }
  // Filled triangle.
  tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
    const minX = Math.floor(Math.min(x0, x1, x2));
    const maxX = Math.ceil(Math.max(x0, x1, x2));
    const minY = Math.floor(Math.min(y0, y1, y2));
    const maxY = Math.ceil(Math.max(y0, y1, y2));
    const d = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
    if (d === 0) return;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const a = ((x1 - x) * (y2 - y) - (y1 - y) * (x2 - x)) / d;
        const b = ((x2 - x) * (y0 - y) - (y2 - y) * (x0 - x)) / d;
        const g = 1 - a - b;
        if (a >= 0 && b >= 0 && g >= 0) this.px(x, y, c);
      }
    }
  }
  char(ch: string, x: number, y: number, scale: number, c: RGB): void {
    const g = FONT[ch] ?? FONT["?"];
    for (let r = 0; r < 7; r++) {
      const row = g[r];
      for (let col = 0; col < 5; col++) {
        if (row & (16 >> col)) this.rect(x + col * scale, y + r * scale, scale, scale, c);
      }
    }
  }
  text(s: string, x: number, y: number, scale: number, c: RGB): number {
    const t = clean(s);
    for (let i = 0; i < t.length; i++) this.char(t[i], x + i * 6 * scale, y, scale, c);
    return textWidth(t, scale);
  }
  textCentered(s: string, cx: number, y: number, scale: number, c: RGB): void {
    const t = clean(s);
    this.text(t, Math.round(cx - textWidth(t, scale) / 2), y, scale, c);
  }
}

// Word-wrap: returns lines that fit maxWidth px at the given scale.
// Splits over-long words rather than overflowing.
function wrap(text: string, maxWidth: number, scale: number): string[] {
  const words = clean(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  const charW = 6 * scale;
  for (const word of words) {
    let w = word;
    while (textWidth(w, scale) > maxWidth) {
      const take = Math.max(1, Math.floor(maxWidth / charW));
      if (cur) { lines.push(cur); cur = ""; }
      lines.push(w.slice(0, take));
      w = w.slice(take);
    }
    const trial = cur ? cur + " " + w : w;
    if (textWidth(trial, scale) <= maxWidth) cur = trial;
    else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [""];
}

// Draw wrapped text; returns the y just below the last line.
function paragraph(cv: Canvas, text: string, x: number, y: number, maxWidth: number,
                    scale: number, c: RGB, lineGap = 4): number {
  const lines = wrap(text, maxWidth, scale);
  const lh = 7 * scale + lineGap;
  for (let i = 0; i < lines.length; i++) cv.text(lines[i], x, y + i * lh, scale, c);
  return y + lines.length * lh;
}

// ------------------------------------------------------------ scenes ---
// Small flat vector illustrations, one per story. Each draws inside the
// box (x, y, w, h). Keep shapes inside the box.
const SKY: RGB = [168, 205, 226];
const SKY_DARK: RGB = [94, 138, 168];
const GREEN: RGB = [96, 160, 90];
const GREEN_D: RGB = [58, 110, 60];
const SAND: RGB = [224, 200, 150];
const STONE: RGB = [196, 188, 172];
const GOLD: RGB = [212, 160, 48];
const NAVY: RGB = [38, 58, 86];
const GREY: RGB = [120, 120, 118];
const WHITE: RGB = [255, 255, 255];
const CLOUD: RGB = [240, 240, 238];

function scene(cv: Canvas, kind: string, x: number, y: number, w: number, h: number): void {
  cv.setClip(x, y, w, h);
  cv.rect(x, y, w, h, SKY);
  const cx = x + w / 2;
  const cy = y + h / 2;
  switch (kind) {
    case "globe": { // world globe over a horizon
      cv.rect(x, y + h * 0.72, w, h * 0.28, GREEN_D);
      cv.circle(cx, cy - h * 0.06, h * 0.34, [70, 130, 180]);
      cv.circle(cx, cy - h * 0.06, h * 0.34, [70, 130, 180]);
      // meridians + equator
      cv.vline(cx, Math.round(cy - h * 0.4), Math.round(h * 0.68), 3, WHITE);
      cv.hline(Math.round(cx - h * 0.34), Math.round(cy - h * 0.06), Math.round(h * 0.68), 3, WHITE);
      cv.circle(cx - h * 0.14, cy - h * 0.16, h * 0.09, GREEN);
      cv.circle(cx + h * 0.15, cy + h * 0.08, h * 0.07, GREEN);
      cv.circle(cx + h * 0.05, cy - h * 0.24, h * 0.05, GREEN);
      break;
    }
    case "stadium": { // floodlit pitch
      cv.rect(x, y + h * 0.55, w, h * 0.45, GREEN);
      cv.rect(x, y + h * 0.55, w, 4, WHITE);
      cv.circle(cx, y + h * 0.78, h * 0.13, WHITE);
      cv.circle(cx, y + h * 0.78, h * 0.10, GREEN);
      cv.rect(x + w * 0.08, y + h * 0.08, w * 0.10, h * 0.34, GREY);
      cv.rect(x + w * 0.82, y + h * 0.08, w * 0.10, h * 0.34, GREY);
      cv.circle(x + w * 0.13, y + h * 0.06, h * 0.06, GOLD);
      cv.circle(x + w * 0.87, y + h * 0.06, h * 0.06, GOLD);
      cv.rect(x + w * 0.30, y + h * 0.30, w * 0.40, h * 0.22, WHITE);
      cv.rect(x + w * 0.30, y + h * 0.30, w * 0.40, 4, NAVY);
      break;
    }
    case "parliament": { // domed government building
      cv.rect(x, y + h * 0.72, w, h * 0.28, SAND);
      cv.rect(x + w * 0.14, y + h * 0.42, w * 0.72, h * 0.32, STONE);
      cv.circle(cx, y + h * 0.42, h * 0.30, NAVY);
      cv.rect(cx - 2, y + h * 0.12, 4, h * 0.16, NAVY);
      cv.circle(cx, y + h * 0.11, 5, GOLD);
      for (let i = 0; i < 5; i++) {
        const px = x + w * (0.22 + i * 0.14);
        cv.rect(px, y + h * 0.50, w * 0.045, h * 0.24, WHITE);
      }
      cv.rect(x + w * 0.14, y + h * 0.38, w * 0.72, h * 0.05, WHITE);
      break;
    }
    case "market": { // rising bars + arrow
      cv.rect(x, y + h * 0.72, w, h * 0.28, SAND);
      const bars = [0.30, 0.48, 0.38, 0.62, 0.80];
      for (let i = 0; i < bars.length; i++) {
        const bx = x + w * (0.10 + i * 0.17);
        const bh = h * bars[i];
        cv.rect(bx, y + h * 0.78 - bh, w * 0.11, bh, i === bars.length - 1 ? RED : NAVY);
      }
      cv.line(x + w * 0.08, y + h * 0.62, x + w * 0.88, y + h * 0.10, 5, RED);
      cv.tri(x + w * 0.80, y + h * 0.16, x + w * 0.94, y + h * 0.06, x + w * 0.86, y + h * 0.24, RED);
      break;
    }
    case "storm": { // cloud, rain, lightning
      cv.rect(x, y, w, h, [110, 125, 145]);
      cv.circle(cx - w * 0.14, y + h * 0.34, h * 0.20, CLOUD);
      cv.circle(cx + w * 0.10, y + h * 0.30, h * 0.24, CLOUD);
      cv.circle(cx + w * 0.26, y + h * 0.38, h * 0.16, CLOUD);
      cv.rect(cx - w * 0.28, y + h * 0.34, w * 0.56, h * 0.16, CLOUD);
      for (let i = 0; i < 4; i++) {
        const rx = x + w * (0.16 + i * 0.16);
        cv.line(rx, y + h * 0.58, rx - 6, y + h * 0.78, 4, [90, 140, 190]);
      }
      cv.tri(cx + w * 0.28, y + h * 0.52, cx + w * 0.16, y + h * 0.74, cx + w * 0.30, y + h * 0.74, GOLD);
      cv.tri(cx + w * 0.24, y + h * 0.70, cx + w * 0.34, y + h * 0.92, cx + w * 0.22, y + h * 0.92, GOLD);
      break;
    }
    case "rocket": { // rocket over stars
      cv.rect(x, y, w, h, NAVY);
      for (const [sx, sy] of [[0.15, 0.2], [0.8, 0.15], [0.65, 0.35], [0.25, 0.55], [0.85, 0.6], [0.1, 0.75]] as const) {
        cv.circle(x + w * sx, y + h * sy, 3, WHITE);
      }
      cv.circle(cx, cy - h * 0.05, h * 0.10, CLOUD);
      cv.tri(cx - h * 0.10, cy - h * 0.12, cx, cy - h * 0.34, cx + h * 0.10, cy - h * 0.12, WHITE);
      cv.rect(cx - h * 0.10, cy - h * 0.12, h * 0.20, h * 0.26, WHITE);
      cv.tri(cx - h * 0.10, cy + h * 0.14, cx - h * 0.20, cy + h * 0.26, cx - h * 0.10, cy + h * 0.10, RED);
      cv.tri(cx + h * 0.10, cy + h * 0.14, cx + h * 0.20, cy + h * 0.26, cx + h * 0.10, cy + h * 0.10, RED);
      cv.tri(cx - h * 0.05, cy + h * 0.14, cx, cy + h * 0.36, cx + h * 0.05, cy + h * 0.14, GOLD);
      break;
    }
    case "court": { // columns + gavel base
      cv.rect(x, y + h * 0.72, w, h * 0.28, SAND);
      cv.rect(x + w * 0.10, y + h * 0.30, w * 0.80, h * 0.06, STONE);
      cv.rect(x + w * 0.10, y + h * 0.66, w * 0.80, h * 0.06, STONE);
      for (let i = 0; i < 4; i++) {
        const px = x + w * (0.16 + i * 0.20);
        cv.rect(px, y + h * 0.36, w * 0.07, h * 0.30, WHITE);
      }
      cv.tri(cx - w * 0.30, y + h * 0.30, cx, y + h * 0.08, cx + w * 0.30, y + h * 0.30, NAVY);
      break;
    }
    case "lab": { // flask + bubbles
      cv.rect(x + w * 0.10, y + h * 0.70, w * 0.80, h * 0.08, STONE);
      cv.rect(cx - w * 0.05, y + h * 0.16, w * 0.10, h * 0.22, WHITE);
      cv.tri(cx - w * 0.22, y + h * 0.70, cx - w * 0.05, y + h * 0.36, cx + w * 0.05, y + h * 0.36, WHITE);
      cv.tri(cx + w * 0.22, y + h * 0.70, cx - w * 0.05, y + h * 0.36, cx + w * 0.05, y + h * 0.36, WHITE);
      cv.rect(cx - w * 0.22, y + h * 0.55, w * 0.44, h * 0.15, [70, 160, 120]);
      cv.circle(cx - w * 0.08, y + h * 0.44, 5, [70, 160, 120]);
      cv.circle(cx + w * 0.07, y + h * 0.30, 4, [70, 160, 120]);
      break;
    }
    case "ship": { // cargo ship at sea
      cv.rect(x, y + h * 0.62, w, h * 0.38, [70, 130, 180]);
      cv.rect(x + w * 0.12, y + h * 0.46, w * 0.76, h * 0.16, [150, 60, 50]);
      cv.rect(x + w * 0.20, y + h * 0.30, w * 0.16, h * 0.16, NAVY);
      cv.rect(x + w * 0.40, y + h * 0.30, w * 0.16, h * 0.16, GOLD);
      cv.rect(x + w * 0.60, y + h * 0.30, w * 0.16, h * 0.16, GREEN);
      cv.rect(cx - 3, y + h * 0.14, 6, h * 0.18, NAVY);
      cv.line(x + w * 0.10, y + h * 0.66, x + w * 0.30, y + h * 0.72, 3, WHITE);
      cv.line(x + w * 0.60, y + h * 0.68, x + w * 0.85, y + h * 0.74, 3, WHITE);
      break;
    }
    case "ballot": { // ballot box + tick
      cv.rect(x, y + h * 0.70, w, h * 0.30, SAND);
      cv.rect(x + w * 0.28, y + h * 0.34, w * 0.44, h * 0.36, NAVY);
      cv.rect(x + w * 0.24, y + h * 0.26, w * 0.52, h * 0.08, NAVY);
      cv.rect(cx - w * 0.10, y + h * 0.22, w * 0.20, h * 0.06, WHITE);
      cv.line(x + w * 0.36, y + h * 0.55, x + w * 0.46, y + h * 0.64, 6, GOLD);
      cv.line(x + w * 0.46, y + h * 0.64, x + w * 0.64, y + h * 0.40, 6, GOLD);
      cv.rect(x + w * 0.14, y + h * 0.14, w * 0.20, h * 0.26, WHITE);
      cv.rect(x + w * 0.14, y + h * 0.14, w * 0.20, h * 0.06, RED);
      break;
    }
    default: { // mountain sunrise fallback
      cv.tri(x, y + h, cx - w * 0.10, y + h * 0.30, cx + w * 0.20, y + h, GREEN_D);
      cv.tri(cx - w * 0.05, y + h, cx + w * 0.25, y + h * 0.18, x + w, y + h, GREEN);
      cv.circle(x + w * 0.78, y + h * 0.22, h * 0.12, GOLD);
      break;
    }
  }
  cv.clearClip();
}

// ------------------------------------------------------------ layout ---
interface Story { headline: string; body: string; source: string; scene: string }
interface Brief { text: string; source: string }
interface News {
  paper: string;
  edition_date: string;
  lead: { kicker: string; headline: string; deck: string; body: string[]; source: string; scene: string };
  stories: Story[];
  briefs: Brief[];
}

const M = 30;               // page margin
const CW = W - 2 * M;       // content width = 964
const DATE = "6 December 2026";

// Truncate wrapped lines to maxLines, adding "..." to the last line.
function fitLines(text: string, maxWidth: number, scale: number, maxLines: number): string[] {
  const lines = wrap(text, maxWidth, scale);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1];
  while (last.length > 0 && textWidth(last + "...", scale) > maxWidth) last = last.slice(0, -1);
  kept[maxLines - 1] = last + "...";
  return kept;
}

function drawLines(cv: Canvas, lines: string[], x: number, y: number, scale: number, c: RGB, lineGap = 4): number {
  const lh = 7 * scale + lineGap;
  for (let i = 0; i < lines.length; i++) cv.text(lines[i], x, y + i * lh, scale, c);
  return y + lines.length * lh;
}

function sourceLine(source: string): string {
  return `Source: ${source} - ${DATE}`;
}

function render(news: News): Canvas {
  const cv = new Canvas();
  const placeholder =
    news.lead.source === "PLACEHOLDER" ||
    news.stories.some((s) => s.source === "PLACEHOLDER");

  // Placeholder banner: the image must never be mistaken for real news.
  let top = M;
  if (placeholder) {
    cv.rect(0, 0, W, 22, RED);
    cv.textCentered("LAYOUT TEST - PLACEHOLDER CONTENT - NOT FOR SUBMISSION", W / 2, 4, 2, WHITE);
    top = 30;
  }

  // ---- masthead ----
  cv.textCentered(news.paper, W / 2, top, 6, INK);
  const mastBottom = top + 7 * 6;
  cv.hline(M, mastBottom + 8, CW, 3, RULE);
  cv.hline(M, mastBottom + 14, CW, 1, RULE);
  cv.textCentered(`SUNDAY ${DATE.toUpperCase()}`, W / 2, mastBottom + 22, 3, INK);
  cv.textCentered("ONE PAGE - ONE DAY - THE WORLD, SUMMED UP", W / 2, mastBottom + 48, 2, MUTED);
  const mastEnd = mastBottom + 48 + 14 + 10;

  // ---- lead story ----
  const lead = news.lead;
  let y = mastEnd;
  cv.text(lead.kicker, M, y, 2, RED);
  y += 18 + 6;
  y = drawLines(cv, fitLines(lead.headline, CW, 4, 2), M, y, 4, INK, 6);
  y += 8;
  y = drawLines(cv, fitLines(lead.deck, CW, 2, 2), M, y, 2, MUTED, 4);
  y += 10;
  const leadImgX = M + 600;
  const leadImgW = CW - 600;
  const leadImgH = 196;
  const textW = 590;
  let ty = y;
  for (const para of lead.body.slice(0, 2)) {
    ty = drawLines(cv, fitLines(para, textW, 2, 3), M, ty, 2, INK, 4);
    ty += 8;
  }
  scene(cv, lead.scene, leadImgX, y, leadImgW, leadImgH);
  cv.frame(leadImgX, y, leadImgW, leadImgH, 2, INK);
  const leadBottom = Math.max(ty, y + leadImgH);
  cv.text(sourceLine(lead.source), M, leadBottom + 10, 2, RED);
  const leadEnd = leadBottom + 10 + 14 + 12;
  cv.hline(M, leadEnd, CW, 3, RULE);

  // ---- story cards: 3 + 3 (five stories + IN BRIEF box) ----
  const gridY = leadEnd + 12;
  const cardW = Math.floor((CW - 2 * 14) / 3); // 312
  const cardH = 212;
  const rowGap = 12;
  const slots: Array<{ kind: "story"; story: Story } | { kind: "briefs" }> = news.stories
    .slice(0, 5)
    .map((story) => ({ kind: "story" as const, story }));
  slots.push({ kind: "briefs" as const });

  slots.forEach((slot, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const cx = M + col * (cardW + 14);
    const cy = gridY + row * (cardH + rowGap);
    cv.rect(cx, cy, cardW, cardH, CARD);
    cv.frame(cx, cy, cardW, cardH, 2, INK);
    const ix = cx + 10, iw = cardW - 20;
    if (slot.kind === "story") {
      const s = slot.story;
      scene(cv, s.scene, ix, cy + 10, iw, 76);
      cv.frame(ix, cy + 10, iw, 76, 2, INK);
      let yy = cy + 10 + 76 + 8;
      yy = drawLines(cv, fitLines(s.headline, iw, 2, 2), ix, yy, 2, INK, 4);
      yy += 4;
      yy = drawLines(cv, fitLines(s.body, iw, 2, 2), ix, yy, 2, INK, 4);
      yy += 4;
      cv.text(`Source: ${s.source}`, ix, yy, 2, RED);
      cv.text(DATE, ix, yy + 18, 2, MUTED);
    } else {
      cv.text("IN BRIEF", ix, cy + 8, 2, RED);
      cv.hline(ix, cy + 28, iw, 2, RULE);
      let yy = cy + 36;
      for (const b of news.briefs.slice(0, 3)) {
        yy = drawLines(cv, fitLines(b.text, iw, 2, 2), ix, yy, 2, INK, 4);
        cv.text(`${b.source} - 6 Dec 2026`, ix, yy + 2, 2, MUTED);
        yy += 2 + 14 + 6;
      }
    }
  });

  // ---- footer ----
  const footY = gridY + 2 * cardH + rowGap + 8;
  cv.hline(M, footY, CW, 1, RULE);
  cv.textCentered(`${news.paper} - SUNDAY ${DATE.toUpperCase()}`, W / 2, footY + 8, 2, MUTED);
  return cv;
}

// -------------------------------------------------------------- main ---
function main(): void {
  const here = dirname(fileURLToPath(import.meta.url));
  const news: News = JSON.parse(readFileSync(join(here, "news.json"), "utf-8"));
  if (!news.lead || !Array.isArray(news.stories) || news.stories.length !== 5) {
    throw new Error("news.json must hold a lead and exactly 5 stories");
  }
  if (!Array.isArray(news.briefs) || news.briefs.length !== 3) {
    throw new Error("news.json must hold exactly 3 briefs");
  }
  const cv = render(news);
  const png = encodePNG(W, H, cv.buf);
  if (png.length > 1048576) throw new Error(`PNG too large: ${png.length} bytes (> 1 MiB)`);
  const outPath = process.env.OUTPUT_PATH ?? "/output/entry.png";
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, png);
  console.log(`wrote ${outPath}: ${W}x${H}, ${png.length} bytes`);
}

main();
