// Everything you can earn to look different. It never makes you stronger. Used by the browser and by the server.
// How you get each thing is in progress.js: every reward belongs to one achievement or account level.
export const OUTFITS = {
  captain: { name: "Captain's coat", shirt: "#26305a", pants: "#e8e4dc", trim: "#e0ab35", shine: "metal", cape: "#1c2445" },
  marsh: { name: "Swamp cloak", shirt: "#4d6a2c", pants: "#3a3224", trim: "#b6d957", cape: "#38501f" },
  frost: { name: "Frost armor", shirt: "#bfe6f2", pants: "#5a87a8", trim: "#ffffff", shine: "wet", cape: "#8fcbe4" },
  molten: { name: "Molten plate", shirt: "#2f211f", pants: "#241a18", trim: "#ff7a2a", shine: "glow", cape: "#7a1f12" },
  ghostly: { name: "Ghost robe", shirt: "#9fd8d0", pants: "#6fa9a8", trim: "#dffcf5", shine: "glow", cape: "#bfeee6" },
  royal: { name: "Royal robe", shirt: "#7a1f3a", pants: "#3a1224", trim: "#ffd24a", shine: "metal", cape: "#c21f3a" },
  abyss: { name: "Abyss suit", shirt: "#1a1438", pants: "#120e28", trim: "#9a7aff", shine: "glow", cape: "#2a1f5a" },
};
export const HATS = { "Diver helmet": 1, "Horned helmet": 1, "Tide crown": 1, "Storm cloud": 1, "Golden duck": 1, "Halo of the deep": 1 };
export const SKINS = { // colours for the weapon in your hand
  golden: { name: "Golden weapons", color: "#ffd873", glow: "#5a3a00", power: .5 }, frozen: { name: "Frozen weapons", color: "#bfeeff", glow: "#2f8fb8", power: .8 },
  burning: { name: "Burning weapons", color: "#ff9a6a", glow: "#ff3a00", power: .8 }, toxic: { name: "Toxic weapons", color: "#c4f28a", glow: "#3f8a10", power: .8 },
  abyssal: { name: "Weapons of the Abyss", color: "#a58aff", glow: "#5a20ff", power: 1 },
};
export const COLORS = { sea: ["Sea blue name", "#6fe0ff"], mint: ["Mint name", "#8dffb0"], gold: ["Golden name", "#ffd23d"], crimson: ["Crimson name", "#ff6a6a"], violet: ["Violet name", "#c79aff"], ember: ["Ember name", "#ff9a45"] };
export const FRAMES = { wood: "Driftwood frame", coral: "Coral frame", frost: "Frost frame", gold: "Golden frame", storm: "Storm frame", fire: "Burning frame", abyss: "Abyss frame", lantern: "Lantern frame" }; // drawn in style.css
export const TITLES = {
  castaway: "Castaway", carpenter: "Raft Builder", cook: "Ship's Cook", explorer: "Explorer", hunter: "Monster Hunter", unbroken: "The Unbroken", eternal: "Eternal Survivor", stormbreaker: "Stormbreaker", oceanMaster: "Ocean Master",
  collector: "Blueprint Collector", abyssKing: "King of the Abyss", lastMan: "Last Man Standing", forgotten: "The Forgotten", duelist: "Duelist", friend: "Good Company", secretive: "Keeper of Secrets", squeak: "Friend of the Duck", legend: "Living Legend",
};
export const BADGES = { crab: ["Crab badge", "mob:crab:golden"], wall: ["Wall badge", "wallStone"], soup: ["Soup badge", "tomatoSoup"], compass: ["Compass badge", "starCompass"], bomb: ["Bomb badge", "bomb"], coin: ["Coin badge", "luckyCoin"], skull: ["Pirate badge", "angryMask"], heart: ["Heart badge", "heartNecklace"], star: ["Star badge", "star"], duck: ["Duck badge", "duck"], crown: ["Crown badge", "mob:kingCrab:normal"], eye: ["Eye badge", "krakenEye"] };
export const SAILS = { crimson: ["Crimson sail", "#c22f3a"], black: ["Black sail", "#23202a"], gold: ["Golden sail", "#f0c040"], mint: ["Marsh sail", "#8fcf6a"], violet: ["Sail of the Abyss", "#6a4ad0"] };
export const RAFTS = { dark: ["Tarred planks", "#8a7468"], pale: ["Bleached planks", "#ffffff", 1.45], red: ["Mahogany planks", "#e08a6a"], gold: ["Gilded planks", "#ffd070", 1.25], abyss: ["Planks from the deep", "#8f86ff"] };
export const LIGHTS = { blue: ["Blue light", "#7fb8ff"], green: ["Green light", "#9dff8a"], pink: ["Pink light", "#ff9ad0"], violet: ["Violet light", "#b58aff"] };
export const TRAILS = { bubbles: ["Bubble trail", "#bfeeff"], embers: ["Ember trail", "#ff8a2a"], snow: ["Snow trail", "#f4fbff"], stars: ["Star trail", "#ffe27a"], ink: ["Ink trail", "#7a5aff"] };
export const FLAGS = { silver: ["Silver flag border", "#c8d0d8"], gold: ["Golden flag border", "#ffc72e"], storm: ["Storm flag border", "#6fb8ff"], abyss: ["Abyss flag border", "#9a6aff"] };
export const FRIENDS = { crablet: "Crablet", duckling: "Duckling", parrot: "Parrot", turtlet: "Little turtle", robot: "Scrap robot", ghostling: "Ghostling" };
export const TROPHIES = { kingCrab: "King Crab", tideKing: "Old Pincer", captain: "Ghost Captain", fogCaptain: "Captain Hollow", foreman: "The Foreman", bogMother: "Bog Mother", frostKing: "Frost King", magmaTitan: "Magma Titan", colossus: "Coral Colossus", kraken: "Kraken", duckKing: "The Rubber King", leviathan: "Leviathan", deepOne: "The Deep One", forgotten: "The Forgotten" };

const named = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v.name || v]));
// kind: [title of the page, id to name]
export const KINDS = {
  title: ["Titles", TITLES], outfit: ["Outfits", named(OUTFITS)], hat: ["Hats", Object.fromEntries(Object.keys(HATS).map((k) => [k, k]))], skin: ["Weapon colors", named(SKINS)], pet: ["Friends", FRIENDS], color: ["Name colors", named(COLORS)], frame: ["Frames", FRAMES],
  badge: ["Badges", named(BADGES)], sail: ["Sails", named(SAILS)], raft: ["Raft styles", named(RAFTS)], light: ["Lights", named(LIGHTS)], trail: ["Trails", named(TRAILS)], flag: ["Flag borders", named(FLAGS)],
};
export const nameOf = (id) => { const [kind, key] = id.split(":"); return KINDS[kind]?.[1][key]; };
// Keeps only things that exist and that this account really has.
export const cleanStyle = (style, owned) => Object.fromEntries(Object.keys(KINDS).filter((k) => typeof style?.[k] === "string" && Object.hasOwn(KINDS[k][1], style[k]) && owned.has(`${k}:${style[k]}`)).map((k) => [k, style[k]]));
