// Local server for Wreck & Roll: what players earn, the best players, and rooms for two to eight players. No dependencies.
// Who somebody is and their saved Campaign belong to the account of the website, see accounts/service.mjs.
// It only passes messages between browsers; the game itself runs in the browser of the player who made the room.
import { createHash, randomBytes } from "node:crypto";
import { Problem as SiteProblem } from "./accounts/identity.mjs";
import { ACHIEVEMENTS, BOARDS, fresh, report, settle, mayUnlock, levelOf, ownedBy, styleOf, trophiesOf, pointsOf } from "../games/wreck-and-roll/progress.js";
import { cleanStyle } from "../games/wreck-and-roll/cosmetics.js";
import { nightLength } from "../games/wreck-and-roll/data.js";

const PREFIX = "/api/wreck/", GAME = "wreck-and-roll";
const MAX_RUNS = 12, MAX_ART = 24 * 1024, MAX_MESSAGE = 1024 * 1024, MAX_ROOMS = 200, MAX_SOCKETS = 500;
const CODES = { 400: "invalid_request", 404: "not_found", 410: "unknown_run" };
class Problem extends SiteProblem { constructor(status, text) { super(status, CODES[status] || "failed", text); } }

/* ---------- What a player may send ---------- */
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

function before(x) {
  const n = (v) => Number.isFinite(v) && v >= 0 && v <= 1e9 ? v : 0, tally = {};
  for (const [k, v] of Object.entries(x?.tally && typeof x.tally === "object" ? x.tally : {}).slice(0, 160)) if (/^[a-zA-Z]{2,16}(\.[a-zA-Z]{2,16})?$/.test(k)) tally[k] = n(v);
  return { time: n(x?.time), nights: n(x?.nights), tally };
}

