// Everything you read and press in the Campaign: people, trading, quests, ship parts, the bounty board and the map.
import { ITEMS, MONSTERS, BLOCKS } from "./data.js";
import { PARTS, PLACES, QUESTS, MAIN, EVENTS, KEYS, RELICS, SNAGS } from "./world.js";
import { LEVELS } from "./levels.js";
import * as Sea from "./campaign.js";
import * as Sim from "./sim.js";

export const SKIES = { clear: "Clear sky", rain: "Rain: plants grow faster", wind: "Strong wind: you sail faster" };
export function createSeaUi(ui, api) {
  const { el, button, pic, costOf } = ui;
  const goods = (o) => el("div", "goods", ...Object.entries(o).map(([id, n]) => { const s = el("span", "", pic(id), `${n} ${ITEMS[id].name}`); return s; }));
  const doing = (text, cls, on, run) => { const b = button(text, cls, () => { run(); ui.render(); }); b.disabled = !on; return b; };
  function meter(id) { // how far you are with a quest
    const goal = Sea.goalOf(api.game(), id), box = el("div", "meters");
    for (const [name, a, b] of goal.list) if (b > 1 || name) box.append(el("div", "meter", el("i"), el("span", "", `${name ? `${name} ` : ""}${a}/${b}`))), box.lastChild.firstChild.style.width = `${a / b * 100}%`;
    return [box, goal.done];
  }
  const bpLine = (id) => el("p", "drawing", `And a blueprint: ${ITEMS[id].name}`);
  function questCard(id) {
    const S = api.game(), q = QUESTS[id], card = el("div", `quest ${q.kind}`), [bars] = meter(id); card.append(el("b", "", q.name), el("p", "", q.text)); if (S.sea.quests[id]) card.append(bars);
    if (q.reward) card.append(el("small", "", "You get"), goods(q.reward)); if (q.bp && !S.bps.includes(q.bp)) card.append(bpLine(q.bp));
    return card;
  }
  const thing = (id) => id === "merchant" ? { t: "npc", id, name: "Salty Gus", look: "fisher", ...Sea.MERCHANT, trades: ["here"] } : id === "stranger" ? stranger() : Sea.findThing(id);
  function stranger() { const S = api.game(); for (const p of Sea.nearPlaces(S)) { const t = Sea.thingsOf(S, p).find((q) => q.id === "stranger"); if (t) return t; } return null; }

  /* ---------- Conversations: you choose what you say ---------- */
  let chat = null, replies = [], at = 0, turns = 0; // replies: what you can say now; at: the one you have chosen with the keys
  const met = new Set();
  const next = (step, said = chat.said) => { Object.assign(chat, { step, said }); at = 0; turns++; ui.render(); };
  function answers(list) { // [text, what happens, possible]
    replies = list; at = Math.min(at, list.length - 1);
    return el("div", "answers", ...list.map(([text, run, can = true], i) => { const b = button("", `answer${i === at ? " on" : ""}`, () => { at = i; answer(); }); b.append(el("kbd", "", String(i + 1)), text); b.disabled = !can; return b; }));
  }
  function answer(i = at) { const r = replies[i]; if (r && r[2] !== false) r[1](); }
  const bye = [ "I gotta go", () => ui.close() ];
  // At most one job at a time, so nobody buries you in work.
  const jobOf = (t) => { const s = api.game().sea; return (t.quests || []).find((id) => s.quests[id] === 1) || (t.quests || []).find((id) => !s.quests[id]); };
  const STEPS = {
    start(t) {
      const S = api.game(), job = jobOf(t), busy = job && S.sea.quests[job] === 1, ready = busy && Sea.goalOf(S, job).done;
      return [answers([
        ...(job ? [[ready ? "I did what you asked" : busy ? "About your job…" : "Do you need help?", () => next("job", busy ? ready ? "Really? Show me!" : "How is it going?" : QUESTS[job].say)]] : []),
        ...(t.trades ? [["What do you sell?", () => next("shop", "Have a look. Fresh goods every day.")]] : []),
        ...(t.ask?.length ? [["Tell me more", () => next("ask", "What do you want to know?")]] : []), bye])];
    },
    ask: (t) => [answers([...t.ask.map(([q, a]) => [q, () => next("ask", a)]), ["Something else", () => next("start", "Yes?")], bye])],
    job(t) {
      const id = jobOf(t); if (!id) return STEPS.start(t); const on = api.game().sea.quests[id] === 1, done = on && Sea.goalOf(api.game(), id).done;
      return [questCard(id), answers(on ? [["Here you are", () => { api.act("quest", id); next("start", "Thank you! I will not forget this."); }, done], ["Not yet", () => next("start", "No hurry.")], bye]
        : [["I will do it", () => { api.act("quest", id); next("start", "Wonderful! Be careful out there."); }], ["Not now", () => next("start", "Maybe later, then.")], bye])];
    },
    shop: (t) => { const S = api.game(); return [...Sea.deals(S, t).map((d, i) => el("div", "deal", costOf(d.give), el("span", "arrow", "➜"), goods(d.get), doing(d.left > 0 ? `Trade (${d.left})` : "Sold out", "", d.left > 0 && Sim.canPay(S, d.give), () => api.act("trade", t.id, i)))), answers([["Something else", () => next("start", "Yes?")], bye])]; },
  };

  const pages = {
    talk: () => [el("p", "said", chat.said), ...STEPS[chat.step](chat.t)],
    machine(t) { const S = api.game(), ok = Sim.canPay(S, t.cost); return [el("p", "said", t.look === "spire" ? "It is cold and dark. It seems to be thirsty." : "It does not work. It needs parts."), costOf(t.cost), answers([["Use these", () => { api.act("touch", t.id, 1); ui.close(); }, ok], ["Leave it", () => ui.close()]])]; },
    snag(t) { const S = api.game(), n = SNAGS[t.look], can = [...n.items.filter((id) => S.items[id] > 0), ...n.gear.filter((id) => S.gear[id])]; return [el("p", "said", n.text), el("div", "goods", ...(can.length ? can : [n.items[0]]).map((id) => el("span", "", pic(id), ITEMS[id].name))), answers([[can.length ? n.act : `You need a ${ITEMS[n.items[0]].name}`, () => { api.act("touch", t.id, 1); ui.close(); }, can.length > 0], ["Leave it", () => ui.close()]])]; },
    altar(t) { const m = MONSTERS[t.boss]; return [el("p", "said", `Something is waiting here: ${m.name}. Eat first, and know the way back to your raft.`), answers([["Wake it up", () => { api.act("touch", t.id, 1); ui.close(); }], ["Not now", () => ui.close()]])]; },
    board() {
      const S = api.game(), b = S.sea.bounty, leave = ["Walk on", () => ui.close()]; if (!b) return [el("p", "said", "Nothing today. Come back later."), answers([leave])];
      const done = b.have >= b.n, bar = el("div", "meter", el("i"), el("span", "", `${b.have}/${b.n}`)); bar.firstChild.style.width = `${b.have / b.n * 100}%`;
      return [el("p", "said", b.paid ? "Thank you! A new note will hang here in a few days." : `Wanted: ${b.n} times ${MONSTERS[b.who].name}. By day or by night, everywhere.`), pic(`mob:${b.who}:normal`), bar, answers([...(b.paid ? [] : [["Collect the reward", () => { api.act("bounty"); ui.render(); }, done]]), leave])];
    },
    event() { return [el("p", "said", "Ahoy! Our mast is broken. With some wood we could sail home."), costOf({ wood: 6 }), answers([["Take this wood", () => { api.act("touch", "event", 1); ui.close(); }, Sim.canPay(api.game(), { wood: 6 })], bye])]; },
  };
  const sign = () => { const S = api.game(), s = S.sea; return JSON.stringify([S.items, s.quests, s.sold, s.parts, s.bounty, s.done, S.day, turns]); };
  return {
    mini: api.mini, answer,
    choose(d) { const n = replies.length; if (!n) return; for (let i = 0; i < n; i++) { at = (at + d + n) % n; if (replies[at][2] !== false) break; } document.querySelectorAll("#panel .answer").forEach((b, i) => b.classList.toggle("on", i === at)); },
    talk(id) {
      at = 0; if (id === "event") return ui.page("A ship in need", "ship:mast", pages.event, sign, "talk");
      const t = thing(id); if (!t) return;
      if (t.t === "board") return ui.page("Bounty board", "thing:note", pages.board, sign, "talk");
      if (t.t === "machine") return ui.page(t.name, `thing:${t.look || "machine"}`, () => pages.machine(t), sign, "talk");
      if (t.t === "snag") return ui.page(SNAGS[t.look].name, `thing:${t.look}`, () => pages.snag(t), sign, "talk");
      if (t.t === "altar") return ui.page(t.name, "thing:altar", () => pages.altar(t), sign, "talk");
      chat = { t, step: "start", said: t.hi[met.has(id) ? 1 : 0] || t.hi[0] }; met.add(id); ui.page(t.name, `thing:${t.look}`, pages.talk, sign, "talk");
    },
    read(e) { at = 0; ui.page(e.title, "thing:note", () => [el("p", "said", e.text), answers([["OK", () => ui.close()]])], () => "", "talk"); },
    // Two extra pages in your bag.
    ship() {
      const S = api.game(), here = Sim.near(S, api.me(), "table"), out = [el("p", "", here ? "Parts stay on your raft for the whole Campaign." : "Stand next to a Crafting Table to make these.")];
      for (const [id, d] of Object.entries(PARTS)) { const have = S.sea.parts[id], cost = Sea.partCost(S, id), row = el("div", `part${have ? " have" : ""}`, pic(`ship:${id}`), el("div", "", el("b", "", d.name), el("p", "", d.text), ...(have ? [] : [costOf(cost)]))); row.append(have ? el("span", "done", "✓") : doing("Make", "", here && Sim.canPay(S, cost), () => api.act("part", id))); out.push(row); }
      return out;
    },
    quests() {
      const S = api.game(), s = S.sea, main = MAIN.find((id) => s.quests[id] === 1), side = Object.keys(s.quests).filter((id) => QUESTS[id].kind !== "main" && s.quests[id] === 1), found = [...Object.keys(KEYS).filter((k) => s.flags[k]).map((k) => KEYS[k]), ...Object.keys(RELICS).filter((k) => s.flags[`relic.${k}`]).map((k) => RELICS[k][0])];
      const e = s.event, chapter = MAIN.filter((id) => s.quests[id] === 2).length;
      return [el("h3", "", main ? `Chapter ${chapter + 1} of ${MAIN.length}` : "The Campaign is finished. The sea is still yours."), ...(main ? [questCard(main)] : []), ...(side.length ? [el("h3", "", "Jobs for others"), ...side.map((id) => questCard(id))] : []),
        el("h3", "", "Today"), el("p", "", `${SKIES[s.sky]}.`), ...(e ? [el("p", "", `${EVENTS[e.kind].name}${e.kind === "raid" ? ` on ${PLACES[e.place].name}` : ""}.`)] : []),
        ...(s.bounty && !s.bounty.paid ? [el("p", "", `Bounty: ${MONSTERS[s.bounty.who].name} ${s.bounty.have}/${s.bounty.n}`)] : []), ...(found.length ? [el("h3", "", "Things you carry"), el("p", "", found.join(", "))] : [])];
    },
    tracker(S) { const s = S.sea, l = LEVELS[s.level]; if (!s.clear[l.id] || s.again) { const [what, a, b] = Sea.goalsOf(S, l.id).find(([, x, y]) => x < y) || ["Done", 1, 1]; return [l.name, what + (b > 1 ? ` (${a}/${b})` : "")]; } const id = MAIN.find((q) => s.quests[q] !== 2); if (!id) return ["Free", "The sea is yours"]; const g = Sea.goalOf(S, id).list[0], q = QUESTS[id]; return [`Chapter ${MAIN.indexOf(id) + 1}`, q.text + (g && g[2] > 1 ? ` (${g[1]}/${g[2]})` : "")]; },
  };
}
