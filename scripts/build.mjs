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
} from "./lib.mjs";
import { drawTerrain, loadValley, terrainSvg } from "./terrain.mjs";

const SITE = "https://abfin.co";
// Phone artwork is drawn at the width GitHub gives a README on a phone.
const MW = 340;

const METRICS = [
  { value: "10+", label: "YEARS_IN_SOFTWARE", code: "EXP" },
  { value: "20+", label: "PRODUCTS_SHIPPED", code: "PRD" },
  { value: "8", label: "INDUSTRIES_SERVED", code: "IND" },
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

// Where the camera hangs over the valley, swaying from one side to the other.
const STRETCH = 230;
const overhead = (side) => ({
  eye: [side * 5, 25, STRETCH],
  target: [side * 6, 1, STRETCH + 60],
  roll: side * 0.03,
});

/** The masthead is dark in both themes, like the terrain pages on abfin.co. */
function masthead(m) {
  const W = m ? MW : 840;
  const pad = m ? 16 : 24;
  const cx = W / 2;
  const barH = m ? 48 : 52;

  const resolveAt = [1.6, 2.15, 2.7];
  const scrambleFor = 0.45;
  const nominalAt = 3.2;

  let body = "";
  let css = "";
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
  const rim = m ? 1.5 : 2.4;

  // The camera looks down on the land, as it does when a project page opens.
  const frame = { w: W, h: Math.round(W * (m ? 0.85 : 0.625)) };
  const box = { x: 0, y: Math.round(frame.h * 0.3), w: W, h: Math.ceil(blockH) + 2 };
  const weight = m ? 0.9 : 1.3;
  const lines = drawTerrain(valley, {
    canvas: frame,
    crop: box,
    views: [-1, 1].map(overhead),
    weight,
    density: (frame.h / 1.5) * (m ? 0.8 : 1),
    tolerance: 0.3,
  });
  const ground = terrainSvg(lines, { id: "t" });
  css += ground.css;
  defs += `<clipPath id="win"><path d="${head}"/></clipPath>`;
  body +=
    `<path d="${head}" fill="none" stroke="#fff" stroke-width="${rim * 2}"/>` +
    `<path d="${head}" fill="#000"/>` +
    `<g clip-path="url(#win)"><g transform="translate(0 ${r(top - 1)})">${ground.body}</g></g>`;

  let leadY = top + blockH + (m ? 34 : 48);
  const leadSize = m ? 15 : 20;
  for (const line of wrap(F.body, "Mission-critical software for aerospace, defense and AI.", leadSize, m ? W - 2 * pad : 360)) {
    body += text(F.body, line, { x: pad, y: leadY, size: leadSize });
    leadY += leadSize * 1.35;
  }
  const heroH = Math.round(leadY - leadSize * 1.35 + (m ? 28 : 40));

  // The three figures from the site, resolving one after another.
  let y = heroH;
  body += `<rect class="bg" y="${y}" width="${W}" height="400"/>`;
  body += hline(y + 0.5, 0, W);
  const cellH = m ? 64 : 124;
  const cellsH = m ? cellH * METRICS.length : cellH;
  const rand = seeded(7);
  const CHARS = "0123456789ABCDEF#$%&";
  METRICS.forEach((metric, i) => {
    const at = resolveAt[i];
    const from = at - scrambleFor;
    const top = m ? y + cellH * i : y;
    const cellX = m ? W - pad : (W / 6) * (2 * i + 1);
    const anchor = m ? "end" : "middle";
    const valueY = top + (m ? 43 : 82);
    const valueSize = m ? 30 : 44;
    const value = (str, cls, style) =>
      text(F.head, str, { x: cellX, y: valueY, size: valueSize, anchor, cls, attrs: `style="${style}"` });

    if (m) {
      if (i > 0) body += hline(top + 0.5, 0, W);
      body += chip(metric.label, { x: pad, y: top + 24, size: 9 }).svg;
    } else {
      if (i > 0) body += vline((W / 3) * i + 0.5, y, y + cellH);
      body += chip(metric.label, { x: cellX, y: top + 30, size: 9.5, anchor: "middle" }).svg;
    }

    // "---", then a few scrambled frames, then the number.
    body += value("---", "fa", `opacity:0;animation:on ${r(from)}s linear 1`);
    const frames = 5;
    for (let k = 0; k < frames; k++) {
      const str = [...metric.value].map(() => CHARS[Math.floor(rand() * CHARS.length)]).join("");
      body += value(str, "mu", `opacity:0;animation:on ${r(scrambleFor / frames)}s linear ${r(from + (k * scrambleFor) / frames)}s 1`);
    }
    body += value(metric.value, "fg", `animation:off ${at}s linear 1`);

    const statusY = top + (m ? 48 : 106);
    const size = m ? 8 : 8.5;
    const code = `[${metric.code}]`;
    const codeW = measure(F.mono, code, size, 0.3);
    const gap = size * 0.9;
    const total = codeW + gap + measure(F.mono, "CLEAR", size, 0.3);
    const sx = m ? pad : cellX - total / 2;
    body +=
      `<g style="animation:off ${at}s linear 1">` +
      text(F.mono, code, { x: sx, y: statusY, size, tracking: 0.3, cls: "mu" }) +
      text(F.mono, "CLEAR", { x: sx + codeW + gap, y: statusY, size, tracking: 0.3, cls: "ok" }) +
      `</g>`;
    body += text(F.mono, "RESOLVING...", {
      x: m ? pad : cellX,
      y: statusY,
      size,
      anchor: m ? "start" : "middle",
      tracking: 0.3,
      cls: "fa",
      attrs: `style="opacity:0;animation:on ${r(at)}s linear 1"`,
    });
  });
  y += cellsH;
  body += hline(y + 0.5, 0, W);
  body +=
    `<g style="animation:off ${nominalAt}s linear 1"><circle class="ok" cx="${pad + 3}" cy="${y + 15}" r="2.5"/>` +
    text(F.mono, "ALL SYSTEMS NOMINAL", { x: pad + 13, y: y + 18.5, size: 9, tracking: 0.2, cls: "mu" }) +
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

  const chipY = m ? 38 : 50;
  body += chip("NOGAP", { x: cx, y: chipY, size: m ? 9 : 10, anchor: "middle" }).svg;

  const hs = m ? 34 : 60;
  const blockSize = m ? 27 : 50;
  const blockH = m ? 40 : 70;
  const base = chipY + (m ? 24 : 32) + hs * 0.7;
  body += text(F.head, "NO HANDOFF.", { x: cx, y: base, size: hs, anchor: "middle", tracking: -0.04 });
  let y = base + (m ? 12 : 18);
  for (const line of ["NO WAITING.", "NO LOST INTENT."]) {
    body += chip(line, {
      x: cx,
      y: y + blockH / 2,
      size: blockSize,
      anchor: "middle",
      font: F.monoBold,
      tracking: 0.06,
      padX: m ? 12 : 20,
      padY: (blockH - blockSize * 0.7) / 2,
    }).svg;
    y += blockH;
  }

  const size = m ? 14 : 17;
  y += m ? 34 : 44;
  const paragraph =
    "I design directly in the production codebase, and every change ships as a pull request. What stakeholders approve is what merges.";
  for (const line of wrap(F.body, paragraph, size, m ? W - 48 : 560)) {
    body += text(F.body, line, { x: cx, y, size, anchor: "middle", cls: "mu" });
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
  let H;
  if (m) {
    const pad = 16;
    body += text(F.mono, no, { x: pad, y: 33, size: 10, tracking: 0.1, cls: "fa" });
    body += text(F.head, work.title, { x: pad + 30, y: 36, size: 21, tracking: -0.02 });
    body += text(F.mono, "↗", { x: W - pad, y: 36, size: 16, anchor: "end" });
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
  }
  return sheet({
    w: W,
    h: H,
    theme,
    title: `${no} ${work.title}. ${work.role.replace(" // ", ", ")}. ${work.client}. ${work.line}`,
    body,
  });
}

// ------------------------------------------------------------------- links

function linkTile(theme, m, link) {
  const W = m ? 106 : 274;
  const H = m ? 44 : 56;
  const pad = m ? 10 : 20;
  const size = m ? 9 : 11;
  const body =
    text(F.monoMed, link.label, { x: pad, y: H / 2 + size * 0.35, size, tracking: 0.15 }) +
    text(F.mono, "↗", { x: W - pad, y: H / 2 + 5, size: m ? 12 : 15, anchor: "end", cls: "f2" });
  return sheet({ w: W, h: H, theme, title: link.alt, body });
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
  `<a href="${SITE}">${mastheadPicture("ABFIN. Anthony Custable, design engineer. Mission-critical software for aerospace, defense and AI. 10+ years in software, 20+ products shipped, 8 industries served.")}</a>`,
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
  LINKS.map((link) => linked(link.href, `link-${link.name}`, link.alt, "32%")).join(" "),
  `</p>`,
  ``,
].join("\n");
fs.writeFileSync(path.join(ROOT, "README.md"), readme);

const count = fs.readdirSync(out).length;
console.log(`${count} files, ${(bytes / 1024).toFixed(0)} KB in assets/, README.md written`);