export function createWreckServer({ accounts }) {
  const records = accounts.records(GAME), sockets = new Set(), boards = new Map();
  // Everything this game knows about one account. A new account starts empty.
  const whole = (id, name, data) => ({ look: cleanLook(), flag: { name: name.slice(0, 14), art: "" }, hide: [], runs: {}, known: [], listed: false, ...data, p: { ...fresh(), ...data?.p }, id, name });
  const load = (who) => whole(who.id, who.username, records.get(who.id));
  const keep = ({ id, name, since, ...data }) => { records.put(id, data); };
  // For yourself: everything. For others: only when you want to be seen, only what you chose to show, and never anything about signing in.
  const profileOf = (a) => ({ name: a.name, look: a.look, flag: a.flag, p: a.p, hide: a.hide, known: a.known, listed: a.listed });
  const face = (a) => ({ name: a.name, look: a.look, style: styleOf(a.p), lvl: levelOf(a.p).lvl });
  function publicOf(a) {
    const p = a.p, show = (k) => !a.hide.includes(k), out = { ...face(a), flag: a.flag, points: pointsOf(p) };
    if (show("stats")) out.stats = { ...Object.fromEntries(["nights", "kills", "bosses", "crafted", "placed", "sailed", "caught", "harvested"].map((k) => [k, p.total[k] || 0])), time: p.best.time, endless: p.best.endless, lvl: p.best.lvl };
    if (show("campaign")) out.campaign = { score: p.best.campaign, chapters: p.best.chapters, finished: p.total.campaigns || 0 };
    if (show("duel")) out.duel = { played: p.duel.played, wins: p.duel.wins, streak: p.duel.topStreak };
    if (show("achievements")) { out.achievements = Object.keys(p.ach).length; out.shown = p.shown.filter((id) => p.ach[id]).map((id) => [id, p.ach[id]]); }
    if (show("blueprints")) out.blueprints = Object.keys(p.bps);
    if (show("trophies")) out.trophies = trophiesOf(p);
    return out;
  }
  const friendOf = (id) => { const c = [...sockets].find((o) => o.account?.id === id && o.room && o.room.mode !== "versus"), other = c?.room.seats[1 - c.seat]; return other?.account && other.account.id !== id ? load(other.account) : null; }; // who you are playing with right now
  // The best 100 of everybody who wants to be on the list, made again at most every few seconds.
  function board(id) {
    const old = boards.get(id); if (old && Date.now() - old.made < 4000) return old;
    const b = BOARDS[id], list = records.all().filter((r) => r.data.listed).map((r) => { const a = whole(r.id, r.name, r.data); return { a, value: b.value(a.p), at: b.at(a.p) }; }).filter((e) => e.value > 0).sort((x, y) => y.value - x.value || x.at - y.at), made = { made: Date.now(), list }; boards.set(id, made); return made;
  }
  const often = (who, ip) => accounts.limit("other", who ? who.id : ip);

  const handle = accounts.router(PREFIX, {
    "GET status": { auth: "none", run: () => ({ ok: true }) },
    "GET board": { auth: "maybe", run({ who, ip, query }) {
      often(who, ip); const id = query.get("name"); if (!Object.hasOwn(BOARDS, id || "") || BOARDS[id].soon) throw new Problem(404, "This list does not exist yet");
      const { list } = board(id), row = (e, i) => ({ place: i + 1, value: e.value, ...face(e.a) }), mine = who ? list.findIndex((e) => e.a.id === who.id) : -1;
      return { rows: list.slice(0, 100).map(row), players: list.length, me: mine >= 0 ? row(list[mine], mine) : null, listed: who ? load(who).listed : null };
    } },
    "GET player": { auth: "maybe", run({ who, ip, query }) {
      often(who, ip); const r = records.byName(query.get("name") || ""); if (!r || !r.data.listed && r.id !== who?.id) throw new Problem(404, "This player keeps their profile private");
      return { player: { ...publicOf(whole(r.id, r.name, r.data)), since: r.since } };
    } },
    "GET me": { auth: "member", run: ({ who }) => ({ profile: profileOf(load(who)) }) },
    // Your character and flag, what you wear, what others see of you, and what you have already seen in the Atlas.
    "POST save": { auth: "member", keys: ["look?", "flag?", "style?", "shown?", "hide?", "listed?", "known?"], max: 64 * 1024, run({ who, body }) {
      often(who); const a = load(who);
      if (body.look) a.look = cleanLook(body.look); if (body.flag) a.flag = cleanFlag(body.flag);
      if (body.style) a.p.style = cleanStyle(body.style, ownedBy(a.p)); if (Array.isArray(body.shown)) a.p.shown = [...new Set(body.shown.filter((x) => typeof x === "string" && Object.hasOwn(ACHIEVEMENTS, x) && a.p.ach[x]))].slice(0, 6);
      if (Array.isArray(body.hide)) a.hide = SECTIONS.filter((k) => body.hide.includes(k)); if (typeof body.listed === "boolean") a.listed = body.listed;
      if (Array.isArray(body.known)) a.known = [...new Set([...a.known, ...body.known.filter((x) => typeof x === "string" && /^[A-Za-z0-9:]{2,40}$/.test(x))])].slice(0, 800);
      keep(a); boards.clear(); return { profile: profileOf(a) };
    } },
    // A game starts. with: the number of the game of the friend you join; what happened there before you came does not count for you.
    // from: what is already in a saved game that this account does not know, for example one of a guest. That does not count either.
    "POST run": { auth: "member", keys: ["mode", "with?", "from?"], run({ who, body }) {
      often(who); const a = load(who); if (!["endless", "campaign", "tournament"].includes(body.mode)) throw new Problem(400, "Unknown game");
      const now = Date.now(), friend = friendOf(who.id), theirs = friend && typeof body.with === "string" && Object.hasOwn(friend.runs, body.with) ? friend.runs[body.with] : null;
      const base = theirs?.mode === body.mode ? { time: theirs.time + theirs.base.time, nights: theirs.nights || 0, tally: Object.fromEntries(Object.entries(theirs.tally).map(([k, v]) => [k, v + (theirs.base.tally[k] || 0)])) } : before(body.from);
      const run = randomBytes(8).toString("hex"); a.runs[run] = { mode: body.mode, coop: !!friend, at: now, last: now, time: 0, tally: {}, base }; a.p.games++;
      for (const mode of ["endless", "campaign", "tournament"]) { const old = Object.keys(a.runs).filter((k) => a.runs[k].mode === mode).sort((x, y) => a.runs[x].last - a.runs[y].last); while (old.length > MAX_RUNS) delete a.runs[old.shift()]; }
      keep(a); return { run };
    } },
    "POST report": { auth: "member", keys: ["run", "mode", "nights", "time", "lvl", "duck", "tally", "bps"], max: 64 * 1024, run({ who, body }) {
      often(who); const a = load(who), run = typeof body.run === "string" && Object.hasOwn(a.runs, body.run) ? a.runs[body.run] : null; if (!run) throw new Problem(410, "This game is not known here");
      if (friendOf(who.id)) run.coop = true;
      const now = Date.now(), r = checkReport(body, run, now), got = [], news = report(a.p, run, r, now); run.last = now; run.nights = Math.max(run.nights || 0, body.nights);
      if (Array.isArray(body.bps)) for (const id of body.bps.slice(0, 60)) if (typeof id === "string" && !a.p.bps[id] && mayUnlock(a.p, r, id)) { a.p.bps[id] = now; got.push(id); }
      const more = got.length ? settle(a.p, now) : { ach: [], bps: [] }; keep(a);
      return { news: { ach: [...news.ach, ...more.ach], bps: [...news.bps, ...more.bps] }, p: a.p };
    } },
  });

  /* ---------- Rooms ---------- */
  // Control messages are JSON with a "t". Messages that start with ">" (must arrive) or "~" (may be skipped) go straight to the other player.
  const rooms = new Map();
  const LETTERS = "ABCDEFGHJKLMNPRSTUVWXYZ";
  function newCode() { for (;;) { const code = [...randomBytes(4)].map((b) => LETTERS[b % LETTERS.length]).join(""); if (!rooms.has(code)) return code; } }
  const person = (me, c) => { if (!c.account) return { ...guest(me), guest: 1 }; const a = load(c.account); return { ...face(a), ...guest(me), account: a.name, name: a.name }; };
  const guest = (me) => ({ name: String(me?.name ?? "").replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 16) || "Guest", look: cleanLook(me?.look), flag: cleanFlag(me?.flag) });
  const other = (c) => c.room?.seats[1 - c.seat]?.socket;
  function sit(c, room, seat, me) {
    room.seats[seat] = { key: randomBytes(16).toString("hex"), me, socket: c, account: c.account }; c.room = room; c.seat = seat;
    c.tell({ t: "room", code: room.code, mode: room.mode, seat, key: room.seats[seat].key, peer: room.seats[1 - seat]?.me || null });
  }
  /* ---------- 1 against 1: a result only counts when both players agree, or when one runs away ---------- */
  const MIN_MATCH = 30000, PER_DAY = 10, pairs = new Map();
  function decide(room, winner) { // winner: seat 0 or 1, or -1 for a draw
    const match = room.match; if (!match || match.done) return; match.done = true;
    const ids = match.ids.map((w) => w.id), [a, b] = match.ids.map(load); if (ids[0] === ids[1] || Date.now() - match.at < MIN_MATCH) return;
    const pair = `${[...ids].sort()} ${new Date().toISOString().slice(0, 10)}`; pairs.set(pair, (pairs.get(pair) || 0) + 1); if (pairs.size > 5000) pairs.clear(); if (pairs.get(pair) > PER_DAY) return; // the same two players cannot collect wins all day
    [a, b].forEach((x, i) => { const d = x.p.duel; d.played++; if (winner === i) { d.wins++; d.winsAt = Date.now(); d.streak++; d.topStreak = Math.max(d.topStreak, d.streak); } else if (winner >= 0) d.streak = 0; const news = settle(x.p); for (const c of sockets) if (c.account?.id === ids[i]) c.tell({ t: "progress", news, p: x.p }); keep(x); });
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
    hello(c, m) { const who = accounts.whoIs(c.request); c.account = who && who.context === m.context ? who : null; }, // the cookie says who it is, the page says who it thinks it is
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
    if (origin !== accounts.site.origin || !accounts.goodHost(request)) return refuse("403 Forbidden"); // only pages of this site
    if (sockets.size >= MAX_SOCKETS) return refuse("503 Service Unavailable");
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash("sha1").update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest("base64")}\r\n\r\n`);
    socket.setNoDelay(true); socket.setTimeout(0);
    const c = { request: { headers: { cookie: request.headers.cookie } }, room: null, account: null, seat: 0, guesses: 0, seen: Date.now(), budget: 300,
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
  return { handle, upgrade, info: () => ({ rooms: rooms.size, sockets: sockets.size }), stop() { clearInterval(pulse); clearInterval(refill); clearInterval(cupClock); for (const c of sockets) c.kill(); } };
}
