// Everything that exists in the game: items, blocks, gear, recipes, monsters and upgrades.

export const RULES = {
  size: 5,            // the raft starts as size x size planks
  start: 30,          // quiet seconds before the first night
  breath: 3,          // seconds you can swim before it starts to hurt, a little more every time
  swimSpeed: .5,
  swimRange: 14,      // how far from the middle you can swim
  slots: 6,           // hotbar
  safeTime: 15,       // seconds without damage before you recover
  safeHp: 20,         // recovery stops at this much health
  quiet: 10,          // no new monsters in the last seconds of a night
  maxLevel: 5,        // for blocks, stations and gear
  buildRange: 5,
};
// Everything starts short and gets longer.
export const nightLength = (n) => Math.min(95, 42 + 4 * (n - 1));
export const dayLength = (n) => Math.min(120, 60 + 5 * (n - 1));
// Few monsters at once, but each night they are stronger. After night 15 their health grows faster and faster.
export const spawnPause = (n) => Math.max(1.7, 5 - n * .11);
export const crowdSize = (n) => Math.min(20, 5 + Math.floor(n * .5));
export const lateGrowth = (n) => n > 15 ? 1.045 ** (n - 15) : 1;

/* ---------- Items ---------- */
// kind: mat, food, seed, special, block, gear. night: the first night monsters drop it.
export const ITEMS = {};
const item = (id, name, kind, color, shape, more = {}) => { ITEMS[id] = { id, name, kind, color, shape, ...more }; };

// Seven materials. They show up one at a time, so there is never much new to learn.
export const MATERIALS = {
  wood: { tex: "wood", metal: 0, rough: .85, color: "#8a6038" },
  slime: { tex: "coral", metal: 0, rough: .2, color: "#6cc24a" },
  stone: { tex: "stone", metal: 0, rough: .85, color: "#85888c" },
  iron: { tex: "metal", metal: .85, rough: .5, color: "#9da2a8" },
  gold: { tex: "metal", metal: .55, rough: .32, color: "#f3bd36" },
  crystal: { tex: "ice", metal: .1, rough: .1, color: "#b06be8" },
  star: { tex: "metal", metal: 1, rough: .15, color: "#8fb4ff" },
};
item("wood", "Wood", "mat", "#8a6038", "log", { night: 1, odds: 10 });
item("slime", "Slime", "mat", "#6cc24a", "pile", { night: 2, odds: 4 });
item("stone", "Stone", "mat", "#85888c", "rock", { night: 3, odds: 8 });
item("iron", "Iron", "mat", "#9da2a8", "ingot", { night: 5, odds: 8 });
item("gold", "Gold", "mat", "#e9b52f", "ingot", { night: 8, odds: 7 });
item("crystal", "Crystal", "mat", "#b06be8", "gem", { night: 11, odds: 7 });
item("star", "Star Metal", "mat", "#8fb4ff", "ingot", { night: 14, odds: 7 });
// Only found in the Campaign, each in its own part of the sea.
const found = (id, name, color, shape, where) => item(id, name, "mat", color, shape, { night: 999, odds: 0, where });
found("pearl", "Fog Pearl", "#dfe8f0", "gem", "Misty waters"); found("gearwheel", "Gear Wheel", "#b0793f", "ingot", "The Rust Yards"); found("spore", "Glow Spore", "#9be04a", "pile", "The Rot Marsh");
item("coin", "Coin", "coin", "#f0bb30", "coin");
found("frost", "Frost Shard", "#9fe3ff", "gem", "The Frozen Sea"); found("ember", "Ember", "#ff6a2a", "rock", "The Burning Isles"); found("ink", "Abyss Ink", "#4a3a9a", "pile", "The Abyss");

// Raw food is hardly worth eating. Cooking it is what makes it good.
item("honey", "Honey", "food", "#e8a020", "bowl", { heal: 10 });
// heal = health when eaten. buff = [stat, multiplier, seconds]
item("coconut", "Coconut", "food", "#6d4527", "ball", { heal: 3, night: 1, odds: 3 });
item("fish", "Raw Fish", "food", "#7fa3b5", "fish", { heal: 1, night: 1, odds: 7 });
item("egg", "Egg", "food", "#f3ead6", "egg", { heal: 2 });
item("potato", "Potato", "food", "#b88c4f", "ball", { heal: 1 });
item("carrot", "Carrot", "food", "#e8772a", "root", { heal: 2 });
item("tomato", "Tomato", "food", "#d5352b", "ball", { heal: 2 });
item("chili", "Chili", "food", "#c91f1f", "root", { heal: 1, buff: ["dmg", 1.1, 20] });
item("pumpkin", "Pumpkin", "food", "#dc7a1f", "ball", { heal: 3 });
item("grilledFish", "Grilled Fish", "food", "#a8703a", "fish", { heal: 8 });
item("omelette", "Omelette", "food", "#f0c94a", "bowl", { heal: 14 });
item("bakedPotato", "Baked Potato", "food", "#c99648", "ball", { heal: 11 });
item("carrotCake", "Carrot Cake", "food", "#e0a060", "bowl", { heal: 14, buff: ["speed", 1.25, 45] });
item("tomatoSoup", "Tomato Soup", "food", "#cf3c26", "bowl", { heal: 20 });
item("chiliStew", "Chili Stew", "food", "#b32a18", "bowl", { heal: 20, buff: ["dmg", 1.4, 60] });
item("pumpkinPie", "Pumpkin Pie", "food", "#d98a35", "bowl", { heal: 34, buff: ["armor", .75, 60] });

// Crops: planted in a Planter, ready after some mornings.
export const CROPS = {
  potato: { gives: "potato", n: 2, days: 2, night: 2 },
  carrot: { gives: "carrot", n: 2, days: 2, night: 3 },
  tomato: { gives: "tomato", n: 3, days: 3, night: 5 },
  chili: { gives: "chili", n: 2, days: 3, night: 7 },
  pumpkin: { gives: "pumpkin", n: 2, days: 3, night: 9 },
};
for (const [id, c] of Object.entries(CROPS)) item(`${id}Seed`, `${ITEMS[c.gives].name} Seeds`, "seed", ITEMS[c.gives].color, "seeds", { crop: id, night: c.night });

