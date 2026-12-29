import { RULES, ITEMS, BLOCKS, GEAR, BLUEPRINTS, RECIPES, kindOf } from "./data.js";
import { RARITY } from "./blueprints.js";
import { LEVELS } from "./levels.js";
import { starsOf, goalsOf } from "./campaign.js";
import { createChart, starRow } from "./chart.js";
import { ACHIEVEMENTS, HARD } from "./progress.js";
import { nameOf } from "./cosmetics.js";
import * as Sim from "./sim.js";
import { createView } from "./view.js";
import { createAudio } from "./audio.js";
import { createUi } from "./ui.js";
import { createAtlas } from "./atlas.js";
import { createProfile } from "./profile.js";
import { createAccount } from "./account.js";
import { createHub } from "./hub.js";
import { createSaves } from "./saves.js";
import { createLoading } from "./loading.js";
import { createSeaUi } from "./seaui.js";
import { ACTIONS, createControls, keyName } from "./controls.js";
import { createHost, createGuest } from "./coop.js";
import * as net from "./net.js";

const $ = (id) => document.getElementById(id);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(`wreck-and-roll.${k}`)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(`wreck-and-roll.${k}`, JSON.stringify(v)); } catch { /* storage blocked */ } } };
const settings = { sound: true, music: true, ...store.get("settings", {}) };
const audio = createAudio(settings), controls = createControls(store);
let view;
try { view = createView($("world"), $("overlay")); } catch (error) {
  document.body.innerHTML = "<p style='color:#fff;padding:30px;font-size:20px'>This game needs 3D graphics (WebGL), and this browser has them turned off. Try another browser, or turn on hardware acceleration.</p>";
  throw error;
}
// The raft behind the main menu, further along in a game.
function menuScene() {
  const S = Sim.createGame(7, [profile?.me.look]), p = S.players[0]; S.loot = []; for (let i = 0; i < 81; i++) S.floor.set(`${i % 9},${Math.floor(i / 9)}`, 1);
  for (const [id, x, y] of [["wallStone", 0, 0], ["wallWood", 1, 0], ["coconutGun", 2, 0], ["wallWood", 3, 0], ["door", 4, 0], ["wallWood", 5, 0], ["wallIron", 6, 0], ["cannon", 7, 1], ["wallCrystal", 8, 0], ["glove", 0, 1], ["eelTank", 1, 2], ["table", 2, 2], ["campfire", 5, 4], ["repairCrab", 6, 3], ["planter", 0, 4], ["planter", 0, 5], ["coop", 8, 3], ["barrel", 8, 4], ["lantern", 8, 7], ["duck", 7, 5], ["spikes", 3, 8]])
    S.blocks.set(`${x},${y}`, { id: S.nextId++, type: id, x, y, lvl: 1, hp: 1, max: 1, cd: 0, crop: id === "planter" ? { id: y === 4 ? "tomato" : "pumpkin", days: 0, total: 3 } : null, by: 0 });
  Object.assign(p, { x: 2.6, y: 6.6, fx: .5, fy: 1 }); p.wear.weapon = "cutlass";
  return S;
}

let profile = null, S = menuScene(), mode = "menu"; // menu, load (the screen before a game), play, map (of the Campaign), level (picking an upgrade), pause, lost (connection), over
let role = "solo", me = 0, line = null, host = null, guest = null, crew = [], rival = null, room = null; // role: solo, host, guest or versus
let kind = "endless", friendsRun = ""; // campaign, endless or versus
let pointer = null, pointed = 0, freeze = 0, takeUpgrade = null, picked = "", pausedBy = "", choiceTimer = 0, moving = null, turn = 0;
const P = () => S.players[me];
const together = () => role === "host" || role === "guest";
const touch = () => document.body.classList.contains("touch");
const QUIET = ["select", "weapon", "assign", "takeOut", "stop"]; // the guest sees these at once, without waiting for the host
function act(name, ...args) {
  if (role === "guest") { if (QUIET.includes(name)) Sim.act(S, P(), name, ...args); line.send({ k: "a", name, args }); } else Sim.act(S, P(), name, ...args);
}
let sea;
const ui = createUi(view, audio, { game: () => S, me: P, act, slot: (i) => { if (mode === "play") useSlot(i); }, key: (id) => controls.key(id), move: startMoving, sea: () => sea });
sea = createSeaUi(ui, { game: () => S, me: P, act, mini: (canvas, S) => chart.mini(canvas, S) });
const { el, pic, button, closeModal } = ui, atlas = createAtlas(ui);
const account = createAccount(store, { news, profile: (p) => profile.take(p), change() { if (mode === "menu" && profile) showMenuRaft(); } });
let hub; profile = createProfile(ui, view, audio, store, account, () => hub.own()); hub = createHub(ui, audio, account, profile);
const chart = createChart(ui, { game: () => S, go: arrive, reset: () => { audio.play("click"); resetCampaign(); }, stop: toMenu }), saves = createSaves(store, account), loading = createLoading(ui, helpLines);
function showMenuRaft() { S = menuScene(); me = 0; view.setGame(S, 0, [profile.card()]); }
showMenuRaft();
const signing = account.check();
let counting; const countSoon = () => { const game = S; clearTimeout(counting); counting = setTimeout(() => { if (S === game && !["menu", "load", "over"].includes(mode)) account.send(S); }, 1200); }; // a few things at once count together
// New achievements and blueprints slide in, also in the menu.
function news({ ach, bps }) {
  for (const id of ach) { const a = ACHIEVEMENTS[id]; ui.card(a.icon, `Achievement · ${HARD[a.hard]}`, a.name, "#ffc72e", "award"); for (const g of a.gives || []) ui.card(a.icon, "New for you", nameOf(g), "#8dff9a"); }
  for (const id of bps) { if (S.mode !== "versus" && mode !== "menu" && role !== "guest" && !S.bps.includes(id)) S.bps.push(id); ui.card(id, `${RARITY[BLUEPRINTS[id].rarity][0]} blueprint`, ITEMS[id].name, RARITY[BLUEPRINTS[id].rarity][1], "award"); }
  if (ach.length || bps.length) audio.play("award");
}
// You are building as long as the chosen hotbar slot holds a block, or while you move one.
const building = () => { if (moving) return moving.type; const id = Sim.held(P()); return id && BLOCKS[id] && S.day ? id : null; };
const stopBuilding = () => { if (moving) moving = null; else if (BLOCKS[Sim.held(P())]) act("weapon"); };
function startMoving(b) { if (BLOCKS[Sim.held(P())]) act("weapon"); moving = { type: b.type, x: b.x, y: b.y, id: b.id }; turn = b.rot || 0; }

