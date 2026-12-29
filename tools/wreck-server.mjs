// Local server for Wreck & Roll: accounts, scores and rooms for two players. No dependencies.
// It only passes messages between two browsers; the game itself runs in the browser of the player who made the room.
// Everything is saved outside the repository, in WRECK_DATA (default: a folder in your home directory).
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const PREFIX = "/api/wreck/";
const DAY = 86400000;
const MAX_ACCOUNTS = 5000, MAX_BODY = 64 * 1024, MAX_ART = 24 * 1024, MAX_MESSAGE = 1024 * 1024, MAX_ROOMS = 200, MAX_SOCKETS = 500;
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
const count = (n, max) => Number.isInteger(n) && n >= 0 && n <= max ? n : 0;

export async function createWreckServer({ dir = process.env.WRECK_DATA || join(homedir(), "wreck-and-roll-data") } = {}) {
  await mkdir(dir, { recursive: true });
  const file = join(dir, "accounts.json");
  let db = { accounts: {}, tokens: {} };
  try { db = JSON.parse(await readFile(file, "utf8")); } catch (error) {
    if (error.code !== "ENOENT") throw new Error(`${file} cannot be read. Nothing was changed. ${error.message}`); // never start over on top of a damaged file
  }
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
  const profileOf = (a) => ({ name: a.name, look: a.look, flag: a.flag, best: a.best });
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
    "GET scores": () => ({ scores: Object.values(db.accounts).filter((a) => a.best.nights > 0).sort((a, b) => b.best.nights - a.best.nights || b.best.kills - a.best.kills).slice(0, 20).map((a) => ({ name: a.name, ...a.best, look: a.look })) }),
    "GET me": (body, request) => ({ profile: profileOf(whoIs(request)[0]) }),
    async "POST signup"(body, request, ip) {
      limit(ip, "signup", 6, 600000);
      const name = cleanName(body.name), pass = checkPass(body.pass), id = name.toLowerCase(), look = cleanLook(body.look), flag = cleanFlag(body.flag);
      if (Object.keys(db.accounts).length >= MAX_ACCOUNTS) throw new Problem(503, "No room for more accounts");
      const salt = randomBytes(16).toString("hex"), hash = await hashPass(pass, salt);
      if (Object.hasOwn(db.accounts, id)) throw new Problem(409, "This name is taken");
      db.accounts[id] = { name, salt, hash, look, flag, best: { nights: 0, kills: 0 }, since: Date.now() };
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
    // Scores come from the browser of the player, so they are for fun and not proof of anything.
    async "POST score"(body, request, ip) {
      limit(ip, "score", 20, 60000);
      const [a] = whoIs(request), s = { nights: count(body.nights, 500), kills: count(body.kills, 100000) };
      if (s.nights > a.best.nights || s.nights === a.best.nights && s.kills > a.best.kills) { a.best = s; await save(); }
      return { best: a.best };
    },
  };
  async function readBody(request) {
    if (!/^application\/json/.test(request.headers["content-type"] || "")) throw new Problem(415, "Send JSON");
    const parts = []; let size = 0;
    for await (const part of request) { if ((size += part.length) > MAX_BODY) throw new Problem(413, "Too big"); parts.push(part); }
    try { const body = JSON.parse(Buffer.concat(parts).toString("utf8")); if (body && typeof body === "object") return body; } catch { /* below */ }
    throw new Problem(400, "Not valid JSON");
  }
  // Returns false when the address is not for this server.
  async function handle(request, response) {
    const path = new URL(request.url, "http://x").pathname;
    if (!path.startsWith(PREFIX)) return false;
    const send = (status, data) => { response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }); response.end(JSON.stringify(data)); };
    try {
      const route = `${request.method} ${path.slice(PREFIX.length)}`;
      if (!Object.hasOwn(ROUTES, route)) throw new Problem(404, "Not found");
      send(200, await ROUTES[route](request.method === "POST" ? await readBody(request) : {}, request, request.socket.remoteAddress));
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
  const person = (me) => ({ name: String(me?.name ?? "").replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 16) || "Guest", look: cleanLook(me?.look), flag: cleanFlag(me?.flag) });
  const other = (c) => c.room?.seats[1 - c.seat]?.socket;
  function sit(c, room, seat, me) {
    room.seats[seat] = { key: randomBytes(16).toString("hex"), me, socket: c }; c.room = room; c.seat = seat;
    c.tell({ t: "room", code: room.code, mode: room.mode, seat, key: room.seats[seat].key, peer: room.seats[1 - seat]?.me || null });
  }
  const TALK = {
    host(c, m) {
      if (c.room) return;
      if (rooms.size >= MAX_ROOMS) return c.tell({ t: "error", text: "The server is full" });
      const room = { code: newCode(), mode: m.mode === "versus" ? "versus" : "coop", seats: [null, null], empty: 0 };
      rooms.set(room.code, room); sit(c, room, 0, person(m.me));
    },
    join(c, m) {
      if (c.room) return;
      if (++c.guesses > 10) return c.end();
      const room = rooms.get(String(m.code ?? "").toUpperCase());
      if (!room || !room.seats[0]?.socket) return c.tell({ t: "error", text: "There is no game with this code" });
      if (room.seats[1]) return c.tell({ t: "error", text: "This game already has two players" });
      const me = person(m.me); sit(c, room, 1, me); other(c)?.tell({ t: "peer", me });
    },
    back(c, m) { // the connection was lost for a moment
      const room = rooms.get(m.code), seat = m.seat === 1 ? 1 : 0, mine = room?.seats[seat];
      if (!mine || typeof m.key !== "string" || m.key !== mine.key) return c.tell({ t: "closed" });
      if (mine.socket && mine.socket !== c) { mine.socket.room = null; mine.socket.end(); }
      mine.socket = c; c.room = room; c.seat = seat;
      c.tell({ t: "back", peer: !!other(c) }); other(c)?.tell({ t: "here" });
    },
    leave(c) { leave(c, true); },
  };
  function leave(c, forGood) {
    const room = c.room; if (!room) return;
    c.room = null;
    const seat = room.seats[c.seat]; if (seat?.socket !== c) return;
    const friend = room.seats[1 - c.seat]?.socket;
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
    const c = { room: null, seat: 0, guesses: 0, seen: Date.now(), budget: 300,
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
    socket.on("close", () => { sockets.delete(c); leave(c, false); });
  }
  const pulse = setInterval(() => {
    const now = Date.now();
    for (const c of sockets) { if (now - c.seen > 12000) c.kill(); else c.ping(); }
    for (const [code, room] of rooms) { // empty rooms stay for a minute, so both players can come back
      if (room.seats.some((s) => s?.socket)) room.empty = 0; else if (!room.empty) room.empty = now; else if (now - room.empty > 60000) rooms.delete(code);
    }
  }, 4000);
  const refill = setInterval(() => { for (const c of sockets) c.budget = 300; }, 1000);
  pulse.unref(); refill.unref();
  return { handle, upgrade, dir, info: () => ({ rooms: rooms.size, sockets: sockets.size }), async stop() { clearInterval(pulse); clearInterval(refill); for (const c of sockets) c.kill(); await saving.catch(() => {}); } };
}