/* ---------- Special items: use them from the hotbar ---------- */
const special = (id, name, text, color, more) => item(id, name, "special", color, id, { text, ...more });
special("bandage", "Bandage", "Heals 18 at once", "#f0e6d8", { heals: 18 });
special("glueBomb", "Slime Bomb", "Monsters around you get stuck", "#6cc24a", { throws: 1 });
special("bomb", "Bomb", "Throw it. Boom.", "#2b2b30", { throws: 1 });
special("fireBottle", "Fire Bottle", "Sets a group of monsters on fire", "#e0662a", { throws: 1 });
special("iceBall", "Ice Ball", "Freezes a group of monsters", "#a9dcef", { throws: 1 });
special("smoke", "Smoke Bomb", "Monsters cannot see you for 6 seconds", "#9a9aa2", {});
special("conch", "Magic Conch", "A loud blast blows every monster off the raft", "#e7b8a4", {});
special("soda", "Fizzy Soda", "Run and hit much faster for 12 seconds", "#e2476b", {});
special("bubbleShield", "Bubble Shield", "Nothing hurts you for 6 seconds", "#8fdcff", {});
special("gullWhistle", "Gull Whistle", "A flock of angry gulls helps you", "#e8e2cf", {});
special("cookie", "Lucky Cookie", "Double loot for 30 seconds", "#c98f4a", {});
special("pearlHome", "Homing Pearl", "Takes you back to the middle of the raft", "#c9f1ea", {});
special("firework", "Firework", "Six rockets, six monsters", "#d9303a", {});
special("medusa", "Stone Mask", "Turns every monster to stone for 4 seconds", "#8d9a80", {});

/* ---------- Blocks: each one does something different ---------- */
// hp, solid = monsters cannot walk through, text = what it does, form + mat = how it looks.
export const BLOCKS = {};
const block = (id, name, text, hp, color, more = {}) => { BLOCKS[id] = { id, name, text, hp, form: id, mat: null, power: 1, ...more }; item(id, name, "block", color, "block"); };
block("plank", "Raft Plank", "Makes your raft bigger", 0, "#8a6038", { form: "floor", mat: "wood" });
block("wallWood", "Wooden Wall", "Keeps monsters out", 150, "#8a6038", { form: "block", mat: "wood", solid: 1, wall: 1 });
block("wallStone", "Stone Wall", "Stronger than wood", 420, "#85888c", { form: "bricks", mat: "stone", solid: 1, wall: 1 });
block("wallIron", "Iron Wall", "Very strong", 1100, "#9da2a8", { form: "reinforced", mat: "iron", solid: 1, wall: 1 });
block("wallGold", "Golden Wall", "Between iron and crystal, and very shiny", 1800, "#e9b52f", { form: "reinforced", mat: "gold", solid: 1, wall: 1 });
block("wallCrystal", "Crystal Wall", "The strongest wall there is", 2800, "#b06be8", { form: "bulwark", mat: "crystal", solid: 1, wall: 1 });
block("door", "Door", "Only you can walk through", 200, "#8a6038", { form: "gate", mat: "wood", solid: 1, door: 1, wall: 1 });
block("doorGold", "Golden Door", "Only you can walk through. Much stronger than wood", 900, "#e9b52f", { form: "gate", mat: "gold", solid: 1, door: 1, wall: 1 });
block("spikes", "Spike Floor", "Hurts everything that walks over it, but wears out quickly", 45, "#8a6038", { mat: "wood", dmg: 7 });
block("spikesGold", "Golden Spikes", "Three times as sharp as wooden spikes", 90, "#e9b52f", { form: "spikes", mat: "gold", dmg: 22, sharp: 1 });
block("banana", "Slippery Fish", "Monsters slip on it and slide away", 40, "#7fa3b5", { trap: 5 });
block("slimePuddle", "Slime Puddle", "Monsters walk half as fast", 80, "#6cc24a", {});
block("mousetrap", "Giant Mousetrap", "One big snap, then it needs 5 seconds", 120, "#b98a55", { trap: 5, dmg: 45 });
block("barrel", "Powder Barrel", "Explodes when monsters break it", 40, "#8d3b32", { solid: 1, dmg: 70 });
block("glove", "Boxing Glove", "Punches monsters far away", 170, "#d9303a", { solid: 1, turret: 1, range: 1.9, rate: 1.4, dmg: 8, knock: 17 });
block("coconutGun", "Coconut Launcher", "Shoots the nearest monster", 130, "#6d4527", { form: "launcher", mat: "wood", solid: 1, turret: 1, range: 5.5, rate: 1.3, dmg: 9, shot: "coconut" });
block("cannon", "Cannon", "Slow, but hits a whole group", 260, "#9da2a8", { mat: "iron", solid: 1, turret: 1, range: 6.5, rate: 2.6, dmg: 30, shot: "ball", splash: 1.4 });
block("fishSlapper", "Fish Slapper", "Slaps everything around it", 200, "#7fa3b5", { solid: 1, turret: 1, range: 1.7, rate: .9, dmg: 11, knock: 5, around: 1 });
block("eelTank", "Electric Eel Tank", "Zaps three monsters at once", 220, "#7fe3ff", { solid: 1, turret: 1, range: 4, rate: 1.7, dmg: 24, chain: 3, light: 1 });
block("bubbler", "Bubble Machine", "Traps monsters in bubbles", 160, "#8fdcff", { solid: 1, turret: 1, range: 4, rate: 3.2, dmg: 0, bubble: 2.2 });
block("sprinkler", "Hot Sauce Sprinkler", "Burns monsters around it", 180, "#c91f1f", { solid: 1, turret: 1, range: 2.6, rate: 2, dmg: 4, fire: 9, around: 1 });
block("lantern", "Lantern", "Light. You hit 20% harder near it", 60, "#ffd27a", { mat: "iron", solid: 1, light: 1 });
block("scarecrow", "Scarecrow", "Monsters attack it instead of you", 320, "#d8c08c", { form: "decoy", mat: "wood", solid: 1 });
block("duck", "Giant Rubber Duck", "Its squeak pushes monsters back", 200, "#ffd02e", { solid: 1, turret: 1, range: 3, rate: 5, dmg: 0, knock: 11, around: 1 });
block("repairCrab", "Repair Crab", "Fixes the blocks around it", 90, "#e0662a", { solid: 1 });
block("planter", "Planter", "Grow food from seeds", 80, "#8a6038", { mat: "wood", solid: 1 });
block("coop", "Chicken Coop", "An egg every morning", 100, "#b98a55", { solid: 1, gives: "egg" });
block("net", "Fishing Net", "A fish every morning", 60, "#c7b283", { mat: "wood", gives: "fish" });
block("hammock", "Hammock", "Heals you 30 every morning", 80, "#d97a4a", {});
block("table", "Crafting Table", "Make better things here", 60, "#96683f", { solid: 1, station: 1, up: [{ wood: 4, stone: 4 }, { stone: 4, iron: 4 }, { iron: 4, gold: 4 }, { gold: 4, crystal: 4 }] });
block("campfire", "Campfire", "Cook food here", 45, "#ff7a1e", { station: 1, light: 1, up: [{ stone: 3 }, { iron: 3 }, { gold: 3 }, { crystal: 3 }] });