/* ---------- Size of buttons and text ---------- */
let scale = 1;
function resize() {
  scale = innerWidth > 760 && innerHeight > 480 ? Math.max(.85, Math.min(innerWidth / 1366, innerHeight / 768, 3.2)) : 1;
  document.documentElement.style.setProperty("--ui", scale.toFixed(3)); view.setScale(scale);
}
addEventListener("resize", resize); resize();

/* ---------- Fullscreen ---------- */
const framed = window.parent !== window; // opened from the homepage, which does the first fullscreen itself
const isFull = () => { try { return !!(document.fullscreenElement || framed && window.parent.document.fullscreenElement); } catch { return !!document.fullscreenElement; } };
async function goFull() {
  try {
    await document.documentElement.requestFullscreen({ navigationUI: "hide" });
    await navigator.keyboard?.lock?.(["Escape"]); // then Escape closes your bag first; hold it to leave fullscreen
    return true;
  } catch { return isFull(); }
}
async function toggleFull() {
  audio.play("click");
  if (isFull()) { if (document.fullscreenElement) await document.exitFullscreen().catch(() => {}); else await window.parent.document.exitFullscreen().catch(() => {}); }
  else if (!await goFull()) ui.notice("This browser does not allow fullscreen");
}
const fullChanged = () => { if (!isFull() && mode === "play" && role === "solo") pause(); };
document.addEventListener("fullscreenchange", fullChanged);
if (framed) try {
  const page = window.parent.document; page.addEventListener("fullscreenchange", fullChanged);
  addEventListener("pagehide", () => page.removeEventListener("fullscreenchange", fullChanged)); // otherwise the homepage keeps every closed game in memory
} catch { /* another site */ }

/* ---------- Input ---------- */
const keys = new Set(), stick = { x: 0, y: 0 };
let fighting = false, drag = null, listen = null; // fighting: you hold the button with a weapon in your hand; listen: waiting for a new key
const down = (action) => { for (const code of keys) if (controls.actionOf(code) === action) return true; return false; };
// Not used for a level-up: whoever is still holding a key keeps walking and fighting afterwards.
const letGo = () => { keys.clear(); fighting = false; stick.x = stick.y = 0; drag = null; $("stick").firstElementChild.style.transform = ""; };
const NOTHING = { x: 0, y: 0, attack: false };
function input() {
  if (mode !== "play" || ui.isOpen()) return NOTHING; // with a screen open your character does nothing
  const p = P(), out = { x: stick.x + down("right") - down("left"), y: stick.y + down("down") - down("up"), attack: fighting && !building() && !p.steer }, mouse = pointer && !touch() && performance.now() - pointed < 2500 && view.pointAt(pointer.x, pointer.y);
  if (mouse) { const to = { x: mouse.x - p.x, y: mouse.y - p.y }; out.look = to; if (keys.has(controls.code("use"))) out.aim = to; }
  return out;
}
// The square where a block would go: under the mouse, or else right in front of you.
const front = () => ({ x: Math.floor(P().x + P().fx * 1.25), y: Math.floor(P().y + P().fy * 1.25) });
const square = () => pointer ? view.tileAt(pointer.x, pointer.y) : front();
const problemAt = (t) => moving ? Sim.moveProblem(S, P(), moving, t.x, t.y) : Sim.placeProblem(S, P(), building(), t.x, t.y);
function put(t) {
  if (!moving) return act("place", t.x, t.y, turn);
  if (moving.x === t.x && moving.y === t.y && turn === (S.blocks.get(`${t.x},${t.y}`)?.rot || 0)) { moving = null; return; }
  const problem = problemAt(t); if (problem) { ui.notice(problem); return audio.play("no"); }
  act("move", moving.x, moving.y, t.x, t.y, turn); moving = null;
}
// One button for what you hold: hit, build, eat, plant, throw, repair or fish.
function use(from) {
  const p = P(), id = Sim.held(p);
  if (p.steer || p.down) return;
  if (building()) { const t = from === "punch" ? front() : square(); if (t) { drag = `${t.x},${t.y}`; put(t); } return; }
  if (id && !GEAR[id] && !BLOCKS[id]) return act("use", id);
  fighting = true;
}
function cancel() { // always the last thing you started
  const p = P(), id = Sim.held(p);
  if (building()) return stopBuilding(); if (p.steer || p.fish > 0) return act("stop"); if (id && !GEAR[id]) act("weapon");
}
function useSlot(i) {
  if (ui.isOpen()) { // put what you clicked in the bag into this slot
    const id = ui.assignable();
    if (id) { act("assign", i, id); ui.render(); return; }
    ui.close();
  }
  moving = null;
  const id = P().bar[i]; if (!id) return audio.play("no");
  if (P().sel === i && !GEAR[id]) act("weapon"); else act("select", i);
}
function toggleBag() { if (ui.isOpen()) { ui.close(); audio.play("click"); } else if (!P().down) { stopBuilding(); ui.show("bag"); } }
function toggleMap() { if (!S.sea) return ui.notice("The map is for the Campaign"); openMap(); }
function interact() {
  if (ui.isOpen()) return ui.isOpen().cls === "talk" ? sea.answer() : ui.close();
  const f = !building() && Sim.focus(S, P()); if (!f) return;
  if (f.kind === "steer") act("steer"); else if (f.kind === "touch") act("touch", f.id); else if (f.kind === "harvest") act("harvest", f.b.x, f.b.y); else ui.show(f.b);
}
const DO = { use, cancel, act: interact, bag: toggleBag, map: toggleMap, turn() { if (building()) { turn = (turn + 1) & 3; audio.play("click"); } }, ready() { act("ready"); } };
function pressed(code) { // a key or a mouse button
  const action = controls.actionOf(code);
  if (ui.isOpen()?.cls === "talk") { // choose what you say
    if (/^Digit[1-9]$/.test(code)) return sea.answer(Number(code[5]) - 1);
    if (action === "up" || action === "down") return sea.choose(action === "up" ? -1 : 1);
    if (["use", "act"].includes(action) || code === "Space" || code === "Enter") return sea.answer();
    if (action === "cancel") ui.close(); return;
  }
  if (/^Digit[1-6]$/.test(code)) return useSlot(Number(code[5]) - 1);
  if (!action || !DO[action]) return;
  if (ui.isOpen() && !["bag", "act", "map"].includes(action)) { if (action === "cancel") ui.close(); return; }
  DO[action]();
}
addEventListener("keydown", (e) => {
  if (listen) { e.preventDefault(); if (!e.repeat) listen(e.code); return; }
  if (e.ctrlKey || e.metaKey || e.altKey || /^(SELECT|INPUT)$/.test(e.target.tagName)) return;
  if (mode === "play" && (/^(Arrow|Space|Tab|Enter)/.test(e.code) || controls.actionOf(e.code))) e.preventDefault();
  if (e.repeat) return;
  if (mode === "menu") { if ($("modal").hidden) wake(); return; }
  if (mode === "level") { keys.add(e.code); const n = { Digit1: 0, Digit2: 1, Digit3: 2 }[e.code]; if (n !== undefined) takeUpgrade?.(n); return; }
  if (mode === "map") { if (!$("modal").hidden) return; if (chart.key(e.code)) return e.preventDefault(); if ((e.code === "Escape" || controls.actionOf(e.code) === "map") && !chart.busy) { chart.close(); mode = "play"; } return; }
  if (e.code === "Escape") { if (mode === "pause") return resume(); if (mode !== "play") return; if (ui.isOpen()) return ui.close(); return pause(); }
  if (mode !== "play") return;
  keys.add(e.code); pressed(e.code);
});
addEventListener("keyup", (e) => { keys.delete(e.code); if (!down("use")) fighting = false; });
addEventListener("blur", letGo);
addEventListener("contextmenu", (e) => e.preventDefault());
addEventListener("pointerdown", (e) => { if (listen && e.pointerType !== "touch" && e.button) { e.preventDefault(); e.stopPropagation(); listen(`Mouse${e.button}`); } }, true);
const world = $("world"), at = (e) => ({ x: e.clientX, y: e.clientY });
world.addEventListener("pointermove", (e) => {
  pointer = at(e); pointed = performance.now();
  if (drag && !moving && building()) { // hold and drag to place a row
    const t = square(), k = t && `${t.x},${t.y}`;
    if (t && k !== drag) { drag = k; if (!problemAt(t)) put(t); }
  }
});
world.addEventListener("pointerleave", () => { if (!touch()) pointer = null; });
world.addEventListener("pointerdown", (e) => {
  if (e.pointerType === "touch") document.body.classList.add("touch"); else document.body.classList.remove("touch");
  if (mode !== "play") return;
  pointer = at(e); pointed = performance.now();
  if (ui.isOpen()) return ui.close();
  if (e.pointerType === "touch") { if (building()) use(); return; } // on a phone you tap where a block goes; hitting is the green button
  const code = `Mouse${e.button}`; keys.add(code); pressed(code);
});
addEventListener("pointerup", (e) => { drag = null; if (e.pointerType === "touch") return; keys.delete(`Mouse${e.button}`); if (!down("use")) fighting = false; });
world.addEventListener("wheel", (e) => { // scroll through your hotbar
  if (mode !== "play" || ui.isOpen() || moving) return;
  const p = P();
  for (let k = 1, i = Math.max(0, p.sel); k <= RULES.slots; k++) { i = (i + Math.sign(e.deltaY) + RULES.slots) % RULES.slots; const id = p.bar[i]; if (id && (!BLOCKS[id] || S.day)) { if (i !== p.sel) act("select", i); return; } }
}, { passive: true });
const stickEl = $("stick");
const moveStick = (e) => { const r = stickEl.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / 46, y = (e.clientY - r.top - r.height / 2) / 46, l = Math.max(1, Math.hypot(x, y)); stick.x = x / l; stick.y = y / l; stickEl.firstElementChild.style.transform = `translate(${stick.x * 38}px, ${stick.y * 38}px)`; };
stickEl.addEventListener("pointerdown", (e) => { stickEl.setPointerCapture(e.pointerId); moveStick(e); });
stickEl.addEventListener("pointermove", (e) => { if (stickEl.hasPointerCapture(e.pointerId)) moveStick(e); });
stickEl.addEventListener("lostpointercapture", () => { stick.x = stick.y = 0; stickEl.firstElementChild.style.transform = ""; });
$("punch").addEventListener("pointerdown", (e) => { $("punch").setPointerCapture(e.pointerId); if (mode === "play" && !ui.isOpen()) use("punch"); });
$("punch").addEventListener("lostpointercapture", () => { fighting = false; drag = null; });
const press = (id, run) => $(id).addEventListener("click", (e) => { e.currentTarget.blur(); if (mode === "play") run(); });
press("bag", toggleBag); press("pause", () => pause()); press("prompt", interact); press("ready", () => act("ready")); press("map", toggleMap); press("mini", toggleMap);
press("stop", () => { stopBuilding(); audio.play("click"); }); press("turn", DO.turn);
press("free", () => { if (ui.isOpen()) ui.close(); stopBuilding(); ui.show("free"); });
$("full").addEventListener("click", (e) => { e.currentTarget.blur(); toggleFull(); });

