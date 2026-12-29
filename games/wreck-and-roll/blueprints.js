// Blueprint items: rare drawings that stay on your account. In a new game you still need the materials.
// They work in Endless and the Campaign. In 1 against 1 everybody starts equal, so there they are switched off.
import { BLUEPRINTS, ITEMS, define } from "./data.js";

const { block, weapon, gear, trinket, special, make } = define;
export const RARITY = {
  rare: ["Rare", "#4aa3e8"], epic: ["Epic", "#a45ee0"], legendary: ["Legendary", "#f0a72e"], mythic: ["Mythic", "#ff5a4a"], secret: ["Secret", "#2fd6b0"],
};
// from: ["night", n] Endless night survived, ["boss", id] beaten, ["chest", place] Campaign, ["achievement", id], ["event", text], ["quest", text]
const add = (id, rarity, from, n, cost, lvl) => { make(id, n, cost, "table", lvl); ITEMS[id].blueprint = rarity; BLUEPRINTS[id] = { id, rarity, from }; };

/* Weapons */
weapon("harpoonZap", "Electric Harpoon", "gold", "spear", 74, 2.7, 1.1, .75, 7, "Every hit jumps to three more monsters", { shocks: 1 });
add("harpoonZap", "legendary", ["boss", "leviathan"], 1, { gold: 5, iron: 6 }, 4);
weapon("emberBlade", "Ember Blade", "iron", "sword", 40, 1.7, 1.3, .1, 5, "Sets everything it touches on fire", { burns: .6 });
add("emberBlade", "epic", ["chest", "forge"], 1, { iron: 6, slime: 4 }, 3);
weapon("leech", "Leech Cutlass", "iron", "sword", 30, 1.6, 1.4, .15, 4, "Every hit heals you a little", { leech: 1 });
add("leech", "epic", ["chest", "drownedChapel"], 1, { iron: 5, slime: 5 }, 3);
weapon("stormBow", "Storm Bow", "crystal", "bow", 34, 8, 1, 1, 3, "Three arrows of lightning at once", { ranged: "arrow", pellets: 3, shocks: 1 });
add("stormBow", "legendary", ["night", 25], 1, { crystal: 5, wood: 6 }, 5);
weapon("whirlHammer", "Whirlpool Hammer", "gold", "hammer", 60, 2, .7, -1, -9, "Hits all around you and pulls monsters in", {});
add("whirlHammer", "epic", ["night", 15], 1, { gold: 5, stone: 6 }, 4);
weapon("handCannon", "Hand Cannon", "iron", "bow", 52, 6, .55, 1, 9, "A cannon. In your hand.", { ranged: "ball", splash: 1.3 });
add("handCannon", "epic", ["chest", "powderFort"], 1, { iron: 8, wood: 3 }, 3);
weapon("laserLobster", "Laser Lobster", "star", "bow", 62, 9, 2.6, 1, 1, "Do not ask what it eats", { ranged: "laser", pierces: 5 });
add("laserLobster", "mythic", ["night", 40], 1, { star: 8, crystal: 5 }, 5);
weapon("squeakyMace", "Squeaky Mace", "stone", "club", 24, 1.5, .95, .1, 8, "Every hit makes them dizzy", { stuns: .7 });
add("squeakyMace", "rare", ["boss", "tideKing"], 1, { stone: 4, slime: 3 }, 2);
weapon("abyssFork", "Fork of the Abyss", "star", "spear", 165, 2.8, 1.2, .6, 9, "The sea itself is afraid of it", { shocks: 1, leech: 1 });
add("abyssFork", "secret", ["boss", "forgotten"], 1, { star: 8, gold: 6 }, 5);

/* Armor */
gear("ghostCloak", "Ghost Cloak", "chest", "crystal", { kind: "chest", guard: .24, text: "15% of all hits go straight through you", gives: [["dodge", "add", .15]] });
add("ghostCloak", "legendary", ["chest", "ghostShip"], 1, { crystal: 5, slime: 6 }, 5);
gear("divingVest", "Old Life Vest", "chest", "wood", { kind: "chest", guard: .1, text: "Swim 12 seconds longer", gives: [["breath", "add", 12]] });
add("divingVest", "rare", ["chest", "turtleReef"], 1, { wood: 6, slime: 3 }, 1);
gear("captainHat", "Hat of Command", "helmet", "gold", { kind: "helmet", guard: .16, text: "Your machines work 25% faster", gives: [["turretRate", "mul", 1.25]] });
add("captainHat", "epic", ["boss", "captain"], 1, { gold: 5, wood: 4 }, 4);
gear("rocketBoots", "Rocket Boots", "boots", "iron", { kind: "boots", guard: .07, text: "Walk 25% faster", gives: [["speed", "mul", 1.25]] });
add("rocketBoots", "epic", ["chest", "testSite"], 1, { iron: 6, slime: 3 }, 3);
gear("turtleShell", "Shell of the Old Turtle", "chest", "star", { kind: "chest", guard: .42, text: "Attackers take 40 damage", gives: [["thorns", "add", 40]] });
add("turtleShell", "legendary", ["achievement", "wall"], 1, { star: 6, stone: 10 }, 5);

