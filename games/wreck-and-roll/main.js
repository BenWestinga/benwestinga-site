import { RULES, ITEMS, BLOCKS, GEAR } from "./data.js";
import * as Sim from "./sim.js";
import { createView } from "./view.js";
import { createAudio } from "./audio.js";
import { createUi } from "./ui.js";
import { createAtlas } from "./atlas.js";
import { SONGS } from "./music.js";

const $ = (id) => document.getElementById(id);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(`wreck-and-roll.${k}`)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(`wreck-and-roll.${k}`, JSON.stringify(v)); } catch { /* storage blocked */ } } };
const settings = { sound: true, music: true, song: "storm", ...store.get("settings", {}) };
const audio = createAudio(settings);
let view;
try { view = createView($("world"), $("overlay")); } catch (error) {
  document.body.innerHTML = "<p style='color:#fff;padding:30px;font-size:20px'>This game needs 3D graphics (WebGL), and this browser has them turned off. Try another browser, or turn on hardware acceleration.</p>";
  throw error;
}
let S = menuScene(), mode = "menu", pointer = null, freeze = 0, takeUpgrade = null;
view.setGame(S);
// The raft behind the main menu, further along in a game.
function menuScene() {
  const S = Sim.createGame(7); S.loot = [];
  for (let i = 0; i < 20; i++) Sim.debugFree(S);
  for (const [id, x, y] of [["bricks.stone", 0, 0], ["block.wood", 1, 0], ["launcher.copper", 2, 0], ["block.wood", 3, 0], ["gate.wood", 4, 0], ["block.wood", 5, 0], ["bricks.brick", 6, 0], ["cannon.bronze", 7, 1], ["bulwark.stone", 8, 0], ["block.plank", 0, 1], ["furnace", 1, 2], ["table", 2, 2], ["campfire", 5, 4], ["anvil", 6, 3], ["planter.wood", 0, 4], ["planter.wood", 0, 5], ["crate.wood", 8, 3], ["crate.plank", 8, 4], ["lantern.copper", 8, 7], ["fence.wood", 0, 7], ["spikes.iron", 3, 8]]) { S.p.x = x + .5; S.p.y = Math.min(8.5, y + 2); Sim.place(S, id, x, y); }
  for (const b of S.blocks.values()) if (b.type === "planter.wood") { Sim.plant(S, b, b.y === 4 ? "tomatoSeed" : "pumpkinSeed"); b.crop.days = 0; }
  S.p.x = 2.6; S.p.y = 6.6; S.p.fx = .5; S.p.fy = 1; S.events.length = 0;
  S.wear.weapon = "sword.iron"; S.gear["sword.iron"] = 1;
  return S;
}

const ui = createUi(view, audio, { game: () => S, build(id) { Sim.holdBlock(S, id); ui.close(); audio.play("click"); }, slot: (i) => { if (mode === "play") useSlot(i); } });
const atlas = createAtlas(ui);
// You are building as long as the chosen hotbar slot holds a block.
const building = () => { const id = Sim.held(S); return id && BLOCKS[id] ? id : null; };
const stopBuilding = () => { if (building()) Sim.backToWeapon(S); };

/* ---------- Input ---------- */
const keys = new Set(), stick = { x: 0, y: 0 };
let mouseDown = false, thumb = false, drag = null;
const down = (...c) => c.some((k) => keys.has(k));
// Not used for a level-up: whoever is still holding a key keeps walking and fighting afterwards.
const letGo = () => { keys.clear(); mouseDown = thumb = false; stick.x = stick.y = 0; drag = null; $("stick").firstElementChild.style.transform = ""; };
const input = () => ({ x: stick.x + down("KeyD", "ArrowRight") - down("KeyA", "ArrowLeft"), y: stick.y + down("KeyS", "ArrowDown") - down("KeyW", "ArrowUp"), attack: thumb || down("Space") || mouseDown && !building() });