/* ---------- Menus ---------- */
const wipe = (then) => { $("wipe").classList.remove("go"); void $("wipe").offsetWidth; $("wipe").classList.add("go"); setTimeout(then, 480); };
function intro() {
  const letters = (text, from) => [...text].map((c, i) => `<span class="${c === "&" ? "and" : ""}" style="--i:${from + i}">${c === "&" ? "&amp;" : c}</span>`).join("");
  const item = (go, cls, name, path) => `<div><button class="${cls}" data-go="${go}" aria-label="${name}"><svg viewBox="0 0 24 24"><path d="${path}"/></svg></button>${name}</div>`;
  $("menu").innerHTML = `<div id="logo"><div class="one">${letters("WRECK", 0)}</div><div class="two">${letters("&ROLL", 5)}</div></div><div id="start">Click to start</div><div id="home">
    ${item("help", "blue", "How to play", "M8 8a4 4 0 1 1 6 4c-1.500 1-2 1.500-2 3h-2.500c0-3 1-3.700 2.500-4.800A1.700 1.700 0 1 0 10.500 8zM9.200 17h3v3h-3z")}
    ${item("atlas", "red", "Atlas", "M2 4c4-1.500 7-1 9.300.8v15C9 18 6 17.500 2 19zM22 4c-4-1.500-7-1-9.300.8v15C15 18 18 17.500 22 19z")}
    ${item("collection", "gold", "Collection", "M12 2l3 6.300 6.800.9-5 4.700 1.300 6.900L12 17.500 5.900 20.800l1.300-6.900-5-4.700L9 8.300z")}
    ${item("play", "play", "Play", "M7 4l13 8-13 8z")}
    ${net.ACCOUNTS ? item("ranks", "red", "Best players", "M9 3h6v18H9zM2 10h6v11H2zM16 13h6v8h-6z") : ""}
    ${item("you", "blue", "You", "M12 2.500a4.700 4.700 0 1 1 0 9.400 4.700 4.700 0 0 1 0-9.400zM3 21.500c0-5 3.500-8 9-8s9 3 9 8z")}
    ${item("sound", "gold", "Sound", "M3 9v6h4l6 5V4L7 9zM16 8.500a5 5 0 0 1 0 7M18.500 5.500a9 9 0 0 1 0 13")}</div>`;
  setTimeout(() => $("logo")?.classList.add("done"), 1900);
  $("menu").addEventListener("click", wake);
  const GO = { play: chooseMode, help, collection: () => hub.collection(closeModal), ranks: () => hub.ranks(closeModal), sound: () => sounds(), atlas: () => atlas.show(audio, closeModal), you: () => profile.show(() => { closeModal(); showMenuRaft(); }) };
  for (const b of $("menu").querySelectorAll("[data-go]")) b.addEventListener("click", () => { audio.play("click"); GO[b.dataset.go](); });
}
function wake() {
  audio.start();
  if ($("menu").classList.contains("ready-menu")) return;
  $("menu").classList.add("ready-menu"); audio.play("thud");
}
const choice = (picture, title, text, cls, run) => { const b = button("", cls, () => { audio.play("click"); run(); }); b.append(pic(picture), title, el("small", "", text)); if (!run) b.disabled = true; return b; };
async function chooseMode() {
  await signing; await account.check();
  const { best } = account.p, modes = el("div", "modes four",
    choice("ship:mast", "Campaign", best.campaigns ? "Finished! Sail again?" : best.chapters ? `Your best: ${best.chapters} of 10 chapters` : "Sail from island to island and find every secret", "gold", campaign),
    choice("cutlass", "Endless", best.endless ? `Your best: ${best.endless} ${best.endless === 1 ? "night" : "nights"}` : "How many nights can you survive?", "", endless),
    choice("angryMask", "1 against 1", "Same monsters, same luck. Who lasts longest?", "red", account.online && (() => lobby("versus"))), choice("goldenHook", "Tournaments", "Coming soon", "blue", null));
  ui.modal("Choose a mode", [modes, el("p", "", account.online ? "" : "This site has no game server yet: you can play alone, and this browser remembers what you earn.")], [["Back", "red", closeModal]]);
  document.querySelector("#modal .sheet").classList.add("wide");
}
function endless() {
  ui.modal("Endless", [el("div", "modes two", choice("plank", "Alone", "Just you and the sea", "", () => startSolo()), choice("table", "Together", account.online ? "Two players on one raft" : "This needs the game server", "blue", account.online && (() => lobby("coop"))))], [["Back", "red", chooseMode]]);
}
// No questions first: you go on where you were. The Campaign is for one player.
async function campaign() { startCampaign(await saves.get("auto") || await saves.get("checkpoint")); }
// Two questions, because there is no way back.
function resetCampaign() {
  const no = ["No, keep it", "", closeModal];
  ui.modal("Reset the Campaign?", [el("p", "", "Your raft, your things, your map and your quests will be gone."), el("p", "", "Achievements, blueprints and looks stay.")], [["Yes, reset it", "red", () => ui.modal("Are you really sure?", [el("p", "", "This cannot be undone.")], [["Delete my Campaign", "red", () => { saves.wipe(); audio.play("thud"); closeModal(); startCampaign(null); }], no])], no]);
}

