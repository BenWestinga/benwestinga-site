// Local server for Wreck & Roll: accounts, progress, saves, best players and rooms for two players. No dependencies.
// It only passes messages between two browsers; the game itself runs in the browser of the player who made the room.
// Everything is saved outside the repository, in WRECK_DATA (default: a folder in your home directory).
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { copyFile, mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { ACHIEVEMENTS, BOARDS, fresh, report, settle, mayUnlock, levelOf, ownedBy, styleOf, trophiesOf, pointsOf } from "../games/wreck-and-roll/progress.js";
import { cleanStyle } from "../games/wreck-and-roll/cosmetics.js";
import { nightLength } from "../games/wreck-and-roll/data.js";

const PREFIX = "/api/wreck/";
const DAY = 86400000;
const MAX_ACCOUNTS = 5000, MAX_BODY = 64 * 1024, MAX_SAVE = 600 * 1024, MAX_RUNS = 12, MAX_ART = 24 * 1024, MAX_MESSAGE = 1024 * 1024, MAX_ROOMS = 200, MAX_SOCKETS = 500;
const slowHash = promisify(scrypt);
const sha = (text) => createHash("sha256").update(text).digest("hex");
class Problem extends Error { constructor(status, text) { super(text); this.status = status; } }

/* ---------- What a player may send ---------- */
const cleanName = (name) => {
  const n = String(name ?? "").normalize("NFC").trim().replace(/ +/g, " ");
  if (!/^[\p{L}\p{N}][\p{L}\p{N} _-]{1,15}$/u.test(n)) throw new Problem(400, "Use 2 to 16 letters or numbers for your name");
  return n;
};
function cleanArt(art) { // only a small PNG picture of exactly the size of the drawing board
  if (!art) return "";
  if (typeof art !== "string" || art.length > MAX_ART || !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(art)) throw new Problem(400, "That flag is not a valid drawing");
  const png = Buffer.from(art.slice(22), "base64");
  if (png.length < 33 || png.toString("latin1", 0, 8) !== "\x89PNG\r\n\x1a\n" || png.toString("latin1", 12, 16) !== "IHDR" || png.readUInt32BE(16) !== 96 || png.readUInt32BE(20) !== 64) throw new Problem(400, "That flag is not a valid drawing");
  return art;
}
const cleanLook = (look) => Object.fromEntries(["skin", "hair", "hairColor", "face", "hat", "shirt", "pants"].map((k) => [k, Number.isInteger(look?.[k]) && look[k] >= 0 && look[k] < 32 ? look[k] : 0]));
const cleanFlag = (flag) => ({ name: String(flag?.name ?? "").replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 16), art: cleanArt(flag?.art) });
const SECTIONS = ["stats", "campaign", "duel", "achievements", "blueprints", "trophies"]; // parts of a public profile that you may hide
const LIMITS = { chapters: 10, campaigns: 1, seaBosses: 8, quests: 13, secrets: 14, places: 45, hiddenPlaces: 6, zones: 6, parts: 9, beacons: 7, relics: 4, doors: 4, blueprints: 44, nights: 1000 };
// The game runs in the browser of the player, so a report can be a lie. This refuses everything that cannot happen in the time that really passed.
// Only looks at what this player did: what was there before they came on board (run.base) does not count.
function checkReport(r, run, now) {
  const no = () => { throw new Problem(400, "This game does not add up"); }, whole = (n, max) => Number.isFinite(n) && n >= 0 && n <= max;
  if (r.mode !== run.mode || !whole(r.time, 1e7) || !whole(r.nights, 1000) || !whole(r.lvl, 300) || !r.tally || typeof r.tally !== "object") no();
  const { base } = run, time = Math.max(0, r.time - base.time), nights = Math.max(0, r.nights - base.nights); if (time > (now - run.at) / 1000 * 1.06 + 45) no();
  let least = 0; for (let n = 1; n <= nights; n++) least += r.mode === "campaign" ? 32 : nightLength(n);
  const tally = {}, keys = Object.keys(r.tally); if (time < least * .97 - 45 || keys.length > 160) no();
  for (const k of keys) { if (!Number.isFinite(r.tally[k])) no(); const v = Math.max(0, r.tally[k] - (base.tally[k] || 0)); if (!/^[a-zA-Z]{2,16}(\.[a-zA-Z]{2,16})?$/.test(k) || k.startsWith("coop.") && !run.coop || !whole(v, Math.min(LIMITS[k] ?? 1e7, 150 + time * (k === "sailed" ? 16 : k === "crafted" || k === "crits" ? 40 : 5)))) no(); tally[k] = Math.floor(v); }
  if ((tally.nights || 0) > nights + 1 || (tally.campaigns || 0) && (time + base.time < 600 || (tally.chapters || 0) + (base.tally.chapters || 0) !== 10)) no();
  if (r.mode !== "campaign") for (const k of ["chapters", "campaigns", "seaBosses", "quests", "secrets", "places", "parts", "chests"]) if (tally[k]) no();
  return { mode: r.mode, time, nights, lvl: Math.floor(r.lvl), duck: r.duck === true && tally.secrets > 0, tally };
}

