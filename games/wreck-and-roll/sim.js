// The rules of the game. No drawing and no page here, so it can also run in tests or on a server.
import { RULES, ITEMS, CROPS, BLOCKS, FISTS, GEAR, RECIPES, MONSTERS, VARIANTS, UPGRADES } from "./data.js";

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const key = (x, y) => `${Math.floor(x)},${Math.floor(y)}`;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const CENTER = RULES.size / 2;

// Seeded random numbers: two players with the same seed get the same luck.
function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const pick = (rng, list) => list[Math.floor(rng() * list.length)];
function weighted(rng, entries) {
  let roll = rng() * entries.reduce((sum, e) => sum + e[1], 0);
  for (const [value, odds] of entries) if ((roll -= odds) < 0) return value;
  return entries[0][0];
}

export function createGame(seed = Math.floor(Math.random() * 2 ** 31)) {
  const S = {
    seed, time: 0, day: true, night: 0, left: RULES.start, spawn: 0, kills: 0, over: false, choices: null, nextId: 1,
    spawnRng: random(seed), lootRng: random(seed + 1), upRng: random(seed + 2), rng: random(seed + 3),
    items: {}, gear: {}, wear: { weapon: null, helmet: null, chest: null, boots: null }, seen: new Set(),
    bar: Array(RULES.slots).fill(null), sel: -1, back: -1, // hotbar: ids of weapons, blocks, food and seeds; -1 = empty hands
    floor: new Map(), blocks: new Map(), mobs: [], loot: [], shots: [], events: [], taken: {},
    p: {
      x: CENTER, y: CENTER + .5, z: 0, fx: 0, fy: 1, hp: 100, cd: 0, swing: 0, hand: 1, hurt: 0, walk: 0, safe: 99, swim: false, breath: RULES.breath, gasp: 0, gasps: 0, stroke: 0,
      lvl: 1, xp: 0, buffs: {},
      stats: {
        dmg: 1, rate: 1, reach: 1, speed: 4, max: 100, armor: 1, magnet: 1.3, luck: 0, xp: 1, crit: .04, critDmg: 2, knock: 1,
        blockHp: 1, turret: 1, trap: 1, food: 1, harvest: 0, thorns: 0, dodge: 0, boss: 1, bow: 1, splash: 0, burn: 0, frost: 0,
        arrows: 1, finish: 0, thrift: 0, revive: 0,
      },
    },
  };
  for (let x = 0; x < RULES.size; x++) for (let y = 0; y < RULES.size; y++) S.floor.set(key(x, y), null);
  // A few things washed up on the raft, so there is something to do before the first night.
  const spots = [[1.3, 1.5], [7.6, 1.2], [1.4, 7.4], [7.5, 7.6], [4.6, 1.1], [1.1, 4.4], [7.9, 4.3], [4.4, 7.9]];
  for (const [item, n] of [["wood", 4], ["wood", 4], ["wood", 3], ["wood", 3], ["stone", 3], ["stone", 2], ["coconut", 1], ["potatoSeed", 1]]) {
    const [x, y] = spots.splice(Math.floor(S.lootRng() * spots.length), 1)[0];
    S.loot.push({ id: S.nextId++, item, n, x: x + S.lootRng() * .5 - .25, y: y + S.lootRng() * .5 - .25, z: 0, vx: 0, vy: 0, vz: 0, life: 1e9 });
  }
  return S;
}

const emit = (S, type, data = {}) => { S.events.push({ type, ...data }); };
const have = (S, id) => S.items[id] || 0;
export const canPay = (S, cost) => Object.entries(cost).every(([id, n]) => have(S, id) >= n);
const pay = (S, cost) => { for (const [id, n] of Object.entries(cost)) S.items[id] -= n; };
export function give(S, id, n = 1) { S.items[id] = have(S, id) + n; S.seen.add(id); if (ITEMS[id].heal) keepFood(S, id); }
export const blockAt = (S, x, y) => S.blocks.get(key(x, y));
export const defOf = (b) => BLOCKS[b.type];
export const levelBonus = (lvl) => 1 + .5 * (lvl - 1);
export const gearBonus = (lvl) => 1 + .2 * (lvl - 1);
export const xpNeed = (S) => Math.round(10 + S.p.lvl * 8 + S.p.lvl ** 1.7);
const buff = (S, stat) => S.p.buffs[stat] ? S.p.buffs[stat].mul : 1;

/* ---------- Hotbar: only what is in here can be used ---------- */

