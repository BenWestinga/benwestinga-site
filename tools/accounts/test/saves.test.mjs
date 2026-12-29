import { test, after } from "node:test";
import assert from "node:assert/strict";
import { website, puzzle, tiles, PASS } from "./fixtures.mjs";
import { wreckAndRoll } from "../registry.mjs";
import { createSession } from "../../../games/shared/site/session.js";
import { createSaveClient } from "../../../games/shared/site/saves.js";
import * as Sim from "../../../games/wreck-and-roll/sim.js";
const { equal, deepEqual, ok, rejects, notEqual } = assert;
const site = await website({ limits: { signup: [1000, 1000], loginSource: [1000, 1000], save: [1000, 1000] } }), { db, browser } = site; after(() => site.clean());
const P = (checkpoint, ...stars) => ({ checkpoint, stars }), T = (moves, ...pairs) => ({ tiles: [2, 1, 1, 2], pairs, moves });
const nap = (ms) => new Promise((done) => setTimeout(done, ms)), until = async (is, ms = 4000) => { const t = Date.now(); while (!is()) { if (Date.now() - t > ms) throw new Error(`never: ${is}`); await nap(5); } };
let n = 0; const fresh = async (name = `Player_${++n}`) => { const b = browser(); await b.join(name); return Object.assign(b, { name }); };
const rows = (table) => db.prepare(`SELECT count(*) AS n FROM ${table}`).get().n;

