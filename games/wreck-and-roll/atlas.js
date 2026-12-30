// The atlas in the main menu: everything that exists in the game, with pictures and where to get it.
import { ITEMS, CROPS, BLOCKS, GEAR, RECIPES, MONSTERS, VARIANTS, UPGRADES, WARES, OLD } from "./data.js";
import { RARITY } from "./blueprints.js";
import { PLACES, ZONES, zoneAt } from "./world.js";

const TABS = {
  monsters: ["Monsters", "mob:crab:normal"], blocks: ["Blocks", "wallStone"], weapons: ["Weapons", "cutlass"], armor: ["Armor", "chest.iron"], specials: ["Special", "bomb"],
  food: ["Food", "tomatoSoup"], plants: ["Plants", "tomato"], materials: ["Materials", "iron"], upgrades: ["Upgrades", "heartNecklace"],
};
const WAYS = { run: "Bites and runs away", circle: "Walks around you, then runs in", dive: "Swims under your raft and comes up next to you", swoop: "Flies high over walls and dives down", shell: "Hides in its shell when you hit it. Wait until it comes out" };
const HABITS = { fly: "Flies over walls", ranged: "Shoots from a distance", charge: "Charges at you", explode: "Explodes", split: "Splits in two", zigzag: "Moves in zigzags", smash: "Smashes blocks", hop: "Jumps", water: "Stays in the water and shoots", boat: "Brings raiders until you sink it. You can walk on it", swarm: "Comes in groups", healer: "Heals other monsters" };