const isWeapon = (id) => GEAR[id]?.slot === "weapon";
export const fitsBar = (id) => isWeapon(id) || !!BLOCKS[id] || !!ITEMS[id]?.heal || ITEMS[id]?.kind === "seed";
export const held = (S) => S.bar[S.sel] || null;
export function select(S, i) {
  if (isWeapon(held(S))) S.back = S.sel;
  S.sel = i;
  S.wear.weapon = isWeapon(held(S)) ? held(S) : null;
}
export function assign(S, i, id) {
  if (!fitsBar(id)) return false;
  const old = S.bar.indexOf(id);
  if (old >= 0) S.bar[old] = S.bar[i]; // moving something swaps the two
  S.bar[i] = id;
  if (S.sel < 0 && isWeapon(id)) S.sel = i;
  select(S, S.sel);
  return true;
}
export function takeOut(S, id) { const i = S.bar.indexOf(id); if (i >= 0) { S.bar[i] = null; select(S, S.sel); } }
// Back to the weapon you had before you started building.
export function backToWeapon(S) {
  select(S, isWeapon(S.bar[S.back]) ? S.back : S.bar.findIndex(isWeapon));
}
const gearValue = (g) => g ? g.guard || g.dmg * g.rate : 0;
function keepWeapon(S, id) {
  let i = S.bar.indexOf(null);
  if (i < 0) { // full: replace the weakest weapon
    const worst = S.bar.map((b, n) => [n, b]).filter(([, b]) => isWeapon(b)).sort((a, b) => gearValue(GEAR[a[1]]) - gearValue(GEAR[b[1]]))[0];
    if (!worst || gearValue(GEAR[worst[1]]) >= gearValue(GEAR[id])) return;
    i = worst[0];
  }
  S.bar[i] = id;
  if (gearValue(GEAR[id]) > gearValue(GEAR[S.wear.weapon]) && (S.sel < 0 || !BLOCKS[held(S)])) select(S, i); else select(S, S.sel);
}
function keepFood(S, id) { // the first food you find goes in by itself, and takes the place of food you ran out of
  if (S.bar.includes(id)) return;
  const empty = S.bar.findIndex((b) => ITEMS[b]?.heal && !have(S, b)), i = empty >= 0 ? empty : S.bar.some((b) => ITEMS[b]?.heal) ? -1 : S.bar.indexOf(null);
  if (i >= 0) S.bar[i] = id;
}
export function holdBlock(S, id) {
  let i = S.bar.indexOf(id);
  if (i < 0) i = S.bar.indexOf(null);
  if (i < 0) i = BLOCKS[held(S)] ? S.sel : S.bar.findLastIndex((b) => BLOCKS[b]);
  if (i < 0) i = RULES.slots - 1;
  S.bar[i] = id;
  select(S, i);
}
export const affordable = (S, cost) => Math.min(...Object.entries(cost).map(([id, n]) => Math.floor(have(S, id) / n)));

/* ---------- Actions ---------- */

// station = null for the bag, or a placed block. Returns if this recipe can be made there.
export function unlocked(need, station) {
  if (need[0] === "hand") return true;
  return !!station && station.type === need[0] && station.lvl >= need[1];
}

