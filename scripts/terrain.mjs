// The ABFIN terrain, drawn as SVG paths.
// A port of the portfolio's WebGL scene (src/lib/terrain/scene.ts): the same
// baked valley, the same camera, the same rule for thinning distant lines.
// Each cross-section is a path filled with black, painted far to near, so a
// ridge hides the ones behind it.

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { ROOT } from "./lib.mjs";

const EVERY = 2;
const LINES = 118;
const MAX_HEIGHT = 64;
const NEAR = 0.6;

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

const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => {
  const length = Math.hypot(...a) || 1;
  return a.map((v) => v / length);
};
const smoothstep = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function camera({ eye, target, roll = 0, focal = 1.1 }) {
  const forward = unit(minus(target, eye));
  const flat = unit(cross([0, 1, 0], forward));
  const up = cross(forward, flat);
  const c = Math.cos(roll);
  const s = Math.sin(roll);
  return {
    eye,
    focal,
    forward,
    right: flat.map((v, i) => v * c + up[i] * s),
    over: up.map((v, i) => v * c - flat[i] * s),
  };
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
 * Draws one view of the valley.
 *
 * `canvas` is the full frame the camera sees, and `crop` the part of it that is
 * kept, so a wide strip can show the same picture a 16:10 screen would.
 * `views` are the camera positions the lines move between. The first is the
 * resting picture; `flat` adds the same view with the land not yet risen.
 * Returns one entry per visible line, far to near, with a path for each view.
 */
export function drawTerrain(valley, { canvas, crop, views, weight = 1, tolerance = 0.3, density = 600 }) {
  const { columns, rows, cell, heights } = valley;
  const step = cell * EVERY;
  const end = LINES * step;
  const frames = [...views.map((view) => ({ view, rise: 1 })), { view: views[0], rise: 0 }];
  const cams = frames.map(({ view }) => camera(view));
  const first = Math.floor(views[0].eye[2] / step) - 1;
  const bottom = crop.h + 24;
  const lines = [];

  for (let i = LINES - 1; i >= 0; i--) {
    const line = first + i;
    const row = line * EVERY;
    const z = row * cell;
    const away = z - views[0].eye[2];
    if (away < NEAR) continue;

    // The scene's rule: far lines drop out, every other one, then every other one again.
    const depth = line === 0 ? 3 : (line & 1) === 1 ? 0 : (line & 3) === 2 ? 1 : (line & 7) === 4 ? 2 : 3;
    const focal = views[0].focal ?? 1.1;
    const apart = (EVERY * cell * focal * density * weight * 17) / Math.max(away * away, 1);
    const room = (apart * 2 ** depth) / weight;
    const shown = depth === 3 ? 1 : smoothstep(1.5, 3, room);
    const light = 0.92 * shown * smoothstep(end * 0.97, end * 0.62, away);
    if (light < 0.03) continue;

    const at = (((row % rows) + rows) % rows) * columns;
    const projected = frames.map(({ rise }, f) => {
      const cam = cams[f];
      const points = [];
      for (let column = 0; column < columns; column++) {
        const d = minus([(column - 0.5 * columns) * cell, heights[at + column] * rise, z], cam.eye);
        const w = dot(cam.forward, d);
        points.push(
          w < NEAR
            ? null
            : [
                canvas.w / 2 + (dot(cam.right, d) / w) * cam.focal * canvas.h - crop.x,
                canvas.h / 2 - (dot(cam.over, d) / w) * cam.focal * canvas.h - crop.y,
              ],
        );
      }
      return points;
    });

    // The run of columns that is on screen in any of the views, and one more each side.
    let from = columns;
    let to = -1;
    for (const points of projected) {
      for (let column = 0; column < columns; column++) {
        const p = points[column];
        if (p && p[0] >= -2 && p[0] <= crop.w + 2) {
          from = Math.min(from, column);
          to = Math.max(to, column);
        }
      }
    }
    if (to < 0) continue;
    from = Math.max(0, from - 1);
    to = Math.min(columns - 1, to + 1);
    const runs = projected.map((points) => points.slice(from, to + 1));
    if (runs.some((run) => run.some((p) => !p))) continue;
    if (runs.every((run) => run.every((p) => p[1] > crop.h + 4))) continue;
    if (runs.slice(0, -1).every((run) => run.every((p) => p[1] < -4))) continue;

    const keep = new Set();
    for (const run of runs.slice(0, -1)) keepers(run, tolerance, keep);
    const order = [...keep].sort((a, b) => a - b);

    const paths = runs.map((run) => {
      const kept = order.map((k) => [Math.round(run[k][0] * 10) / 10, Math.round(run[k][1] * 10) / 10]);
      // A line that stops short of the right edge runs on level, so its end is never seen.
      const last = kept[kept.length - 1];
      const tail = [Math.max(last[0], crop.w + 6), last[1]];
      let d = `M${n(kept[0][0])} ${n(kept[0][1])}l`;
      const all = [...kept, tail];
      for (let k = 1; k < all.length; k++) {
        const dx = n(all[k][0] - all[k - 1][0]);
        const dy = n(all[k][1] - all[k - 1][1]);
        d += `${k > 1 && !dx.startsWith("-") ? " " : ""}${dx}${dy.startsWith("-") ? "" : " "}${dy}`;
      }
      // Down and back along the bottom, out of sight, so the fill hides what is behind.
      return `${d}V${bottom}H${n(Math.min(kept[0][0], -6))}`;
    });

    lines.push({
      rest: paths[0],
      moves: paths.slice(1, -1),
      flat: paths[paths.length - 1],
      light: Math.round(light * 100) / 100,
      width: Math.round(weight * (1 - 0.38 * smoothstep(20, end * 0.7, away)) * 100) / 100,
    });
  }
  return lines;
}

/**
 * The lines as SVG, with the land rising once and then swaying between views.
 * Browsers that cannot animate a path's `d` (Safari) show the resting picture.
 */
export function terrainSvg(lines, { id, ink = "#fff", ground = "#000", riseFor = 2.2, swayFor = 14, motion = true }) {
  let body = "";
  let css = `.${id} path{fill:${ground};stroke:${ink};stroke-linejoin:round;stroke-linecap:round}`;
  lines.forEach((line, i) => {
    const name = `${id}${i}`;
    body += `<path id="${name}" d="${line.rest}" stroke-opacity="${line.light}" stroke-width="${line.width}"/>`;
    if (!motion) return;
    const sway = line.moves.length
      ? `,${name}s ${swayFor}s cubic-bezier(.37,0,.63,1) ${riseFor}s infinite alternate`
      : "";
    css += `#${name}{animation:${name}r ${riseFor}s cubic-bezier(.25,1,.5,1) both${sway}}`;
    css += `@keyframes ${name}r{from{d:path("${line.flat}")}}`;
    if (line.moves.length) css += `@keyframes ${name}s{to{d:path("${line.moves[0]}")}}`;
  });
  return { body: `<g class="${id}">${body}</g>`, css };
}

/**
 * The valley as a ridgeline plot, the way the ABFIN banner draws it: seen from
 * far off and above, so the lines keep their spacing and the mountains fill the
 * frame. `columns` is the span across the valley, `row` the nearest
 * cross-section, `stride` the rows between lines and `count` how many lines.
 * `sky` is the share of the frame above the farthest line's foot, `lift` the
 * height of the tallest peak in the span as a share of the frame, and `taper`
 * how much narrower the far end is drawn. `leans` are the sideways slants the
 * picture moves between. Returns the same lines as drawTerrain.
 */
export function drawRidges(valley, { frame, columns: [c0, c1], row, stride, count, sky = 0.3, lift = 0.4, taper = 0.12, leans = [0], weight = 1, tolerance = 0.25 }) {
  const { columns, rows, heights } = valley;
  const span = c1 - c0;
  const margin = Math.ceil(span * 0.3);
  const from = Math.max(0, c0 - margin);
  const to = Math.min(columns - 1, c1 + margin);
  const at = (k) => ((((row + k * stride) % rows) + rows) % rows) * columns;

  let low = Infinity;
  let high = -Infinity;
  for (let k = 0; k < count; k++) {
    for (let c = c0; c <= c1; c++) {
      const v = heights[at(k) + c];
      low = Math.min(low, v);
      high = Math.max(high, v);
    }
  }
  const perUnit = (frame.h * lift) / (high - low || 1);
  const gap = (frame.h * (1 - sky)) / (count - 1);
  const bottom = frame.h + 24;
  const lines = [];

  for (let k = count - 1; k >= 0; k--) {
    const far = k / (count - 1);
    const foot = frame.h - 1 - k * gap;
    const wide = 1 - taper * far;
    const project = (lean, rise) => {
      const points = [];
      for (let c = from; c <= to; c++) {
        const x = frame.w / 2 + (((c - c0) / span - 0.5) * frame.w + lean * (k - (count - 1) / 2) * gap) * wide;
        points.push([x, foot - (heights[at(k) + c] - low) * perUnit * wide * rise]);
      }
      return points;
    };
    const runs = [...leans.map((lean) => project(lean, 1)), project(leans[0], 0)];
    const keep = new Set();
    for (const run of runs.slice(0, -1)) keepers(run, tolerance, keep);
    const order = [...keep].sort((a, b) => a - b);
    const paths = runs.map((run) => {
      const kept = order.map((i) => [Math.round(run[i][0] * 10) / 10, Math.round(run[i][1] * 10) / 10]);
      let d = `M${n(kept[0][0])} ${n(kept[0][1])}l`;
      for (let i = 1; i < kept.length; i++) {
        const dx = n(kept[i][0] - kept[i - 1][0]);
        const dy = n(kept[i][1] - kept[i - 1][1]);
        d += `${i > 1 && !dx.startsWith("-") ? " " : ""}${dx}${dy.startsWith("-") ? "" : " "}${dy}`;
      }
      return `${d}V${bottom}H${n(kept[0][0])}`;
    });
    lines.push({
      rest: paths[0],
      moves: paths.slice(1, -1),
      flat: paths[paths.length - 1],
      light: Math.round(0.95 * (1 - 0.45 * smoothstep(0.7, 1, far)) * 100) / 100,
      width: Math.round(weight * (1 - 0.3 * far) * 100) / 100,
    });
  }
  return lines;
}