/* ---------- The map of the Campaign ---------- */
let cleared = null; // the level you just cleared, waiting for a quiet moment to show it
function openMap(options) { if (!["play", "map"].includes(mode)) return; ui.close(); stopBuilding(); letGo(); if (P().steer) act("stop"); mode = "map"; cleared = null; audio.play("click"); chart.show({ ...options, away() { if (mode === "map") mode = "play"; } }); }
function arrive(id, again) { // the raft on the map has reached the next level
  wipe(() => { act("travel", id, again); view.setGame(S, me, crew); mode = "play"; last = performance.now(); audio.mood("day"); saves.save(S, "checkpoint"); keep(); });
}
function showCleared(e) {
  cleared = null; const stars = starsOf(S, e.id), more = e.fresh.length; mode = "map"; letGo(); audio.play("award");
  ui.modal(LEVELS[e.id].night ? "You made it!" : "Island cleared!", [el("p", "lead", e.name), starRow(ui, stars), el("p", "", more ? `${more === 1 ? "A new place appears" : `${more} new places appear`} on your map.` : LEVELS[e.id].place && !stars[1] ? "There is still something to find here." : "")], [["To the map", "gold", () => { closeModal(); openMap({ fresh: e.fresh }); }], [LEVELS[e.id].night ? "Stay on the raft" : "Look around", "blue", () => { closeModal(); mode = "play"; }]]);
}
// What the keys do in this kind of game. Also shown before you start.
function helpLines(which = kind, fingers = touch()) {
  const key = (id) => controls.key(id), four = ["up", "left", "down", "right"].map(key).join(" "), walk = four === "W A S D" ? "WASD" : four;
  return (fingers ? [["Walk", "Left stick"], ["Hit or use", "Green button"], ["Make things", "Tap the bag"], ["Choose", "Tap your hotbar"], ["Build", "Choose a block and tap a place"], ["Talk, open, sail", "Tap the button that appears"], which === "campaign" && ["Map", "Tap the small map"]]
    : [["Walk", walk], ["Hit, build, eat, fish: use what you hold", key("use")], ["Stop or go back", key("cancel")], ["Talk, open, sail", key("act")], ["Bag and crafting", key("bag")], which === "campaign" && ["Map", key("map")], ["Choose from your hotbar", "1 - 6"], ["Turn a block", key("turn")], ["Start the night", key("ready")], ["Pause", "Esc"]]).filter(Boolean);
}
function help() { explain("endless", closeModal); }
function explain(which, back) {
  const tabs = mode === "menu" ? [el("div", "pick", ...[["campaign", "Campaign"], ["endless", "Endless"], ["versus", "1 against 1"]].map(([id, name]) => button(name, id === which ? "gold" : "blue", () => { audio.play("click"); explain(id, back); })))] : [];
  ui.modal("How to play", [...tabs, ...loading.explain(which, touch())], [...(touch() ? [] : [["Change keys", "blue", () => keyPage(() => explain(which, back))]]), ["Got it", "", back]]); document.querySelector("#modal .sheet").classList.add("wide");
}
function keyPage(back, note = "") {
  listen = null; ui.labels(); const rows = el("div", "keylist", ...Object.entries(ACTIONS).map(([id, [name]]) => { const b = button(controls.key(id), "tiny blue", () => { audio.play("click"); b.textContent = "Press a key…"; b.className = "tiny gold"; listen = (code) => { listen = null; keyPage(back, code === "Escape" ? "" : controls.set(id, code)); }; }); return el("div", "", el("b", "", name), b); }));
  ui.modal("Change keys", [rows, el("p", "error", note), el("p", "hint", "Space also uses what you hold, and the arrow keys also walk.")], [["Normal keys", "red", () => { controls.reset(); keyPage(back); }], ["Done", "", () => { listen = null; back(); }]]);
}
function sounds(back = closeModal) { // the game picks the music that fits the moment
  const label = (k) => `${k === "sound" ? "Sounds" : "Music"}: ${settings[k] ? "on" : "off"}`, flip = (k) => () => { settings[k] = !settings[k]; store.set("settings", settings); audio.start(); audio.apply(); sounds(back); };
  ui.modal("Sound", [], [[label("sound"), settings.sound ? "" : "red", flip("sound")], [label("music"), settings.music ? "" : "red", flip("music")], ["Back", "blue", back]]);
}