export function placeProblem(S, id, x, y) {
  const def = BLOCKS[id], k = key(x, y), p = S.p;
  if (!S.day) return "Building is for daytime";
  if (Math.hypot(x + .5 - p.x, y + .5 - p.y) > RULES.buildRange) return "Too far away";
  if (def.form === "floor") {
    if (S.floor.has(k)) { if (S.floor.get(k) === def.mat || S.blocks.has(k)) return "Already done"; }
    else if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => S.floor.has(key(x + a, y + b)))) return "Must touch the raft";
  } else {
    if (!S.floor.has(k)) return "That is the sea";
    if (S.blocks.has(k)) return "Something is already here";
    if (def.solid && !def.door && Math.abs(x + .5 - p.x) < .78 && Math.abs(y + .5 - p.y) < .78) return "You are standing here";
  }
  return canPay(S, def.cost) ? "" : "Not enough materials";
}
export function place(S, id, x, y) {
  const problem = placeProblem(S, id, x, y);
  if (problem) return problem;
  const def = BLOCKS[id];
  if (S.rng() >= S.p.stats.thrift) pay(S, def.cost);
  else emit(S, "word", { x: x + .5, y: y + .5, text: "Free!", color: "#8dff9a" });
  if (def.form === "floor") S.floor.set(key(x, y), def.mat);
  else {
    const max = Math.round(def.hp * S.p.stats.blockHp);
    S.blocks.set(key(x, y), { id: S.nextId++, type: id, x, y, lvl: 1, hp: max, max, cd: 0, crop: null });
  }
  emit(S, "place", { x: x + .5, y: y + .5, mat: def.mat, floor: def.form === "floor" });
  return "";
}
export function upgradeCost(b) {
  const def = defOf(b);
  if (b.lvl >= RULES.maxLevel) return null;
  if (def.up) return def.up[b.lvl - 1];
  return Object.fromEntries(Object.entries(def.cost).map(([id, n]) => [id, Math.ceil(n * (b.lvl + .5))]));
}
export function upgradeBlock(S, b) {
  const cost = upgradeCost(b);
  if (!cost || !canPay(S, cost) || !S.blocks.has(key(b.x, b.y))) return false;
  pay(S, cost);
  const old = b.max;
  b.max = Math.round(b.max / levelBonus(b.lvl) * levelBonus(b.lvl + 1));
  b.lvl++;
  b.hp += b.max - old;
  emit(S, "upgrade", { x: b.x + .5, y: b.y + .5 });
  return true;
}
// Fixing costs materials in proportion to the damage.
export function repairCost(b) {
  const part = 1 - b.hp / b.max;
  if (part <= .01) return null;
  return Object.fromEntries(Object.entries(defOf(b).cost).map(([id, n]) => [id, Math.max(1, Math.ceil(n * part * .6))]));
}
export function repairBlock(S, b) {
  const cost = repairCost(b);
  if (!cost || !canPay(S, cost)) return false;
  pay(S, cost); b.hp = b.max;
  emit(S, "place", { x: b.x + .5, y: b.y + .5, mat: defOf(b).mat });
  return true;
}
export function removeBlock(S, b) {
  if (!S.blocks.delete(key(b.x, b.y))) return false;
  for (const [id, n] of Object.entries(defOf(b).cost)) if (n > 1) give(S, id, Math.floor(n / 2));
  emit(S, "remove", { x: b.x + .5, y: b.y + .5, mat: defOf(b).mat });
  return true;
}
export function craft(S, recipe, station) {
  if (!unlocked(recipe.need, station) || !canPay(S, recipe.cost)) return false;
  if (recipe.slot && S.gear[recipe.id]) return false;
  pay(S, recipe.cost);
  if (recipe.slot) {
    S.gear[recipe.id] = 1;
    if (recipe.slot === "weapon") keepWeapon(S, recipe.id);
    else if (gearValue(recipe) > gearValue(GEAR[S.wear[recipe.slot]])) S.wear[recipe.slot] = recipe.id;
  } else give(S, recipe.out, recipe.n);
  emit(S, "craft", { gear: !!recipe.slot });
  return true;
}
export function equip(S, id) {
  const slot = GEAR[id].slot;
  if (slot === "weapon") S.bar.includes(id) ? takeOut(S, id) : keepWeapon(S, id);
  else S.wear[slot] = S.wear[slot] === id ? null : id;
  emit(S, "equip");
}
export function gearUpCost(S, id) {
  const lvl = S.gear[id];
  if (!lvl || lvl >= RULES.maxLevel) return null;
  return Object.fromEntries(Object.entries(GEAR[id].cost).map(([m, n]) => [m, Math.ceil(n * (lvl + 1) * .6)]));
}
export function upgradeGear(S, id) {
  const cost = gearUpCost(S, id);
  if (!cost || !canPay(S, cost)) return false;
  pay(S, cost); S.gear[id]++;
  emit(S, "upgrade", { x: S.p.x, y: S.p.y });
  return true;
}
export function eat(S, id) {
  const food = ITEMS[id], p = S.p;
  if (!food?.heal || !have(S, id)) return false;
  if (p.hp >= p.stats.max && !food.buff) return false;
  S.items[id]--;
  const heal = Math.round(food.heal * p.stats.food);
  p.hp = Math.min(p.stats.max, p.hp + heal);
  if (food.buff) p.buffs[food.buff[0]] = { mul: food.buff[1], left: food.buff[2], food: id };
  emit(S, "eat", { x: p.x, y: p.y, heal });
  return true;
}
// The smallest food that fills you up, so good food is not wasted on a scratch.
export function bestFood(S) {
  const list = S.bar.filter((id) => ITEMS[id]?.heal && have(S, id) > 0).sort((a, b) => ITEMS[a].heal - ITEMS[b].heal);
  const missing = S.p.stats.max - S.p.hp;
  return list.find((id) => ITEMS[id].heal * S.p.stats.food >= missing) || list.at(-1) || null;
}
export function plant(S, b, seedId) {
  if (defOf(b).form !== "planter" || b.crop || !have(S, seedId)) return false;
  S.items[seedId]--;
  const crop = CROPS[ITEMS[seedId].crop];
  b.crop = { id: ITEMS[seedId].crop, days: Math.max(1, crop.days - (b.lvl >= 3 ? 1 : 0)), total: crop.days };
  emit(S, "plant", { x: b.x + .5, y: b.y + .5 });
  return true;
}
export function harvest(S, b) {
  if (!b.crop || b.crop.days > 0) return false;
  const crop = CROPS[b.crop.id], n = crop.n + S.p.stats.harvest + b.lvl - 1 + Math.floor(defOf(b).tier / 2);
  give(S, crop.gives, n);
  give(S, `${b.crop.id}Seed`, 1 + (S.lootRng() < .6 ? 1 : 0));
  emit(S, "harvest", { x: b.x + .5, y: b.y + .5, item: crop.gives, n });
  b.crop = null;
  return true;
}
export function chooseUpgrade(S, i) {
  const id = S.choices?.[i];
  if (!id) return;
  const u = UPGRADES[id], stats = S.p.stats;
  stats[u.stat] = u.how === "add" ? stats[u.stat] + u.value : stats[u.stat] * u.value;
  if (u.stat === "max") S.p.hp += u.value;
  S.taken[id] = (S.taken[id] || 0) + 1;
  S.choices = null;
  emit(S, "chosen", { x: S.p.x, y: S.p.y });
}