test("two players, two games, two devices", async () => {
  const a = await fresh("Alice"), b = await fresh("Bob_1"); await a.save("path-puzzle", 0, P(4, 1, 2, 4)); await a.save("tile-match", 0, T(7, 1)); equal((await b.load("path-puzzle")).data.revision, 0); deepEqual((await b.load("path-puzzle")).data.state, P(0)); await b.save("path-puzzle", 0, P(9));
  const a2 = browser(); await a2.login("alice"); deepEqual((await a2.load("path-puzzle")).data.state, P(4, 1, 2, 4)); deepEqual((await a2.load("tile-match")).data.state, T(7, 1)); equal((await a2.load("path-puzzle")).data.revision, 1);
  const p = (await a2.ask("GET", "me/profile")).data; deepEqual(p.games.map((g) => [g.id, g.summary?.label ?? null]), [["tile-match", "1 of 2 pairs"], ["path-puzzle", "Checkpoint 4 · 3 stars"], ["wreck-and-roll", null]]); ok(!/email|hash|state|token/i.test(JSON.stringify(p))); equal(p.games[0].route, "/games/tile-match/");
});
test("two writes on the same save: one wins", async () => {
  const a = await fresh(); let all = await Promise.all([a.save("path-puzzle", 0, P(1)), a.save("path-puzzle", 0, P(2))]); deepEqual(all.map((r) => r.status).sort(), [200, 409]); for (let r = 1; r < 7; r++) await a.save("path-puzzle", r, P(1));
  all = await Promise.all([a.save("path-puzzle", 7, P(3)), a.save("path-puzzle", 7, P(4))]); const lost = all.find((r) => r.status === 409); equal(lost.code, "stale_revision"); equal(lost.data.latest.revision, 8); equal((await a.load("path-puzzle")).data.revision, 8);
});
test("the same message twice counts once, also much later", async () => {
  const a = await fresh(), b = await fresh(), requestId = crypto.randomUUID(), first = await a.save("path-puzzle", 0, P(1), { requestId }), receipts = rows("save_receipts"); await a.save("path-puzzle", 1, P(2)); const again = await a.save("path-puzzle", 0, { stars: [], checkpoint: 1 }, { requestId });
  deepEqual({ ...again.data, replayed: false }, first.data); equal(again.data.replayed, true); equal(rows("save_receipts"), receipts + 1); deepEqual((await a.load("path-puzzle")).data.state, P(2)); equal((await a.save("path-puzzle", 0, P(3), { requestId })).code, "request_id_reused");
  equal((await b.save("path-puzzle", 0, P(3), { requestId })).status, 200); equal((await a.save("tile-match", 0, T(1), { requestId })).status, 200);
});
test("nonsense is refused and nothing changes", async () => {
  const a = await fresh(); await a.save("path-puzzle", 0, P(3)); const bad = [[P(10), 422], [P(1, 1, 1), 422], [P(1, 99), 422], [{ ...P(1), extra: 1 }, 422], [null, 422], [{ checkpoint: 1, stars: ["x".repeat(66000)] }, 413]]; for (const [s, status] of bad) equal((await a.save("path-puzzle", 1, s)).status, status);
  equal((await a.save("path-puzzle", 1, P(4), { requestId: "x" })).status, 400); equal((await a.save("path-puzzle", -1, P(4))).status, 400); equal((await a.save("path-puzzle", 1.5, P(4))).status, 400); equal((await a.save("path-puzzle", 1, P(4), { userId: "x" })).status, 400); equal((await a.save("path-puzzle", 1, P(4), { schemaVersion: 1 })).code, "upgrade_required"); equal((await a.save("nothing", 1, P(4))).status, 404); equal((await a.load("nothing")).status, 404); equal((await a.load("path-puzzle")).data.revision, 1);
});
test("when the receipt cannot be written, the save is not there either", async () => {
  const a = await fresh(); await a.save("path-puzzle", 0, P(3)); db.exec("CREATE TRIGGER broken BEFORE INSERT ON save_receipts BEGIN SELECT RAISE(ABORT, 'broken'); END"); try { equal((await a.save("path-puzzle", 1, P(4))).status, 503); } finally { db.exec("DROP TRIGGER broken"); } deepEqual((await a.load("path-puzzle")).data, { ...(await a.load("path-puzzle")).data, revision: 1, state: P(3) }); equal((await a.save("path-puzzle", 1, P(4))).status, 200);
});
test("old formats are upgraded; damaged, newer and switched-off saves stay as they are", async () => {
  const a = await fresh(), id = (await a.ask("GET", "session")).data.accountRef; await a.save("path-puzzle", 0, P(3)); const put = (v, text) => db.prepare("UPDATE game_saves SET schema_version = ?, state_json = ? WHERE user_id = ?").run(v, text, id), stored = () => db.prepare("SELECT state_json FROM game_saves WHERE user_id = ?").get(id).state_json;
  put(1, '{"level":6,"stars":[3]}'); let r = await a.load("path-puzzle"); deepEqual(r.data.state, P(6, 3)); equal(r.data.revision, 1); equal(stored(), '{"level":6,"stars":[3]}'); equal((await a.save("path-puzzle", 1, P(7, 3))).status, 200); equal(stored(), '{"checkpoint":7,"stars":[3]}');
  put(2, "{damaged"); equal((await a.load("path-puzzle")).code, "save_unreadable"); equal((await a.save("path-puzzle", 2, P(1))).code, "save_unreadable"); equal(stored(), "{damaged"); put(3, '{"future":1}'); equal((await a.load("path-puzzle")).code, "upgrade_required"); equal((await a.save("path-puzzle", 2, P(1))).code, "upgrade_required"); equal(stored(), '{"future":1}');
});
test("still there after a restart, with a renamed game and one that is switched off", async () => {
  const s = await website(); let t; try { const a = s.browser(); await a.join("Keeper"); await a.save("path-puzzle", 0, P(5, 1)); await a.save("tile-match", 0, T(3)); await s.end(); t = await website({ dir: s.dir, games: [wreckAndRoll, puzzle({ slug: "star-road", title: "Star Road" }), tiles({ enabled: false })] });
    const b = t.browser(); await b.login("keeper"); deepEqual((await b.load("path-puzzle")).data.state, P(5, 1)); const g = (await b.ask("GET", "me/profile")).data.games; equal(g.find((x) => x.id === "path-puzzle").route, "/games/star-road/"); const off = g.find((x) => x.id === "tile-match"); equal(off.available, false); equal(off.summary.label, "0 of 2 pairs"); equal((await b.load("tile-match")).code, "game_unavailable"); ok(!(await b.ask("GET", "games")).data.games.some((x) => x.id === "tile-match")); } finally { await t?.clean(); }
});
test("a real Campaign is accepted, a broken or cheated one is not", async () => {
  const a = await fresh(), S = Sim.createGame(5, [{}], { mode: "campaign" }), text = Sim.pack(S), g = "wreck-and-roll"; equal((await a.save(g, 0, { auto: text, checkpoint: text })).status, 200); ok(Sim.unpack((await a.load(g)).data.state.auto).sea.level); const label = (await a.ask("GET", "me/profile")).data.games[0].summary.label; ok(/Campaign: 0 eilanden vrij · hoofdstuk 1 van 10/.test(label), label);
  const with_ = (change) => { const o = JSON.parse(text); change(o); return { auto: JSON.stringify(o), checkpoint: null }; }; for (const bad of [with_((o) => { o.mode = "endless"; }), with_((o) => { o.items.wood = -5; }), with_((o) => { o.sea.level = "nowhere"; }), with_((o) => { o.cheat = true; }), with_((o) => { o.players = []; }), { auto: "{}", checkpoint: null }, { auto: 5, checkpoint: null }]) equal((await a.save(g, 1, bad)).status, 422); equal((await a.save(g, 1, { auto: null, checkpoint: null })).status, 200);
});
test("too many saves", async () => { const s = await website({ limits: { save: [5, 60000] } }); try { const a = s.browser(); await a.join("Quickly"); for (let i = 0; i < 5; i++) equal((await a.save("path-puzzle", i, P(1))).status, 200); const r = await a.save("path-puzzle", 5, P(1)); equal(r.status, 429); ok(r.headers.get("retry-after")); } finally { await s.clean(); } });

/* ---------- The files that run in the browser ---------- */
async function page(b, { pause = 15, ...more } = {}) { const session = createSession({ fetch: b.fetch, watch: false }), client = createSaveClient({ gameId: "path-puzzle", schemaVersion: 2, session, pause, later: (run, ms) => setTimeout(run, Math.min(ms, 40)), ...more }), log = []; client.onStatus((s) => log.push(s)); await session.check(); return { b, session, client, log }; }
const member = async (more) => { const b = await fresh(), p = await page(b, more); await p.client.load(); return p; };
const stored = async (p) => (await p.session.api("GET", "me/games/path-puzzle/save"));

