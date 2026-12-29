// Accounts, sessions, saves, profiles and the owner's page, for the whole website. All games use this one account.
// docs/accounts.md explains the choices. Only this file and cli.mjs touch the tables of the database.
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { transaction } from "./db.mjs";
import { Problem, cleanUsername, cleanEmail, checkPassword, hashPassword, verifyPassword, outdated } from "./identity.mjs";
import { GAMES } from "./registry.mjs";

export const AVATARS = ["raft", "crab", "duck", "anchor", "parrot", "octopus", "coconut", "star"];
const SECOND = 1000, MINUTE = 60 * SECOND, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
const LIFE = { player: { idle: 7 * DAY, whole: 30 * DAY }, owner: { idle: 30 * MINUTE, whole: 12 * HOUR } };
const LIMITS = { loginSource: [10, 15 * MINUTE], loginAccount: [20, HOUR], signup: [5, HOUR], confirm: [10, 15 * MINUTE], save: [60, MINUTE], other: [120, MINUTE] };
const RECEIPTS = DAY, PAGE = 25;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const sha = (text) => createHash("sha256").update(text).digest("hex");
const iso = (ms) => ms === null || ms === undefined ? null : new Date(ms).toISOString();
// The same text for the same content, whatever the order of the keys.
export const steady = (v) => Array.isArray(v) ? `[${v.map(steady).join(",")}]` : v && typeof v === "object" ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${steady(v[k])}`).join(",")}}` : JSON.stringify(v);
const deep = (v, left = 24) => v && typeof v === "object" ? left <= 0 || Object.values(v).some((x) => deep(x, left - 1)) : false;

