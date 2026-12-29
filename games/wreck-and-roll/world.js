// The world of the Campaign: seas, islands, people, quests and secrets. How the islands connect is in levels.js.
export const WORLD = 600;

// needs = the ship part that lets you in. level = how strong the monsters are.
export const ZONES = {
  tropic: { name: "Coconut Sea", x: 300, y: 505, level: 1, water: ["#0a5476", "#30a9b8"], land: ["#e8d6a0", "#7fae52"], mobs: ["crab", "zombie", "slug", "rat", "gull"], wild: { palm: 6, rock: 2, bush: 3 }, finds: { wood: 3, stone: 2, slime: 1 }, color: "#5fc0c8" },
  mist: { name: "Misty Waters", x: 115, y: 440, level: 4, needs: "fogLamp", stop: "Thick fog. You need a Fog Lamp to find your way.", water: ["#34505e", "#7d97a0"], land: ["#a9a692", "#5c7a5a"], mobs: ["zombie", "jelly", "skeleton", "ghost", "fishman"], wild: { pine: 7, rock: 2, bush: 2 }, finds: { wood: 2, pearl: 2, iron: 1, slime: 1 }, color: "#a9bcc4", fog: .75 },
  scrap: { name: "The Rust Yards", x: 485, y: 440, level: 4, needs: "motor", stop: "The current is too strong. You need a Motor.", water: ["#4a3a2a", "#8a6a45"], land: ["#a07a55", "#8a6a4a"], mobs: ["rat", "skeleton", "turtle", "lobster", "pelican"], wild: { scrapHeap: 3, deadTree: 3, rock: 2 }, finds: { gearwheel: 2, iron: 2, stone: 1, wood: 1 }, color: "#c08a55", fog: .25 },
  marsh: { name: "The Rot Marsh", x: 105, y: 250, level: 8, needs: "filter", stop: "Poisonous air! You need an Air Filter.", water: ["#26381a", "#5f7a2a"], land: ["#6a6a3a", "#4d6a2c"], mobs: ["bogling", "frog", "slug", "squid", "eel"], wild: { deadTree: 4, mushroom: 3, bush: 3 }, finds: { spore: 2, gold: 1, slime: 1, wood: 1 }, color: "#8aa83a", fog: .5 },
  ice: { name: "The Frozen Sea", x: 495, y: 250, level: 8, needs: "plow", stop: "Solid ice. You need an Ice Plow on the front.", water: ["#1f5a7a", "#9fd4e4"], land: ["#dcecf2", "#f4fbff"], mobs: ["penguin", "icicle", "gull", "seahorse", "starfish"], wild: { snowPine: 6, frostSpike: 3, rock: 1 }, finds: { frost: 2, gold: 1, iron: 1, wood: 1 }, color: "#d3eef7", snow: 1 },
  fire: { name: "The Burning Isles", x: 300, y: 285, level: 12, needs: "keel", stop: "These storms would break your raft. You need a Storm Keel.", water: ["#2a1210", "#7a2f1a"], land: ["#4a3a36", "#3a2c2a"], mobs: ["cinder", "golem", "pirate", "mimic", "hermit"], wild: { charTree: 4, emberVent: 3, rock: 2 }, finds: { ember: 2, crystal: 1, gold: 1 }, color: "#d9663a", ash: 1 },
  abyss: { name: "The Abyss", x: 300, y: 85, level: 13, flag: "lockOpen", stop: "The Great Lock is closed. Something must open it.", water: ["#05040f", "#1c1a4a"], land: ["#3a3450", "#2a2440"], mobs: ["angler", "diver", "octopus", "witch", "siren"], wild: { inkPool: 3, rock: 4 }, finds: { ink: 2, star: 2, crystal: 1 }, color: "#5a4a9a", dark: 1 },
};
const wave = (x, y) => Math.sin(x * .045 + 1) * 9 + Math.sin(y * .052 + 2) * 9;
export function zoneAt(x, y) {
  let best = "tropic", least = 1e9; const w = wave(x, y);
  for (const id in ZONES) { const z = ZONES[id], d = Math.hypot(z.x - x + w, z.y - y - w) - (id === "tropic" ? 22 : id === "fire" ? -18 : 0); if (d < least) { least = d; best = id; } }
  return best;
}

/* ---------- Ship parts ---------- */
export const PARTS = {
  telescope: { name: "Telescope", text: "Shows on the map who is waiting on an island, and what you left behind there", cost: { wood: 5, stone: 3 } },
  mast: { name: "Tall Mast", text: "A bigger sail. You sail 35% faster", cost: { wood: 10, slime: 4 } },
  motor: { name: "Motor", text: "Faster, and strong enough to reach the Rust Yards", cost: { iron: 4, stone: 6, wood: 6 } },
  fogLamp: { name: "Fog Lamp", text: "Shows the way through the Misty Waters", cost: { iron: 3, slime: 4, stone: 4 } },
  diving: { name: "Diving Helmet", text: "Walk over reefs and wrecks under water for 30 seconds", cost: { iron: 6, slime: 6 }, any: ["pearl", "gearwheel"], n: 3 },
  filter: { name: "Air Filter", text: "Clean air in the Rot Marsh", cost: { pearl: 5, iron: 6, slime: 6 } },
  plow: { name: "Ice Plow", text: "Breaks through the ice of the Frozen Sea", cost: { gearwheel: 5, iron: 8 } },
  radar: { name: "Radar", text: "Puts two islands on your map that do not want to be seen", cost: { gearwheel: 4, pearl: 4, gold: 3 } },
  keel: { name: "Storm Keel", text: "Holds your raft together in the storms of the Burning Isles", cost: { spore: 5, frost: 5, gold: 6 } },
};
// What grows and stands on the islands. The number is how wide it is: 0 means that you can walk through it.
export const WILD = { palm: .3, pine: .35, snowPine: .35, deadTree: .25, charTree: .25, rock: .5, scrapHeap: .45, frostSpike: .35, emberVent: .5, mushroom: 0, bush: 0, inkPool: 0 };
export const TALL = new Set(["palm", "pine", "snowPine", "deadTree", "charTree"]);
// How much you pick up at once of what lies around on islands. Everything else: two.
export const PILE = { wood: 3, stone: 3, slime: 3, iron: 3, gold: 3, crystal: 3, star: 3, coconut: 1 };

