// The rules of the game. No drawing and no page here, so it also runs in tests and for two players over the internet.
import { RULES, ITEMS, CROPS, BLOCKS, FISTS, GEAR, RECIPES, MONSTERS, VARIANTS, UPGRADES, BASE_STATS, GOALS, WARES, MATERIAL_COST, TIERS, MOVES, BLUEPRINTS, SHIPS, NIGHT_STYLES, bossOf, bossHealth, lateGrowth, spawnPause, crowdSize, nightLength, dayLength } from "./data.js";
import { blueprintsFor } from "./blueprints.js";
import * as Sea from "./campaign.js";

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const key = (x, y) => `${Math.floor(x)},${Math.floor(y)}`;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const CENTER = 4.5, LOW = Math.floor(CENTER - RULES.size / 2); // the middle of the raft, and its first row of planks
const somewhere = (S) => LOW + roll(S) * RULES.size;

// Seeded random numbers, one row per subject: two players with the same seed get the same luck.
export function roll(S, row = "misc") {
  const a = S.dice[row] = S.dice[row] + 0x6D2B79F5 | 0;
  let t = Math.imul(a ^ a >>> 15, 1 | a);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
export const pick = (S, row, list) => list[Math.floor(roll(S, row) * list.length)];
export function weighted(S, row, entries) {
  let left = roll(S, row) * entries.reduce((sum, e) => sum + e[1], 0);
  for (const [value, odds] of entries) if ((left -= odds) < 0) return value;
  return entries[0][0];
}

function createPlayer(id, look = {}) {
  return {
    id, look, x: CENTER + (id ? .8 : 0), y: CENTER + .5, z: 0, fx: 0, fy: 1, hp: 100, cd: 0, swing: 0, hand: 1, hurt: 0, walk: 0, safe: 99, swim: false, steer: false, fish: 0, tug: 0, food: 100, drink: 100, starve: 0, fallen: 0, breath: RULES.breath, gasp: 0, gasps: 0, stroke: 0,
    down: false, ready: false, away: false, buffs: {}, hidden: 0, shield: 0, lucky: 0, rage: 0, slip: 0, hits: 0, bubbles: 0, revived: 0, kills: 0,
    bar: Array(RULES.slots).fill(null), sel: -1, back: -1, wear: { weapon: null, helmet: null, chest: null, boots: null, trinket: null },
    taken: {}, choices: null, owed: 0, stats: { ...BASE_STATS },
  };
}
// mode: endless, campaign or versus. bps: the blueprints the players own; nobody has any in versus.
export function createGame(seed = Math.floor(Math.random() * 2 ** 31), looks = [{}], { mode = "endless", bps = [] } = {}) {
  const S = {
    mode, bps: mode === "versus" || mode === "tournament" ? [] : [...bps], tally: {}, sea: null,
    seed, dice: { sea: seed + 4 | 0, spawn: seed | 0, loot: seed + 1 | 0, up: seed + 2 | 0, up2: seed + 2 | 0, misc: seed + 3 | 0 },
    time: 0, day: true, night: 0, left: RULES.start, long: RULES.start, spawn: 0, boss: null, kills: 0, over: false, nextId: 1, lvl: 1, xp: 0, goal: 0, made: {},
    links: [], kept: {}, cracks: {}, plan: null, raider: null, shopSide: 0, items: {}, gear: {}, seen: new Set(), floor: new Map(), blocks: new Map(), mobs: [], loot: [], shots: [], events: [],
    players: looks.map((look, i) => createPlayer(i, look)),
  };
  for (let x = LOW; x < LOW + RULES.size; x++) for (let y = LOW; y < LOW + RULES.size; y++) S.floor.set(key(x, y), 1);
  if (mode === "campaign") { Sea.begin(S); return S; }
  // A little wood washed up on the raft, so there is something to do before the first night.
  const spots = [[2.5, 2.6], [6.4, 2.5], [2.6, 6.4], [6.5, 6.3], [4.6, 2.4]];
  for (const [id, n] of [["wood", 2], ["wood", 2], ["wood", 2], ["wood", 1], ["coconut", 1]]) {
    const [x, y] = spots.splice(Math.floor(roll(S, "loot") * spots.length), 1)[0];
    S.loot.push({ id: S.nextId++, item: id, n, x, y, z: 0, vx: 0, vy: 0, vz: 0, life: 1e9 });
  }
  return S;
}

export const emit = (S, type, data = {}) => { S.events.push({ type, ...data }); };
const SHARED = new Set(["nights", "bosses", "campaigns"]); // also counted apart when you do it with a friend
export const count = (S, what, n = 1) => { // everything that achievements look at
  S.tally[what] = (S.tally[what] || 0) + n;
  if (SHARED.has(what) && S.players.filter((p) => !p.away).length > 1) S.tally[`coop.${what}`] = (S.tally[`coop.${what}`] || 0) + n;
};
// How strong monsters are: the night, or in the Campaign the part of the sea you are in.
export const level = (S) => S.sea ? S.sea.threat : S.mode === "tournament" ? Math.ceil(S.night * 1.7) : S.night;
// What something is made of: also for things you can only buy.
export const costOf = (id) => RECIPES[id]?.cost || MATERIAL_COST[id] || { wood: 4 };
// From when a material can be found: by night in Endless, by how dangerous the sea is in the Campaign.
export const since = (S, it) => (S.sea ? it.sea ?? it.night : it.night) ?? 1;
export const fail = (S, p, text) => { emit(S, "no", { who: p.id, text }); return false; };
export const have = (S, id) => S.items[id] || 0;
export const canPay = (S, cost) => Object.entries(cost).every(([id, n]) => have(S, id) >= n);
export const affordable = (S, cost) => Math.min(...Object.entries(cost).map(([id, n]) => Math.floor(have(S, id) / n)));
function spend(S, id, n = 1) {
  S.items[id] -= n;
  if (S.items[id] <= 0) { // used up: gone from the bag and from every hotbar
    delete S.items[id];
    for (const p of S.players) { const i = p.bar.indexOf(id); if (i >= 0) { p.bar[i] = null; if (p.sel === i) backToWeapon(p); } }
  }
}
export const pay = (S, cost) => { for (const [id, n] of Object.entries(cost)) spend(S, id, n); };
export function give(S, id, n = 1, p = S.players[0]) {
  S.items[id] = have(S, id) + n; S.seen.add(id); if (id === "star") count(S, "stars", n); if (id === "coin") count(S, "coins", n);
  if ((ITEMS[id].heal || ITEMS[id].drink) && !p.bar.some((b) => ITEMS[b]?.heal && ITEMS[id].heal || b === id)) { const i = p.bar.indexOf(null); if (i >= 0) p.bar[i] = id; } // your first food goes in by itself
}
export const blockAt = (S, x, y) => S.blocks.get(key(x, y));
export const defOf = (b) => BLOCKS[b.type];
export const levelBonus = (lvl) => 1 + .5 * (lvl - 1);
export const gearBonus = (lvl) => 1 + .2 * (lvl - 1);
export const xpNeed = (S) => Math.round(22 + S.lvl * 16 + S.lvl ** 2 * 1.5);
const buff = (p, stat) => p.buffs[stat] ? p.buffs[stat].mul : 1;
export const alive = (S) => S.players.filter((p) => !p.down && !p.away);

// Everything a player picked and wears, added up.
function refreshStats(p) {
  const s = p.stats = { ...BASE_STATS }, add = (stat, how, value) => { s[stat] = how === "add" ? s[stat] + value : s[stat] * value; };
  for (const [id, n] of Object.entries(p.taken)) for (let i = 0; i < n; i++) add(UPGRADES[id].stat, UPGRADES[id].how, UPGRADES[id].value);
  for (const id of Object.values(p.wear)) for (const g of GEAR[id]?.gives || []) add(...g);
  s.max += p.extra || 0; p.hp = Math.min(p.hp, s.max); p.breath = Math.min(p.breath, s.breath + 27);
}

// A blueprint for everybody in this game. It also goes to their accounts.
export function unlock(S, id) {
  if (S.cheat || S.mode === "versus" || S.mode === "tournament" || S.bps.includes(id)) return;
  S.bps.push(id); (S.learned ||= []).push(id); count(S, "blueprints"); emit(S, "blueprint", { id });
}

/* ---------- Hotbar: only what is in here can be used ---------- */

const isWeapon = (id) => GEAR[id]?.slot === "weapon";
export const fitsBar = (id) => isWeapon(id) || ["block", "food", "seed", "special", "tool"].includes(ITEMS[id]?.kind);
export const held = (p) => p.bar[p.sel] || null;
function select(p, i) {
  if (isWeapon(held(p))) p.back = p.sel;
  p.sel = i;
  p.wear.weapon = isWeapon(held(p)) ? held(p) : null;
}
function assign(p, i, id) {
  const old = p.bar.indexOf(id);
  if (old >= 0) p.bar[old] = p.bar[i]; // moving something swaps the two
  p.bar[i] = id;
  if (p.sel < 0 && isWeapon(id)) p.sel = i;
  select(p, p.sel);
}
function takeOut(p, id) { const i = p.bar.indexOf(id); if (i >= 0) { p.bar[i] = null; select(p, p.sel); } }
// Back to the weapon you had before you started building.
function backToWeapon(p) { select(p, isWeapon(p.bar[p.back]) ? p.back : p.bar.findIndex(isWeapon)); }
const gearValue = (g) => g ? g.guard || g.dmg * g.rate * (g.pellets ? 3 : 1) : 0;
function keepWeapon(p, id) {
  let i = p.bar.indexOf(null);
  if (i < 0) { // full: replace the weakest weapon
    const worst = p.bar.map((b, n) => [n, b]).filter(([, b]) => isWeapon(b)).sort((a, b) => gearValue(GEAR[a[1]]) - gearValue(GEAR[b[1]]))[0];
    if (!worst || gearValue(GEAR[worst[1]]) >= gearValue(GEAR[id])) return;
    i = worst[0];
  }
  p.bar[i] = id;
  if (gearValue(GEAR[id]) > gearValue(GEAR[p.wear.weapon]) && !BLOCKS[held(p)]) select(p, i); else select(p, p.sel);
}
function putInBar(p, id) { // a free slot, or else the last one that is not a weapon
  if (p.bar.includes(id)) return p.bar.indexOf(id);
  let i = p.bar.indexOf(null);
  if (i < 0) i = p.bar.findLastIndex((b) => !isWeapon(b));
  if (i < 0) i = RULES.slots - 1;
  p.bar[i] = id; select(p, p.sel);
  return i;
}

/* ---------- What players can do ---------- */

// station = null for the bag, or a placed block. Returns if this recipe can be made there.
export const unlocked = (need, station) => need[0] === "hand" || !!station && station.type === need[0] && station.lvl >= need[1];
export function placeProblem(S, p, id, x, y) {
  const def = BLOCKS[id], k = key(x, y);
  if (Math.hypot(x + .5 - p.x, y + .5 - p.y) > RULES.buildRange) return "Too far away";
  if (def.form === "floor") {
    if (S.floor.has(k)) return "The raft is already here";
    if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => S.floor.has(key(x + a, y + b)))) return "Must touch the raft";
    if (Math.hypot(x - CENTER, y - CENTER) > 20) return "Too far from the middle";
    if (S.sea && Sea.landUnder(S, x + .5, y + .5)) return "There is land here";
  } else {
    if (!S.floor.has(k)) return "That is the sea";
    if (S.blocks.has(k)) return "Something is already here";
    if (def.solid && !def.door && S.players.some((q) => !q.away && Math.abs(x + .5 - q.x) < .78 && Math.abs(y + .5 - q.y) < .78)) return "Someone is standing here";
  }
  return have(S, id) ? "" : "Make more of these first";
}
export function upgradeCost(b) {
  const def = defOf(b);
  if (b.lvl >= RULES.maxLevel) return null;
  if (def.up) return def.up[b.lvl - 1];
  return Object.fromEntries(Object.entries(costOf(b.type)).map(([id, n]) => [id, Math.ceil(n * (b.lvl + 1) * .5)]));
}
// Fixing costs materials in proportion to the damage.
export function repairCost(b) {
  const part = 1 - b.hp / b.max;
  if (part <= .01) return null;
  const [id, n] = Object.entries(costOf(b.type))[0];
  return { [id]: Math.max(1, Math.round(n * part / (RECIPES[b.type]?.n || 1))) };
}
export function gearUpCost(S, id) {
  const lvl = S.gear[id];
  if (!lvl || lvl >= RULES.maxLevel || GEAR[id].slot === "trinket") return null;
  return Object.fromEntries(Object.entries(costOf(id)).map(([m, n]) => [m, Math.ceil(n * (lvl + 1) * .4)]));
}
export const bestFood = (S, p) => { // the smallest food that fills you up, so good food is not wasted on a scratch
  const list = p.bar.filter((id) => ITEMS[id]?.heal && have(S, id)).sort((a, b) => ITEMS[a].heal - ITEMS[b].heal), missing = p.stats.max - p.hp;
  return list.find((id) => ITEMS[id].heal * p.stats.food >= missing) || list.at(-1) || null;
};
export const heal = (p, n) => { p.hp = Math.min(p.stats.max, p.hp + n); };
function eat(S, p, id) {
  const food = ITEMS[id];
  if (p.hp >= p.stats.max && !food.buff && !(food.fills && p.food < 92) && !(food.drink && p.drink < 92)) return fail(S, p, food.heal ? "You are not hungry" : "You are not thirsty");
  spend(S, id); p.food = Math.min(100, p.food + (food.fills || 0)); p.drink = Math.min(100, p.drink + (food.drink || 0));
  if (!food.heal) { emit(S, "drink", { x: p.x, y: p.y }); return count(S, "drunk"); }
  const n = Math.round(food.heal * p.stats.food);
  heal(p, n);
  if (food.buff) p.buffs[food.buff[0]] = { mul: food.buff[1], left: food.buff[2] * p.stats.buffTime, food: id };
  if (p.stats.burp) { emit(S, "word", { x: p.x, y: p.y, text: "BURP!", color: "#d8ff8a" }); for (const m of around(S, p.x, p.y, 3)) push(S, m, p.x, p.y, p.stats.burp * 2); }
  if (p.stats.stomach) p.shield = Math.max(p.shield, p.stats.stomach);
  emit(S, "eat", { x: p.x, y: p.y, heal: n }); count(S, "eaten");
}
const blockHere = (S, x, y) => S.blocks.get(`${x},${y}`);
export const near = (S, p, type) => [...S.blocks.values()].filter((b) => b.type === type && Math.hypot(b.x + .5 - p.x, b.y + .5 - p.y) < 3.5).sort((a, b) => b.lvl - a.lvl)[0];

