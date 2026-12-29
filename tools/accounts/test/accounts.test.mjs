import { test, after } from "node:test";
import assert from "node:assert/strict";
import { request } from "node:http";
import { website, PASS, PASS2 } from "./fixtures.mjs";
import { cleanUsername, cleanEmail, checkPassword } from "../identity.mjs";
import { configFrom } from "../../serve.mjs";
import { run } from "../cli.mjs";
const { equal, deepEqual, ok, rejects, throws, notEqual } = assert;
const site = await website(), { browser, db, clock } = site; after(() => site.clean());
const count = (table, where = "1") => db.prepare(`SELECT count(*) AS n FROM ${table} WHERE ${where}`).get().n;
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;

test("names, addresses and passwords follow the rules", () => {
  equal(cleanUsername("  Ab_9 ").username, "Ab_9"); for (const bad of ["ab", "a".repeat(25), "___", "a b c", "a@b.nl", "Admin", "GUEST", "ünïcode", 7, null]) throws(() => cleanUsername(bad));
  deepEqual(cleanEmail("  "), { email: null, key: null }); equal(cleanEmail("A.b+c@Example.test").key, "a.b+c@example.test"); for (const bad of ["a", "a@b", "a@@b.test", "a b@c.test", "a@b.test,c@d.test", `${"a".repeat(65)}@b.test`, ".a@b.test"]) throws(() => cleanEmail(bad));
  equal([...checkPassword("e\u0301".repeat(1) + "bcdefghijklmnq")].length, 15); throws(() => checkPassword("e\u0301bcdefghijklmn")); // é is one letter, however it is written
  ok(checkPassword("🦀".repeat(3) + "drie krabben op zee")); ok(checkPassword("ab cdefg hijk!z".padEnd(128, "xyq w"))); throws(() => checkPassword("ab cdefg hijk!z".padEnd(129, "xyq w")));
  for (const bad of ["passwordpassword", "Password Password", "aaaaaaaaaaaaaaaa", "123123123123123", "Long_User_Name_1"]) throws(() => checkPassword(bad, ["long_user_name_1"]));
});
test("an account: one profile, both names, upper and lower case, no mail address needed", async () => {
  const a = browser(), r = await a.join("Anna_1", { email: "Anna@example.test" }); equal(r.status, 201); ok(r.data.signedIn && !r.data.canAdmin); ok(!/email|token|hash/.test(JSON.stringify(r.data)));
  equal((await browser().join("anna_1")).code, "identifier_unavailable"); equal((await browser().join("Other", { email: "ANNA@example.test" })).code, "identifier_unavailable");
  const b = browser(), c = browser(); equal((await b.login("ANNA_1")).data.accountRef, r.data.accountRef); equal((await c.login(" anna@EXAMPLE.test ")).data.accountRef, r.data.accountRef); notEqual(b.mark, c.mark);
  equal((await browser().join("NoMail1")).status, 201); equal((await browser().join("NoMail2", { email: " " })).status, 201);
  equal((await browser().join("Extra", { isAdmin: true })).code, "invalid_request"); equal((await b.join("Another1")).code, "session_changed"); equal(count("site_owner"), 0);
});
test("two at the same moment make one account", async () => {
  const before = count("users"), all = await Promise.all([1, 2, 3, 4].map((i) => browser().join(i % 2 ? "Twin" : "TWIN"))); equal(all.filter((r) => r.status === 201).length, 1); equal(count("users"), before + 1); equal(count("profiles"), before + 1);
});
test("wrong name and wrong password look the same; spaces count", async () => {
  await browser().join("Spaces", { password: `  ${PASS} ` }); const x = await browser().login("Spaces", PASS), y = await browser().login("Nobody_here", PASS); equal(x.status, 401); deepEqual(x.data, y.data); equal((await browser().login("Spaces", `  ${PASS} `)).status, 200);
});
test("cookies: safe, new every time, and only for this browser", async () => {
  const a = browser(); await a.join("Cookie"); const c = a.cookies.at(-1); ok(/^site_local_\d+=[\w-]{43}; Path=\/; HttpOnly; SameSite=Lax; Max-Age=2592000$/.test(c), c); equal(count("sessions", `token_digest = '${a.cookie.split("=")[1]}'`), 0);
  const b = browser(); await b.login("Cookie"); notEqual(a.cookie, b.cookie); equal((await a.ask("POST", "auth/logout")).status, 204); equal((await b.ask("GET", "me/profile")).status, 200); equal((await a.ask("GET", "session")).data.signedIn, false);
  await a.login("Cookie"); equal((await a.ask("POST", "auth/logout-all")).status, 204); equal((await b.ask("GET", "me/profile")).code, "signed_out"); equal((await a.ask("POST", "auth/logout")).status, 204, "signing out twice is fine");
});
test("sessions end: after 7 quiet days, and after 30 days always", async () => {
  const a = browser(); await a.join("Sleepy"); try {
    clock.ahead = 6 * DAY; equal((await a.ask("GET", "me/profile")).status, 200); clock.ahead = 12 * DAY; await a.ask("GET", "session"); equal((await a.ask("GET", "me/profile")).status, 200);
    clock.ahead = 18 * DAY; await a.ask("GET", "session"); clock.ahead = 19.5 * DAY; equal((await a.ask("GET", "me/profile")).code, "signed_out", "only looking who you are does not keep you signed in");
    await a.login("Sleepy"); for (let d = 5; d < 30; d += 5) { clock.ahead = (19.5 + d) * DAY; equal((await a.ask("GET", "me/profile")).status, 200); } clock.ahead = 49.6 * DAY; equal((await a.ask("GET", "me/profile")).code, "signed_out"); site.accounts.purge();
  } finally { clock.ahead = 0; }
});
test("only our own pages may change something", async () => {
  const a = browser(); await a.join("Origin1"); const body = { avatarKey: "duck" }, go = (h, b = body) => a.ask("PATCH", "me/profile", b, h);
  for (const h of [{ Origin: "https://evil.test" }, { Origin: "null" }, { "X-Game-Client": "" }, { "Sec-Fetch-Site": "cross-site" }]) equal((await go(h)).code, "wrong_origin"); equal((await go({ "Content-Type": "text/plain" })).status, 415); equal((await go({ "Content-Type": "application/x-www-form-urlencoded" })).status, 415);
  equal((await go({ "X-Player-Context": "" })).code, "context_required"); equal((await go({ "X-Player-Context": crypto.randomUUID() })).code, "session_changed"); equal((await go({}, "{")).code, "invalid_json"); equal((await go({}, { ...body, role: "owner" })).code, "invalid_request"); equal((await go({}, { avatarKey: "x".repeat(20000) })).status, 413); equal((await go({}, `{"avatarKey":${"[".repeat(60)}${"]".repeat(60)}}`)).code, "invalid_json"); equal((await go()).status, 200);
  const host = await new Promise((done) => request({ port: site.port, host: "127.0.0.1", path: "/api/session", headers: { Host: "evil.test" } }, (r) => { r.resume(); done(r.statusCode); }).end()); equal(host, 400);
  equal((await a.ask("GET", "auth/login")).status, 405); equal((await a.ask("GET", "nothing")).status, 404); const p = await a.ask("GET", "me/profile"); equal(p.headers.get("cache-control"), "private, no-store"); equal(p.headers.get("access-control-allow-origin"), null);
});
test("a new password ends every session and the old password", async () => {
  const a = browser(), b = browser(); await a.join("Changer"); await b.login("Changer"); equal((await a.ask("POST", "auth/password", { currentPassword: "wrong wrong wrong", newPassword: PASS2 })).code, "wrong_password"); equal((await a.ask("POST", "auth/password", { currentPassword: PASS, newPassword: "short" })).code, "password_short");
  const racing = browser().login("Changer"), changed = await a.ask("POST", "auth/password", { currentPassword: PASS, newPassword: PASS2 }); equal(changed.status, 204); await racing; equal(count("sessions", "user_id = (SELECT id FROM users WHERE username = 'Changer')"), 0);
  equal((await b.ask("GET", "me/profile")).status, 401); equal((await browser().login("Changer")).status, 401); equal((await browser().login("Changer", PASS2)).status, 200);
});
test("too many wrong passwords: one count for both names, and it passes", async () => {
  const s = await website({ limits: { signup: [3, HOUR], loginSource: [1000, HOUR], loginAccount: [6, HOUR] } }); try {
    await s.browser().join("Target", { email: "target@example.test" }); for (let i = 0; i < 6; i++) equal((await s.browser().login(i % 2 ? "target" : "target@example.test", `wrong password ${i}`)).status, 401);
    const r = await s.browser().login("TARGET"); equal(r.status, 429); ok(Number(r.headers.get("retry-after")) > 0); s.clock.ahead = HOUR + 1; for (let i = 0; i < 9; i++) equal((await s.browser().login("target")).status, 200, "right ones do not count");
    s.clock.ahead = 0; await s.browser().join("Two22"); await s.browser().join("Three33"); equal((await s.browser().join("Four44")).status, 429);
  } finally { await s.clean(); }
});
test("ten from one place", async () => { const s = await website({ limits: {} }); try { const all = await Promise.all(Array.from({ length: 12 }, (_, i) => s.browser().login(`someone${i}`))); equal(all.filter((r) => r.status === 401).length, 10); equal(all.filter((r) => r.status === 429).length, 2); } finally { await s.clean(); } });
test("closed: no new accounts, but you can sign in", async () => { const s = await website({ registration: false }); try { equal((await s.browser().join("Late")).code, "registration_closed"); equal((await s.browser().ask("GET", "session")).data.registrationOpen, false); } finally { await s.clean(); } equal(configFrom({}).registration, false); });
test("it does not start in an unsafe way", () => { throws(() => configFrom({ SITE_ORIGIN: "http://example.test" })); throws(() => configFrom({ HOST: "0.0.0.0" })); throws(() => configFrom({ SITE_ORIGIN: "https://example.test/x" })); equal(configFrom({ SITE_ORIGIN: "https://example.test" }).local, false); });
test("deleting: everything of you, nothing of anybody else, and a new one with your name starts empty", async () => {
  const a = browser(), old = browser(), b = browser(), first = await a.join("Leaver", { email: "leaver@example.test" }); await old.login("Leaver"); await b.join("Stayer"); await a.save("path-puzzle", 0, { checkpoint: 4, stars: [1] }); await b.save("path-puzzle", 0, { checkpoint: 2, stars: [] }); await a.ask("GET", "wreck/me"); await a.ask("POST", "wreck/save", { listed: true });
  equal((await a.ask("POST", "me/delete", { currentPassword: PASS, confirmUsername: "leaver" })).code, "wrong_confirmation"); equal((await a.ask("POST", "me/delete", { currentPassword: "not my password", confirmUsername: "Leaver" })).code, "wrong_password"); equal((await a.ask("POST", "me/delete", { currentPassword: PASS, confirmUsername: "Leaver" })).status, 204);
  for (const t of ["profiles", "sessions", "game_saves", "save_receipts", "game_records"]) equal(count(t, `user_id = '${first.data.accountRef}'`), 0, t); equal((await b.load("path-puzzle")).data.revision, 1); equal((await old.save("path-puzzle", 1, { checkpoint: 5, stars: [] })).code, "signed_out");
  const again = browser(), r = await again.join("Leaver"); notEqual(r.data.accountRef, first.data.accountRef); equal((await again.load("path-puzzle")).data.revision, 0); equal((await old.save("path-puzzle", 0, { checkpoint: 5, stars: [] })).code, "signed_out");
});
test("a broken database: 503, and signing out is never pretended", async () => {
  const s = await website(); try { const a = s.browser(); await a.join("Unlucky"); const { cookie } = a; s.db.close(); equal((await a.ask("GET", "session")).status, 503); const r = await a.ask("POST", "auth/logout"); equal(r.status, 503); equal(a.cookie, cookie); equal((await a.ask("GET", "me/profile")).status, 503); } finally { await s.clean(); }
});

