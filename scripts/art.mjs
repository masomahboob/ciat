import { readFileSync, mkdirSync, writeFileSync, existsSync as exists } from "node:fs";
import { createHash } from "node:crypto";
import { dirname as dirOf, join as joinPath } from "node:path";
import { createRequire } from "node:module";
import { feature } from "topojson-client";

const require = createRequire(import.meta.url);

// Build-time generators for decorative diagrams. Called from pages with
//   <!-- @gen name {"key": "value"} -->
// Output is deterministic (seeded) so builds are stable.

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// Detection coverage matrix: one column per ATT&CK tactic, one gap in red.
export function matrix({ cols = 14, rows = 11, cell = 18, gap = 4, seed = 7, gapAt = [7, 4], label = "Illustrative detection coverage" }) {
  const rand = rng(seed);
  const w = cols * (cell + gap) - gap;
  const h = rows * (cell + gap) - gap;
  const out = [];
  for (let c = 0; c < cols; c++) {
    const depth = Math.max(3, Math.round(rows * (0.45 + rand() * 0.55)));
    for (let r = 0; r < rows; r++) {
      const x = c * (cell + gap);
      const y = r * (cell + gap);
      let cls = "m0";
      if (r < depth) {
        const v = rand();
        cls = v > 0.55 ? "m3" : v > 0.25 ? "m2" : "m1";
      }
      if (c === gapAt[0] && r === gapAt[1]) cls = "m-gap";
      const step = c === gapAt[0] && r === gapAt[1] ? 40 : Math.round(c * 1.5 + r * 0.6);
      out.push(`<rect class="step ${cls}" data-step="${step / 4}" x="${x}" y="${y}" width="${cell}" height="${cell}"/>`);
    }
  }
  return `<svg class="diagram matrix" data-draw viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">${out.join("")}</svg>`;
}

// Dot-matrix world map, framed on Europe, Africa and Asia with Afghanistan near the center.
// Countries from Natural Earth via world-atlas (countries-110m), Miller projection.
// Output is a packed grid (2 bits per cell: 0 sea, 1 land, 2 border) that main.js draws on a canvas.

let countries;
function countryPolygons() {
  if (countries) return countries;
  const topo = JSON.parse(readFileSync(require.resolve("world-atlas/countries-110m.json"), "utf8"));
  const geo = feature(topo, topo.objects.countries);
  countries = [];
  geo.features.forEach((f, id) => {
    const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const raw of polys) {
      // Unwrap rings that cross the antimeridian so longitudes stay continuous.
      const rings = raw.map((ring) => {
        let shift = 0;
        return ring.map(([x, y], i) => {
          if (i > 0) {
            const prev = ring[i - 1][0];
            if (x - prev > 180) shift -= 360;
            else if (prev - x > 180) shift += 360;
          }
          return [x + shift, y];
        });
      });
      let minX = Infinity, maxX = -Infinity, minY = 90, maxY = -90;
      for (const [x, y] of rings[0]) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
      countries.push({ id, rings, box: [minX, minY, maxX, maxY] });
    }
  });
  return countries;
}

function inRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function countryAt(lon, lat) {
  for (const { id, rings, box } of countryPolygons()) {
    if (lat < box[1] || lat > box[3]) continue;
    for (const x of [lon, lon - 360, lon + 360]) {
      if (x < box[0] || x > box[2]) continue;
      if (inRing(x, lat, rings[0]) && !rings.slice(1).some((hole) => inRing(x, lat, hole))) return id;
    }
  }
  return -1;
}

const miller = (lat) => 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * (lat * Math.PI) / 180));
const millerInv = (y) => ((2.5 * Math.atan(Math.exp(0.8 * y)) - 0.625 * Math.PI) * 180) / Math.PI;