/* Trinkets */
trinket("phoenix", "Phoenix Feather", "gold", "Survive one deadly hit in every game", [["revive", "add", 1]]);
add("phoenix", "legendary", ["night", 30], 1, { gold: 8, slime: 5 }, 4);
trinket("clockwork", "Clockwork Heart", "iron", "Hit 25% faster", [["rate", "mul", 1.25]]);
add("clockwork", "epic", ["boss", "foreman"], 1, { iron: 8 }, 3);
trinket("blackPearl", "Black Pearl", "crystal", "20% chance to hit for double damage", [["crit", "add", .2]]);
add("blackPearl", "epic", ["quest", "Bring Orla what the fog took"], 1, { crystal: 4, slime: 4 }, 5);
trinket("monocle", "Miser's Monocle", "gold", "25% chance to craft for free", [["thrift", "add", .25]]);
add("monocle", "epic", ["quest", "Become a regular customer of Mara"], 1, { gold: 6 }, 4);
trinket("krakenEye", "Eye of the Kraken", "star", "Machines do 40% more damage and see further", [["turret", "mul", 1.4], ["turretRange", "mul", 1.2]]);
add("krakenEye", "mythic", ["boss", "kraken"], 1, { star: 7, slime: 10 }, 5);
trinket("cloverJar", "Jar of Luck", "slime", "35% more loot", [["luck", "add", .35]]);
add("cloverJar", "rare", ["event", "A chest that washed ashore"], 1, { slime: 6, stone: 2 }, 2);
trinket("mossHeart", "Moss Heart", "stone", "Slowly heals you all the time", [["regen", "add", 1.2]]);
add("mossHeart", "epic", ["boss", "bogMother"], 1, { stone: 8, slime: 8 }, 2);

/* Machines, walls and traps */
block("tesla", "Storm Coil", "Lightning for six monsters at once", 320, "#8fd0ff", { solid: 1, turret: 1, range: 5.5, rate: 1.9, dmg: 34, chain: 6, light: 1 });
add("tesla", "legendary", ["night", 20], 1, { gold: 4, iron: 6 }, 4);
block("repairDrone", "Repair Drone", "Flies over your raft and fixes every block", 160, "#ffd24a", { fixes: 30 });
add("repairDrone", "legendary", ["chest", "droneHangar"], 1, { gold: 3, iron: 6 }, 4);
block("barrier", "Energy Barrier", "A wall that repairs itself", 1500, "#6fe6ff", { solid: 1, wall: 1, selfFix: .05, light: 1 });
add("barrier", "legendary", ["chest", "frozenLab"], 2, { crystal: 3, iron: 4 }, 5);
block("repeller", "Monster Horn", "Its deep tone keeps monsters away", 240, "#c98a4a", { solid: 1, turret: 1, range: 3.6, rate: 2.4, dmg: 0, knock: 15, around: 1 });
add("repeller", "epic", ["event", "Help a ship in need"], 1, { iron: 5, wood: 6 }, 3);
block("rocketTower", "Rocket Tower", "Rockets that hit whole groups", 340, "#d9303a", { solid: 1, turret: 1, range: 8, rate: 2.2, dmg: 62, shot: "rocket", splash: 1.7 });
add("rocketTower", "mythic", ["night", 35], 1, { star: 4, iron: 6 }, 5);
block("laserTower", "Lighthouse Laser", "Burns a line of monsters from very far", 280, "#ff5a8a", { solid: 1, turret: 1, range: 9, rate: .5, dmg: 13, shot: "laser", light: 1 });
add("laserTower", "legendary", ["boss", "magmaTitan"], 1, { crystal: 4, gold: 3 }, 5);
block("vortex", "Pocket Whirlpool", "Pulls monsters in and holds them", 200, "#3a7fd0", { turret: 1, range: 3.4, rate: 1.1, dmg: 4, knock: -7, around: 1 });
add("vortex", "epic", ["chest", "sunkenGate"], 1, { iron: 4, slime: 6 }, 3);
block("frostTrap", "Frost Trap", "Freezes whoever steps on it", 160, "#a9e4f7", { trap: 3.5, dmg: 12, freezes: 2.5 });
add("frostTrap", "rare", ["boss", "frostKing"], 2, { iron: 2, slime: 2 }, 3);
block("spring", "Healing Fountain", "Stand close to it to recover", 180, "#5fd0c0", { solid: 1, heals: 3 });
add("spring", "legendary", ["quest", "Give the village its water back"], 1, { crystal: 3, stone: 8 }, 5);
block("clam", "Golden Clam", "One gold every morning", 140, "#f0d8a0", { solid: 1, gives: "gold" });
add("clam", "epic", ["chest", "clamGarden"], 1, { gold: 3, slime: 5 }, 4);
block("golem", "Stone Guardian", "Monsters attack it. It hits back.", 1600, "#8f948c", { solid: 1, lure: 1, turret: 1, range: 1.8, rate: 1.2, dmg: 26, knock: 9, around: 1 });
add("golem", "legendary", ["boss", "colossus"], 1, { stone: 16, crystal: 2 }, 5);
block("moonLamp", "Moon Lamp", "Great light. You hit 20% harder near it", 120, "#dfe8ff", { solid: 1, light: 1, bright: 4 });
add("moonLamp", "rare", ["event", "Lantern Night"], 1, { iron: 2, stone: 3 }, 3);
block("totem", "Totem of Wisdom", "20% more experience while it stands", 260, "#a87345", { solid: 1, wisdom: .2 });
add("totem", "epic", ["chest", "totemIsle"], 1, { wood: 12, gold: 2 }, 4);