/* ---------- The owner ---------- */
const cli = (args, answers = [], s = site) => { const out = []; return run(args, { env: { SITE_DATA: s.dir }, print: (t) => out.push(t), ask: async () => answers.shift(), askHidden: async () => answers.shift() }).then(() => out.join("\n")); };
test("the owner: only by the command, once, and never half", async () => {
  const s = await website(); try {
    const first = s.browser(); await first.join("FirstOne"); equal((await first.ask("GET", "admin/overview")).code, "forbidden"); equal((await first.ask("GET", "admin/players")).code, "forbidden"); equal((await s.browser().ask("GET", "admin/overview")).status, 401); equal(await cli(["owner:status"], [], s), "Owner: none");
    const n = () => s.db.prepare("SELECT count(*) AS n FROM users").get().n; await rejects(cli(["owner:create"], ["firstone", "", PASS, PASS], s)); await rejects(cli(["owner:create"], ["Boss_1", "", PASS, PASS2], s)); await rejects(cli(["owner:create"], ["Boss_1", "", "short", "short"], s)); equal(n(), 1);
    const both = await Promise.allSettled([cli(["owner:create"], ["Boss_1", "", PASS, PASS], s), cli(["owner:create"], ["Boss_2", "", PASS, PASS], s)]); equal(both.filter((r) => r.status === "fulfilled").length, 1); equal(n(), 2); const name = (await cli(["owner:status"], [], s)).slice(7);
    const boss = s.browser(), r = await boss.login(name); equal(r.data.canAdmin, true); ok(/Max-Age=43200/.test(boss.cookies.at(-1))); equal((await boss.ask("POST", "me/delete", { currentPassword: PASS, confirmUsername: name })).code, "owner_stays");
    for (let i = 0; i < 30; i++) s.db.prepare("INSERT INTO users (id, username, username_key, password_hash, created_at, password_changed_at) VALUES (?, ?, ?, 'x', ?, 1)").run(crypto.randomUUID(), `many${i}`, `many${i}`, Date.now() + 5000);
    const o = await boss.ask("GET", "admin/overview"); equal(o.data.accounts, 32); equal(o.data.games.length, 3); const p1 = (await boss.ask("GET", "admin/players")).data, p2 = (await boss.ask("GET", `admin/players?cursor=${p1.next}`)).data; equal(p1.players.length, 25); equal(p2.players.length, 7); equal(p2.next, null); equal(new Set([...p1.players, ...p2.players].map((p) => p.username)).size, 32); deepEqual(Object.keys(p1.players[0]), ["username", "joinedAt"]); equal((await boss.ask("GET", "admin/players?cursor=abc")).code, "invalid_cursor");
    s.clock.ahead = 31 * MIN; equal((await boss.ask("GET", "admin/overview")).status, 401); s.clock.ahead = 0; await boss.login(name); const to = (await first.ask("GET", "session")).data.accountRef; await rejects(cli(["owner:transfer", to], ["wrong"], s)); equal((await boss.ask("GET", "admin/overview")).status, 200);
    await cli(["owner:transfer", to], ["FirstOne"], s); equal((await boss.ask("GET", "admin/overview")).status, 401); equal((await first.ask("GET", "me/profile")).status, 401); await boss.login(name); equal((await boss.ask("GET", "admin/overview")).code, "forbidden"); await first.login("FirstOne"); equal((await first.ask("GET", "admin/overview")).status, 200);
  } finally { await s.clean(); }
});
test("a forgotten password, and a backup that can be put back", async () => {
  const s = await website(); let copy; try {
    const a = s.browser(), id = (await a.join("Forgetful")).data.accountRef; await a.save("path-puzzle", 0, { checkpoint: 3, stars: [2] }); await cli(["password:reset", id], [PASS2, PASS2], s); equal((await a.load("path-puzzle")).status, 401); equal((await s.browser().login("Forgetful", PASS2)).status, 200);
    await rejects(run(["password:reset", id], { env: { SITE_DATA: s.dir, SITE_ORIGIN: "https://example.test" }, print() {} })); ok((await cli(["accounts"], [], s)).includes(id));
    const file = (await cli(["backup", `${s.dir}/copies`], [], s)).slice(7), to = `${s.dir}/restored`; ok((await cli(["restore", file, to], [], s)).includes("1 accounts, 1 saves")); await rejects(cli(["restore", file, to], [], s)); copy = await website({ dir: to }); equal(copy.db.prepare("SELECT count(*) AS n FROM sessions").get().n, 0);
    const b = copy.browser(); await b.login("Forgetful", PASS2); deepEqual((await b.load("path-puzzle")).data.state, { checkpoint: 3, stars: [2] });
  } finally { await copy?.end(); await s.clean(); }
});