// Every action goes through here, also the ones that come from the other player's computer.
const ACTIONS = {
  select(S, p, i) { if (i >= -1 && i < RULES.slots) { select(p, i); emit(S, "equip", { who: p.id }); } },
  weapon(S, p) { backToWeapon(p); },
  assign(S, p, i, id) { if (i >= 0 && i < RULES.slots && fitsBar(id) && (S.gear[id] || have(S, id))) { assign(p, i, id); emit(S, "equip", { who: p.id }); } },
  takeOut(S, p, id) { takeOut(p, id); },
  hold(S, p, id) { if (BLOCKS[id] && have(S, id)) select(p, putInBar(p, id)); },
  wear(S, p, id) {
    if (!S.gear[id] || isWeapon(id)) return;
    const slot = GEAR[id].slot; p.wear[slot] = p.wear[slot] === id ? null : id; refreshStats(p); emit(S, "equip", { who: p.id });
  },
  place(S, p, x, y, rot = 0) {
    const id = held(p), def = BLOCKS[id];
    if (!def) return;
    const problem = placeProblem(S, p, id, x, y);
    if (problem) return fail(S, p, problem);
    spend(S, id);
    if (def.form === "floor") S.floor.set(key(x, y), 1);
    else { const max = Math.round(def.hp * p.stats.blockHp); const lvl = S.kept[id] || 1, full = Math.round(max * levelBonus(lvl)); delete S.kept[id]; S.blocks.set(key(x, y), { id: S.nextId++, type: id, x, y, lvl, hp: full, max: full, cd: 0, crop: null, by: p.id, rot: rot & 3, ...(id === "rainBarrel" ? { water: 2 } : id === "lever" ? { on: 1 } : {}) }); }
    S.made[`put ${id}`] = (S.made[`put ${id}`] || 0) + 1;
    emit(S, "place", { x: x + .5, y: y + .5, block: id }); count(S, "placed"); if (def.wall) count(S, "walls"); if (def.form === "floor") count(S, "planks");
  },
  // Pick up a block and put it somewhere else. It keeps its level.
  move(S, p, x, y, tx, ty, rot = 0) {
    const b = blockHere(S, x, y), problem = b && moveProblem(S, p, b, tx, ty);
    if (!b) return;
    if (problem) return fail(S, p, problem);
    S.blocks.delete(key(x, y)); Object.assign(b, { x: tx, y: ty, rot: rot & 3 }); S.blocks.set(key(tx, ty), b);
    emit(S, "place", { x: tx + .5, y: ty + .5, block: b.type }); count(S, "moved");
  },
  upgrade(S, p, x, y) {
    const b = blockHere(S, x, y), cost = b && upgradeCost(b);
    if (!cost || !canPay(S, cost)) return fail(S, p, "Not enough materials");
    pay(S, cost);
    const old = b.max;
    b.max = Math.round(b.max / levelBonus(b.lvl) * levelBonus(b.lvl + 1)); b.lvl++; b.hp += b.max - old;
    emit(S, "upgrade", { x: x + .5, y: y + .5 }); count(S, "upgraded"); if (b.lvl === RULES.maxLevel) count(S, "maxed");
  },
  repair(S, p, x, y) {
    const b = blockHere(S, x, y), cost = b && repairCost(b);
    if (!cost || !canPay(S, cost)) return fail(S, p, "Not enough materials");
    pay(S, cost); b.hp = b.max; emit(S, "place", { x: x + .5, y: y + .5, block: b.type }); count(S, "repaired");
  },
  remove(S, p, x, y) { // you get the block back, unless it is nearly broken
    const b = blockHere(S, x, y);
    if (!b) return;
    if (defOf(b).safe) return fail(S, p, "You cannot sail without this. You can move it.");
    S.blocks.delete(key(x, y)); unplug(S, b); if (keeps(b) && b.lvl > 1) S.kept[b.type] = b.lvl;
    if (keeps(b) || b.hp > b.max * .4) give(S, b.type, 1, p);
    emit(S, "remove", { x: x + .5, y: y + .5, block: b.type });
  },
  craft(S, p, id, n = 1) {
    const r = Object.hasOwn(RECIPES, id) && RECIPES[id]; if (!r) return; id = r.out;
    if (GEAR[id] && S.gear[id]) return;
    if (ITEMS[id].blueprint && !S.bps.includes(id)) return fail(S, p, "You need the blueprint for this");
    const station = r.need[0] === "hand" ? null : near(S, p, r.need[0]);
    if (!unlocked(r.need, station)) return fail(S, p, `Stand next to a ${BLOCKS[r.need[0]].name}`);
    if (station?.type === "furnace") return melt(S, p, station, r, n);
    const own = station?.type === "fabricator" && !station.live; if (own && !(station.fuel > 0)) return fail(S, p, "No power. Put fuel in it, or connect a Generator");
    let done = 0;
    for (n = clamp(Math.floor(n) || 1, 1, 50); done < n && canPay(S, r.cost) && !(GEAR[id] && done) && !(own && !(station.fuel > 0)); done++) {
      if (own) station.fuel--;
      if (roll(S) >= p.stats.thrift) pay(S, r.cost); else emit(S, "word", { x: p.x, y: p.y, text: "Free!", color: "#8dff9a" });
      if (GEAR[id]) {
        S.gear[id] = 1; S.seen.add(id);
        const slot = GEAR[id].slot;
        if (slot === "weapon") keepWeapon(p, id);
        else if (!p.wear[slot] || gearValue(GEAR[id]) > gearValue(GEAR[p.wear[slot]])) { p.wear[slot] = id; refreshStats(p); }
      } else give(S, r.out, r.n, p);
    }
    if (!done) return fail(S, p, "Not enough materials");
    if (["block", "special", "food", "tool"].includes(ITEMS[id].kind) && !p.bar.includes(id) && p.bar.includes(null)) putInBar(p, id);
    S.made[id] = (S.made[id] || 0) + done * r.n;
    emit(S, "craft", { who: p.id, item: id, n: done * r.n }); count(S, "crafted", done); if (ITEMS[id].blueprint) count(S, "blueprinted", done); if (GEAR[id]) count(S, "geared"); if (r.need[0] === "campfire") count(S, "cooked", done);
  },
  upgradeGear(S, p, id) {
    const cost = gearUpCost(S, id);
    if (!cost || !canPay(S, cost)) return fail(S, p, "Not enough materials");
    pay(S, cost); S.gear[id]++; emit(S, "upgrade", { x: p.x, y: p.y }); count(S, "upgraded"); if (S.gear[id] === RULES.maxLevel) count(S, "maxedGear");
  },
  // Food, seeds and special items in the hotbar are used at once.
  use(S, p, id) {
    const it = ITEMS[id];
    if (!it || p.down || !have(S, id) || !p.bar.includes(id)) return fail(S, p, "You have none left");
    if (it.heal || it.drink) return it.drink && !it.heal && thirsty(S, p) ? null : eat(S, p, id);
    if (it.kind === "seed") return ACTIONS.plant(S, p, id);
    if (id === "hammer") { const b = facing(S, p); return b && repairCost(b) ? ACTIONS.repair(S, p, b.x, b.y) : fail(S, p, "Look at a damaged block"); }
    if (id === "rod") return cast(S, p);
    if (it.kind !== "special") return;
    if (SPECIALS[id](S, p) === false) return;
    if (roll(S) >= p.stats.pockets) spend(S, id);
    emit(S, "special", { x: p.x, y: p.y, item: id }); count(S, "specials");
  },
  plant(S, p, seed, x, y) {
    const b = x === undefined ? facing(S, p) : blockHere(S, x, y);
    if (!b || b.type !== "planter" || b.crop || !have(S, seed)) return fail(S, p, "Look at an empty Planter");
    spend(S, seed);
    const id = ITEMS[seed].crop, crop = CROPS[id];
    b.crop = { id, days: Math.max(1, crop.days - (b.lvl >= 3 ? 1 : 0)), total: crop.days };
    emit(S, "plant", { x: b.x + .5, y: b.y + .5 });
  },
  harvest(S, p, x, y) {
    const b = blockHere(S, x, y);
    if (!b?.crop || b.crop.days > 0) return;
    const crop = CROPS[b.crop.id], n = crop.n + p.stats.harvest + b.lvl - 1;
    give(S, crop.gives, n, p); give(S, `${b.crop.id}Seed`, 1, p);
    emit(S, "harvest", { x: b.x + .5, y: b.y + .5, item: crop.gives, n }); count(S, "harvested");
    b.crop = null;
  },
  opened(S) { S.made.open = 1; },
  // Give this block what it needs: water for a plant, a bottle out of the Rain Barrel, fuel, or a push on the switch.
  tend(S, p, x, y) {
    const b = blockHere(S, x, y); if (!b || Math.hypot(b.x + .5 - p.x, b.y + .5 - p.y) > 3.6) return; const at = { x: x + .5, y: y + .5 };
    if (b.type === "rainBarrel") { if (!(b.water > 0)) return fail(S, p, "Empty. It fills by itself"); b.water--; give(S, "water", 1, p); return emit(S, "pickup", { who: p.id, x: p.x, y: p.y, item: "water", n: 1 }); }
    if (b.type === "planter") { if (!b.crop?.days || b.crop.wet) return; if (!have(S, "water")) return fail(S, p, "You need a Bottle of Water"); spend(S, "water"); b.crop.wet = 1; count(S, "watered"); return emit(S, "watered", at); }
    if (b.type === "lever") { b.on = b.on ? 0 : 1; return emit(S, "switch", at); }
    const id = have(S, "fuel") ? "fuel" : b.type === "generator" && have(S, "coal") ? "coal" : ""; if (!defOf(b).gives2 && b.type !== "fabricator") return;
    if (!id) return fail(S, p, b.type === "generator" ? "You need Coal or a Fuel Can" : "You need a Fuel Can"); if ((b.fuel || 0) >= tankOf(b)) return fail(S, p, "It is full");
    spend(S, id); b.fuel = Math.min(tankOf(b), (b.fuel || 0) + (b.type === "fabricator" ? 5 : id === "fuel" ? 90 : 35)); emit(S, "fuelled", at);
  },
  // A wire between two blocks. Doing it again takes the wire away.
  link(S, p, x, y, tx, ty) {
    const a = blockHere(S, x, y), b = blockHere(S, tx, ty); if (!a || !b || a === b || !plugs(a) || !plugs(b)) return fail(S, p, "This does not use power");
    const i = S.links.findIndex(([q, w]) => q === a.id && w === b.id || q === b.id && w === a.id);
    if (i >= 0) { S.links.splice(i, 1); give(S, "wire", 1, p); return emit(S, "unplug", { x: tx + .5, y: ty + .5 }); }
    if (Math.hypot(a.x - b.x, a.y - b.y) > REACH) return fail(S, p, "Too far for one wire"); if (!have(S, "wire")) return fail(S, p, "You need Wire");
    spend(S, "wire"); S.links.push([a.id, b.id]); electricity(S, 0); count(S, "wired"); emit(S, "plug", { x: tx + .5, y: ty + .5 });
  },
  buy(S, p, i) { // from the merchant
    const w = S.shop?.[i], at = shopSpot(S); if (!w || !at || dist(at, p) > 3.4) return;
    if (w.left < 1) return fail(S, p, "Sold out"); if (have(S, "coin") < w.price) return fail(S, p, "Not enough coins");
    if (w.id === "oldDrawing" && !unknownBlueprints(S).length) return fail(S, p, "You know every blueprint already");
    spend(S, "coin", w.price); w.left--; count(S, "bought"); emit(S, "craft", { who: p.id, item: w.id, n: w.n });
    if (GEAR[w.id]) { S.gear[w.id] ||= 1; S.seen.add(w.id); if (isWeapon(w.id)) keepWeapon(p, w.id); else { p.wear[GEAR[w.id].slot] = w.id; refreshStats(p); } return; }
    give(S, w.id, w.n, p); if (fitsBar(w.id) && !p.bar.includes(w.id) && p.bar.includes(null)) putInBar(p, w.id);
  },
  choose(S, p, i) {
    const id = p.choices?.[i];
    if (!id) return;
    const max = p.stats.max;
    p.taken[id] = (p.taken[id] || 0) + 1; p.choices = null; refreshStats(p); heal(p, Math.max(0, p.stats.max - max));
    if (id === "bubble") p.bubbles = p.stats.bubble;
    emit(S, "chosen", { who: p.id, x: p.x, y: p.y });
    offerUpgrade(S, p);
  },
  ready(S, p) { if (S.mode === "tournament") return; if (S.day && !S.over && !(S.sea && Sea.still(S))) { p.ready = !p.ready; emit(S, "ready", { who: p.id, on: p.ready }); } },
  steer(S, p) { Sea.steer(S, p); }, travel(S, p, id, again) { Sea.travel(S, p, id, again); },
  stop(S, p) { p.fish = p.tug = 0; p.steer = false; },
  touch(S, p, id, n) { Sea.touch(S, p, id, n); }, trade(S, p, id, i) { Sea.trade(S, p, id, i); }, quest(S, p, id) { Sea.quest(S, p, id); }, part(S, p, id) { Sea.part(S, p, id); }, bounty(S, p) { if (S.sea) Sea.bounty(S, p); },
  // For testing: take anything you like. Such a game never counts for records or rewards.
  take(S, p, id) {
    S.cheat = 1;
    if (GEAR[id]) { S.gear[id] ||= 1; S.seen.add(id); if (isWeapon(id)) { if (!p.bar.includes(id)) keepWeapon(p, id); } else { p.wear[GEAR[id].slot] = id; refreshStats(p); } }
    else { give(S, id, ITEMS[id].kind === "mat" ? 50 : 10, p); if (fitsBar(id)) { const i = putInBar(p, id); if (BLOCKS[id]) select(p, i); } }
    emit(S, "craft", { who: p.id });
  },
  takeAll(S, p) { S.cheat = 1; for (const it of Object.values(ITEMS)) if (["mat", "seed", "part"].includes(it.kind) || it.id === "water") give(S, it.id, 50, p); emit(S, "craft", { who: p.id }); },
};
export function act(S, p, name, ...args) {
  if (S.over || !Object.hasOwn(ACTIONS, name) || p.choices && name !== "choose") return;
  if (args.some((a) => typeof a === "number" ? !Number.isFinite(a) : !["string", "boolean"].includes(typeof a) && a !== undefined) || ["place", "move", "upgrade", "repair", "remove", "harvest", "buy", "tend", "link"].includes(name) && !args.every(Number.isInteger)) return;
  if (["touch", "trade", "quest", "part", "steer", "travel"].includes(name)) { if (!S.sea || S.over || name !== "steer" && typeof args[0] !== "string") return; }
  else if (typeof args[0] === "string" && name !== "takeOut" && !Object.hasOwn(ITEMS, args[0])) return;
  if (p.down && !["choose", "ready"].includes(name)) return;
  ACTIONS[name](S, p, ...args);
}

