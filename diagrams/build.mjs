// Turns diagrams/*.json into diagrams/svg/<name>-{light,dark}.svg with Archify (https://github.com/tt-a1i/archify).
// Archify is not a dependency. Clone it outside this repo, then:
//   git clone https://github.com/tt-a1i/archify /tmp/archify   (built with 694919b, v3.3.5)
//   ARCHIFY_DIR=/tmp/archify node diagrams/build.mjs
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const here = import.meta.dirname;
const cli = path.join(process.env.ARCHIFY_DIR ?? "", "archify/bin/archify.mjs");
if (!process.env.ARCHIFY_DIR || !fs.existsSync(cli)) throw new Error("Set ARCHIFY_DIR to a clone of tt-a1i/archify");

const THEMES = ["light", "dark"];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "diagrams-"));
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

/** Runs Archify's export-svg and returns { light, dark } SVG text. */
function archify(type, name, title, body) {
  const input = path.join(tmp, `${name}.json`);
  const meta = { title, output: `${name}.html`, legend: { mode: "hidden" } };
  const version = type === "lifecycle" ? 3 : 1;
  fs.writeFileSync(input, JSON.stringify({ schema_version: version, diagram_type: type, meta, ...body }));
  execFileSync(process.execPath, [cli, "export-svg", type, input, path.join(tmp, name), "--theme", "both"], {
    stdio: ["ignore", "ignore", "inherit"],
  });
  return Object.fromEntries(THEMES.map((t) => [t, fs.readFileSync(path.join(tmp, `${name}-${t}.svg`), "utf8")]));
}

