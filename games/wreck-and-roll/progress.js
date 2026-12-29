// What an account remembers: numbers, achievements, blueprints, rewards, level and scores.
// The browser uses this to show things, the server uses the same file to decide them. There is no page and no 3D here.
import { BLUEPRINT_IDS, blueprintsFor } from "./blueprints.js";
import { KINDS, TROPHIES, cleanStyle } from "./cosmetics.js";
import { BLUEPRINTS, MONSTERS } from "./data.js";
import { PLACES, SECRETS, MAIN, QUESTS } from "./world.js";

export const CATEGORIES = { survival: "Survival", endless: "Endless", campaign: "Campaign", explore: "Exploration", combat: "Combat", boss: "Bosses", building: "Building", crafting: "Crafting", secrets: "Secrets", blueprints: "Blueprints", together: "Multiplayer", duel: "1 against 1", tournaments: "Tournaments" };
export const HARD = ["", "Easy", "Normal", "Hard", "Very hard", "Legendary"];
export const ACHIEVEMENTS = {};
const HIDDEN_PLACES = Object.values(PLACES).filter((p) => p.hidden).length, ALL_PLACES = Object.keys(PLACES).length;
// goal: [where, what, how much]. where: t = everything together, m = in one game, a = the account itself.
const add = (cat, list) => { for (const [id, name, text, icon, hard, goal, more] of list) ACHIEVEMENTS[id] = { id, cat, name, text, icon, hard, goal, ...more }; };
const t = (what, n) => ["t", what, n], m = (what, n) => ["m", what, n], a = (what, n) => ["a", what, n], gives = (...r) => ({ gives: r }), hidden = (...r) => ({ hidden: 1, gives: r });

