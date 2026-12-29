// Everything you can earn to look different. It never makes you stronger. Used by the browser and by the server.
// How you get each thing is in progress.js: every reward belongs to one achievement or account level.
export const OUTFITS = {
  captain: { name: "Captain's coat", shirt: "#26305a", pants: "#e8e4dc", trim: "#e0ab35", shine: "metal", cape: "#1c2445" },
  marsh: { name: "Swamp cloak", shirt: "#4d6a2c", pants: "#3a3224", trim: "#b6d957", cape: "#38501f" },
  frost: { name: "Frost armor", shirt: "#bfe6f2", pants: "#5a87a8", trim: "#ffffff", shine: "wet", cape: "#8fcbe4" },
  molten: { name: "Blacksmith's leathers", shirt: "#4a3226", pants: "#2c2320", trim: "#b98a4a", shine: "metal", cape: "#5a2a1c" },
  ghostly: { name: "Old sailcloth", shirt: "#d8d0bc", pants: "#8a8474", trim: "#6a6252", cape: "#c9c0a8" },
  royal: { name: "Royal robe", shirt: "#7a1f3a", pants: "#3a1224", trim: "#ffd24a", shine: "metal", cape: "#c21f3a" },
  abyss: { name: "Deep sea suit", shirt: "#2f3a44", pants: "#20282f", trim: "#c98a3a", shine: "metal", cape: "#26303a" },
};
export const HATS = { "Diver helmet": 1, "Horned helmet": 1, "Tide crown": 1, "Storm cloud": 1, "Golden duck": 1, "Halo of the deep": 1 };
export const SKINS = { // the finish of the weapon in your hand
  golden: { name: "Polished brass", color: "#e8c890", glow: "#000000", power: 0 }, frozen: { name: "Brushed steel", color: "#d5dde2", glow: "#000000", power: 0 },
  burning: { name: "Blackened iron", color: "#6a6664", glow: "#000000", power: 0 }, toxic: { name: "Weathered copper", color: "#a8c4b0", glow: "#000000", power: 0 },
  abyssal: { name: "Dark walnut", color: "#8a6a52", glow: "#000000", power: 0 },
};
export const COLORS = { sea: ["Sea blue name", "#6fe0ff"], mint: ["Mint name", "#8dffb0"], gold: ["Golden name", "#ffd23d"], crimson: ["Crimson name", "#ff6a6a"], violet: ["Violet name", "#c79aff"], ember: ["Ember name", "#ff9a45"] };
export const FRAMES = { wood: "Driftwood frame", coral: "Coral frame", frost: "Frost frame", gold: "Golden frame", storm: "Storm frame", fire: "Burning frame", abyss: "Abyss frame", lantern: "Lantern frame" }; // drawn in style.css
export const TITLES = {
  castaway: "Castaway", carpenter: "Raft Builder", cook: "Ship's Cook", explorer: "Explorer", hunter: "Monster Hunter", unbroken: "The Unbroken", eternal: "Eternal Survivor", stormbreaker: "Stormbreaker", oceanMaster: "Ocean Master",
  collector: "Blueprint Collector", abyssKing: "King of the Abyss", lastMan: "Last Man Standing", forgotten: "The Forgotten", duelist: "Duelist", friend: "Good Company", secretive: "Keeper of Secrets", squeak: "Friend of the Duck", legend: "Living Legend", archivist: "Archivist", champion: "Champion", survivor8: "Last One Floating", trader: "Good Customer",
};
export const BADGES = { crab: ["Crab badge", "mob:crab:golden"], wall: ["Wall badge", "wallStone"], soup: ["Soup badge", "tomatoSoup"], compass: ["Compass badge", "starCompass"], bomb: ["Bomb badge", "bomb"], coin: ["Coin badge", "luckyCoin"], skull: ["Pirate badge", "angryMask"], heart: ["Heart badge", "heartNecklace"], star: ["Star badge", "star"], duck: ["Duck badge", "duck"], crown: ["Crown badge", "mob:kingCrab:normal"], eye: ["Eye badge", "krakenEye"] };
export const SAILS = { crimson: ["Madder red sail", "#9a4038"], black: ["Tarred sail", "#38343a"], gold: ["Ochre sail", "#c9a050"], mint: ["Moss green sail", "#7a8a62"], violet: ["Indigo sail", "#46527a"] };
export const RAFTS = { dark: ["Tarred planks", "#8a7468"], pale: ["Bleached planks", "#ffffff", 1.45], red: ["Mahogany planks", "#e08a6a"], gold: ["Honey pine planks", "#ffd8a0", 1.2], abyss: ["Ebony planks", "#6f6560"] };
export const LIGHTS = { blue: ["Moonlight", "#c4d4ee"], green: ["Candlelight", "#ffc070"], pink: ["Sunset light", "#ff9a68"], violet: ["Paper lantern light", "#ffd8a8"] };
export const TRAILS = { bubbles: ["Water drops", "#bfe4ee"], embers: ["Sparks", "#ff9a4a"], snow: ["Snow", "#f4fbff"], stars: ["Sand", "#e0cc9a"], ink: ["Leaves", "#6f9a4a"] };
export const FLAGS = { silver: ["Silver rope flag border", "#c8d0d8"], gold: ["Gold rope flag border", "#d8b04a"], storm: ["Navy flag border", "#3f5f86"], abyss: ["Dark leather flag border", "#4a3a30"] };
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
