// Builds the profile artwork in assets/ and the README that places it.
// Run with `npm run build`. Each piece is drawn four times: dark and light,
// each at desktop width (840) and phone width (420).

import fs from "node:fs";
import path from "node:path";
import {
  F,
  LOGO,
  LOGO_SIZE,
  ROOT,
  chip,
  glyphPaths,
  hline,
  measure,
  r,
  seeded,
  sheet,
  text,
  vline,
  wrap,
  surface,
} from "./lib.mjs";
import { flightSvg, loadValley } from "./terrain.mjs";

const SITE = "https://abfin.co";
// Phone artwork is drawn at the width GitHub gives a README on a phone.
const MW = 340;

const METRICS = [
  { value: "12+", label: "YEARS_IN_SOFTWARE" },
  { value: "20+", label: "PRODUCTS_SHIPPED" },
  { value: "8", label: "INDUSTRIES_SERVED" },
];

// Titles, roles, clients, years and one-liners as published on abfin.co.
const WORKS = [
  {
    slug: "jeric2o",
    title: "JERIC2O",
    role: "PRINCIPAL PRODUCT DESIGNER // CONTRACT",
    client: "U.S. AIR FORCE / 2021–2024",
    line: "Real-time command-and-control interfaces for the U.S. Air Force's cloud-based battle management system.",
  },
  {
    slug: "hyperdrive",
    title: "HYPERDRIVE",
    role: "PRINCIPAL PRODUCT DESIGNER // CONTRACT",
    client: "ACCELINT (FORMERLY HYPERGIANT) / 2021",
    line: "End-to-end UX for an AI deployment platform serving data science and ML teams.",
  },
  {
    slug: "union",
    title: "UNION",
    role: "PRINCIPAL DESIGN ENGINEER // CONTRACT",
    client: "UNION / 2025–PRESENT",
    line: "Scalable UX and design-system foundations for autonomous defense-manufacturing software.",
  },
  {
    slug: "forge-ds",
    title: "FORGE DS",
    role: "PRINCIPAL DESIGN ENGINEER // CONTRACT",
    client: "UNION / 2025–PRESENT",
    line: "The design system behind UNION's defense manufacturing software, and the prototypes built from it.",
  },
  {
    slug: "cloudbees-sdm",
    title: "CLOUDBEES SDM",
    role: "LEAD PRODUCT DESIGNER",
    client: "CLOUDBEES / 2020",
    line: "Enterprise SaaS experiences across policy management and app integrations for DevOps teams.",
  },
];

// Organizations named on abfin.co, on its work and experience pages, plus the U.S. Navy, JSOC and Ultimate Knowledge, added by hand.
const PARTNERS = [
  "U.S. AIR FORCE",
  "U.S. NAVY",
  "JSOC",
  "UNION",
  "ACCELINT",
  "CLOUDBEES",
  "NAVI AI",
  "ULTIMATE KNOWLEDGE",
  "COFENSE",
  "NOAA",
  "COLOSSAL BIOSCIENCES",
];

const LINKS = [
  { name: "site", label: "ABFIN.CO", href: SITE, alt: "abfin.co, the portfolio" },
  { name: "linkedin", label: "LINKEDIN", href: "https://www.linkedin.com/in/acustable/", alt: "LinkedIn" },
  { name: "contact", label: "CONTACT", href: `${SITE}/#contact`, alt: "Contact" },
];

function logo({ x, y, height }) {
  const s = height / LOGO_SIZE.h;
  return (
    `<g transform="translate(${r(x)} ${r(y)}) scale(${s.toFixed(5)})">` +
    LOGO.map((d) => `<path class="fg" d="${d}"/>`).join("") +
    `</g>`
  );
}

// ---------------------------------------------------------------- masthead

const valley = loadValley();