/* ---------- Playing with someone else ---------- */
function hangUp() { line?.close(); line = null; room = null; }
function lobby(which) {
  hangUp();
  const code = el("input", "code"), text = el("p", "error"); code.maxLength = 4; code.placeholder = "CODE"; code.autocapitalize = "characters"; code.spellcheck = false; code.setAttribute("aria-label", "Code of your friend's game");
  const join = () => { if (code.value.trim().length === 4) call({ t: "join", code: code.value.trim(), me: profile.card() }, text); else text.textContent = "The code has 4 letters"; };
  code.addEventListener("keydown", (e) => { if (e.key === "Enter") join(); });
  ui.modal(which === "versus" ? "1 against 1" : "Endless together", [el("div", "lobby", el("div", "", el("p", "", "Start a game and give the code to your friend."), button("Make a game", "", () => { audio.play("click"); call({ t: "host", mode: which, me: profile.card() }, text); })), el("div", "", el("p", "", "Did your friend make a game?"), code, button("Join", "blue", () => { audio.play("click"); join(); }))), text], [["Back", "red", () => { hangUp(); chooseMode(); }]]);
}
function waitingRoom() {
  const seat = (c, empty) => { const d = el("div", "seat"); if (c) d.append(hub.portrait(c), hub.nameOfPlayer(c), ...(c.lvl ? [button("Profile", "tiny blue", () => { audio.play("click"); hub.player(c.name, waitingRoom); })] : [])); else d.append(el("div", "nobody", "?"), el("b", "", empty)); return d; };
  const self = { ...profile.card(), lvl: account.level().lvl }, pair = room.seat ? [room.peer, self] : [self, room.peer], full = !!room.peer;
  const body = [el("p", "", full ? "Ready to go!" : "Tell your friend this code:"), ...(full ? [] : [el("div", "bigcode", room.code)]), el("div", "seats", seat(pair[0], ""), seat(pair[1], "Waiting…"))];
  if (full && room.seat) body.push(el("p", "", `${room.peer.name} starts the game.`));
  ui.modal({ coop: "Endless together", versus: "1 against 1" }[room.mode], body, [...(full && !room.seat ? [["Start", "", startRoom]] : []), ["Stop", "red", () => { hangUp(); chooseMode(); }]]);
}
function call(first, text) {
  hangUp(); text.textContent = "One moment…";
  const own = line = net.connect(Object.fromEntries(Object.entries({
    room(m) { room = m; waitingRoom(); },
    peer(m) { room.peer = m.me; audio.play("ready"); if (mode === "menu") waitingRoom(); },
    error(m) { line = null; if (text.isConnected) text.textContent = m.text; },
    message,
    progress(m) { account.progress(m); },
    lost() { if (mode === "load") return loading.status("Your connection is gone. Trying again…"); if (mode !== "menu") lost("Your connection is gone. Trying again…"); },
    back(m) { if (mode === "load") loading.status("You are back"); if (mode === "lost" && m.peer) found(); },
    gone() { if (mode === "load") return loading.status(`${room.peer.name} lost the connection…`); if (mode === "menu") { room.peer = room.seat ? room.peer : null; return waitingRoom(); } lost(`${room.peer.name} lost the connection. Waiting…`); },
    here() { if (mode === "load") { loading.status(`${room.peer.name} is back`); if (role === "host") host.start(S, crew, { kind }); if (set.mine) line.send({ k: "set" }); } if (mode === "lost") found(); },
    left() { if (mode === "menu") { if (room.seat) { hangUp(); ui.modal("Too bad", [el("p", "", "Your friend stopped this game.")], [["OK", "", chooseMode]]); } else { room.peer = null; waitingRoom(); } } else friendLeft(); },
    closed() { friendLeft(); },
  }).map(([k, run]) => [k, (...a) => { if (line === own) run(...a); }])));
  line.start(first);
}
function startRoom() { if (room.mode === "versus") startVersus(anySeed(), true); else startHost(); }
function message(m) {
  if (m.k === "vs") return startVersus(m.seed, false, m.quick);
  if (m.k === "v" && role === "versus" && m.seed === S.seed) { rival = m; return judge(); }
  if (m.k === "again") { if (role === "host" && mode === "over") again(); if (role === "versus" && mode === "over" && !room.seat) startVersus(anySeed(), true, true); return; }
  if (m.k === "set") { set.theirs = true; return bothSet(); }
  if (m.k === "crew" && role === "host" && Array.isArray(m.bps)) { for (const id of m.bps) if (Object.hasOwn(BLUEPRINTS, id) && !S.bps.includes(id)) S.bps.push(id); return; } // what your friend has unlocked can be made on this raft too
  if (m.k === "run" && role === "host" && typeof m.id === "string" && room.peer) { (S.runs ||= {})[room.peer.name.toLowerCase()] = m.id.slice(0, 32); return; }
  if (m.k === "pause" && together()) return m.on ? showPause(m.by) : endPause();
  if (role === "host") return host.message(S, m);
  if (room?.seat && room.mode !== "versus") {
    if (m.k === "start") {
      const same = !["menu", "over"].includes(mode) && guest?.S && JSON.parse(m.state).seed === S.seed && !m.quick;
      guest ||= createGuest(line); guest.message(m);
      if (same) { S = guest.S; view.setGame(S, 1, crew); return; } // the same game after a lost connection
      crew = m.crew; friendsRun = m.run || ""; prepare(guest.S, "guest", 1, m.kind, m.quick);
    } else guest?.message(m);
  }
}
function lost(text) { // waiting for a connection; in a match the clock keeps running
  if (mode === "over") return;
  if (role === "versus") { ui.notice(text); return; }
  mode = "lost"; letGo(); ui.close();
  ui.modal("Hold on", [el("p", "", text)], [["Go on alone", "blue", goAlone], ["Stop", "red", toMenu]]);
}
function found() { closeModal(); mode = pausedBy ? "pause" : "play"; picked = ""; if (pausedBy) showPause(pausedBy); if (role === "host") host.start(S, crew, { kind }); }
function goAlone() {
  if (role === "guest") guest.takeOver(); else if (role === "host") Sim.setAway(S, 1, true);
  hangUp(); role = "solo"; pausedBy = ""; picked = ""; closeModal(); mode = "play"; if (!S.over) ui.banner("On your own", "Good luck");
}
function friendLeft() {
  if (role === "versus" && mode !== "load") { if (mode === "over" && finished) return; const name = room?.peer?.name || "Your friend"; hangUp(); return finish("You win!", `${name} left the match.`); }
  if (mode !== "load" && !together() || mode === "over") { hangUp(); if (mode === "over") role = "solo"; return; }
  const name = room?.peer?.name || "Your friend"; if (mode === "load") { loading.close(); hangUp(); return ui.modal("Too bad", [el("p", "", `${name} left.`)], [["OK", "", toMenu]]); }
  mode = "lost"; letGo(); ui.close();
  ui.modal(`${name} left`, [el("p", "", "You can go on alone from here.")], [["Go on alone", "", goAlone], ["Stop", "red", toMenu]]);
}