/* ---------- Places ---------- */
// r: size. hidden: a secret place. goal: what clears this level, when it is not simply everything that guards it.
// reef: under water, you need the Diving Helmet to walk there. wild and finds: extra things that grow or lie here. forest: so many trees of this kind.
// People: hi = what they say first, and what they say when you come back. ask = questions you can ask them.
const P = {};
const place = (id, name, x, y, r, more) => { P[id] = { id, name, x, y, r, things: [], ...more }; };
const chest = (id, x, y, more) => ({ t: "chest", id, x, y, ...more }), npc = (who, name, x, y, hi, ask, more) => ({ t: "npc", id: who, who, name, x, y, hi, ask, ...more }), stone = (id, x, y, text, more) => ({ t: "stone", id, x, y, text, ...more });
const camp = (id, x, y, guards, more) => ({ t: "camp", id, x, y, guards, ...more }), deco = (look, x, y, r = 0, turn = 0) => ({ t: "deco", look, x, y, r, turn }), beacon = (id, x, y, needs) => ({ t: "beacon", id: `beacon.${id}`, x, y, needs }), dig = (id, x, y, more) => ({ t: "dig", id, x, y, ...more });
// Something in the way that you can only remove with the right thing. Behind it lies a new place on the map.
const snag = (id, look, x, y, opens) => ({ t: "snag", id, look, x, y, opens });
export const SNAGS = {
  thorns: { name: "Wall of thorns", items: ["fireBottle"], gear: ["emberBlade"], text: "Thick, dry thorns. No blade gets through, but they would burn well.", act: "Burn it", done: "Behind the ashes lies a way to somewhere new" },
  boulder: { name: "Big boulder", items: ["bomb", "seaMine", "meteor"], gear: [], text: "Far too heavy to move. There is a draught behind it.", act: "Blow it up", done: "There was a passage behind it" },
  iceWall: { name: "Wall of old ice", items: ["fireBottle"], gear: ["emberBlade"], text: "Something is frozen in here. It would melt with enough fire.", act: "Melt it", done: "The ice falls apart, and there is a hollow behind it" },
};

// Coconut Sea
place("coco", "Coconut Island", 300, 512, 9, { wild: { palm: 5, bush: 2 }, finds: { coconut: 1 }, things: [
  camp("cocoCamp", 3.2, -3.4, ["crab", "slug", "crab"]),
  npc("survivor", "Pip", -3.4, -1.2, ["Oh! A person! I thought I was the last one.","You are back! Still floating, I see."], [["Where are we?","Coconut Island. I named it myself. There was not much else to do."],["What happened to you?","My ship sank in the big storm. I floated here on a door. It was a good door."],["Any advice?","Look around on every island, you can use everything you find. And some seas you only cross by night. Take a stick."]], { look: "survivor" })] });
place("market", "Driftwood Market", 352, 500, 7, { wild: { palm: 2 }, finds: { wood: 1 }, things: [
  npc("mara", "Mara", 0, -2, ["A new face! Everything floats to me sooner or later. Even you.","Good to see you. Buying, selling or just looking?"], [["Who are you?","Mara. I bring together people who have too much with people who have too little. And I keep a little bit."],["Are you not afraid of raiders?","They leave me alone. I sell them their hats."],["Where should I go next?","Something with big claws took Crab Crown, in the west. Nobody dares to land there now."]], { look: "mara", trades: ["tropic"], quests: ["cook", "customer", "raiders"], home: 1 }),
  npc("fisher", "Old Finn", 3.6, 2.4, ["Shh. You scare the fish.","Ah, you again. Sit down. Quietly."], [["Caught anything?","Two boots and a hat. Almost a person."],["Have you seen anything strange?","A light under the sea, west of the turtles. I did not go closer."],["What is that tower in the west?","The clock on it stopped the day the sun went strange. I liked the ticking."]], { look: "fisher", quests: ["fish"], when: "boss.tideKing" }),
  deco("stall", 0, -3.1, .9), deco("hut", 3.2, -2.6, 1.1, -.5), { t: "board", id: "bounty", x: -2.2, y: 2.4, name: "Bounty board", when: "boss.tideKing" }] });
place("crown", "Crab Crown", 262, 470, 9, { finds: { iron: 2 }, things: [
  camp("crownCamp", 0, 2, ["crab", "crab", "raider"]), { t: "altar", id: "crownAltar", x: 0, y: -3, boss: "tideKing", flag: "boss.tideKing", name: "Nest of Old Pincer" }, beacon("crown", 4.5, 2.5, "boss.tideKing"),
  chest("crownChest", -5.8, -2.6, { loot: { iron: 4, stone: 6 }, needs: "boss.tideKing" }), deco("coral", 4, -3), deco("ruin", -3, 4.5, .9)] });
// The first forest. The door is somewhere between the trees.
place("tangle", "The Green Tangle", 252, 540, 14, { forest: { palm: 46 }, wild: { bush: 12, rock: 3 }, finds: { wood: 3, slime: 2, coconut: 2 }, things: [
  { t: "gate", id: "cocoDoor", x: -5.6, y: -5.2, needs: "key:coral", name: "Old stone door", hint: "The lock has the shape of a branch of coral.", ring: 1 },
  chest("cocoVault", -6.9, -6.3, { loot: { gold: 8, crystal: 3 }, relic: "bell", secret: 1, behind: "cocoDoor" }), chest("tangleChest", 8.6, 4.4, { loot: { stone: 6, iron: 2 } }),
  stone("sign1", 3.4, -8.2, "Scratched in the rock: a FISH, and one single line."), camp("tangleCamp", 1, 2.5, ["rat", "slug", "rat"])] });
