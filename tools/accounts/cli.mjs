// Commands for whoever has this computer in front of them. None of this can be done from a browser.
//   node tools/accounts/cli.mjs help
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { backup } from "node:sqlite";
import { openDatabase, databaseFile, transaction } from "./db.mjs";
import { Problem, cleanUsername, cleanEmail, checkPassword, hashPassword } from "./identity.mjs";
import { bindOwner, insertUser, logEvent, forget } from "./service.mjs";
import { configFrom } from "../serve.mjs";

const HELP = `node tools/accounts/cli.mjs <command>

  migrate                      make the database, or bring it up to date
  owner:create [--username X]  make the account of the owner (once)
  owner:status                 is there an owner?
  owner:transfer <account id>  give the site to an account that exists
  accounts                     all accounts with their id
  password:reset <account id>  a new password for somebody who forgot it
  backup <folder>              a safe copy, also while the website runs
  restore <file> <new folder>  put a copy in a new, empty folder

The database is in SITE_DATA (or WRECK_DATA).`;
const stop = (text) => { throw new Problem(400, "stopped", text); };

export async function run(args, { env = process.env, print = console.log, ask, askHidden, now = Date.now } = {}) {
  const [command, ...rest] = args, config = configFrom(env), file = databaseFile(config.dir);
  const withDb = async (work, options) => { const db = openDatabase(file, options); try { return await work(db); } finally { db.close(); } };
  const newPassword = async (names) => {
    const pass = checkPassword(await askHidden("New password (at least 15 characters, you do not see what you type): "), names);
    if (pass !== (await askHidden("The same password again: ")).normalize("NFC")) stop("These two are not the same. Nothing was changed."); return pass;
  };
  const byId = (db, id) => (id && db.prepare("SELECT id, username, created_at FROM users WHERE id = ?").get(id)) || stop("There is no account with this id. Use the command: accounts");
  const owner = (db) => db.prepare("SELECT u.id, u.username FROM site_owner o JOIN users u ON u.id = o.user_id").get();
  const COMMANDS = {
    migrate: () => withDb((db) => print(`The database is up to date (version ${db.prepare("PRAGMA user_version").get().user_version}).`)),
    "owner:status": async () => { if (!existsSync(file)) return print("Owner: none (there is no database yet)"); await withDb((db) => print(`Owner: ${owner(db)?.username || "none"}`)); },
    "owner:create": () => withDb(async (db) => {
      if (owner(db)) stop("There is an owner already. Nothing was changed.");
      const given = rest[0] === "--username" ? rest[1] : "", { username, key } = cleanUsername(given || await ask("Username: ")); if (given) print(`Username: ${username}`);
      const { email, key: emailKey } = cleanEmail(await ask("Email (not needed, just press Enter): ")), hash = await hashPassword(await newPassword([username, email]));
      transaction(db, () => { if (owner(db)) stop("There is an owner already. Nothing was changed."); const id = insertUser(db, { username, key, email, emailKey, hash }, now()); bindOwner(db, id, now()); logEvent(db, "owner_create", "ok", now()); });
      print(`Done. ${username} is the owner. Sign in on the website with this name and your password.`);
    }),
    "owner:transfer": () => withDb(async (db) => {
      const to = byId(db, rest[0]), from = owner(db); if (from?.id === to.id) stop("This account is the owner already.");
      print(`From: ${from ? `${from.username} (${from.id})` : "nobody"}\nTo:   ${to.username} (${to.id}), joined ${new Date(to.created_at).toISOString().slice(0, 10)}\nBoth accounts will be signed out everywhere.`);
      if (await ask(`Type the username ${to.username} to go on: `) !== to.username) stop("Stopped. Nothing was changed.");
      transaction(db, () => { if (owner(db)?.id !== from?.id) stop("The owner changed in the meantime. Nothing was changed."); byId(db, to.id); bindOwner(db, to.id, now(), true); for (const a of [from, to]) if (a) forget(db, a.id); logEvent(db, "owner_transfer", "ok", now()); });
      print(`Done. ${to.username} is the owner now.`);
    }),
    accounts: () => withDb((db) => { const all = db.prepare("SELECT id, username, created_at FROM users ORDER BY created_at LIMIT 1000").all(); for (const a of all) print(`${a.id}  ${new Date(a.created_at).toISOString().slice(0, 10)}  ${a.username}`); print(`${all.length} accounts`); }),
    "password:reset": () => { if (!config.local) stop("This only works for the website on this computer."); return withDb(async (db) => {
      const a = byId(db, rest[0]), { email } = db.prepare("SELECT email FROM users WHERE id = ?").get(a.id); print(`A new password for ${a.username} (${a.id})`); const hash = await hashPassword(await newPassword([a.username, email]));
      transaction(db, () => { byId(db, a.id); db.prepare("UPDATE users SET password_hash = ?, password_changed_at = ?, auth_version = auth_version + 1 WHERE id = ?").run(hash, now(), a.id); forget(db, a.id); logEvent(db, "password_reset", "ok", now()); });
      print("Done. This account is signed out everywhere.");
    }); },
    backup: () => { if (!rest[0]) stop("Say in which folder"); const folder = resolve(rest[0]), to = join(folder, `site-${new Date(now()).toISOString().replace(/[:.]/g, "-")}.db`); mkdirSync(folder, { recursive: true }); return withDb(async (db) => { await backup(db, to); print(`Saved: ${to}`); }, { migrate: false }); },
    restore: () => {
      const [from, folder] = rest; if (!from || !folder || !existsSync(from) || !statSync(from).isFile()) stop("Say which file, and in which new folder");
      if (existsSync(folder) && readdirSync(folder).length) stop("That folder is not empty. Nothing was changed."); mkdirSync(folder, { recursive: true }); const to = databaseFile(resolve(folder)); copyFileSync(from, to);
      const db = openDatabase(to); try {
        if (db.prepare("PRAGMA integrity_check").get().integrity_check !== "ok" || db.prepare("PRAGMA foreign_key_check").all().length) stop("This copy is damaged. Do not use it.");
        db.exec("DELETE FROM sessions"); print(`Restored: ${db.prepare("SELECT count(*) AS n FROM users").get().n} accounts, ${db.prepare("SELECT count(*) AS n FROM game_saves").get().n} saves. Everybody has to sign in again.\nStart the website with SITE_DATA=${resolve(folder)} to look at it.`);
      } finally { db.close(); }
    },
  };
  if (!Object.hasOwn(COMMANDS, command || "")) return print(HELP); await COMMANDS[command]();
}