// Where something lives or grows in the Campaign.
const homes = (id) => { const list = Object.values(ZONES).filter((z) => z.mobs.includes(id)).map((z) => z.name); for (const p of Object.values(PLACES)) if (!p.hidden) for (const t of p.things) if (t.boss === id || t.guards?.includes(id)) list.push(t.boss ? p.name : ZONES[zoneAt(p.x, p.y)].name); return [...new Set(list)].slice(0, 4).join(", "); };
const lies = (id) => Object.values(ZONES).filter((z) => z.finds[id]).map((z) => z.name);
// known(id): did this player ever see it? Everything else is a question mark.
export function createAtlas(ui, known) {
  const { el, pic, button } = ui;
  let tab = "monsters", chosen = null, detail;
  const pictures = (cost) => el("div", "cost", ...Object.entries(cost).map(([id, n]) => { const s = el("span", "", pic(id), n ? String(n) : ""); s.dataset.tip = s.title = ITEMS[id].name; return s; }));
  const place = ([at, lvl]) => at === "hand" ? "Make it anywhere" : `Made at the ${BLOCKS[at].name}${lvl > 1 ? `, level ${lvl}` : ""}`;
  const stats = (...list) => el("div", "stats", ...list.filter(Boolean).map((t) => el("span", "", t)));

  // Every entry: picture, name, and what to show when you click it.
  function entry(id, name, show, cls = "", key = id) { return { id, name, show, cls, seen: known(key) }; }
  function itemFacts(id) {
    const it = ITEMS[id], ways = Object.values(RECIPES).filter((q) => q.out === id), text = ui.textOf(id), numbers = ui.facts(id), out = [];
    if (text) out.push(el("p", "", text));
    if (numbers.length) out.push(el("div", "stats", ...numbers));
    if (it.blueprint) { const tag = el("i", "rarity", `${RARITY[it.blueprint][0]} blueprint required`); tag.style.background = RARITY[it.blueprint][1]; out.push(tag); }
    if (WARES[id]) { const s = el("div", "cost", el("span", "", pic("coin"), String(WARES[id][0]))); out.push(el("p", "", "Endless: the merchant sells it"), s); }
    const lands = lies(id); if (lands.length) out.push(el("p", "", `Campaign: lies on islands in ${lands.join(", ")}`));
    if (it.odds && it.night < 99 && it.kind !== "coin") out.push(el("p", "", `Dropped by monsters from night ${it.night}`));
    const by = Object.values(MONSTERS).filter((m) => m.loot.includes(id)).map((m) => m.name);
    if (by.length) out.push(el("p", "", `Most often from: ${by.slice(0, 8).join(", ")}`));
    for (const r of ways) out.push(el("p", "", `${place(r.need)}${r.n > 1 ? ` (makes ${r.n})` : ""}`), pictures(r.cost));
    for (const c of Object.values(CROPS)) if (c.gives === id) out.push(el("p", "", `Grows in a Planter in ${c.days} days, with water every day`));
    return out;
  }
  const itemEntry = (id) => entry(id, ITEMS[id].name, () => itemFacts(id));
  function monsterEntry(id) {
    const m = MONSTERS[id];
    return entry(`mob:${id}:normal`, m.name, () => {
      const kinds = el("div", "kinds", ...(m.boss || m.sea ? [] : Object.entries(VARIANTS)).filter(([v]) => v !== "normal").map(([v, d]) => el("div", "", pic(`mob:${id}:${v}`), d.name, el("small", "", `Night ${Math.max(d.night, m.night)}`))));
      return [stats(`HP ${m.hp}`, `Damage ${m.dmg}`, m.sea ? "Only in the Campaign" : m.boss ? "Boss" : m.night > 90 ? "" : `From night ${m.night}`, ...Object.keys(HABITS).filter((h) => m[h]).map((h) => HABITS[h]), WAYS[m.way], m.goal === "build" ? "Wants to break your raft" : m.goal ? "Only wants you" : ""),
        ...(homes(id) ? [el("p", "", `Campaign: ${homes(id)}`)] : []), el("p", "", "Often drops"), pictures(Object.fromEntries(m.loot.map((l) => [l, 0]))), kinds];
    }, m.boss ? "boss" : "");
  }
  function sections() {
    const by = (test) => Object.values(ITEMS).filter((it) => it.blueprint !== "secret" && it.id !== "helm" && !OLD.has(it.id) && test(it)).map((it) => itemEntry(it.id)), gear = (slot) => by((it) => GEAR[it.id]?.slot === slot);
    if (tab === "monsters") { const ids = Object.keys(MONSTERS).filter((id) => !MONSTERS[id].secret); return [["Monsters", ids.filter((id) => !MONSTERS[id].boss).map(monsterEntry)], ["Bosses", ids.filter((id) => MONSTERS[id].boss).map(monsterEntry)]]; }
    if (tab === "blocks") { const some = (test) => by((it) => BLOCKS[it.id] && test(BLOCKS[it.id])), fights = (b) => b.dmg || b.trap || b.turret; return [["Walls and floor", some((b) => b.wall || b.form === "floor")], ["Traps and machines", some(fights)], ["Useful things", some((b) => !b.wall && b.form !== "floor" && !fights(b))]]; }
    if (tab === "weapons") return [["Close", by((it) => GEAR[it.id]?.slot === "weapon" && !GEAR[it.id].ranged)], ["From a distance", by((it) => GEAR[it.id]?.ranged)]];
    if (tab === "armor") return [["Helmets", gear("helmet")], ["Armor", gear("chest")], ["Boots", gear("boots")], ["Wear one of these", gear("trinket")]];
    if (tab === "specials") return [["Use them from your hotbar", by((it) => it.kind === "special")], ["Tools", by((it) => it.kind === "tool")]];
    if (tab === "food") return [["Food", by((it) => it.kind === "food")]];
    if (tab === "materials") return [["Materials", by((it) => it.kind === "mat")], ["Parts for machines", by((it) => it.kind === "part")]];
    if (tab === "plants") return [["Seeds", Object.entries(CROPS).filter(([id]) => !OLD.has(id)).map(([id, c]) => entry(`${id}Seed`, ITEMS[c.gives].name, () => [stats(`Ready in ${c.days} days`, `Gives ${c.n}`), el("p", "", `Seeds drop from night ${c.night}. Plant them in a Planter and give them water every day.`), pictures({ [c.gives]: c.n })]))]];
    return [["Pick one every time you level up", Object.values(UPGRADES).map((u) => entry(u.icon, u.name, () => [el("p", "", u.text), stats(u.max < 99 ? `Up to ${u.max} times` : "As often as you like", u.rare && "Rare")], u.rare ? "rare" : "", `up:${u.id}`))]];
  }
  function choose(e, cell) {
    chosen?.classList.remove("on"); chosen = cell; cell.classList.add("on");
    detail.replaceChildren(...(e.seen ? [pic(e.id, 360), el("div", "what", el("b", "", e.name), ...e.show())] : [el("div", "mystery", "?"), el("div", "what", el("b", "", "Not found yet"), el("p", "", tab === "monsters" ? "You have never met this one." : tab === "upgrades" ? "You have never been offered this one." : "You have never held this."))]));
    detail.scrollTop = 0;
  }
  function show(audio, back) {
    const tabs = el("div", "tabs"), list = el("div", "all"), sheet = el("div", "sheet atlas", el("header", "", el("h1", "", "Atlas"), button("✕", "round red", () => { audio.play("click"); back(); })));
    sheet.querySelector("header button").setAttribute("aria-label", "Close");
    detail = el("div", "detail");
    const fill = () => {
      list.replaceChildren(); chosen = null; let first = null;
      for (const [title, entries] of sections()) list.append(el("h3", "", `${title} (${entries.filter((e) => e.seen).length}/${entries.length})`), el("div", "grid", ...entries.map((e) => {
        const c = button("", `cell ${e.seen ? e.cls : "mystery"}`, () => { audio.play("click"); choose(e, c); });
        c.setAttribute("aria-label", e.seen ? e.name : "Not found yet"); if (e.seen) { c.title = e.name; ui.lazy(c, e.id, 160); } else c.append("?"); if (!first || e.seen && !first[0].seen) first = [e, c]; return c;
      })));
      list.scrollTop = 0; choose(...first);
      for (const t of tabs.children) t.classList.toggle("on", t.dataset.tab === tab);
    };
    for (const [id, [name, picture]] of Object.entries(TABS)) { const t = button("", "", () => { tab = id; audio.play("click"); fill(); }); t.dataset.tab = id; t.append(pic(picture), name); tabs.append(t); }
    sheet.append(tabs, el("div", "pages", list, detail));
    document.getElementById("modal").replaceChildren(sheet); document.getElementById("modal").hidden = false;
    fill();
  }
  return { show };
}
