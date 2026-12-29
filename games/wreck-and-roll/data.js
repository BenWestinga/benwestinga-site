// All content and balance numbers. Distances are in tiles, times in seconds.

export const RULES = {
  size: 9,            // the raft starts as size x size planks
  start: 15,          // quiet seconds before the first night
  night: 60,
  day: 60,
  breath: 3,          // seconds you can swim before it starts to hurt, a little more every time
  swimSpeed: .5,
  swimRange: 14,      // how far from the middle you can swim
  slots: 6,           // hotbar
  safeTime: 15,       // seconds without damage before you recover
  safeHp: 20,         // recovery stops at this much health
  maxMonsters: 60,
  maxLevel: 5,        // for blocks, stations and gear
  buildRange: 5,
};

/* ---------- Items ---------- */
// kind: mat, food, seed. night + odds: how early and how often monsters drop it.
const item = (name, kind, color, shape, more = {}) => ({ name, kind, color, shape, ...more });

export const ITEMS = {
  wood: item("Wood", "mat", "#8a6038", "log", { night: 1, odds: 30 }),
  seaweed: item("Seaweed", "mat", "#4d7a3a", "leaf", { night: 1, odds: 12 }),
  stone: item("Stone", "mat", "#85888c", "rock", { night: 1, odds: 16 }),
  sand: item("Sand", "mat", "#d8bd83", "pile", { night: 1, odds: 9 }),
  bone: item("Bone", "mat", "#e4dcc3", "bone", { night: 1, odds: 6 }),
  clay: item("Clay", "mat", "#a8674a", "pile", { night: 2, odds: 10 }),
  shell: item("Shell", "mat", "#e7b8a4", "shell", { night: 2, odds: 7 }),
  hide: item("Hide", "mat", "#7d5233", "hide", { night: 1, odds: 7 }),
  coal: item("Coal", "mat", "#2b2b30", "rock", { night: 2, odds: 11 }),
  copperOre: item("Copper Ore", "mat", "#c9743f", "ore", { night: 2, odds: 9 }),
  coral: item("Coral", "mat", "#dd5f63", "coral", { night: 3, odds: 6 }),
  tinOre: item("Tin Ore", "mat", "#c4ccd2", "ore", { night: 3, odds: 6 }),
  ironOre: item("Iron Ore", "mat", "#a5533c", "ore", { night: 4, odds: 9 }),
  scale: item("Scale", "mat", "#3f8f82", "scale", { night: 4, odds: 6 }),
  ice: item("Ice", "mat", "#a9dcef", "gem", { night: 5, odds: 5 }),
  goldOre: item("Gold Ore", "mat", "#e5b32c", "ore", { night: 6, odds: 5 }),
  amber: item("Amber", "mat", "#e58a1c", "gem", { night: 7, odds: 4 }),
  pearl: item("Pearl", "mat", "#eee8f0", "pearl", { night: 7, odds: 4 }),
  obsidian: item("Obsidian", "mat", "#2d2440", "gem", { night: 9, odds: 5 }),
  titaniumOre: item("Titanium Ore", "mat", "#8fa6bd", "ore", { night: 9, odds: 5 }),
  crystal: item("Crystal", "mat", "#b06be8", "gem", { night: 10, odds: 4 }),
  abyss: item("Abyssal Stone", "mat", "#12495a", "rock", { night: 12, odds: 4 }),
  star: item("Star Metal", "mat", "#8fb4ff", "ingot", { night: 14, odds: 3 }),

  plank: item("Timber", "mat", "#b98a55", "plank"),
  brick: item("Brick", "mat", "#a4482f", "ingot"),
  rope: item("Rope", "mat", "#b59a63", "rope"),
  cloth: item("Cloth", "mat", "#d9d2c0", "hide"),
  cotton: item("Cotton", "mat", "#f3f1ea", "pearl"),
  copper: item("Copper", "mat", "#c9733c", "ingot"),
  bronze: item("Bronze", "mat", "#a97b35", "ingot"),
  iron: item("Iron", "mat", "#9da2a8", "ingot"),
  steel: item("Steel", "mat", "#6f7f90", "ingot"),
  gold: item("Gold", "mat", "#f0bb30", "ingot"),
  marble: item("Marble", "mat", "#e6e4e0", "ingot"),
  titanium: item("Titanium", "mat", "#9fb6cf", "ingot"),
  gear: item("Gear", "mat", "#8c8f94", "gear"),

  // heal = health when eaten. buff = [stat, multiplier, seconds]
  fish: item("Raw Fish", "food", "#7fa3b5", "fish", { heal: 7, night: 1, odds: 22 }),
  crabMeat: item("Crab Meat", "food", "#e8806a", "meat", { heal: 9, night: 1, odds: 14 }),
  coconut: item("Coconut", "food", "#6d4527", "ball", { heal: 11, night: 1, odds: 9 }),
  potato: item("Potato", "food", "#b88c4f", "ball", { heal: 10 }),
  carrot: item("Carrot", "food", "#e8772a", "root", { heal: 11 }),
  tomato: item("Tomato", "food", "#d5352b", "ball", { heal: 12 }),
  berry: item("Berries", "food", "#5a3fa8", "berries", { heal: 9 }),
  corn: item("Corn", "food", "#efc53c", "root", { heal: 14 }),
  pumpkin: item("Pumpkin", "food", "#dc7a1f", "ball", { heal: 20 }),
  melon: item("Melon", "food", "#4b8f3a", "ball", { heal: 22 }),
  chili: item("Chili", "food", "#c91f1f", "root", { heal: 4, buff: ["dmg", 1.15, 30] }),
  grilledFish: item("Grilled Fish", "food", "#a8703a", "fish", { heal: 22 }),
  bakedPotato: item("Baked Potato", "food", "#c99648", "ball", { heal: 26 }),
  crabSoup: item("Crab Soup", "food", "#e07a4a", "bowl", { heal: 34 }),
  tomatoSoup: item("Tomato Soup", "food", "#cf3c26", "bowl", { heal: 36 }),
  berryJam: item("Berry Jam", "food", "#6a3aa0", "bowl", { heal: 26, buff: ["speed", 1.2, 45] }),
  popcorn: item("Popcorn", "food", "#f6e3a0", "bowl", { heal: 30, buff: ["rate", 1.15, 45] }),
  fishStew: item("Fish Stew", "food", "#b8814a", "bowl", { heal: 48 }),
  pumpkinPie: item("Pumpkin Pie", "food", "#d98a35", "bowl", { heal: 55 }),
  chiliStew: item("Chili Stew", "food", "#b32a18", "bowl", { heal: 35, buff: ["dmg", 1.35, 60] }),
  melonSalad: item("Melon Salad", "food", "#7fbf5a", "bowl", { heal: 50, buff: ["speed", 1.25, 60] }),
  seafoodFeast: item("Seafood Feast", "food", "#e09a55", "bowl", { heal: 90, buff: ["armor", .75, 60] }),
};