block("helm", "Steering Wheel", "Stand next to it to sail. Monsters leave it alone.", 200, "#a87345", { solid: 1, safe: 1 });
block("rug", "Cosy Rug", "Makes your raft a home", 60, "#b9323a", { deco: 1 });
block("flowers", "Flower Pot", "A bit of green on the big blue", 60, "#c9653a", { deco: 1 });
block("shelf", "Bookshelf", "Nobody has time to read, but it looks smart", 90, "#7a5535", { solid: 1, deco: 1 });
item("hammer", "Repair Hammer", "tool", "#8a9096", "hammer", { text: "Hold it and click on a damaged block to fix it" });
item("rod", "Fishing Rod", "tool", "#a87345", "rod", { text: "Hold it near the water and click to fish" });

/* ---------- Weapons, armor and trinkets ---------- */
// arc = how far to the side it hits (1 = only straight ahead, 0 = half a circle)
export const FISTS = { name: "Fists", kind: "fists", dmg: 8, reach: 1.25, rate: 1, arc: .4, knock: 6 };
export const GEAR = {};
const gear = (id, name, slot, mat, more) => { GEAR[id] = { id, name, slot, mat, ...more }; item(id, name, "gear", MATERIALS[mat].color, "gear"); };
const weapon = (id, name, mat, kind, dmg, reach, rate, arc, knock, text, more) => gear(id, name, "weapon", mat, { kind, dmg, reach, rate, arc, knock, text, ...more });
weapon("club", "Wooden Club", "wood", "club", 13, 1.4, .95, .3, 9, "Better than your fists");
weapon("slingshot", "Slingshot", "wood", "bow", 9, 6, .9, 1, 3, "Shoots from a distance", { ranged: "pebble" });
weapon("spear", "Stone Spear", "stone", "spear", 19, 2.3, 1, .85, 5, "Reaches far");
weapon("axe", "Stone Axe", "stone", "axe", 30, 1.5, .75, .4, 8, "Slow and strong");
weapon("paddle", "Broken Paddle", "stone", "hammer", 17, 1.7, .85, -.1, 16, "Slaps monsters into the sea");
weapon("cutlass", "Iron Cutlass", "iron", "sword", 32, 1.6, 1.35, .15, 5, "Fast");
weapon("pan", "Frying Pan", "iron", "club", 38, 1.4, .95, .2, 14, "Bonk. Sends shots back", { returns: 1 });
weapon("bow", "Bow", "iron", "bow", 30, 7, .9, 1, 4, "Strong arrows", { ranged: "arrow" });
weapon("goldHammer", "Golden Hammer", "gold", "hammer", 78, 1.6, .6, -.2, 16, "Hits everything around the front");
weapon("swordfish", "Swordfish", "gold", "spear", 50, 2.3, 1.25, .8, 6, "It is a fish. It is a sword.");
weapon("blunderbuss", "Blunderbuss", "gold", "bow", 24, 4.5, .6, 1, 7, "Five shots at once", { ranged: "pebble", pellets: 5 });
weapon("crystalBlade", "Crystal Blade", "crystal", "sword", 78, 1.75, 1.4, .1, 6, "Cuts through groups");
weapon("iceStaff", "Ice Staff", "crystal", "bow", 58, 7, .95, 1, 3, "Shots slow monsters", { ranged: "ice", chills: 1 });
weapon("anchor", "Ship's Anchor", "crystal", "hammer", 150, 1.8, .55, -.3, 20, "Heavy. Very heavy.");
weapon("starSaber", "Star Saber", "star", "sword", 135, 1.9, 1.5, 0, 7, "The fastest blade");
weapon("trident", "Thunder Trident", "star", "spear", 120, 2.6, 1.2, .75, 8, "Lightning jumps to more monsters", { shocks: 1 });
weapon("rocket", "Rocket Launcher", "star", "bow", 150, 8, .6, 1, 8, "Yes, really", { ranged: "rocket", splash: 1.6 });
const SETS = { wood: ["Barrel", .18], stone: ["Turtle", .28], iron: ["Iron", .4], gold: ["Captain's", .52], crystal: ["Crystal", .63], star: ["Star", .74] };
const PARTS = { helmet: ["Helmet", .3], chest: ["Armor", .5], boots: ["Boots", .2] };
for (const [m, [set, guard]] of Object.entries(SETS)) for (const [slot, [part, share]] of Object.entries(PARTS)) gear(`${slot}.${m}`, `${set} ${part}`, slot, m, { kind: slot, guard: guard * share });
// Trinkets: wear one at a time. gives = [stat, how, value]
const trinket = (id, name, mat, text, gives) => gear(id, name, "trinket", mat, { kind: "trinket", text, gives });
trinket("snorkel", "Snorkel", "slime", "Swim 9 seconds longer", [["breath", "add", 9]]);
trinket("flippers", "Flippers", "slime", "Swim twice as fast", [["swim", "mul", 2]]);
trinket("runningShoes", "Running Shoes", "stone", "Walk 15% faster", [["speed", "mul", 1.15]]);
trinket("spikeShell", "Spiky Shell", "iron", "Attackers take 15 damage", [["thorns", "add", 15]]);
trinket("luckyCoin", "Lucky Coin", "gold", "20% more loot", [["luck", "add", .2]]);
trinket("angryMask", "Angry Mask", "gold", "+20% damage", [["dmg", "mul", 1.2]]);
trinket("heartNecklace", "Heart Necklace", "crystal", "+50 maximum health", [["max", "add", 50]]);
trinket("vampireTooth", "Vampire Tooth", "crystal", "Every kill heals 2", [["killHeal", "add", 2]]);
trinket("starCompass", "Star Compass", "star", "+15% of nearly everything", [["dmg", "mul", 1.15], ["speed", "mul", 1.15], ["rate", "mul", 1.15], ["armor", "mul", .85]]);