/** The masthead is dark in both themes, like the terrain pages on abfin.co. */
function masthead(m) {
  const W = m ? MW : 840;
  const pad = m ? 16 : 24;
  const cx = W / 2;
  const barH = m ? 48 : 52;

  const resolveAt = [1.6, 2.15, 2.7];
  const scrambleFor = 0.45;
  const nominalAt = 3.2;
  const again = 11;

  let body = "";
  let css =
    `@keyframes rf{0%,${r((scrambleFor / 5 / again) * 100)}%{opacity:1}${r((scrambleFor / 5 / again) * 100 + 0.01)}%,100%{opacity:0}}` +
    `@keyframes rs{0%,${r((scrambleFor / again) * 100)}%{opacity:0}${r((scrambleFor / again) * 100 + 0.01)}%,100%{opacity:1}}`;
  let defs = "";

  // Top bar
  const logoH = m ? 20 : 22;
  body += logo({ x: pad, y: (barH - logoH) / 2, height: logoH });
  body += text(F.monoMed, "ABFIN.CO ↗", { x: W - pad, y: barH / 2 + 3.5, size: 10, anchor: "end", tracking: 0.15, cls: "f2" });
  body += hline(barH + 0.5, 0, W);

  // The title is a window on the valley, as on the project pages of abfin.co:
  // black everywhere, the land only inside the letters, a white rim around them.
  const label = (str, x, anchor = "start") =>
    text(F.mono, str, { x, y: barH + (m ? 28 : 38), size: m ? 8.5 : 10, anchor, tracking: 0.2, cls: "mu" });
  body += label("ANTHONY CUSTABLE", pad);
  body += label("MISSION-CRITICAL UI", W - pad, "end");

  const tracking = -0.015;
  const hs = ((W - 2 * pad) / measure(F.head, "ENGINEER", 100, tracking)) * 100;
  const leading = hs * 0.86;
  const cap = hs * 0.7;
  const rows = ["DESIGN", "ENGINEER"];
  const top = barH + (m ? 58 : 84);
  const head = rows
    .map((word, i) => glyphPaths(F.head, word, { x: pad, y: top + cap + i * leading, size: hs, tracking }).paths.join(""))
    .join("");
  const blockH = cap + (rows.length - 1) * leading;
  // A quiet outline: enough to hold the words together, not enough to compete with the land.
  const rim = m ? 0.5 : 0.7;

  // On load the outline draws itself, letter by letter, and then the land rises inside it.
  const letters = rows.flatMap((word, i) => glyphPaths(F.head, word, { x: pad, y: top + cap + i * leading, size: hs, tracking }).paths);
  css +=
    `.rm{fill:none;stroke:#fff;stroke-opacity:.3;stroke-width:${rim * 2};stroke-dasharray:1;animation:dr 1s cubic-bezier(.65,0,.35,1) both}` +
    `@keyframes dr{from{stroke-dashoffset:1}}` +
    `.gr{animation:sh .5s ease .7s both}@keyframes sh{from{opacity:0}}`;
  body += letters.map((d, i) => `<path class="rm" pathLength="1" style="animation-delay:${i * 45}ms" d="${d}"/>`).join("");

  // The flight: the valley passes under the title for as long as the page is open.
  const flight = flightSvg(valley, {
    id: "t",
    w: W,
    h: Math.ceil(blockH) + 2,
    across: 233,
    // Ridgelines packed close, as on abfin.co: tight where they come in at the top and opening out below.
    // About half a minute from the top of the title to the bottom.
    lines: m ? 50 : 72,
    inView: m ? 25 : 40,
    period: 50,
    bankFor: 20,
    relief: 0.4,
    curve: 0.8,
    weight: m ? 0.8 : 1.1,
    light: 0.5,
    margin: m ? 30 : 70,
    tolerance: m ? 0.8 : 0.4,
  });
  css += flight.css;
  defs += flight.defs + `<clipPath id="win"><path d="${head}"/></clipPath>`;
  body +=
    `<path d="${head}" fill="#000"/>` +
    `<g class="gr" clip-path="url(#win)"><g transform="translate(0 ${r(top - 1)})">${flight.body}</g></g>`;

  let leadY = top + blockH + (m ? 34 : 48);
  const leadSize = m ? 15 : 20;
  for (const line of wrap(F.body, "Mission-critical software for aerospace, defense and AI.", leadSize, W - 2 * pad)) {
    body += text(F.body, line, { x: pad, y: leadY, size: leadSize });
    leadY += leadSize * 1.35;
  }
  const heroH = Math.round(leadY - leadSize * 1.35 + (m ? 28 : 40));

  // The three figures from the site, resolving one after another.
  let y = heroH;
  body += surface(0, y, W, 400);
  body += hline(y + 0.5, 0, W);
  const cellH = m ? 52 : 108;
  const cellsH = m ? cellH * METRICS.length : cellH;
  const rand = seeded(7);
  const CHARS = "0123456789ABCDEF#$%&";
  METRICS.forEach((metric, i) => {
    const at = resolveAt[i];
    const from = at - scrambleFor;
    const top = m ? y + cellH * i : y;
    const cellX = m ? W - pad : (W / 6) * (2 * i + 1);
    const anchor = m ? "end" : "middle";
    const valueY = top + (m ? 37 : 82);
    const valueSize = m ? 30 : 44;
    const value = (str, cls, style) =>
      text(F.head, str, { x: cellX, y: valueY, size: valueSize, anchor, cls, attrs: `style="${style}"` });

    if (m) {
      if (i > 0) body += hline(top + 0.5, 0, W);
      body += chip(metric.label, { x: pad, y: top + 26, size: 9 }).svg;
    } else {
      if (i > 0) body += vline((W / 3) * i + 0.5, y, y + cellH);
      body += chip(metric.label, { x: cellX, y: top + 30, size: 9.5, anchor: "middle" }).svg;
    }

    // "---", then a few scrambled frames, then the number.
    body += value("---", "fa", `opacity:0;animation:on ${r(from)}s linear 1`);
    const frames = 5;
    for (let k = 0; k < frames; k++) {
      const str = [...metric.value].map(() => CHARS[Math.floor(rand() * CHARS.length)]).join("");
      const first = `on ${r(scrambleFor / frames)}s linear ${r(from + (k * scrambleFor) / frames)}s 1`;
      body += value(str, "mu", `opacity:0;animation:${first},rf ${again}s linear ${r(8 + i * 1.3 + (k * scrambleFor) / frames)}s infinite`);
    }
    // The number scrambles again every so often, one figure after another.
    body += value(metric.value, "fg", `animation:off ${at}s linear 1,rs ${again}s linear ${r(8 + i * 1.3)}s infinite`);
  });
  y += cellsH;
  body += hline(y + 0.5, 0, W);
  // Under the figures: who the work was for, passing by on a loop.
  const tickSize = 9;
  const tickY = y + 18.5;
  const from = pad + measure(F.mono, "PARTNERS", tickSize, 0.2) + (m ? 12 : 18);
  const between = m ? 12 : 20;
  let run = "";
  let runW = 0;
  for (const name of PARTNERS) {
    run += text(F.mono, name, { x: runW, y: tickY, size: tickSize, tracking: 0.2, cls: "f2" });
    runW += measure(F.mono, name, tickSize, 0.2) + between;
    run += text(F.mono, "/", { x: runW, y: tickY, size: tickSize, cls: "fa" });
    runW += measure(F.mono, "/", tickSize) + between;
  }
  runW = r(runW);
  defs += `<clipPath id="pc"><rect x="${r(from)}" y="${y + 1}" width="${r(W - from - 1)}" height="28"/></clipPath>`;
  // These names must not collide with the flight's, which are all "t" plus a letter.
  css += `.pr{animation:pr ${Math.round(runW / (m ? 16 : 24))}s linear infinite}@keyframes pr{to{transform:translateX(${-runW}px)}}`;
  body +=
    `<g style="animation:off ${nominalAt}s linear 1">` +
    text(F.mono, "PARTNERS", { x: pad, y: tickY, size: tickSize, tracking: 0.2, cls: "mu" }) +
    vline(r(from - (m ? 6 : 9)) + 0.5, y + 1, y + 30) +
    `<g clip-path="url(#pc)"><g transform="translate(${r(from + (m ? 6 : 9))} 0)"><g class="pr">${run}<g transform="translate(${runW} 0)">${run}</g></g></g></g>` +
    `</g>`;
  const H = y + 30;

  return sheet({
    w: W,
    h: H,
    theme: "dark",
    title: "ABFIN. Anthony Custable, design engineer. Mission-critical software for aerospace, defense and AI.",
    body,
    css,
    defs,
  });
}

