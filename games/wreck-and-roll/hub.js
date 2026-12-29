// Collection, best players and public profiles.
import { BLUEPRINTS, ITEMS, RECIPES, BLOCKS, MONSTERS } from "./data.js";
import { RARITY, BLUEPRINT_IDS } from "./blueprints.js";
import { PLACES } from "./world.js";
import { KINDS, COLORS, SKINS, SAILS, RAFTS, LIGHTS, TRAILS, FLAGS, BADGES, TROPHIES, nameOf } from "./cosmetics.js";
import { ACHIEVEMENTS, CATEGORIES, HARD, BOARDS, valueOf } from "./progress.js";
import { paintFlag } from "./models.js";
import * as net from "./net.js";

const SWATCH = { color: COLORS, sail: SAILS, raft: RAFTS, light: LIGHTS, trail: TRAILS, flag: FLAGS };
const PARTS = { stats: "Numbers", campaign: "Campaign", duel: "1 against 1", achievements: "Achievements", blueprints: "Blueprints", trophies: "Trophies" };
const day = (at) => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
export const hours = (s) => s < 3600 ? `${Math.floor(s / 60)} min` : `${(s / 3600).toFixed(1)} hours`;

export function createHub(ui, audio, account, profile) {
  const { el, pic, button } = ui, modal = document.getElementById("modal");
  const dressed = (f) => `look:${JSON.stringify({ ...f.look, dress: { outfit: f.style?.outfit, hat: f.style?.hat } })}`;
  // The picture of a player, with the frame, name color, title and badge they chose.
  function portrait(f, cls = "") { const box = el("div", `face ${cls} ${f.style?.frame ? `frame-${f.style.frame}` : ""}`, pic(dressed(f))); if (f.style?.badge) { const b = pic(BADGES[f.style.badge][1]); b.className = "badge"; box.append(b); } return box; }
  function nameOfPlayer(f) { const b = el("b", "who", f.name); if (f.style?.color) b.style.color = COLORS[f.style.color][1]; return b; }
  function plate(f, run) { const inside = [portrait(f), el("span", "", nameOfPlayer(f), el("small", "", [f.style?.title && nameOf(`title:${f.style.title}`), f.lvl && `Level ${f.lvl}`].filter(Boolean).join(" · ")))], b = run ? button("", "plate", run) : el("div", "plate"); b.append(...inside); return b; }

  /* ---------- One big window with tabs, a list and details ---------- */
  function sheet(title, tabs, now, pick, back, cls = "") {
    const list = el("div", "all"), detail = el("div", "detail"), row = el("div", "tabs"), box = el("div", `sheet atlas ${cls}`, el("header", "", el("h1", "", title), button("✕", "round red", () => { audio.play("click"); back(); })), row, el("div", "pages", list, detail));
    box.querySelector("header button").setAttribute("aria-label", "Close");
    for (const [id, [name, picture]] of Object.entries(tabs)) { const b = button("", id === now ? "on" : "", () => { audio.play("click"); pick(id); }); b.append(pic(picture), name); row.append(b); }
    modal.replaceChildren(box); modal.hidden = false; return { list, detail, box };
  }
  function cells(place, sections) { // [title, [[picture, name, cls, show, extra]]]
    let chosen, first;
    const open = (c, [picture, name, , show]) => { chosen?.classList.remove("on"); chosen = c; c.classList.add("on"); place.detail.replaceChildren(typeof picture === "string" ? pic(picture, 360) : picture(), el("div", "what", el("b", "", name), ...show())); place.detail.scrollTop = 0; };
    for (const [title, items] of sections) place.list.append(el("h3", "", title), items.length ? el("div", "grid", ...items.map((it) => { const c = button("", `cell ${it[2]}`, () => { audio.play("click"); open(c, it); }); if (typeof it[0] === "string") ui.lazy(c, it[0], 224); else c.append(it[0]()); c.append(el("span", "name", it[1])); if (it[4]) c.append(it[4]); c.title = it[1]; c.setAttribute("aria-label", it[1]); first ||= [c, it]; if (it.pick) first = [c, it]; return c; })) : el("p", "", "Coming soon"));
    if (first) open(...first);
  }
  // A picture with a name and something below it, side by side.
  const strip = (picture, name, more = "") => el("div", "strip", typeof picture === "string" ? pic(picture, 160) : picture, el("div", "", el("b", "", name), more));
  const reward = (id) => { const [k, v] = id.split(":"), s = swatch(k, v); return strip(s, nameOf(id), el("span", "", KINDS[k][0])); };
  const sources = (full) => Object.values(ACHIEVEMENTS).filter((x) => x.gives?.includes(full));

  /* ---------- Collection ---------- */
  const TABS = { achievements: ["Achievements", "goldCrown"], blueprints: ["Blueprints", "thing:note"], looks: ["Looks", "look"], trophies: ["Trophies", "mob:kingCrab:normal"] };
  let tab = "achievements", kind = "title", backTo = () => {}, keepOn = "";
  function collection(back = backTo) {
    backTo = back; const p = account.p, tabs = { ...TABS, looks: ["Looks", dressed(profile.face())], achievements: ["Achievements", "luckyCoin"] };
    const place = sheet("Collection", tabs, tab, (id) => { tab = id; keepOn = ""; collection(); }, back, "big");
    ({ achievements, blueprints, looks, trophies })[tab](place, p);
  }
  function achievements(place, p) {
    const all = Object.values(ACHIEVEMENTS), got = Object.keys(p.ach).length;
    place.list.append(el("p", "sum", `${got} of ${all.length}`));
    cells(place, Object.entries(CATEGORIES).map(([cat, name]) => {
      const mine = all.filter((x) => x.cat === cat), have = mine.filter((x) => p.ach[x.id]).length;
      return [`${name}${mine.length ? ` (${have}/${mine.length})` : ""}`, mine.map((x) => {
        const at = p.ach[x.id], secret = x.hidden && !at, value = Math.min(x.goal[2], valueOf(p, x.goal)), bar = el("i", "part"); bar.style.width = `${value / x.goal[2] * 100}%`;
        return [secret ? "thing:note" : x.icon, secret ? "A secret" : x.name, at ? `got hard${x.hard}` : "none", () => [
          el("p", "", secret ? "Nobody will tell you how to get this one." : x.text), el("div", "stats", el("span", "", CATEGORIES[cat]), el("span", "", `${"★".repeat(x.hard)}${"☆".repeat(5 - x.hard)} ${HARD[x.hard]}`)),
          ...(at ? [el("p", "", `Unlocked on ${day(at)}`)] : secret ? [] : [meter(value, x.goal[2])]), ...(x.gives && !secret ? [el("h3", "", "You get"), ...x.gives.map(reward)] : []),
          ...(at ? [button(p.shown.includes(x.id) ? "On your profile" : "Show on my profile", p.shown.includes(x.id) ? "gold" : "blue", (e) => { account.show(x.id); const on = account.p.shown.includes(x.id); e.target.className = on ? "gold" : "blue"; e.target.textContent = on ? "On your profile" : "Show on my profile"; })] : [])], at ? null : bar];
      })];
    }));
  }
  const meter = (a, b) => { const m = el("div", "meter", el("i"), el("span", "", `${a.toLocaleString("en")}/${b.toLocaleString("en")}`)); m.firstChild.style.width = `${a / b * 100}%`; return m; };
  function howToFind([k, v]) { return { night: () => `Survive night ${v} in Endless`, boss: () => `Beat ${MONSTERS[v].name}`, chest: () => `In a chest: ${PLACES[v]?.name || v} (Campaign)`, achievement: () => `Achievement: ${ACHIEVEMENTS[v].name}`, quest: () => `Campaign: ${v}`, event: () => `${v}` }[k](); }
  function blueprints(place, p) {
    place.list.append(el("p", "sum", `${Object.keys(p.bps).length} of ${BLUEPRINT_IDS.length}. A blueprint is yours forever. You still need the materials in every game. They do not work in 1 against 1.`));
    cells(place, Object.entries(RARITY).map(([rare, [name, color]]) => {
      const mine = BLUEPRINT_IDS.filter((id) => BLUEPRINTS[id].rarity === rare), have = mine.filter((id) => p.bps[id]).length;
      return [`${name} (${have}/${mine.length})`, mine.map((id) => {
        const at = p.bps[id], hidden = rare === "secret" && !at, r = RECIPES[id], rarity = el("i", "rarity", name); rarity.style.background = color;
        return [hidden ? "thing:note" : id, hidden ? "A secret" : ITEMS[id].name, `drawing ${at ? "" : "none"} r-${rare}`, () => [rarity, el("p", "", hidden ? "Somewhere, somebody drew this. That is all we know." : ui.textOf(id)), ...(hidden ? [] : [el("div", "stats", ...ui.facts(id)), el("p", "", at ? `Found on ${day(at)}` : howToFind(BLUEPRINTS[id].from)), el("small", "", `Made at the ${BLOCKS[r.need[0]].name}, level ${r.need[1]}${r.n > 1 ? `. Makes ${r.n}` : ""}`), el("div", "cost", ...Object.entries(r.cost).map(([m, n]) => { const s = el("span", "", pic(m), String(n)); s.dataset.tip = ITEMS[m].name; return s; }))])]];
      })];
    }));
  }
  function swatch(k, id) {
    if (k === "hat" || k === "outfit") return `look:${JSON.stringify({ ...profile.me.look, dress: { [k]: id } })}`; if (k === "pet") return `pet:${id}`; if (k === "badge") return BADGES[id][1]; if (k === "skin") return Object.assign(el("div", "swatch"), { style: `background:radial-gradient(circle at 35% 30%, #fff, ${SKINS[id].color} 45%, ${SKINS[id].glow})` });
    if (k === "frame") return portrait({ look: profile.me.look, style: { frame: id } }, "tile"); if (k === "title") return el("div", "swatch words", nameOf(`title:${id}`));
    return Object.assign(el("div", "swatch", k === "color" ? "Abc" : ""), { style: k === "color" ? `color:${SWATCH[k][id][1]}` : `background:${SWATCH[k][id][1]}` });
  }
  function looks(place, p) {
    const owned = account.owned(), style = account.style(), row = el("div", "kinds-row", ...Object.entries(KINDS).map(([k, [name]]) => button(name, `tiny ${k === kind ? "gold" : "blue"}`, () => { audio.play("click"); kind = k; keepOn = ""; collection(); }))); place.list.append(row);
    const items = Object.keys(KINDS[kind][1]).map((id) => {
      const full = `${kind}:${id}`, mine = owned.has(full), on = style[kind] === id, from = sources(full);
      const look = kind, first = swatch(look, id), it = [typeof first === "string" ? first : () => swatch(look, id), nameOf(full), `${mine ? "got" : "none"}${on ? " worn" : ""}`, () => [...(mine ? [button(on ? "Take off" : "Use this", on ? "blue" : "", () => { audio.play("equip"); keepOn = id; account.wear(kind, id); collection(); })] : []), el("h3", "", mine ? "You got this for" : "Do this to get it"),
        ...from.map((x) => { const secret = x.hidden && !p.ach[x.id], n = Math.min(x.goal[2], valueOf(p, x.goal)); return secret ? strip("thing:note", "A secret", el("span", "", "Nobody will tell you")) : strip(x.icon, x.name, el("div", "", el("span", "", x.text), p.ach[x.id] ? el("em", "", "✓ Done") : meter(n, x.goal[2]))); })]];
      it.pick = keepOn ? keepOn === id : on; return it;
    });
    cells(place, [[`${KINDS[kind][0]} (${items.filter((i) => i[2].startsWith("got")).length}/${items.length}). They only change how you look.`, items]]);
  }
  function trophies(place, p) { cells(place, [["Bosses you have beaten", Object.entries(TROPHIES).map(([id, name]) => { const n = p.total[`kill.${id}`] || 0, secret = !n && MONSTERS[id].secret; return [secret ? "thing:note" : `mob:${id}:normal`, secret ? "Something else" : name, n ? "got" : "none", () => [el("p", "", n ? `Beaten ${n} ${n === 1 ? "time" : "times"}` : "Not beaten yet")]]; })]]); }

  /* ---------- Best players ---------- */
  let list = "endless";
  async function ranks(back = backTo) {
    backTo = back; const pictures = { campaign: "ship:mast", endless: "cutlass", duel: "angryMask", achievements: "luckyCoin", blueprints: "thing:note", tournament: "goldenHook" }, place = sheet("Best players", Object.fromEntries(Object.entries(BOARDS).map(([id, b]) => [id, [b.name, pictures[id]]])), list, (id) => { list = id; ranks(); }, back);
    place.box.classList.add("ranks"); place.detail.remove(); const say = (t) => place.list.replaceChildren(el("p", "empty", t));
    say("One moment…");
    let r; try { r = await net.ask(`board?name=${list}`); } catch (e) { return say(e.message); } if (!place.list.isConnected) return;
    const join = r.listed === null ? null : el("div", "join", el("p", "", r.listed ? "Others can see you on these lists." : "You are not on these lists. Nobody can see your name or profile here."), button(r.listed ? "Take me off" : "Put me on the lists", `tiny ${r.listed ? "blue" : ""}`, async () => { audio.play("click"); try { await account.list(!r.listed); ranks(); } catch (e) { say(e.message); } }));
    if (join) place.box.append(join); if (!r.rows.length) return say("Nobody yet. Will you be the first?");
    const row = (x, mine) => el("div", `rank${x.place < 4 ? ` top${x.place}` : ""}${mine ? " mine" : ""}`, el("em", "", String(x.place)), plate(x, () => { audio.play("click"); player(x.name, () => ranks()); }), el("strong", "", x.value.toLocaleString("en"), el("small", "", BOARDS[list].what)));
    place.list.replaceChildren(...r.rows.map((x) => row(x, x.place === r.me?.place)), el("p", "empty", `${r.players} ${r.players === 1 ? "player" : "players"}. Same score? Whoever got there first is higher.${list === "campaign" ? " Points are for chapters, bosses, quests, secrets, places and ship parts, not for playing longer." : ""}`));
    if (r.me && r.me.place > 100) place.box.append(el("div", "me-row", row(r.me, true)));
  }

  /* ---------- A public profile ---------- */
  async function player(name, back) {
    const body = el("div", "player", el("p", "", "One moment…")); ui.modal("Player", [body], [["Back", "blue", back]]); modal.firstChild.classList.add("wide");
    try { const { player: f } = await net.ask(`player?name=${encodeURIComponent(name)}`); body.replaceChildren(...page(f)); } catch (e) { body.replaceChildren(el("p", "", e.message)); }
  }
  function page(f) {
    const flag = el("canvas", "small"); paintFlag(flag, f.flag, f.style.flag && FLAGS[f.style.flag][1]); const fact = (n, t) => el("div", "", el("b", "", typeof n === "number" ? n.toLocaleString("en") : n), el("small", "", t)), out = [];
    out.push(el("div", "top", portrait(f, "large"), el("div", "", nameOfPlayer(f), el("p", "", f.style.title ? nameOf(`title:${f.style.title}`) : ""), el("p", "", `Level ${f.lvl} · here since ${day(f.since)}`)), flag));
    const facts = [...(f.campaign ? [fact(f.campaign.chapters, "chapters"), fact(f.campaign.score, "Campaign points")] : []), ...(f.stats ? [fact(f.stats.endless, "best Endless night"), fact(f.stats.nights, "nights"), fact(f.stats.kills, "monsters"), fact(f.stats.bosses, "bosses"), fact(f.stats.crafted, "things made"), fact(f.stats.placed, "blocks placed"), fact(hours(f.stats.time), "played")] : []), ...(f.duel ? [fact(f.duel.wins, "matches won"), fact(f.duel.streak, "in a row")] : []), ...(f.achievements !== undefined ? [fact(f.achievements, "achievements")] : []), ...(f.blueprints ? [fact(f.blueprints.length, "blueprints")] : [])];
    if (facts.length) out.push(el("div", "facts", ...facts));
    const line = (title, items) => { if (items.length) out.push(el("h3", "", title), el("div", "grid", ...items)); }, cell = (picture, name, cls = "got") => { const c = el("div", `cell ${cls}`, pic(picture)); c.title = name; return c; };
    line("Proud of", (f.shown || []).map(([id]) => cell(ACHIEVEMENTS[id].icon, `${ACHIEVEMENTS[id].name}: ${ACHIEVEMENTS[id].text}`))); line("Trophies", (f.trophies || []).map((id) => cell(`mob:${id}:normal`, TROPHIES[id]))); line("Blueprints", (f.blueprints || []).filter((id) => ITEMS[id]).map((id) => cell(id, ITEMS[id].name)));
    return out;
  }
  // Your own profile, and what others may see of it.
  function own() {
    const box = el("div", "player"), hiding = el("div", "tools", ...Object.entries(PARTS).map(([id, name]) => { const b = button("", "tiny", () => { account.hiding(id); show(); }), show = () => { const off = account.hide.includes(id); b.className = `tiny ${off ? "red" : ""}`; b.textContent = `${name}: ${off ? "hidden" : "shown"}`; }; show(); return b; }));
    const { lvl, xp, need } = account.level(); box.append(plate({ ...profile.face(), lvl }), meter(xp, need), el("p", "", `${account.p.games} games, ${hours(account.p.best.time)} played. Best Endless night: ${account.p.best.endless}. Campaign: ${account.p.best.chapters} of 10 chapters.`));
    if (account.signed()) box.append(el("p", "", account.listed ? "You are on the lists of best players. This is what others see of you." : "Nobody can see your profile, because you are not on the lists of best players. If you go on them, others see this."), hiding, button("See it like others do", "blue", () => player(account.name, () => profile.show()))); else box.append(el("p", "", "Without an account nobody else can see this."));
    return box;
  }
  return { collection, ranks, player, own, plate, portrait, nameOfPlayer };
}
