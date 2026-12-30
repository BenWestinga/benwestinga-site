// The Campaign as a map of levels. Every island is a level, and between some islands lies a night that you have to survive.
// This file only says which levels there are and how they connect. What happens inside a level is in campaign.js.
import { PLACES, ZONES, zoneAt } from "./world.js";

export const LEVELS = {};
const add = (id, name, x, y, from, more) => { LEVELS[id] = { id, name, x, y, zone: zoneAt(x, y), from, ...more }; };
// from: you may sail there once one of these levels is cleared. needs: a ship part. secret: only on the map once this flag is set.
const isle = (id, from, more = {}) => { const p = PLACES[id]; add(id, p.name, p.x, p.y, from, { place: p, ...more }); };
// Open water, no land. nights: how many you have to survive here. sky: what kind of night it is. hard: stronger or weaker than the rest of that sea.
const night = (id, name, x, y, from, sky, more = {}) => add(id, name, x, y, from, { night: sky, nights: 1, ...more });

// Coconut Sea
isle("coco", []); isle("gullRock", ["coco"]); isle("tangle", ["coco"]);
night("firstDark", "The First Dark", 326, 519, ["coco"], "calm", { long: 40 });
isle("crown", ["firstDark", "tangle"]); isle("raidersNest", ["firstDark"]); isle("market", ["crown"]); isle("pelican", ["gullRock", "raidersNest"]);
isle("wreckAda", ["tangle"]); isle("turtleReef", ["wreckAda"], { needs: "diving" });
isle("duckPond", ["pelican"], { secret: "path.duck" }); isle("clamGarden", ["turtleReef"], { secret: "radar" });
// Misty Waters
night("fogNight", "A Wall of Fog", 200, 482, ["crown"], "fog", { needs: "fogLamp" });
isle("lighthouse", ["fogNight"]); isle("hollowWreck", ["lighthouse"]); isle("whisperIsle", ["lighthouse"]); isle("drownedChapel", ["whisperIsle"], { needs: "diving" }); isle("clockTower", ["whisperIsle"]);
isle("ghostShip", ["hollowWreck"], { secret: "path.ghost" }); isle("oldGrove", ["whisperIsle"], { secret: "path.grove" });
// The Rust Yards
night("rustStorm", "Thunder over the Yards", 442, 505, ["crown"], "storm", { needs: "motor" });
isle("factory", ["rustStorm"]); isle("bolt", ["rustStorm"]); isle("powderFort", ["bolt"]); isle("testSite", ["powderFort", "factory"]); isle("minefield", ["bolt"], { needs: "diving" });
isle("droneHangar", ["testSite"], { secret: "radar" });
night("lanternNight", "Lights in the Water", 455, 385, ["testSite"], "lantern");
isle("nightIsle", ["lanternNight"], { secret: "lanternSeen" });
// The Rot Marsh
night("greenMoon", "Green Moon", 100, 345, ["hollowWreck"], "green", { needs: "filter" });
isle("village", ["greenMoon"]); isle("sunkenGate", ["village"], { needs: "diving" }); isle("lostCamp", ["village"]); isle("motherNest", ["village"]); isle("totemIsle", ["motherNest"]); isle("sleepers", ["motherNest"]);
// The Frozen Sea
night("whiteStorm", "The White Storm", 492, 345, ["factory"], "storm", { needs: "plow" });
isle("station", ["whiteStorm"]); isle("frozenLab", ["station"]); isle("throne", ["station"]); isle("frozenLady", ["throne"]); isle("borealis", ["throne"]); isle("iceHollow", ["borealis"], { secret: "path.ice" });
// The Burning Isles
night("ashNight", "The Night of Ash", 315, 358, ["motherNest", "throne"], "invasion", { needs: "keel", hard: -2 });
isle("smithy", ["ashNight"]); isle("forge", ["ashNight"]); isle("ashHaven", ["smithy"]); isle("obsidian", ["forge"]); isle("titanCrater", ["smithy", "forge"]); isle("greatLock", ["titanCrater"]);
// The Abyss
night("noStars", "A Night without Stars", 268, 160, ["greatLock"], "fog", { nights: 2, hard: -5 });
isle("spireC", ["noStars"]); isle("spireA", ["spireC"]); isle("spireB", ["spireC"]); isle("nameless", ["spireA"], { secret: "path.nameless" });
night("longNight", "The Longest Night", 345, 82, ["spireB", "spireA"], "storm", { nights: 2, hard: -7 });
isle("lastLight", ["longNight"]);

export const LEVEL_IDS = Object.keys(LEVELS);
// What you have to do to clear a level: the boss, everybody who guards it, a talk, or a chest.
for (const l of Object.values(LEVELS)) {
  if (l.night) { l.goal = { nights: l.nights }; continue; }
  const things = l.place.things, camps = things.filter((t) => t.t === "camp"), boss = things.find((t) => t.t === "altar"), folk = things.find((t) => t.t === "npc" && !t.when), door = things.find((t) => t.t === "machine" && t.keys);
  l.goal = l.place.goal || { ...(camps.length ? { camps: camps.map((t) => t.id) } : {}), ...(boss ? { boss: boss.id } : {}), ...(door ? { machine: door.id } : {}), ...(!camps.length && !boss && !door && folk ? { talk: folk.id } : {}) };
  if (!Object.keys(l.goal).length) l.goal = { open: things.filter((t) => t.t === "chest" || t.t === "poke").map((t) => t.id) };
  l.chests = things.filter((t) => t.t === "chest" || t.t === "dig").map((t) => t.id);
}
export const starsMax = 3;
export const dangerOf = (l) => Math.max(1, Math.ceil(ZONES[l.zone].level / 3));
