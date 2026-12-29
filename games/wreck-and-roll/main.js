import { RULES, ITEMS, BLOCKS, GEAR } from "./data.js";
import * as Sim from "./sim.js";
import { createView } from "./view.js";
import { createAudio } from "./audio.js";
import { createUi } from "./ui.js";
import { createAtlas } from "./atlas.js";
import { createProfile } from "./profile.js";
import { createHost, createGuest } from "./coop.js";
import * as net from "./net.js";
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
// The raft behind the main menu, further along in a game.
function menuScene() {
  const S = Sim.createGame(7, [profile?.me.look]), p = S.players[0]; S.loot = [];
  for (const [id, x, y] of [["wallStone", 0, 0], ["wallWood", 1, 0], ["coconutGun", 2, 0], ["wallWood", 3, 0], ["door", 4, 0], ["wallWood", 5, 0], ["wallIron", 6, 0], ["cannon", 7, 1], ["wallCrystal", 8, 0], ["glove", 0, 1], ["eelTank", 1, 2], ["table", 2, 2], ["campfire", 5, 4], ["repairCrab", 6, 3], ["planter", 0, 4], ["planter", 0, 5], ["coop", 8, 3], ["barrel", 8, 4], ["lantern", 8, 7], ["duck", 7, 5], ["spikes", 3, 8]])
    S.blocks.set(`${x},${y}`, { id: S.nextId++, type: id, x, y, lvl: 1, hp: 1, max: 1, cd: 0, crop: id === "planter" ? { id: y === 4 ? "tomato" : "pumpkin", days: 0, total: 3 } : null, by: 0 });
  Object.assign(p, { x: 2.6, y: 6.6, fx: .5, fy: 1 }); p.wear.weapon = "cutlass";
  return S;
}

let profile = null, S = menuScene(), mode = "menu"; // menu, play, level (picking an upgrade), pause, lost (connection), over
let role = "solo", me = 0, line = null, host = null, guest = null, crew = [], rival = null, room = null; // role: solo, host, guest or versus
let pointer = null, freeze = 0, takeUpgrade = null, picked = "", pausedBy = "", choiceTimer = 0, tested = false;
const P = () => S.players[me];
const together = () => role === "host" || role === "guest";
const QUIET = ["select", "weapon", "assign", "takeOut"]; // the guest sees these at once, without waiting for the host
function act(name, ...args) {
  if (name === "take" || name === "takeAll") tested = true;
  if (role === "guest") { if (QUIET.includes(name)) Sim.act(S, P(), name, ...args); line.send({ k: "a", name, args }); } else Sim.act(S, P(), name, ...args);
}
const ui = createUi(view, audio, { game: () => S, me: P, act, slot: (i) => { if (mode === "play") useSlot(i); } });
const atlas = createAtlas(ui);
profile = createProfile(ui, view, audio, store);
const { el, pic, button, closeModal } = ui;
const showMenuRaft = () => { S = menuScene(); me = 0; view.setGame(S, 0, [profile.card()]); };
showMenuRaft();
// You are building as long as the chosen hotbar slot holds a block.
const building = () => { const id = Sim.held(P()); return id && BLOCKS[id] && S.day ? id : null; };
const stopBuilding = () => { if (BLOCKS[Sim.held(P())]) act("weapon"); };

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
let mouseDown = false, thumb = false, drag = null;
const down = (...c) => c.some((k) => keys.has(k));
// Not used for a level-up: whoever is still holding a key keeps walking and fighting afterwards.
const letGo = () => { keys.clear(); mouseDown = thumb = false; stick.x = stick.y = 0; drag = null; $("stick").firstElementChild.style.transform = ""; };
const NOTHING = { x: 0, y: 0, attack: false };
const input = () => mode !== "play" ? NOTHING : { x: stick.x + down("KeyD", "ArrowRight") - down("KeyA", "ArrowLeft"), y: stick.y + down("KeyS", "ArrowDown") - down("KeyW", "ArrowUp"), attack: thumb || down("Space") || mouseDown && !building() };

