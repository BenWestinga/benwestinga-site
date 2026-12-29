// The one database of the website: opening it, numbered migrations and transactions.
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const MIGRATIONS = join(dirname(fileURLToPath(import.meta.url)), "migrations");
export const dataDir = (env = process.env) => env.SITE_DATA || env.WRECK_DATA || join(homedir(), "benwestinga-site-data");
export const databaseFile = (dir) => join(dir, "site.db");

export function openDatabase(file, { migrate: update = true, readOnly = false, timeout = 1500 } = {}) {
  if (!readOnly && file !== ":memory:") mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file, { timeout, readOnly });
  try {
    db.exec("PRAGMA foreign_keys = ON");
    if (db.prepare("PRAGMA foreign_keys").get().foreign_keys !== 1) throw new Error("Foreign keys are not available");
    if (!readOnly) db.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL");
    if (update && !readOnly) migrate(db);
  } catch (error) { db.close(); throw error; }
  return db;
}

export function migrate(db) {
  const files = readdirSync(MIGRATIONS).filter((name) => /^\d{3}-.+\.sql$/.test(name)).sort(), done = [];
  const at = () => db.prepare("PRAGMA user_version").get().user_version;
  if (at() > files.length) throw new Error("This database was made by a newer version of the website. Nothing was changed.");
  files.forEach((name, i) => {
    if (Number(name.slice(0, 3)) !== i + 1) throw new Error(`Migration ${name} is out of order`);
    transaction(db, () => { // asked again inside, because another program may just have done it
      if (at() > i) return;
      db.exec(readFileSync(join(MIGRATIONS, name), "utf8")); db.exec(`PRAGMA user_version = ${i + 1}`); done.push(name);
    });
  });
  return done;
}

// Everything in it happens, or nothing. It takes the write lock first, so what it reads cannot change halfway.
export function transaction(db, run) {
  db.exec("BEGIN IMMEDIATE");
  try { const result = run(); db.exec("COMMIT"); return result; } catch (error) { if (db.isTransaction) db.exec("ROLLBACK"); throw error; }
}