// Crops: planted in a Planter, ready after some mornings.
export const CROPS = {
  potato: { gives: "potato", n: 3, days: 2, night: 1, odds: 5 },
  berry: { gives: "berry", n: 4, days: 2, night: 1, odds: 5 },
  carrot: { gives: "carrot", n: 3, days: 2, night: 2, odds: 4 },
  tomato: { gives: "tomato", n: 4, days: 3, night: 2, odds: 4 },
  cotton: { gives: "cotton", n: 4, days: 2, night: 2, odds: 4 },
  corn: { gives: "corn", n: 4, days: 3, night: 3, odds: 4 },
  chili: { gives: "chili", n: 3, days: 3, night: 4, odds: 3 },
  pumpkin: { gives: "pumpkin", n: 3, days: 3, night: 5, odds: 3 },
  melon: { gives: "melon", n: 3, days: 3, night: 6, odds: 3 },
  goldbloom: { gives: "goldOre", n: 4, days: 3, night: 6, odds: 2, name: "Goldbloom" },
  crystalbulb: { gives: "crystal", n: 3, days: 3, night: 9, odds: 2, name: "Crystal Bulb" },
};
for (const [id, c] of Object.entries(CROPS)) {
  c.name ||= ITEMS[c.gives].name;
  ITEMS[`${id}Seed`] = item(`${c.name} Seeds`, "seed", ITEMS[c.gives].color, "seeds", { crop: id, night: c.night, odds: c.odds });
}