/* ---------- Electricity: generators, wires, switches and machines ---------- */
export const REACH = 7;
export const plugs = (b) => { const d = defOf(b); return !!(d.gives2 || d.needs || b.type === "lever"); };
export const tankOf = (b) => b.type === "fabricator" ? 10 + b.lvl * 5 : 240 + b.lvl * 60;
export const powerOf = (b) => (defOf(b).gives2 || 0) * levelBonus(b.lvl);
const unplugged = (S, b) => { S.links = S.links.filter(([q, w]) => q !== b.id && w !== b.id); };
function unplug(S, b) { const n = S.links.length; S.links = S.links.filter(([q, w]) => q !== b.id && w !== b.id); if (n > S.links.length) give(S, "wire", n - S.links.length); }
// Power runs from every generator through the wires. The nearest machines get it first.
export function electricity(S, dt) {
  const by = new Map([...S.blocks.values()].map((b) => [b.id, b])); if (S.links.some(([a, b]) => !by.has(a) || !by.has(b))) S.links = S.links.filter(([a, b]) => by.has(a) && by.has(b)); // something was broken
  const next = new Map(), done = new Set(); for (const [a, b] of S.links) for (const [q, w] of [[a, b], [b, a]]) next.set(q, [...next.get(q) || [], w]);
  for (const b of by.values()) if (plugs(b)) b.live = 0;
  for (const g of by.values()) if (defOf(g).gives2 && g.fuel > 0 && !done.has(g.id)) {
    const line = [g.id], found = [], from = []; done.add(g.id);
    for (let i = 0; i < line.length; i++) { const b = by.get(line[i]); if (defOf(b).gives2) { if (b.fuel > 0) from.push(b); } else found.push(b); if (b.type === "lever" && !b.on) continue; for (const id of next.get(b.id) || []) if (!done.has(id)) { done.add(id); line.push(id); } }
    let left = from.reduce((n, b) => n + powerOf(b), 0), used = 0; const all = left;
    for (const b of found) { const need = defOf(b).needs || 0; if (b.type === "lever") b.live = b.on ? 1 : 0; else if (need <= left) { b.live = 1; left -= need; if (b.type === "lamp" || defOf(b).turret && !S.day) used += need; } }
    for (const b of from) { b.live = 1; b.fuel = Math.max(0, b.fuel - dt * used / all); }
  }
}
// The furnace works through a list. What is ready goes into your bag.
function melt(S, p, b, r, n) {
  b.jobs ||= []; let done = 0;
  for (n = clamp(Math.floor(n) || 1, 1, 50); done < n && canPay(S, r.cost); done++) pay(S, r.cost);
  if (!done) return fail(S, p, "Not enough materials");
  const job = b.jobs.find((j) => j.id === r.id); if (job) job.n += done; else b.jobs.push({ id: r.id, n: done, left: MELT }); b.by = p.id; emit(S, "melt", { x: b.x + .5, y: b.y + .5 });
}
export const MELT = 5;
// Water in your hand and a dry plant in front of you: then the plant gets it, unless you are really thirsty.
function thirsty(S, p) { const b = facing(S, p); if (b?.type !== "planter" || !b.crop?.days || b.crop.wet || p.drink < 30) return false; ACTIONS.tend(S, p, b.x, b.y); return true; }

/* ---------- Special items ---------- */

export function moveProblem(S, p, b, x, y) {
  if (b.x === x && b.y === y) return "";
  const had = S.items[b.type]; S.items[b.type] = 1; // moving costs nothing
  const problem = placeProblem(S, p, b.type, x, y);
  if (had) S.items[b.type] = had; else delete S.items[b.type];
  return problem;
}
// Fishing: stand still at the water for a moment.
const waterNear = (S, p) => [[0, 0], [1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3]].some(([a, b]) => !S.floor.has(key(p.x + a, p.y + b)) && !(S.sea && Sea.landUnder(S, p.x + a, p.y + b)));
// First you wait, then something pulls: click again right then. The more you catch in one day, the longer you wait.
export const TUG = 1.15;
function cast(S, p) {
  if (p.tug > 0) { p.tug = 0; return reelIn(S, p); }
  if (p.fish > 0) { p.fish = 0; return emit(S, "reel", { who: p.id }); }
  if (p.swim || !waterNear(S, p)) return fail(S, p, "Stand next to the water");
  const [x, y] = [[p.fx, p.fy], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [p.x + a * 2.2, p.y + b * 2.2]).find(([a, b]) => !S.floor.has(key(a, b)) && !(S.sea && Sea.landUnder(S, a, b))) || [p.x + p.fx * 2.2, p.y + p.fy * 2.2]; // always into the water
  const d = Math.hypot(x - p.x, y - p.y) || 1; p.fx = (x - p.x) / d; p.fy = (y - p.y) / d; p.floats = [x, y];
  p.fish = (6 + roll(S) * 8) * (1 + Math.min(1.5, (S.catches || 0) * .12)); p.tug = 0; emit(S, "cast", { who: p.id, x, y });
}
function reelIn(S, p) {
  const extra = S.sea && Sea.catchOf(S), n = roll(S), id = extra || (n < .74 ? "fish" : n < .88 ? "wood" : level(S) > 1 && n < .94 ? "slime" : "fish"), [x, y] = p.floats || [p.x + p.fx, p.y + p.fy];
  S.catches = (S.catches || 0) + 1; give(S, id, 1, p); emit(S, "pickup", { who: p.id, x: p.x, y: p.y, item: id, n: 1 });
  count(S, "caught"); if (S.sea) S.sea.counts.caught = (S.sea.counts.caught || 0) + 1;
  emit(S, "caught", { who: p.id, item: id, x, y });
}
function fishing(S, p, dt) {
  if (p.tug > 0) { if (p.walk || (p.tug -= dt) <= 0) { p.tug = 0; if (!p.walk) emit(S, "missed", { who: p.id, x: p.floats[0], y: p.floats[1] }); } return; }
  if (p.fish > 0) { if (p.walk) p.fish = 0; else if ((p.fish -= dt) <= 0) { p.fish = 0; p.tug = TUG; emit(S, "bite", { who: p.id, x: p.floats[0], y: p.floats[1] }); } }
}
export const around = (S, x, y, r) => S.mobs.filter((m) => !m.dead && !(m.under > 0) && Math.hypot(m.x - x, m.y - y) < r + m.size * .3);
const boomSize = (S, p, r) => r * p.stats.boom;
// Throws land on the nearest group, or a bit in front of you.
function target(S, p, range = 6) {
  const m = around(S, p.x, p.y, range).sort((a, b) => dist(a, p) - dist(b, p))[0];
  return m ? { x: m.x, y: m.y } : { x: p.x + p.fx * 3, y: p.y + p.fy * 3 };
}
const lob = (S, p, kind) => { const t = target(S, p); S.shots.push({ id: S.nextId++, kind, x: p.x, y: p.y, vx: (t.x - p.x) / .5, vy: (t.y - p.y) / .5, life: .5, lob: 1, mine: true, by: p.id }); };
const push = (S, m, x, y, power) => { if (MONSTERS[m.type].boat) return; const d = Math.hypot(m.x - x, m.y - y) || 1, k = power / Math.max(.6, m.size) ** 1.3; m.vx += (m.x - x) / d * k; m.vy += (m.y - y) / d * k; };
const SPECIALS = {
  bandage(S, p) { if (p.hp >= p.stats.max) return fail(S, p, "You are not hurt"); const n = ITEMS.bandage.heals * p.stats.food; heal(p, n); emit(S, "eat", { x: p.x, y: p.y, heal: Math.round(n) }); },
  bomb: (S, p) => lob(S, p, "bomb"), glueBomb: (S, p) => lob(S, p, "glueBomb"), fireBottle: (S, p) => lob(S, p, "fireBottle"), iceBall: (S, p) => lob(S, p, "iceBall"),
  smoke(S, p) { p.hidden = 6; },
  conch(S, p) { for (const m of around(S, p.x, p.y, 14)) { push(S, m, p.x, p.y, MONSTERS[m.type].boss ? 14 : 32); m.stun = Math.max(m.stun, 1.2); } },
  soda(S, p) { for (const stat of ["speed", "rate"]) p.buffs[stat] = { mul: 1.6, left: 12 * p.stats.buffTime, food: "soda" }; },
  bubbleShield(S, p) { p.shield = Math.max(p.shield, 6); },
  gullWhistle(S, p) { for (let i = 0; i < 10; i++) S.shots.push({ id: S.nextId++, kind: "gull", x: p.x + (roll(S) - .5) * 3, y: p.y + (roll(S) - .5) * 3, vx: 0, vy: 0, life: 6, seek: 7, dmg: (18 + level(S) * 4) * p.stats.gadget, knock: 4, mine: true, turret: true, wait: i * .25, by: p.id }); },
  cookie(S, p) { p.lucky = 30; },
  pearlHome(S, p) { emit(S, "puff", { x: p.x, y: p.y }); p.x = p.y = CENTER; for (let i = 0; i < 80 && !standable(S, p.x, p.y); i++) { p.x = somewhere(S); p.y = somewhere(S); } },
  firework(S, p) { const list = around(S, p.x, p.y, 12); if (!list.length) return fail(S, p, "No monsters nearby"); for (let i = 0; i < 6; i++) S.shots.push({ id: S.nextId++, kind: "rocket", x: p.x, y: p.y, vx: Math.cos(i) * 5, vy: Math.sin(i) * 5, life: 4, seek: 9, dmg: (40 + level(S) * 8) * p.stats.gadget, knock: 6, splash: 1.2, mine: true, turret: true, wait: i * .15, by: p.id }); },
  meteor: (S, p) => lob(S, p, "meteor"), seaMine: (S, p) => lob(S, p, "seaMine"),
  hourglass(S) { for (const m of S.mobs) { m.stun = Math.max(m.stun, MONSTERS[m.type].boss ? 3 : 6); m.ice = m.stun; } S.shots = S.shots.filter((s) => s.mine); },
  feast(S) { for (const q of alive(S)) { emit(S, "eat", { x: q.x, y: q.y, heal: Math.round(q.stats.max - q.hp) }); q.hp = q.stats.max; } },
  ghostLantern(S, p) { for (let i = 0; i < 8; i++) S.shots.push({ id: S.nextId++, kind: "spook", x: p.x + Math.cos(i * .8) * 1.5, y: p.y + Math.sin(i * .8) * 1.5, vx: 0, vy: 0, life: 14, seek: 6, dmg: (26 + level(S) * 6) * p.stats.gadget, knock: 2, mine: true, turret: true, pierce: 5, hitIds: [], wait: i * .15, by: p.id }); },
  goldenHook(S, p) { const list = around(S, p.x, p.y, 7).filter((m) => !m.hooked); if (!list.length) return fail(S, p, "No monsters nearby"); for (const m of list) { m.hooked = 1; dropOne(S, m); emit(S, "word", { x: m.x, y: m.y, text: "Yoink!", color: "#ffd24a" }); } },
  goldenCoconut(S, p) { p.extra = (p.extra || 0) + 15; refreshStats(p); p.hp = p.stats.max; emit(S, "eat", { x: p.x, y: p.y, heal: 15 }); },
  treasureMap(S, p) { const list = Object.values(ITEMS).filter((it) => it.kind === "mat" && it.odds && since(S, it) <= Math.max(4, level(S))).slice(-4); for (let i = 0; i < 3; i++) { const it = pick(S, "shop", list); give(S, it.id, 5, p); emit(S, "pickup", { who: p.id, x: p.x, y: p.y + i * .3, item: it.id, n: 5 }); } emit(S, "opened", { x: p.x, y: p.y }); },
  oldDrawing(S, p) { const list = unknownBlueprints(S); if (!list.length) return fail(S, p, "You know every blueprint already"); unlock(S, pick(S, "shop", list)); },
  jollyRoger(S, p) { for (const m of S.mobs) m.fear = MONSTERS[m.type].boss ? 2 : 6; emit(S, "word", { x: p.x, y: p.y, text: "Yarrr!", color: "#ffffff" }); },
  messageBottle(S, p) { if (!S.mobs.length) return fail(S, p, "No monsters nearby"); S.shots.push({ id: S.nextId++, kind: "shark", x: CENTER, y: CENTER - 9, vx: 0, vy: 0, life: 12, seek: 9, dmg: (60 + level(S) * 14) * p.stats.gadget, knock: 9, mine: true, turret: true, pierce: 14, hitIds: [], by: p.id }); },
  medusa(S) { for (const m of S.mobs) { m.stun = MONSTERS[m.type].boss ? 2 : 4; m.stone = m.stun; } },
};
function land(S, s) { // a thrown item hits the deck
  const p = S.players[s.by] || S.players[0], power = p.stats.gadget, r = boomSize(S, p, { meteor: 4.2, seaMine: 3.4 }[s.kind] || 1.9), hit = around(S, s.x, s.y, r);
  if (s.kind === "meteor") { emit(S, "boom", { x: s.x, y: s.y, radius: r, fire: 1 }); for (const m of hit) { hurtMob(S, m, (190 + level(S) * 26) * power, s.x, s.y, 14, p); m.burn = (12 + level(S) * 3) * power; m.burnFor = 5; m.by = p.id; } }
  if (s.kind === "seaMine") { emit(S, "boom", { x: s.x, y: s.y, radius: r }); for (const m of hit) hurtMob(S, m, (95 + level(S) * 14) * power, s.x, s.y, 13, p); }
  if (s.kind === "bolt") { emit(S, "strike", { x: s.x, y: s.y }); for (const m of around(S, s.x, s.y, 1.3)) hurtMob(S, m, s.dmg * 4, s.x, s.y, 6); for (const q of alive(S)) if (dist(q, s) < 1.15) hurtPlayer(S, q, s.dmg); for (const b of [...S.blocks.values()]) if (Math.hypot(b.x + .5 - s.x, b.y + .5 - s.y) < .8) hurtBlock(S, b, s.dmg * 2); return; }
  if (s.kind === "slam") { // from a boss or a clam
    emit(S, "boom", { x: s.x, y: s.y, radius: s.r }); for (const q of alive(S)) if (dist(q, s) < s.r) hurtPlayer(S, q, s.dmg);
    for (const b of [...S.blocks.values()]) if (Math.hypot(b.x + .5 - s.x, b.y + .5 - s.y) < s.r) hurtBlock(S, b, s.dmg * 1.4 * bite(S)); if (s.crack) for (const k of edges(S)) { const [x, y] = k.split(",").map(Number); if (Math.hypot(x + .5 - s.x, y + .5 - s.y) < s.r) crack(S, k, s.dmg * 1.5); } return;
  }
  if (s.kind === "bomb") { emit(S, "boom", { x: s.x, y: s.y, radius: r }); for (const m of hit) hurtMob(S, m, (55 + level(S) * 9) * power, s.x, s.y, 9, p); }
  if (s.kind === "fireBottle") { emit(S, "boom", { x: s.x, y: s.y, radius: r, fire: 1 }); for (const m of hit) { m.burn = (9 + level(S) * 2) * power; m.burnFor = 5; m.by = p.id; } }
  if (s.kind === "iceBall") { emit(S, "freeze", { x: s.x, y: s.y, radius: r }); for (const m of hit) { m.stun = Math.max(m.stun, MONSTERS[m.type].boss ? 1 : 3); m.ice = m.stun; } }
  if (s.kind === "glueBomb") { emit(S, "splat", { x: s.x, y: s.y, radius: r }); for (const m of hit) m.slow = 6; }
}

/* ---------- Monsters ---------- */