/* ---------- Monsters ---------- */

export function spawnMonster(S, type, variant, x, y) {
  const t = MONSTERS[type], v = VARIANTS[variant], n = Math.max(0, S.night - 1);
  const hp = Math.round(t.hp * v.hp * (t.boss ? 1 + Math.max(0, S.night - t.night) * .12 : 1 + .1 * n + .007 * n * n));
  const m = {
    id: S.nextId++, type, variant, x, y, z: 0, hp, max: hp, dmg: t.dmg * v.dmg * (1 + .035 * n), speed: t.speed * v.speed,
    size: t.size * v.size, name: `${v.name} ${t.name}`.trim(), vx: 0, vy: 0, stun: 0, cd: .4 + S.rng(), act: 1 + S.rng() * 2,
    rush: 0, back: 0, hit: 0, slow: 0, burn: 0, burnFor: 0, bite: 0, t: S.rng() * 9, angle: 0, spike: 0,
  };
  S.mobs.push(m);
  return m;
}
function spawnWave(S) {
  const rng = S.spawnRng, night = S.night;
  const types = Object.entries(MONSTERS).filter(([, t]) => !t.boss && t.night <= night)
    // Newer monsters show up more, old ones slowly disappear.
    .map(([id, t]) => [id, 1 + Math.max(0, 4 - (night - t.night)) * .5 - Math.min(.7, (night - t.night) * .06)]);
  const variants = Object.entries(VARIANTS).filter(([, v]) => v.night <= night).map(([id, v]) => [id, v.odds]);
  const angle = rng() * TAU;
  spawnMonster(S, weighted(rng, types), weighted(rng, variants), CENTER + Math.cos(angle) * 11, CENTER + Math.sin(angle) * 11);
}

function hurtMob(S, m, amount, fromX, fromY, push, how = "") {
  if (m.dead) return;
  if (m.hp - amount <= m.max * S.p.stats.finish && how === "hit" && !MONSTERS[m.type].boss) amount = Math.max(amount, m.hp);
  m.hp -= amount;
  m.hit = .15;
  const d = Math.hypot(m.x - fromX, m.y - fromY) || 1, k = push / Math.max(.6, m.size) ** 1.3;
  m.vx += (m.x - fromX) / d * k;
  m.vy += (m.y - fromY) / d * k;
  if (m.hp <= 0) killMob(S, m);
}
export const LOOT = { chance: .75, min: 2, max: 3, boss: 9 }; // an ordinary monster drops one small pile, or nothing
function killMob(S, m) {
  const t = MONSTERS[m.type], v = VARIANTS[m.variant], rng = S.lootRng;
  m.dead = true;
  S.kills++;
  emit(S, "kill", { x: m.x, y: m.y, color: v.tint || t.color, size: m.size, boss: !!t.boss });
  if (t.explode) explode(S, m.x, m.y, t.explode, m.dmg * .6, m);
  if (m.child) return gainXp(S, 1);
  let count = 0;
  for (let i = 0; i < v.loot; i++) if (t.boss || rng() < LOOT.chance) count++;
  if (t.boss) count += LOOT.boss;
  for (let luck = S.p.stats.luck; luck > 0; luck--) if (rng() < luck) count++;
  for (let i = 0; i < count; i++) {
    const id = rng() < .42 ? pick(rng, t.loot)
      : weighted(rng, Object.entries(ITEMS).filter(([, it]) => it.odds && it.night <= S.night).map(([key, it]) => [key, it.odds]));
    const n = ITEMS[id].kind === "mat" ? LOOT.min + Math.floor(rng() * (LOOT.max - LOOT.min + 1)) : 1, a = S.rng() * TAU;
    S.loot.push({ id: S.nextId++, item: id, n, x: m.x, y: m.y, z: .4, vx: Math.cos(a) * 2, vy: Math.sin(a) * 2, vz: 3.5, life: 90 });
  }
  if (t.split && m.variant !== "small") for (const side of [-1, 1]) {
    const child = spawnMonster(S, m.type, "small", m.x + side * .3, m.y);
    child.child = true; child.vx = side * 3;
  }
  gainXp(S, Math.ceil(t.xp * v.hp));
}
function gainXp(S, n) { S.p.xp += n * S.p.stats.xp; }

function explode(S, x, y, radius, dmg, source) {
  emit(S, "boom", { x, y, radius });
  for (const b of [...S.blocks.values()]) if (Math.hypot(b.x + .5 - x, b.y + .5 - y) < radius) hurtBlock(S, b, dmg);
  if (Math.hypot(S.p.x - x, S.p.y - y) < radius) hurtPlayer(S, dmg, source);
}

