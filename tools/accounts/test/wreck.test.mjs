// What Wreck & Roll keeps itself: progress that the server counts, the lists of best players, and rooms.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { website } from "./fixtures.mjs";
const { equal, ok } = assert, real = Date.now; let ahead = 0; Date.now = () => real() + ahead; // the game's server uses the ordinary clock
const site = await website({ limits: { signup: [1000, 1000], other: [10000, 1000] } }); after(() => { Date.now = real; return site.clean(); });
const nap = (ms = 60) => new Promise((done) => setTimeout(done, ms)), member = async (name) => { const b = site.browser(); await b.join(name); b.wreck = (path, body) => b.ask(body ? "POST" : "GET", `wreck/${path}`, body); return b; };
const A = await member("Anna"), B = await member("Bram"), game = (run, nights, time, kills, more = {}) => ({ run, mode: "endless", nights, time, lvl: 3, duck: false, tally: { nights, kills, ...more }, bps: [] });

test("a game counts once, and only what can be true", async () => {
  const { run } = (await A.wreck("run", { mode: "endless" })).data; equal((await A.wreck("report", game(run, 5, 900, 40))).status, 400, "too fast"); ahead += 1e6; let r = await A.wreck("report", game(run, 5, 900, 40)); equal(r.data.p.best.endless, 5); ok(r.data.news.ach.includes("endless5")); const { kills } = r.data.p.total;
  r = await A.wreck("report", game(run, 5, 900, 40)); equal(r.data.p.total.kills, kills); equal(r.data.news.ach.length, 0); equal((await A.wreck("report", game(run, 5, 950, 99999))).status, 400); equal((await A.wreck("report", game(run, 5, 950, 41, { chapters: 3 }))).status, 400); equal((await B.wreck("report", game(run, 5, 900, 40))).status, 410); equal((await A.wreck("report", { ...game(run, 5, 900, 40), extra: 1 })).status, 400);
  r = await A.wreck("report", { ...game(run, 5, 901, 40), bps: ["abyssFork", "nonsense"] }); ok(!r.data.p.bps.abyssFork);
});
test("a game that began as a guest counts from now on", async () => {
  const C = await member("Cato"), from = { time: 5000, nights: 9, tally: { nights: 9, kills: 200, chapters: 2, quests: 2 } }, { run } = (await C.wreck("run", { mode: "campaign", from })).data; ahead += 3e5;
  const r = await C.wreck("report", { run, mode: "campaign", nights: 10, time: 5200, lvl: 6, duck: false, tally: { nights: 10, kills: 215, chapters: 3, quests: 3 }, bps: [] }); equal(r.status, 200); equal(r.data.p.total.kills, 15); equal(r.data.p.best.chapters, 1);
});
test("nobody sees you until you want it", async () => {
  equal((await B.wreck("board?name=endless")).data.rows.length, 0); equal((await B.wreck("player?name=anna")).status, 404); equal((await A.wreck("player?name=anna")).status, 200); await A.wreck("save", { listed: true });
  const r = (await B.wreck("board?name=endless")).data; equal(r.rows[0].name, "Anna"); equal(r.listed, false); equal((await A.wreck("board?name=endless")).data.me.place, 1); const p = await site.browser().ask("GET", "wreck/player?name=anna"); equal(p.data.player.stats.endless, 5); ok(!/hash|email|runs|known/.test(JSON.stringify(p.data))); await A.wreck("save", { hide: ["stats"] }); ok(!(await B.wreck("player?name=anna")).data.player.stats); await A.wreck("save", { listed: false }); equal((await B.wreck("board?name=endless")).data.rows.length, 0); equal((await B.wreck("board?name=__proto__")).status, 404);
});
test("looks: only what you earned, and only a real drawing", async () => { let r = await B.wreck("save", { style: { title: "legend", hat: "Tide crown" }, look: { skin: 3, hair: 999 }, known: ["mob:crab", "<b>", "wood"] }); ok(!r.data.profile.p.style.title); equal(r.data.profile.look.skin, 3); equal(r.data.profile.look.hair, 0); equal(r.data.profile.known.join(), "mob:crab,wood"); equal((await B.wreck("save", { flag: { name: "x", art: "data:image/svg+xml;base64,AAAA" } })).status, 400); equal((await site.browser().ask("POST", "wreck/save", {})).status, 401); });

const socket = (b, mark = b?.mark, origin = site.origin) => new Promise((done, fail) => { const s = new WebSocket(`${site.origin.replace("http", "ws")}/api/wreck/ws`, { headers: { Origin: origin, ...(b && { Cookie: b.cookie }) } }), got = []; s.onmessage = (e) => got.push(JSON.parse(e.data)); s.onerror = () => fail(new Error("refused")); s.onopen = () => { const tell = (m) => s.send(JSON.stringify(m)); if (b) tell({ t: "hello", context: mark }); done({ got, tell, close: () => s.close() }); }; });
test("rooms: guests may play, and your name is really yours", async () => {
  await assert.rejects(socket(null, "", "https://evil.test")); const g = await socket(null); g.tell({ t: "host", mode: "coop", me: { name: "Gast" } }); await nap(); const { code } = g.got.find((m) => m.t === "room"); const b = await socket(B); b.tell({ t: "join", code, me: { name: "Iemand anders" } }); await nap(); equal(g.got.find((m) => m.t === "peer").me.name, "Bram"); equal(b.got.find((m) => m.t === "room").peer.guest, 1); g.close(); b.close();
  const x = await socket(B, crypto.randomUUID()); x.tell({ t: "host", mode: "coop", me: { name: "Oud" } }); await nap(); x.close(); const y = await socket(A); y.tell({ t: "join", code: x.got.find((m) => m.t === "room").code, me: {} }); await nap(); ok(y.got.some((m) => m.t === "room" || m.t === "error")); y.close();
});
test("1 against 1: a win counts when both say so", async () => {
  const a = await socket(A), b = await socket(B); a.tell({ t: "host", mode: "versus", me: {} }); await nap(); b.tell({ t: "join", code: a.got.find((m) => m.t === "room").code, me: {} }); await nap(); a.tell({ t: "match", seed: 1 }); await nap(); a.tell({ t: "result", seed: 1, win: 1 }); b.tell({ t: "result", seed: 1, win: -1 }); await nap(); ok(!a.got.some((m) => m.t === "progress"), "too short");
  a.tell({ t: "match", seed: 2 }); await nap(); ahead += 6e4; a.tell({ t: "result", seed: 2, win: 1 }); b.tell({ t: "result", seed: 2, win: 1 }); await nap(); ok(!a.got.some((m) => m.t === "progress"), "two winners"); a.close(); b.close();
  const c = await socket(A), d = await socket(B); c.tell({ t: "host", mode: "versus", me: {} }); await nap(); d.tell({ t: "join", code: c.got.find((m) => m.t === "room").code, me: {} }); await nap(); c.tell({ t: "match", seed: 3 }); await nap(); ahead += 6e4; c.tell({ t: "result", seed: 3, win: 1 }); d.tell({ t: "result", seed: 3, win: -1 }); await nap(); equal(c.got.find((m) => m.t === "progress")?.p.duel.wins, 1); equal((await B.wreck("me")).data.profile.p.duel.played, 1); c.close(); d.close();
});
