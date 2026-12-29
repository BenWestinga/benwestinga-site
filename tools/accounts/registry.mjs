// All games that can keep progress in an account. Adding a game is one more defineGame() in GAMES, see docs/accounts.md.
import * as Sim from "../../games/wreck-and-roll/sim.js";
import { LEVELS } from "../../games/wreck-and-roll/levels.js";
import { MAIN } from "../../games/wreck-and-roll/world.js";

// id never changes and is never used again for another game. slug is the folder in games/ and may change.
// upgrades: { 1: (state) => state of version 2, ... }. record(data): one line about what the server knows, or "".
export function defineGame({ maxBytes = 64 * 1024, enabled = true, upgrades = {}, record = () => "", ...game }) {
  for (let v = 1; v < game.schemaVersion; v++) if (!upgrades[v]) throw new Error(`${game.id}: no upgrade from version ${v}`);
  return Object.freeze({
    ...game, enabled, maxBytes, record,
    migrate(version, value) {
      if (!Number.isInteger(version) || version < 1 || version > game.schemaVersion) throw new Error("Unknown version");
      let state = structuredClone(value); for (let v = version; v < game.schemaVersion; v++) state = upgrades[v](state); return state;
    },
  });
}
const refuse = (text) => { throw new TypeError(text); };
export function onlyKeys(value, keys) { // exactly these, nothing else
  if (!value || typeof value !== "object" || Array.isArray(value)) refuse("Not an object");
  const mine = Object.keys(value); if (mine.length !== keys.length || !keys.every((k) => Object.hasOwn(value, k))) refuse("Unknown or missing field");
  return value;
}

/* ---------- Wreck & Roll: where you stopped in the Campaign (auto) and where this level began (checkpoint) ---------- */
function campaign(text) {
  if (text === null) return null;
  if (typeof text !== "string" || text.length > 320000) refuse("Not a saved Campaign");
  const S = Sim.unpack(text), whole = (n, min, max) => Number.isFinite(n) && n >= min && n <= max;
  if (S.mode !== "campaign" || !S.sea || !Object.hasOwn(LEVELS, S.sea.level) || S.cheat) refuse("Not a saved Campaign");
  if (!Object.keys(S.sea.clear).every((id) => Object.hasOwn(LEVELS, id)) || !whole(S.lvl, 1, 500) || !whole(S.time, 0, 1e8) || !whole(S.night, 0, 1e5)) refuse("Impossible values");
  if (S.players.length < 1 || S.players.length > 2 || !S.players.every((p) => whole(p.hp, 0, 1e5) && whole(p.x, -1e4, 1e4) && whole(p.y, -1e4, 1e4))) refuse("Impossible players");
  if (S.blocks.size > 4000 || S.floor.size > 4000 || S.mobs.length > 400 || S.loot.length > 2000 || !Object.values(S.items).every((n) => whole(n, 0, 1e7))) refuse("Impossible raft");
  return S;
}
export const wreckAndRoll = defineGame({
  id: "wreck-and-roll", slug: "wreck-and-roll", title: "Wreck & Roll", schemaVersion: 1,
  maxBytes: 768 * 1024, // two whole rafts with the sea around them; a big one is about 150 KB
  initial: () => ({ auto: null, checkpoint: null }),
  validate(value) { onlyKeys(value, ["auto", "checkpoint"]); campaign(value.auto); campaign(value.checkpoint); return { auto: value.auto, checkpoint: value.checkpoint }; },
  summarize(state) {
    const S = campaign(state.auto ?? state.checkpoint); if (!S) return { label: "Campaign nog niet begonnen", completed: false };
    const levels = Object.keys(S.sea.clear).length, chapters = MAIN.filter((id) => S.sea.quests[id] === 2).length, completed = chapters === MAIN.length;
    return { label: `Campaign: ${levels} ${levels === 1 ? "eiland" : "eilanden"} vrij · ${completed ? "uitgespeeld" : `hoofdstuk ${chapters + 1} van ${MAIN.length}`}`, completed };
  },
  record: (data) => { const p = data.p, n = Object.keys(p.ach).length; return [p.best.endless && `Endless: nacht ${p.best.endless}`, n && `${n} ${n === 1 ? "prestatie" : "prestaties"}`].filter(Boolean).join(" · "); },
});

export const GAMES = [wreckAndRoll];
