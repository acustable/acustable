// The ABFIN terrain, drawn as SVG paths.
// The valley is the one baked for the portfolio's WebGL scene
// (src/lib/terrain/scene.ts). Each cross-section is a path filled with black,
// painted far to near, so a ridge hides the ones behind it.

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { ROOT } from "./lib.mjs";

const MAX_HEIGHT = 64;

/** Reads the valley baked by the portfolio's scripts/bake-terrain.mjs. */
export function loadValley(file = path.join(ROOT, "scripts/brand/valley.bin")) {
  const bytes = zlib.gunzipSync(fs.readFileSync(file));
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const [columns, rows, cell] = new Uint32Array(buffer, 0, 3);
  const steps = new Uint16Array(buffer, 12);
  const heights = new Float32Array(columns * rows);
  for (let row = 0, at = 0; row < rows; row++) {
    for (let column = 0, value = 0; column < columns; column++, at++) {
      value = (value + steps[at]) & 65535;
      heights[at] = (value / 65535) * MAX_HEIGHT;
    }
  }
  return { columns, rows, cell: cell / 1e6, heights };
}

/** Points to keep so the line stays within `tolerance` pixels of itself. */
function keepers(points, tolerance, keep = new Set()) {
  const walk = (a, b) => {
    const [ax, ay] = points[a];
    const [bx, by] = points[b];
    const length = Math.hypot(bx - ax, by - ay) || 1;
    let worst = 0;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const off = Math.abs((points[i][0] - ax) * (by - ay) - (points[i][1] - ay) * (bx - ax)) / length;
      if (off > worst) {
        worst = off;
        at = i;
      }
    }
    if (worst > tolerance) {
      keep.add(at);
      walk(a, at);
      walk(at, b);
    }
  };
  keep.add(0);
  keep.add(points.length - 1);
  walk(0, points.length - 1);
  return keep;
}

const n = (v) => {
  const s = (Math.round(v * 10) / 10).toString();
  return s.startsWith("0.") ? s.slice(1) : s.startsWith("-0.") ? "-" + s.slice(2) : s;
};

/**
 * A flight over the valley that never ends, seen through a window `w` by `h`.
 *
 * A cross-section of the land, seen from the air, is the same shape at every
 * distance: only its size changes, about the point on the horizon the camera
 * flies toward. So each line is drawn once and only scaled, small where it
 * comes in at the top of the window and growing as it passes underneath. The
 * lines are evenly spaced along the valley and move at one speed, which on
 * screen means they spread apart and speed up as they come near, as land does.
 * The valley loops, so a line that has passed the camera starts again at the
 * far end. Only transforms move, so it runs in every browser.
 *
 * `lines` is how many cross-sections make up the loop and `inView` how many of
 * them are in the window at once. `across` is the columns of valley across the
 * bottom of the window, `horizon` how far above the window the horizon sits,
 * in window heights, and `relief` the height of the tallest peak as a share of
 * the camera's. `curve` is a power below 1 that gives the low ground more of
 * that height than the peaks. `period` is the seconds for one loop, `light`
 * the brightness of the lines, and `margin` the spare width that banking uncovers.
 */