export function spawnMonster(S, type, variant, x, y, lvl = level(S), tier = "") {
  const t = MONSTERS[type], v = VARIANTS[variant], n = Math.max(0, lvl - 1), crowd = S.players.length > 1 ? 1.35 : 1;
  const k = TIERS[tier], late = S.sea ? 1 : lateGrowth(lvl);
  const hp = Math.round(crowd * (k ? bossHealth(type, lvl) * k.hp : t.hp * v.hp * (t.boss ? 1 + Math.max(0, lvl - t.night) * .12 : (1 + .07 * n + .005 * n * n) * late)));
  const m = {
    id: S.nextId++, type, variant, x, y, z: 0, hp, max: hp, dmg: k ? (9 + lvl * 1.05) * k.dmg : t.dmg * v.dmg * (1 + .03 * n) * Math.sqrt(late), speed: t.speed * v.speed * (S.sea || t.boss ? 1 : .88),
    size: t.size * v.size * (k?.size || 1), name: `${v.name} ${t.name}`.trim(), vx: 0, vy: 0, stun: 0, cd: .4 + roll(S), act: 1 + roll(S) * 2,
    rush: 0, back: 0, hit: 0, slow: 0, burn: 0, burnFor: 0, bite: 0, t: roll(S) * 9, angle: 0, spike: 0, stone: 0, ice: 0, bubble: 0, fear: 0, ...(tier && { tier }),
  };
  S.mobs.push(m);
  return m;
}
// Which monsters there are by now, the newest first.
export function nightKinds(night) {
  const list = Object.entries(MONSTERS).filter(([, t]) => !t.boss && !t.sea && !t.water && !t.boat && t.night <= night).sort((a, b) => b[1].night - a[1].night).map(([id]) => id);
  return list.slice(0, 7);
}
// What tonight will be like. Everything is decided here, with the dice both rivals share.
function planNight(S) {
  const lvl = Math.max(1, level(S)), r = () => roll(S, "spawn"), boss = !!S.boss, dice = [r(), r(), r(), r()], old = S.plan?.style;
  const all = Object.entries(MONSTERS).filter(([, t]) => !t.boss && !t.sea && !t.water && !t.boat && t.night <= lvl).map(([id]) => id), only = { air: (t) => t.fly, siege: (t) => t.goal === "build", shots: (t) => t.ranged };
  const styles = Object.entries(NIGHT_STYLES).filter(([id, s]) => s.night <= lvl && id !== old && (!only[id] || all.some((k) => only[id](MONSTERS[k])))).map(([id, s]) => [id, s.odds]);
  let style = weighted(S, "spawn", styles.length ? styles : [["mixed", 1]]); if (boss || S.night === 1) style = "mixed";
  const s = NIGHT_STYLES[style], pool = (only[style] ? all.filter((k) => only[style](MONSTERS[k])) : nightKinds(lvl)).sort((a, b) => MONSTERS[b].night - MONSTERS[a].night).slice(0, 7), kinds = [];
  for (let i = 0; i < 4; i++) { const at = Math.floor(r() ** 1.4 * pool.length); if (kinds.length < Math.min(s.kinds, S.night < 3 ? S.night : 9) && pool.length) kinds.push(pool.splice(at, 1)[0]); }
  if (S.night > 9 && style === "mixed") { const list = nightKinds(Math.max(1, lvl - 7)); kinds.push(list[Math.floor(dice[3] * list.length)]); } // an old friend
  const every = S.mode === "tournament" ? 2 : 4, tier = SHIPS.findLastIndex((q) => q && q.from <= lvl), boat = !boss && (S.raider || tier > 0 && (S.night % every === 0 || dice[0] < .16));
  S.plan = { style, kinds, pace: (s.pace || 1) * (boss ? .55 : 1), crowd: (s.crowd || 1) * (boss ? .6 : 1), chief: !boss && S.night % 3 === 2 ? kinds[Math.floor(dice[1] * kinds.length)] : "", boat: boat ? S.raider || { type: SHIPS[Math.max(1, tier)].type, part: 1 } : null, side: Math.floor(dice[2] * 4) };
}
const ringAt = (S) => 11 + Math.max(0, Math.sqrt(S.floor.size) / 2 - 4);
// full: there are enough already. The dice roll anyway, so two rivals keep seeing the same monsters.
function spawnWave(S, full) {
  const lvl = level(S), plan = S.sea ? null : S.plan || (planNight(S), S.plan), s = plan ? NIGHT_STYLES[plan.style] : {}, kinds = plan ? plan.kinds.map((id, i) => [id, i < 2 ? 1.5 : 1]) : Sea.kinds(S).map((id, i) => [id, i < 2 ? 1.5 : 1]), at = S.sea ? Sea.waveAt(S) : { x: CENTER, y: CENTER, r: ringAt(S) };
  const variants = Object.entries(VARIANTS).filter(([, v]) => v.odds && v.night <= lvl + (S.night === 1 ? 1 : 0)).map(([id, v]) => [id, id === "normal" ? v.odds : v.odds * (S.sea ? 1 : 1.3)]);
  const angle = roll(S, "spawn") * TAU, type = weighted(S, "spawn", kinds), variant = weighted(S, "spawn", variants), other = roll(S, "spawn"), which = roll(S, "spawn"); if (full) return;
  const spot = (i) => [at.x + Math.cos(angle + i * .08) * at.r, at.y + Math.sin(angle + i * .08) * at.r], swimmers = S.mobs.filter((m) => MONSTERS[m.type].water).length;
  if (!S.sea && other > (plan.style === "shots" ? .6 : .88) && swimmers < 2 + lvl / 12) { const list = Object.keys(MONSTERS).filter((id) => MONSTERS[id].water && MONSTERS[id].night <= lvl); if (list.length) return tough(spawnMonster(S, list[Math.floor(which * list.length)], variant === "small" ? "normal" : variant, ...spot(0)), s); }
  for (let i = 0; i < (MONSTERS[type].swarm || 1); i++) tough(spawnMonster(S, type, variant, ...spot(i)), s);
}
function tough(m, s) { m.max = m.hp = Math.max(1, Math.round(m.hp * (s.hp || 1))); m.dmg *= s.dmg || 1; m.size *= s.size || 1; if (s.hp > 2) m.rich = 1; return m; }
// The one strong monster of tonight, and the boat.
function guests(S) {
  const plan = S.plan, gone = S.long - S.left; if (!plan) return; const a = plan.side * TAU / 4 + .6, r = ringAt(S);
  if (plan.chief && gone > 9) { spawnMonster(S, plan.chief, "chief", CENTER + Math.cos(a) * r, CENTER + Math.sin(a) * r); plan.chief = ""; emit(S, "big", {}); }
  if (plan.boat && gone > 4) { const [x, y] = SIDES[plan.side], b = plan.boat, m = spawnMonster(S, b.type, "normal", CENTER + x * (r + 4), CENTER + y * (r + 4)); m.hp = Math.max(1, Math.round(m.max * b.part)); m.side = plan.side; plan.boat = null; emit(S, "sail", { x: m.x, y: m.y }); }
}
/* ---------- Boats next to the raft: you can walk on them ---------- */
export const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]];
// Where a boat lies: against the outside of the raft. half: from its middle to its side.
export function berth(S, side, half) {
  const [sx, sy] = SIDES[side]; let far = 0; for (const k of S.floor.keys()) { const [x, y] = k.split(",").map(Number), a = (x + .5 - CENTER) * sx + (y + .5 - CENTER) * sy, b = Math.abs((x + .5 - CENTER) * sy + (y + .5 - CENTER) * sx); if (b < 1.6 && a + .5 > far) far = a + .5; }
  return { x: CENTER + sx * (far + half + .08), y: CENTER + sy * (far + half + .08) };
}
const SHOP_HALF = [1.5, 1.7];
const reachOf = (m) => { const n = MONSTERS[m.type].boat; return n ? SHIPS[n].half[1] + .25 : m.size * .4; };
function decks(S) { // [x, y, half width, half height] of every boat
  const out = [], shop = shopSpot(S); if (shop) out.push([shop.x, shop.y, ...S.shopSide % 2 ? [SHOP_HALF[1], SHOP_HALF[0]] : SHOP_HALF]);
  for (const m of S.mobs) { const n = MONSTERS[m.type].boat; if (n && !m.dead) { const [l, w] = SHIPS[n].half; out.push([m.x, m.y, ...Math.abs(Math.sin(m.angle)) > .7 ? [l, w] : [w, l]]); } }
  return out;
}
export const onBoat = (S, x, y) => (S.shop || S.mobs.some((m) => MONSTERS[m.type].boat)) && decks(S).some(([a, b, w, h]) => Math.abs(x - a) < w + .12 && Math.abs(y - b) < h + .12);
// A present from another raft in a tournament.
export function sendMonster(S, type) { const a = Math.random() * TAU, r = 11 + Math.max(0, Math.sqrt(S.floor.size) / 2 - 4); return spawnMonster(S, type, "normal", CENTER + Math.cos(a) * r, CENTER + Math.sin(a) * r); }
function hurtMob(S, m, amount, fromX, fromY, power, p = null) {
  if (m.dead || m.under > 0) return; if (m.shell > 0) amount *= .25; else if (MONSTERS[m.type].way === "shell" && p && power && !(m.tucked > 0)) { m.shell = 1.5; m.tucked = 5.5; }
  if (p && m.hp - amount <= m.max * p.stats.finish && !MONSTERS[m.type].boss) amount = Math.max(amount, m.hp);
  if (m.stone > 0) amount *= 1.3;
  if (m.home) m.mad = 6;
  m.hp -= amount; m.hit = .15;
  if (power) push(S, m, fromX, fromY, power);
  if (m.hp <= 0) killMob(S, m, p);
}
export const LOOT = { chance: .48, endless: .6, food: .05, seed: .05, own: .45, coin: .4 };
export function drop(S, m, id, n = 1) {
  const a = roll(S) * TAU;
  S.loot.push({ id: S.nextId++, item: id, n, x: m.x, y: m.y, z: .4, vx: Math.cos(a) * 2, vy: Math.sin(a) * 2, vz: 3.5, life: 90 });
}
function dropOne(S, m) {
  const t = MONSTERS[m.type], night = level(S), known = (id) => !!S.sea || ITEMS[id].kind !== "mat" || since(S, ITEMS[id]) <= night, own = t.loot.filter(known);
  const put = (id) => drop(S, m, id, !S.sea && ITEMS[id].kind === "mat" && (id === "wood" || night - since(S, ITEMS[id]) > 5) ? 2 : 1); // what you have known for a while comes two at a time
  if (own.length && roll(S, "loot") < LOOT.own) return put(pick(S, "loot", own));
  put(someMat(S));
}
// Newer materials come a little less often, and what you have little of comes a bit more often. So you never end up with 2 wood and 18 stone.
function someMat(S) {
  const night = level(S), list = Object.values(ITEMS).filter((it) => it.kind === "mat" && it.odds && since(S, it) <= night), mean = list.reduce((n, it) => n + Math.min(30, have(S, it.id)), 0) / list.length;
  return weighted(S, "loot", list.map((it) => [it.id, it.odds * Math.min(1, .45 + (night - since(S, it)) * .15) * Math.max(.35, Math.min(2.2, (mean + 5) / (Math.min(60, have(S, it.id)) + 5)))]));
}
// Every morning the sea has left something on the edges of your raft: wood first of all.
function tide(S) {
  const edge = [...S.floor.keys()].filter((k) => { const [x, y] = k.split(",").map(Number); return SIDES.some(([a, b]) => !S.floor.has(key(x + a, y + b))) && !S.blocks.has(k); }); if (!edge.length) return;
  const lead = Math.max(...S.players.map((p) => p.stats.driftwood)), put = (id, n) => { const [x, y] = pick(S, "loot", edge).split(",").map(Number); S.loot.push({ id: S.nextId++, item: id, n, x: x + .3 + roll(S, "loot") * .4, y: y + .3 + roll(S, "loot") * .4, z: .5, vx: 0, vy: 0, vz: 1, life: 1e5 }); };
  for (let i = 0; i < 3; i++) put("wood", 2); if (lead) put("wood", lead); for (let i = 0; i < 2 + Math.min(2, Math.floor(level(S) / 9)); i++) put(someMat(S), 2);
}
function killMob(S, m, p) {
  const t = MONSTERS[m.type], v = VARIANTS[m.variant];
  m.dead = true; S.kills++; count(S, "kills"); count(S, `kill.${m.type}`); if (m.variant === "golden") count(S, "golden"); if (S.sea) Sea.killed(S, m);
  if (t.boss) { count(S, "bosses"); for (const id of blueprintsFor("boss", m.type)) unlock(S, id); }
  emit(S, "kill", { x: m.x, y: m.y, color: v.tint || t.color, size: m.size, boss: t.boss ? m.name : "", mob: m.type });
  if (t.explode) explode(S, m.x, m.y, t.explode, m.dmg * .6, m);
  if (p) { p.kills++; if (!p.wear.weapon) count(S, "fists"); if (p.stats.killHeal && !p.down) heal(p, p.stats.killHeal); if (p.stats.rage) p.rage = 3; }
  if (m.child) return;
  const lead = p || S.players[0], stands = [...S.blocks.values()], luck = lead.stats.luck + stands.reduce((n, b) => n + (defOf(b).fortune || 0), 0), twice = S.players.some((q) => q.lucky > 0) || S.sea?.night === "green" && !S.day ? 2 : 1;
  for (let i = 0; i < v.loot * twice; i++) if (t.boss || v.loot > 1 || m.rich || roll(S, "loot") < (S.sea ? LOOT.chance : LOOT.endless) * (t.swarm ? .5 : 1)) dropOne(S, m);
  if (roll(S, "loot") < luck) dropOne(S, m);
  if (!S.sea) { const coins = t.boss ? 8 + Math.floor(S.night / 3) * 2 : m.variant === "chief" ? 4 : t.boat ? 3 * t.boat : m.variant === "golden" ? 5 : roll(S, "loot") < LOOT.coin * (t.swarm ? .5 : 1) * lead.stats.coins ? 1 : 0; for (let n = coins; n > 0; n -= 5) drop(S, m, "coin", Math.min(5, n)); }
  if (lead.stats.snack && roll(S, "loot") < lead.stats.snack) drop(S, m, "grilledFish");
  if (t.boss) for (let i = 0; i < (S.sea ? 7 : 3) + lead.stats.bossLoot; i++) dropOne(S, m);
  if (t.boat) { S.raider = null; count(S, "ships"); for (let i = 0; i < SHIPS[t.boat].haul; i++) dropOne(S, m); }
  if (roll(S, "loot") < LOOT.food) drop(S, m, roll(S, "loot") < .7 ? "fish" : "coconut");
  if (level(S) > 1 && roll(S, "loot") < LOOT.seed * lead.stats.seeds) drop(S, m, `${pick(S, "loot", Object.keys(CROPS).filter((c) => CROPS[c].night <= level(S) + 1))}Seed`);
  if (t.split && m.variant !== "small") for (const side of [-1, 1]) { const child = spawnMonster(S, m.type, "small", m.x + side * .3, m.y); child.child = true; child.vx = side * 3; }
  S.xp += Math.ceil(t.xp * v.hp * (S.sea ? 1 : 2.3)) * Math.max(...S.players.map((q) => q.stats.xp)) * (1 + Math.min(.6, stands.reduce((n, b) => n + (defOf(b).wisdom || 0), 0)));
}
function explode(S, x, y, radius, dmg, source) {
  emit(S, "boom", { x, y, radius });
  for (const b of [...S.blocks.values()]) if (Math.hypot(b.x + .5 - x, b.y + .5 - y) < radius) hurtBlock(S, b, dmg);
  for (const p of alive(S)) if (Math.hypot(p.x - x, p.y - y) < radius) hurtPlayer(S, p, dmg, source);
}

