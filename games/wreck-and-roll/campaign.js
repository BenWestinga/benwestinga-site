// The rules of the Campaign: sailing, islands, people, quests, secrets, bosses and special nights.
// The raft always stays around (4.5, 4.5) and never turns: the world moves and turns around it.
// S.sea.x and y say where that spot lies in the world, S.sea.a which way the front of the raft points (0 is north, clockwise).
import { ITEMS, MONSTERS } from "./data.js";
import { WORLD, START, CELL, ZONES, zoneAt, PARTS, RESOURCES, PLACES, KEYS, RELICS, FACES, QUESTS, MAIN, TRADES, BOUNTIES, NIGHTS, EVENTS, onLand, nodesOf, ringOf } from "./world.js";
import { CENTER, key, roll, pick, weighted, emit, fail, have, canPay, pay, give, alive, heal, count, drop, spawnMonster, near as nearBlock, unlock } from "./sim.js";

export const DAY = 180, MAPSIZE = WORLD / CELL;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// From a spot next to the raft to the same spot in the world, and back.
export function toWorld(S, x, y) { const s = S.sea, c = Math.cos(s.a), n = Math.sin(s.a), u = x - CENTER, v = y - CENTER; return { x: s.x + CENTER + u * c - v * n, y: s.y + CENTER + u * n + v * c }; }
export function toLocal(S, x, y) { const s = S.sea, c = Math.cos(s.a), n = Math.sin(s.a), u = x - s.x - CENTER, v = y - s.y - CENTER; return { x: CENTER + u * c + v * n, y: CENTER - u * n + v * c }; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const HINTS = [
  "Fish first. Always fish first.", "Have you squeezed the duck? It is far to the south-east. Nobody squeezes the duck.", "A bell, a compass, a mask, a crown. Four empty places on one small rock, north-west in the dark.",
  "After the night of the lanterns, look between the rust and the ice. Only that day.", "The frozen lady holds a key that does not belong to her. It fits a door you saw on your first day.",
  "The clock wants wheels, cold and heat. Six, four and four.", "A radar hears two things that my eyes do not see.", "I count the signs: one line, two lines, three lines, four lines.", "Three spires sing. The sleeper hears them.", "I was here before you. I will be here after you. Do you have a biscuit?",
];

export function begin(S) {
  S.chart = new Uint8Array(MAPSIZE * MAPSIZE);
  S.sea = {
    x: START.x - CENTER, y: START.y - CENTER, a: 0, v: 0, w: 0, vx: 0, vy: 0, zone: "tropic", threat: 1, parts: {}, flags: {}, done: {}, quests: { m1: 1 }, counts: {}, kills: {}, nodes: {}, camps: {}, found: {}, marks: [], faces: [],
    night: "calm", sky: "clear", lantern: -1, event: null, merchant: { x: 330, y: 470, tx: 330, ty: 470 }, stranger: null, hint: 0, bounty: null, sold: {}, fight: null, beacon: "start", drift: 0, tick: 0, bolt: 2,
  };
  S.left = S.long = DAY;
  S.blocks.set(key(4, 2), { id: S.nextId++, type: "helm", x: 4, y: 2, lvl: 1, hp: 200, max: 200, cd: 0, crop: null, by: 0, rot: 0 });
  for (const [id, n, x, y] of [["wood", 2, 5.8, 5.6], ["wood", 1, 1.1, 6.9], ["coconut", 1, 8.3, 3.1], ["wood", 1, -1.5, .4], ["wood", 1, 9.6, 8.8], ["wood", 1, 6.7, -3.2], ["wood", 1, -4, -7], ["wood", 1, 11, -9], ["wood", 2, 3, -14]]) float(S, id, n, x, y);
  look(S);
}
const float = (S, item, n, x, y) => S.loot.push({ id: S.nextId++, item, n, x, y, z: 0, vx: 0, vy: 0, vz: 0, life: 1e9 });

/* ---------- Which places are close, and what stands there ---------- */
const caches = new WeakMap();
const HARD = { npc: .35, chest: .5, gate: 1, machine: .8, altar: 1.05, beacon: .55, stone: .5, totem: .5, poke: .7, board: .4 };
export const zoneNow = (S) => ZONES[S.sea.zone];
export function visible(S, p) {
  if (p.hidden === "radar") return !!S.sea.parts.radar;
  if (p.hidden === "lantern") return S.day && S.sea.lantern === S.night;
  return true;
}
function barge(S, c) { // the merchant's boat is a small place that moves
  const m = S.sea.merchant; c.barge ||= { id: "barge", name: "Merchant barge", barge: 1, r: 3.4, x: 0, y: 0, things: [{ t: "npc", id: "merchant", who: "merchant", name: "Salty Gus", look: "fisher", x: 0, y: -.6, lines: ["Everything is for sale. Except the boat. And me.", "I go where the wind goes. The wind has no idea either."], trades: ["here"] }] };
  c.barge.x = m.x; c.barge.y = m.y; return c.barge;
}
// All places close to the raft that exist right now.
export function nearPlaces(S) {
  const s = S.sea; let c = caches.get(S);
  if (!c) caches.set(S, c = { x: 1e9, y: 1e9, list: [] });
  if (Math.abs(c.x - s.x) + Math.abs(c.y - s.y) > 3) { c.x = s.x; c.y = s.y; c.list = Object.values(PLACES).filter((p) => Math.hypot(p.x - s.x - CENTER, p.y - s.y - CENTER) < 62 + p.r); }
  const boat = barge(S, c);
  return [...c.list.filter((p) => visible(S, p)), ...(Math.hypot(boat.x - s.x - CENTER, boat.y - s.y - CENTER) < 60 ? [boat] : [])];
}
const RAID = (level) => ["raider", "raider", "gunner", ...(level >= 4 ? ["raider"] : []), ...(level >= 8 ? ["brute"] : []), ...(level >= 12 ? ["hunter"] : [])];
export function thingsOf(S, p) {
  const f = S.sea.flags, e = S.sea.event, list = p.things.filter((t) => (!t.when || f[t.when]) && !(t.until && f[t.until]) && !(t.t === "dig" && !f[t.needs]));
  if (S.sea.stranger === p.id) list.push({ t: "npc", id: "stranger", who: "stranger", look: "stranger", name: "A stranger", x: p.r * .45, y: p.r * .4, lines: [HINTS[S.sea.hint % HINTS.length]] });
  if (e?.kind === "raid" && e.place === p.id) list.push({ t: "camp", id: "raid", x: 0, y: .5, guards: RAID(ZONES[zoneAt(p.x, p.y)].level) });
  return list;
}
export const nodeReady = (S, n) => !(S.sea.nodes[n.id]?.[0] <= 0);
function solidAt(S, p, x, y, r = 0) { // x and y in world coordinates
  for (const t of thingsOf(S, p)) {
    if (t.t === "gate" ? !S.sea.done[t.id] : t.r || HARD[t.t]) if (Math.hypot(p.x + t.x - x, p.y + t.y - y) < (t.t === "deco" ? t.r : HARD[t.t]) + r) return true;
    if (t.ring) for (const q of p.rings?.[t.id] || (p.rings = { ...p.rings, [t.id]: ringOf(p, t) })[t.id]) if (Math.hypot(p.x + q.x - x, p.y + q.y - y) < .5 + r) return true;
  }
  if (!p.barge) for (const n of nodesOf(p)) if (Math.abs(n.x - x) < 1.2 && Math.abs(n.y - y) < 1.2 && nodeReady(S, n) && RESOURCES[n.type].r && Math.hypot(n.x - x, n.y - y) < RESOURCES[n.type].r + r) return true;
  return false;
}
// Can a player be here? On the raft, on land, or in the water not too far from one of them.
export function canStand(S, x, y) {
  if (S.floor.has(key(x, y))) return true;
  const { x: wx, y: wy } = toWorld(S, x, y); let ok = Math.hypot(x - CENTER, y - CENTER) < 16;
  for (const p of nearPlaces(S)) {
    const d = Math.hypot(p.x - wx, p.y - wy); if (d > p.r * 1.25 + 5) continue;
    ok = true; if (d < p.r * 1.25 + 1 && solidAt(S, p, wx, wy, .26)) return false;
  }
  return ok;
}
const landAt = (S, x, y, reefs) => { const w = toWorld(S, x, y); return nearPlaces(S).find((p) => (reefs || !p.reef) && onLand(p, w.x, w.y)); };
export const dry = (S, x, y) => !!landAt(S, x, y, false);
export const landUnder = (S, x, y) => !!landAt(S, x, y, true);
export const ashore = (S, p) => !S.floor.has(key(p.x, p.y)) && dry(S, p.x, p.y);

/* ---------- Sailing ---------- */
export const shipSpeed = (S) => 6 * (S.sea.parts.mast ? 1.35 : 1) * (S.sea.parts.motor ? 1.35 : 1) * (S.sea.sky === "wind" ? 1.25 : 1);
export function steer(S, p) {
  if (p.steer) { p.steer = false; return; }
  if (!nearHelm(S, p)) return fail(S, p, "Stand next to the steering wheel");
  if (!S.day) return fail(S, p, "You cannot sail at night");
  if (S.sea.fight) return fail(S, p, "Not during a fight");
  if (S.players.some((q) => q.steer && !q.away)) return fail(S, p, "Someone else is steering");
  p.steer = true; p.fish = 0; p.swing = 0; emit(S, "steer", { who: p.id });
}
// At the wheel you walk to your place behind it by yourself. True once you stand there.
export function takeWheel(S, p, dt) {
  const b = nearHelm(S, p); if (!b) { p.steer = false; return false; }
  const x = b.x + .5 - p.x, y = b.y + 1.32 - p.y, d = Math.hypot(x, y);
  if (d < .04) { p.walk = 0; p.fx = 0; p.fy = -1; return true; }
  const go = Math.min(d, 3.6 * dt); p.x += x / d * go; p.y += y / d * go; p.walk += dt * 11; p.fx = x / d; p.fy = y / d; return false;
}
const nearHelm = (S, p) => [...S.blocks.values()].find((b) => b.type === "helm" && Math.hypot(b.x + .5 - p.x, b.y + .5 - p.y) < 1.7);
function touching(S, x, y, turn) { // how many planks lie on land when the raft is here
  const e = S.sea.event?.kind === "ship" && S.sea.event, near = nearPlaces(S).filter((p) => Math.hypot(p.x - x - CENTER, p.y - y - CENTER) < p.r * 1.25 + 30); if (!e && !near.length) return 0;
  const c = Math.cos(turn), n = Math.sin(turn); let hits = 0;
  for (const k of S.floor.keys()) {
    const i = k.indexOf(","), u = +k.slice(0, i) + .5 - CENTER, v = +k.slice(i + 1) + .5 - CENTER, wx = x + CENTER + u * c - v * n, wy = y + CENTER + u * n + v * c;
    for (const p of near) if (onLand(p, wx, wy)) hits++;
    if (e && Math.hypot(wx - e.x, wy - e.y) < 2.6) hits++;
  }
  return hits;
}
const mayEnter = (S, zone) => { const z = ZONES[zone]; return (!z.needs || S.sea.parts[z.needs]) && (!z.flag || S.sea.flags[z.flag]); };
function trySail(S, dx, dy, da = 0) {
  const s = S.sea, x = s.x + dx, y = s.y + dy, cx = x + CENTER, cy = y + CENTER, zone = zoneAt(cx, cy);
  if (cx < 14 || cy < 14 || cx > WORLD - 14 || cy > WORLD - 14) { stop(S, "Here be nothing. This is the end of the sea."); return false; }
  if (zone !== s.zone && !mayEnter(S, zone)) { stop(S, ZONES[zone].stop); return false; }
  const now = touching(S, x, y, s.a + da);
  if (now && now >= touching(S, s.x, s.y, s.a)) return false;
  shift(S, dx, dy, da);
  if (zone !== s.zone) { s.zone = zone; emit(S, "zone", { zone }); if (!s.flags[`zone.${zone}`]) { s.flags[`zone.${zone}`] = 1; count(S, "zones"); } }
  return true;
}
function stop(S, text) { if ((S.sea.told || 0) < S.time) { S.sea.told = S.time + 4; for (const p of alive(S)) emit(S, "no", { who: p.id, text }); emit(S, "bump", {}); } }
// Everything that is not on the raft keeps its place in the world. What sits on the deck comes along, and so does a monster that is after you.
const aboard = (S, o) => S.floor.has(key(o.x, o.y)) || o.chase && Math.hypot(o.x - CENTER, o.y - CENTER) < 9;
function shift(S, dx, dy, da) {
  const free = [...S.mobs, ...S.shots, ...S.loot, ...S.players].filter((o) => !aboard(S, o)).map((o) => [o, toWorld(S, o.x, o.y)]), c = Math.cos(da), n = Math.sin(da);
  S.sea.x += dx; S.sea.y += dy; S.sea.a += da;
  for (const [o, w] of free) { Object.assign(o, toLocal(S, w.x, w.y)); if (da && o.vx !== undefined) { const { vx, vy } = o; o.vx = vx * c + vy * n; o.vy = vy * c - vx * n; if (o.angle !== undefined) o.angle += da; } }
  const way = Math.hypot(dx, dy); S.sea.drift += way; count(S, "sailed", way);
}
// A raft is no car: the wheel only turns it, faster when you have speed, and it glides on for a while. There is no reverse.
function sail(S, inputs, dt) {
  const s = S.sea, i = S.players.findIndex((p) => p.steer && !p.away && !p.down), p = S.players[i], top = shipSpeed(S); let wheel = 0, gas = 0, brake = 0;
  if (p && (!nearHelm(S, p) || !S.day || s.fight)) p.steer = false;
  if (p?.steer && takeWheel(S, p, dt)) {
    const { x = 0, y = 0 } = inputs[i] || {}, soft = (v) => Math.abs(v) < .18 ? 0 : clamp(v, -1, 1); wheel = soft(x); gas = Math.max(0, soft(-y)); brake = Math.max(0, soft(y));
    if ((gas || wheel) && alive(S).some((q) => !S.floor.has(key(q.x, q.y)))) { stop(S, "Wait until everybody is on board"); wheel = gas = 0; }
  }
  const ease = (rate) => 1 - Math.exp(-rate * dt);
  s.v += (gas * top - s.v) * ease(gas * top > s.v ? .9 : !p?.steer ? 2.6 : brake ? 2.2 : .45);
  s.w += (wheel * (.32 + .48 * Math.min(1, s.v / 4)) - s.w) * ease(3.2);
  if (s.v < .04) s.v = 0; if (Math.abs(s.w) < .004) s.w = 0;
  const k = ease(2.2), hx = Math.sin(s.a), hy = -Math.cos(s.a); s.vx += (hx * s.v - s.vx) * k; s.vy += (hy * s.v - s.vy) * k; // in a bend it slides a little
  if (!s.v && Math.abs(s.vx) + Math.abs(s.vy) < .05) s.vx = s.vy = 0;
  if (s.w && !trySail(S, 0, 0, s.w * dt)) { // no room to turn: the coast pushes the raft away
    const near = nearPlaces(S).filter((q) => q.r).sort((q, r) => Math.hypot(q.x - s.x - CENTER, q.y - s.y - CENTER) - q.r - Math.hypot(r.x - s.x - CENTER, r.y - s.y - CENTER) + r.r)[0], from = s.event?.kind === "ship" && Math.hypot(s.event.x - s.x - CENTER, s.event.y - s.y - CENTER) < 12 ? s.event : near;
    const ox = s.x + CENTER - (from?.x ?? 0), oy = s.y + CENTER - (from?.y ?? 0), l = Math.hypot(ox, oy) || 1; if (!trySail(S, ox / l * 1.6 * dt, oy / l * 1.6 * dt, s.w * dt)) trySail(S, ox / l * 1.6 * dt, oy / l * 1.6 * dt);
  }
  if (!s.vx && !s.vy) return;
  if (!trySail(S, s.vx * dt, s.vy * dt)) { // slide along the coast
    const fast = Math.hypot(s.vx, s.vy), x = trySail(S, s.vx * dt, 0), y = !x && trySail(S, 0, s.vy * dt); if (fast > 2.5) emit(S, "bump", { hard: 1 });
    if (!x) s.vx = 0; if (!y) s.vy = 0; s.v = Math.min(s.v, Math.max(0, s.vx * hx + s.vy * hy));
  }
  if (s.drift > 7) { s.drift = 0; flotsam(S); boarders(S); }
}
function flotsam(S) { // something floats by
  const s = S.sea; if (S.loot.length > 40 || roll(S, "sea") > .75) return;
  const x = CENTER + (roll(S, "sea") - .5) * 26, y = CENTER - 24, zone = zoneNow(S); if (landUnder(S, x, y)) return;
  const special = { mist: "pearl", scrap: "gearwheel", marsh: "spore", ice: "frost", fire: "ember", abyss: "ink" }[s.zone], id = weighted(S, "sea", [["wood", 7], ["coconut", 1], ["fish", 1], ["slime", 1.5], ...(zone.level >= 4 ? [["iron", 1.5]] : []), ...(special ? [[special, .7]] : [])]);
  float(S, id, id === "wood" ? 2 : 1, x, y);
}
function boarders(S) { // now and then something swims up to a sailing raft, so you are never quite safe at the wheel
  const s = S.sea; s.calm = (s.calm ?? 14) - 1; if (s.calm > 0 || S.night < 1 || S.left < 15 || s.fight || S.mobs.some((m) => m.chase)) return;
  s.calm = 14 + Math.floor(roll(S, "sea") * 10); const n = 2 + (s.threat > 5) + (s.threat > 11);
  for (let i = 0; i < n; i++) Object.assign(spawnMonster(S, pick(S, "sea", zoneNow(S).mobs), "normal", CENTER + (roll(S, "sea") - .5) * 9, CENTER - 8, s.threat), { chase: 1 });
  emit(S, "boarders", {});
}
export const netted = (S, l) => ITEMS[l.item].kind === "mat" && l.life > 1e6 && [...S.blocks.values()].some((b) => b.type === "driftNet" && Math.hypot(b.x + .5 - l.x, b.y + .5 - l.y) < 3 + b.lvl);

/* ---------- The chart ---------- */
export const sight = (S) => ((S.sea.parts.telescope ? 36 : 24) + (S.sea.parts.radar ? 14 : 0)) * (zoneNow(S).fog > .6 || zoneNow(S).dark ? .7 : 1);
// Draws what you can see on the chart. The second player's computer does this by itself too.
export function look(S) {
  const r = sight(S), cx = S.sea.x + CENTER, cy = S.sea.y + CENTER, n = Math.ceil(r / CELL); let fresh = 0;
  for (let j = Math.floor(cy / CELL) - n; j <= cy / CELL + n; j++) for (let i = Math.floor(cx / CELL) - n; i <= cx / CELL + n; i++) {
    if (i < 0 || j < 0 || i >= MAPSIZE || j >= MAPSIZE || S.chart[j * MAPSIZE + i] || Math.hypot((i + .5) * CELL - cx, (j + .5) * CELL - cy) > r) continue;
    S.chart[j * MAPSIZE + i] = 1; fresh++;
  }
  return fresh;
}
function discover(S) {
  const s = S.sea, cx = s.x + CENTER, cy = s.y + CENTER, r = sight(S);
  for (const p of nearPlaces(S)) {
    if (s.found[p.id] || p.barge || Math.hypot(p.x - cx, p.y - cy) > p.r + (p.hidden === 1 ? 9 : r * .7)) continue;
    s.found[p.id] = 1; count(S, "places"); if (p.hidden) count(S, "hiddenPlaces"); S.xp += 6 + zoneNow(S).level * 4; emit(S, "found", { id: p.id, name: p.name });
  }
}
export const packChart = (c) => { let t = ""; for (let i = 0; i < c.length; i += 4) t += (c[i] | c[i + 1] << 1 | c[i + 2] << 2 | c[i + 3] << 3).toString(16); return t; };
export const unpackChart = (t) => { const c = new Uint8Array(MAPSIZE * MAPSIZE); for (let i = 0; i < t.length; i++) { const v = parseInt(t[i], 16); for (let k = 0; k < 4; k++) c[i * 4 + k] = v >> k & 1; } return c; };
export function mark(S, x, y, kind) { // click again on a marker to take it away
  const m = S.sea.marks, old = m.findIndex((o) => Math.hypot(o[0] - x, o[1] - y) < 9);
  if (old >= 0) m.splice(old, 1); else if (m.length < 30) m.push([Math.round(clamp(x, 0, WORLD)), Math.round(clamp(y, 0, WORLD)), clamp(kind | 0, 0, 4)]);
}

/* ---------- Guards: they live somewhere and leave you alone until you come close ---------- */
function guards(S) {
  const s = S.sea, team = alive(S).map((q) => toWorld(S, q.x, q.y)), far = (p, r) => !team.some((q) => dist(p, q) < r + p.r);
  for (const p of nearPlaces(S)) {
    const away = far(p, 34); if (away && far(p, 46)) { if (S.mobs.some((m) => m.at === p.id && !m.altar)) S.mobs = S.mobs.filter((m) => m.at !== p.id || m.altar); continue; }
    if (away) continue;
    for (const t of thingsOf(S, p)) {
      if (t.t !== "camp" || s.camps[t.id] > S.night || S.mobs.some((m) => m.camp === t.id)) continue;
      const lvl = Math.max(1, ZONES[zoneAt(p.x, p.y)].level + Math.min(3, Math.floor(S.night / 8)));
      t.guards.forEach((type, i) => { const a = i / t.guards.length * 6.28, home = [p.x + t.x + Math.cos(a) * 1.7, p.y + t.y + Math.sin(a) * 1.7], at = toLocal(S, ...home), m = spawnMonster(S, type, i === 3 ? "large" : "normal", at.x, at.y, lvl); Object.assign(m, { home, camp: t.id, at: p.id, mad: 0 }); });
    }
  }
}
export function idle(S, m, dt) { // true = nothing to fight, so walk around at home
  const s = S.sea, home = toLocal(S, ...m.home), away = dist(m, home);
  if (m.altar) { // a boss you woke up yourself
    m.gone = alive(S).some((p) => dist(p, home) < 30) ? 0 : (m.gone || 0) + dt;
    const far = Math.min(6.5, (PLACES[m.at]?.r || 8) * .62); if (away > far) { m.x += (home.x - m.x) / away * (away - far); m.y += (home.y - m.y) / away * (away - far); } // it stays on its island
    if (m.gone > 6) { m.dead = true; s.fight = null; emit(S, "calm", { name: m.name }); }
    return false;
  }
  m.mad = Math.max(0, (m.mad || 0) - dt); m.tired = Math.max(0, (m.tired || 0) - dt);
  if (away > 17) { m.tired = 4; m.mad = 0; }
  if (!m.tired) { if (alive(S).some((p) => p.hidden <= 0 && dist(p, m) < 5.5 && dist(p, home) < 13)) m.mad = 3; if (m.mad > 0) return false; }
  m.hp = Math.min(m.max, m.hp + m.max * .1 * dt);
  const gx = home.x + Math.cos(m.t * .3 + m.id) * .9 - m.x, gy = home.y + Math.sin(m.t * .37 + m.id) * .9 - m.y, d = Math.hypot(gx, gy);
  if (d > .15) { m.angle = Math.atan2(gx, gy); const v = Math.min(d, m.speed * (away > 3 ? 1.2 : .35) * dt); m.x += gx / d * v; m.y += gy / d * v; }
  return true;
}
export function killed(S, m) {
  const s = S.sea, b = s.bounty; s.kills[m.type] = (s.kills[m.type] || 0) + 1;
  if (b && !b.paid && b.who === m.type && b.have < b.n) { b.have++; if (b.have === b.n) emit(S, "news", { text: "Bounty complete", small: "Collect it at the board in Driftwood Market" }); }
  if (m.altar) { s.fight = null; s.done[m.altar] = 1; s.flags[`boss.${m.type}`] = 1; count(S, "seaBosses"); if (MONSTERS[m.type].secret) count(S, "secrets"); }
  if (m.camp && !S.mobs.some((o) => o.camp === m.camp && o !== m && !o.dead)) {
    s.camps[m.camp] = S.night + 4; count(S, "camps");
    if (m.camp === "raid") { s.event = null; count(S, "raids"); for (const id of ["iron", "iron", "gold"]) drop(S, m, id, 2); emit(S, "news", { text: "The raiders are gone", small: "The people here will remember this" }); return; }
    const t = PLACES[m.at]?.things.find((q) => q.id === m.camp); if (t?.flag) s.flags[t.flag] = 1;
    emit(S, "news", { text: "All clear", small: PLACES[m.at]?.name || "" });
  }
}

/* ---------- Chopping and mining ---------- */
export function chop(S, p, w) {
  const wx = p.x + S.sea.x, wy = p.y + S.sea.y; let best = null, least = 1.55;
  for (const q of nearPlaces(S)) {
    if (q.barge || Math.hypot(q.x - wx, q.y - wy) > q.r * 1.3 + 2) continue;
    for (const n of nodesOf(q)) { if (!nodeReady(S, n)) continue; const dx = n.x - wx, dy = n.y - wy, d = Math.hypot(dx, dy) - RESOURCES[n.type].r; if (d < least && (dx * p.fx + dy * p.fy) / (Math.hypot(dx, dy) || 1) > -.2) { least = d; best = n; } }
  }
  if (!best) return false;
  const kind = RESOURCES[best.type], state = S.sea.nodes[best.id] ||= [kind.hits, 0], wood = kind.gives[0] === "wood", x = best.x - S.sea.x, y = best.y - S.sea.y, d = Math.hypot(x - p.x, y - p.y) || 1;
  p.fx = (x - p.x) / d; p.fy = (y - p.y) / d;
  state[0] -= (wood ? w.kind === "axe" : w.kind === "hammer") ? 2 : 1; emit(S, "chop", { x, y, node: best.type, id: best.id });
  if (state[0] > 0) return true;
  state[0] = 0; state[1] = S.night + 3; count(S, wood ? "chopped" : "mined"); emit(S, "fell", { x, y, node: best.type });
  const from = { x, y }; drop(S, from, ...kind.gives); if (kind.extra && roll(S, "sea") < kind.extra[1]) drop(S, from, kind.extra[0]);
  return true;
}
export const catchOf = (S) => { const id = { mist: "pearl", abyss: "ink", ice: "frost" }[S.sea.zone]; return id && roll(S, "sea") < .12 ? id : null; };

/* ---------- People, chests, machines ---------- */
const reach = (t) => (t.t === "deco" ? 0 : HARD[t.t] || .2) + 1.15;
const VERB = { npc: (t) => `Talk to ${t.name}`, chest: () => "Open the chest", gate: () => "Open the door", machine: (t) => `Look at the ${t.name.toLowerCase()}`, altar: () => "Look closer", beacon: () => "Light the beacon", stone: () => "Read", note: () => "Read the note", dig: () => "Dig here", totem: (t) => `Turn the face: ${t.sign.toLowerCase()}`, poke: () => "Squeeze", board: () => "Read the board" };
function reachable(S, p) { // the closest thing you can use
  const s = S.sea, { x: wx, y: wy } = toWorld(S, p.x, p.y); let best = null, least = 9;
  for (const q of nearPlaces(S)) {
    if (Math.hypot(q.x - wx, q.y - wy) > q.r * 1.3 + 3) continue;
    for (const t of thingsOf(S, q)) {
      if (!VERB[t.t] || s.done[t.id] && !["npc", "stone", "note", "board"].includes(t.t) || t.t === "totem" && s.flags.faces) continue;
      const d = Math.hypot(q.x + t.x - wx, q.y + t.y - wy); if (d < reach(t) && d < least) { least = d; best = { t, place: q }; }
    }
  }
  const e = s.event;
  if (!best && e && (e.kind === "ship" || e.kind === "treasure") && Math.hypot(e.x - wx, e.y - wy) < (e.kind === "ship" ? 6 : 4)) best = { t: { t: "event", id: "event", x: 0, y: 0, name: EVENTS[e.kind].name }, place: e };
  return best;
}
export function focus(S, p) {
  if (p.steer) return { kind: "steer", text: "Let go of the wheel", x: p.x, y: p.y, h: 2.1 };
  const r = reachable(S, p);
  if (r) return { kind: "touch", id: r.t.id, thing: r.t, text: r.t.t === "event" ? r.place.kind === "ship" ? "Help the ship" : "Grab the treasure" : VERB[r.t.t](r.t), ...toLocal(S, r.place.x + r.t.x, r.place.y + r.t.y), h: { machine: 2.2, altar: 1.6, npc: 1.8 }[r.t.t] || 1.4 };
  const b = nearHelm(S, p); if (b && !S.sea.fight) return { kind: "steer", text: S.day ? "Sail" : "You cannot sail at night", x: b.x + .5, y: b.y + .5, h: 1.9 };
  return null;
}
export const findThing = (id) => { for (const p of Object.values(PLACES)) { const t = p.things.find((q) => q.id === id); if (t) return t; } return null; };
function open(S, p, t) { // loot, keys, blueprints and secrets
  const s = S.sea; s.done[t.id] = 1; count(S, t.t === "dig" ? "digs" : "chests"); if (t.t === "dig") s.counts.digs = (s.counts.digs || 0) + 1;
  for (const [id, n] of Object.entries(t.loot || {})) { give(S, id, n, p); emit(S, "pickup", { who: p.id, x: p.x, y: p.y, item: id, n }); }
  if (t.key) flag(S, t.key);
  if (t.relic) { flag(S, `relic.${t.relic}`); count(S, "relics"); emit(S, "news", { text: RELICS[t.relic][0], small: "It hums very softly" }); }
  if (t.bp) unlock(S, t.bp);
  if (t.secret) secret(S);
}
const secret = (S) => { count(S, "secrets"); emit(S, "secret", {}); };
function flag(S, name) { if (S.sea.flags[name]) return; S.sea.flags[name] = 1; if (KEYS[name]) emit(S, "news", { text: KEYS[name], small: "This belongs somewhere" }); }
const missing = (S, t) => t.behind && !S.sea.done[t.behind] ? "Something is in the way" : t.needs && !S.sea.flags[t.needs] ? t.hint || (t.needs.startsWith("boss.") ? `It is locked. ${MONSTERS[t.needs.slice(5)].name} has the key.` : "It is locked. Beat the guards first.") : "";

export function touch(S, p, id, yes) {
  const r = reachable(S, p), t = r?.t, s = S.sea; if (!t || t.id !== id || p.down) return;
  const say = (title, text) => emit(S, "read", { who: p.id, title, text });
  if (t.t === "event") return helpOut(S, p, r.place, yes);
  if (r.place.reef && !s.parts.diving) return fail(S, p, "It is too deep. You need a Diving Helmet.");
  if (S.mobs.some((m) => m.home && m.mad > 0 && m.at === r.place.id) && t.t !== "gate") return fail(S, p, "Not while they are attacking!");
  if (t.t === "npc") { if (s.event?.kind === "raid" && s.event.place === r.place.id) return say(t.name, "Not now! Raiders! Please make them go away!"); flag(S, `met.${t.id}`); count(S, "talks"); if (t.id === "stranger") count(S, "stranger"); return emit(S, "talk", { who: p.id, id: t.id }); }
  if (t.t === "stone" || t.t === "note") { if (!s.done[t.id]) { s.done[t.id] = 1; count(S, "read"); } if (t.t === "note") flag(S, t.id); return say(t.t === "note" ? "A note in a bottle" : "Old writing", t.text); }
  if (t.t === "board") return emit(S, "talk", { who: p.id, id: t.id });
  if (t.t === "gate") { if (!s.flags[t.needs]) return say(t.name, t.hint); s.done[t.id] = 1; count(S, "doors"); return emit(S, "opened", { x: p.x, y: p.y }); }
  if (t.t === "totem") {
    s.faces.push(t.sign); emit(S, "turned", { x: p.x, y: p.y, sign: t.sign });
    if (s.faces.some((f, i) => FACES[i] !== f)) { s.faces = []; return fail(S, p, "All faces turn back. That was not the right order."); }
    if (s.faces.length === FACES.length) { s.flags.faces = 1; emit(S, "news", { text: "Click", small: "The four faces look at the chest" }); }
    return;
  }
  if (t.t === "poke") { const n = s.counts[t.id] = (s.counts[t.id] || 0) + 1; emit(S, "squeak", { x: p.x, y: p.y }); if (n >= t.n) { s.done[t.id] = 1; flag(S, t.flag); secret(S); emit(S, "news", { text: "Squeak", small: "The duck is proud of you" }); } return; }
  if (t.t === "dig") { emit(S, "place", { x: p.x + p.fx, y: p.y + p.fy, block: "planter" }); return open(S, p, t); }
  if (t.t === "chest") { const no = missing(S, t); if (no) return say("A locked chest", no); emit(S, "opened", { x: p.x, y: p.y }); return open(S, p, t); }
  if (t.t === "beacon") {
    if (t.needs && !s.flags[t.needs]) return say("A cold beacon", t.needs.startsWith("boss.") ? `The wood is wet. It will only burn when ${MONSTERS[t.needs.slice(5)].name} is gone.` : "The wood is wet. Something here has to work first.");
    s.done[t.id] = 1; s.beacon = t.id.slice(7); for (const q of alive(S)) heal(q, 999); count(S, "beacons"); return emit(S, "checkpoint", { name: r.place.name });
  }
  if (t.t === "machine") {
    if (t.needs && !s.flags[t.needs]) return say(t.name, t.hint);
    if (t.keys && !t.keys.every((k) => s.flags[k])) return say(t.name, `${t.hint} You have ${t.keys.filter((k) => s.flags[k]).length} of 3.`);
    if (t.cost && !(yes && canPay(S, t.cost))) return yes ? fail(S, p, "Not enough materials") : emit(S, "talk", { who: p.id, id: t.id });
    if (t.cost) pay(S, t.cost);
    s.done[t.id] = 1; s.flags[t.flag] = 1; count(S, "machines"); if (t.secret) secret(S); emit(S, "opened", { x: p.x, y: p.y, big: 1 }); return emit(S, "news", { text: t.name, small: t.done });
  }
  if (t.t === "altar") {
    if (t.needs && !s.flags[t.needs]) return say(t.name, t.hint);
    if (t.relics && !t.relics.every((k) => s.flags[`relic.${k}`])) return say(t.name, t.hint);
    if (!S.day) return say(t.name, "It only wakes up by day.");
    if (s.fight) return;
    if (!yes) return emit(S, "talk", { who: p.id, id: t.id });
    const home = [r.place.x + t.x, r.place.y + t.y], at = toLocal(S, ...home), m = spawnMonster(S, t.boss, "normal", at.x, at.y, ZONES[zoneAt(r.place.x, r.place.y)].level); // no surprises: you chose this fight
    Object.assign(m, { home, altar: t.id, at: r.place.id, mad: 1e9, stun: 1.6 }); s.fight = { name: m.name };
    emit(S, "boss", { name: m.name });
  }
}
function helpOut(S, p, e, yes) {
  const s = S.sea, lvl = zoneNow(S).level;
  const chance = (what, id) => { const n = s.counts[what] = (s.counts[what] || 0) + 1; if (roll(S, "sea") < n * .34) unlock(S, id); };
  if (e.kind === "ship") {
    if (!yes) return emit(S, "talk", { who: p.id, id: "event" });
    if (!canPay(S, { wood: 6 })) return fail(S, p, "Not enough materials"); pay(S, { wood: 6 });
    s.event = null; count(S, "helped"); give(S, "iron", 3 + Math.floor(lvl / 3), p); give(S, "gold", 1 + Math.floor(lvl / 4), p); emit(S, "news", { text: "They wave until you cannot see them", small: "You get iron and gold" }); return chance("ships", "repeller");
  }
  s.event = null; count(S, "treasures"); for (const [id, n] of [["stone", 4], ["iron", 2], ...(lvl > 3 ? [["gold", 2]] : []), ...(lvl > 7 ? [["crystal", 2]] : [])]) { give(S, id, n, p); emit(S, "pickup", { who: p.id, x: p.x, y: p.y, item: id, n }); }
  emit(S, "opened", { x: p.x, y: p.y }); chance("treasures", "cloverJar");
}

/* ---------- Trading, quests and ship parts ---------- */
const npcNear = (S, p, id) => { const r = reachable(S, p); return r?.t.id === id ? r.t : null; };
export function deals(S, t) { // four offers a day, each three times
  const tier = t.trades?.[0] === "here" ? { abyss: "fire" }[S.sea.zone] || S.sea.zone : t.trades?.[0], all = TRADES[tier] || [];
  return Array.from({ length: Math.min(4, all.length) }, (_, i) => { const n = (S.night * 3 + i * (all.length > 6 ? 3 : 1) + (all.length > 6 ? 0 : S.night)) % all.length, id = `${tier}:${n}`; return { id, give: all[n][0], get: all[n][1], left: 3 - (S.sea.sold[id] || 0) }; });
}
export function trade(S, p, id, i) {
  const t = npcNear(S, p, id), d = t && deals(S, t)[i]; if (!d) return;
  if (d.left <= 0) return fail(S, p, "Sold out until tomorrow");
  if (!canPay(S, d.give)) return fail(S, p, "You do not have that");
  pay(S, d.give); for (const [k, n] of Object.entries(d.get)) give(S, k, n, p);
  S.sea.sold[d.id] = (S.sea.sold[d.id] || 0) + 1; S.sea.counts.trades = (S.sea.counts.trades || 0) + 1; count(S, "trades"); emit(S, "craft", { who: p.id, item: Object.keys(d.get)[0], n: 1 });
}
// How far you are with a quest: a list of [what, have, need].
export function goalOf(S, id) {
  const g = QUESTS[id].goal, s = S.sea, out = [], done = (name, ok) => out.push([name, ok ? 1 : 0, 1]);
  for (const [k, n] of Object.entries(g.have || {})) out.push([ITEMS[k].name, Math.min(n, have(S, k)), n]);
  if (g.flag) done("", s.flags[g.flag]);
  if (g.flags) out.push(["", g.flags.filter((f) => s.flags[f]).length, g.flags.length]);
  if (g.find) done("", s.found[g.find]);
  if (g.part) done("", g.part.some((k) => s.parts[k]));
  if (g.kill) out.push([MONSTERS[g.kill[0]].name, Math.min(g.kill[1], s.kills[g.kill[0]] || 0), g.kill[1]]);
  if (g.count) out.push(["", Math.min(g.count[1], s.counts[g.count[0]] || 0), g.count[1]]);
  return { list: out, done: out.every(([, a, b]) => a >= b) };
}
function finish(S, id, p) {
  const q = QUESTS[id], s = S.sea; s.quests[id] = 2;
  for (const [k, n] of Object.entries(q.reward || {})) { give(S, k, n, p); emit(S, "pickup", { who: p.id, x: p.x, y: p.y, item: k, n }); }
  S.xp += 15 + zoneNow(S).level * 6; count(S, q.kind === "main" ? "chapters" : "quests");
  emit(S, "quest", { id, name: q.name }); if (q.bp) unlock(S, q.bp); if (q.sets) flag(S, q.sets);
  if (q.sets === "finished") { count(S, "campaigns"); emit(S, "finished", {}); }
}
export function quest(S, p, id) {
  if (!Object.hasOwn(QUESTS, id)) return; const q = QUESTS[id]; if (q.kind === "main" || !npcNear(S, p, q.from) || S.sea.quests[id] === 2) return;
  if (!S.sea.quests[id]) { S.sea.quests[id] = 1; emit(S, "accept", { name: q.name }); return; }
  if (!goalOf(S, id).done) return fail(S, p, "Not finished yet");
  if (q.goal.have) pay(S, q.goal.have);
  finish(S, id, p);
}
export const partCost = (S, id) => { const d = PARTS[id], any = d.any && [...d.any].sort((a, b) => have(S, b) - have(S, a))[0]; return any ? { ...d.cost, [any]: d.n } : d.cost; };
export function part(S, p, id) {
  if (!Object.hasOwn(PARTS, id) || S.sea.parts[id]) return;
  if (!nearBlock(S, p, "table")) return fail(S, p, "Stand next to a Crafting Table");
  const cost = partCost(S, id); if (!canPay(S, cost)) return fail(S, p, "Not enough materials");
  pay(S, cost); S.sea.parts[id] = 1; count(S, "parts"); look(S); emit(S, "part", { id, name: PARTS[id].name, x: p.x, y: p.y });
}
// Collect a bounty: also through "touch", with the id of the board.
export function bounty(S, p) {
  const b = S.sea.bounty; if (!b || b.paid || b.have < b.n) return;
  b.paid = 1; const lvl = S.sea.threat; count(S, "bounties"); for (const [id, n] of [["gold", 2 + Math.floor(lvl / 4)], ["iron", 3]]) { give(S, id, n, p); emit(S, "pickup", { who: p.id, x: p.x, y: p.y, item: id, n }); }
}

/* ---------- Nights, weather and things that happen ---------- */
export const kinds = (S) => [...zoneNow(S).mobs, ...(S.sea.night === "invasion" ? ["raider", "raider"] : [])];
export function waveAt(S) { const team = alive(S), p = team[Math.floor(roll(S, "sea") * team.length)], r = S.sea.night === "fog" ? 8 : 11; return p && ashore(S, p) ? { x: p.x, y: p.y, r: 9 } : { x: CENTER, y: CENTER, r }; }
export const pace = (S) => Math.max(.6, 4 - S.sea.threat * .1 - S.night * .09) / (NIGHTS[S.sea.night].rate || 1);
export function dusk(S) { Object.assign(S.sea, { v: 0, w: 0, vx: 0, vy: 0, bolt: 3 }); for (const m of S.mobs) m.chase = 0; }
const spotNear = (S, min, max) => { for (let i = 0; i < 40; i++) { const a = roll(S, "sea") * 6.28, d = min + roll(S, "sea") * (max - min), x = S.sea.x + CENTER + Math.cos(a) * d, y = S.sea.y + CENTER + Math.sin(a) * d; if (x > 25 && y > 25 && x < WORLD - 25 && y < WORLD - 25 && mayEnter(S, zoneAt(x, y)) && !Object.values(PLACES).some((p) => Math.hypot(p.x - x, p.y - y) < p.r + 9)) return { x, y }; } return null; };
export function dawn(S) {
  const s = S.sea, was = s.night, n = S.night + 1;
  count(S, `night.${was}`); if (was === "lantern") { s.lantern = S.night; unlock(S, "moonLamp"); emit(S, "news", { text: "The lights are gone", small: "But something new lies out there. Only today." }); }
  if (s.sky === "rain") for (const b of S.blocks.values()) if (b.crop?.days > 0) b.crop.days--;
  s.night = n % 6 === 0 ? "lantern" : weighted(S, "sea", Object.entries(NIGHTS).filter(([, k]) => k.odds && (k.from || 0) <= n).map(([id, k]) => [id, k.odds]));
  s.sky = weighted(S, "sea", [["clear", 5], ["rain", 2], ["wind", 2]]); s.sold = {};
  for (const id in s.nodes) if (s.nodes[id][1] && s.nodes[id][1] <= S.night) delete s.nodes[id];
  const quiet = Object.keys(s.found).map((id) => PLACES[id]).filter((p) => !p.hidden && !p.reef && !p.things.some((t) => t.t === "camp" || t.t === "altar"));
  s.stranger = S.night > 1 && quiet.length && roll(S, "sea") < .6 ? pick(S, "sea", quiet).id : null; s.hint = Math.floor(roll(S, "sea") * 99);
  if (!s.bounty || s.bounty.paid || s.bounty.until <= S.night) { const mine = BOUNTIES.filter(([who]) => zoneNow(S).mobs.includes(who) || MONSTERS[who].look === "pirate"), [who, many] = pick(S, "sea", mine); s.bounty = { who, n: many, have: 0, paid: 0, until: S.night + 4 }; }
  const to = spotNear(S, 25, 70); if (to) Object.assign(s.merchant, { tx: to.x, ty: to.y });
  if (s.merchant && Math.hypot(s.merchant.x - s.x, s.merchant.y - s.y) > 130 && to) Object.assign(s.merchant, to);
  if (s.event?.until <= S.night) s.event = null;
  if (!s.event && S.night > 1 && roll(S, "sea") < .62) {
    const kind = weighted(S, "sea", [["raid", quiet.length ? 2 : 0], ["ship", 2], ["treasure", 2], ["whale", 1.2]]), at = spotNear(S, 32, 62);
    if (kind === "raid") { const p = pick(S, "sea", quiet); delete s.camps.raid; s.event = { kind, place: p.id, x: p.x, y: p.y, until: S.night + 2 }; }
    else if (at) s.event = { kind, ...at, until: S.night + (kind === "whale" ? 1 : 2), a: roll(S, "sea") * 6.28 };
    if (s.event) emit(S, "news", { text: EVENTS[kind].name, small: kind === "raid" ? `${EVENTS.raid.text} ${PLACES[s.event.place].name}` : EVENTS[kind].text || "Look at your chart" });
  }
}
export function step(S, inputs, dt) {
  const s = S.sea; sail(S, inputs, dt);
  s.threat = zoneNow(S).level + clamp(Math.floor((S.night - 1) * .25), 0, 5);
  const m = s.merchant, d = Math.hypot(m.tx - m.x, m.ty - m.y);
  if (S.day && d > 1 && Math.hypot(m.x - s.x - CENTER, m.y - s.y - CENTER) > 13 + Math.sqrt(S.floor.size) / 2) { const x = m.x + (m.tx - m.x) / d * 1.5 * dt, y = m.y + (m.ty - m.y) / d * 1.5 * dt; if (Object.values(PLACES).some((p) => Math.abs(p.x - x) < 20 && Math.hypot(p.x - x, p.y - y) < p.r + 5)) { m.tx = m.x; m.ty = m.y; } else { m.x = x; m.y = y; } }
  if (s.event?.kind === "whale") {
    const e = s.event; e.x += Math.cos(e.a) * 1.1 * dt; e.y += Math.sin(e.a) * 1.1 * dt;
    if (Math.hypot(e.x - s.x - CENTER, e.y - s.y - CENTER) < 14) { s.event = null; count(S, "whales"); const at = toLocal(S, e.x, e.y); emit(S, "whale", at); for (let i = 0; i < 7; i++) float(S, i < 4 ? "fish" : i < 6 ? "slime" : "gold", 1, at.x + Math.cos(i) * (1 + i * .4), at.y + Math.sin(i) * (1 + i * .4)); }
  }
  if (!S.day && s.night === "storm" && (s.bolt -= dt) <= 0) {
    s.bolt = 2.6 + roll(S, "sea") * 1.6; const p = pick(S, "sea", alive(S)); if (!p) return;
    const close = roll(S, "sea") < .5, spread = close ? 2.4 : 9, mid = close ? p : { x: CENTER, y: CENTER }, x = mid.x + (roll(S, "sea") - .5) * spread, y = mid.y + (roll(S, "sea") - .5) * spread;
    S.shots.push({ id: S.nextId++, kind: "bolt", x, y, vx: 0, vy: 0, life: 1.3, lob: 1, dmg: 9 + s.threat * 1.3, by: 0 }); emit(S, "warn", { x, y });
  }
  if ((s.tick -= dt) > 0) return;
  s.tick = .4; // the rest does not have to happen every step
  look(S); discover(S); guards(S);
  S.loot = S.loot.filter((l) => S.floor.has(key(l.x, l.y)) || Math.hypot(l.x - CENTER, l.y - CENTER) < 60);
  const now = MAIN.find((id) => s.quests[id] !== 2); if (now) { s.quests[now] = 1; if (goalOf(S, now).done) finish(S, now, alive(S)[0] || S.players[0]); }
}