export function flightSvg(valley, { id, w, h, lines = 32, inView = 10, across, horizon = 1.3, relief = 0.66, curve = 0.55, period = 40, weight, light = 0.92, margin, tolerance = 0.4, riseAt = 0.8, riseFor = 2.2, bankFor = 13 }) {
  const { columns, rows, heights } = valley;
  // The row of the valley each line follows: evenly spaced, whatever the count.
  const rowOf = (j) => Math.floor(((lines - 1 - j) * rows) / lines);
  // Everything is measured from the vanishing point. At scale 1 the ground is at the window's bottom edge.
  const above = horizon * h;
  const ground = above + h;
  const per = w / across;
  const atTop = above / ground;
  const step = (1 / atTop - 1) / inView;
  const peak = relief * ground;
  // A line leaves once its tallest peak is under the window, and starts again far above it.
  const nearest = (ground + 28) / (ground - peak);
  const farthest = 1 / (1 / nearest + lines * step);
  const scaleAt = (phase) => 1 / (1 / farthest - (1 / farthest - 1 / nearest) * phase);
  // A line has to start again out of sight, above the window. If it would start inside, the loop needs more lines.
  if (farthest * ground - above > -14) throw new Error(`flightSvg: ${lines} lines are too few for ${inView} in view`);

  let low = Infinity;
  let high = -Infinity;
  for (let j = 0; j < lines; j++) {
    for (let c = 0; c < columns; c++) {
      low = Math.min(low, heights[rowOf(j) * columns + c]);
      high = Math.max(high, heights[rowOf(j) * columns + c]);
    }
  }
  // Lines in the window have to reach its sides. Past the edge of the valley, it is mirrored.
  const half = Math.ceil((w / 2 + margin) / atTop / per);
  const middle = Math.floor(columns / 2);
  const mirrored = (c) => {
    const last = columns - 1;
    const m = Math.abs(c) % (2 * last);
    return m > last ? 2 * last - m : m;
  };
  // Beyond that each line runs on level, and down and back out of sight, so its fill hides the lines behind.
  const wide = Math.ceil((w / 2 + margin) / farthest) + 40;
  const drop = Math.ceil((ground + 40) / farthest);

  // The share of a loop, in percent, a line is left out either side of starting again.
  const clear = Math.min(0.1, 30 / lines);
  let defs = "";
  let back = "";
  let front = "";
  let css = "";
  for (let j = 0; j < lines; j++) {
    // The lowest row is the nearest, so flying forward meets the rows in order.
    const at = rowOf(j) * columns;
    const points = [];
    for (let o = -half; o <= half; o++) {
      const up = ((heights[at + mirrored(middle + o)] - low) / (high - low)) ** curve * peak;
      points.push([o * per, ground - up]);
    }
    const kept = [...keepers(points, tolerance)].sort((a, b) => a - b).map((i) => points[i].map((v) => Math.round(v * 10) / 10));
    let d = `M${-wide} ${n(kept[0][1])}H${n(kept[0][0])}l`;
    for (let i = 1; i < kept.length; i++) {
      const dx = n(kept[i][0] - kept[i - 1][0]);
      const dy = n(kept[i][1] - kept[i - 1][1]);
      d += `${i > 1 && !dx.startsWith("-") ? " " : ""}${dx}${dy.startsWith("-") ? "" : " "}${dy}`;
    }
    defs += `<path id="${id}${j}" class="${id}z" d="${d}H${wide}V${drop}H${-wide}"/>`;

    // Every line is in the picture twice. A line that has started again is the
    // farthest, and has to be painted first: until then the copy in front is
    // shown, and after it the copy at the back. A line that has started again
    // covers the whole window with its fill, so the copy in front must be gone
    // before that moment and the one at the back must wait until after it. Both
    // switch while the line is out of sight, a moment either side, and in one
    // step. The times are written out to a fraction of a millisecond: rounded
    // ones leave the front copy up after its line has jumped, and the picture
    // goes black for a frame or two.
    const rest = `transform:scale(${scaleAt(j / lines).toFixed(4)});animation-delay:${((-j / lines) * period).toFixed(4)}s`;
    if (j === 0) {
      front += `<use href="#${id}0" class="${id}f" style="${rest}"/>`;
      continue;
    }
    const turn = (1 - j / lines) * 100;
    css +=
      `@keyframes ${id}a${j}{0%{opacity:0}${(turn + clear).toFixed(3)}%,100%{opacity:1}}` +
      `@keyframes ${id}c${j}{0%{opacity:1}${(turn - clear).toFixed(3)}%,100%{opacity:0}}`;
    back += `<use href="#${id}${j}" class="${id}f" style="opacity:0;${rest},0s;animation-name:${id}g,${id}a${j}"/>`;
    front += `<use href="#${id}${j}" class="${id}f" style="${rest},0s;animation-name:${id}g,${id}c${j}"/>`;
  }

  // The scale over one pass. Distance falls steadily, so the scale climbs slowly and then fast.
  const stops = 80;
  let pass = "";
  for (let i = 0; i <= stops; i++) pass += `${(i / stops) * 100}%{transform:scale(${scaleAt(i / stops).toFixed(4)})}`;
  css +=
    `@keyframes ${id}g{${pass}}` +
    `.${id}f{animation:${id}g ${period}s linear infinite,${id}g ${period}s step-end infinite}` +
    `.${id}z{fill:#000;stroke:#fff;stroke-opacity:${light};stroke-width:${weight};stroke-linejoin:round;vector-effect:non-scaling-stroke;` +
    `transform-origin:0 ${n(ground)}px;animation:${id}u ${riseFor}s cubic-bezier(.25,1,.5,1) ${riseAt}s both}` +
    `@keyframes ${id}u{from{transform:scaleY(0)}}` +
    `.${id}b{transform-origin:${n(w / 2)}px ${n(h / 2)}px;animation:${id}k ${bankFor}s cubic-bezier(.37,0,.63,1) infinite alternate}` +
    `@keyframes ${id}k{from{transform:translateX(${n(-margin / 6)}px) rotate(-1.6deg)}to{transform:translateX(${n(margin / 6)}px) rotate(1.6deg)}}`;
  const body = `<g class="${id}b"><g transform="translate(${n(w / 2)} ${n(-above)})">${back}${front}</g></g>`;
  return { body, css, defs };
}