export function guardOf(S, p) {
  let guard = 0;
  for (const slot of ["helmet", "chest", "boots"]) if (p.wear[slot]) guard += GEAR[p.wear[slot]].guard * (1 + .08 * ((S.gear[p.wear[slot]] || 1) - 1));
  return Math.min(.88, guard * p.stats.polish);
}
function hurtPlayer(S, p, amount, from) {
  if (p.hurt > 0 || p.down || S.over) return;
  if (p.shield > 0) { p.hurt = .3; return emit(S, "parry", { x: p.x, y: p.y }); }
  if (p.bubbles > 0) { p.bubbles--; p.hurt = .6; return emit(S, "word", { x: p.x, y: p.y, text: "Pop!", color: "#8fdcff" }); }
  if (roll(S) < p.stats.dodge) { p.hurt = .3; return emit(S, "word", { x: p.x, y: p.y, text: "Dodge", color: "#bfe9ff" }); }
  p.hp -= amount * p.stats.armor * (1 - guardOf(S, p)) * buff(p, "armor");
  p.hurt = .55; p.safe = 0; S.hurtTonight = 1; p.fish = p.tug = 0; if (p.stats.slippery) p.slip = 1.5;
  emit(S, "hurt", { who: p.id, x: p.x, y: p.y });
  if (p.stats.bouncy) for (const m of around(S, p.x, p.y, 1.8)) push(S, m, p.x, p.y, p.stats.bouncy);
  if (from) {
    if (p.stats.thorns && from.hp > 0) hurtMob(S, from, p.stats.thorns, p.x, p.y, 3, p);
    const d = dist(p, from) || 1;
    walkPlayer(S, p, (p.x - from.x) / d * .22, (p.y - from.y) / d * .22);
  }
  checkDead(S, p);
}
function checkDead(S, p) {
  if (p.hp > 0 || p.down) return;
  if (p.stats.revive > p.revived) { p.revived++; p.hp = p.stats.max / 2; p.hurt = 2; count(S, "revived"); return emit(S, "revive", { x: p.x, y: p.y }); }
  p.hp = 0; p.down = true; p.swing = 0; p.steer = false; p.fallen = 0; count(S, "downs");
  if (alive(S).length) emit(S, "down", { who: p.id, x: p.x, y: p.y }); // a friend is still standing: you return in the morning
  else { S.over = true; emit(S, "over"); }
}
// Monsters bite harder the longer you last, so even strong walls need care.
const bite = (S) => S.sea ? 1 : 1.35 + Math.min(2.4, level(S) * .085);
/* ---------- The planks of the raft can break too ---------- */
const core = (x, y) => Math.abs(x + .5 - CENTER) < 1.6 && Math.abs(y + .5 - CENTER) < 1.6; // the nine in the middle never break
function edges(S) { // planks at the outside with nothing on them, that do not hold other planks
  const out = []; if (S.sea) return out;
  for (const k of S.floor.keys()) { const [x, y] = k.split(",").map(Number); if (core(x, y) || S.blocks.has(k)) continue; const open = SIDES.filter(([a, b]) => !S.floor.has(key(x + a, y + b))).length; if (open && (open >= 3 || !splits(S, x, y))) out.push(k); }
  return out;
}
function splits(S, x, y) { // would the raft fall apart without this plank?
  const gone = key(x, y), seen = new Set(["4,4"]), line = [[4, 4]]; while (line.length) { const [a, b] = line.pop(); for (const [c, d] of SIDES) { const k = key(a + c, b + d); if (k !== gone && S.floor.has(k) && !seen.has(k)) { seen.add(k); line.push([a + c, b + d]); } } }
  return seen.size < S.floor.size - 1;
}
const keeps = (b) => !!(defOf(b).station || defOf(b).gives2); // work places never disappear: a broken one falls on the deck and loses one level
const plankHp = (S) => 70 + level(S) * 9;
function crack(S, k, amount) {
  const [x, y] = k.split(",").map(Number); if (!S.floor.has(k) || core(x, y) || S.blocks.has(k) || (S.sunk || 0) >= 1 + level(S) / 9) return; // only a few in one night
  S.cracks[k] = (S.cracks[k] || 0) + amount / plankHp(S); emit(S, "chip", { x: x + .5, y: y + .5, block: "plank" }); if (S.cracks[k] < 1) return;
  delete S.cracks[k]; S.floor.delete(k); S.sunk = (S.sunk || 0) + 1; count(S, "sunk"); emit(S, "break", { x: x + .5, y: y + .5, block: "plank" });
}
function hurtBlock(S, b, amount) {
  if (defOf(b).safe) return; if (defOf(b).station) amount *= .5;
  b.hp -= amount; b.shake = .2;
  emit(S, "chip", { x: b.x + .5, y: b.y + .5, block: b.type });
  if (b.hp > 0 || !S.blocks.delete(key(b.x, b.y))) return; unplugged(S, b);
  count(S, "broken"); emit(S, "break", { x: b.x + .5, y: b.y + .5, block: b.type });
  if (keeps(b)) { if (b.lvl > 2) S.kept[b.type] = b.lvl - 1; S.loot.push({ id: S.nextId++, item: b.type, n: 1, x: b.x + .5, y: b.y + .5, z: .4, vx: 0, vy: 0, vz: 3, life: 1e5 }); }
  if (S.sea) S.sea.lost = 1;
  if (b.type === "barrel") {
    const p = S.players[b.by] || S.players[0], r = boomSize(S, p, 2.4);
    emit(S, "boom", { x: b.x + .5, y: b.y + .5, radius: r });
    for (const m of around(S, b.x + .5, b.y + .5, r)) hurtMob(S, m, (defOf(b).dmg + level(S) * 8) * levelBonus(b.lvl) * p.stats.trap, b.x + .5, b.y + .5, 10, p);
  }
}

/* ---------- Player ---------- */

// Off the raft is fine: then you swim. Walls and the open sea far away stop you.
function standable(S, x, y) {
  const r = .26;
  if (S.sea ? !Sea.canStand(S, x, y) : !S.floor.has(key(x, y)) && Math.hypot(x - CENTER, y - CENTER) > RULES.swimRange) return false;
  return [[-r, -r], [r, -r], [-r, r], [r, r]].every(([a, c]) => {
    const b = blockAt(S, x + a, y + c), def = b && defOf(b);
    return !(def && def.solid && !def.door);
  });
}
function walkPlayer(S, p, dx, dy) {
  if (standable(S, p.x + dx, p.y)) p.x += dx;
  if (standable(S, p.x, p.y + dy)) p.y += dy;
}
export const weaponOf = (p) => p.wear.weapon ? GEAR[p.wear.weapon] : FISTS;
export const weaponDamage = (S, p) => p.wear.weapon ? weaponOf(p).dmg * gearBonus(S.gear[p.wear.weapon] || 1) : FISTS.dmg * p.stats.fists;

function strike(S, p, m, base, knock) {
  const s = p.stats, crit = roll(S) < s.crit, boss = MONSTERS[m.type].boss;
  const dmg = base * (crit ? s.critDmg : 1) * (boss ? s.boss : 1) * (nearLight(S, m) ? 1.2 : 1) * (m.hp >= m.max ? 1 + s.firstHit : 1) * (p.hp < 30 ? 1 + s.lastStand : 1) * (p.hp > s.max * .9 ? 1 + s.fresh : 1) * (1 + Math.min(.2, [...S.blocks.values()].reduce((n, b) => n + (defOf(b).pride || 0), 0)));
  emit(S, "hit", { x: m.x, y: m.y, z: m.z + m.size * .6, dmg, crit });
  const w = weaponOf(p), burn = s.burn + (w.burns || 0); if (crit) count(S, "crits");
  if (s.frost || w.chills) m.slow = 2;
  if (w.leech && !p.down) heal(p, w.leech);
  if (w.stuns) m.stun = Math.max(m.stun, boss ? w.stuns / 4 : w.stuns);
  if (burn) { m.burn = dmg * burn / 2; m.burnFor = 2; m.by = p.id; }
  if (s.splash) for (const o of around(S, m.x, m.y, 1.2)) if (o !== m) hurtMob(S, o, dmg * s.splash, m.x, m.y, 2, p);
  if (++p.hits % 6 === 0 && s.shock) zap(S, p, m, dmg * .6 * s.shock);
  if (weaponOf(p).shocks) zap(S, p, m, dmg * .4);
  hurtMob(S, m, dmg, p.x, p.y, knock, p);
}
function zap(S, p, m, dmg) { for (const o of around(S, m.x, m.y, 3).filter((q) => q !== m).slice(0, 3)) { emit(S, "zap", { x: m.x, y: m.y, tx: o.x, ty: o.y }); hurtMob(S, o, dmg, m.x, m.y, 1, p); } }
function nearLight(S, m) {
  for (const b of S.blocks.values()) if ((b.type === "lantern" || defOf(b).bright && (!defOf(b).needs || b.live)) && Math.hypot(b.x + .5 - m.x, b.y + .5 - m.y) < (defOf(b).bright || 2) + b.lvl * .5) return true;
  return false;
}
// Also used by the other player's computer, to swing without waiting. Returns the monsters in reach.
// aim: where the mouse points. Without a mouse you hit the nearest one by yourself.
export function swing(S, p, aim) {
  const w = weaponOf(p), s = p.stats, reach = w.ranged ? w.reach : w.reach * s.reach;
  p.cd = (p.swim ? .6 : .4) / (w.rate * s.rate * buff(p, "rate") * (w.ranged ? s.bowRate : 1) * (p.rage > 0 ? 1 + s.rage : 1));
  p.swing = .18; p.hand *= -1;
  emit(S, "swing", { who: p.id, kind: w.kind });
  const list = S.mobs.filter((m) => !m.dead && !(m.under > 0) && dist(m, p) < reach + reachOf(m)).sort((a, b) => dist(a, p) - dist(b, p));
  if (aim) {
    const l = Math.hypot(aim.x, aim.y) || 1, best = list.find((m) => ((m.x - p.x) * aim.x + (m.y - p.y) * aim.y) / l / (dist(m, p) || 1) > .8);
    if (best) { list.splice(list.indexOf(best), 1); list.unshift(best); } else { p.fx = aim.x / l; p.fy = aim.y / l; return list; }
  }
  if (list.length) { const d = dist(list[0], p) || 1; p.fx = (list[0].x - p.x) / d; p.fy = (list[0].y - p.y) / d; }
  return list;
}
function attack(S, p, aim) {
  if (p.cd > 0 || p.steer) return;
  const w = weaponOf(p), s = p.stats, list = swing(S, p, aim);
  const dmg = weaponDamage(S, p) * s.dmg * buff(p, "dmg"), knock = w.knock * s.knock, times = roll(S) < s.double ? 2 : 1;
  if (w.ranged) {
    const aim = Math.atan2(p.fy, p.fx), n = (w.pellets || 1) + s.arrows - 1;
    for (let i = 0; i < n * times; i++) {
      const a = aim + (i % n - (n - 1) / 2) * .16;
      S.shots.push({ id: S.nextId++, kind: w.ranged, x: p.x, y: p.y, vx: Math.cos(a) * 13, vy: Math.sin(a) * 13, dmg: dmg * s.bow, knock, life: w.reach / 11, mine: true, by: p.id, pierce: s.pierce + (w.pierces || 0), splash: w.splash || 0, hitIds: [] });
    }
    return;
  }
  // A well-timed swing knocks arrows and ink out of the air.
  for (const o of S.shots) if (!o.mine && o.life > 0 && dist(o, p) < 1.25) {
    emit(S, "parry", { x: o.x, y: o.y }); count(S, "parries");
    if (w.returns) Object.assign(o, { mine: true, by: p.id, vx: -o.vx * 2, vy: -o.vy * 2, dmg: dmg, knock: 5, life: 1.5 }); else o.life = 0;
  }
  for (const m of list) {
    const d = dist(m, p) || 1;
    if (((m.x - p.x) * p.fx + (m.y - p.y) * p.fy) / d > w.arc - s.wide) for (let k = 0; k < times && !m.dead; k++) strike(S, p, m, dmg, knock);
  }
}
// Walking is also used by the other player's computer, to show their own steps without waiting.
export function movePlayer(S, p, input, dt) {
  let { x, y } = input;
  if (p.steer) return; // walks to the wheel by itself, see takeWheel
  const len = Math.hypot(x, y), s = p.stats;
  if (len > .1) {
    if (len > 1) { x /= len; y /= len; }
    const l = Math.hypot(x, y), speed = s.speed * buff(p, "speed") * (p.swim ? RULES.swimSpeed * s.swim : 1) * (p.slip > 0 ? 1 + s.slippery : 1) * (p.hp < 30 ? 1 + s.escape : 1) * (p.food <= 0 || p.drink <= 0 ? .85 : 1);
    p.fx = x / l; p.fy = y / l;
    p.walk += dt * (p.swim ? 6 : 11) * l;
    walkPlayer(S, p, x * speed * dt, y * speed * dt);
  } else { p.walk = 0; if (input.look && !(p.swing > 0)) { const l = Math.hypot(input.look.x, input.look.y); if (l > .2) { p.fx = input.look.x / l; p.fy = input.look.y / l; } } } // standing still: look at the mouse
  p.swim = inWater(S, p);
}
const inWater = (S, p) => !S.floor.has(key(p.x, p.y)) && !(S.sea ? Sea.dry(S, p.x, p.y) : onBoat(S, p.x, p.y));
export const breathOf = (S, p) => p.stats.breath + (S.sea?.parts.diving ? 27 : 0);
function updatePlayer(S, p, input, dt) {
  for (const k of ["cd", "swing", "hurt", "hidden", "shield", "lucky", "rage", "slip"]) p[k] -= dt;
  if (p.away) return;
  if (p.down) { if (S.sea && S.day && (p.fallen += dt) > 12) wakeUp(S, p); return; }
  if (p.stats.stink) for (const m of around(S, p.x, p.y, 1.5)) hurtMob(S, m, p.stats.stink * (1 + level(S) * .08) * dt, p.x, p.y, 0, p);
  if (p.stats.shove && p.walk) for (const m of around(S, p.x, p.y, .5)) if (!MONSTERS[m.type].boss) push(S, m, p.x, p.y, p.stats.shove * dt * 12);
  if (p.stats.parrot && (p.peck = (p.peck ?? 1) - dt) <= 0) { const m = around(S, p.x, p.y, 3.5).filter((o) => !o.home || o.mad > 0).sort((a, b) => dist(a, p) - dist(b, p))[0]; p.peck = m ? 1.1 : .2; if (m) { const n = 9 + level(S) * 3.5; emit(S, "hit", { x: m.x, y: m.y, z: m.z + m.size * .6, dmg: n }); emit(S, "peck", { who: p.id, x: m.x, y: m.y }); hurtMob(S, m, n, p.x, p.y, 1, p); } }
  p.safe += dt; if (p.stats.regen) heal(p, p.stats.regen * dt);
  // Hunger and thirst go slowly: a drink every few days and a meal now and then is enough. They make you weak, but never kill you.
  const slow = S.sea ? 2 : 1, was = [p.food, p.drink]; p.food = Math.max(0, p.food - dt * 100 / (780 * slow)); p.drink = Math.max(0, p.drink - dt * 100 / (620 * slow));
  if (was[0] > 25 && p.food <= 25) emit(S, "need", { who: p.id, what: "food" }); if (was[1] > 25 && p.drink <= 25) emit(S, "need", { who: p.id, what: "water" });
  if ((p.food <= 0 || p.drink <= 0) && p.hp > 25 && (p.starve += dt) > 4) { p.starve = 0; p.hp = Math.max(25, p.hp - 2); }
  for (const k in p.buffs) if ((p.buffs[k].left -= dt) <= 0) delete p.buffs[k];
  if (p.safe > p.stats.safeTime && p.hp < p.stats.safeHp) p.hp = Math.min(p.stats.safeHp, p.hp + 4 * dt);
  const wet = p.swim;
  if (input.at) { // walked on their own computer already
    const a = input.at;
    if (standable(S, a.x, a.y)) { p.x = a.x; p.y = a.y; }
    Object.assign(p, { fx: a.fx, fy: a.fy, walk: a.walk, swim: inWater(S, p) });
  } else movePlayer(S, p, input, dt);
  if (p.swim && p.walk && (p.stroke -= dt) <= 0) { p.stroke = .5; emit(S, "stroke", { x: p.x, y: p.y, fx: p.fx, fy: p.fy }); }
  if (wet !== p.swim) { p.stroke = .3; emit(S, p.swim ? "splash" : "climb", { x: p.x, y: p.y }); if (p.swim && p.stats.belly) for (const m of around(S, p.x, p.y, 2.6)) hurtMob(S, m, p.stats.belly * (1 + level(S) * .15), p.x, p.y, 9, p); }
  if (!p.swim) { p.breath = Math.min(breathOf(S, p), p.breath + dt * (S.sea?.parts.diving ? 6 : 1)); p.gasp = p.gasps = 0; }
  else if ((p.breath = Math.max(0, p.breath - dt)) === 0 && (p.gasp -= dt) <= 0) { // too long in the water
    p.gasp = .8; p.hp -= 4 * ++p.gasps; p.safe = 0;
    emit(S, "gasp", { who: p.id, x: p.x, y: p.y });
    checkDead(S, p);
  }
  fishing(S, p, dt);
  if (input.attack && !p.down) attack(S, p, input.aim);
}
// The block you are looking at.
export function facing(S, p) {
  for (const d of [.6, .9]) { const b = blockAt(S, p.x + p.fx * d, p.y + p.fy * d); if (b) return b; }
  return blockAt(S, p.x, p.y) || null;
}