export function guardOf(S) {
  let guard = 0;
  for (const slot of ["helmet", "chest", "boots"]) if (S.wear[slot]) guard += GEAR[S.wear[slot]].guard * (1 + .08 * (S.gear[S.wear[slot]] - 1));
  return Math.min(.85, guard);
}
function hurtPlayer(S, amount, from) {
  const p = S.p;
  if (p.hurt > 0 || S.over) return;
  if (S.rng() < p.stats.dodge) { p.hurt = .3; return emit(S, "word", { x: p.x, y: p.y, text: "Dodge", color: "#bfe9ff" }); }
  p.hp -= amount * p.stats.armor * (1 - guardOf(S)) * buff(S, "armor");
  p.hurt = .55;
  p.safe = 0;
  emit(S, "hurt", { x: p.x, y: p.y });
  if (from) {
    if (p.stats.thorns && from.hp > 0) hurtMob(S, from, p.stats.thorns, p.x, p.y, 3);
    const d = dist(p, from) || 1;
    walkPlayer(S, (p.x - from.x) / d * .22, (p.y - from.y) / d * .22);
  }
  checkDead(S);
}
function checkDead(S) {
  const p = S.p;
  if (p.hp <= 0) {
    if (p.stats.revive > 0) { p.stats.revive--; p.hp = p.stats.max / 2; p.hurt = 2; emit(S, "revive", { x: p.x, y: p.y }); }
    else { p.hp = 0; S.over = true; emit(S, "over"); }
  }
}
function hurtBlock(S, b, amount) {
  b.hp -= amount;
  b.shake = .2;
  emit(S, "chip", { x: b.x + .5, y: b.y + .5, mat: defOf(b).mat });
  if (b.hp <= 0 && S.blocks.delete(key(b.x, b.y))) emit(S, "break", { x: b.x + .5, y: b.y + .5, mat: defOf(b).mat });
}

/* ---------- Player ---------- */

// Off the raft is fine: then you swim. Walls and the open sea far away stop you.
function standable(S, x, y) {
  const r = .26;
  if (!S.floor.has(key(x, y)) && Math.hypot(x - CENTER, y - CENTER) > RULES.swimRange) return false;
  return [[-r, -r], [r, -r], [-r, r], [r, r]].every(([a, c]) => {
    const b = blockAt(S, x + a, y + c), def = b && defOf(b);
    return !(def && def.solid && !def.door);
  });
}
function walkPlayer(S, dx, dy) {
  const p = S.p;
  if (standable(S, p.x + dx, p.y)) p.x += dx;
  if (standable(S, p.x, p.y + dy)) p.y += dy;
}
export const weaponOf = (S) => S.wear.weapon ? GEAR[S.wear.weapon] : FISTS;
export const weaponDamage = (S) => weaponOf(S).dmg * (S.wear.weapon ? gearBonus(S.gear[S.wear.weapon]) : 1);