// ------------------------------------------------------------------- nogap

/** Set the way abfin.co/nogap opens: one line in the grotesk, two in mono on solid blocks. */
function nogap(theme, m) {
  const W = m ? MW : 840;
  const cx = W / 2;
  let body = "";
  let defs = "";
  const set = [];

  const chipY = m ? 38 : 50;
  body += chip("NOGAP", { x: cx, y: chipY, size: m ? 9 : 10, anchor: "middle" }).svg;

  const hs = m ? 34 : 60;
  const blockSize = m ? 27 : 50;
  const blockH = m ? 40 : 70;
  const base = chipY + (m ? 24 : 32) + hs * 0.7;
  const line = (font, str, size, tracking, y, cls, cover) => {
    const x0 = cx - measure(font, str, size, tracking) / 2;
    body += text(font, str, { x: x0, y, size, tracking, cls });
    set.push({ font, str, size, tracking, x0, y, cls, cover });
  };
  line(F.head, "NO HANDOFF.", hs, -0.04, base, "fg", "bg");
  let y = base + (m ? 12 : 18);
  const capOf = (font, size) => (font.capHeight / font.unitsPerEm) * size;
  for (const str of ["NO WAITING.", "NO LOST INTENT."]) {
    const tracking = 0.06;
    const w = measure(F.monoBold, str, blockSize, tracking) + (m ? 24 : 40);
    body += `<rect class="hb" x="${r(cx - w / 2)}" y="${r(y)}" width="${r(w)}" height="${blockH}"/>`;
    line(F.monoBold, str, blockSize, tracking, y + blockH / 2 + capOf(F.monoBold, blockSize) / 2, "hf", "hb");
    y += blockH;
  }

  // The site's glitch: now and then one to three letters next to each other
  // scramble for a moment, shaking and splitting into colors, then settle.
  const every = 9;
  const beats = [0, 50, 100, 150, 200, 250, 340, 430];
  const pc = (ms) => r((ms / (every * 1000)) * 100);
  const css =
    `.c1{fill:rgba(255,0,0,.7)}.c2{fill:rgba(0,255,255,.7)}.c3{fill:rgba(0,0,255,.5)}.c4{fill:rgba(0,255,0,.4)}` +
    `@keyframes gf{0%,${pc(50)}%{opacity:1}${pc(51)}%,100%{opacity:0}}` +
    `@keyframes cv{0%,${pc(300)}%{opacity:1}${pc(301)}%,${pc(339)}%{opacity:0}${pc(340)}%,${pc(390)}%{opacity:1}` +
    `${pc(391)}%,${pc(429)}%{opacity:0}${pc(430)}%,${pc(480)}%{opacity:1}${pc(481)}%,100%{opacity:0}}`;
  const rand = seeded(23);
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const SPLIT = [[-8, -3], [8, 3], [-4, 6], [5, -5]];
  [0.9, 2.4, 3.8, 5.3, 6.6, 8.0].forEach((start, b) => {
    const L = set[[0, 2, 1, 0, 1, 2][b]];
    const noise = [..."!@#$%&*<>[]{}|/\\=+~^?_"].filter((ch) => L.font.hasGlyphForCodePoint(ch.codePointAt(0)));
    const spots = [...L.str].map((ch, i) => (/[A-Z]/.test(ch) ? i : -1)).filter((i) => i >= 0);
    const first = Math.floor(rand() * spots.length);
    const cells = spots.slice(first, first + 1 + Math.floor(rand() * 3)).map((i) => ({
      x: L.x0 + measure(L.font, L.str.slice(0, i), L.size, L.tracking) + (i ? L.tracking * L.size : 0),
      w: measure(L.font, L.str[i], L.size),
    }));
    const cap = capOf(L.font, L.size);
    const k = L.size / 96;
    body +=
      `<g style="opacity:0;animation:cv ${every}s linear ${start}s infinite">` +
      cells
        .map((c) => {
          const box = [r(c.x - 1), r(L.y - cap - 3), r(c.w + 2), r(cap + 6)];
          // A cover on the sheet itself carries the grain too, so it does not show as a flat patch.
          if (L.cover === "bg") return surface(...box);
          return `<rect class="${L.cover}" x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}"/>`;
        })
        .join("") +
      `</g>`;
    beats.forEach((ms, f) => {
      const dx = (rand() - 0.5) * 4 * k * 2;
      const dy = (rand() - 0.5) * 3 * k * 2;
      let frame = "";
      cells.forEach((c, j) => {
        const ch = pick(noise);
        const id = `g${b}${f}${j}`;
        defs += text(L.font, ch, { x: c.x + (c.w - measure(L.font, ch, L.size)) / 2, y: L.y, size: L.size, cls: "", attrs: `id="${id}"` });
        frame +=
          SPLIT.map(([ox, oy], n) => `<use href="#${id}" class="c${n + 1}" x="${r(ox * k)}" y="${r(oy * k)}"/>`).join("") +
          `<use href="#${id}" class="${L.cls}"/>`;
      });
      body += `<g transform="translate(${r(dx)} ${r(dy)})" style="opacity:0;animation:gf ${every}s linear ${r(start + ms / 1000)}s infinite">${frame}</g>`;
    });
  });

  const size = m ? 14 : 17;
  y += m ? 34 : 44;
  const paragraph =
    "I design directly in the production codebase, and every change ships as a pull request. What stakeholders approve is what merges.";
  for (const row of wrap(F.body, paragraph, size, m ? W - 48 : 560)) {
    body += text(F.body, row, { x: cx, y, size, anchor: "middle", cls: "mu" });
    y += size * 1.6;
  }
  y += m ? 10 : 14;
  body += text(F.monoMed, "READ THE METHOD →", { x: cx, y, size: 10, anchor: "middle", tracking: 0.15 });

  return sheet({
    w: W,
    h: Math.round(y + (m ? 36 : 48)),
    theme,
    title:
      "NOGAP. No handoff. No waiting. No lost intent. I design directly in the production codebase, and every change ships as a pull request. What stakeholders approve is what merges.",
    body,
    css,
    defs,
  });
}