add("survival", [
  ["firstNight", "Still here", "Survive your first night", "campfire", 1, t("nights", 1), gives("title:castaway")],
  ["nights25", "Used to it", "Survive 25 nights in total", "lantern", 2, t("nights", 25)],
  ["nights100", "Regular", "Survive 100 nights in total", "moonLamp", 3, t("nights", 100), gives("light:blue")],
  ["nights500", "Who needs land?", "Survive 500 nights in total", "thing:hut", 5, t("nights", 500), gives("raft:gold")],
  ["clean1", "Not a scratch", "Survive a night without taking damage", "bubbleShield", 2, t("cleanNights", 1)],
  ["clean10", "Untouched", "Survive 10 nights without taking damage in one game", "chest.crystal", 4, m("cleanNights", 10), gives("title:unbroken", "frame:frost")],
  ["wallless5", "Fresh air", "Survive 5 nights without a single wall in one game", "flowers", 3, m("wallless", 5), gives("trail:snow")],
  ["earlybird", "Early bird", "Start the night yourself 10 times", "clockPost", 2, t("early", 10)],
  ["eat100", "Big eater", "Eat 100 times", "tomatoSoup", 2, t("eaten", 100), gives("badge:soup")],
  ["revive1", "Not today", "Come back from a deadly hit", "vampireTooth", 3, t("revived", 1)],
  ["storm5", "Lightning rod", "Survive 5 stormy nights", "stormBow", 3, t("night.storm", 5), gives("title:stormbreaker", "flag:storm")],
  ["fog5", "I see nothing", "Survive 5 foggy nights", "smoke", 2, t("night.fog", 5)],
]);
add("endless", [
  ["endless5", "The first big one", "Reach night 5 in Endless", "mob:kingCrab:armored", 1, a("endless", 5), gives("badge:crab")],
  ["endless10", "Double digits", "Reach night 10 in Endless", "mob:captain:normal", 2, a("endless", 10), gives("sail:crimson", "frame:wood")],
  ["endless15", "Coral trouble", "Reach night 15 in Endless", "mob:colossus:normal", 3, a("endless", 15), gives("hat:Horned helmet")],
  ["endless20", "Deep water", "Reach night 20 in Endless", "mob:leviathan:normal", 3, a("endless", 20), gives("color:sea")],
  ["endless25", "All arms", "Reach night 25 in Endless", "mob:kraken:normal", 4, a("endless", 25), gives("skin:golden")],
  ["endless30", "The whole month", "Reach night 30 in Endless", "mob:duckKing:normal", 4, a("endless", 30), gives("hat:Golden duck", "raft:dark")],
  ["endless40", "Forty nights", "Reach night 40 in Endless", "laserLobster", 5, a("endless", 40), gives("title:eternal", "frame:storm")],
  ["endless50", "This is a home now", "Reach night 50 in Endless", "phoenix", 5, a("endless", 50), gives("outfit:royal", "color:gold")],
  ["level10", "Growing", "Reach level 10 in one game", "egg", 2, a("lvl", 10)],
  ["level25", "Quite something", "Reach level 25 in one game", "starSaber", 4, a("lvl", 25), gives("trail:stars")],
  ["kills300", "Busy night", "Beat 300 monsters in one game", "sprinkler", 3, m("kills", 300)],
  ["coins100", "Heavy pockets", "Collect 100 coins in one game", "coin", 2, m("coins", 100)],
  ["bought10", "Good customer", "Buy 10 things from the merchant", "shoulderParrot", 2, t("bought", 10), gives("title:trader")],
]);
add("campaign", [
  ["sail1", "Anchors away", "Sail for the first time", "helm", 1, t("sailed", 20)],
  ["chapter1", "Land in sight", "Finish the first chapter", "coconut", 1, a("chapters", 1)],
  ["chapter3", "No longer lost", "Finish 3 chapters in one campaign", "squeakyMace", 2, a("chapters", 3), gives("sail:mint")],
  ["chapter5", "Halfway around", "Finish 5 chapters in one campaign", "thing:machineOn", 3, a("chapters", 5), gives("outfit:captain")],
  ["chapter8", "The way is open", "Finish 8 chapters in one campaign", "thing:altar", 4, a("chapters", 8), gives("outfit:molten")],
  ["campaign", "The end of the sea", "Finish the Campaign", "figurehead", 5, a("campaigns", 1), gives("title:oceanMaster", "hat:Tide crown", "frame:abyss")],
  ["campaign3", "Once more around", "Finish the Campaign 3 times", "chest.star", 5, t("campaigns", 3), gives("title:legend")],
  ["parts4", "Real ship", "Put 4 ship parts on one raft", "ship:motor", 2, m("parts", 4)],
  ["parts9", "Flagship", "Put all 9 ship parts on one raft", "ship:diving", 4, m("parts", 9), gives("sail:gold")],
  ["quests3", "Friendly face", "Finish 3 side quests", "thing:mara", 2, t("quests", 3), gives("badge:heart")],
  ["quests12", "Everybody knows you", "Finish 12 side quests", "heartNecklace", 3, t("quests", 12), gives("pet:parrot")],
  ["questsAll", "Nothing left to ask", `Finish all ${Object.keys(QUESTS).length - MAIN.length} side quests in one campaign`, "feast", 5, m("quests", Object.keys(QUESTS).length - MAIN.length), gives("raft:red")],
  ["bounty5", "On the board", "Complete 5 bounties", "paddle", 3, t("bounties", 5)],
  ["trades25", "Good customer", "Trade 25 times", "luckyCoin", 2, t("trades", 25), gives("badge:coin")],
  ["helped3", "Rope and wood", "Help 3 ships in need", "repeller", 3, t("helped", 3), gives("pet:turtlet")],
  ["raids3", "Neighbourhood watch", "Chase away 3 raids", "mob:brute:normal", 3, t("raids", 3)],
  ["beacons7", "Seven lights", "Light every beacon in one campaign", "thing:beaconOn", 4, m("beacons", 7), gives("light:pink")],
]);
add("explore", [
  ["places5", "Curious", "Find 5 places in one campaign", "thing:note", 1, m("places", 5)],
  ["places15", "Pathfinder", "Find 15 places in one campaign", "ship:telescope", 2, m("places", 15), gives("title:explorer", "badge:compass")],
  ["places30", "Mapmaker", "Find 30 places in one campaign", "ship:mast", 3, m("places", 30), gives("color:mint")],
  ["placesAll", "The whole chart", `Find all ${ALL_PLACES} places in one campaign`, "ship:radar", 5, m("places", ALL_PLACES), gives("trail:bubbles", "raft:pale")],
  ["zones3", "New horizons", "Sail in 4 different seas in one campaign", "ship:filter", 2, m("zones", 3)],
  ["zonesAll", "Seven seas", "Sail in all 7 seas in one campaign", "ship:keel", 4, m("zones", 6), gives("frame:coral")],
  ["sailed5k", "Sea legs", "Sail 5,000 metres", "flippers", 3, t("sailed", 5000)],
  ["sailed25k", "Salt in your blood", "Sail 25,000 metres", "ship:plow", 5, t("sailed", 25000), gives("sail:black")],
  ["beach100", "Beachcomber", "Pick up 100 things that lie around on islands", "wood", 2, t("beach", 100)],
  ["boarders20", "Get off my raft", "Beat 20 monsters that climb on board in the Campaign", "helm", 2, t("boarders", 20)],
  ["whale", "Hello, big friend", "Meet a whale", "conch", 3, t("whales", 1), gives("trail:ink")],
  ["treasure5", "Finders keepers", "Find 5 chests that washed ashore", "cloverJar", 3, t("treasures", 5)],
  ["chests20", "What is inside?", "Open 20 chests", "thing:chest", 3, t("chests", 20)],
]);
add("combat", [
  ["kills1", "Splash", "Beat a monster", "mob:slug:normal", 1, t("kills", 1)],
  ["kills250", "Pest control", "Beat 250 monsters", "goldHammer", 1, t("kills", 250)],
  ["kills2500", "Monster hunter", "Beat 2,500 monsters", "cutlass", 3, t("kills", 2500), gives("title:hunter")],
  ["kills10k", "The sea is empty", "Beat 10,000 monsters", "blunderbuss", 5, t("kills", 10000), gives("skin:burning")],
  ["fists50", "Bare hands", "Beat 50 monsters with your fists", "mob:zombie:normal", 2, t("fists", 50)],
  ["crits200", "Where it hurts", "Land 200 critical hits", "slingshot", 2, t("crits", 200)],
  ["parry50", "Return to sender", "Hit 50 shots out of the air", "pan", 3, t("parries", 50), gives("badge:bomb")],
  ["golden10", "Gold rush", "Beat 10 golden monsters", "mob:crab:golden", 3, t("golden", 10), gives("flag:gold")],
  ["crabs200", "Crab salad", "Beat 200 crabs", "mob:crab:armored", 2, t("kill.crab", 200), gives("pet:crablet")],
  ["gulls100", "My lunch!", "Beat 100 seagulls", "mob:gull:normal", 2, t("kill.gull", 100)],
  ["ghosts50", "Boo", "Beat 50 ghosts", "mob:ghost:normal", 3, t("kill.ghost", 50), gives("outfit:ghostly")],
  ["raiders60", "Flag down", "Beat 60 raiders", "mob:raider:normal", 3, t("kill.raider", 60), gives("badge:skull")],
  ["camps10", "Uninvited", "Clear 10 camps", "thing:tent", 3, t("camps", 10)],
  ["sharks20", "Bigger boat", "Beat 20 sharks", "mob:shark:normal", 4, t("kill.shark", 20)],
]);
add("boss", [
  ["boss1", "Too big to fail", "Beat a boss", "mob:colossus:golden", 1, t("bosses", 1)],
  ["bossfive", "Collector of crowns", "Beat 5 different bosses", "trophy", 3, a("bossKinds", 5), gives("badge:crown")],
  ["bossAll", "Nothing left to fear", "Beat every boss that is not a secret", "mob:deepOne:golden", 5, a("bossKinds", Object.values(MONSTERS).filter((x) => x.boss && !x.secret).length), gives("outfit:abyss")],
  ["pincer", "Shell shocked", "Beat Old Pincer", "mob:tideKing:normal", 2, t("kill.tideKing", 1)],
  ["hollow", "Rest now, Captain", "Beat Captain Hollow", "mob:fogCaptain:normal", 3, t("kill.fogCaptain", 1), gives("light:green")],
  ["foremanDown", "End of the shift", "Beat the Foreman", "clockwork", 3, t("kill.foreman", 1), gives("pet:robot")],
  ["bogDown", "Bath time", "Beat Bog Mother", "mob:bogMother:normal", 4, t("kill.bogMother", 1), gives("skin:toxic", "outfit:marsh")],
  ["frostDown", "Melted", "Beat the Frost King", "mob:frostKing:normal", 4, t("kill.frostKing", 1), gives("skin:frozen", "outfit:frost")],
  ["titanDown", "Cold shower", "Beat the Magma Titan", "mob:magmaTitan:normal", 4, t("kill.magmaTitan", 1), gives("trail:embers", "frame:fire")],
  ["deepDown", "Good night", "Beat the Deep One", "mob:deepOne:normal", 5, t("kill.deepOne", 1), gives("title:abyssKing", "skin:abyssal", "raft:abyss")],
  ["krakenDown", "Eight apologies", "Beat the Kraken", "krakenEye", 4, t("kill.kraken", 1), gives("badge:eye")],
  ["leviathanDown", "Off the menu", "Beat the Leviathan", "harpoonZap", 4, t("kill.leviathan", 1), gives("hat:Diver helmet")],
]);
add("building", [
  ["place1", "Home improvement", "Put down your first block", "wallWood", 1, t("placed", 1)],
  ["place200", "Architect", "Put down 200 blocks", "wallStone", 2, t("placed", 200), gives("title:carpenter")],
  ["place1500", "City at sea", "Put down 1,500 blocks", "wallCrystal", 4, t("placed", 1500)],
  ["wall", "The wall", "Put down 150 walls", "wallIron", 3, t("walls", 150), gives("badge:wall")],
  ["planks25", "More space", "Make your raft 25 planks bigger in one game", "plank", 2, m("planks", 25)],
  ["planks80", "Football field", "Make your raft 80 planks bigger in one game", "rug", 4, m("planks", 80), gives("frame:gold")],
  ["upgrade50", "Better and better", "Upgrade 50 times", "hammer", 2, t("upgraded", 50)],
  ["max1", "Top shelf", "Upgrade a block to the highest level", "tesla", 3, t("maxed", 1)],
  ["repair50", "Glue and hope", "Repair 50 blocks", "repairCrab", 2, t("repaired", 50)],
  ["moved20", "A little to the left", "Move 20 blocks", "glove", 1, t("moved", 20)],
  ["harvest50", "Green fingers", "Harvest 50 plants", "pumpkin", 2, t("harvested", 50), gives("light:violet")],
]);
add("crafting", [
  ["craft1", "Handy", "Make something", "club", 1, t("crafted", 1)],
  ["craft250", "Workshop", "Make 250 things", "table", 2, t("crafted", 250)],
  ["craft2000", "Factory", "Make 2,000 things", "ship:fogLamp", 4, t("crafted", 2000)],
  ["cook50", "What smells so good?", "Cook 50 meals", "grilledFish", 2, t("cooked", 50), gives("title:cook")],
  ["gear8", "Dressed up", "Make 8 weapons and pieces of armor in one game", "chest.iron", 2, m("geared", 8)],
  ["gear25", "Walking museum", "Make 25 weapons and pieces of armor in one game", "turtleShell", 4, m("geared", 25)],
  ["maxGear", "Sharp", "Upgrade a weapon or armor to the highest level", "axe", 3, t("maxedGear", 1)],
  ["specials50", "Something in my pocket", "Use 50 special items", "bomb", 2, t("specials", 50)],
  ["angler", "Quiet water", "Catch 40 fish with a Fishing Rod", "rod", 3, t("caught", 40)],
]);
add("secrets", [
  ["secret1", "What is this?", "Find a secret", "thing:stone", 2, t("secrets", 1), gives("title:secretive")],
  ["secret5", "Nosy", "Find 5 secrets in one campaign", "thing:totemStone", 4, m("secrets", 5), gives("color:violet")],
  ["secretAll", "Nothing is hidden", `Find all ${SECRETS.length} secrets in one campaign`, "ghostLantern", 5, m("secrets", SECRETS.length), gives("hat:Halo of the deep")],
  ["hiddenPlaces2", "Off the chart", "Find 2 hidden places in one campaign", "pearlHome", 3, m("hiddenPlaces", 2)],
  ["hiddenAll", "It was there all along", "Find every hidden place in one campaign", "thing:spire", 5, m("hiddenPlaces", HIDDEN_PLACES), gives("pet:ghostling")],
  ["readAll", "Bookworm", "Read all old writings and notes in one campaign", "thing:elder", 3, m("read", 9)],
  ["duckFriend", "Squeak", "Make a very big friend on a very small island", "duck", 3, a("flag.duck", 1), hidden("pet:duckling", "title:squeak", "badge:duck")],
  ["stranger3", "We meet again", "Talk to the stranger 3 times", "thing:stranger", 3, t("stranger", 3), hidden("color:ember")],
  ["lanterns", "Lights in the water", "Survive a Lantern Night", "shelf", 3, t("night.lantern", 1), hidden("frame:lantern")],
  ["greenMoon", "Green cheese", "Survive a Green Moon", "chili", 3, t("night.green", 1), hidden()],
  ["forgottenDown", "Remembered", "Beat what everybody forgot", "mob:forgotten:normal", 5, t("kill.forgotten", 1), hidden("title:forgotten", "sail:violet", "flag:abyss")],
  ["stargazer", "Stargazer", "Have 25 stars pass through your hands in one game", "star", 4, m("stars", 25), hidden("badge:star")],
]);
add("blueprints", [
  ["bp1", "Old paper", "Find a blueprint", "meteor", 2, a("blueprints", 1)],
  ["bp5", "Small library", "Find 5 blueprints", "aquarium", 3, a("blueprints", 5), gives("flag:silver")],
  ["bp15", "Archive", "Find 15 blueprints", "rocketTower", 4, a("blueprints", 15), gives("color:crimson")],
  ["bp30", "Master plan", "Find 30 blueprints", "laserTower", 5, a("blueprints", 30), gives("title:collector")],
  ["bpAll", "Every last page", `Find all ${BLUEPRINT_IDS.length} blueprints`, "abyssFork", 5, a("blueprints", BLUEPRINT_IDS.length), gives("hat:Storm cloud")],
  ...[["rare", "Blue paper", "clockPost", 3], ["epic", "Purple ink", "golem", 4], ["legendary", "Worth its weight", "tesla", 5], ["mythic", "They said it was a myth", "meteor", 5]].map(([r, name, icon, hard]) => [`bp${r}`, name, `Find every ${r} blueprint`, icon, hard, a(`bp.${r}`, BLUEPRINT_IDS.filter((id) => BLUEPRINTS[id].rarity === r).length), r === "epic" ? gives("title:archivist") : {}]),
  ["bpsecret", "Who drew this?", "Find every secret blueprint", "ghostLantern", 5, a("bp.secret", BLUEPRINT_IDS.filter((id) => BLUEPRINTS[id].rarity === "secret").length)],
  ["bpMade", "Made from paper", "Make something from a blueprint", "goldenHook", 2, t("blueprinted", 1)],
]);
add("together", [
  ["coop1", "Not alone", "Survive a night with a friend", "cookie", 1, t("coop.nights", 1), gives("title:friend")],
  ["coop10", "Good team", "Reach night 10 together in one game", "mossHeart", 3, m("coop.nights", 10)],
  ["coop100", "Old friends", "Survive 100 nights with a friend", "hammock", 4, t("coop.nights", 100)],
  ["coopBoss", "Hold it still!", "Beat a boss together", "mob:captain:golden", 2, t("coop.bosses", 1)],
  ["coopCampaign", "Two captains", "Finish the Campaign together", "thing:gateOpen", 5, t("coop.campaigns", 1)],
]);
add("duel", [
  ["duel1", "Shake hands first", "Play a match against someone", "angryMask", 1, a("duels", 1)],
  ["win1", "First blood", "Win a match", "spear", 2, a("wins", 1)],
  ["win10", "Duelist", "Win 10 matches", "swordfish", 3, a("wins", 10), gives("title:duelist")],
  ["win50", "Nobody left", "Win 50 matches", "trident", 5, a("wins", 50), gives("title:lastMan")],
  ["streak5", "On a roll", "Win 5 matches in a row", "firework", 4, a("streak", 5)],
]);
add("tournaments", [
  ["cup1", "Eight rafts", "Play a tournament", "plank", 1, t("cups", 1)],
  ["cupTop3", "On the podium", "End in the top 3 of a tournament", "goldenHook", 2, t("cupTop3", 1)],
  ["cupWin", "Last one floating", "Win a tournament", "trophy", 3, t("cupWins", 1), gives("title:survivor8")],
  ["cupWin10", "Champion", "Win 10 tournaments", "mob:kingCrab:golden", 5, t("cupWins", 10), gives("title:champion")],
  ["cupOut20", "With compliments", "Send 20 monsters to other players", "mob:crab:golden", 2, t("sent", 20)],
]);

