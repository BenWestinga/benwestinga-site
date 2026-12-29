// Local helper for benwestinga.com. No dependencies.
//   node tools/site.mjs preview   run the site on http://127.0.0.1:8000, with accounts and two players for Wreck & Roll
//   node tools/site.mjs lint      find files that would not work on the live server
//   node tools/site.mjs check     wait until both live domains match origin/main
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createWreckServer } from "./wreck-server.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DOMAINS = ["https://benwestinga.com", "https://www.benwestinga.com"];
const ROOT_FILES = new Set(["index.html", "style.css", "script.js"]);
const PRIVATE_DIRS = new Set(["server", "private", "secrets", "data", "backups"]);
const TYPES = {
  html: "text/html; charset=utf-8", htm: "text/html; charset=utf-8",
  css: "text/css; charset=utf-8", js: "text/javascript; charset=utf-8",
  mjs: "text/javascript; charset=utf-8", wasm: "application/wasm",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp",
  gif: "image/gif", svg: "image/svg+xml", ico: "image/x-icon", avif: "image/avif",
  mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", m4a: "audio/mp4",
  mp4: "video/mp4", webm: "video/webm",
  woff: "font/woff", woff2: "font/woff2", ttf: "font/ttf", otf: "font/otf",
};
const MAX_BYTES = 100 * 1024 * 1024;

const git = (...args) =>
  execFileSync("git", ["-C", ROOT, ...args], { maxBuffer: 1024 * 1024 * 1024 });
const extension = (path) => extname(path).slice(1).toLowerCase();

// The server only exposes these root files plus games/ and assets/.
const isMounted = (path) => ROOT_FILES.has(path) || /^(games|assets)\//.test(path);
const isPrivate = (path) =>
  path.split("/").some((part) => part.startsWith(".") || PRIVATE_DIRS.has(part.toLowerCase()));
const isPublic = (path) => isMounted(path) && !isPrivate(path) && extension(path) in TYPES;

async function preview() {
  const wreck = await createWreckServer();
  const port = Number(process.env.PORT || 8000);
  const server = createServer(async (request, response) => {
    const send = (status, body, headers = {}) => {
      response.writeHead(status, { "Cache-Control": "no-store", ...headers });
      response.end(request.method === "HEAD" ? undefined : body);
    };
    try {
      if (await wreck.handle(request, response)) return;
      const url = new URL(request.url, "http://localhost");
      let path = decodeURIComponent(url.pathname).slice(1);
      if (/[\\:\0]/.test(path) || path.split("/").includes("..")) return send(404, "Not found");
      if (path && !path.endsWith("/")) {
        const info = await stat(join(ROOT, path)).catch(() => null);
        if (info?.isDirectory() && isMounted(`${path}/`)) {
          return send(301, "", { Location: `/${path}/${url.search}` });
        }
      }
      if (path === "" || path.endsWith("/")) path += "index.html";
      if (!isPublic(path)) return send(404, "Not found");
      send(200, await readFile(join(ROOT, path)), { "Content-Type": TYPES[extension(path)] });
    } catch {
      send(404, "Not found");
    }
  });
  server.on("upgrade", wreck.upgrade);
  server.on("error", (error) => {
    console.error(error.code === "EADDRINUSE" ? `Port ${port} is already in use.` : error.message);
    process.exit(1);
  });
  server.listen(port, "127.0.0.1", () => console.log(`Preview: http://127.0.0.1:${port}/`));
}

async function lint() {
  const files = git("ls-files", "-z", "--cached", "--others", "--exclude-standard")
    .toString().split("\0").filter(Boolean);
  const problems = [];
  const seen = new Map();
  for (const path of files) {
    const info = await stat(join(ROOT, path)).catch(() => null);
    if (!info) continue; // deleted locally
    if (info.size > MAX_BYTES) problems.push(`${path}: over GitHub's 100 MiB limit`);
    if (!isMounted(path)) continue;
    const lower = path.toLowerCase();
    if (seen.has(lower)) problems.push(`${path}: differs only in case from ${seen.get(lower)}`);
    seen.set(lower, path);
    // The two retired backends stay until Job removes them on the server.
    if (/^games\/(blue-dot|nieuw-spel)\/server\/server\.py$/.test(path)) continue;
    if (!isPublic(path)) {
      problems.push(`${path}: private folder or unsupported file type, ask Job before pushing it`);
    }
  }
  problems.forEach((problem) => console.log(`PROBLEM  ${problem}`));
  console.log(problems.length ? `${problems.length} problem(s)` : "OK: ready for the live server");
  if (problems.length) process.exitCode = 1;
}

async function check() {
  git("fetch", "--quiet", "origin", "main");
  const commit = git("rev-parse", "origin/main").toString().trim();
  let pending = git("ls-tree", "-r", "-z", "--name-only", commit)
    .toString().split("\0").filter((path) => path && isPublic(path))
    .flatMap((path) => DOMAINS.map((domain) => ({ domain, path })));
  const total = pending.length;
  const deadline = Date.now() + 120_000;
  console.log(`Checking ${total} URLs against ${commit.slice(0, 7)}`);

  const verify = async ({ domain, path }) => {
    const route = path.replace(/(^|\/)index\.html$/, "$1");
    const url = `${domain}/${route.split("/").map(encodeURIComponent).join("/")}`;
    try {
      const reply = await fetch(`${url}?check=${Date.now()}`, {
        redirect: "manual", signal: AbortSignal.timeout(20_000),
      });
      const body = Buffer.from(await reply.arrayBuffer());
      if (reply.status !== 200) return `${url}: HTTP ${reply.status}`;
      return body.equals(git("show", `${commit}:${path}`)) ? null : `${url}: old or different content`;
    } catch (error) {
      return `${url}: ${error.message}`;
    }
  };

  for (;;) {
    const failed = [];
    for (let i = 0; i < pending.length; i += 6) {
      const batch = pending.slice(i, i + 6);
      const results = await Promise.all(batch.map(verify));
      results.forEach((error, n) => error && failed.push({ ...batch[n], error }));
    }
    if (!failed.length) return console.log(`LIVE: all ${total} URLs match ${commit.slice(0, 7)}`);
    if (Date.now() > deadline) {
      failed.forEach(({ error }) => console.log(`FAILED  ${error}`));
      process.exitCode = 1;
      return;
    }
    console.log(`${failed.length} not ready, trying again in 5 seconds`);
    pending = failed;
    await new Promise((done) => setTimeout(done, 5000));
  }
}

const command = { preview, lint, check }[process.argv[2]];
if (!command) {
  console.log("Usage: node tools/site.mjs preview | lint | check");
  process.exitCode = 1;
} else {
  await command();
}
