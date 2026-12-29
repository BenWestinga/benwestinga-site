// A whole website for a test: its own folder, its own clock, and two small games that exist only here.
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { defineGame, onlyKeys, wreckAndRoll } from "../registry.mjs";
import { createSite } from "../../serve.mjs";

const no = (t) => { throw new TypeError(t); }, whole = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
export const puzzle = (more = {}) => defineGame({
  id: "path-puzzle", slug: "path-puzzle", title: "Path Puzzle", schemaVersion: 2, initial: () => ({ checkpoint: 0, stars: [] }),
  upgrades: { 1: (old) => ({ checkpoint: old.level, stars: old.stars ?? [] }) }, // version 1 called it level
  validate(v) { onlyKeys(v, ["checkpoint", "stars"]); if (!whole(v.checkpoint, 0, 9) || !Array.isArray(v.stars) || new Set(v.stars).size !== v.stars.length || !v.stars.every((s) => whole(s, 1, 12))) no("Impossible"); return { checkpoint: v.checkpoint, stars: [...v.stars] }; },
  summarize: (s) => ({ label: `Checkpoint ${s.checkpoint} · ${s.stars.length} stars`, completed: s.checkpoint === 9 }), ...more,
});
export const tiles = (more = {}) => defineGame({
  id: "tile-match", slug: "tile-match", title: "Tile Match", schemaVersion: 1, initial: () => ({ tiles: [1, 1, 2, 2], pairs: [], moves: 0 }),
  validate(v) { onlyKeys(v, ["tiles", "pairs", "moves"]); if ([...v.tiles].sort().join() !== "1,1,2,2" || !whole(v.moves, 0, 1000) || !v.pairs.every((n) => n === 1 || n === 2) || new Set(v.pairs).size !== v.pairs.length) no("Impossible"); return { tiles: [...v.tiles], pairs: [...v.pairs], moves: v.moves }; },
  summarize: (s) => ({ label: `${s.pairs.length} of 2 pairs`, completed: s.pairs.length === 2 }), ...more,
});
export const PASS = "four small green boats", PASS2 = "five large yellow crabs";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const freePort = () => new Promise((done) => { const s = createServer().listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => done(port)); }); });

export async function website({ dir = mkdtempSync(join(tmpdir(), "site-test-")), games = [wreckAndRoll, puzzle(), tiles()], limits = { signup: [1000, 1000], loginSource: [1000, 1000] }, ...more } = {}) {
  const clock = { ahead: 0 }, port = await freePort(), origin = `http://127.0.0.1:${port}`;
  const site = createSite({ dir, origin, port, registration: true, games, limits, now: () => Date.now() + clock.ahead, root, isPublic: () => false, isMounted: () => false, types: () => "text/html", ...more });
  await new Promise((done) => site.server.listen(port, "127.0.0.1", done));
  return { ...site, dir, port, origin, clock, browser: () => browser(origin), async end() { await site.close(); }, async clean() { await site.close(); rmSync(dir, { recursive: true, force: true }); } };
}
// One browser: its own cookies, and the mark of the page that is open.
export function browser(origin) {
  const b = { cookie: "", mark: "", cookies: [], calls: 0, cut: null };
  b.fetch = async (path, options = {}) => { // like fetch in a page, so the files in games/shared/site can use it
    b.calls++; const { keepalive, credentials, cache, ...rest } = options;
    if (b.cut === "before") throw new TypeError("offline");
    const reply = await fetch(origin + path, { redirect: "manual", ...rest, headers: { Origin: origin, "Sec-Fetch-Site": "same-origin", ...(b.cookie && { Cookie: b.cookie }), ...rest.headers } });
    for (const c of reply.headers.getSetCookie()) { b.cookies.push(c); const [, name, value] = /^([^=]+)=([^;]*)/.exec(c); b.cookie = value ? `${name}=${value}` : ""; }
    if (b.cut === "after") { b.cut = null; throw new TypeError("the answer got lost"); }
    return reply;
  };
  b.ask = async (method, path, body, headers = {}) => {
    const mark = b.mark ? { "X-Player-Context": b.mark } : {}, reply = await b.fetch(`/api/${path}`, { method, headers: { ...mark, ...(method !== "GET" && { "X-Game-Client": "1", "Content-Type": "application/json" }), ...headers }, body: method === "GET" ? undefined : typeof body === "string" ? body : JSON.stringify(body ?? {}) });
    const text = await reply.text(), data = text ? JSON.parse(text) : null; if (data?.contextId) b.mark = data.contextId;
    return { status: reply.status, data, code: data?.error?.code, headers: reply.headers };
  };
  b.join = (username, more = {}) => b.ask("POST", "auth/register", { username, password: PASS, ...more });
  b.login = (identifier, password = PASS) => b.ask("POST", "auth/login", { identifier, password });
  b.save = (game, baseRevision, state, more = {}) => b.ask("PUT", `me/games/${game}/save`, { requestId: crypto.randomUUID(), baseRevision, schemaVersion: game === "path-puzzle" ? 2 : 1, state, ...more });
  b.load = (game) => b.ask("GET", `me/games/${game}/save`);
  return b;
}