/* ---------- The merchant ---------- */
// After every third night he ties his boat to your raft. You cannot make these things yourself.
special("goldenCoconut", "Golden Coconut", "+15 maximum health for the rest of this game, and you feel great", "#e9b52f", {});
special("treasureMap", "Treasure Map", "X marks the spot: a big pile of materials", "#e0c98a", {});
special("oldDrawing", "Rolled-up Drawing", "A blueprint you do not have yet. Which one is a surprise", "#d8c8a0", {});
special("jollyRoger", "Jolly Roger", "Monsters run away from your flag for 6 seconds", "#26262c", {});
special("messageBottle", "Message in a Bottle", "Someone answers: a friendly shark clears the deck", "#7fc8a0", {});
block("palmTree", "Potted Palm", "Two coconuts every morning, and some shade", 160, "#4f9a3e", { solid: 1, gives: "coconut", many: 2 });
block("beehive", "Beehive", "Angry bees sting what comes close. Honey every morning", 180, "#e0a83a", { solid: 1, turret: 1, range: 2.4, rate: .8, dmg: 7, around: 1, gives: "honey" });
weapon("hookHand", "Hook Hand", "iron", "spear", 44, 2.6, 1.2, .7, -8, "Pulls monsters towards you");
gear("woodenLeg", "Wooden Leg", "boots", "wood", { kind: "boots", guard: .06, text: "Walk 12% faster. Do not ask why", gives: [["speed", "mul", 1.12]] });
trinket("shoulderParrot", "Shoulder Parrot", "gold", "Pecks the nearest monster by itself", [["parrot", "add", 1]]);
trinket("eyePatch", "Eye Patch", "stone", "14% chance to hit for double damage", [["crit", "add", .14]]);
// id: [price in coins, how many you get, how often he has it, from which night]
export const WARES = {
  goldenCoconut: [12, 1, 2, 3], treasureMap: [8, 1, 2, 3], oldDrawing: [30, 1, 1, 6], jollyRoger: [6, 2, 2, 3], messageBottle: [9, 1, 2, 3], palmTree: [14, 1, 1, 3], beehive: [20, 1, 2, 3],
  hookHand: [22, 1, 1, 3], woodenLeg: [16, 1, 1, 3], shoulderParrot: [26, 1, 1, 3], eyePatch: [20, 1, 1, 3], carrotSeed: [5, 4, 2, 3], pumpkinSeed: [8, 3, 2, 9],
};
export const MATERIAL_COST = { hookHand: { iron: 4 }, woodenLeg: { wood: 6 }, palmTree: { wood: 5 }, beehive: { wood: 4, slime: 2 } }; // for repairing and upgrading what you bought

/* ---------- Recipes ---------- */
// need: ["hand"] or [station, level]. The table level decides what you can make, so new things come in small steps.
export const RECIPES = {};
const make = (out, n, cost, at = "hand", lvl = 1) => { RECIPES[out] = { id: out, out, n, cost, need: [at, lvl] }; };
make("club", 1, { wood: 3 }); make("wallWood", 3, { wood: 2 }); make("table", 1, { wood: 4 }); make("plank", 2, { wood: 1 }); make("campfire", 1, { wood: 3 });
make("rod", 1, { wood: 3 }); make("rug", 1, { wood: 2 }, "table"); make("flowers", 1, { wood: 2 }, "table"); make("shelf", 1, { wood: 4 }, "table"); make("hammer", 1, { wood: 3 }, "table");
make("slingshot", 1, { wood: 4 }, "table"); make("door", 1, { wood: 2 }, "table"); make("spikes", 2, { wood: 2 }, "table"); make("scarecrow", 1, { wood: 4 }, "table");
make("planter", 1, { wood: 3 }, "table"); make("net", 1, { wood: 4 }, "table"); make("hammock", 1, { wood: 4 }, "table");
make("bandage", 2, { slime: 1 }, "table"); make("glueBomb", 2, { slime: 1, wood: 1 }, "table"); make("slimePuddle", 2, { slime: 2 }, "table"); make("banana", 2, { fish: 1 }, "table"); make("snorkel", 1, { slime: 3, wood: 1 }, "table"); make("flippers", 1, { slime: 4 }, "table");
for (const slot in PARTS) make(`${slot}.wood`, 1, { wood: { helmet: 3, chest: 4, boots: 2 }[slot] }, "table");
const T2 = ["table", 2], T3 = ["table", 3], T4 = ["table", 4], T5 = ["table", 5];
make("wallStone", 3, { stone: 2 }, ...T2); make("spear", 1, { stone: 3, wood: 1 }, ...T2); make("axe", 1, { stone: 4, wood: 1 }, ...T2); make("paddle", 1, { stone: 2, wood: 3 }, ...T2);
make("coconutGun", 1, { stone: 2, wood: 3 }, ...T2); make("mousetrap", 1, { stone: 2, wood: 2 }, ...T2); make("glove", 1, { wood: 4, stone: 2 }, ...T2); make("coop", 1, { stone: 1, wood: 4 }, ...T2); make("duck", 1, { stone: 1, slime: 4 }, ...T2);
make("bomb", 2, { stone: 1, slime: 1 }, ...T2); make("fireBottle", 2, { slime: 1, wood: 1 }, ...T2); make("smoke", 2, { stone: 1, wood: 1 }, ...T2); make("runningShoes", 1, { stone: 3, slime: 2 }, ...T2);
make("wallIron", 3, { iron: 3 }, ...T3); make("cutlass", 1, { iron: 4 }, ...T3); make("pan", 1, { iron: 4, wood: 1 }, ...T3); make("bow", 1, { iron: 2, wood: 4 }, ...T3);
make("cannon", 1, { iron: 5, wood: 2 }, ...T3); make("barrel", 2, { iron: 1, wood: 2 }, ...T3); make("fishSlapper", 1, { iron: 3, fish: 2 }, ...T3); make("lantern", 1, { iron: 1, wood: 1 }, ...T3); make("repairCrab", 1, { iron: 3, stone: 2 }, ...T3);
make("iceBall", 2, { iron: 1, slime: 1 }, ...T3); make("soda", 2, { slime: 1, coconut: 1 }, ...T3); make("conch", 1, { stone: 3 }, ...T3); make("pearlHome", 2, { stone: 1, slime: 1 }, ...T3); make("spikeShell", 1, { iron: 3, stone: 3 }, ...T3);
make("goldHammer", 1, { gold: 5, wood: 2 }, ...T4); make("swordfish", 1, { gold: 4, fish: 3 }, ...T4); make("blunderbuss", 1, { gold: 4, iron: 3 }, ...T4);
make("eelTank", 1, { gold: 2, iron: 4, fish: 2 }, ...T4); make("bubbler", 1, { gold: 2, slime: 4 }, ...T4); make("sprinkler", 1, { gold: 1, iron: 3, chili: 1 }, ...T4);
make("bubbleShield", 2, { gold: 1, slime: 2 }, ...T4); make("gullWhistle", 1, { gold: 1, fish: 1 }, ...T4); make("cookie", 1, { gold: 1, egg: 1 }, ...T4); make("luckyCoin", 1, { gold: 5 }, ...T4); make("angryMask", 1, { gold: 4, wood: 4 }, ...T4);
make("wallGold", 3, { gold: 3 }, ...T4); make("doorGold", 1, { gold: 2, wood: 1 }, ...T4); make("spikesGold", 2, { gold: 2 }, ...T4);
make("wallCrystal", 3, { crystal: 3 }, ...T5); make("crystalBlade", 1, { crystal: 5 }, ...T5); make("iceStaff", 1, { crystal: 4, gold: 2 }, ...T5); make("anchor", 1, { crystal: 4, iron: 6 }, ...T5);
make("firework", 2, { crystal: 1, wood: 2 }, ...T5); make("medusa", 1, { crystal: 1, stone: 3 }, ...T5); make("heartNecklace", 1, { crystal: 4 }, ...T5); make("vampireTooth", 1, { crystal: 4 }, ...T5);
make("starSaber", 1, { star: 5 }, ...T5); make("trident", 1, { star: 5, gold: 3 }, ...T5); make("rocket", 1, { star: 5, iron: 5 }, ...T5); make("starCompass", 1, { star: 6 }, ...T5);
for (const [m, lvl] of [["stone", 2], ["iron", 3], ["gold", 4], ["crystal", 5], ["star", 5]]) for (const slot in PARTS) make(`${slot}.${m}`, 1, { [m]: { helmet: 3, chest: 5, boots: 2 }[slot] }, "table", lvl);
make("grilledFish", 1, { fish: 1 }, "campfire"); make("bakedPotato", 1, { potato: 1 }, "campfire"); make("omelette", 1, { egg: 2 }, "campfire"); make("carrotCake", 1, { carrot: 2, egg: 1 }, "campfire", 2); make("tomatoSoup", 1, { tomato: 2 }, "campfire", 2);
make("chiliStew", 1, { chili: 1, fish: 1, tomato: 1 }, "campfire", 3); make("pumpkinPie", 1, { pumpkin: 1, egg: 1 }, "campfire", 3);
export const kindOf = (id) => ITEMS[id].kind === "gear" ? GEAR[id].slot === "weapon" ? "weapons" : "armor" : ["special", "tool"].includes(ITEMS[id].kind) ? "specials" : ITEMS[id].kind === "food" ? "food" : "blocks";

