// The bag, crafting, stations and everything else made of buttons.
import { ITEMS, BLOCKS, FORMS, MATERIALS, GEAR, RECIPES, UPGRADES, RULES, MONSTERS } from "./data.js";
import * as Sim from "./sim.js";

const $ = (id) => document.getElementById(id);
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const button = (text, cls, onClick) => { const b = el("button", cls, text); b.addEventListener("click", onClick); return b; };
const TABS = {
  items: ["Items", "crate.wood"], blocks: ["Blocks", "bricks.brick"], stations: ["Stations", "table"], weapons: ["Weapons", "sword.iron"],
  armor: ["Armor", "chest.iron"], food: ["Food", "fishStew"], materials: ["Materials", "iron"],
};
const FIRST = { table: "blocks", furnace: "materials", campfire: "food", anvil: "weapons", fabricator: "blocks" };
const UPGRADE_ICON = {
  strength: "club.iron", quick: "sword.copper", reach: "spear.iron", boots: "boots.hide", health: "crabMeat", guard: "chest.hide", magnet: "goldOre", luck: "crate.wood", learner: "lantern.gold", crit: "spear.bronze",
  critDmg: "axe.steel", knock: "hammer.stone", masonry: "bricks.stone", turrets: "launcher.wood", traps: "spikes.iron", cook: "fishStew", farmer: "planter.wood", thorns: "coral",
  dodge: "boots.copper", hunter: "helmet.obsidian", archer: "bow.wood", splash: "hammer.steel", burn: "campfire", frost: "ice", arrows: "bow.steel", finisher: "sword.obsidian", thrifty: "block.gold", revive: "pearl",
};