/* ---------- Every step ---------- */

function moveMob(S, m, dx, dy, attacking) {
  const t = MONSTERS[m.type];
  const wallAt = (x, y) => { if (t.fly || m.under > 0 || t.hop && m.rush > 0 || S.day && !S.sea) return null; const b = blockAt(S, x, y); return b && defOf(b).solid ? b : null; };
  const wall = wallAt(m.x + dx, m.y + dy);
  if (!wall) { m.x += dx; m.y += dy; return; }
  if (!wallAt(m.x + dx, m.y)) m.x += dx;
  else if (!wallAt(m.x, m.y + dy)) m.y += dy;
  if (defOf(wall).safe) { // it cannot break this one, so it walks around it
    const go = Math.hypot(dx, dy) * (m.id % 2 ? 1 : -1), flat = wallAt(m.x, m.y + dy); for (const w of [go, -go]) { const x = m.x + (flat ? w : 0), y = m.y + (flat ? 0 : w); if (!wallAt(x, y)) { m.x = x; m.y = y; break; } }
  }
  if (attacking) biteBlock(S, m, wall);
}
function biteBlock(S, m, b) {
  if (m.cd > 0 || defOf(b).safe) return;
  m.cd = 1; m.bite = .25;
  hurtBlock(S, b, m.dmg * (MONSTERS[m.type].smash || 1) * bite(S) * (MONSTERS[m.type].goal ? 1.25 : 1));
  const sharp = Math.max(...S.players.map((p) => p.stats.wallThorns));
  if (sharp && defOf(b).wall) hurtMob(S, m, sharp * b.lvl, b.x + .5, b.y + .5, 2);
}
function stepOn(S, m, b) { // traps under a monster's feet
  const def = defOf(b), p = S.players[b.by] || S.players[0], s = p.stats, power = levelBonus(b.lvl) * s.trap, boss = MONSTERS[m.type].boss;
  if ((b.type === "spikes" || def.sharp) && m.spike <= 0) { m.spike = .7; hurtMob(S, m, def.dmg * power * (1 + level(S) * .06), m.x, m.y, 0, p); hurtBlock(S, b, 2); }
  if (b.type === "torch") { if (!(m.burnFor > 1)) { m.burn = (5 + level(S)) * s.trap; m.burnFor = 3; m.by = p.id; } return; }
  if (!def.trap || b.cd > 0) return;
  b.cd = def.trap / s.trapRate; b.fire = .3;
  if (b.type === "banana") { m.stun = boss ? .5 : 1.3; push(S, m, m.x - Math.sin(m.angle), m.y - Math.cos(m.angle), -13); m.slip = 1.2; emit(S, "slip", { x: m.x, y: m.y }); hurtBlock(S, b, 8 / b.lvl); }
  if (def.freezes) { emit(S, "freeze", { x: b.x + .5, y: b.y + .5, radius: .8 }); m.stun = m.ice = def.freezes * (boss ? .4 : 1) * levelBonus(b.lvl) ** .5; hurtMob(S, m, (def.dmg + level(S) * 4) * power, m.x, m.y, 0, p); hurtBlock(S, b, 5 / b.lvl); }
  if (b.type === "mousetrap") { emit(S, "snap", { x: b.x + .5, y: b.y + .5 }); emit(S, "hit", { x: m.x, y: m.y, z: .6, dmg: (def.dmg + level(S) * 6) * power, crit: true }); m.stun = .6; hurtMob(S, m, (def.dmg + level(S) * 6) * power, m.x, m.y, 0, p); }
}
function updateMob(S, m, dt) {
  const t = MONSTERS[m.type];
  for (const k of ["cd", "hit", "stun", "act", "rush", "back", "slow", "spike", "bite", "stone", "ice", "bubble", "fear"]) m[k] -= dt; if (m.shell > 0) m.shell -= dt; if (m.tucked > 0) m.tucked -= dt;
  m.t += dt;
  if (m.under > 0 && (m.under -= dt) <= 0) emit(S, "climb", { x: m.x, y: m.y });
  m.z = (m.under > 0 ? -1.1 : t.way === "swoop" ? m.rush > 0 ? .45 : 1.35 : t.fly ? .75 : 0) + (m.bubble > 0 ? .5 : 0) + (t.hop && m.rush > 0 ? Math.sin(m.rush / .5 * Math.PI) * .8 : 0);
  if (m.burnFor > 0) { m.burnFor -= dt; hurtMob(S, m, m.burn * dt, m.x, m.y, 0, S.players[m.by]); if (m.dead) return; }
  if (Math.abs(m.vx) + Math.abs(m.vy) > .05) moveMob(S, m, m.vx * dt, m.vy * dt, false);
  const drag = Math.exp(-7 * dt); m.vx *= drag; m.vy *= drag;
  if (m.chase > 0) m.chase = Math.max(0, m.chase - dt); // climbed on board by day; after a while it gives up
  if (S.day && !m.home && !(m.chase > 0)) { // sunlight: back into the sea
    const dx = m.x - CENTER, dy = m.y - CENTER, d = Math.hypot(dx, dy) || 1;
    m.x += dx / d * 5 * dt; m.y += dy / d * 5 * dt; m.angle = Math.atan2(dx, dy);
    if (d > (t.boat ? 17 : 13)) { m.dead = true; if (t.boat) S.raider = { type: m.type, part: Math.min(1, m.hp / m.max + .15) }; } // a boat you did not sink comes back
    return;
  }
  if (m.stun > 0 || m.home && Sea.idle(S, m, dt)) return;

  const seen = alive(S).filter((p) => p.hidden <= 0).sort((a, b) => dist(a, m) - dist(b, m))[0];
  if (m.fear > 0) { const x = m.x - CENTER, y = m.y - CENTER, d = Math.hypot(x, y) || 1; if (d < 12) moveMob(S, m, x / d * 2.6 * dt, y / d * 2.6 * dt, false); m.angle = Math.atan2(x, y); return; }
  if (t.water) return swimmer(S, m, t, seen, dt);
  if (t.boat) return sailIn(S, m, t, dt);
  if (t.boss) return bossTurn(S, m, t, seen, dt);
  if (m.variant === "chief" && seen && (m.power = (m.power ?? 3) - dt) <= 0 && dist(seen, m) < 3) { m.power = 5; m.stun = .95; m.cast = "slam"; m.wind = .95; fall(S, m.x, m.y, .9, 1.7, m.dmg * 1.1); return; } // stop, lift its arms, and hit the ground
  if (m.cast) m.cast = "";
  const wants = t.goal === "build" && !m.home && (!seen || dist(seen, m) > 1.1) ? build(S, m) : null;
  if (wants?.k) { const dx = wants.x - m.x, dy = wants.y - m.y, d = Math.hypot(dx, dy) || .01; m.angle = Math.atan2(dx, dy); if (d > .55 + m.size * .3) moveMob(S, m, dx / d * m.speed * (m.slow > 0 ? .55 : 1) * dt, dy / d * m.speed * (m.slow > 0 ? .55 : 1) * dt, true); else if (m.cd <= 0) { m.cd = 1; m.bite = .25; crack(S, wants.k, m.dmg * (t.smash || 1)); } return; }
  let aim = seen || { x: CENTER + Math.sin(m.id) * 5, y: CENTER + Math.cos(m.id) * 5 }, decoy = null, slow = m.slow > 0 ? .55 : 1, nearest = 4;
  if (seen?.stats.aura && dist(seen, m) < 2.5) slow *= 1 - seen.stats.aura;
  if (!t.fly) {
    for (const b of S.blocks.values()) if (b.type === "scarecrow" || defOf(b).lure) { const at = { x: b.x + .5, y: b.y + .5 }, d = dist(m, at); if (d < nearest) { aim = at; decoy = b; nearest = d; } }
    if (wants?.b) { aim = { x: wants.b.x + .5, y: wants.b.y + .5 }; decoy = wants.b; }
    if (m.size < .92) for (const b of S.blocks.values()) if (b.type === "torch") { const x = m.x - b.x - .5, y = m.y - b.y - .5, d = Math.hypot(x, y) || .1; if (d < 1.5) { moveMob(S, m, x / d * 1.5 * dt, y / d * 1.5 * dt, false); slow *= .7; } }
    const under = blockAt(S, m.x, m.y);
    if (under && !(m.under > 0) && m.z < .3) { if (under.type === "slimePuddle") slow *= .5 / levelBonus(under.lvl) ** .4; else stepOn(S, m, under); if (m.dead || m.stun > 0) return; }
  }
  const dx = aim.x - m.x, dy = aim.y - m.y, d = Math.hypot(dx, dy) || .01;
  m.angle = Math.atan2(dx, dy);
  let speed = m.speed * slow, sx = dx / d, sy = dy / d;
  if (t.charge || t.hop) {
    if (m.act <= 0) { m.act = t.hop ? 1.3 : 2.5 + roll(S) * 1.5; m.rush = t.hop ? .5 : .55; }
    speed *= m.rush > 0 ? 3 : t.hop ? .25 : 1;
  }
  if (t.way && !decoy && seen) {
    const side = m.id % 2 ? 1 : -1, orbit = (far) => { const k = Math.max(-1, Math.min(1, (d - far) * 1.2)); [sx, sy] = [sx * k - sy * side * .9, sy * k + sx * side * .9]; };
    if (t.way === "circle" && d < 4.6) { if (m.act <= 0) { m.act = 3.4 + roll(S); m.rush = 1.1; } if (m.rush > 0) speed *= 1.9; else orbit(2.9); }
    if (t.way === "swoop" && d < 4.5) { if (m.act <= 0) { m.act = 2.8 + roll(S) * 1.4; m.rush = 1; } if (m.rush > 0) speed *= 1.7; else { orbit(2.7); speed *= .8; } }
    if (t.way === "dive" && m.act <= 0 && !(m.under > 0) && d > 1.6 && d < 8) { m.act = 6 + roll(S) * 2; m.under = Math.min(2.4, d / (m.speed * 1.5)); emit(S, "stroke", { x: m.x, y: m.y, fx: sx, fy: sy }); }
    if (m.under > 0) speed *= 1.5;
    if (t.way === "run" && m.back > 0) speed *= -1.1;
  }
  if (m.shell > 0) speed = 0;
  if (t.zigzag) { const w = Math.sin(m.t * 5) * .9; [sx, sy] = [sx - sy * w, sy + sx * w]; }
  if (t.fly && m.back > 0) speed *= -1;
  if (t.healer && m.cd <= 0) { m.cd = 2.5; for (const o of around(S, m.x, m.y, 3)) if (o !== m && o.hp < o.max) { o.hp = Math.min(o.max, o.hp + o.max * .12); emit(S, "mend", { x: o.x, y: o.y }); } }
  if (t.ranged && seen && !decoy && d < t.ranged.keep) {
    speed = d < t.ranged.keep * .55 ? -speed * .6 : speed * .5; if (speed > 0) { const w = Math.sin(m.t * .9 + m.id) > 0 ? 1 : -1; [sx, sy] = [-sy * w, sx * w]; } // never standing still
    if (m.home) { const w = speed < 0 ? -1 : 1; if (!Sea.dry(S, m.x, m.y)) { const h = Sea.toLocal(S, ...m.home), q = Math.hypot(h.x - m.x, h.y - m.y) || 1; sx = (h.x - m.x) / q; sy = (h.y - m.y) / q; speed = m.speed; } else if (!Sea.dry(S, m.x + sx * w * .8, m.y + sy * w * .8)) speed = 0; } // a guard does not back away into the sea
    if (m.act <= 0) {
      m.act = t.ranged.cd * (S.sea ? 1.25 : 1); m.bite = .25;
      const n = t.ranged.fan || 1, a = Math.atan2(dy, dx);
      for (let i = 0; i < n; i++) { const b = a + (i - (n - 1) / 2) * .3; S.shots.push({ id: S.nextId++, kind: t.ranged.shot || (m.type === "skeleton" ? "arrow" : "ink"), x: m.x, y: m.y, vx: Math.cos(b) * t.ranged.speed, vy: Math.sin(b) * t.ranged.speed, dmg: m.dmg, life: 60, from: m.id }); }
    }
  }
  if (m.under > 0) return moveMob(S, m, sx * speed * dt, sy * speed * dt, false);
  if (decoy && d < .7 + m.size * .4) return biteBlock(S, m, decoy);
  if (d > .3 + m.size * .32 || speed < 0) moveMob(S, m, sx * speed * dt, sy * speed * dt, true);
  if (!decoy && seen && m.cd <= 0 && !(m.shell > 0) && !(t.way === "swoop" && m.rush <= 0) && d < .5 + m.size * .38) {
    if (t.explode) { m.hp = 0; return killMob(S, m, null); }
    m.cd = 1; m.back = 1; m.bite = .25;
    hurtPlayer(S, seen, m.dmg, m);
  }
}
// What a builder goes for: the nearest block, or for some of them the nearest loose plank.
function build(S, m) {
  if ((m.look = (m.look ?? 0) - 1) > 0 && (m.goal2?.k ? S.floor.has(m.goal2.k) && !S.blocks.has(m.goal2.k) : m.goal2?.b && S.blocks.get(key(m.goal2.b.x, m.goal2.b.y)) === m.goal2.b)) return m.goal2; m.look = 45;
  let best = null, least = 1e9; const plank = m.id % 5 < 2;
  if (!plank) for (const b of S.blocks.values()) if (!defOf(b).safe) { const d = Math.hypot(b.x + .5 - m.x, b.y + .5 - m.y) + (defOf(b).station || defOf(b).gives2 ? 4 : 0); if (d < least) { least = d; best = { b }; } }
  if (!best) for (const k of edges(S)) { const [x, y] = k.split(",").map(Number), d = Math.hypot(x + .5 - m.x, y + .5 - m.y); if (d < least) { least = d; best = { k, x: x + .5, y: y + .5 }; } }
  return m.goal2 = best;
}
const shoot = (S, m, a, speed, kind, dmg = m.dmg) => S.shots.push({ id: S.nextId++, kind, x: m.x, y: m.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, dmg, life: 60, from: m.id });
// Something falls out of the sky: first you see where.
const fall = (S, x, y, wait, r, dmg) => { S.shots.push({ id: S.nextId++, kind: "slam", x, y, vx: 0, vy: 0, life: wait, lob: 1, dmg, r, by: 0 }); emit(S, "warn", { x, y, r, wait }); };
const wetAt = (S, x, y) => !S.floor.has(key(x, y)) && !(S.sea && Sea.dry(S, x, y));
// Stays in the water, swims around the raft and shoots.
function swimmer(S, m, t, seen, dt) {
  const dx = CENTER - m.x, dy = CENTER - m.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, near = (n) => !wetAt(S, m.x + ux * n, m.y + uy * n), side = m.id % 2 ? 1 : -1, v = m.speed * (m.slow > 0 ? .5 : 1) * dt;
  const go = near(1) ? -1.4 : near(2) || d < 3 ? 0 : 1; m.x += (ux * go - uy * side * .45) * v; m.y += (uy * go + ux * side * .45) * v; m.z = -.12;
  if (!seen) return; const aim = Math.atan2(seen.y - m.y, seen.x - m.x), far = dist(seen, m); m.angle = Math.atan2(seen.x - m.x, seen.y - m.y);
  if (m.act > 0 || far > t.ranged.keep) return;
  m.act = t.ranged.cd * (S.sea ? 1.25 : 1); m.bite = .25;
  if (t.ranged.lob) return fall(S, seen.x, seen.y, 1.3, 1.25, m.dmg);
  const n = t.ranged.fan || 1; for (let i = 0; i < n; i++) shoot(S, m, aim + (i - (n - 1) / 2) * .22, t.ranged.speed, t.ranged.shot);
}
// A boat comes alongside and keeps bringing raiders until you sink it. The bigger ones shoot as well.
function sailIn(S, m, t, dt) {
  const ship = SHIPS[t.boat], side = m.side ??= m.id % 4, to = berth(S, side, ship.half[1]), dx = to.x - m.x, dy = to.y - m.y, d = Math.hypot(dx, dy); m.angle = side % 2 ? TAU / 4 : 0; m.z = 0;
  if (d > .06) { const go = Math.min(d, m.speed * (d < 2 ? .6 : 1) * 1.5 * dt); m.x += dx / d * go; m.y += dy / d * go; }
  const seen = alive(S).filter((p) => p.hidden <= 0).sort((a, b) => dist(a, m) - dist(b, m))[0];
  if (ship.arrows && seen && d < 5 && (m.volley = (m.volley ?? 2) - dt) <= 0) { m.volley = ship.arrows; m.bite = .25; const a = Math.atan2(seen.y - m.y, seen.x - m.x); for (const q of [-.12, .12]) shoot(S, m, a + q, 6.5, "arrow", m.dmg * .8); }
  if (ship.cannon && d < 5 && (m.gun = (m.gun ?? 3) - dt) <= 0) { m.gun = ship.cannon; m.bite = .25; const list = [...S.blocks.values()], b = list.length ? pick(S, "misc", list) : null, x = b && roll(S) < .6 ? b.x + .5 : seen?.x ?? CENTER, y = b && x === b.x + .5 ? b.y + .5 : seen?.y ?? CENTER; fall(S, x, y, 1.35, 1.35, m.dmg * 1.3); S.shots.at(-1).crack = 1; emit(S, "cannon", { x: m.x, y: m.y }); }
  if (d > .3) return; if (!m.docked) { m.docked = 1; m.act = .6; emit(S, "bump", { x: m.x, y: m.y }); }
  if (m.act > 0 || S.left < 6 || S.mobs.filter((o) => o.crew === m.id && !o.dead).length >= ship.max) return;
  m.act = ship.every; const [sx, sy] = SIDES[side], q = roll(S) - .5, who = t.boat > 2 && roll(S) < .3 ? "gunner" : t.boat > 3 && roll(S) < .2 ? "brute" : "raider";
  const p = spawnMonster(S, who, "normal", m.x - sx * .4 + sy * q * 2, m.y - sy * .4 + sx * q * 2); p.stun = .5; p.crew = m.id;
}
// Bosses are slow and do not walk straight at you. They circle, stop, show what they are going to do, and then do it.
function bossTurn(S, m, t, seen, dt) {
  const k = TIERS[m.tier] || { rest: 3.4 }, at = seen || { x: CENTER, y: CENTER }, angry = m.hp < m.max * .4 ? .75 : 1; let slow = m.slow > 0 ? .7 : 1; if (seen?.stats.aura && dist(seen, m) < 2.5) slow *= 1 - seen.stats.aura;
  const under = !t.fly && blockAt(S, m.x, m.y); if (under) { if (under.type === "slimePuddle") slow *= .75; else stepOn(S, m, under); if (m.dead || m.stun > 0) return; }
  const touch = () => { if (seen && m.cd <= 0 && dist(seen, m) < .5 + m.size * .38) { m.cd = 1.2; m.bite = .25; hurtPlayer(S, seen, m.dmg, m); } };
  if (m.rush > 0) { moveMob(S, m, Math.sin(m.angle) * m.speed * 4 * dt, Math.cos(m.angle) * m.speed * 4 * dt, true); return touch(); }
  if (m.cast) { // the warning before the blow
    m.wind = (m.wind || 0) - dt; if (m.wind > 0) return; const what = m.cast, a = Math.atan2(at.y - m.y, at.x - m.x), shot = t.ranged?.shot || (t.look === "golem" || t.look === "robot" ? "ball" : "ink"); m.cast = ""; m.bite = .25;
    if (what === "dash") m.rush = .8;
    if (what === "fan") for (let i = -2; i <= 2; i++) shoot(S, m, a + i * .26, 4.6, shot, m.dmg * .6);
    if (what === "ring") for (let i = 0; i < 12; i++) shoot(S, m, a + i / 12 * TAU, 3.3, shot, m.dmg * .6);
    if (what === "rain") for (let i = 0; i < 5; i++) fall(S, at.x + (i ? (roll(S) - .5) * 5 : 0), at.y + (i ? (roll(S) - .5) * 5 : 0), 1 + i * .22, 1.1, m.dmg * .8);
    if (what === "call" && S.mobs.length < 12) { const list = S.sea ? Sea.kinds(S) : nightKinds(level(S)), id = list.find((q) => MONSTERS[q].hp < 90) || list[0]; for (const q of [-1, 1]) Object.assign(spawnMonster(S, id, "small", m.x + q * m.size * .6, m.y), { child: true, ...(m.home && { home: m.home, at: m.at, mad: 1e9 }) }); emit(S, "word", { x: m.x, y: m.y, text: "Help me!", color: "#ffd24a" }); }
    return;
  }
  if (m.act <= 0 && seen) {
    const list = MOVES[m.type] || MOVES[t.look] || MOVES.crab; let next = list[m.turn = ((m.turn ?? -1) + 1) % list.length]; if (next === "slam" && dist(at, m) > 3.2) next = "rain";
    m.act = k.rest * angry + 1; m.cast = next; m.wind = .75; m.angle = Math.atan2(at.x - m.x, at.y - m.y);
    if (next === "slam") fall(S, m.x, m.y, .85, 1.2 + m.size * .55, m.dmg);
    return;
  }
  if ((m.think = (m.think || 0) - dt) <= 0 || !m.goal) { // a new spot: often next to you, now and then right at you
    m.think = 2 + roll(S) * 1.6; const a = Math.atan2(m.y - at.y, m.x - at.x) + (roll(S) - .5) * 3, d = roll(S) < .35 ? .4 : 1.8 + roll(S) * 2.4; m.goal = [Math.cos(a) * d, Math.sin(a) * d];
  }
  const dx = at.x + m.goal[0] - m.x, dy = at.y + m.goal[1] - m.y, d = Math.hypot(dx, dy) || .01; m.angle = d > .4 ? Math.atan2(dx, dy) : Math.atan2(at.x - m.x, at.y - m.y);
  if (d > .15) moveMob(S, m, dx / d * m.speed * .72 * slow * dt, dy / d * m.speed * .72 * slow * dt, true);
  touch();
}
function updateBlock(S, b, dt) {
  const def = defOf(b), at = { x: b.x + .5, y: b.y + .5 };
  b.cd -= dt; b.shake = Math.max(0, (b.shake || 0) - dt); b.fire = Math.max(0, (b.fire || 0) - dt);
  if (b.type === "repairCrab" && b.cd <= 0) {
    b.cd = 1;
    for (const o of S.blocks.values()) if (o !== b && o.hp < o.max && Math.hypot(o.x - b.x, o.y - b.y) < 1.9 + b.lvl * .3) { o.hp = Math.min(o.max, o.hp + 6 * levelBonus(b.lvl) + o.max * .006); emit(S, "mend", { x: o.x + .5, y: o.y + .5 }); }
  }
  if (def.fixes && b.cd <= 0) { // the one that needs it most
    b.cd = 1; const o = [...S.blocks.values()].filter((q) => q.hp < q.max && q.max).sort((a, c) => a.hp / a.max - c.hp / c.max)[0];
    if (o) { o.hp = Math.min(o.max, o.hp + def.fixes * levelBonus(b.lvl) + o.max * .015); b.goal = [o.x + .5, o.y + .5]; emit(S, "mend", { x: o.x + .5, y: o.y + .5 }); }
  }
  if (def.selfFix && b.hp < b.max) b.hp = Math.min(b.max, b.hp + b.max * def.selfFix * dt);
  if (def.heals) for (const q of alive(S)) if (dist(q, at) < 2.2) heal(q, def.heals * levelBonus(b.lvl) * dt);
  if (b.type === "rainBarrel" && b.water < 2 + b.lvl && (b.rain = (b.rain || 0) + dt) > 40) { b.rain = 0; b.water++; }
  if (b.jobs?.length) {
    const j = b.jobs[0]; j.left -= dt * (.6 + .4 * b.lvl);
    if (j.left <= 0) { const r = RECIPES[j.id]; j.left = MELT; if (r) { const p = S.players[b.by] || S.players[0]; give(S, r.out, r.n, p); S.made[r.out] = (S.made[r.out] || 0) + r.n; count(S, "melted", r.n); if (ITEMS[r.out].kind === "food") count(S, "cooked"); emit(S, "molten", at); emit(S, "pickup", { who: p.id, x: at.x, y: at.y, item: r.out, n: r.n }); } if (!r || --j.n <= 0) b.jobs.shift(); }
  }
  if (!def.turret || def.needs && !b.live || S.day && !S.sea || b.cd > 0) return;
  const p = S.players[b.by] || S.players[0], s = p.stats, range = def.range * s.turretRange;
  const list = S.mobs.filter((m) => !m.dead && !(m.under > 0) && m.bubble <= 0 && (!m.home || m.mad > 0) && dist(m, at) < range + m.size * .35).sort((a, c) => dist(a, at) - dist(c, at));
  if (!list.length) return;
  const power = levelBonus(b.lvl) * s.turret * (1 + level(S) * .06), first = list[0], d = dist(first, at) || 1;
  b.cd = def.rate / s.turretRate; b.fire = .3; b.angle = Math.atan2(first.x - at.x, first.y - at.y);
  if (def.shot) S.shots.push({ id: S.nextId++, kind: def.shot, x: at.x, y: at.y, vx: (first.x - at.x) / d * (def.splash ? 8 : 12), vy: (first.y - at.y) / d * (def.splash ? 8 : 12), dmg: def.dmg * power, knock: 3, life: .9, mine: true, turret: true, splash: def.splash || 0, by: p.id });
  else for (const m of def.around ? list : list.slice(0, def.chain || 1)) {
    if (def.chain) emit(S, "zap", { x: at.x, y: at.y, tx: m.x, ty: m.y });
    if (def.bubble && !MONSTERS[m.type].boss) { m.stun = m.bubble = def.bubble * levelBonus(b.lvl) ** .6; }
    if (def.fire) { m.burn = def.fire * power; m.burnFor = 3; m.by = p.id; }
    if (def.dmg) { emit(S, "hit", { x: m.x, y: m.y, z: m.z + m.size * .6, dmg: def.dmg * power }); hurtMob(S, m, def.dmg * power, at.x, at.y, def.knock || 1, p); }
    else if (def.knock) push(S, m, at.x, at.y, def.knock * levelBonus(b.lvl) ** .5);
  }
  emit(S, "machine", { x: at.x, y: at.y, block: b.type, id: b.id, angle: b.angle });
}
function updateShots(S, dt) {
  for (const s of S.shots) {
    if (s.wait > 0) { s.wait -= dt; continue; }
    if (s.seek) { // gulls and fireworks look for a monster themselves
      const m = S.mobs.filter((o) => !o.dead && !s.hitIds?.includes(o.id) && dist(o, s) < 16).sort((a, b) => dist(a, s) - dist(b, s))[0];
      if (m) { const d = dist(m, s) || 1; s.vx += ((m.x - s.x) / d * s.seek - s.vx) * 5 * dt; s.vy += ((m.y - s.y) / d * s.seek - s.vy) * 5 * dt; }
    }
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; if (!s.mine && !s.lob && Math.hypot(s.x - CENTER, s.y - CENTER) > (S.sea ? 24 : 17)) s.life = 0; // gone from the map
    if (s.lob) { if (s.life <= 0) land(S, s); continue; }
    if (s.mine) {
      const p = S.players[s.by] || S.players[0], m = S.mobs.find((o) => !o.dead && !(o.under > 0) && dist(o, s) < .25 + reachOf(o) && !s.hitIds?.includes(o.id));
      if (!m) continue;
      if (s.pierce > 0) { s.pierce--; s.hitIds.push(m.id); } else s.life = 0;
      if (s.splash) { const r = boomSize(S, p, s.splash); emit(S, "boom", { x: s.x, y: s.y, radius: r }); for (const o of around(S, s.x, s.y, r)) hurtMob(S, o, s.dmg, s.x, s.y, 6, p); }
      else if (s.turret) { emit(S, "hit", { x: m.x, y: m.y, z: m.z + m.size * .6, dmg: s.dmg }); hurtMob(S, m, s.dmg, s.x - s.vx, s.y - s.vy, s.knock, p); }
      else strike(S, p, m, s.dmg, s.knock);
    } else {
      const wall = blockAt(S, s.x, s.y), p = alive(S).find((q) => dist(s, q) < .42);
      if (wall && defOf(wall).solid) { hurtBlock(S, wall, s.dmg / 2 * bite(S)); s.life = 0; }
      else if (p) { hurtPlayer(S, p, s.dmg * Math.max(.4, 1 - (60 - s.life) * .3), S.mobs.find((m) => m.id === s.from)); s.life = 0; }
    }
  }
}
function updateLoot(S, dt) {
  const drag = Math.exp(-4 * dt), team = alive(S);
  for (const l of S.loot) {
    l.life -= dt;
    l.vz -= 12 * dt; l.z = Math.max(0, l.z + l.vz * dt);
    l.x += l.vx * dt; l.y += l.vy * dt; l.vx *= drag; l.vy *= drag;
    if (!S.floor.has(key(l.x, l.y)) && (!S.sea || l.life < 1e6 && Math.hypot(l.x - CENTER, l.y - CENTER) < 12 && !Sea.landUnder(S, l.x, l.y))) { // what monsters drop in the water floats to the raft
      l.x += (CENTER - l.x) * dt * 1.2; l.y += (CENTER - l.y) * dt * 1.2; }
    const p = team.sort((a, b) => dist(a, l) - dist(b, l))[0];
    if (!p) continue;
    const d = dist(l, p), pulled = d < p.stats.magnet;
    if (pulled) { const k = Math.min(1, (d < p.stats.magnet ? 9 : 4) * dt); l.x += (p.x - l.x) * k; l.y += (p.y - l.y) * k; }
    if (d < .45 ) { l.life = 0; const fresh = !S.seen.has(l.item); give(S, l.item, l.n, p); emit(S, "pickup", { who: p.id, x: p.x, y: p.y, item: l.item, n: l.n, fresh }); }
  }
}
function separate(S) {
  for (let i = 0; i < S.mobs.length; i++) for (let j = i + 1; j < S.mobs.length; j++) {
    const a = S.mobs[i], b = S.mobs[j], gap = (a.size + b.size) * .36, dx = a.x - b.x, dy = a.y - b.y;
    if (dx > gap || dx < -gap || dy > gap || dy < -gap) continue;
    const d = Math.hypot(dx, dy);
    if (d >= gap || d < .001 || !!MONSTERS[a.type].fly !== !!MONSTERS[b.type].fly) continue;
    const k = (gap - d) / d * .25;
    if (!MONSTERS[a.type].boss) moveMob(S, a, dx * k, dy * k, false);
    if (!MONSTERS[b.type].boss) moveMob(S, b, -dx * k, -dy * k, false);
  }
}