function eat() { const id = Sim.bestFood(S, P()); if (id) act("use", id); else { audio.play("no"); ui.notice("No food in your hotbar"); } }
function useSlot(i) {
  if (ui.isOpen()) { // put what you clicked in the bag into this slot
    const id = ui.assignable();
    if (id) { act("assign", i, id); ui.render(); return; }
    ui.close();
  }
  const id = P().bar[i];
  if (!id) return audio.play("no");
  if (["food", "seed", "special"].includes(ITEMS[id].kind)) return act("use", id);
  if (BLOCKS[id] && P().sel === i) return stopBuilding();
  act("select", i);
}
function toggleBag() { if (ui.isOpen()) { ui.close(); audio.play("click"); } else if (!P().down) { stopBuilding(); ui.show("bag"); } }
function interact() {
  if (building() || ui.isOpen() || P().down) return;
  const b = Sim.facing(S, P());
  if (!b) return;
  if (b.crop && !b.crop.days) act("harvest", b.x, b.y); else ui.show(b);
}
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || /^(SELECT|INPUT)$/.test(e.target.tagName)) return;
  if (mode === "play" && /^(Arrow|Space|Tab|Enter)/.test(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (mode === "menu") { if ($("modal").hidden) wake(); return; }
  if (mode === "level") { keys.add(e.code); const n = { Digit1: 0, Digit2: 1, Digit3: 2 }[e.code]; if (n !== undefined) takeUpgrade?.(n); return; }
  if (e.code === "Escape") { if (mode === "pause") return resume(); if (mode !== "play") return; if (building()) return stopBuilding(); if (ui.isOpen()) return ui.close(); return pause(); }
  if (mode !== "play") return;
  keys.add(e.code);
  if (e.code === "KeyE" || e.code === "Tab" || e.code === "KeyI") toggleBag();
  if (/^Digit[1-6]$/.test(e.code)) useSlot(Number(e.code[5]) - 1);
  if (e.code === "KeyQ") eat();
  if (e.code === "KeyX") stopBuilding();
  if (e.code === "KeyN") act("ready");
  if (e.code === "Enter" || e.code === "KeyF") interact();
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", letGo);
addEventListener("contextmenu", (e) => e.preventDefault());
const world = $("world"), at = (e) => ({ x: e.clientX, y: e.clientY });
const put = (t) => act("place", t.x, t.y);
world.addEventListener("pointermove", (e) => {
  pointer = at(e);
  const build = building();
  if (build && drag) { // hold and drag to place a row
    const t = view.tileAt(pointer.x, pointer.y), k = t && `${t.x},${t.y}`;
    if (t && k !== drag) { drag = k; if (!Sim.placeProblem(S, P(), build, t.x, t.y)) put(t); }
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
  const p = P();
  for (let k = 1, i = Math.max(0, p.sel); k <= RULES.slots; k++) { i = (i + Math.sign(e.deltaY) + RULES.slots) % RULES.slots; const id = p.bar[i]; if (GEAR[id] || BLOCKS[id] && S.day) { if (i !== p.sel) act("select", i); return; } }
}, { passive: true });
const stickEl = $("stick");
const moveStick = (e) => { const r = stickEl.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / 46, y = (e.clientY - r.top - r.height / 2) / 46, l = Math.max(1, Math.hypot(x, y)); stick.x = x / l; stick.y = y / l; stickEl.firstElementChild.style.transform = `translate(${stick.x * 38}px, ${stick.y * 38}px)`; };
stickEl.addEventListener("pointerdown", (e) => { stickEl.setPointerCapture(e.pointerId); moveStick(e); });
stickEl.addEventListener("pointermove", (e) => { if (stickEl.hasPointerCapture(e.pointerId)) moveStick(e); });
stickEl.addEventListener("lostpointercapture", () => { stick.x = stick.y = 0; stickEl.firstElementChild.style.transform = ""; });
$("punch").addEventListener("pointerdown", (e) => { $("punch").setPointerCapture(e.pointerId); thumb = true; });
$("punch").addEventListener("lostpointercapture", () => { thumb = false; });
const press = (id, run) => $(id).addEventListener("click", (e) => { e.currentTarget.blur(); if (mode === "play") run(); });
press("bag", toggleBag); press("pause", () => pause()); press("prompt", interact); press("ready", () => act("ready"));
press("stop", () => { stopBuilding(); audio.play("click"); });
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
    ${item("play", "play", "Play", "M7 4l13 8-13 8z")}
    ${item("you", "blue", "You", "M12 2.500a4.700 4.700 0 1 1 0 9.400 4.700 4.700 0 0 1 0-9.400zM3 21.500c0-5 3.500-8 9-8s9 3 9 8z")}
    ${item("music", "gold", "Music", "M9 3v13.200A3.600 3.600 0 1 0 11 19.400V8l8-1.800v7.600a3.600 3.600 0 1 0 2 3.200V1z")}</div>`;
  setTimeout(() => $("logo")?.classList.add("done"), 1900);
  $("menu").addEventListener("click", wake);
  const GO = { play: chooseMode, help, music: () => sounds(), atlas: () => atlas.show(audio, closeModal), you: () => profile.show(() => { closeModal(); showMenuRaft(); }) };
  for (const b of $("menu").querySelectorAll("[data-go]")) b.addEventListener("click", () => { audio.play("click"); GO[b.dataset.go](); });
}
function wake() {
  audio.start();
  if ($("menu").classList.contains("ready-menu")) return;
  $("menu").classList.add("ready-menu"); audio.play("thud");
}
async function chooseMode() {
  const best = store.get("record", 0), choice = (picture, title, text, cls, run) => { const b = button("", cls, () => { audio.play("click"); run(); }); b.append(pic(picture), title, el("small", "", text)); return b; };
  const alone = choice("cutlass", "Alone", best ? `Your best: ${best} ${best === 1 ? "night" : "nights"}` : "How many nights can you survive?", "", () => { closeModal(); audio.play("upgrade"); startSolo(); });
  const coop = choice("table", "Together", "Two players on one raft", "blue", () => lobby("coop")), versus = choice("angryMask", "1 against 1", "Same monsters, same luck. Who lasts longest?", "red", () => lobby("versus"));
  const text = el("p", "", ""); coop.disabled = versus.disabled = true;
  ui.modal("Choose a mode", [el("div", "modes", alone, coop, versus), text], [["Back", "red", closeModal]]);
  if (await net.online()) coop.disabled = versus.disabled = false; else text.textContent = "Playing with someone else does not work on this site yet.";
}
function helpLines() {
  const lines = el("div", "lines"), touch = document.body.classList.contains("touch");
  for (const [a, b] of touch ? [["Walk", "Left stick"], ["Attack", "Green button"], ["Make things", "Tap the bag"], ["Use something", "Tap it in the hotbar"], ["Swim", "Walk off the raft, but only for 3 seconds"], ["Open a block", "Walk up to it and tap the button"]]
    : [["Walk", "WASD or arrow keys"], ["Attack", "Space or left mouse button"], ["Make things", "E"], ["Use the hotbar", "1 to 6, the mouse wheel, or click"], ["Eat", "Q"], ["Open a block", "Look at it and press Enter"], ["Stop building", "X, Escape or right mouse button"], ["Start the night", "N"], ["Swim", "Walk off the raft, but only for 3 seconds"]]) lines.append(el("b", "", a), el("span", "", b));
  return lines;
}
function help() { ui.modal("How to play", [helpLines(), el("p", "", "Monsters come at night. Beat them and pick up what they drop. During the day you make things and build. The line under your health tells you what to do next.")], [["Got it", "", closeModal]]); }
function sounds(back = closeModal) {
  const label = (k) => `${k === "sound" ? "Sounds" : "Music"}: ${settings[k] ? "on" : "off"}`, flip = (k) => () => { settings[k] = !settings[k]; store.set("settings", settings); audio.apply(); sounds(back); };
  const songs = el("div", "songs", ...Object.entries(SONGS).filter(([, s]) => !s.menu).map(([id, s]) => {
    const b = button("", audio.song() === id ? "gold" : "blue", () => { settings.music = true; audio.start(); audio.choose(id); audio.apply(); store.set("settings", settings); sounds(back); });
    b.append(el("b", "", s.name), el("small", "", s.mood)); return b;
  }));
  ui.modal("Pick your music", [songs], [[label("sound"), settings.sound ? "" : "red", flip("sound")], [label("music"), settings.music ? "" : "red", flip("music")], ["Back", "blue", back]]);
}

/* ---------- Playing with someone else ---------- */
function hangUp() { line?.close(); line = null; room = null; }
function lobby(kind) {
  hangUp();
  const code = el("input", "code"), text = el("p", "error"); code.maxLength = 4; code.placeholder = "CODE"; code.autocapitalize = "characters"; code.spellcheck = false; code.setAttribute("aria-label", "Code of your friend's game");
  const join = () => { if (code.value.trim().length === 4) call({ t: "join", code: code.value.trim(), me: profile.card() }, text); else text.textContent = "The code has 4 letters"; };
  code.addEventListener("keydown", (e) => { if (e.key === "Enter") join(); });
  ui.modal(kind === "coop" ? "Together" : "1 against 1", [el("div", "lobby", el("div", "", el("p", "", "Start a game and give the code to your friend."), button("Make a game", "", () => { audio.play("click"); call({ t: "host", mode: kind, me: profile.card() }, text); })), el("div", "", el("p", "", "Did your friend make a game?"), code, button("Join", "blue", () => { audio.play("click"); join(); }))), text], [["Back", "red", () => { hangUp(); chooseMode(); }]]);
}
function waitingRoom() {
  const seat = (c, empty) => { const d = el("div", "seat"); if (c) d.append(view.icon(`look:${JSON.stringify(c.look)}`), el("b", "", c.name)); else d.append(el("div", "nobody", "?"), el("b", "", empty)); return d; };
  const mine = profile.card(), pair = room.seat ? [room.peer, mine] : [mine, room.peer], full = !!room.peer;
  const body = [el("p", "", full ? "Ready to go!" : "Tell your friend this code:"), ...(full ? [] : [el("div", "bigcode", room.code)]), el("div", "seats", seat(pair[0], ""), seat(pair[1], "Waiting…"))];
  if (full && room.seat) body.push(el("p", "", `${room.peer.name} starts the game.`));
  ui.modal(room.mode === "coop" ? "Together" : "1 against 1", body, [...(full && !room.seat ? [["Start", "", startRoom]] : []), ["Stop", "red", () => { hangUp(); chooseMode(); }]]);
}
function call(first, text) {
  hangUp(); text.textContent = "One moment…";
  const mine = line = net.connect(Object.fromEntries(Object.entries({
    room(m) { room = m; waitingRoom(); },
    peer(m) { room.peer = m.me; audio.play("ready"); if (mode === "menu") waitingRoom(); },
    error(m) { line = null; if (text.isConnected) text.textContent = m.text; },
    message,
    lost() { if (mode !== "menu") lost("Your connection is gone. Trying again…"); },
    back(m) { if (mode === "lost" && m.peer) found(); },
    gone() { if (mode === "menu") { room.peer = room.seat ? room.peer : null; return waitingRoom(); } lost(`${room.peer.name} lost the connection. Waiting…`); },
    here() { if (mode === "lost") found(); },
    left() { if (mode === "menu") { if (room.seat) { hangUp(); ui.modal("Too bad", [el("p", "", "Your friend stopped this game.")], [["OK", "", chooseMode]]); } else { room.peer = null; waitingRoom(); } } else friendLeft(); },
    closed() { friendLeft(); },
  }).map(([k, run]) => [k, (...a) => { if (line === mine) run(...a); }])));
  line.start(first);
}
function startRoom() { if (room.mode === "coop") startHost(); else startVersus(Math.floor(Math.random() * 2 ** 31), true); }
function message(m) {
  if (m.k === "vs") return startVersus(m.seed, false);
  if (m.k === "v" && role === "versus" && m.seed === S.seed) { rival = m; return judge(); }
  if (m.k === "again") { if (role === "host" && mode === "over") startHost(); if (role === "versus" && mode === "over" && !room.seat) startRoom(); return; }
  if (m.k === "pause" && together()) return m.on ? showPause(m.by) : endPause();
  if (role === "host") return host.message(S, m);
  if (room?.seat && room.mode === "coop") {
    if (m.k === "start") {
      const again = mode !== "menu" && mode !== "over" && guest?.S && JSON.parse(m.state).seed === S.seed;
      guest ||= createGuest(line); guest.message(m);
      if (again) { S = guest.S; view.setGame(S, 1, crew); return; } // the same game after a lost connection
      crew = m.crew; begin(guest.S, "guest", 1);
    } else guest?.message(m);
  }
}
function lost(text) { // waiting for a connection; in a match the clock keeps running
  if (mode === "over") return;
  if (role === "versus") { ui.notice(text); return; }
  mode = "lost"; letGo(); ui.close();
  ui.modal("Hold on", [el("p", "", text)], [["Go on alone", "blue", goAlone], ["Stop", "red", toMenu]]);
}
function found() { closeModal(); mode = pausedBy ? "pause" : "play"; picked = ""; if (pausedBy) showPause(pausedBy); if (role === "host") host.start(S, crew); }
function goAlone() {
  if (role === "guest") guest.takeOver(); else if (role === "host") Sim.setAway(S, 1, true);
  hangUp(); role = "solo"; pausedBy = ""; picked = ""; closeModal(); mode = "play"; if (!S.over) ui.banner("On your own", "Good luck");
}
function friendLeft() {
  if (role === "versus") { if (mode === "over" && finished) return; const name = room?.peer?.name || "Your friend"; hangUp(); return finish("You win!", `${name} left the match.`); }
  if (!together() || mode === "over") { hangUp(); if (mode === "over") role = "solo"; return; }
  const name = room?.peer?.name || "Your friend"; mode = "lost"; letGo(); ui.close();
  ui.modal(`${name} left`, [el("p", "", "You can go on alone from here.")], [["Go on alone", "", goAlone], ["Stop", "red", toMenu]]);
}

/* ---------- Start and stop ---------- */
function begin(state, newRole, seat) {
  audio.start();
  S = state; role = newRole; me = seat; letGo(); ui.close(); closeModal(); view.setGame(S, me, crew); view.setMenu(false);
  picked = ""; pausedBy = ""; choiceTimer = 0; tested = false; finished = false; rest = 0; freeze = 0;
  document.body.classList.remove("in-menu"); document.body.classList.toggle("duel", role === "versus"); mode = "play"; audio.mood("day");
  ui.banner("Get ready", `The first night starts in ${RULES.start} seconds`);
}
const newGame = (seed, people) => { const G = Sim.createGame(seed, people.map((c) => c.look)); G.players.forEach((p, i) => { p.name = people[i].name; }); return G; };
const anySeed = () => Math.floor(Math.random() * 2 ** 31);
function startSolo() { hangUp(); wipe(() => { crew = [profile.card()]; begin(newGame(anySeed(), crew), "solo", 0); }); }
function startHost() { crew = [profile.card(), room.peer]; const G = newGame(anySeed(), crew); host ||= createHost(line); host.start(G, crew); wipe(() => begin(G, "host", 0)); mode = "wait"; }
function startVersus(seed, tell) { if (tell) line.send({ k: "vs", seed }); rival = null; wipe(() => { crew = [profile.card()]; begin(newGame(seed, crew), "versus", 0); }); mode = "wait"; }
function toMenu() { hangUp(); host = guest = null; wipe(() => { closeModal(); ui.close(); role = "solo"; showMenuRaft(); view.setMenu(true); mode = "menu"; document.body.classList.add("in-menu"); document.body.classList.remove("night", "soon", "low-health", "duel"); audio.mood("menu"); }); }
function pause() {
  if (mode !== "play") return;
  if (together()) line.send({ k: "pause", on: 1, by: P().name });
  showPause("");
}
function showPause(by) {
  if (mode === "over" || mode === "lost") return;
  mode = "pause"; pausedBy = by || "you"; letGo();
  ui.modal(by ? `${by} paused the game` : role === "versus" ? "Menu" : "Paused", [helpLines(), ...(role === "versus" ? [el("p", "", "The match goes on while you are here!")] : [])], [["Continue", "", resume], ["Music", "gold", () => sounds(() => showPause(by))], ["Atlas", "blue", () => atlas.show(audio, () => showPause(by))], ["Stop", "red", toMenu]]);
}
function endPause() { if (mode !== "pause") return; closeModal(); mode = "play"; pausedBy = ""; picked = ""; }
function resume() { if (together()) line.send({ k: "pause", on: 0 }); endPause(); }

let finished = false;
const survived = () => Math.max(0, S.day ? S.night : S.night - 1);
function saveRecord() {
  const nights = survived(), best = store.get("record", 0);
  if (tested || role === "versus") return false;
  if (net.signedIn() && nights) net.ask("score", { nights, kills: P().kills }).catch(() => {});
  if (nights > best) store.set("record", nights);
  return nights > best;
}
function gameOver() {
  if (mode === "over") return;
  mode = "over"; ui.close(); letGo(); pausedBy = "";
  if (role === "versus") { status(1); if (!finished) ui.modal("You sank", [el("p", "", `You survived ${survived()} ${survived() === 1 ? "night" : "nights"}. ${room?.peer?.name || "Your friend"} is still going…`)], [["Stop", "red", toMenu]]); return judge(); }
  const record = saveRecord(), nights = survived(), game = S;
  setTimeout(() => {
    if (mode !== "over" || S !== game) return;
    const again = role === "solo" ? startSolo : role === "host" ? startHost : () => { line.send({ k: "again" }); };
    ui.modal(record ? "New record!" : "You sank", [el("p", "", `You survived ${nights} ${nights === 1 ? "night" : "nights"}, beat ${S.kills} monsters and reached level ${S.lvl}.`), el("p", "", tested ? "Games with free stuff do not count for your record." : `Your best: ${store.get("record", 0)}`)], [["Again", "", () => { if (role === "solo") closeModal(); again(); }], ["Menu", "blue", toMenu]]);
  }, 1100);
}
// 1 against 1: most nights wins, then who lasted longest.
let lastStatus = 0;
function status(dead) { line?.send({ k: "v", seed: S.seed, night: S.night, day: S.day, time: Math.round(S.time * 10) / 10, hp: P().hp / P().stats.max, lvl: S.lvl, kills: S.kills, over: !!dead || S.over }); }
function judge() {
  if (finished || role !== "versus" || !rival || !rival.over && !S.over) return;
  const mine = [survived(), S.time], theirs = [Math.max(0, rival.day ? rival.night : rival.night - 1), rival.time], better = mine[0] - theirs[0] || mine[1] - theirs[1];
  if (!S.over && better <= 0 || !rival.over && better >= 0) return; // whoever is still alive must get further first
  finish(better > .05 ? "You win!" : better < -.05 ? "You lose" : "A draw!", `You: ${mine[0]} nights. ${room?.peer?.name || "Your friend"}: ${theirs[0]} nights.`);
}
function finish(title, text) {
  if (finished) return;
  finished = true; if (!S.over) status(0); mode = "over"; ui.close(); letGo(); audio.play(title === "You win!" ? "upgrade" : "over");
  ui.modal(title, [el("p", "", text)], [...(line ? [["Again", "", () => { if (room.seat) line.send({ k: "again" }); else startRoom(); }]] : []), ["Menu", "blue", toMenu]]);
}

/* ---------- Loop ---------- */
const special = {
  night(e) { audio.mood("night"); ui.banner(`Night ${S.night}`, e.boss ? `${e.boss} is coming` : S.night === 1 ? "Hit the monsters!" : ""); if (BLOCKS[Sim.held(P())]) stopBuilding(); },
  day() { audio.mood("day"); ui.banner("Sunrise", S.night === 1 ? "Now make things and build" : "Time to build"); },
  pickup(e) { if (e.who === me) ui.feed(e.item, e.n); }, no(e) { if (e.who === me) ui.notice(e.text); },
  hit(e) { if (e.crit && role === "solo") freeze = .035; }, kill(e) { if (e.boss) { if (role === "solo") freeze = .25; ui.banner("Boss defeated!"); } },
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
  if (sign && mode === "play" && picked !== sign) {
    picked = sign; mode = "level";
    takeUpgrade = ui.levelUp(S, p.choices, (i) => { mode = "play"; takeUpgrade = null; act("choose", i); }, role === "solo" ? "" : " After 25 seconds you get the first one.");
  }
  if (!sign) picked = "";
  $("waiting").hidden = !(mode === "play" && together() && !p.choices && S.players.some((q) => q.choices && !q.away));
}
let last = performance.now(), rest = 0;
function update(now) { // the game itself, without drawing
  const dt = Math.min(.1, (now - last) / 1000); last = now;
  if (mode === "menu" || mode === "wait") return dt;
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
  if (!["over", "lost", "pause"].includes(mode)) choices();
  return dt;
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = update(now), build = mode === "menu" ? null : building(), t = build && pointer && mode === "play" ? view.tileAt(pointer.x, pointer.y) : null;
  view.render(freeze > 0 || ["pause", "lost"].includes(mode) && role !== "versus" ? .0001 : Math.min(dt, .05), t ? { id: build, at: t, ok: !Sim.placeProblem(S, P(), build, t.x, t.y) } : build ? { id: build } : null);
  if (mode !== "menu") { ui.hud(build, scale); if (role === "versus") showRival(); }
  ui.drawPictures();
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
$("bag").querySelector(".pic").append(pic("bag"));
intro();
requestAnimationFrame((now) => { last = now; frame(now); $("loading").classList.add("done"); setTimeout(() => $("loading").remove(), 600); });
// For testing from the browser console.
window.wreck = { get S() { return S; }, get me() { return me; }, get mode() { return mode; }, get role() { return role; }, get room() { return room; }, get line() { return line; }, Sim, view, ui, act, profile, step(n) { for (let i = 0; i < n && !S.over && !P().choices; i++) Sim.step(S, input(), 1 / 60); } };