/* ---------- An account ---------- */
export const fresh = () => ({ total: {}, top: {}, best: { endless: 0, endlessAt: 0, campaign: 0, campaignAt: 0, chapters: 0, campaigns: 0, lvl: 0, time: 0 }, duel: { played: 0, wins: 0, streak: 0, topStreak: 0, winsAt: 0 }, ach: {}, bps: {}, flags: {}, style: {}, shown: [], games: 0 });
const bossKinds = (p) => Object.keys(MONSTERS).filter((id) => MONSTERS[id].boss && !MONSTERS[id].secret && p.total[`kill.${id}`]).length;
export function valueOf(p, [where, what]) {
  if (where === "t") return p.total[what] || 0; if (where === "m") return p.top[what] || 0;
  if (what.startsWith("bp.")) return Object.keys(p.bps).filter((id) => BLUEPRINTS[id]?.rarity === what.slice(3)).length;
  if (what.startsWith("flag.")) return p.flags[what.slice(5)] ? 1 : 0;
  return { endless: p.best.endless, lvl: p.best.lvl, chapters: p.best.chapters, campaigns: p.best.campaigns, blueprints: Object.keys(p.bps).length, wins: p.duel.wins, duels: p.duel.played, streak: p.duel.topStreak, bossKinds: what === "bossKinds" ? bossKinds(p) : 0 }[what] || 0;
}
// One game added to the account. Every counter of a game only counts as far as it goes higher than before,
// so loading an old save again never gives anything twice. run: what this account already got from this game.
export function report(p, run, r, now = Date.now()) {
  for (const [k, v] of Object.entries(r.tally)) {
    const more = v - (run.tally[k] || 0); if (more > 0) { p.total[k] = Math.round((p.total[k] || 0) + more); run.tally[k] = v; }
    if (v > (p.top[k] || 0)) p.top[k] = Math.round(v);
  }
  const time = Math.max(0, r.time - (run.time || 0)); run.time = Math.max(run.time || 0, r.time); p.best.time = Math.round(p.best.time + time);
  p.best.lvl = Math.max(p.best.lvl, r.lvl);
  if (r.mode === "endless" && r.nights > p.best.endless) { p.best.endless = r.nights; p.best.endlessAt = now; }
  if (r.mode === "campaign") {
    const score = campaignScore(r.tally); if (score > p.best.campaign) { p.best.campaign = score; p.best.campaignAt = now; }
    p.best.chapters = Math.max(p.best.chapters, r.tally.chapters || 0); p.best.campaigns = Math.max(p.best.campaigns, r.tally.campaigns || 0); if (r.duck) p.flags.duck = 1;
  }
  return settle(p, now);
}
// Gives everything the account has earned by now. Returns only the new achievements and blueprints.
export function settle(p, now = Date.now()) {
  const news = { ach: [], bps: [] };
  for (let again = true; again;) {
    again = false;
    for (const x of Object.values(ACHIEVEMENTS)) if (!p.ach[x.id] && valueOf(p, x.goal) >= x.goal[2]) { p.ach[x.id] = now; news.ach.push(x.id); again = true; for (const id of blueprintsFor("achievement", x.id)) if (!p.bps[id]) { p.bps[id] = now; news.bps.push(id); } }
  }
  return news;
}
// Could this blueprint really have come from what this game did? r: the report of the game.
export function mayUnlock(p, r, id) {
  if (!Object.hasOwn(BLUEPRINTS, id) || ["versus", "tournament"].includes(r.mode)) return false;
  const [k, v] = BLUEPRINTS[id].from, has = (x) => (r.tally[x] || 0) > 0;
  if (k === "night") return r.mode === "endless" && r.nights >= v; if (k === "boss") return has(`kill.${v}`); if (k === "achievement") return !!p.ach[v];
  if (r.mode !== "campaign") return false;
  return k === "chest" ? has("chests") : k === "quest" ? has("quests") : has("helped") || has("treasures") || has("night.lantern") || has("secrets");
}
// Chapters count most, then what you found along the way. Playing longer or grinding gives nothing.
export const campaignScore = (x) => { const n = (k, max) => Math.min(max, x[k] || 0); return n("chapters", MAIN.length) * 1000 + n("campaigns", 1) * 3000 + n("seaBosses", 8) * 300 + n("quests", Object.keys(QUESTS).length - MAIN.length) * 200 + n("secrets", SECRETS.length + 1) * 250 + n("places", ALL_PLACES) * 40 + n("parts", 9) * 100; };