function startNight(S) {
  S.day = false; S.night++; S.left = S.long = S.sea ? Sea.nightTime(S) : nightLength(S.night); S.spawn = 1.2; S.hurtTonight = 0;
  S.boss = S.sea ? null : bossOf(S.night); S.shop = null;
  for (const p of S.players) { p.ready = false; p.bubbles = p.stats.bubble; p.steer = false; }
  if (S.sea) Sea.dusk(S);
  if (!S.sea) planNight(S);
  emit(S, "night", { boss: S.boss ? 1 : 0, text: S.sea ? "" : NIGHT_STYLES[S.plan.style].text });
}
function wakeUp(S, p) { // back on the raft
  p.down = false; p.hp = p.stats.max / 2; p.hurt = 1.5; p.x = p.y = CENTER;
  for (let i = 0; i < 80 && !(standable(S, p.x, p.y) && S.floor.has(key(p.x, p.y))); i++) { p.x = somewhere(S); p.y = somewhere(S); }
  emit(S, "revive", { x: p.x, y: p.y });
}
function startDay(S) { // the end of a night
  S.day = true; S.left = S.long = dayLength(S.night) + Math.min(30, [...S.blocks.values()].reduce((n, b) => n + (defOf(b).slows || 0), 0)); S.shots = []; S.cracks = {}; S.catches = S.sunk = 0;
  count(S, "nights"); if (!S.hurtTonight) count(S, "cleanNights"); if (![...S.blocks.values()].some((b) => defOf(b).wall)) count(S, "wallless");
  for (const p of S.players) if (p.down && !p.away) wakeUp(S, p);
  morning(S);
  if (S.sea) Sea.dawn(S); else {
    for (const id of blueprintsFor("night", S.night)) unlock(S, id);
    tide(S); if (S.night % 3 === 0) { openShop(S); emit(S, "merchant"); }
  }
  emit(S, "day");
}
/* ---------- The merchant: after every third night, until it gets dark ---------- */
const unknownBlueprints = (S) => S.mode === "versus" || S.mode === "tournament" || S.cheat ? [] : Object.keys(BLUEPRINTS).filter((id) => !S.bps.includes(id) && ["rare", "epic", "legendary"].includes(BLUEPRINTS[id].rarity));
function openShop(S) {
  S.dice.shop ??= S.seed + 6 | 0; S.shop = []; S.shopSide = Math.floor(roll(S, "shop") * 4); const list = Object.entries(WARES).filter(([id, w]) => w[3] <= S.night && !(GEAR[id] && S.gear[id]) && (id !== "oldDrawing" || S.mode === "endless" && unknownBlueprints(S).length));
  for (const shelf of ["drawing", "gear", "magic", "magic", "magic", "rest", "gear"]) { const some = list.filter(([k, w]) => w[4] === shelf && !S.shop.some((o) => o.id === k)); if (!some.length) continue; const id = weighted(S, "shop", some.map(([k, w]) => [k, w[2]])), [price, n] = WARES[id]; S.shop.push({ id, n, price: Math.round(price * (1 + Math.min(1, (S.night - 3) * .03))), left: GEAR[id] || id === "oldDrawing" ? 1 : 2 }); }
}
// His boat lies next to the raft, every time on another side.
export const shopSpot = (S) => S.shop ? berth(S, S.shopSide || 0, SHOP_HALF[0]) : null;
export function morning(S) { // plants grow, chickens lay eggs
  const most = (stat) => Math.max(...S.players.map((p) => p.stats[stat])), bonus = most("harvest"), fix = most("morningFix");
  for (const b of S.blocks.values()) {
    const def = defOf(b);
    if (b.crop && b.crop.days > 0 && (b.crop.wet || S.sea?.sky === "rain")) { b.crop.wet = 0; if (--b.crop.days === 0) emit(S, "ripe", { x: b.x + .5, y: b.y + .5 }); }
    if (b.type === "rainBarrel") b.water = 2 + b.lvl;
    if (def.gives) S.loot.push({ id: S.nextId++, item: def.gives, n: (def.many || 1) + bonus + Math.floor((b.lvl - 1) / 2), x: b.x + .5, y: b.y + .5, z: .8, vx: 0, vy: 1.8, vz: 2, life: 90 });
    if (b.type === "hammock" || def.rest) for (const p of alive(S)) heal(p, (def.rest || 30) * levelBonus(b.lvl));
    if (fix) b.hp = Math.min(b.max, b.hp + b.max * fix);
  }
  const eggs = most("chicken"); if (eggs) give(S, "egg", eggs);
}
function offerUpgrade(S, p) {
  if (p.choices || p.owed <= 0 || p.away) return;
  p.owed--;
  const row = p.id ? "up2" : "up", pool = Object.keys(UPGRADES).filter((id) => (p.taken[id] || 0) < UPGRADES[id].max);
  p.choices = [];
  while (p.choices.length < 3) p.choices.push(weighted(S, row, pool.filter((u) => !p.choices.includes(u)).map((u) => [u, UPGRADES[u].rare ? 1 : 3])));
  emit(S, "level", { who: p.id, x: p.x, y: p.y });
}
const GOAL_DONE = {
  wood: (S) => S.items.wood >= 3 || S.made.club, club: (S) => S.gear.club || Object.keys(S.gear).length, night1: (S) => S.night >= 1 && S.day, table: (S) => S.made["put table"], walls: (S) => S.made["put wallWood"] >= 3 || S.made["put wallStone"], open: (S) => S.made.open,
  trap: (S) => Object.keys(S.made).some((id) => BLOCKS[id]?.dmg || BLOCKS[id]?.trap || BLOCKS[id]?.turret || SPECIALS[id]), stone: (S) => S.seen.has("stone"), table2: (S) => [...S.blocks.values()].some((b) => b.type === "table" && b.lvl > 1), night3: (S) => S.night > 3 || S.night === 3 && S.day,
};