/* ---------- Small goals for new players, one at a time ---------- */
export const GOALS = [
  ["wood", "Walk over the wood to pick it up"], ["club", "Open your bag and make a Wooden Club"], ["night1", "Survive the night"],
  ["table", "Make a Crafting Table and put it down"], ["walls", "Build 3 Wooden Walls"], ["open", "Look at the table and open it"],
  ["trap", "Make something that hurts monsters"], ["stone", "Find Stone (from night 3)"], ["table2", "Upgrade your Crafting Table"], ["night3", "Beat the first boss (night 3)"],
];

/* ---------- Monsters ---------- */
const mob = (name, night, hp, dmg, speed, size, color, loot, more = {}) => ({ name, night, hp, dmg, speed, size, color, loot, xp: Math.ceil(Math.min(hp / 12, 20 + hp / 24)), ...more });
export const MONSTERS = {
  crab: mob("Crab", 1, 20, 5, 1.6, .8, "#c2452d", ["wood", "fish"]),
  zombie: mob("Drowned Zombie", 1, 26, 6, 1.15, .9, "#6f8f62", ["wood"]),
  slug: mob("Sea Slug", 2, 38, 6, .7, .85, "#6cc24a", ["slime"]),
  rat: mob("Ship Rat", 2, 9, 3, 2.3, .55, "#8b7462", ["wood"], { swarm: 3 }),
  gull: mob("Gull", 2, 13, 4, 2.7, .7, "#e9e9e4", ["wood", "fish"], { fly: 1 }),
  jelly: mob("Jellyfish", 3, 26, 5, 1, .8, "#b77fd0", ["slime"], { split: 1 }),
  skeleton: mob("Skeleton", 3, 24, 5, 1.3, .9, "#dcd4bb", ["stone"], { ranged: { keep: 4.5, cd: 3.6, speed: 4.2 } }),
  turtle: mob("Snapping Turtle", 4, 60, 8, .75, 1.05, "#5c7a45", ["stone"]),
  frog: mob("Swamp Frog", 4, 30, 7, 1.5, .8, "#5fae3c", ["slime"], { hop: 1 }),
  puffer: mob("Pufferfish", 5, 24, 16, 1.7, .8, "#d9b34a", ["fish"], { explode: 1.7 }),
  fishman: mob("Fishman", 5, 40, 9, 1.45, 1, "#3f8f82", ["fish", "iron"], { charge: 1 }),
  lobster: mob("Lobster Knight", 6, 85, 11, 1, 1.05, "#b8323a", ["iron"]),
  pelican: mob("Bomber Pelican", 6, 36, 9, 1.6, .95, "#f0ddc8", ["fish", "stone"], { fly: 1, ranged: { keep: 4, cd: 3.2, speed: 3.6, shot: "egg" } }),
  pirate: mob("Drowned Pirate", 7, 62, 11, 1.4, 1, "#7a4b52", ["iron"]),
  squid: mob("Squid", 7, 42, 8, 1.2, .95, "#c96a45", ["slime"], { ranged: { keep: 5, cd: 3.4, speed: 4 } }),
  starfish: mob("Spinning Starfish", 8, 50, 11, 2.1, .9, "#e8873a", ["gold", "stone"], { zigzag: 1 }),
  eel: mob("Moray Eel", 8, 46, 10, 2.5, .95, "#7f8a3c", ["fish", "gold"], { zigzag: 1 }),
  seahorse: mob("Seahorse Rider", 9, 78, 13, 1.7, 1.05, "#e0a23a", ["gold"], { charge: 1 }),
  ghost: mob("Sea Ghost", 9, 45, 9, 1.35, .95, "#bfe6e8", ["gold"], { ghost: 1, fly: 1 }),
  mimic: mob("Barrel Mimic", 10, 95, 22, 1.5, .95, "#8a5a33", ["wood", "gold"], { explode: 1.9 }),
  hermit: mob("Hermit Crab", 10, 130, 12, 1, 1.15, "#c9774a", ["stone", "gold"]),
  siren: mob("Siren", 11, 80, 12, 1.2, 1, "#4bb3a5", ["crystal"], { ranged: { keep: 5.5, cd: 2.8, speed: 5, shot: "note" } }),
  penguin: mob("Mad Penguin", 11, 70, 14, 1.9, .85, "#2c3542", ["fish", "crystal"], { charge: 1 }),
  golem: mob("Reef Golem", 12, 210, 16, .75, 1.35, "#77736e", ["stone", "crystal"], { smash: 3 }),
  diver: mob("Rusted Diver", 12, 120, 17, 1.15, 1.1, "#9a6b34", ["iron", "crystal"], { ranged: { keep: 5.5, cd: 3.4, speed: 6, shot: "harpoon" } }),
  octopus: mob("Octopus", 13, 150, 15, 1.1, 1.15, "#8e4fb0", ["slime", "crystal"], { ranged: { keep: 5, cd: 3, speed: 4.4, fan: 3 } }),
  angler: mob("Anglerfish", 14, 150, 20, 1.7, 1.2, "#2f3f4f", ["star"], { charge: 1 }),
  shark: mob("Walking Shark", 15, 190, 24, 1.6, 1.25, "#5f7688", ["star", "fish"], { charge: 1, smash: 2 }),
  witch: mob("Sea Witch", 16, 130, 16, 1.1, 1, "#5b3a86", ["star", "crystal"], { ranged: { keep: 5.5, cd: 3, speed: 4.6, shot: "magic" }, healer: 1 }),
  robot: mob("Rusty Robot", 17, 280, 24, 1, 1.25, "#7d8894", ["iron", "star"], { smash: 3 }),
  // These never leave the water: they swim around the raft and shoot. boat: a little raft that brings two raiders.
  archerfish: mob("Archer Fish", 3, 22, 5, 1.5, .85, "#4f9ab8", ["fish", "slime"], { water: 1, ranged: { keep: 9, cd: 4, speed: 4.2, shot: "spit" } }),
  shrimp: mob("Pistol Shrimp", 8, 48, 9, 1.8, .9, "#e8703a", ["iron", "fish"], { water: 1, ranged: { keep: 10, cd: 4.4, speed: 6.5, shot: "spit", fan: 2 } }),
  mortarClam: mob("Mortar Clam", 13, 130, 15, .9, 1.15, "#8f6fb0", ["crystal", "stone"], { water: 1, ranged: { keep: 11, cd: 5.5, speed: 5, lob: 1 } }),
  pirateRaft: mob("Raider Raft", 99, 55, 6, 1.5, 1.7, "#8a6038", ["wood"], { boat: 1 }),
  // Every third night one of these joins: see bossOf.
  kingCrab: mob("King Crab", 5, 240, 12, 1.1, 2.3, "#a92f2a", ["iron", "stone"], { boss: 1, smash: 2, look: "crab" }),
  captain: mob("The Drowned Captain", 10, 700, 18, 1.3, 2, "#3f4a6b", ["gold", "iron"], { boss: 1, charge: 1, look: "pirate" }),
  colossus: mob("Coral Colossus", 15, 1500, 28, .9, 2.6, "#c2595f", ["crystal", "gold"], { boss: 1, smash: 4, look: "golem" }),
  leviathan: mob("Leviathan", 20, 2600, 34, 1.5, 2.6, "#27465a", ["star", "crystal"], { boss: 1, charge: 1, look: "angler" }),
  kraken: mob("The Kraken", 25, 4200, 38, 1, 2.9, "#7c2f45", ["star"], { boss: 1, smash: 3, look: "octopus", ranged: { keep: 3.5, cd: 2.4, speed: 5, fan: 5 } }),
  // Only in the Campaign. guard = lives somewhere and leaves you alone until you come close.
  raider: mob("Raider", 99, 40, 8, 1.7, 1, "#8a3f2a", ["wood", "iron"], { sea: 1, look: "pirate" }),
  gunner: mob("Raider Gunner", 99, 30, 7, 1.3, .95, "#4f5a3a", ["iron"], { sea: 1, look: "pirate", ranged: { keep: 5, cd: 2.8, speed: 6 } }),
  brute: mob("Raider Brute", 99, 130, 16, 1.1, 1.35, "#5a2d2d", ["iron", "gold"], { sea: 1, look: "pirate", smash: 2 }),
  hunter: mob("Monster Hunter", 99, 70, 12, 1.8, 1, "#3a4a5a", ["gold"], { sea: 1, look: "fishman", charge: 1 }),
  icicle: mob("Ice Golem", 99, 150, 15, .9, 1.2, "#a9dff0", ["frost"], { sea: 1, look: "golem", smash: 2 }),
  cinder: mob("Cinder Crab", 99, 90, 16, 1.7, 1, "#ff6a2a", ["ember"], { sea: 1, look: "crab", charge: 1 }),
  bogling: mob("Bogling", 99, 60, 10, 1.6, .85, "#6f9a2a", ["spore"], { sea: 1, look: "frog", hop: 1 }),
  tideKing: mob("Old Pincer", 99, 380, 12, 1.2, 2.2, "#c9772f", ["stone", "wood"], { boss: 1, sea: 1, smash: 2, look: "crab" }),
  fogCaptain: mob("Captain Hollow", 99, 1100, 16, 1.4, 1.9, "#9fb4bf", ["pearl", "iron"], { boss: 1, sea: 1, charge: 1, look: "pirate" }),
  foreman: mob("The Foreman", 99, 1300, 17, 1, 2, "#a8652f", ["gearwheel", "iron"], { boss: 1, sea: 1, smash: 4, look: "robot", ranged: { keep: 3, cd: 2.6, speed: 6, fan: 3, shot: "ball" } }),
  bogMother: mob("Bog Mother", 99, 2800, 21, 1.5, 2.4, "#5f8a24", ["spore", "gold"], { boss: 1, sea: 1, hop: 1, look: "frog" }),
  frostKing: mob("The Frost King", 99, 3000, 21, 1.6, 2.4, "#cfeaf5", ["frost", "gold"], { boss: 1, sea: 1, charge: 1, look: "penguin" }),
  magmaTitan: mob("Magma Titan", 99, 5000, 23, .95, 2.7, "#d9431a", ["ember", "crystal"], { boss: 1, sea: 1, smash: 5, look: "golem", ranged: { keep: 4, cd: 3, speed: 5, fan: 5, shot: "magic" } }),
  deepOne: mob("The Deep One", 99, 9500, 24, 1.2, 3.1, "#2b2350", ["ink", "star"], { boss: 1, sea: 1, smash: 4, look: "octopus", ranged: { keep: 4, cd: 2.2, speed: 5.4, fan: 7 } }),
  forgotten: mob("The Forgotten", 99, 10000, 26, 1.7, 2.5, "#bfe6e8", ["ink", "star"], { boss: 1, sea: 1, secret: 1, fly: 1, look: "ghost", ranged: { keep: 4.5, cd: 2.4, speed: 5.5, fan: 5, shot: "magic" } }),
  duckKing: mob("The Rubber King", 30, 6500, 45, 1.4, 3, "#ffd02e", ["star", "gold"], { boss: 1, charge: 1, smash: 5 }),
};
// Night 3 brings the first boss. The first five come in an easy version, then they return stronger, and at the end all of them are hard.
const BOSSES = ["kingCrab", "captain", "colossus", "leviathan", "kraken", "duckKing"];
export const TIERS = { easy: { stars: 1, hp: .8, dmg: .8, size: .88, rest: 4.4 }, medium: { stars: 2, hp: 1.05, dmg: 1, size: 1, rest: 3.5 }, hard: { stars: 3, hp: 1.35, dmg: 1.2, size: 1.12, rest: 2.7 } };
export function bossOf(night) {
  if (night % 3) return null; const n = night / 3 - 1;
  return n < 5 ? [BOSSES[n], "easy"] : n < 11 ? [BOSSES[(n - 5) % 6], "medium"] : [BOSSES[(n - 11) % 6], "hard"];
}
export const bossHealth = (type, night) => 190 * (night / 3) ** 1.7 * ({ kingCrab: .95, captain: .95, colossus: 1.15, kraken: 1.15, duckKing: 1.2 }[type] || 1) * lateGrowth(night);
// What each boss can do, in this order. slam: a big hit around it. ring, fan: shots. rain: things fall from the sky. dash: a straight line. call: brings two helpers.
export const MOVES = {
  crab: ["slam", "call", "dash"], pirate: ["dash", "fan", "rain"], golem: ["slam", "rain", "ring"], angler: ["dash", "ring", "call"], octopus: ["fan", "slam", "ring", "rain"], robot: ["fan", "slam", "rain", "dash"],
  frog: ["slam", "rain", "call"], penguin: ["dash", "fan", "slam"], ghost: ["ring", "dash", "rain", "fan"], duckKing: ["slam", "ring", "call", "dash"],
};
export const VARIANTS = {
  normal: { name: "", hp: 1, dmg: 1, speed: 1, size: 1, loot: 1, odds: 60, night: 1 },
  small: { name: "Small", hp: .55, dmg: .7, speed: 1.4, size: .68, loot: 1, odds: 12, night: 2 },
  large: { name: "Large", hp: 2.2, dmg: 1.4, speed: .75, size: 1.35, loot: 2, odds: 9, night: 3 },
  golden: { name: "Golden", hp: 1.8, dmg: 1, speed: 1.35, size: 1, loot: 6, odds: 2, night: 3, tint: "#f0bb30" },
  swift: { name: "Swift", hp: .9, dmg: 1, speed: 1.6, size: .9, loot: 1, odds: 8, night: 5, tint: "#6fb7d6" },
  armored: { name: "Armored", hp: 2, dmg: 1.1, speed: .85, size: 1.08, loot: 2, odds: 8, night: 6, tint: "#70777f" },
  enraged: { name: "Enraged", hp: 1.2, dmg: 1.7, speed: 1.25, size: 1.08, loot: 2, odds: 6, night: 8, tint: "#b01e1e" },
  ancient: { name: "Ancient", hp: 3.4, dmg: 1.9, speed: .9, size: 1.3, loot: 4, odds: 4, night: 11, tint: "#4a3a6b" },
};