/* Special items */
special("meteor", "Pocket Meteor", "Look up. Too late.", "#ff7a3a", { throws: 1 });
add("meteor", "mythic", ["achievement", "stargazer"], 1, { star: 2, stone: 4 }, 5);
special("hourglass", "Broken Hourglass", "Everything stands still for 6 seconds", "#e0c98a", {});
add("hourglass", "legendary", ["chest", "clockTower"], 1, { crystal: 2, gold: 1 }, 5);
special("feast", "Captain's Feast", "Fills the health of everybody on board", "#e89a5a", {});
add("feast", "rare", ["quest", "Cook for the whole market"], 1, { stone: 2, slime: 2 }, 2);
special("seaMine", "Sea Mine", "A bomb twice as big", "#4a5360", { throws: 1 });
add("seaMine", "rare", ["chest", "minefield"], 2, { iron: 3, stone: 1 }, 3);
special("ghostLantern", "Ghost Lantern", "Ghosts fight on your side for a while", "#9fe8d8", {});
add("ghostLantern", "secret", ["chest", "nightIsle"], 1, { gold: 2, slime: 2 }, 4);
special("goldenHook", "Golden Hook", "Every monster near you drops something", "#ffd24a", {});
add("goldenHook", "epic", ["boss", "fogCaptain"], 1, { gold: 2 }, 4);

/* For your home at sea */
block("aquarium", "Aquarium", "The fish calm you: heals 45 every morning", 120, "#4ab8d8", { solid: 1, light: 1, rest: 45 });
add("aquarium", "rare", ["achievement", "angler"], 1, { stone: 5, slime: 4 }, 2);
block("trophy", "Trophy Stand", "Shows off. +4% damage for each, up to 5", 200, "#f0b83a", { solid: 1, pride: .04 });
add("trophy", "epic", ["achievement", "bossfive"], 1, { gold: 4, wood: 4 }, 4);
block("figurehead", "Golden Mermaid", "Brings luck: 15% more loot", 220, "#ffcf5a", { solid: 1, fortune: .15 });
add("figurehead", "legendary", ["achievement", "campaign"], 1, { gold: 8, wood: 8 }, 4);
block("clockPost", "Ship's Clock", "Days last 10 seconds longer", 120, "#a8794a", { solid: 1, slows: 10 });
add("clockPost", "rare", ["achievement", "earlybird"], 1, { stone: 4, wood: 6 }, 2);

export const BLUEPRINT_IDS = Object.keys(BLUEPRINTS);
// Which drawings a player gets for something that just happened.
export const blueprintsFor = (kind, value) => BLUEPRINT_IDS.filter((id) => { const [k, v] = BLUEPRINTS[id].from; return k === kind && (k === "night" ? value >= v : v === value); });