// Asking in the terminal. Hidden: nothing of what you type is shown, not even stars.
export function question(text, hidden) {
  const input = process.stdin; if (!input.isTTY) stop("Run this in a terminal window.");
  return new Promise((done, fail) => {
    process.stdout.write(text); let typed = ""; input.setRawMode(true); input.setEncoding("utf8"); input.resume();
    const end = (error) => { input.off("data", data); input.setRawMode(false); input.pause(); process.stdout.write("\n"); if (error) fail(error); else done(typed); };
    function data(part) {
      if (part.startsWith("\u001b")) return; // arrows and such
      for (const c of part) { if (c === "\r" || c === "\n") return end(); if (c === "\u0003") return end(new Problem(400, "stopped", "Stopped. Nothing was changed.")); if (c === "\u007f" || c === "\b") { if (typed) { typed = [...typed].slice(0, -1).join(""); if (!hidden) process.stdout.write("\b \b"); } } else if (c >= " ") { typed += c; if (!hidden) process.stdout.write(c); } }
    }
    input.on("data", data);
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run(process.argv.slice(2), { ask: async (t) => (await question(t, false)).trim(), askHidden: (t) => question(t, true) }).catch((error) => { console.error(error instanceof Problem ? error.message : error.errcode === 5 ? "The database is busy. Try again." : `Failed: ${error.message}`); process.exitCode = 1; });
}
