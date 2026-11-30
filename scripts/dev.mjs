// Local development: builds the site, watches src/, and serves dist/ with live reload.
// Usage: npm run dev  (PORT=4321 by default)

import { createServer } from "node:http";
import { spawn, spawnSync } from "node:child_process";
import { watch, readFileSync, existsSync, statSync, rmSync, mkdirSync } from "node:fs";
import { join, extname, normalize, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const port = Number(process.env.PORT || 4321);
const clients = new Set();

const types = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript",
  ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg",
  ".webp": "image/webp", ".avif": "image/avif", ".txt": "text/plain; charset=utf-8", ".json": "application/json",
};

function reload() {
  for (const res of clients) res.write("data: reload\n\n");
}

// Each rebuild runs in a fresh process so edits to build scripts and generators apply at once.
function rebuild() {
  const run = spawnSync(process.execPath, [join(root, "scripts", "build.mjs"), "--no-clean"], { cwd: root, encoding: "utf8" });
  if (run.status === 0) reload();
  else console.error(run.stderr.trim().split("\n").slice(0, 6).join("\n"));
}

rmSync(dist, { recursive: true, force: true });
rebuild();
mkdirSync(join(dist, "assets", "css"), { recursive: true });

// Run the local Tailwind CLI through Node directly: spawning "npx" fails on Windows without a shell.
const twCli = join(root, "node_modules", "@tailwindcss", "cli", "dist", "index.mjs");
const tw = spawn(process.execPath, [twCli, "-i", "src/styles.css", "-o", "dist/assets/css/site.css", "--watch=always"], { cwd: root, stdio: ["ignore", "inherit", "inherit"] });
process.on("exit", () => tw.kill());
process.on("SIGINT", () => process.exit());

let timer;
const schedule = () => { clearTimeout(timer); timer = setTimeout(rebuild, 60); };
watch(join(root, "src"), { recursive: true }, (_, file) => { if (file && !file.endsWith(".css")) schedule(); });
watch(join(root, "scripts"), schedule);
watch(join(dist, "assets", "css"), { recursive: true }, () => { clearTimeout(timer); timer = setTimeout(reload, 60); });

const snippet = `<script>new EventSource("/__reload").onmessage = () => location.reload();</script>`;

createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (url === "/__reload") {
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
    clients.add(res);
    req.on("close", () => clients.delete(res));
    return;
  }
  let file = normalize(join(dist, url));
  if (!file.startsWith(dist)) { res.writeHead(403).end(); return; }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  let status = 200;
  if (!existsSync(file)) { status = 404; file = join(dist, "404.html"); }
  if (!existsSync(file)) { res.writeHead(404).end("Not found"); return; }
  let body = readFileSync(file);
  const type = types[extname(file)] || "application/octet-stream";
  if (type.startsWith("text/html")) body = body.toString().replace("</body>", `${snippet}</body>`);
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(body);
}).listen(port, () => console.log(`CIAT dev server: http://localhost:${port}`));