/* ---------- Start and stop ---------- */
const anySeed = () => Math.floor(Math.random() * 2 ** 31), set = { mine: false, theirs: false }, paint = () => new Promise((done) => { const t = setTimeout(done, 400); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(t); done(); })); });
// First the screen that explains the game while everything loads. quick: you just played this, so start at once.
function prepare(state, newRole, seat, which, quick) {
  S = state; role = newRole; me = seat; kind = which; letGo(); ui.close(); closeModal(); audio.start(); set.mine = false; if (quick) set.theirs = true; mode = "load"; moving = null;
  view.setGame(S, me, crew); view.setMenu(true); document.body.classList.remove("in-menu", "night", "soon", "low-health"); document.body.classList.add("preparing");
  const count = async () => { await account.begin(S, friendsRun); if (role === "guest" && line) { if (account.run) line.send({ k: "run", id: account.run }); line.send({ k: "crew", bps: Object.keys(account.p.bps) }); } };
  if (quick) { if (S.mode !== "versus") count(); return begin(); }
  const first = [...new Set([...S.loot.map((l) => l.item), ...[...S.blocks.values()].map((b) => b.type), ...Object.keys(S.items), ...Object.keys(S.gear), ...Object.values(RECIPES).filter((r) => r.need[0] === "hand" || r.need[1] === 1).map((r) => r.out)])].filter((id) => ITEMS[id] && !ITEMS[id].blueprint && !view.hasIcon(id)), skip = store.get("skip", {});
  loading.show({
    kind, touch: touch(), seen: account.p.games > 3, friend: room?.peer?.name, skip: !!skip[kind], setSkip(on) { store.set("skip", { ...store.get("skip", {}), [kind]: on }); }, stop: toMenu,
    steps: [...(S.mode === "versus" ? [] : [["Your account…", count]]), ["The sea and the islands…", paint], ["Pictures…", async (part) => { for (const [i, id] of first.entries()) { view.icon(id); part((i + 1) / first.length); if (i % 4 === 3) await new Promise((r) => setTimeout(r)); } }]],
    go() { set.mine = true; if (role === "solo") return begin(); line?.send({ k: "set" }); if (!set.theirs) loading.status(`Waiting for ${room?.peer?.name || "your friend"}…`); bothSet(); },
  });
}
function bothSet() { if (mode === "load" && set.mine && set.theirs) begin(); }
function begin() {
  loading.close(); set.theirs = false; view.setMenu(false); document.body.classList.remove("preparing", "in-menu"); document.body.classList.toggle("duel", role === "versus");
  picked = ""; pausedBy = ""; choiceTimer = 0; finished = false; rest = 0; freeze = 0; last = performance.now(); bestBefore = account.p.best.endless; mode = "play"; audio.mood(S.day ? "day" : "night"); ui.labels();
  if (role === "versus" && !room?.seat) line?.control({ t: "match", seed: S.seed });
  if (S.sea) { const home = LEVELS[S.sea.level]; cleared = null; if (mapFirst || S.sea.clear[S.sea.level] && role === "solo") openMap(); else ui.banner(home.name, goalsOf(S, home.id)[0][0]); mapFirst = false; saves.save(S, "checkpoint"); } else ui.banner("Get ready", `The first night starts in ${RULES.start} seconds`);
}
const newGame = (which, seed, people) => { const G = Sim.createGame(seed, people.map((c) => c.look), { mode: which, bps: Object.keys(account.p.bps) }); G.players.forEach((p, i) => { p.name = people[i].name; }); return G; };
function startSolo(quick) { hangUp(); crew = [profile.card()]; const G = newGame("endless", anySeed(), crew); wipe(() => prepare(G, "solo", 0, "endless", quick === true)); }
function startHost(quick) { crew = [profile.card(), room.peer]; const G = newGame("endless", anySeed(), crew); quick = quick === true; set.theirs = false; host ||= createHost(line); role = "host"; S = G; mode = "load"; host.start(G, crew, { kind: "endless", quick }); wipe(() => prepare(G, "host", 0, "endless", quick)); }
let mapFirst = false;
function startCampaign(data, quick) {
  chart.close(); hangUp(); crew = [profile.card()]; let G;
  if (data) { G = Sim.unpack(data.state); Sim.seatPlayers(G, [crew[0].look]); G.players[0].name = crew[0].name; for (const id of Object.keys(account.p.bps)) if (!G.bps.includes(id)) G.bps.push(id); } else G = newGame("campaign", anySeed(), crew);
  wipe(() => prepare(G, "solo", 0, "campaign", quick === true));
}
function startVersus(seed, tell, quick) { if (tell) line.send({ k: "vs", seed, quick }); rival = null; const G = newGame("versus", seed, [profile.card()]); set.theirs = false; role = "versus"; mode = "load"; wipe(() => { crew = [profile.card()]; prepare(G, "versus", 0, "versus", quick); }); }
// Once more: Endless from the start, the Campaign from the moment you arrived at this level.
async function again() { if (kind === "campaign") startCampaign(await saves.back(), true); else if (role === "host") startHost(true); else startSolo(true); }
// Keeps where you are in the Campaign. Not while you are losing.
function keep(leaving) { if (S.sea && !S.over && !["menu", "load"].includes(mode)) saves.save(S, "auto", leaving); }
function toMenu() { keep(); chart.close(); closeModal(); if (!["menu", "load"].includes(mode)) account.send(S); loading.close(); hangUp(); host = guest = null; friendsRun = ""; set.theirs = false; mode = "load"; wipe(() => { closeModal(); ui.close(); role = "solo"; showMenuRaft(); view.setMenu(true); mode = "menu"; document.body.classList.add("in-menu"); document.body.classList.remove("preparing", "night", "soon", "low-health", "duel"); audio.mood("menu"); }); }
addEventListener("pagehide", () => { if (["menu", "load"].includes(mode)) return; keep(true); account.send(S, true); });
function pause() {
  if (mode !== "play") return;
  if (together()) line.send({ k: "pause", on: 1, by: P().name });
  showPause("");
}
function showPause(by) {
  if (mode === "over" || mode === "lost") return;
  mode = "pause"; pausedBy = by || "you"; letGo();
  ui.modal(by ? `${by} paused the game` : role === "versus" ? "Menu" : "Paused", [...(role === "versus" ? [el("p", "", "The match goes on while you are here! If you stop, your friend wins.")] : []), ...(S.sea ? [el("p", "", "Your Campaign is saved when you stop. If you sink, you try the same level again.")] : []), ...(S.cheat ? [el("p", "", "You used free stuff, so this game does not count.")] : []), el("div", "menu-row", ...[["Continue", "", resume], ["How to play", "blue", () => explain(kind, () => showPause(by))], ["Collection", "gold", () => hub.collection(() => showPause(by))], ["Atlas", "blue", () => atlas.show(audio, () => showPause(by))], ["Sound", "gold", () => sounds(() => showPause(by))], [S.sea ? "Save and stop" : "Stop", "red", toMenu]].map(([t, c, run]) => button(t, c, () => { audio.play("click"); run(); })))], []);
}
function endPause() { if (mode !== "pause") return; closeModal(); mode = "play"; pausedBy = ""; picked = ""; }
function resume() { if (together()) line.send({ k: "pause", on: 0 }); endPause(); }