test("many quick changes become one save, and Saved is only said when it is true", async () => { const p = await member(); for (let i = 1; i < 9; i++) p.client.checkpoint(P(i)); equal(p.client.status, "dirty"); await p.client.flush(); equal(p.client.status, "saved"); const s = await stored(p); equal(s.revision, 1); deepEqual(s.state, P(8)); deepEqual(p.log, ["dirty", "saving", "saved"]); });
test("a change while saving is saved after it", async () => { const p = await member(), one = p.client.checkpoint(P(1)); const all = p.client.flush(); const two = p.client.checkpoint(P(2)); await one; notEqual(p.client.status, "saved"); await two; await all; equal((await stored(p)).revision, 2); });
test("the answer got lost: sent again, counted once", async () => { const p = await member(), receipts = rows("save_receipts"); p.client.checkpoint(P(5)); p.b.cut = "after"; await p.client.flush(); ok(p.log.includes("offline")); equal((await stored(p)).revision, 1); equal(rows("save_receipts"), receipts + 1); await p.client.checkpoint(P(6)); equal((await stored(p)).revision, 2); });
test("no internet: keeps it, asks after a while, and goes on", async () => { const p = await member({ patience: 60 }); p.b.cut = "before"; p.client.checkpoint(P(5)); await until(() => p.client.status === "retry"); ok(p.client.pending); await rejects(p.client.flush()); ok(!p.log.includes("saved")); p.b.cut = null; p.client.retry(); await p.client.flush(); deepEqual((await stored(p)).state, P(5)); });
test("another device was faster: nothing is overwritten until you choose", async () => {
  const p = await member(), other = browser(); await other.login(p.b.name); await other.save("path-puzzle", 0, P(9)); p.client.checkpoint(P(2)); await until(() => p.client.status === "conflict"); deepEqual(p.client.latest.state, P(9)); p.client.checkpoint(P(3)); await nap(60); equal((await stored(p)).revision, 1);
  await other.save("path-puzzle", 1, P(8)); p.client.resolve("replace"); await until(() => p.client.latest?.revision === 2); deepEqual((await stored(p)).state, P(8)); p.client.resolve("replace"); await p.client.flush(); deepEqual((await stored(p)).state, P(3)); equal((await stored(p)).revision, 3);
  await other.save("path-puzzle", 3, P(1)); p.client.checkpoint(P(7)); await until(() => p.client.status === "conflict"); deepEqual(p.client.resolve("load").state, P(1)); ok(!p.client.pending); await p.client.checkpoint(P(6)); equal((await stored(p)).revision, 5);
});
test("signed out in the middle: only the same account can go on", async () => {
  const p = await member(); await p.client.checkpoint(P(1)); const other = browser(); await other.login(p.b.name); await other.ask("POST", "auth/logout-all"); p.client.checkpoint(P(2)); await until(() => p.client.status === "signedout"); ok(p.client.pending); ok(!p.client.canRecover());
  await p.session.login(p.b.name, PASS); ok(p.client.canRecover()); ok(await p.client.recover()); await p.client.flush(); deepEqual((await stored(p)).state, P(2)); equal((await stored(p)).revision, 2);
});
test("somebody else signs in on this computer: nothing of the first one reaches the second", async () => {
  const p = await member(), second = await fresh(); p.client.checkpoint(P(7)); p.b.cookie = second.cookie; // another tab signed out and in; this page does not know it yet
  await until(() => p.client.status === "changed"); await until(() => p.session.state.username === second.name); ok(!p.client.pending); equal((await stored(p)).revision, 0); await rejects(p.client.checkpoint(P(8))); await p.client.load(); await p.client.checkpoint(P(1)); equal((await stored(p)).revision, 1);
});
test("an answer that comes too late is thrown away", async () => {
  const p = await member(), second = await fresh(); await p.client.checkpoint(P(7)); const real = p.b.fetch; let free; const wait = new Promise((r) => { free = r; }); const s = createSession({ fetch: async (path, o) => { const r = await real(path, o); if (path.includes("/save") && o.method === "GET") await wait; return r; }, watch: false }); await s.check(); const late = s.api("GET", "me/games/path-puzzle/save"); await nap(40); p.b.cookie = second.cookie; await s.check(); free(); await rejects(late, { code: "session_changed" });
});
test("a page without accounts, and one that cannot be reached", async () => {
  const none = createSession({ fetch: async () => new Response("<h1>404</h1>", { status: 404, headers: { "Content-Type": "text/html" } }), watch: false }); equal((await none.check()).kind, "none"); const off = createSession({ fetch: async () => { throw new TypeError("x"); }, watch: false }); equal((await off.check()).kind, "error"); const ill = createSession({ fetch: async () => new Response('{"error":{}}', { status: 503, headers: { "Content-Type": "application/json" } }), watch: false }); equal((await ill.check()).kind, "error");
});
