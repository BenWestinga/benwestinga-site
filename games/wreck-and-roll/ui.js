// The bag, crafting, stations and everything else made of buttons.
import { ITEMS, BLOCKS, GEAR, RECIPES, UPGRADES, RULES, MONSTERS, GOALS, kindOf } from "./data.js";
import * as Sim from "./sim.js";
import { NIGHTS } from "./world.js";
import { LEVELS } from "./levels.js";
import { still } from "./campaign.js";
import { RARITY } from "./blueprints.js";

const $ = (id) => document.getElementById(id);
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const button = (text, cls, onClick) => { const b = el("button", cls, text); b.type = "button"; b.addEventListener("click", onClick); return b; };
const TABS = { items: ["My things", "bag"], blocks: ["Blocks", "wallStone"], weapons: ["Weapons", "cutlass"], armor: ["Armor", "chest.iron"], specials: ["Special", "bomb"], food: ["Food", "tomatoSoup"], ship: ["Ship", "ship:motor"], quests: ["Quests", "thing:note"] };

export function createUi(view, audio, api) { // api: game(), me(), act(name, ...args), slot(i), key(action), move(block), sea()
  let open = null, pageSign = "", sure = 0, free = false, tab = "blocks", chosen = null, station = null, cells = [], known = "";
  const waiting = [];
  // Pictures are drawn a few per frame, so big lists open instantly.
  function pic(id, px = 112) {
    const c = el("canvas"); c.width = c.height = px;
    if (view.hasIcon(id, px)) c.getContext("2d").drawImage(view.icon(id, px), 0, 0); else waiting.push([c, id, px]);
    return c;
  }
  const watcher = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) { watcher.unobserve(e.target); e.target.prepend(pic(e.target.dataset.id, Number(e.target.dataset.px) || 112)); } }, { rootMargin: "250px" });
  function lazy(c, id, px = 112) { c.dataset.id = id; c.dataset.px = px; if (view.hasIcon(id, px)) c.prepend(pic(id, px)); else watcher.observe(c); }
  function drawPictures(limit = 5) {
    const until = performance.now() + limit;
    while (waiting.length && performance.now() < until) { const [c, id, px] = waiting.shift(); if (c.isConnected) c.getContext("2d").drawImage(view.icon(id, px), 0, 0); }
  }
  function costOf(cost) {
    const S = api.game(), box = el("div", "cost");
    for (const [id, n] of Object.entries(cost)) {
      const s = el("span", (S.items[id] || 0) < n ? "short" : "", pic(id), `${S.items[id] || 0}/${n}`);
      s.dataset.tip = ITEMS[id].name; s.title = ITEMS[id].name; box.append(s);
    }
    return box;
  }
  const stationHere = () => station && [...api.game().blocks.values()].find((b) => b.id === station);

  /* ---------- What is in each tab ---------- */
  // You only see things made of materials you have found, so there is never too much to choose from.
  function recipes(which) {
    const S = api.game(), b = stationHere();
    return Object.values(RECIPES).filter((r) => kindOf(r.out) === which && (free || (!ITEMS[r.out].blueprint || S.bps.includes(r.out)) && Sim.unlocked(r.need, b) && (b?.type !== "campfire" || r.need[0] === "campfire") && Object.keys(r.cost).every((id) => S.seen.has(id))));
  }
  const progress = (S, cost) => { const e = Object.entries(cost); return e.reduce((sum, [id, n]) => sum + Math.min(1, (S.items[id] || 0) / n), 0) / e.length; };
  function cell(id, recipe, count) {
    const c = button("", "cell", () => choose(c.target));
    c.target = { id, recipe }; if (ITEMS[id].blueprint) { c.classList.add("drawing"); c.style.setProperty("--rare", RARITY[ITEMS[id].blueprint][1]); } c.title = ITEMS[id].name; c.setAttribute("aria-label", ITEMS[id].name);
    if (count) c.append(el("b", "", String(count)));
    lazy(c, id); cells.push(c);
    return c;
  }
  function section(list, title, children) { if (children.length) list.append(el("h3", "", title), el("div", "grid", ...children)); }
  function fillList(list) {
    const S = api.game(), b = stationHere(); cells = [];
    if (tab === "ship" || tab === "quests") return list.append(...api.sea()[tab]());
    if (tab === "items") {
      const of = (...kinds) => Object.keys(ITEMS).filter((id) => S.items[id] > 0 && kinds.includes(ITEMS[id].kind)).map((id) => cell(id, null, S.items[id])), gear = Object.keys(S.gear);
      section(list, "Weapons and armor", gear.map((id) => cell(id, null, S.gear[id] > 1 ? `Lv ${S.gear[id]}` : "")));
      section(list, "Blocks to put down", of("block")); section(list, "Special items and tools", of("special", "tool")); section(list, "Food and seeds", of("food", "seed")); section(list, "Materials", of("mat"));
      if (!cells.length) list.append(el("p", "", "Nothing yet. Walk over the wood on your raft to pick it up."));
      return;
    }
    if (free) {
      const more = tab === "food" ? ["food", "seed"] : tab === "blocks" ? ["mat"] : [];
      return section(list, "Click to take it", [...new Set([...recipes(tab).map((r) => r.out), ...Object.keys(ITEMS).filter((id) => more.includes(ITEMS[id].kind))])].map((id) => cell(id, null)));
    }
    const all = recipes(tab).filter((r) => !S.gear[r.out]).map((r) => ({ r, p: progress(S, r.cost) })), make = ({ r }) => cell(r.out, r, r.n > 1 ? `x${r.n}` : "");
    section(list, "You can make this now", all.filter((a) => a.p === 1).map(make));
    section(list, "You need more for this", all.filter((a) => a.p < 1).sort((x, y) => y.p - x.p).map(make));
    if (!all.length) list.append(el("p", "", tab === "food" ? "Cook food at a Campfire." : "Nothing to make here yet."));
    const S2 = [...S.blocks.values()].some((o) => o.type === "table");
    if (!b) list.append(el("p", "", S2 ? "Open your Crafting Table to make more." : "Put down a Crafting Table to make more."));
    else if (b.lvl < RULES.maxLevel) list.append(el("p", "", `Upgrade this ${Sim.defOf(b).name} to make more.`));
  }
  function choose(target) {
    audio.play("click"); chosen = target;
    if (free) { api.act("take", target.id); notice(`Taken: ${ITEMS[target.id].name}`); if (BLOCKS[target.id]) return close(); }
    refresh();
  }

  /* ---------- The bottom part: the thing you clicked ---------- */
  const owned = (id) => api.game().gear[id] || api.game().items[id] > 0;
  const assignable = () => chosen && Sim.fitsBar(chosen.id) && owned(chosen.id) ? chosen.id : null; // can go into the hotbar
  function barButton(id) {
    const p = api.me(), inside = p.bar.includes(id);
    return button(inside ? "Take out of hotbar" : "Put in hotbar", "blue", () => { if (inside) api.act("takeOut", id); else { const i = p.bar.indexOf(null); api.act("assign", i < 0 ? RULES.slots - 1 : i, id); } render(); });
  }
  const line = (label, value) => el("span", "", `${label} ${value}`);
  function facts(id, lvl = 1) { // short and useful numbers
    const it = ITEMS[id], g = GEAR[id], b = BLOCKS[id], out = [];
    if (g?.slot === "weapon") out.push(line("Damage", Math.round(g.dmg * Sim.gearBonus(lvl))), line("Speed", g.rate), line("Reach", g.reach));
    else if (g?.guard) out.push(line("Blocks", `${Math.round(g.guard * (1 + .08 * (lvl - 1)) * 100)}% of damage`));
    if (it.heal) out.push(line("Heals", Math.round(it.heal * (api.me()?.stats.food || 1))));
    if (it.buff) out.push(line("", { dmg: "Hit harder", speed: "Run faster", armor: "Take less damage" }[it.buff[0]] + ` for ${it.buff[2]} seconds`));
    if (b?.hp) out.push(line("Health", b.hp));
    if (b?.dmg) out.push(line("Damage", b.dmg));
    return out;
  }
  const textOf = (id) => (BLOCKS[id] || GEAR[id] || ITEMS[id]).text || (ITEMS[id].kind === "seed" ? "Plant it in a Planter" : ITEMS[id].kind === "mat" ? "Used to make things" : "");
  function detail() {
    const S = api.game(), p = api.me(), box = el("div"); box.id = "detail";
    if (!chosen) { box.append(el("div", "what", tab === "items" ? "Click something to use it or put it in your hotbar." : "Click something to see what it does.")); return box; }
    const { id, recipe: r } = chosen, g = GEAR[id], what = el("div", "what"), stats = el("div", "stats"), buttons = el("div", "buttons"), n = S.items[id] || 0, text = textOf(id);
    what.append(el("b", "", ITEMS[id].name)); if (ITEMS[id].blueprint) { const tag = el("i", "rarity", `${RARITY[ITEMS[id].blueprint][0]} blueprint`); tag.style.background = RARITY[ITEMS[id].blueprint][1]; what.append(tag); } if (text) what.append(el("div", "text", text));
    stats.append(...facts(id, S.gear[id] || 1)); if (!g && n) stats.append(line("You have", n)); what.append(stats);
    if (r && !S.gear[id]) {
      what.append(costOf(r.cost));
      const times = Sim.affordable(S, r.cost), b = button(r.n > 1 ? `Make ${r.n}` : "Make", "", () => { api.act("craft", id, 1); render(); }); b.disabled = !times; buttons.append(b);
      if (times > 1 && !g) buttons.append(button(`Make ${times * r.n}`, "blue", () => { api.act("craft", id, times); render(); }));
      if (n && BLOCKS[id]) buttons.append(button("Build", "gold", () => { api.act("hold", id); close(); }));
    } else if (g && S.gear[id]) {
      const up = Sim.gearUpCost(S, id);
      if (up) what.append(costOf(up));
      if (g.slot === "weapon") buttons.append(barButton(id)); else buttons.append(button(p.wear[g.slot] === id ? "Take off" : "Wear", "blue", () => { api.act("wear", id); render(); }));
      if (up) { const b = button("Upgrade", "gold", () => { api.act("upgradeGear", id); render(); }); b.disabled = !Sim.canPay(S, up); buttons.append(b); }
    } else if (n && Sim.fitsBar(id)) {
      buttons.append(barButton(id));
      if (BLOCKS[id]) buttons.append(button("Build", "gold", () => { api.act("hold", id); close(); }));
      if (ITEMS[id].heal && p.bar.includes(id)) buttons.append(button("Eat", "", () => { api.act("use", id); render(); }));
    }
    box.append(pic(id, 224), what, buttons);
    return box;
  }

  /* ---------- Upgrade, repair, take away, plant ---------- */
  function care(b) {
    const S = api.game(), box = el("div"), up = Sim.upgradeCost(b), fix = Sim.repairCost(b), here = [b.x, b.y]; box.id = "care";
    const add = (text, cls, cost, run) => { const k = button(text, cls, run); k.disabled = !!cost && !Sim.canPay(S, cost); box.append(el("div", "", k, cost ? costOf(cost) : "")); };
    if (!Sim.defOf(b).station) box.append(el("p", "", Sim.defOf(b).text));
    if (b.type === "planter") {
      if (b.crop) add(b.crop.days ? `Ready in ${b.crop.days} ${b.crop.days === 1 ? "day" : "days"}` : "Harvest", "", null, () => { api.act("harvest", ...here); render(); });
      else {
        const seeds = Object.keys(S.items).filter((id) => ITEMS[id].kind === "seed");
        box.append(seeds.length ? el("div", "", "Plant:", ...seeds.map((id) => { const n = button("", "cell seed", () => { api.act("plant", id, ...here); render(); }); n.append(pic(id), el("b", "", String(S.items[id]))); n.dataset.tip = ITEMS[id].name; n.setAttribute("aria-label", ITEMS[id].name); return n; })) : el("div", "", "You need seeds. Monsters drop them sometimes."));
      }
    }
    if (Sim.defOf(b).safe) box.append(el("p", "", `Stand close and press ${api.key("act")} to sail.`)); else if (up) add(`Upgrade to level ${b.lvl + 1}`, "gold", up, () => { api.act("upgrade", ...here); render(); }); else box.append(el("div", "", "Highest level"));
    if (fix) add("Repair", "blue", fix, () => { api.act("repair", ...here); render(); });
    add("Move", "blue", null, () => { close(); api.move(b); });
    // Something you worked on needs a second click, so you never lose it by accident.
    const worth = b.lvl > 1 || b.crop || Sim.defOf(b).station;
    if (!Sim.defOf(b).safe) add(worth && sure === b.id ? "Yes, take it away" : "Take away", "red", null, () => { if (worth && sure !== b.id) { sure = b.id; audio.play("click"); return render(); } sure = 0; api.act("remove", ...here); close(); });
    if (worth && sure === b.id) box.append(el("p", "", b.lvl > 1 ? `Sure? You get the block back, but not its level ${b.lvl}.` : "Sure?"));
    return box;
  }

  const blockOpen = () => typeof open === "number" ? [...api.game().blocks.values()].find((b) => b.id === open) : null;
  function render() {
    if (!open) return;
    const panel = $("panel"), S = api.game(), top = $("list")?.scrollTop || 0, b = blockOpen();
    if (open.make) { // a page made by someone else, such as a talk or the map
      const list = el("div", open.cls || "", ...open.make()), head = el("header", "", pic(open.picture), el("h2", "", open.title), button("✕", "round red", close)); list.id = "list"; head.lastChild.setAttribute("aria-label", "Close"); cells = [];
      panel.className = open.cls || ""; panel.replaceChildren(head, list); list.scrollTop = top; pageSign = open.sign(); return;
    }
    panel.className = "";
    if (typeof open === "number" && !b) return close();
    const h = el("h2", "", b ? Sim.defOf(b).name : free ? "Free stuff (test)" : "Your bag"), head = el("header", "", pic(b ? b.type : "bag"), h, button("✕", "round red", close));
    if (b) { h.append(el("small", "", ` Lv ${b.lvl}`), el("div", "health", el("i"))); h.querySelector("i").style.transform = `scaleX(${b.hp / b.max})`; }
    head.lastChild.setAttribute("aria-label", "Close");
    panel.replaceChildren(head);
    if (b) panel.append(care(b));
    if (!b || station) {
      const tabs = el("div"), list = el("div"); tabs.id = "tabs"; list.id = "list";
      for (const [id, [name, picture]] of Object.entries(TABS)) {
        const sea = id === "ship" || id === "quests"; if (sea ? free || !S.sea || station : id !== "items" && !recipes(id).length || free && id === "items") continue; // no empty pages
        const t = button("", id === tab ? "on" : "", () => { tab = id; chosen = null; audio.play("click"); $("list").scrollTop = 0; render(); });
        t.append(pic(picture), name); tabs.append(t);
      }
      fillList(list); panel.append(tabs, list);
      if (free) panel.append(el("div", "all-of-it", button("+50 of every material", "gold", () => { api.act("takeAll"); render(); }))); else if (tab !== "ship" && tab !== "quests") panel.append(detail());
      list.scrollTop = top;
    }
    known = signOf(S);
    refresh();
  }
  const signOf = (S) => `${S.seen.size} ${Object.keys(S.gear).length} ${tab === "ship" || tab === "quests" ? JSON.stringify([S.items, S.sea?.quests, S.sea?.parts]) : tab === "items" ? Object.keys(S.items) : recipes(tab).map((r) => +Sim.canPay(S, r.cost))}`;
  // Update colours and numbers without moving things around under your finger.
  function refresh() {
    const S = api.game(), p = api.me();
    for (const c of cells) {
      const { id, recipe } = c.target;
      c.classList.toggle("on", chosen?.id === id);
      if (recipe) { const part = progress(S, recipe.cost); c.classList.toggle("ready", part === 1); c.classList.toggle("not", part > 0 && part < 1); c.classList.toggle("none", part === 0); }
      else if (!free && !GEAR[id]) { const n = S.items[id] || 0, b = c.querySelector("b"); if (b && b.textContent !== String(n)) b.textContent = n; c.classList.toggle("none", n === 0); }
      if (GEAR[id]) c.classList.toggle("worn", !recipe && (GEAR[id].slot === "weapon" ? p.bar.includes(id) : p.wear[GEAR[id].slot] === id));
    }
    if ($("detail")) $("detail").replaceWith(detail());
  }
  const S0 = () => api.game();
  // The merchant: what he has today, with big pictures.
  const starsOf = (n) => n ? ` ${"★".repeat(n)}${"☆".repeat(3 - n)}` : "";
  function shop() {
    page("Salty Gus", "coin", () => {
      const S = S0(), have = S.items.coin || 0; if (!S.shop) return [el("p", "said", "The sun goes down. See you in three nights!")];
      return [el("p", "said", "Ahoy! Things you cannot make yourself. I leave when it gets dark."), el("div", "purse", pic("coin"), el("b", "", String(have)), have === 1 ? "coin" : "coins"),
        ...S.shop.map((w, i) => {
          const own = GEAR[w.id] && S.gear[w.id], b = button("", w.left && have >= w.price && !own ? "gold" : "", () => { api.act("buy", i); render(); }); b.append(...(own ? ["You have it"] : w.left ? [pic("coin"), String(w.price)] : ["Sold out"])); b.disabled = !w.left || own || have < w.price;
          return el("div", "ware", pic(w.id, 224), el("div", "", el("b", "", `${ITEMS[w.id].name}${w.n > 1 ? ` x${w.n}` : ""}`), el("p", "", textOf(w.id)), el("div", "stats", ...facts(w.id))), b);
        })];
    }, () => JSON.stringify([S0().shop, S0().items.coin, Object.keys(S0().gear).length]));
  }
  // A panel with its own contents. sign: changes when it must be drawn again.
  function page(title, picture, make, sign, cls = "") { free = false; station = chosen = null; open = { title, picture, make, sign, cls }; $("panel").hidden = false; document.body.classList.toggle("bag-open", !cls); audio.play("click"); render(); }
  function show(what) { // "bag", "free" or a placed block
    free = what === "free";
    station = what.type && Sim.defOf(what).station ? what.id : null; open = what.type ? what.id : "bag"; chosen = null;
    if (what.type === "campfire") tab = "food"; else if (["ship", "quests"].includes(tab) ? station || free || !S0().sea : tab !== "items" && !recipes(tab).length || station || free) tab = "blocks"; if (!station && !free && tab !== "items" && tab !== "ship" && tab !== "quests" && !recipes(tab).length) tab = "items"; sure = 0;
    if (station) api.act("opened");
    $("panel").hidden = false; document.body.classList.add("bag-open"); audio.play("click"); render();
  }
  function close() { if (!open) return; free = false; document.body.classList.remove("bag-open"); open = station = chosen = null; cells = []; waiting.length = 0; $("panel").hidden = true; $("panel").className = ""; $("panel").replaceChildren(); }

  /* ---------- Things you see while playing ---------- */
  // The six slots at the bottom of the screen.
  const slots = Array.from({ length: RULES.slots }, (_, i) => { const b = button("", "slot", (e) => { e.currentTarget.blur(); api.slot(i); }); b.append(el("span", "pic"), el("em", "", String(i + 1)), el("b")); $("hotbar").append(b); return b; });
  function hotbar(S, p) {
    slots.forEach((c, i) => {
      const id = p.bar[i], n = !id || GEAR[id] ? "" : S.items[id] || 0, sign = `${id} ${n} ${p.sel === i}`;
      if (c.dataset.sign === sign) return;
      if (c.dataset.id !== String(id)) { c.dataset.id = String(id); c.children[0].replaceChildren(...(id ? [pic(id)] : [])); c.title = id ? ITEMS[id].name : "Empty slot"; c.setAttribute("aria-label", `Slot ${i + 1}: ${c.title}`); }
      c.dataset.sign = sign; c.lastChild.textContent = n; c.classList.toggle("on", p.sel === i && !!id);
    });
  }
  const setText = (e, text) => { if (e.textContent !== text) e.textContent = text; };
  const bars = Object.fromEntries(["#hp .now", "#hp .lag", "#xp i", "#clock i", "#boss i"].map((q) => [q, document.querySelector(q)])), set = (q, v) => { bars[q].style.transform = `scaleX(${Math.max(0, Math.min(1, v)).toFixed(3)})`; };
  let shownWeapon, tick = 0, counts = "";
  function hud(build, scale, moving) {
    const S = api.game(), p = api.me(), touch = document.body.classList.contains("touch");
    set("#hp .now", p.hp / p.stats.max); set("#hp .lag", p.hp / p.stats.max); set("#xp i", S.xp / Sim.xpNeed(S));
    const lvl = $("level"); if (lvl.textContent !== String(S.lvl)) { lvl.textContent = S.lvl; lvl.classList.remove("bump"); void lvl.offsetWidth; lvl.classList.add("bump"); }
    document.body.classList.toggle("night", !S.day); document.body.classList.toggle("soon", S.left < 6);
    document.body.classList.toggle("low-health", p.hp < RULES.safeHp && !S.over && !document.body.classList.contains("in-menu"));
    const quiet = S.sea && still(S); $("phase").hidden = quiet; // on an island nobody hurries you
    setText(document.querySelector("#phase b"), S.sea ? S.day ? "Get ready" : LEVELS[S.sea.level].nights > 1 ? `Night ${S.sea.survived + 1} of ${LEVELS[S.sea.level].nights}` : "Night" : S.day ? S.night ? `Day ${S.night}` : "Get ready" : `Night ${S.night}`);
    // How long this lasts, and in the Campaign what tonight will be like.
    const secs = Math.ceil(S.left), info = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}${S.sea ? S.sea.night !== "calm" ? ` · ${NIGHTS[S.sea.night].name}` : "" : ""}`; setText($("time"), info);
    const left = S.left / S.long, gone = Math.max(0, Math.min(1, 1 - left)); set("#clock i", left);
    $("orb").style.transform = `translate(${gone * 58}px, ${-Math.sin((.08 + gone * .84) * Math.PI) * 17}px)`; $("sky").dataset.part = !S.day ? "night" : gone < .2 && S.night ? "morning" : gone > .75 ? "evening" : "day";
    const money = $("coins"), purse = !S.sea && (S.items.coin || 0); money.hidden = S.sea || S.mode === "versus" && !purse; if (money.lastChild.textContent !== String(purse)) { money.lastChild.textContent = purse; money.classList.remove("bump"); void money.offsetWidth; money.classList.add("bump"); }
    const team = S.players.filter((q) => !q.away), waitingFor = team.find((q) => !q.ready);
    $("ready").hidden = !S.day || S.over || p.down || quiet || p.steer || S.mode === "tournament"; $("ready").classList.toggle("gold", !p.ready);
    setText($("ready"), p.ready && waitingFor ? `Waiting for ${waitingFor.name || "your friend"}…` : `Start the night${touch ? "" : ` (${api.key("ready")})`}`);
    if (S.sea) { const [head, text] = api.sea().tracker(S); $("goal").hidden = p.down; setText($("goal").firstElementChild, head); setText($("goal").lastElementChild, text); }
    else { $("goal").hidden = S.goal >= GOALS.length || p.down; setText($("goal").firstElementChild, "Next"); if (S.goal < GOALS.length) setText($("goal").lastElementChild, GOALS[S.goal][1]); }
    $("mini").hidden = !S.sea; if (S.sea && tick % 12 === 0) { api.sea().mini($("minimap"), S); setText($("zone"), LEVELS[S.sea.level].name); } tick++;
    $("asleep").hidden = !p.down || S.over;
    const boss = S.mobs.find((m) => MONSTERS[m.type].boss); $("boss").hidden = !boss;
    if (boss) { setText(document.querySelector("#boss b"), boss.name + starsOf(({ easy: 1, medium: 2, hard: 3 })[boss.tier] || 0)); set("#boss i", boss.hp / boss.max); }
    hotbar(S, p);
    const inHand = Sim.held(p) || p.wear.weapon; if (inHand !== shownWeapon || !$("punch").firstChild) { shownWeapon = inHand; $("punch").replaceChildren(shownWeapon ? pic(shownWeapon) : "PUNCH"); }
    const buffs = Object.values(p.buffs), bar = $("buffs"), sign = buffs.map((b) => b.food).join(); if (bar.dataset.sign !== sign) { bar.dataset.sign = sign; bar.replaceChildren(...buffs.map((b) => el("span", "", pic(b.food)))); }
    buffs.forEach((b, i) => { bar.children[i].style.opacity = b.left < 5 && Math.floor(performance.now() / 250) % 2 ? .3 : 1; });
    const box = $("building"); $("stop").hidden = $("turn").hidden = box.hidden = !build;
    if (build) { const now = `${build} ${S.items[build]} ${moving} ${api.key("turn")}`; if (box.dataset.now !== now) { box.dataset.now = now; box.replaceChildren(pic(build), el("div", "", el("b", "", moving ? `Move: ${BLOCKS[build].name}` : `${BLOCKS[build].name} x${S.items[build] || 0}`), moving ? touch ? "Tap the new place" : "Click the new place" : touch ? "Tap where you want it" : `Click where you want it. Turn: ${api.key("turn")}`)); } } else delete box.dataset.now;
    const face = !build && !open ? Sim.focus(S, p) : null; $("prompt").hidden = !face; // the same thing the key does
    if (face) {
      const below = !!face.b && p.fy > .5, [x, y] = view.project(face.x, face.y + (below ? .7 : 0), below ? 0 : face.h); // keep it off your own head
      const text = `${touch ? "" : api.key("act")}|${face.text}`; if ($("prompt").dataset.text !== text) { $("prompt").dataset.text = text; $("prompt").replaceChildren(...(touch ? [] : [el("kbd", "", api.key("act"))]), face.text); }
      $("prompt").style.transform = `translate(${x / scale}px, ${y / scale}px) translate(-50%, ${below ? 0 : -100}%)`;
    }
    if (typeof open === "number" && !blockOpen()) close();
    if (open?.make) { if (tick % 15 === 0 && open.sign() !== pageSign) render(); }
    else if (open && tick % 15 === 0) {
      const now = JSON.stringify([S.items, S.day, p.wear, p.bar, blockOpen()?.lvl]);
      if (now !== counts) { counts = now; if (signOf(S) !== known) render(); else refresh(); }
      const b = blockOpen(), i = b && document.querySelector("#panel .health i"); if (i) i.style.transform = `scaleX(${b.hp / b.max})`;
    }
  }
  const feedCount = new Map();
  function feed(id, n) { // "+3 Wood" at the side; repeated pickups add up
    let f = feedCount.get(id);
    if (!f || !f.row.isConnected || performance.now() - f.at > 1800) { f = { n: 0, row: el("div", "", pic(id), el("span")) }; f.row.addEventListener("animationend", () => f.row.remove()); $("feed").append(f.row); feedCount.set(id, f); while ($("feed").children.length > 6) $("feed").firstChild.remove(); }
    f.n += n; f.at = performance.now(); f.row.lastChild.textContent = `+${f.n} ${ITEMS[id].name}`;
  }
  // A card that slides in: a new achievement, blueprint, place or quest.
  const cards = []; let showing = false;
  function card(picture, small, title, color = "", cls = "") { cards.push([picture, small, title, color, cls]); if (cards.length > 12) cards.splice(1, cards.length - 12); if (!showing) nextCard(); }
  function nextCard() { const c = cards.shift(); showing = !!c; if (!c) return; const r = el("div", c[4], pic(c[0]), el("div", "", el("small", "", c[1]), el("b", "", c[2]))); if (c[3]) r.style.setProperty("--rare", c[3]); $("cards").replaceChildren(r); setTimeout(nextCard, cards.length > 2 ? 1900 : 3000); }
  function notice(text) { const r = el("div", "bad", text); r.addEventListener("animationend", () => r.remove()); for (const o of $("feed").querySelectorAll(".bad")) o.remove(); $("feed").append(r); }
  function banner(text, small = "") { const b = $("banner"); b.replaceChildren(text); if (small) b.append(el("small", "", small)); b.classList.remove("on"); void b.offsetWidth; b.classList.add("on"); }

  function levelUp(S, choices, done, note = "") {
    const born = performance.now(), sheet = el("div", "sheet", el("h1", "", `Level ${S.lvl}!`), el("p", "", `Pick one.${note}`)), picks = el("div", "picks"); let taken = false;
    const take = (i) => { if (taken || performance.now() - born < 450 || !choices[i]) return; taken = true; closeModal(); done(i); };
    choices.forEach((id, i) => { const u = UPGRADES[id], b = button("", u.rare ? "gold rare" : "blue", () => take(i)); b.style.setProperty("--i", i); b.append(pic(u.icon), el("span", "", u.name), el("small", "", u.text)); picks.append(b); });
    sheet.append(picks); $("modal").replaceChildren(sheet); $("modal").hidden = false;
    return take;
  }
  function modal(title, body, buttons) {
    const row = el("div", "row", ...buttons.map(([text, cls, run]) => button(text, cls, () => { audio.play("click"); run(); })));
    $("modal").replaceChildren(el("div", "sheet", el("h1", "", title), ...body, row)); $("modal").hidden = false;
  }
  function labels() { document.querySelector("#bag em").textContent = api.key("bag"); $("map").textContent = document.body.classList.contains("touch") ? "Map" : `Map (${api.key("map")})`; }
  const closeModal = () => { $("modal").hidden = true; $("modal").replaceChildren(); };
  if (!$("coins").firstChild) $("coins").append(pic("coin"), el("b", "", "0"));
  return { labels, shop, page, costOf, show, close, hud, feed, card, notice, banner, levelUp, modal, closeModal, pic, el, button, lazy, assignable, facts, textOf, drawPictures, isOpen: () => open, render };
}