place("gullRock", "Gull Rock", 340, 545, 5, { wild: { palm: 1 }, finds: { iron: 1 }, things: [camp("gullCamp", 0, .6, ["gull", "gull", "crab"]), chest("gullChest", 2.6, -2.2, { loot: { wood: 6, slime: 4 } }), { t: "note", id: "map1", x: -2, y: 1.4, text: "\"Four big steps down from the lonely pot of flowers on Pelican Sands. X marks nothing. Just dig.\"" }] });
place("pelican", "Pelican Sands", 395, 540, 7, { wild: { palm: 2 }, finds: { slime: 1 }, things: [deco("bush", -2, -2.6), snag("pelicanThorns", "thorns", 4.4, 3, "path.duck"), camp("pelicanCamp", 0, .6, ["pelican", "gull", "gull"]), dig("dig1", -2, 2, { loot: { gold: 4 }, needs: "map1", secret: 1, relic: 0 }), npc("digger", "Shovel Sam", 3.4, -1.6, ["Do you see a shovel? I just had it. Oh. I am holding it.","Found something? No? Me neither."], [["What are you looking for?","Treasure! It is everywhere! I just never find it."],["How do I find treasure?","People hide maps on small rocks. Read everything you find."],["What do I look for?","Two crossed lines in the sand. That is where I would dig."]], { look: "digger", quests: ["maps"] })] });
place("turtleReef", "Turtle Reef", 215, 525, 7, { reef: 1, finds: { pearl: 1 }, things: [chest("turtleChest", 0, -1.5, { bp: "divingVest", loot: { slime: 6 } }), deco("coral", -3, 1), deco("coral", 3, -2), deco("coral", 1, 3.4), deco("coral", -2.4, -3.4), stone("sign2", -4, -.8, "Carved in the reef: a SHELL, and two lines.")] });
place("wreckAda", "Wreck of the Ada", 225, 560, 6, { sand: 1, finds: { wood: 3 }, things: [deco("hull", 0, 0, 1.6), chest("adaChest", 3.4, 2.6, { loot: { iron: 3, wood: 8 } }), camp("adaCamp", -2.5, 1.5, ["zombie", "zombie"])] });
place("duckPond", "A Very Small Island", 420, 575, 3.2, { hidden: 1, things: [{ t: "poke", id: "bigDuck", x: 0, y: 0, n: 7, look: "duck", name: "Rubber duck", flag: "secret.duck", secret: 1 }] });
place("raidersNest", "Raiders' Nest", 398, 482, 8, { wild: { palm: 2 }, finds: { wood: 2 }, things: [camp("nestCamp", 0, 0, ["raider", "raider", "gunner", "raider"], { flag: "nest" }), deco("tent", 3, -3, .8), chest("nestChest", -5.2, -2.6, { loot: { iron: 5, gold: 1 }, needs: "nest" })] });
place("clamGarden", "Garden of Clams", 180, 575, 5, { hidden: "radar", reef: 1, finds: { pearl: 3 }, things: [chest("clamChest", 0, 0, { bp: "clam", loot: { gold: 5 }, secret: 1 }), deco("coral", 2.4, 2), deco("coral", -2.4, -2)] });

// Misty Waters
place("lighthouse", "The Dark Lighthouse", 150, 470, 8, { things: [
  camp("lightCamp", 1, 3.4, ["fishman", "jelly", "jelly"]), { t: "machine", id: "lightMachine", x: 0, y: -1.5, cost: { pearl: 3, iron: 4 }, flag: "mistLight", name: "Broken lamp", done: "The light is back. Something in the fog screams." },
  npc("orla", "Orla", -3.4, 1, ["Careful on the stairs. There are none left.","You came back. Not everybody does, in this fog."], [["Is this your lighthouse?","I kept this light for forty years. Then he came, and it went dark."],["Who is he?","Captain Hollow. He sails in circles and does not know that he drowned."],["Do you know any old stories?","Only one. When the bell of an old friend rings, the nameless one listens."]], { look: "orla", quests: ["orla"], trades: ["mist"] }),
  beacon("light", 3.6, 1.8, "mistLight"), deco("hut", 0, -4.6, 1.1)] });
place("hollowWreck", "The Hollow Lady", 95, 480, 8, { sand: 1, finds: { wood: 2 }, things: [deco("hull", -1, -2.4, 1.6), snag("hollowRock", "boulder", 5, -2.4, "path.ghost"), { t: "altar", id: "hollowAltar", x: 2, y: 1, boss: "fogCaptain", flag: "boss.fogCaptain", needs: "mistLight", hint: "Only fog. If the lighthouse worked, you could see what is here.", name: "Captain's bell" }, chest("hollowChest", -3.6, 2, { loot: { gold: 4, pearl: 3 }, key: "key:chapel", needs: "boss.fogCaptain" })] });
place("ghostShip", "The Grey Lantern", 60, 430, 7, { hidden: 1, sand: 1, finds: { wood: 2 }, things: [deco("hull", 0, -1.5, 1.6), camp("ghostCamp", 0, 2, ["ghost", "ghost", "ghost", "skeleton"], { flag: "ghosts" }), chest("ghostChest", 3, .6, { bp: "ghostCloak", needs: "ghosts", loot: { pearl: 3 } })] });
place("whisperIsle", "Whispering Pines", 128, 412, 16, { forest: { pine: 62 }, wild: { pine: 2 }, things: [stone("sign3", 7.4, -8.2, "Between the roots: a MOON, and three lines."), camp("whisperCamp", -4, 1, ["jelly", "zombie", "fishman"]), snag("whisperThorns", "thorns", 3.4, 10.6, "path.grove"), chest("whisperChest", -11, 5.2, { loot: { iron: 4, slime: 6 } }), { t: "note", id: "map2", x: 10.4, y: 5.6, text: "\"On the island where ghosts moor, no. On the island of the pines, no. Where the sleepers bathe, left of the hot stones.\"" }] });
place("drownedChapel", "The Drowned Chapel", 175, 435, 6, { reef: 1, finds: { pearl: 2 }, things: [deco("ruin", -2, -2, .9), deco("ruin", 2.4, 1.6, .9), { t: "gate", id: "chapelDoor", x: 0, y: -.6, needs: "key:chapel", name: "Chapel door", hint: "A captain would have the key.", ring: 1 }, chest("chapelChest", 0, -2.2, { bp: "leech", loot: { gold: 4 }, secret: 1, behind: "chapelDoor" })] });
place("oldGrove", "The Old Grove", 92, 395, 12, { hidden: 1, forest: { pine: 30 }, wild: { bush: 8 }, finds: { iron: 2, gold: 1 }, things: [camp("groveCamp", 0, 0, ["skeleton", "ghost", "skeleton", "fishman"], { flag: "grove" }), chest("groveChest", 0, -7.4, { loot: { gold: 6, pearl: 4, crystal: 2 }, needs: "grove", secret: 1 })] });
place("clockTower", "The Stopped Clock", 55, 375, 7, { things: [camp("clockCamp", 1.4, 2.4, ["skeleton", "zombie", "jelly"]), { t: "machine", id: "clockMachine", x: 0, y: -1, cost: { gearwheel: 6, frost: 4, ember: 4 }, flag: "clockRuns", name: "Giant clock without hands", done: "Tick. Tock. Somewhere a door opens.", secret: 1 }, chest("clockChest", -4.4, -2.8, { bp: "hourglass", needs: "clockRuns", loot: { crystal: 4 }, secret: 1 }), deco("spire", 3.6, -2, .6), stone("clockStone", -3, 1.6, "WHEELS from the yards. COLD from the east. HEAT from the middle. Then time will move again.")] });