// Whole world, wrapping horizontally, so the hero map can drift in a loop.
function computeMap({ cols, top, bottom, focus }) {
  const pitch = (2 * Math.PI) / cols;
  const yTop = miller(top);
  const yBottom = miller(bottom);
  const rows = Math.round((yTop - yBottom) / pitch);
  const ids = new Int16Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    const lat = millerInv(yTop - (r + 0.5) * pitch);
    for (let c = 0; c < cols; c++) ids[r * cols + c] = countryAt(-180 + ((c + 0.5) / cols) * 360, lat);
  }
  const bytes = new Uint8Array(Math.ceil((cols * rows) / 4));
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if (id < 0) continue;
    const c = i % cols;
    const r = (i / cols) | 0;
    const right = ids[r * cols + ((c + 1) % cols)];
    const down = r + 1 < rows ? ids[i + cols] : id;
    const border = (right >= 0 && right !== id) || (down >= 0 && down !== id);
    bytes[i >> 2] |= (border ? 2 : 1) << ((i & 3) * 2);
  }
  const fc = Math.round(((focus[0] + 180) / 360) * cols - 0.5);
  const fr = Math.round((yTop - miller(focus[1])) / pitch - 0.5);
  return { cols, rows, data: Buffer.from(bytes).toString("base64"), focus: [fc, fr] };
}

// view: columns visible across the hero; span: degrees of longitude visible; anchor: where the focus sits at load.
export function worldmap({ view = 300, span = 178, top = 74, bottom = -46, focus = [69.17, 34.53], anchor = 0.62, focus2 = null, label = "" }) {
  const cols = Math.round((view * 360) / span);
  const params = { cols, top, bottom, focus };
  const key = createHash("sha1").update(JSON.stringify(params) + "v3").digest("hex").slice(0, 12);
  const cache = joinPath(dirOf(require.resolve("world-atlas/package.json")), "..", ".cache", `ra-worldmap-${key}.json`);
  let map;
  if (exists(cache)) map = JSON.parse(readFileSync(cache, "utf8"));
  else {
    map = computeMap(params);
    mkdirSync(dirOf(cache), { recursive: true });
    writeFileSync(cache, JSON.stringify(map));
  }
  const a11y = label ? `role="img" aria-label="${label}"` : `aria-hidden="true"`;
  // Optional second marker (CIAT: Canadian headquarters), placed on the same grid as the map.
  let second = "";
  if (focus2) {
    const pitch = (2 * Math.PI) / cols;
    const c = Math.round(((focus2[0] + 180) / 360) * cols - 0.5);
    const r = Math.round((miller(top) - miller(focus2[1])) / pitch - 0.5);
    second = ` data-focus2="${c},${r}"`;
  }
  return `<canvas class="worldmap" ${a11y} data-cols="${map.cols}" data-rows="${map.rows}" data-view="${view}" data-anchor="${anchor}" data-focus="${map.focus.join(",")}"${second} data-map="${map.data}"></canvas>`;
}

// Home hero: the land grid plus the projection numbers the canvas needs to place cities.
// The canvas (src/js/main.js) crops the visible window by longitude.
export function heroWorld({ cols = 420, top = 72, bottom = -20, label = "" }) {
  const params = { cols, top, bottom, focus: [69.17, 34.53] };
  const key = createHash("sha1").update(JSON.stringify(params) + "v3").digest("hex").slice(0, 12);
  const cache = joinPath(dirOf(require.resolve("world-atlas/package.json")), "..", ".cache", `ciat-hero-${key}.json`);
  let map;
  if (exists(cache)) map = JSON.parse(readFileSync(cache, "utf8"));
  else {
    map = computeMap(params);
    mkdirSync(dirOf(cache), { recursive: true });
    writeFileSync(cache, JSON.stringify(map));
  }
  const a11y = label ? `role="img" aria-label="${label}"` : `aria-hidden="true"`;
  return `<canvas class="hero-canvas" ${a11y} data-hero-canvas data-cols="${map.cols}" data-rows="${map.rows}" data-top="${top}" data-map="${map.data}"></canvas>`;
}

export const generators = { matrix, worldmap, "hero-world": heroWorld };