/* ---------- Building blocks: 25 materials x 20 shapes ---------- */

const mat = (tier, hp, tex, metal = 0, rough = .85) => ({ tier, hp, tex, metal, rough });
export const MATERIALS = {
  wood: mat(0, 150, "wood"), seaweed: mat(0, 95, "weave"), sand: mat(0, 180, "sand"),
  stone: mat(1, 300, "stone"), clay: mat(1, 250, "sand"), bone: mat(1, 270, "bone"), shell: mat(1, 320, "shell", .05, .4),
  plank: mat(2, 420, "wood"), brick: mat(2, 520, "stone"), copper: mat(2, 560, "metal", .9, .42), coral: mat(2, 470, "coral"),
  scale: mat(3, 650, "scales", .35, .4), bronze: mat(3, 760, "metal", .9, .4), iron: mat(3, 900, "metal", .85, .5), ice: mat(3, 620, "ice", .05, .12),
  marble: mat(4, 1050, "marble", .02, .3), gold: mat(4, 950, "metal", 1, .28), steel: mat(4, 1400, "metal", .95, .32), amber: mat(4, 1100, "ice", .05, .15), pearl: mat(4, 1200, "shell", .3, .2),
  obsidian: mat(5, 1900, "ice", .2, .1), crystal: mat(5, 1700, "ice", .1, .1), titanium: mat(5, 2300, "metal", .95, .3), abyss: mat(5, 2800, "stone", .3, .45), star: mat(5, 3500, "metal", 1, .15),
};
for (const [id, m] of Object.entries(MATERIALS)) {
  m.name = { sand: "Sandstone", abyss: "Abyssal" }[id] || ITEMS[id].name;
  m.color = ITEMS[id].color;
  m.power = (m.hp / 150) ** .6; // how strong traps and launchers of this material are
}

// n = amount of material. at: "hand" shapes need no table for the simplest materials.
export const FORMS = {
  block: { name: "Block", hp: 1, n: 2, at: "hand", solid: 1 },
  fence: { name: "Fence", hp: .5, n: 1, at: "hand", solid: 1, low: 1 },
  floor: { name: "Floor", hp: 0, n: 2, at: "hand" },
  spikes: { name: "Spikes", hp: .5, n: 3, at: "hand", info: (p) => [["Damage", 6 * p]] },
  crate: { name: "Crate", hp: .85, n: 2, at: "table", solid: 1 },
  bricks: { name: "Bricks", hp: 1.25, n: 3, at: "table", solid: 1 },
  tiles: { name: "Tiled Block", hp: 1.2, n: 3, at: "table", solid: 1 },
  carved: { name: "Carved Block", hp: 1.3, n: 3, at: "table", solid: 1 },
  pillar: { name: "Pillar", hp: 1.1, n: 2, at: "table", solid: 1 },
  gate: { name: "Gate", hp: .9, n: 4, at: "table", solid: 1, door: 1 },
  barricade: { name: "Barricade", hp: .9, n: 4, at: "table", solid: 1, info: (p) => [["Damage", 4 * p]] },
  net: { name: "Net", hp: .4, n: 1, extra: { rope: 2 }, at: "table" },
  planter: { name: "Planter", hp: .4, n: 4, at: "table", solid: 1 },
  lantern: { name: "Lantern", hp: .35, n: 2, extra: { coal: 2 }, at: "table", solid: 1, light: 1 },
  reinforced: { name: "Reinforced Block", hp: 2.2, n: 5, at: "table", solid: 1 },
  bulwark: { name: "Bulwark", hp: 4, n: 9, at: "fabricator", solid: 1 },
  launcher: { name: "Launcher", hp: .5, n: 5, extra: { rope: 2, gear: 1 }, at: "fabricator", solid: 1, info: (p) => [["Damage", 7 * p]] },
  cannon: { name: "Cannon", hp: .6, n: 8, extra: { coal: 4, gear: 2 }, at: "fabricator", solid: 1, info: (p) => [["Damage", 16 * p]] },
  decoy: { name: "Decoy", hp: 1.5, n: 5, extra: { rope: 1, cloth: 1 }, at: "fabricator", solid: 1 },
  mender: { name: "Mender", hp: .5, n: 5, extra: { gear: 2 }, at: "fabricator", solid: 1, info: (p) => [["Repair", 4 * p]] },
};