// The Rust Yards
place("factory", "The Silent Factory", 455, 470, 9, { finds: { gearwheel: 1 }, things: [
  camp("factoryCamp", -2, 4, ["rat", "lobster", "rat"]), { t: "machine", id: "factoryMachine", x: 0, y: 1, cost: { gearwheel: 4, iron: 4 }, flag: "factoryOn", name: "Main engine", done: "The factory wakes up. So does the boss." },
  { t: "altar", id: "foremanAltar", x: 0, y: -3.6, boss: "foreman", flag: "boss.foreman", needs: "factoryOn", hint: "A big switch. There is no power.", name: "Shift whistle" }, beacon("yards", 5, 2, "boss.foreman"),
  chest("factoryChest", -5, -1, { loot: { gold: 4, gearwheel: 3 }, needs: "boss.foreman" }), deco("pipe", 3.6, -3, .6), deco("pipe", -3.6, 3.6, .6)] });
place("bolt", "Bolt's Workshop", 510, 495, 7, { things: [npc("mechanic", "Bolt", 0, -1.4, ["If it is broken, I want it. If it works, I will break it, and then I want it.","Hold this. No, do not hold that!"], [["What do you make here?","Mostly noise. Sometimes a machine comes out."],["What happened to the factory?","The Foreman still counts the hours. Nobody told him that everybody left."],["Is there more out here?","There is a signal that no chart shows. With a radar you could find it."]], { look: "mechanic", trades: ["scrap"], quests: ["drone", "parts"] }), deco("hut", -2.4, -3, 1.1, .4), deco("pipe", 3.4, 0, .6)] });
place("powderFort", "Powder Fort", 545, 440, 9, { finds: { wood: 2 }, things: [camp("fortCamp", 0, 0, ["raider", "gunner", "gunner", "brute", "raider"], { flag: "fort" }), deco("ruin", -3.6, -3, .9), deco("ruin", 3.6, -3.4, .9), chest("fortChest", -1, -6.6, { bp: "handCannon", loot: { iron: 6 }, needs: "fort" }), stone("sign4", 5.4, 3, "Painted on the wall: a SUN, and four lines.")] });
place("testSite", "Test Site 9", 500, 400, 7, { finds: { gearwheel: 1 }, things: [stone("testStone", -2.6, 1.6, "TEST 9: BOOTS. RESULT: TESTER NOT FOUND."), camp("testCamp", 1, 1, ["pelican", "lobster", "turtle"], { flag: "test9" }), chest("testChest", 0, -3.2, { bp: "rocketBoots", loot: { gearwheel: 2 }, needs: "test9" })] });
place("minefield", "The Minefield", 560, 495, 6, { reef: 1, finds: { gearwheel: 2 }, goal: { open: ["mineChest"] }, things: [chest("mineChest", 1, -1, { bp: "seaMine", loot: { iron: 5 } }), deco("pipe", -2.6, 2, .5), deco("coral", 3, 2)] });
place("droneHangar", "Signal Unknown", 580, 395, 6, { hidden: "radar", finds: { gearwheel: 2 }, things: [deco("pipe", -2.4, -1.6, .6), camp("droneCamp", 0, 1, ["lobster", "lobster", "robot"], { flag: "hangar" }), chest("droneChest", 0, -2.4, { bp: "repairDrone", loot: { gearwheel: 4 }, needs: "hangar", secret: 1 })] });

// The Rot Marsh
place("village", "Stiltwater", 140, 290, 9, { wild: { deadTree: 1 }, things: [
  npc("elder", "Elder Bramble", 0, -2, ["Mind your feet. The water bites here.","Sit down, child. The soup is almost green."], [["Why is the water green?","It turned the night the Mother woke up. We still sing to her. She does not like our singing."],["What are those stone faces?","My grandmother drew four signs in a row. Fish first, always. The rest I forgot."],["How can you live here?","On long legs. The houses, I mean. Mine are quite short."]], { look: "elder", quests: ["water", "missing"], trades: ["marsh"] }),
  npc("child", "Reed", 3, 1.6, ["You came! Thank you for bringing me home!","I am not allowed to leave the village anymore."], [["Are you all right?","Yes! I learned four new knots. The hunters were good at knots."],["What did you see out there?","A tower that glowed, far in the north. It hummed."]], { look: "survivor", when: "missingDone" }),
  { t: "machine", id: "pump", x: -3.4, y: 2, cost: { spore: 4, iron: 6, gearwheel: 2 }, flag: "pump", name: "Village pump", done: "Clean water! The whole village is cheering." }, deco("hut", 3.4, -3.4, 1.1, -.3), deco("hut", -3.6, -3.6, 1.1, .4)] });