/** Drops what a static picture doesn't need (fonts, viewer CSS and attributes) and enlarges the small text. */
function clean(svg) {
  let [, head, css, body] = /^([\s\S]*?)<style><!\[CDATA\[([\s\S]*?)\]\]><\/style>([\s\S]*)$/.exec(svg);
  body = body
    .replace(/<metadata[\s\S]*?<\/metadata>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<path data-graph-role="automatic-crossover-underlay"[^>]*\/>/g, (m) => m.replace(/ data-[\w-]+="[^"]*"/g, ""))
    .replace(/(<g [^>]*data-node-id[^>]*>)\s*<title>[^<]*<\/title>/g, "$1")
    .replace(/ (tabindex|role|aria-label|aria-pressed|style="--step:\d+"|data-(?!node-id|edge-from)[\w-]+)(="[^"]*")?/g, "")
    .replace(/(<text[^>]* font-size=")(8|9|12)"/g, (_, a, n) => `${a}${+n + 2}"`);
  css = css.replace(/@font-face\s*{[^}]*}/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
  const markup = head + body;
  const classes = new Set([...markup.matchAll(/class="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/)));
  const used = (selector) => {
    const positive = selector.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, "");
    return (
      [...positive.matchAll(/\.([\w-]+)/g)].every((m) => classes.has(m[1])) &&
      [...positive.matchAll(/\[([\w-]+)(?:="([^"]*)")?/g)].every((m) =>
        markup.includes(m[2] === undefined ? ` ${m[1]}` : ` ${m[1]}="${m[2]}"`),
      )
    );
  };
  const rules = new Set(
    [...css.matchAll(/([^{}]+){([^{}]*)}/g)]
      .map(([, sel, decl]) => [sel.split(/,(?![^(]*\))/).filter(used).join(",").trim(), decl.trim()])
      .filter(([sel, decl]) => sel && !decl.startsWith("--")) // theme variables; the export has real colours
      .map(([sel, decl]) => `${sel} { ${decl} }`),
  );
  return (
    `${head}<style>\n${[...rules].join("\n")}\n</style>${body}`
      .replace(/<svg /, "<!-- Made with Archify (Apache-2.0), see LICENSE and NOTICE in this folder. -->\n<svg ")
      .replace(/<desc[\s\S]*?<\/desc>/, "")
      .replace(/ archify-diagram-description/, "")
      .replace(/\n\s*\n+/g, "\n") + "\n"
  );
}

const lifecycle = ({ title, mainPath, states, transitions }, name) =>
  archify("lifecycle", name, title, { mainPath, states, transitions });

/** Title in the middle, sections on both sides, each section's pages on the outside. Every box but the title is a link. */
function mindMap({ title, left, right }, name) {
  const PAGE = [176, 40];
  const SECTION = [156, 52];
  const ROOT = [180, 72];
  const X = { left: [40, 276], root: 492, right: [948, 732] };
  const ROW = 56;
  const components = [];
  const connections = [];
  const links = {};
  const rows = (sections) => sections.reduce((n, s) => n + Math.max(1, Object.keys(s.pages).length), 0);
  const height = Math.max(rows(left), rows(right)) * ROW;

  components.push({ id: "root", type: "frontend", label: title, pos: [X.root, 40 + (height - ROOT[1]) / 2], size: ROOT });
  for (const [side, sections] of Object.entries({ left, right })) {
    const [pageX, sectionX] = X[side];
    const out = { fromSide: side, toSide: side === "left" ? "right" : "left" };
    let y = 40 + (height - rows(sections) * ROW) / 2;
    sections.forEach((s, i) => {
      const id = `${side}${i}`;
      const pages = Object.entries(s.pages);
      const span = Math.max(1, pages.length) * ROW;
      links[id] = { href: s.link, label: s.label };
      components.push({ id, type: s.color, label: s.label, pos: [sectionX, y + (span - SECTION[1]) / 2], size: SECTION });
      connections.push({ from: "root", to: id, ...out });
      pages.forEach(([label, href], j) => {
        const page = `${id}-${j}`;
        links[page] = { href, label: `${s.label}: ${label}` };
        components.push({ id: page, type: "external", label, pos: [pageX, y + j * ROW + (ROW - PAGE[1]) / 2], size: PAGE });
        connections.push({ from: id, to: page, ...out });
      });
      y += span;
    });
  }
  const svgs = archify("architecture", name, title, { components, connections });
  const linkify = (svg) =>
    svg
      .replace(/<g id="node-([^"]+)"[\s\S]*?\n {8}<\/g>/g, (node, id) => {
        const l = links[id];
        return l ? `<a href="${l.href}" target="_top" aria-label="${esc(l.label)}">${node}</a>` : node;
      })
      .replace("</style>", "a:is(:hover, :focus-visible) rect { stroke-width: 3; }\na { outline: none; }\n</style>");
  // Archify's type icons (cloud, shield…) mean nothing here.
  const plain = (svg) => svg.replace(/<g[^>]* class="semantic-sigil[\s\S]*?<\/g>/g, "");
  return Object.fromEntries(THEMES.map((t) => [t, linkify(clean(plain(svgs[t])))]));
}

/** Archify has no circular layout, so this draws one inside an Archify export to keep its colours and fonts. */
function circle({ title, note, steps }, name) {
  const [W, H, R, BW, BH] = [740, 640, 250, 152, 52];
  const GAP = 6;
  const shell = archify("lifecycle", name, title, {
    mainPath: ["a", "b"],
    states: ["a", "b"].map((id) => ({ id, type: "active", label: id })),
    transitions: [{ from: "a", to: "b" }],
  });
  const at = (a) => [W / 2 + R * Math.sin(a), H / 2 - R * Math.cos(a)];
  const turn = (2 * Math.PI) / steps.length;
  const inBox = (a, i) => {
    const [[x, y], [cx, cy]] = [at(a), at(i * turn)];
    return Math.abs(x - cx) < BW / 2 + GAP && Math.abs(y - cy) < BH / 2 + GAP;
  };
  const p = (a) => at(a).map((n) => n.toFixed(1)).join(" ");
  const arrows = steps.map((_, i) => {
    // Walk the ring from this box's edge to the next one's; the last step's next is the first.
    let a = i * turn;
    let b = (i + 1) * turn;
    while (inBox(a, i)) a += 0.005;
    while (inBox(b, i + 1)) b -= 0.005;
    const back = i === steps.length - 1 ? "dashed" : "emphasis";
    return `<path data-edge-from="s${i}" d="M ${p(a)} A ${R} ${R} 0 0 1 ${p(b)}" class="a-${back}" stroke-width="1.8" marker-end="url(#arrowhead-${back})"/>`;
  });
  const boxes = steps.map((label, i) => {
    const [x, y] = at(i * turn);
    const rect = `x="${(x - BW / 2).toFixed(1)}" y="${(y - BH / 2).toFixed(1)}" width="${BW}" height="${BH}" rx="8"`;
    return `<g data-node-id="s${i}"><rect ${rect} class="c-mask"/><rect ${rect} class="c-frontend" stroke-width="1.5"/>
<text x="${x.toFixed(1)}" y="${(y + 5).toFixed(1)}" class="t-primary" font-size="12" font-weight="600" text-anchor="middle">${i + 1}. ${esc(label)}</text></g>`;
  });
  const centre = `<text x="${W / 2}" y="${H / 2 - 4}" class="t-primary" font-size="20" font-weight="700" text-anchor="middle">${esc(title)}</text>
<text x="${W / 2}" y="${H / 2 + 22}" class="t-edge-dashed" font-size="12" text-anchor="middle">${esc(note)}</text>`;
  const draw = (svg) =>
    clean(
      svg
        .replace(/viewBox="[^"]*"/, `viewBox="0 0 ${W} ${H}"`)
        .replace(/ width="\d+" height="\d+" data-theme/, ` width="${W}" height="${H}" data-theme`)
        .replace(/(class="archify-bake-background"[^>]*?) width="\d+" height="\d+"/, `$1 width="${W}" height="${H}"`)
        .replace(/(<\/defs>)[\s\S]*<\/svg>/, (_, defs) => [defs, ...arrows, ...boxes, centre, "</svg>"].join("\n")),
    );
  return Object.fromEntries(THEMES.map((t) => [t, draw(shell[t])]));
}

const MAKE = {
  lifecycle: (d, n) => Object.fromEntries(Object.entries(lifecycle(d, n)).map(([t, svg]) => [t, clean(svg)])),
  "mind-map": mindMap,
  circle,
};

for (const file of fs.readdirSync(here).filter((f) => f.endsWith(".json"))) {
  const name = path.basename(file, ".json");
  const source = JSON.parse(fs.readFileSync(path.join(here, file), "utf8"));
  for (const [theme, svg] of Object.entries(MAKE[source.type](source, name)))
    fs.writeFileSync(path.join(here, "svg", `${name}-${theme}.svg`), svg);
  console.log(`${name} done`);
}
fs.rmSync(tmp, { recursive: true, force: true });