// Stations. up = what each next level costs.
export const BLOCKS = {
  table: {
    name: "Crafting Table", hp: 60, solid: 1, station: 1, cost: { wood: 8, stone: 3 }, need: ["hand", 1],
    up: [{ plank: 2, stone: 5 }, { copper: 3, brick: 3 }, { iron: 4, bronze: 2 }, { steel: 4, gold: 2 }],
  },
  campfire: {
    name: "Campfire", hp: 45, station: 1, light: 1, cost: { wood: 3, stone: 2 }, need: ["hand", 1],
    up: [{ stone: 4, coal: 2 }, { brick: 4, copper: 2 }, { iron: 3, brick: 4 }, { steel: 3, gold: 2 }],
  },
  furnace: {
    name: "Furnace", hp: 90, solid: 1, station: 1, light: 1, cost: { stone: 6, clay: 2 }, need: ["table", 1],
    up: [{ brick: 3, copper: 2 }, { bronze: 2, iron: 3 }, { steel: 3, marble: 2 }, { titanium: 3, gold: 3 }],
  },
  anvil: {
    name: "Anvil", hp: 120, solid: 1, station: 1, cost: { copper: 3, stone: 5 }, need: ["table", 2],
    up: [{ bronze: 3, coal: 3 }, { iron: 5, coal: 3 }, { steel: 4, gold: 2 }, { titanium: 4, obsidian: 3 }],
  },
  fabricator: {
    name: "Fabricator", hp: 100, solid: 1, station: 1, cost: { plank: 4, copper: 4, gear: 1 }, need: ["table", 2],
    up: [{ bronze: 3, gear: 2 }, { iron: 5, gear: 2 }, { steel: 4, gear: 3 }, { titanium: 4, crystal: 3 }],
  },
};
for (const [id, b] of Object.entries(BLOCKS)) Object.assign(b, { id, form: id, mat: null, power: 1, tier: 0 });
for (const [f, form] of Object.entries(FORMS)) {
  for (const [m, material] of Object.entries(MATERIALS)) {
    const id = `${f}.${m}`, tier = material.tier;
    const need = form.at === "fabricator" ? ["fabricator", Math.max(1, tier)]
      : form.at === "hand" && tier === 0 ? ["hand", 1] : ["table", Math.max(1, tier)];
    const cost = { ...form.extra };
    cost[m] = (cost[m] || 0) + form.n;
    BLOCKS[id] = {
      ...form, id, form: f, mat: m, tier, need, cost, power: material.power,
      name: `${material.name} ${form.name}`, hp: Math.round(material.hp * form.hp / 5) * 5,
    };
  }
}

/* ---------- Weapons and armor ---------- */