// ------------------------------------------------------------------- works

function worksHeader(theme, m) {
  const W = m ? MW : 840;
  const H = m ? 56 : 68;
  const pad = m ? 16 : 24;
  let body = chip("SELECTED WORKS", {
    x: pad,
    y: H / 2,
    size: m ? 15 : 19,
    font: F.monoBold,
    tracking: 0.02,
    padX: m ? 7 : 9,
    padY: m ? 7 : 9,
  }).svg;
  body += text(F.mono, m ? "VIEW ALL →" : "VIEW ALL PROJECTS →", {
    x: W - pad,
    y: H / 2 + 3.5,
    size: 9.5,
    anchor: "end",
    tracking: 0.15,
    cls: "f2",
  });
  return sheet({ w: W, h: H, theme, title: "Selected works. View all projects on abfin.co.", body });
}

function workRow(theme, m, index, work) {
  const W = m ? MW : 840;
  const no = String(index + 1).padStart(2, "0");
  let body = "";
  let lit = "";
  let H;
  if (m) {
    const pad = 16;
    body += text(F.mono, no, { x: pad, y: 33, size: 10, tracking: 0.1, cls: "fa" });
    body += text(F.head, work.title, { x: pad + 30, y: 36, size: 21, tracking: -0.02 });
    body += text(F.mono, "↗", { x: W - pad, y: 36, size: 16, anchor: "end" });
    lit += `<rect class="fg" width="2" height="400"/>` + text(F.mono, no, { x: pad, y: 33, size: 10, tracking: 0.1 });
    body += chip(work.role, { x: pad, y: 61, size: 8, tracking: 0.1 }).svg;
    body += text(F.mono, work.client, { x: pad, y: 87, size: 8.5, tracking: 0.15, cls: "mu" });
    let y = 111;
    for (const line of wrap(F.body, work.line, 13, W - pad * 2)) {
      body += text(F.body, line, { x: pad, y, size: 13, cls: "f2" });
      y += 19;
    }
    H = y - 19 + 20;
  } else {
    H = 104;
    body += text(F.mono, no, { x: 24, y: 43, size: 10, tracking: 0.1, cls: "fa" });
    body += text(F.head, work.title, { x: 64, y: 46, size: 24, tracking: -0.02 });
    const lines = wrap(F.body, work.line, 13, 400);
    lines.forEach((line, i) => {
      body += text(F.body, line, { x: 64, y: 68 + i * 18, size: 13, cls: "mu" });
    });
    body += chip(work.role, { x: W - 68, y: 38, size: 9, anchor: "end" }).svg;
    body += text(F.mono, work.client, { x: W - 68, y: 68, size: 9, anchor: "end", tracking: 0.15, cls: "mu" });
    body += vline(W - 48.5, 0, H);
    body += text(F.mono, "↗", { x: W - 24, y: H / 2 + 5, size: 15, anchor: "middle" });
    lit +=
      `<rect class="fg" width="2" height="${H}"/>` +
      text(F.mono, no, { x: 24, y: 43, size: 10, tracking: 0.1 }) +
      `<rect class="hb" x="${W - 48}" width="48" height="${H}"/>` +
      text(F.mono, "↗", { x: W - 24, y: H / 2 + 5, size: 15, anchor: "middle", cls: "hf" });
  }
  // A highlight steps down the list, a few seconds on each row.
  const stay = 3;
  const round = WORKS.length * stay;
  const css = `@keyframes hl{0%{opacity:0}2%,${r(100 / WORKS.length - 2)}%{opacity:1}${r(100 / WORKS.length)}%,100%{opacity:0}}`;
  body += `<g style="opacity:0;animation:hl ${round}s ease ${index * stay}s infinite">${lit}</g>`;
  return sheet({
    w: W,
    h: H,
    theme,
    title: `${no} ${work.title}. ${work.role.replace(" // ", ", ")}. ${work.client}. ${work.line}`,
    body,
    css,
  });
}