place("motherNest", "The Mother's Pool", 85, 255, 9, { finds: { spore: 1 }, things: [{ t: "altar", id: "bogAltar", x: 0, y: -2, boss: "bogMother", flag: "boss.bogMother", name: "Bubbling pool" }, beacon("marsh", 5, 2.2, "boss.bogMother"), chest("bogChest", -4.6, 1.4, { loot: { gold: 8, spore: 4 }, needs: "boss.bogMother" })] });
place("lostCamp", "The Lost Camp", 60, 300, 7, { things: [npc("lost", "Reed", 1, -1, ["I am not lost. I just do not know where I am.","They are still here. Whisper!"], [["Are you Reed?","Yes! Did Elder Bramble send you? Is there still soup?"],["What happened?","Those hunters caught me. Can you make them leave?"]], { look: "survivor", until: "missingDone" }), camp("lostCampGuards", 0, 1.4, ["hunter", "hunter", "raider"], { flag: "lostFree" })] });
place("totemIsle", "Island of Four Faces", 125, 212, 13, { forest: { deadTree: 34 }, wild: { mushroom: 6 }, things: [...[["FISH", -3, -1], ["SHELL", -1, -2.6], ["MOON", 1.4, -2.6], ["SUN", 3.4, -1]].map(([sign, x, y]) => ({ t: "totem", id: `totem.${sign}`, x, y, sign, name: `Stone face: ${sign}` })), chest("totemChest", 0, 1.6, { bp: "totem", loot: { gold: 6 }, relic: "mask", needs: "faces", secret: 1, hint: "Four faces look at the chest. In which order?" })] });
place("sleepers", "Sleepers' Bath", 45, 215, 6, { finds: { slime: 2 }, things: [deco("ruin", 1.6, -2, .9), deco("ruin", 3, 1.6, .9), camp("bathCamp", -1, -2.8, ["frog", "eel", "frog"]), dig("dig2", -2, -.4, { loot: { crystal: 4, gold: 3 }, needs: "map2", secret: 1 }), npc("bather", "Someone sleeping", -.4, 2.6, ["Zzz… warm water… five more minutes…","Zzz… oh… you again… zzz"], [["Hello?","Zzz… the frozen lady… holds a branch… of coral… zzz"],["Are you alright?","Zzz… left of the hot stones… do not dig there… zzz"]], { look: "digger" })] });
place("sunkenGate", "The Sunken Gate", 160, 335, 6, { reef: 1, finds: { pearl: 1 }, things: [deco("ruin", 0, -2.6, .9), deco("ruin", -2.6, 1, .9), chest("gateChest", 0, 0, { bp: "vortex", loot: { spore: 3, gold: 3 } })] });

// The Frozen Sea
place("station", "Polar Station", 455, 300, 8, { things: [npc("scientist", "Doctor Vesper", 0, -1.6, ["Minus thirty. Lovely weather for thinking.","Close the door! Oh, there is no door."], [["What do you study?","Four things that hum with the same sound: a bell, a compass, a mask and a crown. I would not bring them together."],["What are the seals?","Keys for the Great Lock. Somebody hid them inside monsters. Whose idea was that?"],["Is it not lonely here?","I have the penguins. They are terrible scientists."]], { look: "scientist", quests: ["samples", "lab"], trades: ["ice"] }), deco("hut", -2.6, -3.4, 1.1, .3), deco("hut", 3, -3, 1.1, -.4)] });
place("throne", "The Ice Throne", 520, 250, 9, { finds: { frost: 2 }, things: [{ t: "altar", id: "frostAltar", x: 0, y: -3, boss: "frostKing", flag: "boss.frostKing", name: "Frozen crown" }, beacon("ice", 5, 2.2, "boss.frostKing"), chest("frostChest", -4.6, 1, { loot: { gold: 8, frost: 4 }, relic: "crown", needs: "boss.frostKing" })] });
place("frozenLab", "Laboratory Zero", 550, 300, 7, { things: [{ t: "gate", id: "labDoor", x: 0, y: -1, needs: "key:lab", name: "Steel door", hint: "The door wants a key card. Somebody at a station might have one.", ring: 1 }, chest("labChest", 0, -2.7, { bp: "barrier", loot: { crystal: 4 }, behind: "labDoor" }), camp("labCamp", 0, 2, ["icicle", "icicle", "robot"])] });
place("frozenLady", "The Frozen Lady", 480, 210, 7, { sand: 1, finds: { frost: 1, wood: 1 }, things: [deco("hull", 0, -1.6, 1.6), camp("ladyCamp", 1, 2, ["penguin", "penguin", "icicle"], { flag: "lady" }), chest("ladyChest", -3, 1, { key: "key:coral", loot: { gold: 4 }, needs: "lady" })] });
place("borealis", "Borealis Forest", 560, 212, 13, { forest: { snowPine: 44 }, finds: { gold: 1 }, things: [camp("borealisCamp", 1, 0, ["penguin", "icicle", "seahorse"]), snag("borealisIce", "iceWall", 8, -5, "path.ice"), chest("borealisChest", -7.6, -6, { loot: { crystal: 5, gold: 4 } }), { t: "note", id: "map3", x: 6.4, y: 5.4, text: "\"Under the coldest hut they never look: behind Laboratory Zero, on the beach where the sun goes down.\"" }] });
place("iceHollow", "Hollow under the Ice", 578, 258, 9, { hidden: 1, wild: { frostSpike: 6 }, finds: { crystal: 2, frost: 2 }, things: [camp("hollowIceCamp", 0, 0, ["icicle", "penguin", "icicle", "penguin"], { flag: "hollowIce" }), chest("iceHollowChest", 0, -5, { loot: { crystal: 8, gold: 6, star: 1 }, needs: "hollowIce", secret: 1 })] });
P.frozenLab.things.push(dig("dig3", -4.6, 2.2, { loot: { star: 2, crystal: 4 }, needs: "map3", secret: 1 }));
place("nightIsle", "The Island That Is Not There", 420, 355, 7, { hidden: "lantern", finds: { crystal: 1 }, things: [deco("spire", -3, -2, .6), deco("spire", 3, -2.4, .6), chest("nightChest", 0, -1, { bp: "ghostLantern", loot: { star: 2 }, relic: "compass", secret: 1 })] });