// arc = how far to the side it hits (1 = only straight ahead, 0 = half a circle)
export const FISTS = { name: "Fists", kind: "fists", dmg: 8, reach: 1.25, rate: 1, arc: .4, knock: 6 };
const WEAPONS = {
  club: { name: "Club", dmg: 13, reach: 1.4, rate: .95, arc: .3, knock: 9, n: 4 },
  spear: { name: "Spear", dmg: 13, reach: 2.2, rate: 1, arc: .85, knock: 5, n: 3 },
  sword: { name: "Sword", dmg: 14, reach: 1.6, rate: 1.35, arc: .15, knock: 5, n: 4 },
  axe: { name: "Axe", dmg: 24, reach: 1.5, rate: .75, arc: .4, knock: 8, n: 5 },
  hammer: { name: "Hammer", dmg: 32, reach: 1.5, rate: .55, arc: -.2, knock: 15, n: 6 },
  bow: { name: "Bow", dmg: 13, reach: 7, rate: .85, arc: 1, knock: 4, n: 3, ranged: 1, extra: { rope: 1 } },
};
const WEAPON_MATS = {
  wood: [1, "hand", 1], stone: [1.35, "table", 1], bone: [1.55, "table", 1], copper: [1.95, "anvil", 1], bronze: [2.5, "anvil", 2],
  iron: [3.1, "anvil", 2], steel: [4.1, "anvil", 3], obsidian: [5.4, "anvil", 4], titanium: [7, "anvil", 5], star: [9.5, "anvil", 5],
};
const ARMORS = { helmet: { name: "Helmet", share: .3, n: 3 }, chest: { name: "Chestplate", share: .5, n: 5 }, boots: { name: "Boots", share: .2, n: 2 } };
const ARMOR_MATS = {
  hide: [.16, "table", 1], shell: [.23, "table", 1], copper: [.3, "anvil", 1], bronze: [.37, "anvil", 2], scale: [.42, "anvil", 2],
  iron: [.47, "anvil", 2], steel: [.55, "anvil", 3], obsidian: [.62, "anvil", 4], titanium: [.68, "anvil", 5], star: [.75, "anvil", 5],
};
export const GEAR = {};
for (const [k, w] of Object.entries(WEAPONS)) for (const [m, [mult, at, lvl]] of Object.entries(WEAPON_MATS)) {
  const cost = { ...w.extra, [m]: w.n };
  if (m !== "wood") cost.wood = 2;
  GEAR[`${k}.${m}`] = {
    ...w, id: `${k}.${m}`, kind: k, slot: "weapon", mat: m, dmg: Math.round(w.dmg * mult), cost,
    need: k === "bow" && at === "hand" ? ["table", 1] : [at, lvl], name: `${ITEMS[m].name} ${w.name}`,
  };
}
for (const [k, a] of Object.entries(ARMORS)) for (const [m, [guard, at, lvl]] of Object.entries(ARMOR_MATS)) {
  GEAR[`${k}.${m}`] = {
    ...a, id: `${k}.${m}`, kind: k, slot: k, mat: m, guard: guard * a.share, cost: { [m]: a.n, ...(at === "anvil" ? { hide: 1 } : {}) },
    need: [at, lvl], name: `${ITEMS[m].name} ${a.name}`,
  };
}

/* ---------- Recipes for items ---------- */

const make = (out, n, cost, at, lvl = 1) => ({ out, n, cost, need: [at, lvl] });
export const RECIPES = [
  make("rope", 1, { seaweed: 3 }, "hand"),
  make("plank", 1, { wood: 2 }, "table"),
  make("cloth", 1, { cotton: 2 }, "table"),
  make("gear", 1, { copper: 2 }, "table", 2),
  make("gear", 3, { iron: 2 }, "table", 3),
  make("brick", 2, { clay: 2, coal: 1 }, "furnace"),
  make("copper", 2, { copperOre: 2, coal: 1 }, "furnace"),
  make("bronze", 2, { copper: 2, tinOre: 2, coal: 1 }, "furnace", 2),
  make("iron", 2, { ironOre: 3, coal: 1 }, "furnace", 2),
  make("gold", 1, { goldOre: 2, coal: 1 }, "furnace", 3),
  make("marble", 2, { stone: 6, shell: 2 }, "furnace", 3),
  make("steel", 2, { iron: 3, coal: 2 }, "furnace", 3),
  make("titanium", 1, { titaniumOre: 2, coal: 2 }, "furnace", 4),
  make("grilledFish", 1, { fish: 1, wood: 1 }, "campfire"),
  make("bakedPotato", 1, { potato: 1, wood: 1 }, "campfire"),
  make("crabSoup", 1, { crabMeat: 2, seaweed: 1 }, "campfire"),
  make("tomatoSoup", 1, { tomato: 2 }, "campfire", 2),
  make("berryJam", 1, { berry: 3 }, "campfire", 2),
  make("popcorn", 1, { corn: 1, coal: 1 }, "campfire", 2),
  make("fishStew", 1, { fish: 2, potato: 1, carrot: 1 }, "campfire", 2),
  make("chiliStew", 1, { chili: 2, tomato: 1, crabMeat: 1 }, "campfire", 3),
  make("pumpkinPie", 1, { pumpkin: 1, corn: 1 }, "campfire", 3),
  make("melonSalad", 1, { melon: 1, berry: 2 }, "campfire", 3),
  make("seafoodFeast", 1, { fish: 3, crabMeat: 3, chili: 1, corn: 1 }, "campfire", 4),
].map((r, i) => ({ ...r, id: `make${i}` }));

