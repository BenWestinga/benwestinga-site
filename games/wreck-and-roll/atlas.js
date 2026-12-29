// The atlas in the main menu: everything that exists in the game, with pictures and where to get it.
import { ITEMS, CROPS, BLOCKS, FORMS, GEAR, RECIPES, MONSTERS, VARIANTS, UPGRADES } from "./data.js";

const TABS = {
  monsters: ["Monsters", "mob:crab:normal"], blocks: ["Blocks", "bricks.brick"], stations: ["Stations", "table"], weapons: ["Weapons", "sword.iron"],
  armor: ["Armor", "chest.iron"], food: ["Food", "fishStew"], plants: ["Plants", "tomato"], materials: ["Materials", "iron"], upgrades: ["Upgrades", "pearl"],
};
const HABITS = { fly: "Flies over walls", ranged: "Shoots from a distance", charge: "Charges at you", explode: "Explodes", split: "Splits in two", zigzag: "Moves in zigzags", smash: "Smashes blocks" };

export function createAtlas(ui) {
  const { el, pic, button } = ui;
  let tab = "monsters", chosen = null, detail;
  const pictures = (cost) => el("div", "cost", ...Object.entries(cost).map(([id, n]) => { const s = el("span", "", pic(id), n ? String(n) : ""); s.dataset.tip = s.title = ITEMS[id].name; return s; }));
  const place = ([at, lvl]) => at === "hand" ? "Make it anywhere" : `Made at the ${BLOCKS[at].name}${lvl > 1 ? `, level ${lvl}` : ""}`;
  const stats = (...list) => el("div", "stats", ...list.filter(Boolean).map((t) => el("span", "", t)));

  // Every entry: picture, name, and what to show when you click it.
  function entry(id, name, show, cls = "") { return { id, name, show, cls }; }
  function itemFacts(id) {
    const it = ITEMS[id], made = RECIPES.filter((r) => r.out === id), grown = Object.values(CROPS).filter((c) => c.gives === id), out = [];
    if (it.heal) out.push(stats(`Heals ${it.heal}`, it.buff && `Bonus for ${it.buff[2]} seconds`));
    if (it.odds) out.push(el("p", "", `Dropped by monsters from night ${it.night}`));
    const by = Object.values(MONSTERS).filter((m) => m.loot.includes(id)).map((m) => m.name);
    if (by.length) out.push(el("p", "", `Most often from: ${by.join(", ")}`));
    for (const r of made) out.push(el("p", "", `${place(r.need)}${r.n > 1 ? ` (makes ${r.n})` : ""}`), pictures(r.cost));
    for (const c of grown) out.push(el("p", "", `Grows in a Planter in ${c.days} days`));
    return out;
  }
  const blockEntry = (b) => entry(b.id, b.name, () => [stats(b.hp ? `HP ${b.hp}` : "", ...(FORMS[b.form]?.info?.(b.power) || []).map(([n, v]) => `${n} ${Math.round(v)}`)), el("p", "", place(b.need)), pictures(b.cost)]);
  const gearEntry = (g) => entry(g.id, g.name, () => [g.slot === "weapon" ? stats(`Damage ${g.dmg}`, `Speed ${g.rate.toFixed(1)}`, `Reach ${g.reach}`) : stats(`Blocks ${Math.round(g.guard * 100)}% of damage`), el("p", "", place(g.need)), pictures(g.cost)]);
  const itemEntry = (id) => entry(id, ITEMS[id].name, () => itemFacts(id));
  function monsterEntry(id) {
    const m = MONSTERS[id];
    return entry(`mob:${id}:normal`, m.name, () => {
      const kinds = el("div", "kinds", ...(m.boss ? [] : Object.entries(VARIANTS)).filter(([v]) => v !== "normal").map(([v, d]) => el("div", "", pic(`mob:${id}:${v}`), d.name, el("small", "", `Night ${Math.max(d.night, m.night)}`))));
      return [stats(`HP ${m.hp}`, `Damage ${m.dmg}`, m.boss ? `Boss of night ${m.night}` : `From night ${m.night}`, ...Object.keys(HABITS).filter((h) => m[h]).map((h) => HABITS[h])),
        el("p", "", "Often drops"), pictures(Object.fromEntries(m.loot.map((l) => [l, 0]))), kinds];
    }, m.boss ? "boss" : "");
  }
  function sections() {
    const all = Object.keys(ITEMS), by = (kind) => all.filter((id) => ITEMS[id].kind === kind).map(itemEntry), gear = (test) => Object.values(GEAR).filter(test).map(gearEntry);
    const group = (list, key) => Object.entries(Object.groupBy(list, key));
    if (tab === "monsters") { const ids = Object.keys(MONSTERS); return [["Monsters", ids.filter((id) => !MONSTERS[id].boss).map(monsterEntry)], ["Bosses", ids.filter((id) => MONSTERS[id].boss).map(monsterEntry)]]; }
    if (tab === "blocks") return Object.entries(FORMS).map(([f, form]) => [form.name, Object.values(BLOCKS).filter((b) => b.form === f).map(blockEntry)]);
    if (tab === "stations") return [["Stations", Object.values(BLOCKS).filter((b) => b.station).map(blockEntry)]];
    if (tab === "weapons") return group(gear((g) => g.slot === "weapon"), (e) => `${GEAR[e.id].name.split(" ").at(-1)}s`);
    if (tab === "armor") return group(gear((g) => g.slot !== "weapon"), (e) => ({ helmet: "Helmets", chest: "Chestplates", boots: "Boots" })[GEAR[e.id].slot]);
    if (tab === "food") return [["Food", by("food")]];
    if (tab === "materials") return [["Materials", by("mat")]];
    if (tab === "plants") return [["Seeds", Object.entries(CROPS).map(([id, c]) => entry(`${id}Seed`, c.name, () => [stats(`Ready in ${c.days} days`, `Gives ${c.n}`), el("p", "", `Seeds drop from night ${c.night}. Plant them in a Planter.`), pictures({ [c.gives]: c.n })]))]];
    return [["Pick one every time you level up", Object.entries(UPGRADES).map(([id, u]) => entry(ui.upgradeIcon[id], u.name, () => [el("p", "", u.text), stats(u.max < 99 ? `Up to ${u.max} times` : "As often as you like", u.rare && "Rare")], u.rare ? "rare" : ""))]];
  }
  function choose(e, cell) {
    chosen?.classList.remove("on"); chosen = cell; cell.classList.add("on");
    detail.replaceChildren(pic(e.id), el("div", "what", el("b", "", e.name), ...e.show()));
    detail.scrollTop = 0;
  }
  function show(audio, back) {
    const tabs = el("div", "tabs"), list = el("div", "all"), sheet = el("div", "sheet atlas", el("header", "", el("h1", "", "Atlas"), button("✕", "round red", () => { audio.play("click"); back(); })));
    sheet.querySelector("header button").setAttribute("aria-label", "Close");
    detail = el("div", "detail");
    const fill = () => {
      list.replaceChildren(); chosen = null; let first = null;
      for (const [title, entries] of sections()) list.append(el("h3", "", `${title} (${entries.length})`), el("div", "grid", ...entries.map((e) => {
        const c = button("", `cell ${e.cls}`, () => { audio.play("click"); choose(e, c); });
        c.setAttribute("aria-label", e.name); c.title = e.name; ui.lazy(c, e.id); first ||= [e, c]; return c;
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