// The Burning Isles
place("smithy", "The Last Smithy", 270, 320, 8, { things: [npc("smith", "Cinder Rose", 0, -1.8, ["Good heat today. It is always today here.","Still in one piece? Good. Bring me something to melt."], [["What do you make?","I made a sword once that would not go out. I made it too well."],["Where is the third seal?","In the chest of the Titan. Bring water. Lots of water."],["How do you sleep here?","Warm."]], { look: "smith", trades: ["fire"], quests: ["embers"] }), deco("hut", 2.8, -3.4, 1.1, -.4)] });
place("titanCrater", "The Crater", 310, 262, 10, { finds: { ember: 2 }, things: [{ t: "altar", id: "titanAltar", x: 0, y: -2, boss: "magmaTitan", flag: "boss.magmaTitan", name: "Glowing heart" }, beacon("fire", 6, 2.4, "boss.magmaTitan"), chest("titanChest", -5.4, 1, { loot: { crystal: 8, ember: 4 }, needs: "boss.magmaTitan" })] });
place("forge", "Forge of the First", 350, 310, 7, { things: [camp("forgeCamp", 0, 1.4, ["cinder", "cinder", "golem"], { flag: "forge" }), { t: "gate", id: "forgeDoor", x: 0, y: -1.4, needs: "key:forge", name: "Forge door", hint: "Rose locked this. She may want something for the key.", ring: 1 }, chest("forgeChest", 0, -3, { bp: "emberBlade", loot: { crystal: 3 }, behind: "forgeDoor" })] });
place("ashHaven", "Ash Haven", 235, 270, 8, { finds: { gold: 1 }, things: [camp("ashCamp", 0, 0, ["brute", "gunner", "raider", "raider", "hunter"], { flag: "ash" }), deco("tent", 3, -3, .8), chest("ashChest", -5.4, 2.8, { loot: { gold: 8, crystal: 4 }, needs: "ash" })] });
place("obsidian", "Obsidian Teeth", 365, 255, 6, { finds: { crystal: 2 }, things: [deco("spire", -2, -2, .6), deco("spire", 2.6, 1, .6), camp("obsidianCamp", .4, -.6, ["golem", "cinder", "cinder"]), chest("obsidianChest", -1, 3.6, { loot: { crystal: 6 } })] });
place("greatLock", "The Great Lock", 300, 200, 9, { finds: { crystal: 1 }, things: [
  { t: "machine", id: "lock", x: 0, y: -2, keys: ["boss.bogMother", "boss.frostKing", "boss.magmaTitan"], flag: "lockOpen", name: "The Great Lock", hint: "Three round holes: one green, one white, one red.", done: "The sea splits open. The way north is free." }, beacon("lock", 5, 2.2, "lockOpen"), deco("spire", -4.6, -2.6, .6), deco("spire", 4.8, -2.8, .6)] });

// The Abyss
place("lastLight", "The Last Light", 300, 65, 11, { finds: { ink: 1 }, things: [{ t: "altar", id: "deepAltar", x: 0, y: -3, boss: "deepOne", flag: "boss.deepOne", needs: "deepCall", hint: "It is asleep. Three spires on other islands glow with the same light.", name: "Eye in the dark" }, deco("spire", -5, -3, .6), deco("spire", 5, -3, .6), chest("endChest", 0, 4, { loot: { star: 10, gold: 10 }, needs: "boss.deepOne" })] });
for (const [i, [id, name, x, y]] of [["spireA", "First Spire", 215, 95], ["spireB", "Second Spire", 385, 110], ["spireC", "Third Spire", 300, 140]].entries()) place(id, name, x, y, 7, { things: [camp(`${id}Camp`, 0, 1.6, [["angler", "diver"], ["octopus", "witch"], ["siren", "siren", "angler"]][i], { flag: `${id}Free` }), { t: "machine", id: `${id}Eye`, x: 0, y: -2, cost: { ink: 3 }, needs: `${id}Free`, hint: "Not while they are watching.", flag: `spire.${id}`, name: "Dark spire", look: "spire", done: "The spire begins to hum." }] });
place("nameless", "Nameless Rock", 235, 45, 7, { hidden: 1, finds: { star: 1 }, things: [{ t: "altar", id: "namelessAltar", x: 0, y: -2, boss: "forgotten", flag: "boss.forgotten", relics: ["bell", "compass", "mask", "crown"], hint: "Four empty places. They look like a bell, a compass, a mask and a crown.", name: "Empty altar", secret: 1 }, deco("spire", 3, -2.4, .6)] });
export const PLACES = P;
export const RELICS = { bell: ["Silent Bell", "conch"], compass: ["Compass Without North", "pearlHome"], mask: ["Mask of Four Faces", "medusa"], crown: ["Crown of Frost", "captainHat"] };
export const KEYS = { "key:coral": "Coral Key", "key:chapel": "Chapel Key", "key:lab": "Key Card", "key:forge": "Forge Key", map1: "Note about Pelican Sands", map2: "Note about hot stones", map3: "Note about a cold beach" };
export const FACES = ["FISH", "SHELL", "MOON", "SUN"];