export function createUi(view, audio, api) { // api: game(), build(id), say(text)
  let open = null, free = false, tab = "items", chosen = null, station = null, shape = "", stuff = "", cells = [];
  const waiting = [];
  // Pictures are drawn a few per frame, so big lists open instantly.
  function pic(id) {
    const c = el("canvas"); c.width = c.height = 112;
    if (view.hasIcon(id)) c.getContext("2d").drawImage(view.icon(id), 0, 0); else waiting.push([c, id]);
    return c;
  }
  const watcher = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) { watcher.unobserve(e.target); e.target.prepend(pic(e.target.dataset.id)); } }, { rootMargin: "250px" });
  function lazy(c, id) { c.dataset.id = id; if (view.hasIcon(id)) c.prepend(pic(id)); else watcher.observe(c); }
  function drawPictures(limit = 5) {
    const until = performance.now() + limit;
    while (waiting.length && performance.now() < until) { const [c, id] = waiting.shift(); if (c.isConnected) c.getContext("2d").drawImage(view.icon(id), 0, 0); }
  }
  function costOf(cost) {
    const S = api.game(), box = el("div", "cost");
    for (const [id, n] of Object.entries(cost)) {
      const s = el("span", (S.items[id] || 0) < n ? "short" : "", pic(id), `${S.items[id] || 0}/${n}`);
      s.dataset.tip = ITEMS[id].name; s.title = ITEMS[id].name; box.append(s);
    }
    return box;
  }
  const act = (ok, sound) => { if (!ok) audio.play("no"); else if (sound) audio.play(sound); render(); };

  /* ---------- What is in each tab ---------- */
  function recipes(which) {
    const at = (list) => free ? list : list.filter((r) => Sim.unlocked(r.need, station));
    if (which === "stations") return at(Object.values(BLOCKS).filter((b) => b.station));
    if (which === "blocks") return at(Object.values(BLOCKS).filter((b) => !b.station && (!shape || b.form === shape) && (!stuff || b.mat === stuff)));
    if (which === "weapons") return at(Object.values(GEAR).filter((g) => g.slot === "weapon"));
    if (which === "armor") return at(Object.values(GEAR).filter((g) => g.slot !== "weapon"));
    return at(RECIPES.filter((r) => (ITEMS[r.out].kind === "food") === (which === "food")));
  }
  const progress = (S, cost) => { const e = Object.entries(cost); return e.reduce((sum, [id, n]) => sum + Math.min(1, (S.items[id] || 0) / n), 0) / e.length; };
  const pictureOf = (r) => r.out || r.id;

  function cell(id, target, count) {
    const c = button("", "cell", () => choose(target));
    c.dataset.id = id; c.target = target;
    c.setAttribute("aria-label", nameOf(target));
    if (count) c.append(el("b", "", String(count)));
    if (view.hasIcon(id)) c.prepend(pic(id)); else watcher.observe(c);
    cells.push(c);
    return c;
  }
  const nameOf = (t) => t.kindOf === "item" ? ITEMS[t.id].name : t.kindOf === "gear" ? GEAR[t.id].name : t.recipe.out ? ITEMS[t.recipe.out].name : t.recipe.name;
  function section(list, title, children) { if (children.length) list.append(el("h3", "", title), el("div", "grid", ...children)); }

  function fillList(list) {
    const S = api.game();
    cells = [];
    if (tab === "items") {
      const own = Object.keys(ITEMS).filter((id) => S.items[id] > 0), of = (k) => own.filter((id) => ITEMS[id].kind === k).map((id) => cell(id, { kindOf: "item", id }, S.items[id]));
      const gear = Object.keys(S.gear).map((id) => cell(id, { kindOf: "gear", id }, S.gear[id] > 1 ? `Lv ${S.gear[id]}` : ""));
      section(list, "Weapons and armor", gear); section(list, "Food", of("food")); section(list, "Seeds", of("seed")); section(list, "Materials", of("mat"));
      if (!own.length && !gear.length) list.append(el("p", "", "Nothing yet. Monsters drop everything you need."));
      return;
    }
    if (free) { // test menu: click anything to take it
      const all = tab === "food" || tab === "materials" ? Object.keys(ITEMS).filter((id) => (ITEMS[id].kind === "food") === (tab === "food")).map((id) => cell(id, { kindOf: "item", id }, S.items[id] || "")) : recipes(tab).map((r) => cell(r.id, { kindOf: "recipe", recipe: r }));
      return section(list, "Click to take it", all);
    }
    const all = recipes(tab).filter((r) => !(r.slot && S.gear[r.id])).map((r) => ({ r, p: progress(S, r.cost) })).sort((a, b) => b.p - a.p || (a.r.tier || 0) - (b.r.tier || 0));
    const make = ({ r }) => cell(pictureOf(r), { kindOf: "recipe", recipe: r }, r.n > 1 && r.out ? `x${r.n}` : "");
    section(list, "Ready to make", all.filter((a) => a.p === 1).map(make));
    section(list, "You have some of this", all.filter((a) => a.p > 0 && a.p < 1).map(make));
    section(list, "Not yet", all.filter((a) => a.p === 0).map(make));
    if (!all.length) list.append(el("p", "", "Nothing to make here."));
    if (!station) list.append(el("p", "", [...S.blocks.values()].some((b) => b.type === "table") ? "Open your Crafting Table to make more." : "Build a Crafting Table to make more."));
  }

  function choose(target) {
    const S = api.game();
    audio.play("click");
    chosen = target;
    const r = target.recipe;
    if (free) { Sim.debugTake(S, r ? r.id : target.id); audio.play("craft"); if (r && !r.slot) return close(); notice(`Taken: ${nameOf(target)}`); return refresh(); }
    if (r && !r.out && !r.slot && S.day && Sim.canPay(S, r.cost)) return api.build(r.id); // blocks go straight to building
    refresh();
  }

  /* ---------- The bottom part: the thing you clicked ---------- */
  // What you clicked in the bag can go into the hotbar.
  const assignable = () => { const id = chosen && (chosen.id || !chosen.recipe.out && chosen.recipe.id); return id && Sim.fitsBar(id) && (!GEAR[id] || api.game().gear[id]) ? id : null; };
  function barButton(id) {
    const S = api.game(), inside = S.bar.includes(id);
    return button(inside ? "Take out of hotbar" : "Put in hotbar", "blue", () => { audio.play("equip"); if (inside) Sim.takeOut(S, id); else { const i = S.bar.indexOf(null); Sim.assign(S, i < 0 ? RULES.slots - 1 : i, id); } render(); });
  }
  const line = (label, value) => el("span", "", `${label} ${value}`);
  function gearStats(g, lvl = 1) {
    return g.slot === "weapon" ? [line("Damage", Math.round(g.dmg * Sim.gearBonus(lvl))), line("Speed", g.rate.toFixed(1)), line("Reach", g.reach)] : [line("Blocks", `${Math.round(g.guard * (1 + .08 * (lvl - 1)) * 100)}% of damage`)];
  }
  function detail() {
    const S = api.game(), box = el("div"); box.id = "detail";
    if (!chosen) { box.append(el("div", "what", "Click something to see what it needs.")); return box; }
    const what = el("div", "what"), stats = el("div", "stats"), buttons = el("div", "buttons");
    let picture;
    if (chosen.kindOf === "item") {
      const it = ITEMS[picture = chosen.id], n = S.items[chosen.id] || 0;
      stats.append(line("You have", n));
      if (it.heal) { stats.append(line("Heals", Math.round(it.heal * S.p.stats.food))); }
      if (Sim.fitsBar(chosen.id)) { buttons.append(barButton(chosen.id)); stats.append(line("", "Or click a hotbar slot")); }
      if (it.kind === "seed") stats.append(line("Grow it in a", "Planter"));
    } else if (chosen.kindOf === "gear") {
      const g = GEAR[picture = chosen.id], lvl = S.gear[g.id], up = Sim.gearUpCost(S, g.id), worn = S.wear[g.slot] === g.id;
      stats.append(line("Level", lvl), ...gearStats(g, lvl));
      if (up) what.append(costOf(up));
      if (g.slot === "weapon") { buttons.append(barButton(g.id)); stats.append(line("", "Or click a hotbar slot")); }
      else buttons.append(button(worn ? "Take off" : "Wear", "blue", () => { Sim.equip(S, g.id); render(); }));
      if (up) { const b = button("Upgrade", "gold", () => act(Sim.upgradeGear(S, g.id))); b.disabled = !Sim.canPay(S, up); buttons.append(b); }
    } else {
      const r = chosen.recipe, can = Sim.canPay(S, r.cost); picture = pictureOf(r);
      if (r.out) { if (ITEMS[r.out].heal) stats.append(line("Heals", ITEMS[r.out].heal)); stats.append(line("You have", S.items[r.out] || 0)); }
      else if (r.slot) stats.append(...gearStats(r));
      else { if (r.hp) stats.append(line("HP", r.hp)); for (const [n, v] of FORMS[r.form]?.info?.(r.power) || []) stats.append(line(n, Math.round(v))); }
      what.append(costOf(r.cost));
      const isBlock = !r.out && !r.slot, b = button(isBlock ? "Build" : "Make", "", () => isBlock ? api.build(r.id) : act(Sim.craft(S, r, station)));
      b.disabled = !can || isBlock && !S.day; buttons.append(b);
      if (r.out && can) buttons.append(button("Make all", "blue", () => { let n = 0; while (n < 200 && Sim.craft(S, r, station)) n++; render(); }));
      if (isBlock && !S.day) stats.append(el("span", "", "You can build when the sun is up"));
    }
    what.prepend(el("b", "", nameOf(chosen)), stats);
    box.append(pic(picture), what, buttons);
    return box;
  }

  /* ---------- Upgrade, repair, take away, plant ---------- */
  function care() {
    const S = api.game(), b = station || open, box = el("div"), up = Sim.upgradeCost(b), fix = Sim.repairCost(b), def = Sim.defOf(b); box.id = "care";
    const add = (text, cls, cost, run) => { const k = button(text, cls, run); k.disabled = !!cost && !Sim.canPay(S, cost); box.append(el("div", "", k, cost ? costOf(cost) : "")); };
    if (def.form === "planter") {
      if (b.crop) add(b.crop.days ? `Ready in ${b.crop.days} ${b.crop.days === 1 ? "day" : "days"}` : "Harvest", "", null, () => act(Sim.harvest(S, b)));
      else {
        const seeds = Object.keys(S.items).filter((id) => ITEMS[id].kind === "seed" && S.items[id] > 0);
        box.append(seeds.length ? el("div", "", "Plant:", ...seeds.map((id) => { const c = cell(id, { kindOf: "item", id }, S.items[id]); const n = c.cloneNode(false); n.style.width = "58px"; n.append(pic(id), el("b", "", String(S.items[id]))); n.dataset.tip = ITEMS[id].name; n.addEventListener("click", () => act(Sim.plant(S, b, id))); return n; })) : el("div", "", "You need seeds. Monsters drop them sometimes."));
      }
    }
    if (up) add(`Upgrade to level ${b.lvl + 1}`, "gold", up, () => act(Sim.upgradeBlock(S, b))); else box.append(el("div", "", "Highest level"));
    if (fix) add("Repair", "blue", fix, () => act(Sim.repairBlock(S, b)));
    add("Take away", "red", null, () => { Sim.removeBlock(S, b); close(); });
    return box;
  }

  function render() {
    const panel = $("panel"), S = api.game(), top = $("list")?.scrollTop || 0, b = station || (open !== "bag" ? open : null);
    if (!open) return;
    const h = el("h2", "", b ? `${Sim.defOf(b).name}` : free ? "Free stuff (test)" : "Your bag"), head = el("header", "", b ? pic(b.type) : pic("crate.wood"), h, button("✕", "round red", close));
    if (b) { h.append(el("small", "", ` Lv ${b.lvl}`), el("div", "health", el("i"))); h.querySelector("i").style.transform = `scaleX(${b.hp / b.max})`; }
    head.lastChild.setAttribute("aria-label", "Close");
    panel.replaceChildren(head);
    if (b) panel.append(care());
    if (!b || station) {
      const tabs = el("div"), list = el("div"); tabs.id = "tabs"; list.id = "list";
      for (const [id, [name, picture]] of Object.entries(TABS)) {
        if (station && id !== "items" && !recipesIn(id) || free && id === "items") continue;
        const t = button("", id === tab ? "on" : "", () => { tab = id; chosen = null; audio.play("click"); $("list").scrollTop = 0; render(); });
        t.append(pic(picture), name); tabs.append(t);
      }
      panel.append(tabs);
      if (tab === "blocks") {
        const pickOne = (label, options, value, set) => { const s = el("select"); s.setAttribute("aria-label", label); s.append(new Option(label, "")); for (const [id, o] of Object.entries(options)) s.append(new Option(o.name, id, false, id === value)); s.addEventListener("change", () => { set(s.value); s.blur(); render(); }); return s; };
        const f = el("div", "", pickOne("All shapes", FORMS, shape, (v) => { shape = v; }), pickOne("All materials", MATERIALS, stuff, (v) => { stuff = v; })); f.id = "filters"; panel.append(f);
      }
      fillList(list); panel.append(list); if (free) panel.append(el("div", "all-of-it", button("+50 of everything", "gold", () => { Sim.debugFree(S); audio.play("craft"); render(); }))); else panel.append(detail());
      list.scrollTop = top;
    }
    refresh();
  }
  function recipesIn(id) { const s = shape, m = stuff; shape = stuff = ""; const n = recipes(id).filter((r) => !station || r.need[0] === station.type).length; shape = s; stuff = m; return n; }
  // Update colours and numbers without moving things around under your finger.
  function refresh() {
    const S = api.game();
    for (const c of cells) {
      const t = c.target;
      c.classList.toggle("on", !!chosen && (t === chosen || t.id !== undefined && t.id === chosen.id || !!t.recipe && t.recipe === chosen.recipe));
      if (t.recipe && !free) { const p = progress(S, t.recipe.cost); c.classList.toggle("ready", p === 1); c.classList.toggle("not", p > 0 && p < 1); c.classList.toggle("none", p === 0); }
      if (t.kindOf === "item") { const n = S.items[t.id] || 0, b = c.querySelector("b"); if (b && b.textContent !== String(n)) b.textContent = n; c.classList.toggle("none", n === 0); }
      if (t.kindOf === "gear") c.classList.toggle("worn", GEAR[t.id].slot === "weapon" ? S.bar.includes(t.id) : S.wear[GEAR[t.id].slot] === t.id);
    }
    if ($("detail")) $("detail").replaceWith(detail());
  }

  function show(what) { // "bag", "free" or a placed block
    free = what === "free"; if (free) { what = "bag"; tab = "blocks"; }
    station = what !== "bag" && Sim.defOf(what).station ? what : null;
    open = what; chosen = null; shape = stuff = "";
    if (station) tab = FIRST[station.type]; else if (what === "bag" && !free && !["items", "blocks", "stations", "weapons", "materials"].includes(tab)) tab = "items";
    $("panel").hidden = false; document.body.classList.add("bag-open"); audio.play("click"); render();
  }
  function close() { if (!open) return; free = false; document.body.classList.remove("bag-open"); open = station = chosen = null; cells = []; waiting.length = 0; $("panel").hidden = true; $("panel").replaceChildren(); }

  /* ---------- Things you see while playing ---------- */
  // The six slots at the bottom of the screen.
  const slots = Array.from({ length: RULES.slots }, (_, i) => { const b = button("", "slot", (e) => { e.currentTarget.blur(); api.slot(i); }); b.append(el("span", "pic"), el("em", "", String(i + 1)), el("b")); $("hotbar").append(b); return b; });
  function hotbar(S) {
    slots.forEach((c, i) => {
      const id = S.bar[i], n = !id ? "" : BLOCKS[id] ? Sim.affordable(S, BLOCKS[id].cost) : ITEMS[id] ? S.items[id] || 0 : "", sign = `${id} ${n} ${S.sel === i}`;
      if (c.dataset.sign === sign) return;
      if (c.dataset.id !== String(id)) { c.dataset.id = String(id); c.children[0].replaceChildren(...(id ? [pic(id)] : [])); c.title = id ? (BLOCKS[id] || GEAR[id] || ITEMS[id]).name : "Empty slot"; c.setAttribute("aria-label", `Slot ${i + 1}: ${c.title}`); }
      c.dataset.sign = sign; c.lastChild.textContent = n; c.classList.toggle("used", n === 0); c.classList.toggle("on", S.sel === i && !!id);
    });
  }
  let shownWeapon, tick = 0, counts = "";
  function hud(build) {
    const S = api.game(), p = S.p, set = (sel, v) => { document.querySelector(sel).style.transform = `scaleX(${Math.max(0, Math.min(1, v))})`; };
    set("#hp .now", p.hp / p.stats.max); set("#hp .lag", p.hp / p.stats.max); set("#xp i", p.xp / Sim.xpNeed(S));
    const lvl = $("level"); if (lvl.textContent !== String(p.lvl)) { lvl.textContent = p.lvl; lvl.classList.remove("bump"); void lvl.offsetWidth; lvl.classList.add("bump"); }
    document.body.classList.toggle("night", !S.day); document.body.classList.toggle("soon", S.left < 6);
    document.body.classList.toggle("low-health", p.hp < RULES.safeHp && !S.over && !document.body.classList.contains("in-menu"));
    document.querySelector("#phase b").textContent = S.day ? S.night ? `Day ${S.night}` : "Get ready" : `Night ${S.night}`;
    const left = S.left / (S.day ? S.night ? RULES.day : RULES.start : RULES.night), gone = Math.max(0, Math.min(1, 1 - left));
    set("#clock i", left);
    $("orb").style.transform = `translate(${gone * 58}px, ${-Math.sin((.08 + gone * .84) * Math.PI) * 17}px)`; $("sky").dataset.part = !S.day ? "night" : gone < .2 && S.night ? "morning" : gone > .75 ? "evening" : "day";
    const boss = S.mobs.find((m) => MONSTERS[m.type].boss); $("boss").hidden = !boss;
    if (boss) { document.querySelector("#boss b").textContent = boss.name; set("#boss i", boss.hp / boss.max); }
    hotbar(S);
    if (S.wear.weapon !== shownWeapon) { shownWeapon = S.wear.weapon; $("punch").replaceChildren(shownWeapon ? pic(shownWeapon) : "PUNCH"); }
    const buffs = Object.values(p.buffs), bar = $("buffs"), sign = buffs.map((b) => b.food).join(); if (bar.dataset.sign !== sign) { bar.dataset.sign = sign; bar.replaceChildren(...buffs.map((b) => el("span", "", pic(b.food)))); }
    buffs.forEach((b, i) => { bar.children[i].style.opacity = b.left < 5 && Math.floor(b.left * 4) % 2 ? .3 : 1; });
    const box = $("building"); $("stop").hidden = box.hidden = !build;
    if (build) { const def = BLOCKS[build], now = `${build} ${Object.keys(def.cost).map((id) => S.items[id])}`; if (box.dataset.now !== now) { box.dataset.now = now; box.replaceChildren(pic(build), el("div", "", el("b", "", def.name), def.hp ? `HP ${Math.round(def.hp * p.stats.blockHp)}` : ""), costOf(def.cost)); } } else delete box.dataset.now;
    const face = !build && !open && !S.over ? Sim.facing(S) : null; $("prompt").hidden = !face;
    if (face) {
      const below = p.fy > .5, [x, y] = view.project(face.x + .5, face.y + (below ? 1.2 : .5), below ? 0 : 1.75), // keep it off your own head
         ripe = face.crop && !face.crop.days;
      $("prompt").textContent = (document.body.classList.contains("touch") ? "" : "Enter: ") + (ripe ? "Harvest" : Sim.defOf(face).station ? "Open" : Sim.defOf(face).form === "planter" && !face.crop ? "Plant" : "Upgrade");
      $("prompt").style.transform = `translate(${x}px, ${y}px) translate(-50%, ${below ? 0 : -100}%)`;
    }
    if (open && open !== "bag" && ![...S.blocks.values()].includes(open)) close();
    if (open && ++tick % 15 === 0) {
      const now = JSON.stringify([S.items, S.day, S.wear]);
      if (now !== counts) { counts = now; refresh(); }
      const b = open !== "bag" && open; if (b) { const i = document.querySelector("#panel .health i"); if (i) i.style.transform = `scaleX(${b.hp / b.max})`; }
    }
  }
  const feedCount = new Map();
  function feed(id, n) { // "+3 Wood" at the side; repeated pickups add up
    let f = feedCount.get(id);
    if (!f || !f.row.isConnected || performance.now() - f.at > 1800) { f = { n: 0, row: el("div", "", pic(id), el("span")) }; f.row.addEventListener("animationend", () => f.row.remove()); $("feed").append(f.row); feedCount.set(id, f); while ($("feed").children.length > 6) $("feed").firstChild.remove(); }
    f.n += n; f.at = performance.now(); f.row.lastChild.textContent = `+${f.n} ${ITEMS[id].name}`;
  }
  function notice(text) { const r = el("div", "bad", text); r.addEventListener("animationend", () => r.remove()); for (const o of $("feed").querySelectorAll(".bad")) o.remove(); $("feed").append(r); }
  function banner(text, small = "") { const b = $("banner"); b.replaceChildren(text); if (small) b.append(el("small", "", small)); b.classList.remove("on"); void b.offsetWidth; b.classList.add("on"); }

  function levelUp(done) {
    const S = api.game(), born = performance.now(), sheet = el("div", "sheet", el("h1", "", `Level ${S.p.lvl}!`)), picks = el("div", "picks");
    const take = (i) => { if (performance.now() - born < 450 || !S.choices) return; Sim.chooseUpgrade(S, i); $("modal").hidden = true; done(); };
    S.choices.forEach((id, i) => { const u = UPGRADES[id], b = button("", u.rare ? "gold rare" : "blue", () => take(i)); b.style.setProperty("--i", i); b.append(pic(UPGRADE_ICON[id]), el("span", "", u.name), el("small", "", u.text)); picks.append(b); });
    sheet.append(picks); $("modal").replaceChildren(sheet); $("modal").hidden = false;
    return take;
  }
  function modal(title, body, buttons) {
    const row = el("div", "row", ...buttons.map(([text, cls, run]) => button(text, cls, () => { audio.play("click"); run(); })));
    $("modal").replaceChildren(el("div", "sheet", el("h1", "", title), ...body, row)); $("modal").hidden = false;
  }
  return { show, close, hud, feed, notice, banner, levelUp, modal, pic, el, button, lazy, assignable, upgradeIcon: UPGRADE_ICON, drawPictures, isOpen: () => open, render };
}