export async function createWreckServer({ dir = process.env.WRECK_DATA || join(homedir(), "wreck-and-roll-data") } = {}) {
  await mkdir(dir, { recursive: true });
  const file = join(dir, "accounts.json");
  let db = { v: 2, accounts: {}, tokens: {} };
  try { db = JSON.parse(await readFile(file, "utf8")); } catch (error) {
    if (error.code !== "ENOENT") throw new Error(`${file} cannot be read. Nothing was changed. ${error.message}`); // never start over on top of a damaged file
  }
  // Older files: first a copy that is never touched again, then the new parts are added. Nothing is thrown away.
  if (!db.v) {
    const copy = `${file}.v1`; await stat(copy).catch(() => copyFile(file, copy));
    for (const a of Object.values(db.accounts)) if (!a.p) { a.p = fresh(); a.p.best.endless = a.best?.nights || 0; a.p.best.endlessAt = a.since || Date.now(); a.p.total.kills = a.best?.kills || 0; settle(a.p); }
    db.v = 2;
  }
  for (const a of Object.values(db.accounts)) { a.p = { ...fresh(), ...a.p }; a.runs ||= {}; }
  const saves = join(dir, "saves"); await mkdir(saves, { recursive: true });
  const saveFile = (id, slot) => join(saves, `${sha(id).slice(0, 40)}.${slot}.json`);
  // Writes one at a time, to a new file first, so a crash never leaves half a file.
  let saving = Promise.resolve(), dirty = false;
  function save() {
    if (dirty) return saving;
    dirty = true;
    return saving = saving.catch(() => {}).then(async () => { dirty = false; await writeFile(`${file}.new`, JSON.stringify(db)); await rename(`${file}.new`, file); });
  }

  const tries = new Map();
  function limit(ip, what, max, ms) {
    const key = `${what} ${ip}`, now = Date.now(), t = tries.get(key);
    if (tries.size > 5000) for (const [k, v] of tries) if (v.until < now) tries.delete(k);
    if (!t || t.until < now) tries.set(key, { n: 1, until: now + ms });
    else if (++t.n > max) throw new Problem(429, "Too many tries. Wait a minute.");
  }
  // For yourself: everything. For others: only what you chose to show, and never anything about signing in.
  const profileOf = (a) => ({ name: a.name, look: a.look, flag: a.flag, p: a.p, hide: a.hide || [], since: a.since });
  const face = (a) => { const s = styleOf(a.p); return { name: a.name, look: a.look, style: s, lvl: levelOf(a.p).lvl }; };
  function publicOf(a) {
    const p = a.p, show = (k) => !(a.hide || []).includes(k), out = { ...face(a), flag: a.flag, since: a.since, points: pointsOf(p) };
    if (show("stats")) out.stats = { ...Object.fromEntries(["nights", "kills", "bosses", "crafted", "placed", "sailed", "caught", "harvested"].map((k) => [k, p.total[k] || 0])), time: p.best.time, endless: p.best.endless, lvl: p.best.lvl };
    if (show("campaign")) out.campaign = { score: p.best.campaign, chapters: p.best.chapters, finished: p.total.campaigns || 0 };
    if (show("duel")) out.duel = { played: p.duel.played, wins: p.duel.wins, streak: p.duel.topStreak };
    if (show("achievements")) { out.achievements = Object.keys(p.ach).length; out.shown = p.shown.filter((id) => p.ach[id]).map((id) => [id, p.ach[id]]); }
    if (show("blueprints")) out.blueprints = Object.keys(p.bps);
    if (show("trophies")) out.trophies = trophiesOf(p);
    return out;
  }
  const friendOf = (id) => { const c = [...sockets].find((o) => o.account === id && o.room && o.room.mode !== "versus"), other = c?.room.seats[1 - c.seat]; return other && other.account !== id ? db.accounts[other.account] : null; }; // who you are playing with right now
  const accountOf = (token) => { const t = typeof token === "string" && /^[a-f0-9]{64}$/.test(token) && db.tokens[sha(token)]; return t && t.until > Date.now() && Object.hasOwn(db.accounts, t.id) ? t.id : null; };
  // The best 100, made again at most every few seconds.
  const boards = new Map();
  function board(id) {
    const old = boards.get(id); if (old && Date.now() - old.made < 4000) return old;
    const b = BOARDS[id], list = Object.entries(db.accounts).map(([key, a]) => ({ key, a, value: b.value(a.p), at: b.at(a.p) })).filter((e) => e.value > 0).sort((x, y) => y.value - x.value || x.at - y.at), made = { made: Date.now(), list }; boards.set(id, made); return made;
  }
  function whoIs(request) {
    const token = /^Bearer ([a-f0-9]{64})$/.exec(request.headers.authorization || "")?.[1], t = token && db.tokens[sha(token)];
    if (!t || t.until < Date.now() || !db.accounts[t.id]) throw new Problem(401, "Sign in first");
    return [db.accounts[t.id], sha(token), t.id];
  }
  async function newToken(id) {
    const token = randomBytes(32).toString("hex"), mine = Object.entries(db.tokens).filter(([, t]) => t.id === id).sort((a, b) => a[1].until - b[1].until);
    for (const [k, t] of Object.entries(db.tokens)) if (t.until < Date.now()) delete db.tokens[k];
    while (mine.length >= 5) delete db.tokens[mine.shift()[0]];
    db.tokens[sha(token)] = { id, until: Date.now() + 90 * DAY };
    await save();
    return token;
  }
  const hashPass = async (pass, salt) => (await slowHash(pass, salt, 32)).toString("hex");
  const checkPass = (pass) => { if (typeof pass !== "string" || pass.length < 6 || pass.length > 100) throw new Problem(400, "Use a password of at least 6 characters"); return pass; };
  const NOBODY = { salt: randomBytes(16).toString("hex"), hash: "00".repeat(32) };

  const ROUTES = {
    "GET status": () => ({ ok: true }),
    "GET board"(body, request, ip, query) {
      limit(ip, "read", 240, 60000);
      const id = query.get("name"); if (!Object.hasOwn(BOARDS, id || "") || BOARDS[id].soon) throw new Problem(404, "This list does not exist yet");
      const { list } = board(id), key = accountOf(/^Bearer (.+)$/.exec(request.headers.authorization || "")?.[1]), row = (e, i) => ({ place: i + 1, value: e.value, ...face(e.a) }), mine = key ? list.findIndex((e) => e.key === key) : -1;
      return { rows: list.slice(0, 100).map(row), players: list.length, me: mine >= 0 ? row(list[mine], mine) : null };
    },
    "GET player"(body, request, ip, query) {
      limit(ip, "read", 240, 60000);
      const id = String(query.get("name") || "").normalize("NFC").trim().toLowerCase(); if (!Object.hasOwn(db.accounts, id)) throw new Problem(404, "There is no player with this name");
      return { player: publicOf(db.accounts[id]) };
    },
    // What you wear, and what others see of you.
    async "POST style"(body, request, ip) {
      limit(ip, "save", 60, 60000); const [a] = whoIs(request);
      a.p.style = cleanStyle(body.style, ownedBy(a.p)); if (Array.isArray(body.shown)) a.p.shown = [...new Set(body.shown.filter((x) => typeof x === "string" && Object.hasOwn(ACHIEVEMENTS, x) && a.p.ach[x]))].slice(0, 6); if (Array.isArray(body.hide)) a.hide = SECTIONS.filter((k) => body.hide.includes(k));
      await save(); return { profile: profileOf(a) };
    },
    // A game starts. with: the number of the game of the friend you join; what happened there before you came does not count for you.
    async "POST run"(body, request, ip) {
      limit(ip, "run", 30, 60000); const [a, , id] = whoIs(request); if (!["endless", "campaign", "tournament"].includes(body.mode)) throw new Problem(400, "Unknown game");
      const now = Date.now(), friend = friendOf(id), theirs = friend && typeof body.with === "string" && Object.hasOwn(friend.runs, body.with) ? friend.runs[body.with] : null;
      const base = theirs?.mode === body.mode ? { time: theirs.time + theirs.base.time, nights: theirs.nights || 0, tally: Object.fromEntries(Object.entries(theirs.tally).map(([k, v]) => [k, v + (theirs.base.tally[k] || 0)])) } : { time: 0, nights: 0, tally: {} };
      const run = randomBytes(8).toString("hex"); a.runs[run] = { mode: body.mode, coop: !!friend, at: now, last: now, time: 0, tally: {}, base }; a.p.games++;
      for (const mode of ["endless", "campaign", "tournament"]) { const old = Object.keys(a.runs).filter((k) => a.runs[k].mode === mode).sort((x, y) => a.runs[x].last - a.runs[y].last); while (old.length > MAX_RUNS) delete a.runs[old.shift()]; }
      await save(); return { run };
    },
    async "POST report"(body, request, ip) {
      limit(ip, "report", 60, 60000); const [a, , id] = whoIs(request), run = typeof body.run === "string" && Object.hasOwn(a.runs, body.run) ? a.runs[body.run] : null; if (!run) throw new Problem(410, "This game is not known here");
      if (friendOf(id)) run.coop = true;
      const now = Date.now(), r = checkReport(body, run, now), got = [], news = report(a.p, run, r, now); run.last = now; run.nights = Math.max(run.nights || 0, body.nights);
      if (Array.isArray(body.bps)) for (const id of body.bps.slice(0, 60)) if (typeof id === "string" && !a.p.bps[id] && mayUnlock(a.p, r, id)) { a.p.bps[id] = now; got.push(id); }
      const more = got.length ? settle(a.p, now) : { ach: [], bps: [] }; await save();
      return { news: { ach: [...news.ach, ...more.ach], bps: [...news.bps, ...more.bps] }, p: a.p };
    },
    // Saved campaigns. auto: where you stopped, checkpoint: the last beacon.
    async "GET slot"(body, request, ip, query) {
      limit(ip, "slot", 60, 60000); const [, , id] = whoIs(request), slot = query.get("name"); if (!["auto", "checkpoint"].includes(slot)) throw new Problem(404, "Not found");
      try { return { data: JSON.parse(await readFile(saveFile(id, slot), "utf8")) }; } catch { return { data: null }; }
    },
    async "POST slot"(body, request, ip) {
      limit(ip, "slot", 60, 60000); const [, , id] = whoIs(request); if (!["auto", "checkpoint"].includes(body.name)) throw new Problem(404, "Not found");
      const file = saveFile(id, body.name);
      if (!body.data || typeof body.data.state !== "string" || typeof body.data.at !== "number") throw new Problem(400, "Not a saved game");
      const old = `${file}.${randomBytes(3).toString("hex")}`; await writeFile(old, JSON.stringify({ state: body.data.state, at: body.data.at, info: String(body.data.info || "").slice(0, 120) })); await rename(old, file); return { ok: true };
    },
    "GET me": (body, request) => ({ profile: profileOf(whoIs(request)[0]) }),
    async "POST signup"(body, request, ip) {
      limit(ip, "signup", 6, 600000);
      const name = cleanName(body.name), pass = checkPass(body.pass), id = name.toLowerCase(), look = cleanLook(body.look), flag = cleanFlag(body.flag);
      if (Object.keys(db.accounts).length >= MAX_ACCOUNTS) throw new Problem(503, "No room for more accounts");
      const salt = randomBytes(16).toString("hex"), hash = await hashPass(pass, salt);
      if (Object.hasOwn(db.accounts, id)) throw new Problem(409, "This name is taken");
      db.accounts[id] = { name, salt, hash, look, flag, p: fresh(), runs: {}, since: Date.now() };
      return { token: await newToken(id), profile: profileOf(db.accounts[id]) };
    },
    async "POST login"(body, request, ip) {
      limit(ip, "login", 10, 60000);
      const id = String(body.name ?? "").normalize("NFC").trim().toLowerCase(), a = Object.hasOwn(db.accounts, id) ? db.accounts[id] : null;
      const hash = await hashPass(String(body.pass ?? "").slice(0, 100), (a || NOBODY).salt); // as slow for a name that does not exist
      if (!timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from((a || NOBODY).hash, "hex")) || !a) throw new Problem(401, "Wrong name or password");
      return { token: await newToken(id), profile: profileOf(a) };
    },
    async "POST logout"(body, request) { delete db.tokens[whoIs(request)[1]]; await save(); return { ok: true }; },
    async "POST save"(body, request, ip) {
      limit(ip, "save", 60, 60000);
      const [a] = whoIs(request), look = cleanLook(body.look), flag = cleanFlag(body.flag);
      Object.assign(a, { look, flag }); await save();
      return { profile: profileOf(a) };
    },
  };
  async function readBody(request, most) {
    if (!/^application\/json/.test(request.headers["content-type"] || "")) throw new Problem(415, "Send JSON");
    const parts = []; let size = 0;
    for await (const part of request) { if ((size += part.length) > most) throw new Problem(413, "Too big"); parts.push(part); }
    try { const body = JSON.parse(Buffer.concat(parts).toString("utf8")); if (body && typeof body === "object") return body; } catch { /* below */ }
    throw new Problem(400, "Not valid JSON");
  }
  // Returns false when the address is not for this server.
  async function handle(request, response) {
    const { pathname: path, searchParams } = new URL(request.url, "http://x");
    if (!path.startsWith(PREFIX)) return false;
    const send = (status, data) => { response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }); response.end(JSON.stringify(data)); };
    try {
      const route = `${request.method} ${path.slice(PREFIX.length)}`;
      if (!Object.hasOwn(ROUTES, route)) throw new Problem(404, "Not found");
      send(200, await ROUTES[route](request.method === "POST" ? await readBody(request, route === "POST slot" ? MAX_SAVE : MAX_BODY) : {}, request, request.socket.remoteAddress, searchParams));
    } catch (error) {
      if (!(error instanceof Problem)) console.error(error);
      if (!response.headersSent) send(error.status || 500, { error: error instanceof Problem ? error.message : "Something went wrong" });
    }
    return true;
  }

  /* ---------- Rooms ---------- */
  // Control messages are JSON with a "t". Messages that start with ">" (must arrive) or "~" (may be skipped) go straight to the other player.
  const rooms = new Map(), sockets = new Set();
  const LETTERS = "ABCDEFGHJKLMNPRSTUVWXYZ";
  function newCode() { for (;;) { const code = [...randomBytes(4)].map((b) => LETTERS[b % LETTERS.length]).join(""); if (!rooms.has(code)) return code; } }
  const person = (me, c) => { if (!c.account) return { ...guest(me), guest: 1 }; const a = db.accounts[c.account]; return { ...face(a), ...guest(me), account: a.name, name: a.name }; };
  const guest = (me) => ({ name: String(me?.name ?? "").replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 16) || "Guest", look: cleanLook(me?.look), flag: cleanFlag(me?.flag) });
  const other = (c) => c.room?.seats[1 - c.seat]?.socket;
  function sit(c, room, seat, me) {
    room.seats[seat] = { key: randomBytes(16).toString("hex"), me, socket: c, account: c.account }; c.room = room; c.seat = seat;
    c.tell({ t: "room", code: room.code, mode: room.mode, seat, key: room.seats[seat].key, peer: room.seats[1 - seat]?.me || null });
  }
  /* ---------- 1 against 1: a result only counts when both players agree, or when one runs away ---------- */
  const MIN_MATCH = 30000, PER_DAY = 10, pairs = new Map();
  async function decide(room, winner) { // winner: seat 0 or 1, or -1 for a draw
    const match = room.match; if (!match || match.done) return; match.done = true;
    const ids = match.ids, [a, b] = ids.map((id) => db.accounts[id]); if (!a || !b || ids[0] === ids[1] || Date.now() - match.at < MIN_MATCH) return;
    const pair = `${[...ids].sort()} ${new Date().toISOString().slice(0, 10)}`; pairs.set(pair, (pairs.get(pair) || 0) + 1); if (pairs.size > 5000) pairs.clear(); if (pairs.get(pair) > PER_DAY) return; // the same two players cannot collect wins all day
    [a, b].forEach((x, i) => { const d = x.p.duel; d.played++; if (winner === i) { d.wins++; d.winsAt = Date.now(); d.streak++; d.topStreak = Math.max(d.topStreak, d.streak); } else if (winner >= 0) d.streak = 0; const news = settle(x.p); for (const c of sockets) if (c.account === ids[i]) c.tell({ t: "progress", news, p: x.p }); });
    await save();
  }
  const TALK = {
    match(c, m) { const r = c.room; if (r?.mode === "versus" && c.seat === 0 && r.seats.every((s) => s?.account) && Number.isInteger(m.seed)) r.match = { seed: m.seed, at: Date.now(), claims: [null, null], ids: r.seats.map((s) => s.account) }; },
    result(c, m) {
      const match = c.room?.match; if (!match || match.done || m.seed !== match.seed || ![1, 0, -1].includes(m.win) || match.claims[c.seat] !== null) return;
      match.claims[c.seat] = m.win; match.since ||= Date.now(); const [x, y] = match.claims; if (x !== null && y !== null) { if (x + y === 0) return decide(c.room, x === 0 ? -1 : x === 1 ? 0 : 1); match.done = true; }
    },
    host(c, m) {
      if (c.room) return; const me = person(m.me, c);
      if (rooms.size >= MAX_ROOMS) return c.tell({ t: "error", text: "The server is full" });
      const room = { code: newCode(), mode: m.mode === "versus" ? "versus" : "coop", seats: [null, null], empty: 0 };
      rooms.set(room.code, room); sit(c, room, 0, me);
    },
    join(c, m) {
      if (c.room) return;
      if (++c.guesses > 10) return c.end();
      const room = rooms.get(String(m.code ?? "").toUpperCase());
      if (!room || !room.seats[0]?.socket) return c.tell({ t: "error", text: "There is no game with this code" });
      if (room.seats[1]) return c.tell({ t: "error", text: "This game already has two players" });
      const me = person(m.me, c); sit(c, room, 1, me); other(c)?.tell({ t: "peer", me });
    },
    back(c, m) { // the connection was lost for a moment
      const room = rooms.get(m.code), seat = m.seat === 1 ? 1 : 0, mine = room?.seats[seat];
      if (!mine || typeof m.key !== "string" || m.key !== mine.key) return c.tell({ t: "closed" });
      if (mine.socket && mine.socket !== c) { mine.socket.room = null; mine.socket.end(); }
      mine.socket = c; mine.away = 0; c.room = room; c.seat = seat; c.account = mine.account;
      c.tell({ t: "back", peer: !!other(c) }); other(c)?.tell({ t: "here" });
    },
    hello(c, m) { c.account = accountOf(m.token); },
    leave(c) { leave(c, true); leaveCup(c); },
    // A tournament: up to eight players. The first one waits at most 45 seconds; the browsers fill the empty places with bots.
    cup(c, m) {
      if (c.room || c.cup) return; const me = person(m.me, c);
      if (!waitingCup) { cups.add(waitingCup = { seats: [], people: [], at: Date.now() + 45000, begun: false }); }
      const q = waitingCup; q.seats.push(c); q.people.push(me); c.cup = q; if (q.seats.length === 8) q.at = Math.min(q.at, Date.now() + 5000); tellCup(q);
    },
    cupgo(c) { const q = c.cup; if (q && !q.begun && q.seats[0] === c) startCup(q); },
    cupv(c, m) { toCup(c, { t: "cupv", hp: Math.max(0, Math.min(1, Number(m.hp) || 0)), night: Math.max(0, Math.min(999, Number(m.night) || 0)), over: m.over === true }); },
    cupsend(c, m) { const now = Date.now(); if (!Number.isInteger(m.to) || m.to < 0 || m.to > 7 || typeof m.mob !== "string" || !/^[a-zA-Z]{2,20}$/.test(m.mob) || now - (c.sent || 0) < 1500) return; c.sent = now; toCup(c, { t: "cupsend", to: m.to, mob: m.mob }); },
  };
  let waitingCup = null; const cups = new Set();
  const tellCup = (q) => q.seats.forEach((c, i) => c?.tell({ t: "cup", people: q.people, seat: i, secs: Math.max(0, Math.ceil((q.at - Date.now()) / 1000)) }));
  function startCup(q) { q.begun = true; if (waitingCup === q) waitingCup = null; const seed = randomBytes(4).readUInt32BE() >>> 1; q.seats.forEach((c, i) => c?.tell({ t: "cupstart", people: q.people, seat: i, seed })); }
  function toCup(c, m) { const q = c.cup; if (!q?.begun) return; const seat = q.seats.indexOf(c); for (const o of q.seats) if (o && o !== c) o.tell({ ...m, ...(m.t === "cupsend" ? { from: seat } : { seat }) }); }
  function leaveCup(c) {
    const q = c.cup; if (!q) return; c.cup = null; const i = q.seats.indexOf(c); if (i < 0) return;
    if (q.begun) { q.seats[i] = null; for (const o of q.seats) o?.tell({ t: "cupleft", seat: i }); } else { q.seats.splice(i, 1); q.people.splice(i, 1); tellCup(q); }
    if (!q.seats.some(Boolean)) { cups.delete(q); if (waitingCup === q) waitingCup = null; }
  }
  function leave(c, forGood) {
    const room = c.room; if (!room) return;
    c.room = null;
    const seat = room.seats[c.seat]; if (seat?.socket !== c) return;
    const friend = room.seats[1 - c.seat]?.socket; seat.away = Date.now();
    if (forGood && room.match && !room.match.done && room.match.claims.every((x) => x === null) && friend) decide(room, 1 - c.seat);
    if (forGood) room.seats[c.seat] = null; else seat.socket = null;
    friend?.tell({ t: forGood ? "left" : "gone" });
    if (forGood && !friend || forGood && c.seat === 0 && !room.seats[1]) rooms.delete(room.code);
  }

  function upgrade(request, socket) {
    const key = request.headers["sec-websocket-key"], origin = request.headers.origin;
    const refuse = (text) => { socket.end(`HTTP/1.1 ${text}\r\nConnection: close\r\n\r\n`); };
    socket.on("error", () => socket.destroy());
    if (new URL(request.url, "http://x").pathname !== `${PREFIX}ws` || !key) return refuse("404 Not Found");
    let same = false; try { same = new URL(origin).host === request.headers.host; } catch { /* no origin */ }
    if (!same) return refuse("403 Forbidden"); // only pages of this site
    if (sockets.size >= MAX_SOCKETS) return refuse("503 Service Unavailable");
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash("sha1").update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest("base64")}\r\n\r\n`);
    socket.setNoDelay(true); socket.setTimeout(0);
    const c = { room: null, account: null, seat: 0, guesses: 0, seen: Date.now(), budget: 300,
      send(data, code = 1) {
        if (socket.destroyed || socket.writableEnded) return;
        const n = data.length, head = n < 126 ? Buffer.from([128 | code, n]) : n < 65536 ? Buffer.from([128 | code, 126, n >> 8, n & 255]) : Buffer.concat([Buffer.from([128 | code, 127, 0, 0, 0, 0]), Buffer.from([n >>> 24, n >> 16 & 255, n >> 8 & 255, n & 255])]);
        socket.cork(); socket.write(head); socket.write(data); socket.uncork();
      },
      tell(m) { c.send(Buffer.from(JSON.stringify(m))); },
      end() { c.send(Buffer.from([3, 232]), 8); socket.end(); },
      get waiting() { return socket.writableLength; }, ping() { c.send(Buffer.alloc(0), 9); }, kill() { socket.destroy(); } };
    sockets.add(c);
    let left = Buffer.alloc(0), parts = [], size = 0;
    function message(data) {
      if (--c.budget < 0) return c.kill(); // far more messages than the game ever sends
      const first = data[0];
      if (first === 62 || first === 126) { const to = other(c); if (to && !(first === 126 && to.waiting > 65536)) { if (to.waiting > 8 * MAX_MESSAGE) return to.kill(); to.send(data); } return; }
      let m; try { m = JSON.parse(data.toString("utf8")); } catch { return c.kill(); }
      if (m && Object.hasOwn(TALK, m.t)) try { TALK[m.t](c, m); } catch (error) { c.tell({ t: "error", text: error instanceof Problem ? error.message : "Something went wrong" }); }
    }
    socket.on("data", (chunk) => {
      c.seen = Date.now(); left = left.length ? Buffer.concat([left, chunk]) : chunk;
      while (left.length >= 2) {
        const fin = left[0] & 128, code = left[0] & 15; let n = left[1] & 127, at = 2;
        if (!(left[1] & 128) || left[0] & 112) return c.kill();
        if (n === 126) { if (left.length < 4) return; n = left.readUInt16BE(2); at = 4; } else if (n === 127) { if (left.length < 10) return; n = Number(left.readBigUInt64BE(2)); at = 10; }
        if (n > MAX_MESSAGE || size + n > MAX_MESSAGE) return c.kill();
        if (left.length < at + 4 + n) return;
        const mask = left.subarray(at, at + 4), data = Buffer.from(left.subarray(at + 4, at + 4 + n)); left = left.subarray(at + 4 + n);
        for (let i = 0; i < n; i++) data[i] ^= mask[i & 3];
        if (code === 8) return c.end();
        if (code === 9) { c.send(data, 10); continue; }
        if (code === 10) continue;
        if (code === 0 ? !parts.length : parts.length) return c.kill();
        parts.push(data); size += n;
        if (fin) { const whole = parts.length > 1 ? Buffer.concat(parts) : data; parts = []; size = 0; if (whole.length) message(whole); }
        if (socket.destroyed) return;
      }
    });
    socket.on("close", () => { sockets.delete(c); leave(c, false); leaveCup(c); });
  }
  const pulse = setInterval(() => {
    const now = Date.now();
    for (const c of sockets) { if (now - c.seen > 12000) c.kill(); else c.ping(); }
    for (const room of rooms.values()) { // someone who lost says nothing, or a player who does not come back
      const match = room.match; if (!match || match.done) continue; const [x, y] = match.claims;
      if (match.since && now - match.since > 20000) { if (x === -1) decide(room, 1); else if (y === -1) decide(room, 0); else if (now - match.since > 120000) match.done = true; }
      else if (!match.since) { const gone = room.seats.findIndex((s) => s && !s.socket && s.away && now - s.away > 45000); if (gone >= 0 && room.seats[1 - gone]?.socket) decide(room, 1 - gone); }
    }
    for (const [code, room] of rooms) { // empty rooms stay for a minute, so both players can come back
      if (room.seats.some((s) => s?.socket)) room.empty = 0; else if (!room.empty) room.empty = now; else if (now - room.empty > 60000) rooms.delete(code);
    }
  }, 4000);
  const cupClock = setInterval(() => { if (waitingCup) { if (Date.now() >= waitingCup.at) startCup(waitingCup); else tellCup(waitingCup); } }, 1000); cupClock.unref();
  const refill = setInterval(() => { for (const c of sockets) c.budget = 300; }, 1000);
  pulse.unref(); refill.unref();
  return { handle, upgrade, dir, info: () => ({ rooms: rooms.size, sockets: sockets.size }), async stop() { clearInterval(pulse); clearInterval(refill); clearInterval(cupClock); for (const c of sockets) c.kill(); await saving.catch(() => {}); } };
}