function eat() { const id = Sim.bestFood(S); if (!id || !Sim.eat(S, id)) audio.play("no"); }
function useSlot(i) {
  if (ui.isOpen()) { // put what you clicked in the bag into this slot
    const id = ui.assignable();
    if (id) { Sim.assign(S, i, id); audio.play("equip"); ui.render(); return; }
    ui.close();
  }
  const id = S.bar[i];
  if (!id) return audio.play("no");
  if (ITEMS[id]?.heal) { if (!Sim.eat(S, id)) audio.play("no"); return; }
  if (ITEMS[id]) { // seeds go into the planter you are looking at
    const b = Sim.facing(S);
    if (!b || !Sim.plant(S, b, id)) { ui.notice(S.items[id] ? "Look at an empty Planter" : "No seeds left"); audio.play("no"); }
    return;
  }
  if (BLOCKS[id]) {
    if (S.sel === i) return stopBuilding();
    if (!S.day) { ui.notice("Building is for daytime"); return audio.play("no"); }
  }
  Sim.select(S, i); audio.play("equip");
}
function toggleBag() { if (ui.isOpen()) { ui.close(); audio.play("click"); } else { stopBuilding(); ui.show("bag"); } }
function interact() {
  if (building() || ui.isOpen()) return;
  const b = Sim.facing(S);
  if (!b) return;
  if (b.crop && !b.crop.days) Sim.harvest(S, b); else ui.show(b);
}
function put(at) {
  const problem = Sim.place(S, building(), at.x, at.y);
  if (problem) { ui.notice(problem); audio.play("no"); }
}
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === "SELECT") return;
  if (mode === "play" && /^(Arrow|Space|Tab|Enter)/.test(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (mode === "menu") { if ($("modal").hidden) wake(); return; }
  if (mode === "level") { keys.add(e.code); const n = { Digit1: 0, Digit2: 1, Digit3: 2 }[e.code]; if (n !== undefined) takeUpgrade?.(n); return; }
  if (e.code === "Escape") { if (mode === "pause") return resume(); if (building()) return stopBuilding(); if (ui.isOpen()) return ui.close(); if (mode === "play") return pause(); }
  if (mode !== "play") return;
  keys.add(e.code);
  if (e.code === "KeyE" || e.code === "Tab" || e.code === "KeyI") toggleBag();
  if (/^Digit[1-6]$/.test(e.code)) useSlot(Number(e.code[5]) - 1);
  if (e.code === "KeyQ") eat();
  if (e.code === "Enter" || e.code === "KeyF") interact();
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", letGo);
addEventListener("contextmenu", (e) => e.preventDefault());
const world = $("world"), at = (e) => ({ x: e.clientX, y: e.clientY });
world.addEventListener("pointermove", (e) => {
  pointer = at(e);
  const build = building();
  if (build && drag) { // hold and drag to place a row
    const t = view.tileAt(pointer.x, pointer.y), k = t && `${t.x},${t.y}`;
    if (t && k !== drag) { drag = k; if (!Sim.placeProblem(S, build, t.x, t.y)) put(t); }
  }
});
world.addEventListener("pointerleave", () => { if (!document.body.classList.contains("touch")) pointer = null; });
world.addEventListener("pointerdown", (e) => {
  if (e.pointerType === "touch") document.body.classList.add("touch");
  if (mode !== "play") return;
  pointer = at(e);
  if (e.button === 2) return stopBuilding();
  if (building()) { const t = view.tileAt(pointer.x, pointer.y); if (t) { drag = `${t.x},${t.y}`; put(t); } }
  else if (ui.isOpen()) ui.close();
  else if (e.pointerType !== "touch") mouseDown = true;
});
addEventListener("pointerup", (e) => { drag = null; if (e.pointerType !== "touch") mouseDown = false; });
world.addEventListener("wheel", (e) => { // scroll through weapons and blocks
  if (mode !== "play" || ui.isOpen()) return;
  for (let k = 1, i = S.sel; k <= RULES.slots; k++) { i = (i + Math.sign(e.deltaY) + RULES.slots) % RULES.slots; const id = S.bar[i]; if (GEAR[id] || BLOCKS[id] && S.day) { if (i !== S.sel) { Sim.select(S, i); audio.play("equip"); } return; } }
}, { passive: true });
const stickEl = $("stick");
const moveStick = (e) => { const r = stickEl.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / 46, y = (e.clientY - r.top - r.height / 2) / 46, l = Math.max(1, Math.hypot(x, y)); stick.x = x / l; stick.y = y / l; stickEl.firstElementChild.style.transform = `translate(${stick.x * 38}px, ${stick.y * 38}px)`; };
stickEl.addEventListener("pointerdown", (e) => { stickEl.setPointerCapture(e.pointerId); moveStick(e); });
stickEl.addEventListener("pointermove", (e) => { if (stickEl.hasPointerCapture(e.pointerId)) moveStick(e); });
stickEl.addEventListener("lostpointercapture", () => { stick.x = stick.y = 0; stickEl.firstElementChild.style.transform = ""; });
$("punch").addEventListener("pointerdown", (e) => { $("punch").setPointerCapture(e.pointerId); thumb = true; });
$("punch").addEventListener("lostpointercapture", () => { thumb = false; });
const press = (id, run) => $(id).addEventListener("click", (e) => { e.currentTarget.blur(); if (mode === "play") run(); });
press("bag", toggleBag); press("pause", () => pause()); press("prompt", interact);
press("stop", () => { stopBuilding(); audio.play("click"); });
press("free", () => { if (ui.isOpen()) ui.close(); stopBuilding(); ui.show("free"); });

/* ---------- Menus ---------- */
const wipe = (then) => { $("wipe").classList.remove("go"); void $("wipe").offsetWidth; $("wipe").classList.add("go"); setTimeout(then, 480); };
function intro() {
  const letters = (text, from) => [...text].map((c, i) => `<span class="${c === "&" ? "and" : ""}" style="--i:${from + i}">${c === "&" ? "&amp;" : c}</span>`).join("");
  $("menu").innerHTML = `<div id="logo"><div class="one">${letters("WRECK", 0)}</div><div class="two">${letters("&ROLL", 5)}</div></div><div id="start">Click to start</div>
    <div id="home"><div><button class="blue" data-go="help" aria-label="How to play"><svg viewBox="0 0 24 24"><path d="M8 8a4 4 0 1 1 6 4c-1.500 1-2 1.500-2 3h-2.500c0-3 1-3.700 2.500-4.800A1.700 1.700 0 1 0 10.500 8zM9.200 17h3v3h-3z"/></svg></button>How to play</div>
    <div><button class="red" data-go="atlas" aria-label="Atlas"><svg viewBox="0 0 24 24"><path d="M2 4c4-1.500 7-1 9.300.8v15C9 18 6 17.500 2 19zM22 4c-4-1.500-7-1-9.300.8v15C15 18 18 17.500 22 19z"/></svg></button>Atlas</div>
    <div><button class="play" data-go="play" aria-label="Play"><svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg></button>Play</div>
    <div><button class="gold" data-go="settings" aria-label="Settings"><svg viewBox="0 0 24 24"><path d="M9 3v13.200A3.600 3.600 0 1 0 11 19.400V8l8-1.800v7.600a3.600 3.600 0 1 0 2 3.200V1z"/></svg></button>Music</div></div>`;
  setTimeout(() => $("logo")?.classList.add("done"), 1900);
  $("menu").addEventListener("pointerdown", wake);
  for (const b of $("menu").querySelectorAll("[data-go]")) b.addEventListener("click", () => { audio.play("click"); ({ play: chooseMode, help, settings: () => sounds(), atlas: () => atlas.show(audio, closeModal) })[b.dataset.go](); });
}
function wake() {
  audio.start();
  if ($("menu").classList.contains("ready-menu")) return;
  $("menu").classList.add("ready-menu"); audio.play("thud");
}
const closeModal = () => { $("modal").hidden = true; $("modal").replaceChildren(); };
function chooseMode() {
  const best = store.get("best", 0), { el, pic, button } = ui, endless = button("", "", () => { audio.play("upgrade"); closeModal(); startGame(); }), duel = button("", "blue", () => {});
  endless.append(pic("sword.iron"), "Endless", el("small", "", best ? `Your best: ${best} ${best === 1 ? "night" : "nights"}` : "How many nights can you survive?"));
  duel.append(pic("helmet.steel"), "1 against 1", el("small", "", "Coming later")); duel.disabled = true;
  ui.modal("Choose a mode", [el("div", "modes", endless, duel)], [["Back", "red", closeModal]]);
}
function helpLines() {
  const lines = ui.el("div", "lines"), touch = document.body.classList.contains("touch");
  for (const [a, b] of touch ? [["Walk", "Left stick"], ["Attack", "Green button"], ["Build and craft", "Tap the crate"], ["Use something", "Tap it in the hotbar"], ["Swim", "Walk off the raft, but watch your breath"], ["Open a block", "Walk up to it and tap the button"]]
    : [["Walk", "WASD or arrow keys"], ["Attack", "Space or left mouse button"], ["Use the hotbar", "1 to 6, the mouse wheel, or click"], ["Bag and crafting", "E"], ["Eat", "Q"], ["Swim", "Walk off the raft, but watch your breath"], ["Open a block", "Look at it and press Enter"], ["Stop building", "X, Escape or right mouse button"]]) lines.append(ui.el("b", "", a), ui.el("span", "", b));
  return lines;
}
function help() { ui.modal("How to play", [helpLines(), ui.el("p", "", "Fight at night. Build during the day. Monsters drop everything you need.")], [["Got it", "", closeModal]]); }
function sounds(back = closeModal) {
  const label = (k) => `${k === "sound" ? "Sounds" : "Music"}: ${settings[k] ? "on" : "off"}`, flip = (k) => () => { settings[k] = !settings[k]; store.set("settings", settings); audio.apply(); sounds(back); };
  const songs = ui.el("div", "songs", ...Object.entries(SONGS).map(([id, s]) => {
    const b = ui.button("", audio.song() === id ? "gold" : "blue", () => { settings.music = true; audio.start(); audio.choose(id); audio.apply(); store.set("settings", settings); sounds(back); });
    b.append(ui.el("b", "", s.name), ui.el("small", "", audio.song() === id && settings.music ? "Playing now" : s.mood)); return b;
  }));
  ui.modal("Pick your music", [songs], [[label("sound"), settings.sound ? "" : "red", flip("sound")], [label("music"), settings.music ? "" : "red", flip("music")], ["Back", "blue", back]]);
}
function startGame() {
  audio.start();
  wipe(() => {
    S = Sim.createGame(); view.setGame(S); view.setMenu(false); letGo(); stopBuilding(); ui.close(); closeModal();
    document.body.classList.remove("in-menu"); mode = "play"; audio.mood("day");
    ui.banner("Get ready", `The first night starts in ${RULES.start} seconds`);
  });
}
function toMenu() { wipe(() => { closeModal(); ui.close(); stopBuilding(); S = menuScene(); view.setGame(S); view.setMenu(true); mode = "menu"; document.body.classList.add("in-menu"); document.body.classList.remove("night", "soon", "low-health"); audio.mood("menu"); }); }
function pause() { mode = "pause"; letGo(); ui.modal("Paused", [helpLines()], [["Continue", "", resume], ["Music", "gold", () => sounds(pause)], ["Atlas", "blue", () => atlas.show(audio, pause)], ["Stop", "red", toMenu]]); }
function resume() { closeModal(); mode = "play"; }
function gameOver() {
  mode = "over"; stopBuilding(); ui.close(); letGo();
  const nights = S.night - 1, best = store.get("best", 0), record = nights > best; if (record) store.set("best", nights);
  setTimeout(() => { if (mode === "over") ui.modal(record ? "New record!" : "You sank", [ui.el("p", "", `You survived ${nights} ${nights === 1 ? "night" : "nights"}, beat ${S.kills} monsters and reached level ${S.p.lvl}.`), ui.el("p", "", `Your best: ${Math.max(best, nights)}`)], [["Again", "", () => { closeModal(); startGame(); }], ["Menu", "blue", toMenu]]); }, 1100);
}

/* ---------- Loop ---------- */
const special = {
  night(e) { audio.mood("night"); stopBuilding(); ui.banner(`Night ${S.night}`, e.boss ? `${e.boss} is coming` : ""); },
  day() { audio.mood("day"); ui.banner("Sunrise", "Time to build"); if (S.night > store.get("best", 0)) store.set("best", S.night); },
  pickup(e) { ui.feed(e.item, e.n); }, hit(e) { if (e.crit) freeze = .035; }, kill(e) { if (e.boss) { freeze = .25; ui.banner("Boss defeated!"); } },
  hurt() { $("danger").classList.add("hit"); setTimeout(() => $("danger").classList.remove("hit"), 90); },
  level() { mode = "level"; takeUpgrade = ui.levelUp(() => { mode = "play"; takeUpgrade = null; }); }, over: gameOver,
};
function flush() { for (const e of S.events.splice(0)) { view.event(e); audio.play(e.type, e); special[e.type]?.(e); } }
let last = performance.now(), rest = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.1, (now - last) / 1000); last = now;
  if (freeze > 0) freeze -= dt;
  else if (mode === "play") {
    rest += dt;
    while (rest >= 1 / 60 && mode === "play") { Sim.step(S, input(), 1 / 60); rest -= 1 / 60; flush(); }
  }
  flush();
  const build = building(), t = build && pointer && mode === "play" ? view.tileAt(pointer.x, pointer.y) : null;
  view.render(freeze > 0 || mode === "pause" ? 0.0001 : Math.min(dt, .05), t ? { id: build, at: t, ok: !Sim.placeProblem(S, build, t.x, t.y) } : build ? { id: build } : null);
  if (mode !== "menu") ui.hud(build);
  ui.drawPictures();
}
if (matchMedia("(pointer: coarse)").matches) document.body.classList.add("touch");
$("bag").querySelector(".pic").append(ui.pic("crate.wood"));
intro();
requestAnimationFrame(frame);
// For testing from the browser console.
window.wreck = { get S() { return S; }, Sim, view, ui, step(n) { for (let i = 0; i < n && !S.over && !S.choices; i++) Sim.step(S, input(), 1 / 60); }, get mode() { return mode; } };
