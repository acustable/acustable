// Shared drawing helpers for the profile artwork.
// All text is converted to outlines, so the SVGs carry no font files and
// render the same everywhere an <img> can show them.

import * as fontkit from "fontkit";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Supply Mono is licensed, so it is read from the portfolio checkout and never
// copied into this repo. Point ABFIN_FONTS somewhere else if it moves.
const FONT_DIR = process.env.ABFIN_FONTS ?? path.resolve(ROOT, "../portfolio/public/fonts");
const grotesk = (weight) =>
  fontkit.openSync(
    path.join(ROOT, `node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-${weight}-normal.woff2`),
  );
const mono = (name) => fontkit.openSync(path.join(FONT_DIR, `SupplyMono-${name}.ttf`));

export const F = {
  head: grotesk(700),
  body: grotesk(400),
  mono: mono("Regular"),
  monoMed: mono("Medium"),
  monoBold: mono("Bold"),
};

export const THEMES = {
  dark: {
    bg: "#000000",
    fg: "#ffffff",
    f2: "rgba(255,255,255,.8)",
    mu: "rgba(255,255,255,.5)",
    fa: "rgba(255,255,255,.3)",
    ln: "rgba(255,255,255,.16)",
    ok: "#22c55e",
    hb: "#ffffff",
    hf: "#000000",
    s1: "#141414",
    s2: "#2a2a2a",
  },
  light: {
    bg: "#f5f5f5",
    fg: "#1a1a1a",
    f2: "rgba(0,0,0,.75)",
    mu: "rgba(0,0,0,.55)",
    fa: "rgba(0,0,0,.38)",
    ln: "rgba(0,0,0,.16)",
    ok: "#16a34a",
    hb: "#1a1a1a",
    hf: "#ffffff",
    s1: "#ffffff",
    s2: "#dcdcdc",
  },
};

export const r = (n) => Math.round(n * 100) / 100;

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

/** Lay a string out at a size. Tracking is in em, as in CSS letter-spacing. */
function shape(font, str, size, tracking = 0) {
  const run = font.layout(str);
  const s = size / font.unitsPerEm;
  let x = 0;
  const glyphs = run.glyphs.map((glyph, i) => {
    const pos = run.positions[i];
    const g = { glyph, x: x + pos.xOffset * s, advance: pos.xAdvance * s };
    x += pos.xAdvance * s + tracking * size;
    return g;
  });
  return { glyphs, s, width: Math.max(0, x - tracking * size) };
}

export function measure(font, str, size, tracking = 0) {
  return shape(font, str, size, tracking).width;
}

const startX = (x, width, anchor) => (anchor === "middle" ? x - width / 2 : anchor === "end" ? x - width : x);

/** One path `d` per glyph, positioned on the canvas. Spaces are dropped. */
export function glyphPaths(font, str, { x, y, size, anchor = "start", tracking = 0 }) {
  const sh = shape(font, str, size, tracking);
  const x0 = startX(x, sh.width, anchor);
  const paths = sh.glyphs
    .map(({ glyph, x: gx }) => glyph.path.scale(sh.s, -sh.s).translate(x0 + gx, y).toSVG())
    .filter((d) => d.length > 0);
  return { paths, x0, width: sh.width };
}

// Every glyph is defined once per sheet and placed with <use>, which keeps a
// row of body text to a few kilobytes instead of sixty.
const fontKeys = new Map(Object.values(F).map((font, i) => [font, "abcdefgh"[i]]));
let symbols = new Map();

/** A string set in outlined glyphs. */
export function text(font, str, { x, y, size, anchor = "start", tracking = 0, cls = "fg", attrs = "" }) {
  const sh = shape(font, str, size, tracking);
  const x0 = startX(x, sh.width, anchor);
  const uses = sh.glyphs
    .map(({ glyph, x: gx }) => {
      const d = glyph.path.toSVG();
      if (!d) return "";
      const id = `${fontKeys.get(font)}${glyph.id}`;
      symbols.set(id, d);
      return `<use href="#${id}" x="${Math.round(gx / sh.s)}"/>`;
    })
    .join("");
  return `<g class="${cls}"${attrs ? " " + attrs : ""} transform="translate(${r(x0)} ${r(y)}) scale(${sh.s.toFixed(5)} -${sh.s.toFixed(5)})">${uses}</g>`;
}

/** The site's highlight label: mono text on a solid block. `y` is the block's center. */
export function chip(str, { x, y, size, anchor = "start", tracking = 0.15, font = F.monoMed, padX, padY }) {
  const px = padX ?? size * 0.45;
  const py = padY ?? size * 0.42;
  const cap = (font.capHeight / font.unitsPerEm) * size;
  const tw = measure(font, str, size, tracking);
  const w = tw + px * 2;
  const h = cap + py * 2;
  const x0 = startX(x, w, anchor);
  const svg =
    `<rect class="hb" x="${r(x0)}" y="${r(y - h / 2)}" width="${r(w)}" height="${r(h)}"/>` +
    text(font, str, { x: x0 + px, y: y + cap / 2, size, tracking, cls: "hf" });
  return { svg, w, h, x0 };
}