// ------------------------------------------------------------------- links

// The three tiles share one row edge to edge. The space between them is drawn
// into the first two, so the row needs no gaps of its own and fills the column.
const LINK_GAP = 8 / 840;
const LINK_WIDTHS = ["33.6%", "33.6%", "32.6%"];

function linkTile(theme, m, link) {
  const row = m ? MW : 840;
  const spare = link === LINKS.at(-1) ? 0 : r(row * LINK_GAP);
  const W = r((row - 2 * row * LINK_GAP) / 3);
  const H = m ? 44 : 56;
  const pad = m ? 10 : 20;
  const size = m ? 9 : 11;
  const body =
    text(F.monoMed, link.label, { x: pad, y: H / 2 + size * 0.35, size, tracking: 0.15 }) +
    text(F.mono, "↗", { x: W - pad, y: H / 2 + 5, size: m ? 12 : 15, anchor: "end", cls: "f2" });
  return sheet({ w: W, h: H, theme, title: link.alt, body, spare });
}

// ------------------------------------------------------------------ output

const out = path.join(ROOT, "assets");
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

// The masthead has one look for both themes. Everything else follows the theme.
let bytes = 0;
const save = (name, svg) => {
  bytes += svg.length;
  fs.writeFileSync(path.join(out, name), svg);
};
save("masthead.svg", masthead(false));
save("masthead-m.svg", masthead(true));