/* ---------- Level and rewards ---------- */
const POINTS = [0, 50, 100, 200, 400, 800];
export const xpOf = (p) => Math.round(Object.keys(p.ach).reduce((n, id) => n + POINTS[ACHIEVEMENTS[id]?.hard || 0], 0) + (p.total.nights || 0) * 15 + (p.total.kills || 0) + (p.total.bosses || 0) * 40 + (p.total.chapters || 0) * 120 + (p.total.quests || 0) * 60 + p.duel.wins * 60 + Object.keys(p.bps).length * 80);
export function levelOf(p) { let xp = xpOf(p), lvl = 1; for (let need = 100; xp >= need && lvl < 100; need = 100 + 60 * (lvl - 1)) { xp -= need; lvl++; } return { lvl, xp, need: 100 + 60 * (lvl - 1) }; }
export function ownedBy(p) { return new Set(Object.keys(p.ach).flatMap((id) => ACHIEVEMENTS[id]?.gives || [])); }
export const howToGet = (reward) => Object.values(ACHIEVEMENTS).find((x) => x.gives?.includes(reward));
export const trophiesOf = (p) => Object.keys(TROPHIES).filter((id) => p.total[`kill.${id}`]);
export const styleOf = (p) => cleanStyle(p.style, ownedBy(p));
export const pointsOf = (p) => Object.keys(p.ach).reduce((n, id) => n + (ACHIEVEMENTS[id]?.hard || 0), 0);