/* ---------- Monsters ---------- */

const mob = (name, night, hp, dmg, speed, size, color, loot, more = {}) => ({ name, night, hp, dmg, speed, size, color, loot, xp: Math.ceil(hp / 9), ...more });
export const MONSTERS = {
  crab: mob("Crab", 1, 20, 5, 1.6, .8, "#c2452d", ["crabMeat", "shell", "sand"]),
  zombie: mob("Drowned Zombie", 1, 26, 6, 1.15, .9, "#6f8f62", ["bone", "hide", "wood"]),
  gull: mob("Gull", 2, 13, 4, 2.7, .7, "#e9e9e4", ["wood", "seaweed", "fish"], { fly: 1 }),
  jelly: mob("Jellyfish", 2, 26, 5, 1, .8, "#b77fd0", ["seaweed", "sand"], { split: 1 }),
  skeleton: mob("Skeleton", 3, 24, 5, 1.3, .9, "#dcd4bb", ["bone", "bone", "coal"], { ranged: { keep: 4.5, cd: 3.6, speed: 4.2 } }),
  turtle: mob("Snapping Turtle", 3, 60, 8, .75, 1.05, "#5c7a45", ["shell", "hide", "stone"]),
  fishman: mob("Fishman", 4, 40, 9, 1.45, 1, "#3f8f82", ["fish", "scale", "scale"], { charge: 1 }),
  puffer: mob("Pufferfish", 4, 24, 16, 1.7, .8, "#d9b34a", ["fish", "coral"], { explode: 1.7 }),
  pirate: mob("Drowned Pirate", 5, 62, 11, 1.4, 1, "#7a4b52", ["ironOre", "goldOre", "coal"]),
  squid: mob("Squid", 5, 42, 8, 1.2, .95, "#c96a45", ["coral", "seaweed", "tinOre"], { ranged: { keep: 5, cd: 3.4, speed: 4 } }),
  eel: mob("Moray Eel", 6, 46, 10, 2.5, .95, "#7f8a3c", ["fish", "scale"], { zigzag: 1 }),
  ghost: mob("Sea Ghost", 7, 45, 9, 1.35, .95, "#bfe6e8", ["pearl", "ice", "cloth"], { ghost: 1, fly: 1 }),
  hermit: mob("Hermit Crab", 8, 130, 12, 1, 1.15, "#c9774a", ["shell", "pearl", "amber"]),
  golem: mob("Reef Golem", 9, 210, 16, .75, 1.35, "#77736e", ["stone", "obsidian", "titaniumOre"], { smash: 3 }),
  diver: mob("Rusted Diver", 10, 120, 17, 1.15, 1.1, "#9a6b34", ["bronze", "titaniumOre", "iron"], { ranged: { keep: 5.5, cd: 3.4, speed: 6 } }),
  angler: mob("Anglerfish", 11, 150, 20, 1.7, 1.2, "#2f3f4f", ["abyss", "crystal", "fish"], { charge: 1 }),
  // Every fifth night one of these joins, in this order.
  kingCrab: mob("King Crab", 5, 300, 12, 1.1, 2.3, "#a92f2a", ["crabMeat", "shell", "ironOre", "goldOre"], { boss: 1, smash: 2, look: "crab" }),
  captain: mob("The Drowned Captain", 10, 620, 18, 1.3, 2, "#3f4a6b", ["gold", "iron", "goldOre", "pearl"], { boss: 1, charge: 1, look: "pirate" }),
  colossus: mob("Coral Colossus", 15, 1300, 28, .9, 2.6, "#c2595f", ["coral", "obsidian", "titanium", "crystal"], { boss: 1, smash: 4, look: "golem" }),
  leviathan: mob("Leviathan", 20, 1900, 34, 1.5, 2.6, "#27465a", ["abyss", "star", "star", "crystal"], { boss: 1, charge: 1, look: "angler" }),
};
export const VARIANTS = {
  normal: { name: "", hp: 1, dmg: 1, speed: 1, size: 1, loot: 1, odds: 45, night: 1 },
  small: { name: "Small", hp: .55, dmg: .7, speed: 1.4, size: .68, loot: 1, odds: 14, night: 1 },
  large: { name: "Large", hp: 2.2, dmg: 1.4, speed: .75, size: 1.35, loot: 3, odds: 10, night: 2 },
  swift: { name: "Swift", hp: .9, dmg: 1, speed: 1.6, size: .9, loot: 2, odds: 9, night: 3, tint: "#6fb7d6" },
  armored: { name: "Armored", hp: 2, dmg: 1.1, speed: .85, size: 1.08, loot: 2, odds: 9, night: 3, tint: "#70777f" },
  enraged: { name: "Enraged", hp: 1.2, dmg: 1.7, speed: 1.25, size: 1.08, loot: 2, odds: 7, night: 4, tint: "#b01e1e" },
  golden: { name: "Golden", hp: 1.8, dmg: 1, speed: 1.35, size: 1, loot: 7, odds: 2, night: 2, tint: "#f0bb30" },
  ancient: { name: "Ancient", hp: 3.4, dmg: 1.9, speed: .9, size: 1.3, loot: 5, odds: 4, night: 7, tint: "#4a3a6b" },
};