let finished = false, bestBefore = 0;
const survived = () => Math.max(0, S.day ? S.night : S.night - 1), nightsOf = (n) => `${n} ${n === 1 ? "night" : "nights"}`;
function gameOver() {
  if (mode === "over") return;
  mode = "over"; ui.close(); letGo(); pausedBy = ""; moving = null;
  if (role === "versus") { status(1); if (!finished) ui.modal("You sank", [el("p", "", `You survived ${nightsOf(survived())}. ${room?.peer?.name || "Your friend"} is still going…`)], [["Stop", "red", toMenu]]); return judge(); }
  const nights = survived(), game = S, campaign = !!S.sea, first = role !== "guest"; account.send(S); if (campaign) saves.back();
  setTimeout(() => {
    if (mode !== "over" || S !== game) return;
    const record = !campaign && !S.cheat && nights > bestBefore, go = !first ? () => line?.send({ k: "again" }) : again;
    ui.modal(record ? "New record!" : "You sank", campaign ? [el("p", "", `${LEVELS[S.sea.level].name} was too much this time. You get everything back that you had when you arrived here.`), el("p", "", "Build more walls, or first find better things on other islands.")]
      : [el("p", "", `You survived ${nightsOf(nights)}, beat ${S.kills} monsters and reached level ${S.lvl}.`), el("p", "", S.cheat ? "Games with free stuff do not count for your record." : `Your best: ${Math.max(nights, bestBefore)}`)], [[campaign ? "Try again" : "Again", "", () => { if (role === "solo") closeModal(); go(); }], ...(campaign ? [["To the map", "gold", () => { closeModal(); mapFirst = true; go(); }]] : []), ["Menu", "blue", toMenu]]);
  }, 1100);
}
// 1 against 1: most nights wins, then who lasted longest.
let lastStatus = 0;
function status(dead) { line?.send({ k: "v", seed: S.seed, night: S.night, day: S.day, time: Math.round(S.time * 10) / 10, hp: P().hp / P().stats.max, lvl: S.lvl, kills: S.kills, over: !!dead || S.over }); }
const result = (win) => line?.control({ t: "result", seed: S.seed, win });
function judge() {
  if (finished || role !== "versus" || !rival || !rival.over && !S.over) return;
  const mine = [survived(), S.time], theirs = [Math.max(0, rival.day ? rival.night : rival.night - 1), rival.time], better = mine[0] - theirs[0] || mine[1] - theirs[1];
  if (!S.over && better <= .05 || !rival.over && better >= -.05) return; // whoever is still alive must get further first
  result(better > .05 ? 1 : better < -.05 ? -1 : 0); finish(better > .05 ? "You win!" : better < -.05 ? "You lose" : "A draw!", `You: ${mine[0]} nights. ${room?.peer?.name || "Your friend"}: ${theirs[0]} nights.`);
}
function finish(title, text) {
  if (finished) return;
  finished = true; if (!S.over) status(0); mode = "over"; ui.close(); letGo(); audio.play(title === "You win!" ? "upgrade" : "over");
  ui.modal(title, [el("p", "", text)], [...(line ? [["Again", "", () => { if (room.seat) line.send({ k: "again" }); else startVersus(anySeed(), true, true); }]] : []), ["Menu", "blue", toMenu]]);
}