/* ---------- Level-up upgrades ---------- */
// add: added per pick, mul: multiplied per pick. max = how often you can take it.
export const UPGRADES = {};
const up = (id, icon, name, text, stat, how, value, max = 5, rare = 0) => { UPGRADES[id] = { id, icon, name, text, stat, how, value, max, rare }; };
up("strength", "club", "Strength", "+15% damage", "dmg", "mul", 1.15, 99);
up("quick", "cutlass", "Quick Hands", "+12% attack speed", "rate", "mul", 1.12, 8);
up("reach", "spear", "Long Reach", "+10% reach", "reach", "mul", 1.1, 4);
up("boots", "boots.stone", "Light Feet", "+8% walking speed", "speed", "mul", 1.08);
up("health", "heartNecklace", "Tough", "+20 maximum health", "max", "add", 20, 99);
up("guard", "chest.stone", "Thick Skin", "Take 8% less damage", "armor", "mul", .92, 8);
up("luck", "luckyCoin", "Scavenger", "+10% chance of extra loot", "luck", "add", .1, 5);
up("learner", "firework", "Fast Learner", "+12% experience", "xp", "mul", 1.12, 4);
up("crit", "swordfish", "Sharp Eye", "+8% chance to hit for double damage", "crit", "add", .08, 6);
up("critDmg", "axe", "Weak Spot", "Double hits do 50% more", "critDmg", "add", .5, 4);
up("knock", "paddle", "Heavy Hits", "+25% knockback", "knock", "mul", 1.25, 4);
up("wide", "goldHammer", "Wide Swings", "Hit monsters further to the side", "wide", "add", .2, 3);
up("fists", "glove", "Iron Fists", "Fists do 60% more damage", "fists", "mul", 1.6, 5);
up("firstHit", "banana", "First Strike", "+40% damage to unhurt monsters", "firstHit", "add", .4, 3);
up("lastStand", "angryMask", "Last Stand", "+40% damage below 30 health", "lastStand", "add", .4, 3);
up("fresh", "coconut", "Feeling Good", "+20% damage above 90% health", "fresh", "add", .2, 4);
up("rage", "soda", "Rampage", "A kill makes you hit 20% faster for 3 seconds", "rage", "add", .2, 3);
up("dodge", "boots.iron", "Sidestep", "+5% chance to avoid a hit", "dodge", "add", .05, 5);
up("thorns", "spikeShell", "Thorns", "Attackers take 6 damage", "thorns", "add", 6, 6);
up("bouncy", "duck", "Bouncy", "When you are hit, monsters fly back", "bouncy", "add", 4, 3);
up("slippery", "slimePuddle", "Slippery", "Run 40% faster just after a hit", "slippery", "add", .4, 2);
up("escape", "runningShoes", "Panic", "Run 25% faster below 30 health", "escape", "add", .25, 3);
up("recover", "bandage", "Deep Sleep", "You recover up to 10 more health", "safeHp", "add", 10, 6);
up("recoverFast", "hammock", "Quick Rest", "Recovering starts 3 seconds sooner", "safeTime", "add", -3, 3);
up("cook", "tomatoSoup", "Good Cook", "Food heals 20% more", "food", "mul", 1.2, 5);
up("stomach", "pumpkinPie", "Iron Stomach", "Eating protects you for 2 seconds", "stomach", "add", 2, 2);
up("buffs", "chili", "Slow Digestion", "Food bonuses last 30% longer", "buffTime", "mul", 1.3, 4);
up("polish", "helmet.iron", "Polished Armor", "Armor works 10% better", "polish", "mul", 1.1, 4);
up("swim", "flippers", "Fins", "Swim 30% faster", "swim", "mul", 1.3, 3);
up("breath", "snorkel", "Deep Breath", "Swim 3 seconds longer", "breath", "add", 3, 4);
up("gadgets", "bomb", "Bomb Expert", "Special items do 30% more damage", "gadget", "mul", 1.3, 5);
up("bigBoom", "barrel", "Bigger Boom", "Explosions are 20% wider", "boom", "mul", 1.2, 3);
up("pockets", "smoke", "Big Pockets", "25% chance to keep a special item you use", "pockets", "add", .25, 2);
up("archer", "bow", "Archer", "+20% damage with shooting weapons", "bow", "mul", 1.2, 6);
up("quiver", "slingshot", "Fast Reload", "Shooting weapons are 15% faster", "bowRate", "mul", 1.15, 4);
up("masonry", "wallStone", "Mason", "New blocks have 20% more health", "blockHp", "mul", 1.2, 5);
up("turrets", "coconutGun", "Engineer", "Machines do 20% more damage", "turret", "mul", 1.2, 6);
up("oil", "cannon", "Oil Can", "Machines are 12% faster", "turretRate", "mul", 1.12, 5);
up("scope", "eelTank", "Spyglass", "Machines see 12% further", "turretRange", "mul", 1.12, 3);
up("traps", "spikes", "Trapper", "Traps do 25% more damage", "trap", "mul", 1.25, 6);
up("spring", "mousetrap", "Fresh Springs", "Traps are ready 20% sooner", "trapRate", "mul", 1.2, 4);
up("sharpWalls", "wallIron", "Splinters", "Monsters that bite your walls take 5 damage", "wallThorns", "add", 5, 5);
up("handyman", "repairCrab", "Handyman", "Every morning your blocks get 25% back", "morningFix", "add", .25, 3);
up("farmer", "planter", "Green Fingers", "+1 from harvests, nets and coops", "harvest", "add", 1, 3);
up("driftwood", "wood", "Driftwood", "Find 2 wood every morning", "driftwood", "add", 2, 4);
up("seeds", "carrotSeed", "Seed Collector", "Monsters drop seeds more often", "seeds", "mul", 1.6, 3);
up("hunter", "helmet.gold", "Boss Hunter", "+30% damage to bosses", "boss", "mul", 1.3, 4);
up("treasure", "gold", "Treasure Hunter", "Bosses drop 4 more things", "bossLoot", "add", 4, 3);
up("stink", "fish", "Fish Breath", "Monsters close to you lose 4 health every second", "stink", "add", 4, 5);
up("burp", "soda", "Loud Burp", "Eating blows monsters away from you", "burp", "add", 7, 3);
up("chicken", "coop", "Lost Chicken", "A chicken moves in with you: an egg every morning", "chicken", "add", 1, 3);
up("coinNose", "coin", "Nose for Money", "Monsters drop 40% more coins", "coins", "mul", 1.4, 4);
up("belly", "flippers", "Belly Flop", "Jumping into the water hurts everything around you", "belly", "add", 25, 4);
up("snack", "grilledFish", "Mid-fight Snack", "6% of your kills drop a grilled fish. Do not ask how", "snack", "add", .06, 3);
up("bigFeet", "boots.wood", "Big Feet", "Monsters you walk into are pushed aside", "shove", "add", 5, 3);
// Rare
up("splash", "goldHammer", "Shockwave", "Your hits also hurt monsters nearby for 25%", "splash", "add", .25, 4, 1);
up("burn", "fireBottle", "Fire Fists", "Your hits burn for 40% extra damage", "burn", "add", .4, 4, 1);
up("frost", "iceBall", "Cold Touch", "Your hits slow monsters", "frost", "add", 1, 1, 1);
up("shock", "trident", "Static", "Every sixth hit zaps 3 monsters", "shock", "add", 1, 3, 1);
up("double", "pan", "Double Trouble", "12% chance to hit twice", "double", "add", .12, 3, 1);
up("arrows", "blunderbuss", "Split Shot", "Shooting weapons fire 1 more shot", "arrows", "add", 1, 3, 1);
up("pierce", "rocket", "Straight Through", "Your shots fly through 1 more monster", "pierce", "add", 1, 3, 1);
up("finisher", "crystalBlade", "Finisher", "Monsters below 12% health die at once", "finish", "add", .12, 2, 1);
up("thrifty", "crystal", "Thrifty", "15% chance to craft for free", "thrift", "add", .15, 3, 1);
up("vampire", "vampireTooth", "Vampire", "Every kill heals 1", "killHeal", "add", 1, 3, 1);
up("bubble", "bubbleShield", "Morning Bubble", "The first hit of every night does nothing", "bubble", "add", 1, 2, 1);
up("aura", "iceStaff", "Cold Shoulder", "Monsters near you are 15% slower", "aura", "add", .15, 2, 1);
up("revive", "pearlHome", "Second Chance", "Survive one deadly hit", "revive", "add", 1, 2, 1);
export const BASE_STATS = {
  dmg: 1, rate: 1, reach: 1, speed: 4, max: 100, armor: 1, magnet: 1.3, luck: 0, xp: 1, crit: .04, critDmg: 2, knock: 1, wide: 0, fists: 1, firstHit: 0, lastStand: 0, fresh: 0, rage: 0,
  regen: 0, dodge: 0, thorns: 0, bouncy: 0, slippery: 0, escape: 0, safeHp: RULES.safeHp, safeTime: RULES.safeTime, food: 1, stomach: 0, buffTime: 1, polish: 1, swim: 1, breath: RULES.breath, gadget: 1, boom: 1, pockets: 0,
  bow: 1, bowRate: 1, blockHp: 1, turret: 1, turretRate: 1, turretRange: 1, trap: 1, trapRate: 1, wallThorns: 0, morningFix: 0, harvest: 0, driftwood: 0, seeds: 1, boss: 1, bossLoot: 0,
  stink: 0, burp: 0, chicken: 0, coins: 1, belly: 0, snack: 0, shove: 0, parrot: 0,
  splash: 0, burn: 0, frost: 0, shock: 0, double: 0, arrows: 1, pierce: 0, finish: 0, thrift: 0, killHeal: 0, bubble: 0, aura: 0, revive: 0,
};

/* ---------- Blueprints: only for players who found the drawing ---------- */
// Filled by blueprints.js. from: how to get it, shown in the collection.
export const BLUEPRINTS = {};
export const define = { item, block, weapon, gear, trinket, special, make };
