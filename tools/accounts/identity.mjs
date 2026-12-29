// Names, mail addresses and passwords. The same rules for the website and for the commands on this computer.
import { argon2, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

export class Problem extends Error { // something we can tell the player
  constructor(status, code, message, more = {}) { super(message); Object.assign(this, { status, code, more }); }
}

/* ---------- Names and mail addresses ---------- */
const RESERVED = new Set(["admin", "administrator", "owner", "support", "system", "guest", "moderator", "root", "bot", "help", "anonymous", "deleted"]);
export function cleanUsername(value) {
  const name = typeof value === "string" ? value.trim() : "";
  if (!/^[A-Za-z0-9_]{3,24}$/.test(name) || !/[A-Za-z0-9]/.test(name)) throw new Problem(400, "invalid_username", "Use 3 to 24 letters, digits or underscores for the username.", { field: "username" });
  if (RESERVED.has(name.toLowerCase())) throw new Problem(400, "reserved_username", "This username cannot be used.", { field: "username" });
  return { username: name, key: name.toLowerCase() };
}
export function cleanEmail(value) { // empty is fine. Dots and +tags stay as they are
  const email = value === undefined || value === null ? "" : typeof value === "string" ? value.trim() : "?";
  if (!email) return { email: null, key: null };
  const [, local, domain] = /^([A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64})@([A-Za-z0-9.-]+)$/.exec(email) || [];
  if (!local || email.length > 254 || /^\.|\.$|\.\./.test(local) || !/^(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z][A-Za-z0-9-]{0,61}[A-Za-z0-9]$/.test(domain)) throw new Problem(400, "invalid_email", "This is not a valid email address.", { field: "email" });
  return { email, key: email.toLowerCase() };
}

/* ---------- Passwords ---------- */
const COMMON = new Set(`passwordpassword password123password mypasswordispassword thisismypassword thisisapassword correcthorsebatterystaple
qwertyuiopasdfgh qwertyuiopasdfghjkl qwertyuiopasdfghjklzxcvbnm qwertyuiop123456 qwertyuiop1234567890 1234567890qwertyuiop 1qaz2wsx3edc4rfv 1q2w3e4r5t6y7u8i 1q2w3e4r5t6y7u8i9o0p
123456789012345 1234567890123456 12345678901234567890 123456789123456 123456789123456789 987654321098765 9876543210987654321 111222333444555 112233445566778899 abcdefghijklmno abcdefghijklmnop abcdefghijklmnopqrstuvwxyz
wachtwoordwachtwoord ditismijnwachtwoord mijnwachtwoordis welkomwelkomwelkom welkom123welkom123 geheimgeheimgeheim iloveyouiloveyou letmeinletmeinletmein administrator123 administratorpassword
passwordpassword1 password1234567 password12345678 password123456789 passw0rdpassw0rd qwertyqwertyqwerty qwerty123456789 minecraftminecraft fortnitefortnite benwestingabenwestinga benwestinga.com wreckandrollwreckandroll`.split(/\s+/));
export function checkPassword(value, names = []) {
  const no = (code, text) => { throw new Problem(400, code, text, { field: "password" }); };
  if (typeof value !== "string" || !value.isWellFormed()) no("invalid_password", "This password cannot be used.");
  const pass = value.normalize("NFC"), length = [...pass].length, plain = pass.toLowerCase(), bare = plain.replace(/[\s_.-]+/g, "");
  if (length < 15) no("password_short", "Use at least 15 characters. A few words in a row are easy to remember.");
  if (length > 128) no("password_long", "Use at most 128 characters.");
  if (COMMON.has(plain) || COMMON.has(bare) || /^(.{1,8}?)\1+$/su.test(plain) || names.some((n) => n && (plain === n.toLowerCase() || bare === n.toLowerCase()))) no("password_common", "This password is too easy to guess. Choose another one.");
  return pass;
}
// Argon2id of Node itself, with its own salt for each password. 46 MiB and 2 rounds is above the advice of OWASP (19 MiB, 2 rounds).
const COST = { memory: 47104, passes: 2, parallelism: 1 }, slow = promisify(argon2);
let busy = 0; const line = [];
async function calculate(message, nonce, cost) { // at most two at once, and a short line
  if (busy >= 2) { if (line.length >= 24) throw new Problem(503, "busy", "It is very busy. Try again in a moment.", { retryAfter: 3 }); await new Promise((go) => line.push(go)); } else busy++;
  try { return await slow("argon2id", { message, nonce, tagLength: 32, ...cost }); } finally { const next = line.shift(); if (next) next(); else busy--; }
}
const b64 = (bytes) => bytes.toString("base64").replace(/=+$/, "");
export async function hashPassword(pass, cost = COST) {
  const salt = randomBytes(16), hash = await calculate(pass.normalize("NFC"), salt, cost);
  return `$argon2id$v=19$m=${cost.memory},t=${cost.passes},p=${cost.parallelism}$${b64(salt)}$${b64(hash)}`;
}
export async function verifyPassword(pass, stored) {
  const [, m, t, p, salt, hash] = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/.exec(stored), good = Buffer.from(hash, "base64");
  if (typeof pass !== "string" || pass.length > 1000) pass = "";
  const mine = await calculate(pass.normalize("NFC"), Buffer.from(salt, "base64"), { memory: Number(m), passes: Number(t), parallelism: Number(p) });
  return mine.length === good.length && timingSafeEqual(mine, good);
}
export const outdated = (stored) => !stored.startsWith(`$argon2id$v=19$m=${COST.memory},t=${COST.passes},p=${COST.parallelism}$`);