/* ---------- Level-up upgrades ---------- */
// add: added per pick, mul: multiplied per pick. max = how often you can take it.
const up = (name, text, stat, how, value, max = 99, rare = 0) => ({ name, text, stat, how, value, max, rare });
export const UPGRADES = {
  strength: up("Strength", "+15% damage", "dmg", "mul", 1.15),
  quick: up("Quick Hands", "+12% attack speed", "rate", "mul", 1.12, 10),
  reach: up("Long Reach", "+10% reach", "reach", "mul", 1.1, 5),
  boots: up("Light Feet", "+8% walking speed", "speed", "mul", 1.08, 6),
  health: up("Tough", "+20 maximum health", "max", "add", 20),
  guard: up("Thick Skin", "Take 8% less damage", "armor", "mul", .92, 10),
  magnet: up("Collector", "+35% pickup distance", "magnet", "mul", 1.35, 5),
  luck: up("Scavenger", "+15% chance of extra loot", "luck", "add", .15, 10),
  learner: up("Fast Learner", "+15% experience", "xp", "mul", 1.15, 6),
  crit: up("Sharp Eye", "+8% chance to hit for double damage", "crit", "add", .08, 8),
  critDmg: up("Weak Spot", "Critical hits do +50% damage", "critDmg", "add", .5, 5),
  knock: up("Heavy Hits", "+25% knockback", "knock", "mul", 1.25, 4),
  masonry: up("Mason", "New blocks have +15% health", "blockHp", "mul", 1.15, 10),
  turrets: up("Engineer", "Launchers and cannons do +20% damage", "turret", "mul", 1.2, 10),
  traps: up("Trapper", "Spikes and barricades do +25% damage", "trap", "mul", 1.25, 10),
  cook: up("Good Cook", "Food heals 20% more", "food", "mul", 1.2, 6),
  farmer: up("Green Fingers", "+1 from every harvest", "harvest", "add", 1, 5),
  thorns: up("Thorns", "Attackers take 6 damage", "thorns", "add", 6, 8),
  dodge: up("Sidestep", "+5% chance to avoid a hit", "dodge", "add", .05, 6),
  hunter: up("Boss Hunter", "+30% damage to bosses", "boss", "mul", 1.3, 5),
  archer: up("Archer", "+20% bow damage", "bow", "mul", 1.2, 8),
  // Rare
  splash: up("Shockwave", "Your hits also hurt monsters nearby for 25%", "splash", "add", .25, 4, 1),
  burn: up("Fire Fists", "Your hits burn for 40% extra damage", "burn", "add", .4, 4, 1),
  frost: up("Cold Touch", "Your hits slow monsters for 2 seconds", "frost", "add", 1, 1, 1),
  arrows: up("Split Arrow", "Bows shoot 1 more arrow", "arrows", "add", 1, 4, 1),
  finisher: up("Finisher", "Monsters below 12% health die at once", "finish", "add", .12, 2, 1),
  thrifty: up("Thrifty", "10% chance to build for free", "thrift", "add", .1, 4, 1),
  revive: up("Second Chance", "Survive one deadly hit", "revive", "add", 1, 2, 1),
};