/* ---------- Quests ---------- */
// goal: { have } bring these, { flag }, { any } one of these flags, { find } a place, { part } any of these, { kill: [who, n] }. kind: main, side, secret
export const QUESTS = {
  m1: { kind: "main", name: "Land in sight", text: "Sail to the island, beat the crabs and talk to Pip", goal: { any: ["met.survivor", "met.mara", "boss.tideKing"] }, reward: { wood: 4 }, at: "coco" },
  m2: { kind: "main", name: "The market", text: "Pip says there is a market in the east, on the other side of a dark night. Talk to Mara", goal: { flag: "met.mara" }, reward: { stone: 6 }, at: "market" },
  m3: { kind: "main", name: "Old Pincer", text: "Beat the giant crab on Crab Crown", goal: { flag: "boss.tideKing" }, reward: { iron: 6 }, at: "crown" },
  m4: { kind: "main", name: "Further out", text: "Make a Motor for the Rust Yards, or a Fog Lamp for the Misty Waters. Look in your bag, under Ship", goal: { part: ["motor", "fogLamp"] }, reward: { slime: 6, iron: 2 } },
  m5: { kind: "main", name: "Two cold trails", text: "Beat Captain Hollow in the mist and the Foreman in the Rust Yards", goal: { flags: ["boss.fogCaptain", "boss.foreman"] }, reward: { gold: 6 } },
  m6: { kind: "main", name: "Two sick seas", text: "Get the green seal in the Rot Marsh and the white seal in the Frozen Sea", goal: { flags: ["boss.bogMother", "boss.frostKing"] }, reward: { gold: 6, crystal: 2 } },
  m7: { kind: "main", name: "The red seal", text: "Make a Storm Keel and beat the Magma Titan in the Burning Isles", goal: { flag: "boss.magmaTitan" }, reward: { crystal: 6 }, at: "titanCrater" },
  m8: { kind: "main", name: "The Great Lock", text: "Bring the three seals to the Great Lock, north of the fire", goal: { flag: "lockOpen" }, reward: { star: 2 }, at: "greatLock" },
  m9: { kind: "main", name: "Three spires", text: "Wake the three dark spires in the Abyss", goal: { flags: ["spire.spireA", "spire.spireB", "spire.spireC"] }, reward: { star: 4 }, sets: "deepCall" },
  m10: { kind: "main", name: "The Deep One", text: "Beat what sleeps under the Last Light", goal: { flag: "boss.deepOne" }, reward: { star: 10 }, at: "lastLight", sets: "finished" },
  cook: { kind: "side", from: "mara", name: "Cook for the market", text: "Bring 4 Grilled Fish", goal: { have: { grilledFish: 4 } }, reward: { iron: 3 }, bp: "feast", say: "The whole market is hungry. Can you grill some fish?" },
  raiders: { kind: "side", from: "mara", name: "Loud neighbours", text: "Clear the Raiders' Nest, east of the market", goal: { flag: "nest" }, reward: { gold: 3, iron: 4 }, say: "The raiders sing all night. Badly. Make it stop." },
  customer: { kind: "side", from: "mara", name: "Regular customer", text: "Trade 8 times", goal: { count: ["trades", 8] }, reward: { gold: 4 }, bp: "monocle", say: "I have a present for my best customers." },
  fish: { kind: "side", from: "fisher", name: "The big one", text: "Catch 6 fish with a Fishing Rod", goal: { count: ["caught", 6] }, reward: { slime: 6, stone: 6 }, say: "Show me that you can hold a rod." },
  maps: { kind: "side", from: "digger", name: "Two crossed lines", text: "Dig up 2 hidden treasures", goal: { count: ["digs", 2] }, reward: { gold: 6, crystal: 2 }, say: "Find two treasures and I will share my savings." },
  orla: { kind: "side", from: "orla", name: "What the fog took", text: "Bring Orla 4 Fog Pearls after Captain Hollow is gone", goal: { have: { pearl: 4 }, flag: "boss.fogCaptain" }, reward: { gold: 3 }, bp: "blackPearl", say: "When he is gone, bring me pearls from the water. I will make you something." },
  drone: { kind: "side", from: "mechanic", name: "A small helper", text: "Bring Bolt 6 Gear Wheels", goal: { have: { gearwheel: 6 } }, reward: { iron: 10, gold: 2 }, say: "I build things. Things need wheels." },
  parts: { kind: "side", from: "mechanic", name: "Unwanted guests", text: "Clear Powder Fort", goal: { flag: "fort" }, reward: { gold: 5 }, say: "The raiders in the fort use my best powder." },
  water: { kind: "side", from: "elder", name: "Clean water", text: "Repair the village pump", goal: { flag: "pump" }, reward: { gold: 6 }, bp: "spring", say: "Our pump is broken. We drink soup. Only soup." },
  missing: { kind: "side", from: "elder", name: "Where is Reed?", text: "Find Reed, who went west, and free them", goal: { flag: "lostFree" }, reward: { gold: 4, spore: 4 }, sets: "missingDone", say: "Reed went west to pick flowers. That was a week ago." },
  samples: { kind: "side", from: "scientist", name: "Cold samples", text: "Bring 5 Frost Shards", goal: { have: { frost: 5 } }, reward: { crystal: 4 }, sets: "key:lab", say: "Bring me samples and I will give you my key card. I do not go there anymore." },
  lab: { kind: "side", from: "scientist", name: "What walks there", text: "Beat 6 Ice Golems", goal: { kill: ["icicle", 6] }, reward: { crystal: 4, gold: 4 }, say: "The golems were an experiment. A bad one." },
  embers: { kind: "side", from: "smith", name: "Fuel", text: "Bring 6 Embers", goal: { have: { ember: 6 } }, reward: { crystal: 4 }, sets: "key:forge", say: "Fuel for my fire, and you get the key of the old forge." },
};
export const MAIN = Object.keys(QUESTS).filter((id) => QUESTS[id].kind === "main");
export const SECRETS = Object.values(P).flatMap((p) => p.things.filter((t) => t.secret).map((t) => t.id)); // counted, never listed

