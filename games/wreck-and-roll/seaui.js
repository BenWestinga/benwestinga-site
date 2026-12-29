// Everything you read and press in the Campaign: people, trading, quests, ship parts, the bounty board and the map.
import { ITEMS, MONSTERS, BLOCKS } from "./data.js";
import { PARTS, PLACES, QUESTS, MAIN, NIGHTS, EVENTS, KEYS, RELICS, ZONES } from "./world.js";
import * as Sea from "./campaign.js";
import * as Sim from "./sim.js";
import { createChart } from "./chart.js";

export const SKIES = { clear: "Clear sky", rain: "Rain: plants grow faster", wind: "Strong wind: you sail faster" };
export function createSeaUi(ui, api) {
  const { el, button, pic, costOf } = ui, chart = createChart(ui, api.act), lines = {};
  const goods = (o) => el("div", "goods", ...Object.entries(o).map(([id, n]) => { const s = el("span", "", pic(id), `${n} ${ITEMS[id].name}`); return s; }));
  const doing = (text, cls, on, run) => { const b = button(text, cls, () => { run(); ui.render(); }); b.disabled = !on; return b; };
  function meter(id) { // how far you are with a quest
    const goal = Sea.goalOf(api.game(), id), box = el("div", "meters");
    for (const [name, a, b] of goal.list) if (b > 1 || name) box.append(el("div", "meter", el("i"), el("span", "", `${name ? `${name} ` : ""}${a}/${b}`))), box.lastChild.firstChild.style.width = `${a / b * 100}%`;
    return [box, goal.done];
  }
  const bpLine = (id) => el("p", "drawing", `And a blueprint: ${ITEMS[id].name}`);
  function questCard(id, npc) {
    const S = api.game(), q = QUESTS[id], state = S.sea.quests[id], card = el("div", `quest ${q.kind}`), [bars, done] = meter(id);
    card.append(el("b", "", q.name), el("p", "", !state && q.say ? `"${q.say}"` : q.text)); if (!state) card.append(el("p", "", q.text)); else card.append(bars);
    if (q.reward) card.append(el("small", "", "You get"), goods(q.reward)); if (q.bp && !S.bps.includes(q.bp)) card.append(bpLine(q.bp));
    if (npc) card.append(!state ? doing("Accept", "", true, () => api.act("quest", id)) : doing(done ? "Hand in" : "Not finished yet", done ? "gold" : "blue", done, () => api.act("quest", id)));
    return card;
  }
  const thing = (id) => id === "merchant" ? { t: "npc", id, name: "Salty Gus", look: "fisher", lines: ["Everything is for sale. Except the boat. And me.", "I go where the wind goes. The wind has no idea either."], trades: ["here"] } : id === "stranger" ? { t: "npc", id, name: "A stranger", look: "stranger", lines: [strangerLine()] } : Sea.findThing(id);
  function strangerLine() { const S = api.game(); for (const p of Sea.nearPlaces(S)) { const t = Sea.thingsOf(S, p).find((q) => q.id === "stranger"); if (t) return t.lines[0]; } return "…"; }

  const pages = {
    talk(t, n) {
      const S = api.game(), out = [el("p", "said", `"${t.lines[n % t.lines.length]}"`)], quests = (t.quests || []).filter((id) => S.sea.quests[id] !== 2);
      if (quests.length) out.push(el("h3", "", "Jobs"), ...quests.map((id) => questCard(id, t)));
      if (t.trades) { out.push(el("h3", "", "Trade today")); Sea.deals(S, t).forEach((d, i) => { const row = el("div", "deal", costOf(d.give), el("span", "arrow", "➜"), goods(d.get), doing(d.left > 0 ? `Trade (${d.left})` : "Sold out", "", d.left > 0 && Sim.canPay(S, d.give), () => api.act("trade", t.id, i))); out.push(row); }); }
      return out;
    },
    machine(t) { const S = api.game(), ok = Sim.canPay(S, t.cost); return [el("p", "", t.look === "spire" ? "It is cold and dark. It seems to be thirsty." : "It does not work. It needs parts."), costOf(t.cost), doing("Use these", "gold", ok, () => { api.act("touch", t.id, 1); ui.close(); })]; },
    altar(t) { const m = MONSTERS[t.boss]; return [el("p", "", `Something is waiting here: ${m.name}. When you start this fight, the clock stops until it is over.`), el("p", "", "Eat first, and know the way back to your raft."), el("div", "row", doing("Wake it up", "red", true, () => { api.act("touch", t.id, 1); ui.close(); }), button("Not now", "blue", ui.close))]; },
    board() {
      const S = api.game(), b = S.sea.bounty; if (!b) return [el("p", "", "Nothing today. Come back tomorrow.")];
      const done = b.have >= b.n; return [el("p", "", b.paid ? "Thank you! A new note will hang here in a few days." : `Wanted: ${b.n} times ${MONSTERS[b.who].name}. By day or by night, everywhere.`), pic(`mob:${b.who}:normal`), el("div", "meter", el("i"), el("span", "", `${b.have}/${b.n}`)), ...(b.paid ? [] : [doing("Collect the reward", "gold", done, () => api.act("bounty"))])].map((e) => { const i = e.querySelector?.("i"); if (i) i.style.width = `${b.have / b.n * 100}%`; return e; });
    },
    event() { return [el("p", "", "Their mast is broken. With some wood they can sail home."), costOf({ wood: 6 }), doing("Give wood", "gold", Sim.canPay(api.game(), { wood: 6 }), () => { api.act("touch", "event", 1); ui.close(); })]; },
  };
  const sign = () => { const S = api.game(), s = S.sea; return JSON.stringify([S.items, s.quests, s.sold, s.parts, s.bounty, s.done, S.day]); };
  return {
    chart,
    talk(id) {
      if (id === "event") return ui.page("A ship in need", "ship:mast", pages.event, sign);
      const t = thing(id); if (!t) return; const n = lines[id] = (lines[id] ?? -1) + 1;
      if (t.t === "board") return ui.page("Bounty board", "thing:note", pages.board, sign);
      if (t.t === "machine") return ui.page(t.name, `thing:${t.look || "machine"}`, () => pages.machine(t), sign);
      if (t.t === "altar") return ui.page(t.name, "thing:altar", () => pages.altar(t), sign);
      ui.page(t.name, `thing:${t.look}`, () => pages.talk(t, n), sign);
    },
    read(e) { ui.page(e.title, "thing:note", () => [el("p", "said", e.text)], () => ""); },
    map() { const S = api.game(); ui.page(`Map · ${ZONES[S.sea.zone].name}`, "ship:telescope", () => chart.page(S), () => "", "wide"); },
    // Two extra pages in your bag.
    ship() {
      const S = api.game(), here = Sim.near(S, api.me(), "table"), out = [el("p", "", here ? "Parts stay on your raft for the whole Campaign." : "Stand next to a Crafting Table to make these.")];
      for (const [id, d] of Object.entries(PARTS)) { const have = S.sea.parts[id], cost = Sea.partCost(S, id), row = el("div", `part${have ? " have" : ""}`, pic(`ship:${id}`), el("div", "", el("b", "", d.name), el("p", "", d.text), ...(have ? [] : [costOf(cost)]))); row.append(have ? el("span", "done", "✓") : doing("Make", "", here && Sim.canPay(S, cost), () => api.act("part", id))); out.push(row); }
      return out;
    },
    quests() {
      const S = api.game(), s = S.sea, main = MAIN.find((id) => s.quests[id] === 1), side = Object.keys(s.quests).filter((id) => QUESTS[id].kind !== "main" && s.quests[id] === 1), found = [...Object.keys(KEYS).filter((k) => s.flags[k]).map((k) => KEYS[k]), ...Object.keys(RELICS).filter((k) => s.flags[`relic.${k}`]).map((k) => RELICS[k][0])];
      const e = s.event, tonight = NIGHTS[s.night], chapter = MAIN.filter((id) => s.quests[id] === 2).length;
      return [el("h3", "", main ? `Chapter ${chapter + 1} of ${MAIN.length}` : "The Campaign is finished. The sea is still yours."), ...(main ? [questCard(main)] : []), ...(side.length ? [el("h3", "", "Jobs for others"), ...side.map((id) => questCard(id))] : []),
        el("h3", "", "Today"), el("p", "", `${SKIES[s.sky]}. ${tonight.name}${tonight.text ? `: ${tonight.text.toLowerCase()}` : ""}.`), ...(e ? [el("p", "", `${EVENTS[e.kind].name}${e.kind === "raid" ? ` on ${PLACES[e.place].name}` : ""}. It is on your map.`)] : []),
        ...(s.bounty && !s.bounty.paid ? [el("p", "", `Bounty: ${MONSTERS[s.bounty.who].name} ${s.bounty.have}/${s.bounty.n}`)] : []), ...(found.length ? [el("h3", "", "Things you carry"), el("p", "", found.join(", "))] : [])];
    },
    tracker(S) { const s = S.sea, id = MAIN.find((q) => s.quests[q] === 1); if (!id) return ["Free", "The sea is yours"]; const g = Sea.goalOf(S, id).list[0], q = QUESTS[id]; return [`Chapter ${MAIN.indexOf(id) + 1}`, q.text + (g && g[2] > 1 ? ` (${g[1]}/${g[2]})` : "")]; },
  };
}