function strike(S, m, base, push) {
  const s = S.p.stats, p = S.p, crit = S.rng() < s.crit;
  const dmg = base * (crit ? s.critDmg : 1) * (MONSTERS[m.type].boss ? s.boss : 1) * (nearLight(S, m) ? 1.2 : 1);
  emit(S, "hit", { x: m.x, y: m.y, z: m.z + m.size * .6, dmg, crit });
  if (s.frost) m.slow = 2;
  if (s.burn) { m.burn = dmg * s.burn / 2; m.burnFor = 2; }
  if (s.splash) for (const o of S.mobs) if (o !== m && !o.dead && dist(o, m) < 1.4) hurtMob(S, o, dmg * s.splash, m.x, m.y, 2);
  hurtMob(S, m, dmg, p.x, p.y, push, "hit");
}
function nearLight(S, m) {
  for (const b of S.blocks.values()) if (defOf(b).form === "lantern" && Math.hypot(b.x + .5 - m.x, b.y + .5 - m.y) < 2 + b.lvl * .5) return true;
  return false;
}
function attack(S) {
  const p = S.p, w = weaponOf(S), s = p.stats;
  if (p.cd > 0) return;
  const reach = w.ranged ? w.reach : w.reach * s.reach;
  p.cd = (p.swim ? .6 : .4) / (w.rate * s.rate * buff(S, "rate"));
  p.swing = .18; p.hand *= -1;
  emit(S, "swing", { kind: w.kind });
  const near = S.mobs.filter((m) => !m.dead && dist(m, p) < reach + m.size * .4).sort((a, b) => dist(a, p) - dist(b, p));
  if (near.length) {
    const d = dist(near[0], p) || 1;
    p.fx = (near[0].x - p.x) / d; p.fy = (near[0].y - p.y) / d;
  }
  const dmg = weaponDamage(S) * s.dmg * buff(S, "dmg"), knock = w.knock * s.knock;
  if (w.ranged) {
    const aim = Math.atan2(p.fy, p.fx);
    for (let i = 0; i < s.arrows; i++) {
      const a = aim + (i - (s.arrows - 1) / 2) * .16;
      S.shots.push({ id: S.nextId++, kind: "arrow", x: p.x, y: p.y, vx: Math.cos(a) * 13, vy: Math.sin(a) * 13, dmg: dmg * s.bow, knock, life: .7, mine: true });
    }
    return;
  }
  // A well-timed swing knocks arrows and ink out of the air.
  for (const s of S.shots) if (!s.mine && s.life > 0 && dist(s, p) < 1.25) { s.life = 0; emit(S, "parry", { x: s.x, y: s.y }); }
  for (const m of near) {
    const d = dist(m, p) || 1;
    if (((m.x - p.x) * p.fx + (m.y - p.y) * p.fy) / d > w.arc) strike(S, m, dmg, knock);
  }
}
function updatePlayer(S, input, dt) {
  const p = S.p, s = p.stats;
  p.cd -= dt; p.swing -= dt; p.hurt -= dt; p.safe += dt;
  for (const k in p.buffs) if ((p.buffs[k].left -= dt) <= 0) delete p.buffs[k];
  if (p.safe > RULES.safeTime && p.hp < RULES.safeHp) p.hp = Math.min(RULES.safeHp, p.hp + 4 * dt);
  let { x, y } = input;
  const len = Math.hypot(x, y);
  if (len > .1) {
    if (len > 1) { x /= len; y /= len; }
    const l = Math.hypot(x, y), speed = s.speed * buff(S, "speed") * (p.swim ? RULES.swimSpeed : 1);
    p.fx = x / l; p.fy = y / l;
    p.walk += dt * (p.swim ? 6 : 11) * l;
    if (p.swim && (p.stroke -= dt) <= 0) { p.stroke = .5; emit(S, "stroke", { x: p.x, y: p.y }); }
    walkPlayer(S, x * speed * dt, y * speed * dt);
  } else p.walk = 0;
  const swim = !S.floor.has(key(p.x, p.y));
  if (swim !== p.swim) { p.swim = swim; p.stroke = .3; emit(S, swim ? "splash" : "climb", { x: p.x, y: p.y }); }
  if (!swim) { p.breath = Math.min(RULES.breath, p.breath + dt); p.gasp = p.gasps = 0; }
  else if ((p.breath = Math.max(0, p.breath - dt)) === 0 && (p.gasp -= dt) <= 0) { // too long in the water
    p.gasp = .8; p.hp -= 4 * ++p.gasps; p.safe = 0;
    emit(S, "gasp", { x: p.x, y: p.y });
    checkDead(S);
  }
  if (input.attack && !S.over) attack(S);
}
// The block you are looking at.
export function facing(S) {
  const p = S.p;
  for (const d of [.6, .9]) {
    const b = blockAt(S, p.x + p.fx * d, p.y + p.fy * d);
    if (b) return b;
  }
  return blockAt(S, p.x, p.y) || null;
}

/* ---------- Every step ---------- */