// inputs: one per player. The game waits while somebody picks an upgrade.
export function step(S, inputs, dt) {
  if (S.over || S.players.some((p) => p.choices && !p.away)) return;
  const list = Array.isArray(inputs) ? inputs : [inputs];
  S.time += dt; if (!S.sea || !Sea.still(S)) S.left -= dt; // on an island in the Campaign there is no clock
  S.players.forEach((p, i) => updatePlayer(S, p, list[i] || { x: 0, y: 0, attack: false }, dt));
  for (const b of [...S.blocks.values()]) updateBlock(S, b, dt);
  for (const m of [...S.mobs]) if (!m.dead) updateMob(S, m, dt);
  if (S.links.length || (S.volts = (S.volts || 0) + dt) > .5) { S.volts = 0; electricity(S, dt); }
  if (S.sea) Sea.step(S, list, dt);
  separate(S); updateShots(S, dt); updateLoot(S, dt);
  S.mobs = S.mobs.filter((m) => !m.dead); S.shots = S.shots.filter((s) => s.life > 0); S.loot = S.loot.filter((l) => l.life > 0);
  if (!S.day) {
    if (S.boss && S.left < S.long - 6) { spawnMonster(S, S.boss[0], "normal", CENTER, -7, S.night, S.boss[1]); S.boss = null; }
    if (!S.sea) guests(S);
    if (S.left > (S.sea ? 4 : RULES.quiet) && (S.spawn -= dt) <= 0) {
      S.spawn = (S.sea ? Sea.pace(S) : spawnPause(level(S)) / (S.plan?.pace || 1)) / (S.players.filter((p) => !p.away).length > 1 ? 1.5 : 1);
      spawnWave(S, S.mobs.length >= (S.sea ? 7 + S.sea.threat * .5 : crowdSize(level(S)) * (S.plan?.crowd || 1) * (S.players.length > 1 ? 1.4 : 1)));
    }
  }
  const here = S.players.filter((p) => !p.away);
  if (S.day && S.left > 5 && !S.over && !(S.sea && Sea.still(S)) && here.length && here.every((p) => p.ready)) count(S, "early");
  if (!S.over && (S.left <= 0 || S.day && !(S.sea && Sea.still(S)) && here.length && here.every((p) => p.ready))) S.day ? startNight(S) : startDay(S);
  if (S.xp >= xpNeed(S) && !S.over) { S.xp -= xpNeed(S); S.lvl++; for (const p of S.players) { p.owed++; offerUpgrade(S, p); } }
  while (!S.sea && S.goal < GOALS.length && GOAL_DONE[GOALS[S.goal][0]](S)) { S.goal++; emit(S, "goal"); }
}
// A saved game goes on with other people than before. A new friend may pick a few upgrades to catch up.
export function seatPlayers(S, looks) {
  while (S.players.length < looks.length) { const p = createPlayer(S.players.length, {}); p.owed = Math.min(6, S.lvl - 1); S.players.push(p); }
  S.players.forEach((p, i) => { p.steer = p.ready = false; p.away = !looks[i]; if (looks[i]) { p.look = looks[i]; offerUpgrade(S, p); } else { p.choices = null; p.down = false; } });
}
// Someone left or came back.
export function setAway(S, id, away) { const p = S.players[id]; if (!p) return; p.away = away; p.steer = false; if (away) p.choices = null; if (!alive(S).length && !S.over && !present(S).some((q) => !q.down)) { S.over = true; emit(S, "over"); } }
const present = (S) => S.players.filter((p) => !p.away);

/* ---------- Sending the whole game to another computer ---------- */
export function pack(S) { return JSON.stringify({ ...S, seen: [...S.seen], floor: [...S.floor.keys()], blocks: [...S.blocks.values()], events: [] }); }
export function unpack(text) {
  const S = JSON.parse(text);
  if (S.sea) { S.sea.a ??= 0; S.sea.v ??= 0; S.sea.w ??= 0; S.sea.taken ||= {}; } // saved before the raft could turn
  S.links ||= []; S.kept ||= {}; S.cracks ||= {}; S.plan ??= null; S.raider ??= null; S.shopSide ??= 0; // saved before there was electricity
  S.seen = new Set(S.seen); S.floor = new Map(S.floor.map((k) => [k, 1])); S.blocks = new Map(S.blocks.map((b) => [key(b.x, b.y), b])); S.events = [];
  // Things that no longer exist.
  for (const bag of [S.items, S.gear]) for (const id in bag) if (!ITEMS[id]) delete bag[id]; for (const id of S.seen) if (!ITEMS[id]) S.seen.delete(id);
  for (const [k, b] of S.blocks) if (!BLOCKS[b.type]) S.blocks.delete(k); S.loot = S.loot.filter((l) => ITEMS[l.item]); S.mobs = S.mobs.filter((m) => MONSTERS[m.type]);
  for (const b of S.blocks.values()) if (b.lvl > RULES.maxLevel) b.lvl = RULES.maxLevel; if (S.plan && !S.plan.kinds?.every((k) => MONSTERS[k])) S.plan = null;
  for (const p of S.players) { p.food ??= 100; p.drink ??= 100; p.tug ??= 0; p.starve ??= 0; for (const id in p.taken) if (!UPGRADES[id]) delete p.taken[id]; p.bar = p.bar.map((id) => ITEMS[id] ? id : null); for (const k in p.wear) if (p.wear[k] && !GEAR[p.wear[k]]) p.wear[k] = null; if (p.choices?.some((id) => !UPGRADES[id])) { p.choices = null; p.owed++; } p.stats = { ...BASE_STATS, ...p.stats }; }
  if (typeof S.boss === "string") S.boss = [S.boss, "medium"];
  if (S.sea) Sea.modernize(S); return S;
}

/* ---------- What the E key would do right now ---------- */
// One thing at a time, in this order: let go of the wheel, people and things, the wheel, the block in front of you.
export function focus(S, p) {
  if (p.down || S.over) return null;
  const sea = S.sea && Sea.focus(S, p); if (sea) return sea;
  const shop = shopSpot(S); if (shop && dist(shop, p) < 2.7) return { kind: "shop", text: "Trade with Salty Gus", ...shop, h: 2 };
  const b = facing(S, p); if (!b) return null;
  const at = { b, x: b.x + .5, y: b.y + .5, h: 1.75 }, def = defOf(b);
  if (b.crop && !b.crop.days) return { kind: "harvest", text: "Harvest", ...at };
  if (b.type === "rainBarrel" && b.water > 0) return { kind: "tend", text: `Take water (${b.water})`, ...at };
  if (b.type === "planter" && b.crop && !b.crop.wet && have(S, "water")) return { kind: "tend", text: "Give it water", ...at };
  if (b.type === "lever") return { kind: "tend", text: b.on ? "Switch off" : "Switch on", ...at };
  return { kind: "open", text: def.station || def.gives2 ? "Open" : b.type === "planter" && !b.crop ? "Plant" : b.hp < b.max * .98 ? "Repair or upgrade" : "Look", ...at };
}