// One owner at most. Used by the commands in cli.mjs only; there is no way to do this from a browser.
export function bindOwner(db, id, now, replace = false) {
  if (replace) db.prepare("DELETE FROM site_owner").run();
  db.prepare("INSERT INTO site_owner (slot, user_id, bound_at) VALUES (1, ?, ?)").run(id, now);
}
export function insertUser(db, { username, key, email, emailKey, hash }, now) { // inside a transaction
  if (db.prepare("SELECT 1 FROM users WHERE username_key = ? OR (email_key IS NOT NULL AND email_key = ?)").get(key, emailKey)) throw new Problem(409, "identifier_unavailable", "That username or email is unavailable.");
  const id = randomUUID();
  db.prepare("INSERT INTO users (id, username, username_key, email, email_key, password_hash, created_at, password_changed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(id, username, key, email, emailKey, hash, now, now);
  db.prepare("INSERT INTO profiles (user_id, avatar_key, updated_at) VALUES (?, ?, ?)").run(id, AVATARS[parseInt(id.slice(0, 2), 16) % AVATARS.length], now);
  return id;
}
export const logEvent = (db, action, outcome, now) => db.prepare("INSERT INTO admin_events (at, action, outcome) VALUES (?, ?, ?)").run(now, action, outcome);
export const forget = (db, id) => db.prepare("DELETE FROM sessions WHERE user_id = ?").run(id);

export function createAccounts({ db, origin, registration = false, trustProxy = false, games = GAMES, now = Date.now, limits = {} }) {
  const site = new URL(origin), secure = site.protocol === "https:", allowed = { ...LIMITS, ...limits };
  const COOKIE = secure ? "__Host-game_session" : `site_local_${site.port || 80}`;
  const registry = new Map(games.map((g) => [g.id, g])), prepared = new Map();
  const q = (sql) => { let s = prepared.get(sql); if (!s) prepared.set(sql, s = db.prepare(sql)); return s; };
  if (registry.size !== games.length || new Set(games.map((g) => g.slug)).size !== games.length) throw new Error("Two games have the same id or slug");
  // The table follows the list in registry.mjs. A game that is gone from the list stays, switched off, with everybody's saves.
  transaction(db, () => {
    for (const g of q("SELECT id FROM games").all()) if (!registry.has(g.id)) q("UPDATE games SET enabled = 0 WHERE id = ?").run(g.id);
    for (const g of games) q("UPDATE games SET slug = 'moving:' || id WHERE id = ?").run(g.id); // so two games can swap folders
    for (const g of games) q("INSERT INTO games (id, slug, title, enabled) VALUES (?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET slug = excluded.slug, title = excluded.title, enabled = excluded.enabled").run(g.id, g.slug, g.title, g.enabled ? 1 : 0);
  });

  /* ---------- Not too often ---------- */
  const buckets = new Map();
  function limit(kind, who) {
    const [max, long] = allowed[kind], key = `${kind} ${sha(String(who)).slice(0, 24)}`, t = now(); let b = buckets.get(key);
    if (buckets.size > 20000) { for (const [k, x] of buckets) if (x.until <= t) buckets.delete(k); while (buckets.size > 20000) buckets.delete(buckets.keys().next().value); }
    if (!b || b.until <= t) { buckets.delete(key); buckets.set(key, b = { n: 0, until: t + long }); }
    if (b.n >= max) throw new Problem(429, "too_many", "Too many tries. Wait a while and try again.", { retryAfter: Math.max(1, Math.ceil((b.until - t) / 1000)) });
    b.n++; return () => { b.n = Math.max(0, b.n - 1); };
  }

  /* ---------- Sessions ---------- */
  const isOwner = (id) => !!q("SELECT 1 FROM site_owner WHERE user_id = ?").get(id);
  const tokenOf = (request) => { const found = [...(request.headers.cookie || "").matchAll(/(?:^|;\s*)([^=;\s]+)=([^;]*)/g)].filter((m) => m[1] === COOKIE); return found.length === 1 && /^[A-Za-z0-9_-]{43}$/.test(found[0][2]) ? found[0][2] : null; };
  function whoIs(token) { // the account behind a cookie, or null
    if (!token) return null; const digest = sha(token), t = now();
    const s = q("SELECT s.user_id, s.auth_version, s.context_id, s.created_at, s.last_seen_at, s.expires_at, u.username, u.auth_version AS current FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_digest = ?").get(digest); if (!s) return null;
    const owner = isOwner(s.user_id), life = LIFE[owner ? "owner" : "player"];
    if (s.auth_version !== s.current || t >= s.expires_at || t >= s.created_at + life.whole || t >= s.last_seen_at + life.idle) { q("DELETE FROM sessions WHERE token_digest = ?").run(digest); return null; }
    return { id: s.user_id, username: s.username, context: s.context_id, version: s.auth_version, seen: s.last_seen_at, owner, digest };
  }
  const still = (who) => { const s = q("SELECT s.context_id FROM sessions s JOIN users u ON u.id = s.user_id AND u.auth_version = s.auth_version WHERE s.token_digest = ? AND s.user_id = ?").get(who.digest, who.id); if (s?.context_id !== who.context) throw signedOut(); }; // asked again inside a transaction
  const signedOut = () => new Problem(401, "signed_out", "You are not signed in any more.");
  function begin(id, version) { // inside a transaction
    const token = randomBytes(32).toString("base64url"), t = now(), owner = isOwner(id), life = LIFE[owner ? "owner" : "player"].whole, context = randomUUID();
    q("INSERT INTO sessions (token_digest, user_id, auth_version, context_id, created_at, last_seen_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run(sha(token), id, version, context, t, t, t + life);
    return { cookie: `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${life / 1000}${secure ? "; Secure" : ""}`, view: view({ id, username: q("SELECT username FROM users WHERE id = ?").get(id).username, context, owner }) };
  }
  const NO_COOKIE = `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? "; Secure" : ""}`;
  const view = (who) => who ? { signedIn: true, registrationOpen: registration, username: who.username, contextId: who.context, accountRef: who.id, canAdmin: who.owner } : { signedIn: false, registrationOpen: registration };

  /* ---------- Saves ---------- */
  const gameOf = (id) => { const g = registry.get(id); if (!g) throw new Problem(404, "unknown_game", "This game does not exist."); return g; };
  const open = (id) => { const g = gameOf(id); if (!g.enabled) throw new Problem(404, "game_unavailable", "This game is not available now."); return g; };
  function snapshot(user, game) { // what is saved, in today's format. What is stored does not change.
    const row = q("SELECT schema_version, revision, state_json, updated_at FROM game_saves WHERE user_id = ? AND game_id = ?").get(user, game.id);
    if (!row) return { schemaVersion: game.schemaVersion, revision: 0, state: game.initial(), updatedAt: null };
    if (row.schema_version > game.schemaVersion) throw new Problem(409, "upgrade_required", "This progress was saved by a newer version of the game. Reload the page.");
    let state; try { state = game.validate(game.migrate(row.schema_version, JSON.parse(row.state_json))); } catch { throw new Problem(422, "save_unreadable", "Your saved progress cannot be read. Nothing was changed or removed."); }
    return { schemaVersion: game.schemaVersion, revision: row.revision, state, updatedAt: iso(row.updated_at) };
  }
  function write(who, game, body) {
    const { requestId, baseRevision, schemaVersion } = body;
    if (typeof requestId !== "string" || !UUID.test(requestId) || !Number.isSafeInteger(baseRevision) || baseRevision < 0 || !Number.isSafeInteger(schemaVersion) || schemaVersion < 1) throw new Problem(400, "invalid_request", "This is not a valid save.");
    if (Buffer.byteLength(JSON.stringify(body.state) ?? "") > game.maxBytes) throw new Problem(413, "too_big", "This save is too big.");
    const digest = sha(steady({ baseRevision, schemaVersion, state: body.state }));
    return transaction(db, () => {
      still(who); if (q("SELECT enabled FROM games WHERE id = ?").get(game.id)?.enabled !== 1) throw new Problem(404, "game_unavailable", "This game is not available now.");
      const old = q("SELECT request_digest, accepted_revision, accepted_at FROM save_receipts WHERE user_id = ? AND game_id = ? AND request_id = ?").get(who.id, game.id, requestId);
      if (old) { if (old.request_digest !== digest) throw new Problem(409, "request_id_reused", "This save was already sent with other contents."); return { requestId, acceptedRevision: old.accepted_revision, acceptedAt: iso(old.accepted_at), replayed: true }; }
      if (schemaVersion !== game.schemaVersion) throw new Problem(409, "upgrade_required", "The game was updated. Reload the page.");
      let state, summary; try { state = game.validate(body.state); summary = JSON.stringify(game.summarize(state)); } catch { throw new Problem(422, "invalid_state", "This progress cannot be saved, because something in it is not possible."); }
      if (summary.length > 1000) throw new Error("Summary too long");
      const latest = snapshot(who.id, game), t = now();
      if (latest.revision !== baseRevision) throw new Problem(409, "stale_revision", "Newer progress was saved somewhere else.", { latest });
      const text = JSON.stringify(state);
      const done = baseRevision === 0 ? q("INSERT INTO game_saves (user_id, game_id, schema_version, revision, state_json, summary_json, updated_at) VALUES (?, ?, ?, 1, ?, ?, ?)").run(who.id, game.id, game.schemaVersion, text, summary, t)
        : q("UPDATE game_saves SET state_json = ?, summary_json = ?, schema_version = ?, revision = revision + 1, updated_at = ? WHERE user_id = ? AND game_id = ? AND revision = ?").run(text, summary, game.schemaVersion, t, who.id, game.id, baseRevision);
      if (Number(done.changes) !== 1) throw new Error("The save did not change exactly one row");
      q("INSERT INTO save_receipts (user_id, game_id, request_id, request_digest, accepted_revision, accepted_at) VALUES (?, ?, ?, ?, ?, ?)").run(who.id, game.id, requestId, digest, baseRevision + 1, t);
      return { requestId, acceptedRevision: baseRevision + 1, acceptedAt: iso(t), replayed: false };
    });
  }

  /* ---------- What the server itself keeps about a player in a game ---------- */
  const records = (game) => ({
    get(user) { const r = q("SELECT data_json FROM game_records WHERE user_id = ? AND game_id = ?").get(user, game); return r ? JSON.parse(r.data_json) : null; },
    put(user, data) { q("INSERT INTO game_records (user_id, game_id, data_json, updated_at) SELECT id, ?, ?, ? FROM users WHERE id = ? ON CONFLICT (user_id, game_id) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at").run(game, JSON.stringify(data), now(), user); },
    all: () => q("SELECT u.id, u.username, u.created_at, r.data_json FROM game_records r JOIN users u ON u.id = r.user_id WHERE r.game_id = ?").all(game).map((r) => ({ id: r.id, name: r.username, since: r.created_at, data: JSON.parse(r.data_json) })),
    byName: (name) => { const r = q("SELECT u.id, u.username, u.created_at, r.data_json FROM users u JOIN game_records r ON r.user_id = u.id AND r.game_id = ? WHERE u.username_key = ?").get(game, String(name).trim().toLowerCase()); return r ? { id: r.id, name: r.username, since: r.created_at, data: JSON.parse(r.data_json) } : null; },
  });

  /* ---------- The addresses ----------
     auth: "none", "member" (session and page context), "owner", or "maybe" (a member when signed in on this page).
     keys: what the message may hold. run gets { who, body, query, id, ip, set } and returns what goes back. */
  const ROUTES = {
    "GET session": { auth: "none", run: ({ request, set }) => { const token = tokenOf(request), who = whoIs(token); if (!who && request.headers.cookie?.includes(`${COOKIE}=`)) set("Set-Cookie", NO_COOKIE); return view(who); } },
    "POST auth/register": { auth: "none", keys: ["username", "email?", "password"], async run({ body, ip, set, request }) {
      nobody(request); if (!registration) throw new Problem(403, "registration_closed", "New accounts cannot be made now.");
      const { username, key } = cleanUsername(body.username), { email, key: emailKey } = cleanEmail(body.email), pass = checkPassword(body.password, [username, email]);
      limit("signup", ip); const hash = await hashPassword(pass);
      const s = transaction(db, () => { nobody(request); return begin(insertUser(db, { username, key, email, emailKey, hash }, now()), 1); });
      set("Set-Cookie", s.cookie); set("status", 201); return s.view;
    } },
    "POST auth/login": { auth: "none", keys: ["identifier", "password"], async run({ body, ip, set, request }) {
      nobody(request); const wrong = () => new Problem(401, "wrong_login", "The username, email or password is not right.");
      const identifier = typeof body.identifier === "string" ? body.identifier.trim().toLowerCase().slice(0, 300) : "";
      if (!identifier || typeof body.password !== "string") throw new Problem(400, "invalid_request", "Fill in both fields.");
      const user = q(`SELECT id, password_hash, auth_version FROM users WHERE ${identifier.includes("@") ? "email_key" : "username_key"} = ?`).get(identifier);
      const back = []; back.push(limit("loginSource", ip)); back.push(limit("loginAccount", `name ${identifier}`)); if (user) back.push(limit("loginAccount", `id ${user.id}`));
      if (!await verifyPassword(body.password, user?.password_hash || await nobodysHash) || !user) throw wrong();
      const newer = outdated(user.password_hash) ? await hashPassword(body.password) : null;
      const s = transaction(db, () => { // the password may have changed while we were calculating
        nobody(request); const now2 = q("SELECT password_hash, auth_version FROM users WHERE id = ?").get(user.id); if (!now2 || now2.auth_version !== user.auth_version || now2.password_hash !== user.password_hash) throw wrong();
        if (newer) q("UPDATE users SET password_hash = ? WHERE id = ?").run(newer, user.id); return begin(user.id, user.auth_version);
      });
      for (const undo of back) undo(); set("Set-Cookie", s.cookie); return s.view;
    } },
    "POST auth/logout": { auth: "none", keys: [], run({ request, set }) { // already gone is fine too
      const who = whoIs(tokenOf(request)); if (who) { sameContext(request, who); q("DELETE FROM sessions WHERE token_digest = ?").run(who.digest); if (whoIs(tokenOf(request))) throw new Problem(503, "unavailable", "You are still signed in. Try again."); }
      set("Set-Cookie", NO_COOKIE); set("status", 204);
    } },
    "POST auth/logout-all": { auth: "member", keys: [], run({ who, set }) { transaction(db, () => { still(who); forget(db, who.id); }); set("Set-Cookie", NO_COOKIE); set("status", 204); } },
    "POST auth/password": { auth: "member", keys: ["currentPassword", "newPassword"], async run({ who, body, set }) {
      const undo = limit("confirm", who.id), user = q("SELECT username, email, password_hash, auth_version FROM users WHERE id = ?").get(who.id);
      if (typeof body.currentPassword !== "string" || !await verifyPassword(body.currentPassword, user.password_hash)) throw new Problem(403, "wrong_password", "Your current password is not right.", { field: "currentPassword" });
      undo(); const hash = await hashPassword(checkPassword(body.newPassword, [user.username, user.email]));
      transaction(db, () => { still(who); if (Number(q("UPDATE users SET password_hash = ?, password_changed_at = ?, auth_version = auth_version + 1 WHERE id = ? AND auth_version = ? AND password_hash = ?").run(hash, now(), who.id, user.auth_version, user.password_hash).changes) !== 1) throw signedOut(); forget(db, who.id); });
      set("Set-Cookie", NO_COOKIE); set("status", 204);
    } },
    "GET games": { auth: "none", run: () => ({ games: games.filter((g) => g.enabled).map((g) => ({ id: g.id, slug: g.slug, title: g.title, schemaVersion: g.schemaVersion })) }) },
    "GET me/profile": { auth: "member", run({ who }) {
      const rows = q(`SELECT g.id, g.slug, g.title, g.enabled, s.revision, s.summary_json, s.updated_at, r.data_json FROM games g LEFT JOIN game_saves s ON s.game_id = g.id AND s.user_id = ?1 LEFT JOIN game_records r ON r.game_id = g.id AND r.user_id = ?1
        WHERE g.enabled = 1 OR s.game_id IS NOT NULL ORDER BY s.updated_at IS NULL, s.updated_at DESC, g.title LIMIT 100`).all(who.id);
      const extra = (r) => { try { return r.data_json ? registry.get(r.id)?.record(JSON.parse(r.data_json)) || "" : ""; } catch { return ""; } };
      return { username: who.username, avatarKey: q("SELECT avatar_key FROM profiles WHERE user_id = ?").get(who.id).avatar_key, avatars: AVATARS,
        games: rows.map((r) => ({ id: r.id, title: r.title, available: r.enabled === 1, summary: r.summary_json ? JSON.parse(r.summary_json) : null, extra: extra(r), revision: r.revision ?? 0, updatedAt: iso(r.updated_at), route: r.enabled ? `/games/${r.slug}/` : null })) };
    } },
    "PATCH me/profile": { auth: "member", keys: ["avatarKey"], run({ who, body }) {
      if (!AVATARS.includes(body.avatarKey)) throw new Problem(400, "invalid_avatar", "Choose one of the pictures.");
      transaction(db, () => { still(who); q("UPDATE profiles SET avatar_key = ?, updated_at = ? WHERE user_id = ?").run(body.avatarKey, now(), who.id); }); return { username: who.username, avatarKey: body.avatarKey };
    } },
    "GET me/account": { auth: "member", run({ who }) { const u = q("SELECT email, created_at FROM users WHERE id = ?").get(who.id); return { username: who.username, email: u.email, emailVerified: false, createdAt: iso(u.created_at), devices: q("SELECT count(*) AS n FROM sessions WHERE user_id = ? AND expires_at > ?").get(who.id, now()).n, isOwner: who.owner }; } },
    "POST me/delete": { auth: "member", keys: ["currentPassword", "confirmUsername"], async run({ who, body, set }) {
      if (who.owner) throw new Problem(409, "owner_stays", "The owner's account cannot be deleted. Give the site to another account first.");
      if (body.confirmUsername !== who.username) throw new Problem(403, "wrong_confirmation", "Type your username exactly as it is written.", { field: "confirmUsername" });
      const undo = limit("confirm", who.id), user = q("SELECT password_hash, auth_version FROM users WHERE id = ?").get(who.id);
      if (typeof body.currentPassword !== "string" || !await verifyPassword(body.currentPassword, user.password_hash)) throw new Problem(403, "wrong_password", "Your current password is not right.", { field: "currentPassword" });
      undo(); transaction(db, () => {
        still(who); if (isOwner(who.id)) throw new Problem(409, "owner_stays", "The owner's account cannot be deleted. Give the site to another account first.");
        if (Number(q("DELETE FROM users WHERE id = ? AND auth_version = ? AND password_hash = ?").run(who.id, user.auth_version, user.password_hash).changes) !== 1) throw signedOut(); logEvent(db, "account_delete", "ok", now());
      });
      set("Set-Cookie", NO_COOKIE); set("status", 204);
    } },
    "GET me/games/:id/save": { auth: "member", run: ({ who, id }) => snapshot(who.id, open(id)) },
    "PUT me/games/:id/save": { auth: "member", keys: ["requestId", "baseRevision", "schemaVersion", "state"], max: (id) => (registry.get(id)?.maxBytes ?? 0) * 1.25 + 4096, run({ who, id, body }) { limit("save", `${who.id} ${id}`); return write(who, open(id), body); } }, // some more than the state, because letters are sometimes written longer
    "GET admin/overview": { auth: "owner", run: () => ({ accounts: q("SELECT count(*) AS n FROM users").get().n, games: q("SELECT g.id, g.title, g.enabled, count(s.user_id) AS saves FROM games g LEFT JOIN game_saves s ON s.game_id = g.id GROUP BY g.id ORDER BY g.title").all().map((g) => ({ id: g.id, title: g.title, available: g.enabled === 1, saves: g.saves })) }) },
    "GET admin/players": { auth: "owner", run({ query }) {
      let at = -1, id = ""; const cursor = query.get("cursor");
      if (cursor) { const m = /^(\d{1,15})~([0-9a-f-]{36})$/.exec(/^[A-Za-z0-9_-]{1,120}$/.test(cursor) ? Buffer.from(cursor, "base64url").toString() : ""); if (!m) throw new Problem(400, "invalid_cursor", "This page of the list does not exist."); at = Number(m[1]); id = m[2]; }
      const rows = q("SELECT id, username, created_at FROM users WHERE (created_at, id) > (?, ?) ORDER BY created_at, id LIMIT ?").all(at, id, PAGE + 1), page = rows.slice(0, PAGE), last = page.at(-1);
      return { players: page.map((u) => ({ username: u.username, joinedAt: iso(u.created_at) })), next: rows.length > PAGE ? Buffer.from(`${last.created_at}~${last.id}`).toString("base64url") : null };
    } },
  };
  const nobodysHash = hashPassword(randomBytes(24).toString("base64url")); nobodysHash.catch(() => {}); // as slow for a name that does not exist
  const nobody = (request) => { if (whoIs(tokenOf(request))) throw new Problem(409, "session_changed", "Somebody is signed in here already. Sign out first."); };
  function sameContext(request, who) {
    const mark = request.headers["x-player-context"]; if (!mark) throw new Problem(400, "context_required", "This page is too old. Reload it.");
    if (mark !== who.context) throw new Problem(409, "session_changed", "Another account is signed in now.");
  }

  /* ---------- From request to answer ---------- */
  const ipOf = (request) => { const from = trustProxy && String(request.headers["x-forwarded-for"] || "").split(",").at(-1).trim(); return from || request.socket.remoteAddress || "?"; };
  async function read(request, most) {
    if (!/^application\/json\s*(;\s*charset=utf-8\s*)?$/i.test(request.headers["content-type"] || "")) throw new Problem(415, "json_only", "Send JSON.");
    const tooBig = () => new Problem(413, "too_big", "This is too big."); if (Number(request.headers["content-length"]) > most) throw tooBig();
    const parts = []; let size = 0; const slow = setTimeout(() => request.destroy(), 20 * SECOND);
    try { for await (const part of request) { if ((size += part.length) > most) throw tooBig(); parts.push(part); } } finally { clearTimeout(slow); }
    let body; try { body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(parts))); } catch { throw new Problem(400, "invalid_json", "This is not valid JSON."); }
    if (!body || typeof body !== "object" || Array.isArray(body) || deep(body)) throw new Problem(400, "invalid_json", "This is not a valid message."); return body;
  }
  function fromHere(request) { // only our own pages may change something
    const h = request.headers; if (h.origin !== site.origin || h["x-game-client"] !== "1" || h["sec-fetch-site"] && h["sec-fetch-site"] !== "same-origin") throw new Problem(403, "wrong_origin", "This request does not come from this website.");
  }
  const goodHost = (request) => request.headers.host === site.host;
  // Makes a handler for a list of addresses. The games' own servers use it too, so they all have the same checks.
  function router(prefix, routes) {
    const find = (method, path) => { if (Object.hasOwn(routes, `${method} ${path}`)) return [routes[`${method} ${path}`], null]; const m = /^(.+\/)([a-z0-9-]{1,60})(\/[a-z]+)$/.exec(path), key = m && `${method} ${m[1]}:id${m[3]}`; return key && Object.hasOwn(routes, key) ? [routes[key], m[2]] : null; };
    return async function handle(request, response) {
      const url = new URL(request.url, "http://x"); if (!url.pathname.startsWith(prefix)) return false;
      const path = url.pathname.slice(prefix.length), headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "same-origin", Vary: "Cookie" }; let status = 200;
      const set = (name, value) => { if (name === "status") status = value; else headers[name] = value; };
      const send = (data) => { if (data !== undefined) headers["Content-Type"] = "application/json; charset=utf-8"; if (!request.readableEnded && status >= 400) headers.Connection = "close"; response.writeHead(status, headers); response.end(data === undefined ? undefined : JSON.stringify(data)); };
      try {
        if (!goodHost(request)) throw new Problem(400, "wrong_host", "Wrong address.");
        const found = find(request.method, path); if (!found) { const other = ["GET", "POST", "PUT", "PATCH"].some((m) => find(m, path)); throw other ? new Problem(405, "wrong_method", "This is not possible here.") : new Problem(404, "not_found", "Not found."); }
        const [route, id] = found, changes = request.method !== "GET", member = route.auth === "member" || route.auth === "owner"; if (changes) fromHere(request);
        const check = () => { // who is this, and is it still the account that the page shows?
          if (route.auth === "none") return null; const who = whoIs(tokenOf(request)); if (!who) { if (member) throw signedOut(); return null; }
          if (!member && !request.headers["x-player-context"]) return null; sameContext(request, who);
          if (route.auth === "owner" && !who.owner) throw new Problem(403, "forbidden", "This page is only for the owner.");
          if (now() - who.seen > MINUTE) q("UPDATE sessions SET last_seen_at = ? WHERE token_digest = ?").run(now(), who.digest); return who;
        };
        let who = check(), body = {};
        if (changes) {
          body = await read(request, typeof route.max === "function" ? route.max(id) : route.max || 16 * 1024);
          if (route.keys) { const may = new Set(route.keys.map((k) => k.replace("?", ""))); if (Object.keys(body).some((k) => !may.has(k)) || route.keys.some((k) => !k.endsWith("?") && !Object.hasOwn(body, k))) throw new Problem(400, "invalid_request", "Something is missing or unknown in this message."); }
          who = check(); // reading takes time, and somebody else may be signed in by now
        }
        const answer = await route.run({ request, who, body, query: url.searchParams, id, ip: ipOf(request), set }); send(status === 204 ? undefined : answer);
      } catch (error) {
        if (response.headersSent || response.destroyed) return true;
        const locked = error.errcode === 5 || error.errcode === 6, known = error instanceof Problem ? error : locked || error.code === "ERR_SQLITE_ERROR" || error.code === "ERR_INVALID_STATE" ? new Problem(503, "unavailable", "Saving is not possible for a moment. Try again.", { retryAfter: 2 }) : new Problem(500, "failed", "Something went wrong.");
        if (!(error instanceof Problem) && !locked) console.error(`${request.method} ${prefix}${path.replace(/[^a-z/-]/g, "")}: ${error.stack?.split("\n").slice(0, 3).join(" ") || error.code}`); // never what was sent
        status = known.status; delete headers["Set-Cookie"]; const { retryAfter, latest, field } = known.more; if (retryAfter) headers["Retry-After"] = String(retryAfter);
        send({ error: { code: known.code, message: known.message, ...(field && { field }) }, ...(latest && { latest }) });
      }
      return true;
    };
  }
  function purge() { // old sessions and receipts, a few at a time
    q("DELETE FROM sessions WHERE token_digest IN (SELECT token_digest FROM sessions WHERE expires_at <= ? LIMIT 500)").run(now());
    q("DELETE FROM save_receipts WHERE (user_id, game_id, request_id) IN (SELECT user_id, game_id, request_id FROM save_receipts WHERE accepted_at < ? LIMIT 500)").run(now() - RECEIPTS);
  }
  const cleaning = setInterval(() => { try { purge(); } catch { /* next time */ } }, 5 * MINUTE); cleaning.unref();
  return { handle: router("/api/", ROUTES), router, records, limit, purge, goodHost, site, whoIs: (request) => whoIs(tokenOf(request)), stop() { clearInterval(cleaning); } };
}