// Goods change every day. Everything costs something you may have too much of.
export const TRADES = {
  tropic: [[{ wood: 8 }, { stone: 4 }], [{ stone: 6 }, { iron: 2 }], [{ fish: 4 }, { slime: 3 }], [{ slime: 5 }, { bandage: 3 }], [{ iron: 4 }, { gold: 1 }], [{ coconut: 3 }, { potatoSeed: 2 }], [{ wood: 12 }, { bomb: 3 }], [{ stone: 8 }, { carrotSeed: 3 }]],
  mist: [[{ wood: 10 }, { pearl: 1 }], [{ iron: 6 }, { pearl: 2 }], [{ pearl: 3 }, { gold: 3 }], [{ slime: 8 }, { iceBall: 4 }], [{ gold: 2 }, { tomatoSeed: 4 }], [{ pearl: 2 }, { smoke: 6 }]],
  scrap: [[{ stone: 10 }, { gearwheel: 1 }], [{ iron: 6 }, { gearwheel: 2 }], [{ gearwheel: 3 }, { gold: 3 }], [{ iron: 5 }, { bomb: 6 }], [{ gold: 2 }, { firework: 1 }], [{ gearwheel: 2 }, { soda: 4 }]],
  marsh: [[{ iron: 8 }, { spore: 2 }], [{ spore: 3 }, { gold: 4 }], [{ slime: 10 }, { gold: 2 }], [{ gold: 3 }, { chiliSeed: 4 }], [{ spore: 2 }, { glueBomb: 8 }]],
  ice: [[{ iron: 8 }, { frost: 2 }], [{ frost: 3 }, { gold: 4 }], [{ gold: 5 }, { crystal: 2 }], [{ gold: 3 }, { pumpkinSeed: 4 }], [{ frost: 2 }, { iceBall: 8 }]],
  fire: [[{ gold: 5 }, { ember: 3 }], [{ ember: 3 }, { crystal: 3 }], [{ gold: 8 }, { crystal: 4 }], [{ crystal: 6 }, { star: 1 }], [{ ember: 2 }, { fireBottle: 10 }]],
};
export const BOUNTIES = [["raider", 6], ["gunner", 4], ["zombie", 10], ["crab", 12], ["skeleton", 8], ["lobster", 5], ["bogling", 8], ["icicle", 5], ["cinder", 6], ["penguin", 6]];

/* ---------- Nights ---------- */
export const NIGHTS = { // odds: how often you get it when you sail through a night again
  calm: { name: "Quiet night", text: "", odds: 5 },
  fog: { name: "Foggy night", text: "They come from close by", odds: 2, fog: .9 },
  storm: { name: "Stormy night", text: "Watch the lightning", odds: 2, storm: 1 },
  invasion: { name: "Invasion", text: "There are many tonight", odds: 1.4, from: 4, rate: 1.7 },
  green: { name: "Green Moon", text: "Rare. Everything drops more", odds: .5, from: 3, loot: 2 },
  lantern: { name: "Lantern Night", text: "Lights rise out of the sea. They come from somewhere.", odds: 0 },
};
export const EVENTS = { // sometimes something is going on when you arrive
  raid: { name: "Raiders have landed", text: "Help the people here" }, ship: { name: "A ship in need", text: "Its flag is upside down. It is close to you" }, treasure: { name: "Something washed ashore", text: "Have a look on the beach" }, merchant: { name: "Merchant barge", text: "Goods from far away" }, whale: { name: "A whale!", text: "It leaves something behind" },
};

/* ---------- Shapes ---------- */
const seedOf = (p) => (p.x * 7.13 + p.y * 3.71) % 6.28;
// How far the land reaches in this direction.
export function edge(p, a) { const s = p.s ??= seedOf(p); return p.barge ? 1e9 : p.r * (1 + .13 * Math.sin(a * 3 + s) + .08 * Math.sin(a * 5 + s * 2.3)); }
export function onLand(p, x, y) {
  const dx = x - p.x, dy = y - p.y;
  if (p.barge) return Math.abs(dx) < 2.8 && Math.abs(dy) < 2.2;
  const d = dx * dx + dy * dy, r = p.r * 1.22;
  return d < r * r && Math.sqrt(d) < edge(p, Math.atan2(dy, dx));
}
const placed = new Map();
// What grows here and what lies around: always at the same spot. { wild: [{ id, type, x, y, turn }], finds: [{ id, item, n, x, y, turn }] }
export function natureOf(p) {
  if (placed.has(p.id)) return placed.get(p.id);
  const wild = [], finds = [], zone = ZONES[zoneAt(p.x, p.y)], bare = p.barge || p.r < 4 || p.reef || p.sand; let a = Math.floor(p.x * 131 + p.y * 17), i = 0;
  const rnd = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const sum = (...lists) => { const out = {}; for (const l of lists) for (const [k, n] of Object.entries(l || {})) out[k] = (out[k] || 0) + n; return Object.entries(out); };
  const taken = p.things.map((t) => [t.x, t.y, t.t === "altar" ? 2.4 : t.t === "camp" ? 2.6 : t.ring ? 2.4 : t.behind ? 2.7 : t.look === "hull" ? 2.2 : 1.3]);
  // Chests that nobody guards are overgrown, so you have to look for them.
  if (!p.reef) for (const t of p.things) if (t.t === "chest" && !t.needs && !t.behind) for (let k = 0, from = rnd() * 6; k < 4; k++) wild.push({ id: `${p.id}:${i++}`, type: "bush", x: p.x + t.x + Math.cos(from + k * 1.25) * .72, y: p.y + t.y + Math.sin(from + k * 1.25) * .72, turn: rnd() * 6, size: 1.5 });
  const put = (n, room, out, make, inner = 0) => { for (let k = 0; k < n; k++, i++) for (let go = 0; go < 60; go++) {
    const turn = rnd() * 6.283, d = Math.sqrt(inner + rnd() * (1 - inner)) * (edge(p, turn) - .8), x = Math.cos(turn) * d, y = Math.sin(turn) * d;
    if (taken.some(([tx, ty, r]) => Math.hypot(tx - x, ty - y) < Math.max(r, room))) continue;
    taken.push([x, y, room]); out.push({ id: `${p.id}:${i}`, x: p.x + x, y: p.y + y, turn: rnd() * 6, ...make }); break;
  } };
  for (const [type, n] of Object.entries(p.forest || {})) put(n, 1.62, wild, { type, size: 1.35 });
  for (const [type, n] of sum(bare || p.forest ? {} : zone.wild, p.wild)) put(n, WILD[type] ? 1.5 : 1, wild, { type });
  for (const [item, n] of sum(bare ? {} : zone.finds, p.finds)) put(n, 1.1, finds, { item, n: PILE[item] || 2 }, .12);
  const out = { wild, finds }; placed.set(p.id, out); return out;
}
// Rocks around a locked room: a circle with one gap, where the door is.
export function ringOf(p, t) { const inner = p.things.find((q) => q.behind === t.id), cx = inner.x, cy = inner.y, r = 1.75, open = Math.atan2(t.y - cy, t.x - cx); return Array.from({ length: 8 }, (_, i) => { const a = open + .75 + i * (6.283 - 1.5) / 7; return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, turn: a }; }); }