/** Word wrap against a pixel width, then evened out so no line is left with one word. */
export function wrap(font, str, size, maxWidth, tracking = 0) {
  const greedy = (limit) => {
    const lines = [];
    let line = "";
    for (const word of str.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (line && measure(font, next, size, tracking) > limit) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    if (line) lines.push(line);
    return lines;
  };
  const lines = greedy(maxWidth);
  if (lines.length < 2) return lines;
  let lo = 0;
  let hi = maxWidth;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    if (greedy(mid).length <= lines.length) hi = mid;
    else lo = mid;
  }
  return greedy(hi);
}

export const hline = (y, x1, x2) => `<path class="ln" d="M${x1} ${y}H${x2}"/>`;
export const vline = (x, y1, y2) => `<path class="ln" d="M${x} ${y1}V${y2}"/>`;

/** A registration mark, the kind printed at the corner of a sheet. */
export const cross = (x, y, size = 5) =>
  `<path class="sfa" d="M${x - size} ${y}H${x + size}M${x} ${y - size}V${y + size}"/>`;

/** The ABFIN logo's paths, in its own 854 x 278 coordinate space. */
export const LOGO = [
  ...fs.readFileSync(path.join(ROOT, "scripts/brand/abfin-logo.svg"), "utf8").matchAll(/ d="([^"]+)"/g),
].map((m) => m[1]);
export const LOGO_SIZE = { w: 854, h: 278 };
// Centers of the three holes punched through the A and the B.
export const LOGO_HOLES = [
  [105.354, 109.272],
  [274.354, 96.037],
  [275.354, 192.863],
];

// Still noise, as on abfin.co: light specks for a dark sheet, dark specks for a light one.
// A 128 px tile drawn at 64, so it is sharp on a retina screen. It is embedded in each
// sheet, because an SVG shown as an image cannot load another file.
// The grain tile is 128 pixels square. GitHub shows the 840-wide sheets at 846 CSS pixels, so on a
// 2x screen this size puts one pixel of the tile on one pixel of the screen.
const TILE = Math.round(((64 * 840) / 846) * 1000) / 1000;

const GRAIN = Object.fromEntries(
  [["dark", "grain-light.png"], ["light", "grain-dark.png"]].map(([theme, file]) => [
    theme,
    fs.readFileSync(path.join(ROOT, "scripts/brand", file)).toString("base64"),
  ]),
);

/** The sheet's own surface: the background color with the grain on it. Use it to paint over something. */
export const surface = (x, y, w, h) =>
  `<rect class="bg" x="${x}" y="${y}" width="${w}" height="${h}"/><rect fill="url(#gn)" x="${x}" y="${y}" width="${w}" height="${h}"/>`;

/** Wrap a drawing in an <svg> with the theme's classes and a hairline frame. */
/** `spare` is empty width to the right of the sheet: the space between it and a neighbor. */
export function sheet({ w, h, theme, title, body, css = "", defs = "", spare = 0 }) {
  const t = THEMES[theme];
  const base =
    `.bg{fill:${t.bg}}.fg{fill:${t.fg}}.f2{fill:${t.f2}}.mu{fill:${t.mu}}.fa{fill:${t.fa}}` +
    `.ok{fill:${t.ok}}.hb{fill:${t.hb}}.hf{fill:${t.hf}}.s1{fill:${t.s1}}.s2{fill:${t.s2}}` +
    `.ln{stroke:${t.ln};fill:none}.sfg{stroke:${t.fg};fill:none}.smu{stroke:${t.mu};fill:none}` +
    `.sfa{stroke:${t.fa};fill:none}.sok{stroke:${t.ok};fill:none}` +
    `@keyframes on{0%,100%{opacity:1}}@keyframes off{0%,100%{opacity:0}}`;
  const glyphs = [...symbols].map(([id, d]) => `<path id="${id}" d="${d}"/>`).join("");
  symbols = new Map();
  const still = `@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w + spare} ${h}" width="${w + spare}" height="${h}" role="img" aria-label="${esc(title)}">` +
    `<title>${esc(title)}</title>` +
    `<style>${base}${css}${still}</style>` +
    `<defs>${glyphs}${defs}` +
    `<pattern id="gn" width="${TILE}" height="${TILE}" patternUnits="userSpaceOnUse">` +
    // Drawn without smoothing: GitHub shows the sheets a little off their own size, and smoothing blurs the grain.
    `<image href="data:image/png;base64,${GRAIN[theme]}" width="${TILE}" height="${TILE}" style="image-rendering:pixelated"/></pattern></defs>` +
    surface(0, 0, w, h) +
    body +
    `<rect class="ln" x=".5" y=".5" width="${w - 1}" height="${h - 1}"/>` +
    `</svg>\n`
  );
}

/** Small deterministic generator, so a rebuild does not churn the artwork. */
export function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}