function moveMob(S, m, dx, dy, attacking) {
  const t = MONSTERS[m.type];
  const wallAt = (x, y) => {
    if (t.fly || S.day) return null;
    const b = blockAt(S, x, y);
    return b && defOf(b).solid ? b : null;
  };
  const wall = wallAt(m.x + dx, m.y + dy);
  if (!wall) { m.x += dx; m.y += dy; return; }
  if (!wallAt(m.x + dx, m.y)) m.x += dx;
  else if (!wallAt(m.x, m.y + dy)) m.y += dy;
  if (attacking) biteBlock(S, m, wall);
}
function biteBlock(S, m, b) {
  if (m.cd > 0) return;
  m.cd = 1; m.bite = .25;
  hurtBlock(S, b, m.dmg * (MONSTERS[m.type].smash || 1));
  if (defOf(b).form === "barricade") hurtMob(S, m, 4 * defOf(b).power * levelBonus(b.lvl) * S.p.stats.trap, b.x + .5, b.y + .5, 3);
}
function updateMob(S, m, dt) {
  const p = S.p, t = MONSTERS[m.type];
  for (const k of ["cd", "hit", "stun", "act", "rush", "back", "slow", "spike", "bite"]) m[k] -= dt;
  m.t += dt;
  m.z = t.fly ? .75 : 0;
  if (m.burnFor > 0) { m.burnFor -= dt; hurtMob(S, m, m.burn * dt, m.x, m.y, 0); if (m.dead) return; }
  if (Math.abs(m.vx) + Math.abs(m.vy) > .05) moveMob(S, m, m.vx * dt, m.vy * dt, false);
  const drag = Math.exp(-7 * dt);
  m.vx *= drag; m.vy *= drag;
  if (S.day) { // sunlight: back into the sea
    const dx = m.x - CENTER, dy = m.y - CENTER, d = Math.hypot(dx, dy) || 1;
    m.x += dx / d * 5 * dt; m.y += dy / d * 5 * dt;
    m.angle = Math.atan2(dx, dy);
    if (d > 13) m.dead = true;
    return;
  }
  if (m.stun > 0) return;

  let target = p, decoy = null, slow = m.slow > 0 ? .6 : 1, nearest = 4;
  if (!t.fly) {
    for (const b of S.blocks.values()) if (defOf(b).form === "decoy") {
      const at = { x: b.x + .5, y: b.y + .5 }, d = dist(m, at);
      if (d < nearest) { target = at; decoy = b; nearest = d; }
    }
    const under = blockAt(S, m.x, m.y), form = under && defOf(under).form;
    if (form === "net") slow *= .45;
    if (form === "spikes" && m.spike <= 0) {
      m.spike = .7;
      hurtMob(S, m, 6 * defOf(under).power * levelBonus(under.lvl) * S.p.stats.trap, m.x, m.y, 0);
      hurtBlock(S, under, 2);
      if (m.dead) return;
    }
  }
  const dx = target.x - m.x, dy = target.y - m.y, d = Math.hypot(dx, dy) || .01;
  m.angle = Math.atan2(dx, dy);
  let speed = m.speed * slow, sx = dx / d, sy = dy / d;
  if (t.charge) {
    if (m.act <= 0) { m.act = 2.5 + S.rng() * 1.5; m.rush = .55; }
    if (m.rush > 0) speed *= 3;
  }
  if (t.zigzag) { const w = Math.sin(m.t * 5) * .9; [sx, sy] = [sx - sy * w, sy + sx * w]; }
  if (t.fly && m.back > 0) speed *= -1;
  if (t.ranged && !decoy && d < t.ranged.keep) {
    speed = d < t.ranged.keep * .55 ? -speed * .6 : 0;
    if (m.act <= 0) {
      m.act = t.ranged.cd; m.bite = .25;
      S.shots.push({ id: S.nextId++, kind: { skeleton: "arrow", diver: "harpoon" }[m.type] || "ink", x: m.x, y: m.y, vx: dx / d * t.ranged.speed, vy: dy / d * t.ranged.speed, dmg: m.dmg, life: 2, from: m });
    }
  }
  if (decoy && d < .7 + m.size * .4) return biteBlock(S, m, decoy);
  if (d > .3 + m.size * .32 || speed < 0) moveMob(S, m, sx * speed * dt, sy * speed * dt, true);
  if (!decoy && m.cd <= 0 && d < .5 + m.size * .38) {
    if (t.explode) { m.hp = 0; return killMob(S, m); }
    m.cd = 1; m.back = 1; m.bite = .25;
    hurtPlayer(S, m.dmg, m);
  }
}
function updateBlock(S, b, dt) {
  const def = defOf(b), at = { x: b.x + .5, y: b.y + .5 };
  b.cd -= dt; b.shake = Math.max(0, (b.shake || 0) - dt); b.fire = Math.max(0, (b.fire || 0) - dt);
  if (def.form === "mender" && b.cd <= 0) {
    b.cd = 1;
    for (const o of S.blocks.values()) if (o !== b && o.hp < o.max && Math.hypot(o.x - b.x, o.y - b.y) < 1.9) {
      o.hp = Math.min(o.max, o.hp + 4 * def.power * levelBonus(b.lvl));
      emit(S, "mend", { x: o.x + .5, y: o.y + .5 });
    }
  }
  const cannon = def.form === "cannon";
  if (S.day || b.cd > 0 || !cannon && def.form !== "launcher") return;
  const enemy = S.mobs.filter((m) => !m.dead && dist(m, at) < (cannon ? 6.5 : 5.5)).sort((a, c) => dist(a, at) - dist(c, at))[0];
  if (!enemy) return;
  const d = dist(enemy, at) || 1, speed = cannon ? 8 : 12;
  b.cd = cannon ? 2.6 : 1.2; b.fire = .2; b.angle = Math.atan2(enemy.x - at.x, enemy.y - at.y);
  S.shots.push({
    id: S.nextId++, kind: cannon ? "ball" : "dart", x: at.x, y: at.y, vx: (enemy.x - at.x) / d * speed, vy: (enemy.y - at.y) / d * speed,
    dmg: (cannon ? 16 : 7) * def.power * levelBonus(b.lvl) * S.p.stats.turret, knock: 3, life: .9, mine: true, turret: true, splash: cannon ? 1.4 : 0,
  });
  emit(S, "shoot", { x: at.x, y: at.y, cannon });
}
function updateShots(S, dt) {
  const p = S.p;
  for (const s of S.shots) {
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
    if (s.mine) {
      const m = S.mobs.find((o) => !o.dead && dist(o, s) < .25 + o.size * .4);
      if (!m) continue;
      s.life = 0;
      if (s.splash) {
        emit(S, "boom", { x: s.x, y: s.y, radius: s.splash });
        for (const o of S.mobs) if (!o.dead && dist(o, s) < s.splash) hurtMob(S, o, s.dmg, s.x, s.y, 6);
      } else if (s.turret) { emit(S, "hit", { x: m.x, y: m.y, z: m.z + m.size * .6, dmg: s.dmg }); hurtMob(S, m, s.dmg, s.x - s.vx, s.y - s.vy, s.knock); }
      else strike(S, m, s.dmg, s.knock);
    } else {
      const wall = blockAt(S, s.x, s.y);
      if (wall && defOf(wall).solid && !defOf(wall).low) { hurtBlock(S, wall, s.dmg / 2); s.life = 0; }
      else if (dist(s, p) < .42) { hurtPlayer(S, s.dmg, s.from); s.life = 0; }
    }
  }
}
function updateLoot(S, dt) {
  const p = S.p, drag = Math.exp(-4 * dt);
  for (const l of S.loot) {
    l.life -= dt;
    l.vz -= 12 * dt; l.z = Math.max(0, l.z + l.vz * dt);
    l.x += l.vx * dt; l.y += l.vy * dt;
    l.vx *= drag; l.vy *= drag;
    if (!S.floor.has(key(l.x, l.y))) { l.x += (CENTER - l.x) * dt * 1.2; l.y += (CENTER - l.y) * dt * 1.2; }
    const d = dist(l, p);
    if (d < p.stats.magnet) { l.x += (p.x - l.x) * 9 * dt; l.y += (p.y - l.y) * 9 * dt; }
    if (d < .45) { l.life = 0; const fresh = !S.seen.has(l.item); give(S, l.item, l.n); emit(S, "pickup", { x: p.x, y: p.y, item: l.item, n: l.n, fresh }); }
  }
}
function separate(S) {
  for (let i = 0; i < S.mobs.length; i++) for (let j = i + 1; j < S.mobs.length; j++) {
    const a = S.mobs[i], b = S.mobs[j], gap = (a.size + b.size) * .36, d = dist(a, b);
    if (d >= gap || d < .001 || !!MONSTERS[a.type].fly !== !!MONSTERS[b.type].fly) continue;
    const push = (gap - d) / d * .25, x = (a.x - b.x) * push, y = (a.y - b.y) * push;
    if (!MONSTERS[a.type].boss) moveMob(S, a, x, y, false);
    if (!MONSTERS[b.type].boss) moveMob(S, b, -x, -y, false);
  }
}