const pieces = { nogap, works: worksHeader };
WORKS.forEach((work, i) => {
  pieces[`work-${work.slug}`] = (theme, m) => workRow(theme, m, i, work);
});
LINKS.forEach((link) => {
  pieces[`link-${link.name}`] = (theme, m) => linkTile(theme, m, link);
});
for (const [name, draw] of Object.entries(pieces)) {
  for (const theme of ["dark", "light"]) {
    for (const m of [false, true]) save(`${name}-${theme}${m ? "-m" : ""}.svg`, draw(theme, m));
  }
}

// Where the README column is narrow: phones, and the two-column layout
// between 768 and 1011, where GitHub leaves the README 398 to 578 wide.
const NARROW = ["(max-width: 600px)", "(min-width: 768px) and (max-width: 1011px)"];

/** One <picture>: GitHub picks the theme, the viewport picks desktop or phone art. */
function picture(name, alt, width = "100%") {
  return (
    `<picture>` +
    `<source media="${NARROW.map((q) => `(prefers-color-scheme: dark) and ${q}`).join(", ")}" srcset="assets/${name}-dark-m.svg">` +
    `<source media="(prefers-color-scheme: dark)" srcset="assets/${name}-dark.svg">` +
    `<source media="${NARROW.join(", ")}" srcset="assets/${name}-light-m.svg">` +
    `<img src="assets/${name}-light.svg" alt="${alt}" width="${width}">` +
    `</picture>`
  );
}
const linked = (href, name, alt, width) => `<a href="${href}">${picture(name, alt, width)}</a>`;