/* ---------- Best players ---------- */
// Same score: whoever got there first is higher.
export const BOARDS = {
  campaign: { name: "Campaign", what: "points", value: (p) => p.best.campaign, at: (p) => p.best.campaignAt },
  endless: { name: "Endless", what: "nights", value: (p) => p.best.endless, at: (p) => p.best.endlessAt },
  duel: { name: "1 against 1", what: "wins", value: (p) => p.duel.wins, at: (p) => p.duel.winsAt },
  achievements: { name: "Achievements", what: "achievements", value: (p) => Object.keys(p.ach).length, at: (p) => Math.max(0, ...Object.values(p.ach)) },
  blueprints: { name: "Blueprints", what: "blueprints", value: (p) => Object.keys(p.bps).length, at: (p) => Math.max(0, ...Object.values(p.bps)) },
  tournament: { name: "Tournaments", what: "won", value: (p) => p.total.cupWins || 0, at: (p) => p.ach.cupWin || 0 },
};
// What a finished or running game sends to the account.
export const summary = (S) => ({ mode: S.mode, nights: Math.max(0, S.day ? S.night : S.night - 1), time: Math.round(S.time), lvl: S.lvl, duck: !!S.sea?.flags["secret.duck"], tally: Object.fromEntries(Object.entries(S.tally).map(([k, v]) => [k, Math.floor(v)])), bps: S.learned || [] });
export { KINDS };
