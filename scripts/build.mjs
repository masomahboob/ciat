// Builds the static site into dist/.
// Pages live in src/pages. Each page starts with a meta comment:
//   <!-- @page {"title": "...", "description": "...", "section": "schools"} -->
// and is wrapped in src/partials/layout.html. Inside any page or partial:
//   <!-- @include name {"key": "value"} -->  inserts src/partials/name.html, replacing {{key}}
//   <!-- @icon name -->  or  <!-- @icon name:duotone -->  inlines a Phosphor icon (light by default)
//   <!-- @gen name {"key": "value"} -->      inserts generated markup (scripts/art.mjs, src/templates/blocks.mjs)
// School pages (/schools/<slug>/) are generated from src/data/schools.mjs.
// Tailwind compiles CSS separately (see package.json).

import { readFileSync, writeFileSync, mkdirSync, cpSync, readdirSync, statSync, rmSync, existsSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { generators as art } from "./art.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "src");
const dist = join(root, "dist");
const nm = join(root, "node_modules");
const phosphor = join(nm, "@phosphor-icons", "core", "assets");

// Fresh import each build so the dev server picks up data and template edits.
const stamp = `?t=${Date.now()}`;
const { blockGenerators, schoolPage } = await import(pathToFileURL(join(src, "templates", "blocks.mjs")).href + stamp);
const { schools } = await import(pathToFileURL(join(src, "data", "schools.mjs")).href + stamp);
const generators = { ...art, ...blockGenerators };

const read = (p) => readFileSync(p, "utf8");

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith(".html") ? [p] : [];
  });
}

function icon(name, weight = "light", attrs = "") {
  const suffix = weight === "regular" ? "" : `-${weight}`;
  const file = join(phosphor, weight, `${name}${suffix}.svg`);
  if (!existsSync(file)) throw new Error(`Unknown icon: ${name}:${weight}`);
  return read(file).replace("<svg ", `<svg aria-hidden="true" focusable="false" width="1em" height="1em" class="icon icon-${name}" ${attrs} `.trim() + " ");
}

function fill(html, vars) {
  return html.replace(/\{\{(\w+)\}\}/g, (m, key) => (key in vars ? vars[key] : m));
}

function expand(html, vars, depth = 0) {
  if (depth > 8) throw new Error("Include depth exceeded");
  html = html.replace(/<!-- @include ([\w-]+)(?: (\{.*?\}))? -->/g, (_, name, json) => {
    const local = { ...vars, ...(json ? JSON.parse(json) : {}) };
    return expand(fill(read(join(src, "partials", `${name}.html`)), local), local, depth + 1);
  });
  html = html.replace(/<!-- @gen ([\w-]+)(?: (\{.*?\}))? -->/g, (_, name, json) => {
    if (!generators[name]) throw new Error(`Unknown generator: ${name}`);
    return expand(generators[name](json ? JSON.parse(json) : {}), vars, depth + 1);
  });
  return html.replace(/<!-- @icon ([\w-]+)(?::(\w+))?(?: ([^>]*?))? -->/g, (_, name, weight, attrs) => icon(name, weight || "light", attrs || ""));
}

function outPath(rel) {
  if (rel === "index") return { url: "/", out: join(dist, "index.html") };
  if (rel === "404") return { url: "/404.html", out: join(dist, "404.html") };
  return { url: `/${rel}/`, out: join(dist, rel, "index.html") };
}

// Base path for hosting under a subfolder, such as GitHub Pages at /ciat/. Empty for the dev server and
// for a custom domain. Set with BASE_PATH=/ciat; the Pages workflow passes it in automatically.
const BASE = (process.env.BASE_PATH || "").replace(/\/+$/, "");
function withBase(html) {
  if (!BASE) return html;
  return html
    .replace(/(\s(?:href|src|poster|data-src)=")\/(?!\/)/g, `$1${BASE}/`)
    .replace(/(\ssrcset=")([^"]*)"/g, (_, attr, list) => `${attr}${list.replace(/(^|,\s*)\/(?!\/)/g, `$1${BASE}/`)}"`)
    .replace(/(<meta property="og:image" content=")\/(?!\/)/g, `$1${BASE}/`);
}

const DEFAULTS = {
  section: "",
  bodyClass: "",
  closingTitle: "Thirty seats. One could be yours.",
  closingText: "Register your interest and we will write to you when applications open.",
};

function render({ rel, meta, body, origin }) {
  const layout = read(join(src, "partials", "layout.html"));
  const { url, out } = outPath(rel);
  const vars = { ...DEFAULTS, ...meta, path: url };
  let html = expand(fill(layout, { ...vars, content: body }), vars);
  html = html.replace(new RegExp(`<a([^>]*?) href="${url.replace(/[/.]/g, "\\$&")}"`, "g"), `<a$1 href="${url}" aria-current="page"`);
  const left = html.match(/\{\{\w+\}\}|<!-- @\w+/);
  if (left) throw new Error(`Unresolved "${html.slice(left.index, left.index + 80)}" in ${origin}`);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, withBase(html));
}

export function buildPages() {
  const files = walk(join(src, "pages"));
  for (const file of files) {
    let body = read(file);
    const m = body.match(/^<!-- @page (\{.*?\}) -->\n?/);
    if (!m) throw new Error(`Missing @page meta in ${relative(root, file)}`);
    body = body.slice(m[0].length);
    const rel = relative(join(src, "pages"), file).replace(/\.html$/, "").replace(/\\/g, "/");
    render({ rel, meta: JSON.parse(m[1]), body, origin: relative(root, file) });
  }
  for (const s of schools) {
    render({
      rel: `schools/${s.slug}`,
      meta: { title: `${s.full} · CIAT`, description: `${s.promise} ${s.intro}`, section: "schools" },
      body: schoolPage(s.slug),
      origin: `school ${s.slug}`,
    });
  }
  return files.length + schools.length;
}

export function copyAssets() {
  const out = join(dist, "assets");
  mkdirSync(out, { recursive: true });
  cpSync(join(src, "assets"), out, { recursive: true, filter: (p) => !p.endsWith(".md") });
  cpSync(join(src, "assets", "logo", "favicon.svg"), join(dist, "favicon.svg"));
  cpSync(join(src, "js"), join(out, "js"), { recursive: true });
  const vendor = join(out, "js", "vendor");
  mkdirSync(vendor, { recursive: true });
  for (const f of ["gsap.min.js", "ScrollTrigger.min.js", "SplitText.min.js"]) cpSync(join(nm, "gsap", "dist", f), join(vendor, f));
  cpSync(join(nm, "lenis", "dist", "lenis.min.js"), join(vendor, "lenis.min.js"));
  const fonts = join(out, "fonts");
  mkdirSync(fonts, { recursive: true });
  cpSync(join(nm, "@fontsource-variable", "bricolage-grotesque", "files", "bricolage-grotesque-latin-standard-normal.woff2"), join(fonts, "bricolage.woff2"));
  cpSync(join(nm, "@fontsource-variable", "instrument-sans", "files", "instrument-sans-latin-standard-normal.woff2"), join(fonts, "instrument-sans.woff2"));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.argv.includes("--no-clean")) rmSync(dist, { recursive: true, force: true });
  copyAssets();
  const n = buildPages();
  console.log(`Built ${n} pages into dist/${BASE ? ` (base path ${BASE})` : ""}`);
}