/** The masthead: the same artwork in both themes, so only the width decides. */
const mastheadPicture = (alt) =>
  `<picture><source media="${NARROW.join(", ")}" srcset="assets/masthead-m.svg">` +
  `<img src="assets/masthead.svg" alt="${alt}" width="100%"></picture>`;

const readme = [
  `<!-- Drawn by scripts/build.mjs. Change the script and run \`npm run build\`. -->`,
  ``,
  `<p align="center">`,
  `<a href="${SITE}">${mastheadPicture(`ABFIN. Anthony Custable, design engineer. Mission-critical software for aerospace, defense and AI. 12+ years in software, 20+ products shipped, 8 industries served. Partners: ${PARTNERS.join(", ")}.`)}</a>`,
  `</p>`,
  ``,
  `<p align="center">`,
  linked(`${SITE}/nogap`, "nogap", "NOGAP. No handoff. No waiting. No lost intent. I design directly in the production codebase, and every change ships as a pull request. What stakeholders approve is what merges. Read the method."),
  `</p>`,
  ``,
  `<p align="center">`,
  linked(`${SITE}/projects`, "works", "Selected works. View all projects."),
  ...WORKS.map((work, i) =>
    linked(
      `${SITE}/projects/${work.slug}`,
      `work-${work.slug}`,
      `${String(i + 1).padStart(2, "0")} ${work.title}. ${work.role.replace(" // ", ", ")}. ${work.client}. ${work.line}`,
    ),
  ),
  `</p>`,
  ``,
  `<p align="center">`,
  LINKS.map((link, i) => linked(link.href, `link-${link.name}`, link.alt, LINK_WIDTHS[i])).join(""),
  `</p>`,
  ``,
].join("\n");
fs.writeFileSync(path.join(ROOT, "README.md"), readme);

const count = fs.readdirSync(out).length;
console.log(`${count} files, ${(bytes / 1024).toFixed(0)} KB in assets/, README.md written`);