function startNight(S) {
  S.day = false; S.night++; S.left = RULES.night; S.spawn = 1.2;
  const bosses = Object.keys(MONSTERS).filter((id) => MONSTERS[id].boss);
  S.boss = S.night % 5 === 0 ? bosses[(S.night / 5 - 1) % bosses.length] : null;
  emit(S, "night", { boss: S.boss && MONSTERS[S.boss].name });
}
function startDay(S) {
  S.day = true; S.left = RULES.day; S.shots = [];
  for (const b of S.blocks.values()) if (b.crop && b.crop.days > 0 && --b.crop.days === 0) emit(S, "ripe", { x: b.x + .5, y: b.y + .5 });
  emit(S, "day");
}

export function step(S, input, dt) {
  if (S.over || S.choices) return;
  S.time += dt; S.left -= dt;
  updatePlayer(S, input, dt);
  for (const b of [...S.blocks.values()]) updateBlock(S, b, dt);
  for (const m of [...S.mobs]) if (!m.dead) updateMob(S, m, dt);
  separate(S);
  updateShots(S, dt);
  updateLoot(S, dt);
  S.mobs = S.mobs.filter((m) => !m.dead);
  S.shots = S.shots.filter((s) => s.life > 0);
  S.loot = S.loot.filter((l) => l.life > 0);
  if (!S.day) {
    if (S.boss && S.left < RULES.night - 6) { spawnMonster(S, S.boss, "normal", CENTER, -7); S.boss = null; }
    if (S.left > 5 && (S.spawn -= dt) <= 0) {
      S.spawn = Math.max(.5, 3 - S.night * .15);
      if (S.mobs.length < RULES.maxMonsters) spawnWave(S);
    }
  }
  if (S.left <= 0 && !S.over) S.day ? startNight(S) : startDay(S);
  if (S.p.xp >= xpNeed(S) && !S.over) {
    S.p.xp -= xpNeed(S); S.p.lvl++;
    const pool = Object.keys(UPGRADES).filter((id) => (S.taken[id] || 0) < UPGRADES[id].max);
    S.choices = [];
    while (S.choices.length < 3) {
      const id = weighted(S.upRng, pool.filter((u) => !S.choices.includes(u)).map((u) => [u, UPGRADES[u].rare ? 1 : 3]));
      S.choices.push(id);
    }
    emit(S, "level", { x: S.p.x, y: S.p.y });
  }
}
// For testing: take anything you like. Blocks come with the materials for 20 of them.
export function debugTake(S, id) {
  if (GEAR[id]) { S.gear[id] ||= 1; if (!isWeapon(id)) S.wear[GEAR[id].slot] = id; else if (!S.bar.includes(id)) keepWeapon(S, id); }
  else if (BLOCKS[id]) { for (const [m, n] of Object.entries(BLOCKS[id].cost)) give(S, m, n * 20); holdBlock(S, id); }
  else give(S, id, 50);
}
export const debugFree = (S) => { for (const id in ITEMS) give(S, id, 50); };
export { RECIPES };