/* ---------- Loop ---------- */
const special = {
  night(e) { audio.mood(e.boss ? "boss" : role === "versus" ? "duel" : "night"); ui.banner(`Night ${S.night}`, e.boss ? `${e.boss} is coming` : S.night === 1 ? "Hit the monsters!" : ""); if (BLOCKS[Sim.held(P())]) stopBuilding(); },
  day() { audio.mood("day"); if (S.sea) { const l = LEVELS[S.sea.level], left = l.nights - S.sea.survived; if (left > 0) ui.banner("Sunrise", `${left} more ${left === 1 ? "night" : "nights"}. Repair what is broken`); } else ui.banner("Sunrise", S.night === 1 ? "Now make things and build" : "Time to build"); keep(); countSoon(); },
  boarders() { ui.notice("Something climbs on board!"); }, travel(e) { ui.banner(e.name, goalsOf(S, e.id)[0][0]); }, cleared(e) { cleared = { ...e, at: performance.now() + 1300 }; keep(); countSoon(); }, news(e) { ui.card("thing:note", e.small || "", e.text); },
  read(e) { if (e.who === me) sea.read(e); }, talk(e) { if (e.who === me) sea.talk(e.id); }, secret() { ui.card("thing:chest", "You found", "A secret", "#2fd6b0", "award"); },
  checkpoint(e) { ui.banner("The beacon burns", e.name); keep(); countSoon(); },
  boss(e) { audio.mood("boss"); ui.banner(e.name, ""); }, calm(e) { audio.mood(S.day ? "day" : "night"); ui.notice(`${e.name} goes back to sleep`); },
  quest(e) { ui.card("thing:note", "Finished", e.name, "#ffc72e"); countSoon(); }, accept(e) { ui.card("thing:note", "New job", e.name); }, part(e) { ui.card(`ship:${e.id}`, "On your raft", e.name, "#8dff9a"); countSoon(); },
  blueprint(e) { const b = RARITY[BLUEPRINTS[e.id].rarity]; ui.card(e.id, `${b[0]} blueprint`, ITEMS[e.id].name, b[1], "award"); countSoon(); },
  finished() { keep(); account.send(S); setTimeout(() => ui.page("The end of the sea", "thing:beaconOn", () => [el("p", "said", "The dark is gone. All beacons burn, and for the first time ships dare to sail here at night."), el("p", "", `You cleared ${Object.keys(S.sea.clear).length} levels. Thank you for sailing!`), el("p", "", "The sea is still yours. There are places nobody has told you about."), button("Sail on", "gold", ui.close)], () => ""), 1800); },
  pickup(e) { if (e.who === me) ui.feed(e.item, e.n); }, no(e) { if (e.who === me) ui.notice(e.text); },
  hit(e) { if (e.crit && role === "solo") freeze = .035; }, kill(e) { if (e.boss) { if (role === "solo") freeze = .25; ui.banner("Boss defeated!"); audio.mood(S.day ? "day" : role === "versus" ? "duel" : "night"); } },
  hurt(e) { if (e.who !== me) return; $("danger").classList.add("hit"); setTimeout(() => $("danger").classList.remove("hit"), 90); },
  down(e) { if (e.who === me) { ui.close(); ui.banner("Knocked out", "You return in the morning"); } else ui.banner(`${S.players[e.who].name} is down`, "Hold on until the morning"); },
  ready(e) { if (together() && e.who !== me && e.on) ui.notice(`${S.players[e.who].name} is ready for the night`); },
  over: gameOver,
};
const MINE = new Set(["no", "craft", "equip", "pickup", "level", "chosen", "gasp"]); // sounds only for whoever did it
function flush() {
  const list = S.events.splice(0);
  for (const e of list) { view.event(e); if (!(MINE.has(e.type) && e.who !== undefined && e.who !== me)) audio.play(e.type, e); special[e.type]?.(e); }
  return list;
}
function choices() { // shows your upgrade cards, and closes them when the computer picked for you
  const p = P(), sign = p.choices ? `${S.lvl} ${Object.values(p.taken).reduce((a, b) => a + b, 0)} ${p.choices}` : "";
  if (mode === "level" && sign !== picked) { closeModal(); mode = "play"; takeUpgrade = null; }
  if (sign && mode === "play" && picked !== sign && ui.isOpen()?.cls !== "talk") { // never in the middle of a conversation
    picked = sign; mode = "level";
    takeUpgrade = ui.levelUp(S, p.choices, (i) => { mode = "play"; takeUpgrade = null; act("choose", i); }, role === "solo" ? "" : " After 25 seconds you get the first one.");
  }
  if (!sign) picked = "";
  $("waiting").hidden = !(mode === "play" && together() && !p.choices && S.players.some((q) => q.choices && !q.away));
}
let last = performance.now(), rest = 0, counted = 0;
function update(now) { // the game itself, without drawing
  const dt = Math.min(.1, (now - last) / 1000); last = now;
  if (mode === "menu" || mode === "load") return dt;
  if (freeze > 0) freeze -= dt;
  else if (role === "guest") { if (line) guest.frame(input(), dt, mode === "pause" || mode === "lost"); }
  else {
    const runs = role === "versus" ? !finished && !S.over : mode === "play" || mode === "level" && role === "host" || mode === "over" && role === "host";
    if (runs) {
      if (role !== "solo" && S.players.some((p) => p.choices)) { if ((choiceTimer += dt) > 25) { choiceTimer = 0; for (const p of S.players) if (p.choices) Sim.act(S, p, "choose", 0); } } else choiceTimer = 0;
      for (rest += dt; rest >= 1 / 60; rest -= 1 / 60) { Sim.step(S, role === "host" ? [input(), host.input()] : input(), 1 / 60); if (role === "host") host.moved(S); }
    }
  }
  const events = flush();
  if (role === "host" && line && mode !== "lost") host.send(S, events, dt);
  if (role === "versus" && line && now - lastStatus > 1000) { lastStatus = now; status(0); judge(); }
  if (!["over", "lost", "pause", "map"].includes(mode)) choices();
  if (cleared && mode === "play" && now > cleared.at && !ui.isOpen() && !P().choices && !S.over) showCleared(cleared);
  if (now - counted > (account.signed() ? 45000 : 1500)) { counted = now; if (account.signed()) countSoon(); else if (!["over", "lost"].includes(mode)) account.send(S); } // without a server you see what you earned right away
  return dt;
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = update(now), still = mode === "menu" || mode === "load"; if (moving && (!S.day || P().down || S.blocks.get(`${moving.x},${moving.y}`)?.id !== moving.id)) moving = null;
  const build = still || P().steer ? null : building(), t = build && mode === "play" && !ui.isOpen() ? square() : null;
  view.render(freeze > 0 || ["pause", "lost", "map"].includes(mode) && role !== "versus" ? .0001 : Math.min(dt, .05), t ? { id: build, at: t, ok: !problemAt(t), rot: turn } : build ? { id: build } : null);
  if (!still) { ui.hud(build, scale, !!moving); if (role === "versus") showRival(); }
  ui.drawPictures(mode === "load" ? 9 : 5);
}
function showRival() {
  const r = rival, name = room?.peer?.name || "Your friend", text = !r ? "…" : r.over ? `Sank on night ${r.night}` : `${r.day ? "Day" : "Night"} ${r.night || 1} · level ${r.lvl}`, box = $("rival");
  if (box.dataset.text !== name + text) { box.dataset.text = name + text; box.children[0].textContent = name; box.children[1].textContent = text; }
  box.querySelector("i").style.transform = `scaleX(${r ? Math.max(0, Math.min(1, r.hp)) : 1})`;
}
// Browsers stop drawing a hidden tab. With two players the game must go on, so a small worker keeps the time.
try {
  const clock = new Worker(URL.createObjectURL(new Blob(["setInterval(() => postMessage(0), 40)"], { type: "text/javascript" })));
  clock.onmessage = () => { if (document.hidden && role !== "solo") update(performance.now()); };
} catch { /* then the game waits until you are back */ }
document.addEventListener("visibilitychange", () => { letGo(); if (document.hidden && role === "solo" && mode === "play") pause(); });

if (matchMedia("(pointer: coarse)").matches) document.body.classList.add("touch");
$("bag").querySelector(".pic").append(pic("bag")); ui.labels();
intro();
requestAnimationFrame((now) => { last = now; frame(now); $("loading").classList.add("done"); setTimeout(() => $("loading").remove(), 600); });
// For testing from the browser console.
window.wreck = { get S() { return S; }, get me() { return me; }, get mode() { return mode; }, get role() { return role; }, get room() { return room; }, get line() { return line; }, get kind() { return kind; }, Sim, view, ui, act, profile, account, controls, saves, sea, chart, step(n) { for (let i = 0; i < n && !S.over && !P().choices; i++) Sim.step(S, input(), 1 / 60); } };
