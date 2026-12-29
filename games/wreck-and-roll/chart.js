// The map of the Campaign: every level, the routes between them, and clouds over everything you have not reached yet.
// Also draws the small picture of the level you are in.
import { WORLD, ZONES, zoneAt, PLACES, PARTS, QUESTS, MAIN, NIGHTS, TALL, edge, natureOf } from "./world.js";
import { LEVELS, LEVEL_IDS, dangerOf } from "./levels.js";
import { stateOf, starsOf, goalsOf, thingsOf, toWorld, levelOf, stuck } from "./campaign.js";
import { CENTER } from "./sim.js";
import { MONSTERS } from "./data.js";

const TAU = Math.PI * 2, FONT = `"Arial Rounded MT Bold", "Trebuchet MS", sans-serif`, INK = "#1c1216";
const paint = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); return c; };
const rnd = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
let paper = null, puffs = null;
function sea() { // the colours of all seas, drawn once and stretched, so they flow into each other
  return paper ||= paint(120, 120, (g, n) => {
    const img = g.createImageData(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const [deep, shallow] = ZONES[zoneAt((x + .5) * WORLD / n, (y + .5) * WORLD / n)].water.map((c) => parseInt(c.slice(1), 16)), k = .45 + (Math.sin(x * .5 + y * .23) + Math.sin(y * .61 - x * .17)) * .1; img.data.set([16, 8, 0].map((s) => (deep >> s & 255) * (1 - k) + (shallow >> s & 255) * k).concat(255), (y * n + x) * 4); }
    g.putImageData(img, 0, 0);
  });
}
const clouds = () => puffs ||= [0, 1, 2].map((v) => paint(200, 140, (g) => { // soft mist: wide, faint spots on top of each other, a little blue below
  const spot = (x, y, r, color, most) => { const f = g.createRadialGradient(x, y, 0, x, y, r); for (let i = 0; i <= 8; i++) f.addColorStop(i / 8, `rgba(${color},${most * (.5 + .5 * Math.cos(Math.PI * i / 8))})`); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); };
  for (let i = 0; i < 6; i++) spot(62 + rnd(v * 20 + i) * 76, 66 + rnd(v * 31 + i) * 22, 44 + rnd(v * 7 + i) * 12, "196,212,224", .3);
  for (let i = 0; i < 8; i++) spot(56 + rnd(v * 17 + i + 3) * 88, 52 + rnd(v * 13 + i + 9) * 24, 38 + rnd(v * 5 + i) * 14, "246,250,252", .38);
}));
const curve = (a, b) => { const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, bend = (rnd(a.x + b.y) - .5) * l * .5; return { x: (a.x + b.x) / 2 - dy / l * bend, y: (a.y + b.y) / 2 + dx / l * bend }; };
const along = (a, m, b, t) => ({ x: (1 - t) ** 2 * a.x + 2 * t * (1 - t) * m.x + t * t * b.x, y: (1 - t) ** 2 * a.y + 2 * t * (1 - t) * m.y + t * t * b.y });

const GROW = 1.3; // islands are a little bigger on the map than in the sea
let isles = new Map();
function isle(id, k) { // the picture of one island, with its trees. k: pixels for one metre
  const size = Math.round(k * 4) / 4, name = `${id} ${size}`; if (isles.has(name)) return isles.get(name); if (isles.size > 160) isles.clear();
  const p = PLACES[id], [sand, grass] = ZONES[LEVELS[id].zone].land, r = p.r * GROW * size, box = Math.ceil(r * 3.4), c = paint(box, box, (g, w) => {
    const mid = w / 2, shape = (f) => { g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, d = edge(p, a) * GROW * size * f; g.lineTo(mid + Math.cos(a) * d, mid + Math.sin(a) * d * .86); } g.closePath(); };
    g.fillStyle = "#ffffff1c"; shape(1.42); g.fill(); g.fillStyle = "#ffffff30"; shape(1.2); g.fill();
    if (p.reef) { g.fillStyle = "#7fe3d060"; shape(1); g.fill(); g.strokeStyle = "#d8fff4a0"; g.setLineDash([size * 1.6, size * 1.6]); g.lineWidth = size * .5; g.stroke(); for (let i = 0; i < 6; i++) { g.fillStyle = ["#ff8a7a", "#ffc26a", "#b58aff"][i % 3]; g.beginPath(); g.arc(mid + (rnd(i) - .5) * r * 1.2, mid + (rnd(i + 9) - .5) * r, size * .7, 0, TAU); g.fill(); } return; }
    g.save(); g.translate(0, size * 1.1); g.fillStyle = "#0a182055"; shape(1.02); g.fill(); g.restore();
    g.fillStyle = sand; shape(1); g.fill(); g.strokeStyle = "#00000040"; g.lineWidth = size * .35; g.stroke(); if (!p.sand) { g.fillStyle = grass; shape(.74); g.fill(); g.fillStyle = "#ffffff18"; g.save(); g.translate(-size * .5, -size * .8); shape(.55); g.fill(); g.restore(); }
    const plants = natureOf(p).wild.filter((n) => TALL.has(n.type) || n.type === "rock" || n.type === "scrapHeap" || n.type === "frostSpike").map((n) => ({ ...n, X: mid + (n.x - p.x) * GROW * size, Y: mid + (n.y - p.y) * GROW * size * .86 })).sort((a, b) => a.Y - b.Y);
    for (const n of plants) {
      const s = size * 1.7, tree = (color, dark) => { g.fillStyle = "#4a3322"; g.fillRect(n.X - s * .1, n.Y - s * .5, s * .2, s * .6); for (const [dy, w, col] of [[-.35, .75, dark], [-.95, .6, color], [-1.5, .4, color]]) { g.fillStyle = col; g.beginPath(); g.moveTo(n.X - s * w, n.Y + dy * s); g.lineTo(n.X + s * w, n.Y + dy * s); g.lineTo(n.X, n.Y + dy * s - s * .9); g.fill(); } };
      if (n.type === "palm") { g.strokeStyle = "#7a5535"; g.lineWidth = s * .18; g.beginPath(); g.moveTo(n.X, n.Y); g.quadraticCurveTo(n.X + s * .1, n.Y - s * .7, n.X + s * .35, n.Y - s * 1.3); g.stroke(); g.fillStyle = "#3f8f3a"; for (let i = 0; i < 6; i++) { g.save(); g.translate(n.X + s * .35, n.Y - s * 1.3); g.rotate(i / 6 * TAU); g.beginPath(); g.ellipse(s * .45, 0, s * .5, s * .15, .3, 0, TAU); g.fill(); g.restore(); } }
      else if (n.type === "pine") tree("#3f7a4a", "#2c5a38"); else if (n.type === "snowPine") tree("#eaf6fb", "#7fa8b0");
      else if (n.type === "deadTree" || n.type === "charTree") { g.strokeStyle = n.type === "deadTree" ? "#5a4a36" : "#241a18"; g.lineWidth = s * .16; g.beginPath(); g.moveTo(n.X, n.Y); g.lineTo(n.X, n.Y - s * 1.2); g.moveTo(n.X, n.Y - s * .6); g.lineTo(n.X + s * .5, n.Y - s * 1.1); g.moveTo(n.X, n.Y - s * .8); g.lineTo(n.X - s * .4, n.Y - s * 1.3); g.stroke(); }
      else { g.fillStyle = n.type === "frostSpike" ? "#cdeffa" : n.type === "scrapHeap" ? "#8a5a34" : "#7d817a"; g.beginPath(); g.arc(n.X, n.Y - s * .2, s * .42, Math.PI, TAU); g.fill(); }
    }
    for (const t of p.things) if (["hut", "tent", "hull", "ruin", "spire", "stall"].includes(t.look)) { const X = mid + t.x * GROW * size, Y = mid + t.y * GROW * size * .86, s = size * 1.8; if (t.look === "spire") { g.fillStyle = "#4a3f8a"; g.beginPath(); g.moveTo(X - s * .35, Y); g.lineTo(X + s * .35, Y); g.lineTo(X, Y - s * 1.7); g.fill(); continue; } g.fillStyle = t.look === "ruin" ? "#9a968a" : t.look === "hull" ? "#6b4a32" : "#a8794a"; g.fillRect(X - s * .5, Y - s * .6, s, s * .6); if (t.look !== "ruin") { g.fillStyle = t.look === "tent" ? "#c23a34" : "#6a3a24"; g.beginPath(); g.moveTo(X - s * .7, Y - s * .55); g.lineTo(X + s * .7, Y - s * .55); g.lineTo(X, Y - s * 1.25); g.fill(); } }
  });
  isles.set(name, c); return c;
}
function ship(g, x, y, s, time) { // your raft on the map
  g.save(); g.translate(x, y + Math.sin(time * 2) * s * .08); g.rotate(Math.sin(time * 1.4) * .05); g.lineJoin = "round"; g.strokeStyle = INK; g.lineWidth = s * .13;
  g.fillStyle = "#8a5a33"; g.beginPath(); g.moveTo(-s * .8, 0); g.lineTo(s * .8, 0); g.lineTo(s * .6, s * .38); g.lineTo(-s * .6, s * .38); g.closePath(); g.stroke(); g.fill();
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -s * 1.35); g.stroke(); g.fillStyle = "#fff3d8"; g.beginPath(); g.moveTo(s * .06, -s * 1.3); g.quadraticCurveTo(s * .95, -s * .7, s * .06, -s * .12); g.closePath(); g.stroke(); g.fill(); g.fillStyle = "#d9303a"; g.fillRect(-s * .42, -s * 1.42, s * .42, s * .22); g.restore();
}
function star(g, x, y, r, on) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, d = i % 2 ? r * .48 : r; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.closePath(); g.lineJoin = "round"; g.lineWidth = r * .6; g.strokeStyle = INK; g.stroke(); g.fillStyle = on ? "#ffd23d" : "#5b6570"; g.fill(); }

export const starRow = ({ el }, list) => el("div", "stars", ...list.map((on) => el("i", on ? "on" : "", "★")));
export function createChart(ui, api) { // api: game(), go(id, again), reset(), stop()
  const { el, button, pic } = ui, box = document.getElementById("map-screen"); let zoom = 3.4, mid = null, chosen = "", raf = 0, trip = null, canvas = null, side = null, appear = null;
  const text = (g, t, x, y, size, color = "#ffffff") => { g.font = `900 ${size}px ${FONT}`; g.textAlign = "center"; g.lineJoin = "round"; g.lineWidth = size * .3; g.strokeStyle = INK; g.strokeText(t, x, y); g.fillStyle = color; g.fillText(t, x, y); };
  const clampMid = () => { mid.x = Math.max(20, Math.min(WORLD - 10, mid.x)); mid.y = Math.max(25, Math.min(WORLD, mid.y)); };

  function draw(time) {
    const S = api.game(), d = Math.min(2, devicePixelRatio || 1), w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d); if (!w || !h) return; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const g = canvas.getContext("2d"), k = zoom * d, X = (x) => w / 2 + (x - mid.x) * k, Y = (y) => h / 2 + (y - mid.y) * k, state = Object.fromEntries(LEVEL_IDS.map((id) => [id, stateOf(S, id)])), shown = (id) => state[id] !== "hidden" && state[id] !== "fog", inside = (l, m = 60) => X(l.x) > -m * d && X(l.x) < w + m * d && Y(l.y) > -m * d && Y(l.y) < h + m * d;
    g.fillStyle = "#0a5476"; g.fillRect(0, 0, w, h); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(sea(), X(0), Y(0), WORLD * k, WORLD * k);
    // Little waves that move.
    g.strokeStyle = "#ffffff2e"; g.lineWidth = 1.6 * d; g.lineCap = "round"; const step = 13, x0 = Math.floor((mid.x - w / 2 / k) / step), x1 = Math.ceil((mid.x + w / 2 / k) / step), y0 = Math.floor((mid.y - h / 2 / k) / step), y1 = Math.ceil((mid.y + h / 2 / k) / step);
    g.beginPath(); for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const n = i * 57 + j * 131, x = X((i + rnd(n)) * step + Math.sin(time * .5 + n) * 1.2), y = Y((j + rnd(n + 3)) * step), s = (1 + rnd(n + 7)) * 1.1 * k; if (Math.sin(time * .7 + n) < -.2) continue; g.moveTo(x - s, y); g.quadraticCurveTo(x - s * .5, y - s * .6, x, y); g.quadraticCurveTo(x + s * .5, y - s * .6, x + s, y); } g.stroke();
    // Routes.
    for (const l of Object.values(LEVELS)) for (const f of l.from) { if (!shown(l.id) || !S.sea.clear[f]) continue; const a = LEVELS[f], m = curve(a, l), done = state[l.id] === "cleared"; g.beginPath(); g.moveTo(X(a.x), Y(a.y)); g.quadraticCurveTo(X(m.x), Y(m.y), X(l.x), Y(l.y)); g.strokeStyle = "#1c121680"; g.lineWidth = 7 * d; g.setLineDash([]); g.stroke(); g.strokeStyle = done ? "#ffe9ae" : "#ffffff"; g.lineWidth = 3.4 * d; g.setLineDash([1 * d, 9 * d]); g.lineDashOffset = done ? 0 : -time * 16 * d; g.stroke(); } g.setLineDash([]);
    // Levels.
    const main = MAIN.find((id) => S.sea.quests[id] === 1), goal = main && QUESTS[main].at;
    for (const l of Object.values(LEVELS)) {
      if (!shown(l.id) || !inside(l, 120)) continue; const x = X(l.x), y = Y(l.y), st = state[l.id], pick = l.id === chosen, pulse = st === "open" ? 1 + Math.sin(time * 3.2) * .05 : 1, fresh = appear?.ids.includes(l.id) ? Math.min(1, (time - appear.at) * 1.3) : 1;
      g.save(); g.translate(x, y); g.scale(pulse * fresh, pulse * fresh);
      if (pick) { g.strokeStyle = "#ffd23d"; g.lineWidth = 4 * d; g.beginPath(); g.ellipse(0, 0, ((l.place?.r || 7) * GROW + 5) * k, ((l.place?.r || 7) * GROW + 5) * k * .86, 0, 0, TAU); g.stroke(); }
      if (l.place) { const p = isle(l.id, k); if (st === "locked") g.globalAlpha = .6; g.drawImage(p, -p.width / 2, -p.height / 2); g.globalAlpha = 1; }
      else { const r = 6.5 * k, f = g.createRadialGradient(0, 0, r * .2, 0, 0, r * 1.7); f.addColorStop(0, "#0c1030"); f.addColorStop(.6, "#0c1030c0"); f.addColorStop(1, "#0c103000"); g.fillStyle = f; g.beginPath(); g.arc(0, 0, r * 1.7, 0, TAU); g.fill(); g.fillStyle = l.night === "green" ? "#9dff8a" : l.night === "lantern" ? "#ffcf7a" : "#f4ecd0"; g.beginPath(); g.arc(0, 0, r * .62, 0, TAU); g.fill(); g.fillStyle = "#0c1030"; g.beginPath(); g.arc(r * .3, -r * .18, r * .52, 0, TAU); g.fill(); for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(255,255,255,${.5 + Math.sin(time * 2 + i * 2) * .4})`; g.fillRect((rnd(i + l.x) - .5) * r * 2.4, (rnd(i + l.y) - .5) * r * 2, 2 * d, 2 * d); } }
      g.restore(); const low = y + ((l.place?.r || 7) * GROW * .9 + 3) * k * fresh; if (fresh < 1) continue;
      if (zoom > 1.9 || pick) text(g, l.name, x, low + 9 * d, (pick ? 17 : 14) * d, st === "locked" ? "#d8dde2" : "#ffffff");
      if (st === "cleared") starsOf(S, l.id).forEach((on, i) => star(g, x + (i - 1) * 17 * d, low + 22 * d, 7 * d, on));
      if (st === "locked") { g.fillStyle = INK; g.beginPath(); g.arc(x, y, 17 * d, 0, TAU); g.fill(); g.strokeStyle = "#ffd23d"; g.lineWidth = 3 * d; g.beginPath(); g.arc(x, y - 4 * d, 5 * d, Math.PI, TAU); g.stroke(); g.fillStyle = "#ffd23d"; g.fillRect(x - 7 * d, y - 4 * d, 14 * d, 11 * d); }
      if (st === "open") text(g, "!", x, y - (l.place?.r || 6) * k - 4 * d + Math.sin(time * 4) * 3 * d, 26 * d, "#ffd23d"); else if (goal === l.id && st !== "cleared") text(g, "★", x, y - (l.place?.r || 6) * k, 24 * d, "#ffd23d");
    }
    // Clouds over everything you do not know. They blow away when you get close.
    const open = Object.values(LEVELS).filter((l) => shown(l.id)), sprites = clouds(), big = zoom < 1.8 ? 2.6 : zoom < 2.8 ? 1.7 : 1, gap = 13 * big; const cx0 = Math.floor((mid.x - w / 2 / k) / gap) - 2, cx1 = Math.ceil((mid.x + w / 2 / k) / gap) + 2, cy0 = Math.floor((mid.y - h / 2 / k) / gap) - 2, cy1 = Math.ceil((mid.y + h / 2 / k) / gap) + 2;
    for (let j = cy0; j <= cy1; j++) for (let i = cx0; i <= cx1; i++) {
      const n = i * 73 + j * 179, cx = (i + rnd(n)) * gap + Math.sin(time * .22 + n) * 2.4, cy = (j + rnd(n + 1)) * gap; let near = 1e9;
      for (const l of open) { const age = appear?.ids.includes(l.id) ? Math.min(1, Math.max(0, (time - appear.at) / 1.6)) : 1, dd = Math.hypot(l.x - cx, l.y - cy) - (l.place?.r || 7) * GROW * age + (1 - age) * 60; if (dd < near) near = dd; }
      const a = Math.max(0, Math.min(1, (near - 15) / 14)); if (a <= .02) continue; const s = (52 + rnd(n + 2) * 22) * big * k, p = sprites[(n % 3 + 3) % 3]; g.globalAlpha = a; g.drawImage(p, X(cx) - s / 2, Y(cy) - s * .35, s, s * .7);
    }
    g.globalAlpha = 1;
    const at = trip ? along(trip.a, trip.m, trip.b, Math.min(1, (time - trip.at) / trip.long)) : LEVELS[S.sea.level]; if (at) { ship(g, X(at.x) + (trip ? 0 : ((at.place?.r || 5) * GROW + 3) * k), Y(at.y), 17 * d, time); if (trip) { mid.x += (at.x - mid.x) * .08; mid.y += (at.y - mid.y) * .08; clampMid(); } }
    if (trip && time - trip.at > trip.long + .1) { const t = trip; trip = null; t.done(); }
  }
  function loop(ms) { if (box.hidden) return; raf = requestAnimationFrame(loop); draw(ms / 1000); }

  function card() { // everything about the level you clicked
    const S = api.game(), l = LEVELS[chosen]; if (!l) return side.replaceChildren(el("h2", "", "Where to?"), el("p", "", "Click on an island.")); const st = stateOf(S, l.id), here = S.sea.level === l.id, zone = ZONES[l.zone], stars = starsOf(S, l.id), left = l.place && l.chests.filter((t) => !S.sea.done[t]).length;
    const hero = l.night ? "moonLamp" : l.goal.boss ? `mob:${l.place.things.find((t) => t.t === "altar").boss}:normal` : l.goal.talk ? `thing:${l.place.things.find((t) => t.id === l.goal.talk).look}` : l.goal.camps ? `mob:${l.place.things.find((t) => t.t === "camp").guards[0]}:normal` : "thing:chest";
    const kids = [el("div", "hero", pic(hero)), el("h2", "", l.name), el("p", "where", `${zone.name} · danger ${"★".repeat(dangerOf(l))}`)];
    if (st === "cleared") kids.push(starRow(ui, stars), el("div", "how", ...[["Cleared", 1], [l.night ? "Lost no block" : l.chests.length ? "Opened every chest" : "Nothing left behind", stars[1]], ["Never below half your health", stars[2]]].map(([t, on]) => el("span", on ? "on" : "", `${on ? "✓" : "·"} ${t}`))));
    else kids.push(el("div", "todo", ...goalsOf(S, l.id).map(([what, a, b]) => el("div", "", what, b > 1 && a ? ` (${a}/${b})` : ""))));
    if (l.night) kids.push(el("p", "", `${NIGHTS[l.night].name}. ${NIGHTS[l.night].text || "No land in sight, only you and your raft"}. Repair and build before you go.`));
    if (S.sea.parts.telescope && l.place) { const who = [...new Set(l.place.things.flatMap((t) => t.guards || []))]; if (who.length) kids.push(el("div", "who", ...who.map((m) => { const c = pic(`mob:${m}:normal`); c.title = MONSTERS[m].name; return c; }))); if (st === "cleared") kids.push(el("p", "", left ? `${left} ${left === 1 ? "chest" : "chests"} left to open` : "Nothing left to open")); }
    if (st === "locked") kids.push(el("div", "need", pic(`ship:${l.needs}`), el("div", "", el("b", "", `You need a ${PARTS[l.needs].name}`), el("span", "", "Make it at your Crafting Table: open your bag and look under Ship."))));
    const no = stuck(S), go = (again) => sail(l.id, again);
    if (st === "open") kids.push(button(here ? "You are here" : "Sail there", "gold", () => go(false)));
    if (st === "cleared") { if (!here) kids.push(button("Visit", "", () => go(false))); if (l.night || l.goal.camps || l.goal.boss) kids.push(button(l.night ? "Another night here" : "Fight again", "blue", () => go(true))); }
    for (const b of side.querySelectorAll("button")) b.disabled = true; side.replaceChildren(...kids); for (const b of side.querySelectorAll("button")) if (no || b.textContent === "You are here") b.disabled = true;
    if (no) side.append(el("p", "error", no));
  }
  function sail(id, again) {
    if (trip) return; const S = api.game(), a = LEVELS[S.sea.level] || LEVELS[id], b = LEVELS[id], far = Math.hypot(a.x - b.x, a.y - b.y); if (a === b && !again) return;
    side.querySelectorAll("button").forEach((x) => { x.disabled = true; }); trip = { a, b, m: curve(a, b), at: performance.now() / 1000, long: far ? Math.min(2.2, .7 + far / 90) : .1, done: () => { close(); api.go(id, again); } };
  }
  const choose = (id) => { chosen = id; card(); };
  function nearest(px, py, reach = 1e9) { const S = api.game(); let best = "", least = reach; for (const l of Object.values(LEVELS)) { const st = stateOf(S, l.id); if (st === "hidden" || st === "fog") continue; const d = Math.hypot(l.x - px, l.y - py) - (l.place?.r || 7) * GROW; if (d < least) { least = d; best = l.id; } } return best; }
  function key(code) { // arrows walk over the map
    const dir = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] }[code]; if (trip) return true;
    if (dir) { const S = api.game(), from = LEVELS[chosen] || LEVELS[S.sea.level]; let best = "", least = 1e9; for (const l of Object.values(LEVELS)) { const st = stateOf(S, l.id), dx = l.x - from.x, dy = l.y - from.y, on = dx * dir[0] + dy * dir[1]; if (l === from || st === "hidden" || st === "fog" || on <= 0) continue; const off = Math.abs(dx * dir[1]) + Math.abs(dy * dir[0]), score = on + off * 2; if (off < on * 1.6 && score < least) { least = score; best = l.id; } } if (best) { choose(best); mid = { x: LEVELS[best].x, y: LEVELS[best].y }; } return true; }
    if (code === "Enter" || code === "Space") { side.querySelector("button:not(:disabled)")?.click(); return true; } return false;
  }
  function show({ fresh = [], away } = {}) { // fresh: levels that were just discovered. away: runs when you close the map
    const S = api.game(), all = LEVEL_IDS.filter((id) => stateOf(S, id) !== "hidden"), n = all.filter((id) => S.sea.clear[id]).length, stars = all.reduce((t, id) => t + starsOf(S, id).reduce((a, b) => a + b, 0), 0), first = fresh.find((id) => stateOf(S, id) === "open"); trip = null;
    canvas = el("canvas"); side = el("aside", "sheet"); const by = (f, name, t) => { const b = button(t, "round blue", () => { zoom = Math.max(1.3, Math.min(8, zoom * f)); }); b.setAttribute("aria-label", name); return b; }, shut = button("Back to my raft", "", () => { close(); away?.(); });
    box.replaceChildren(canvas, el("header", "", el("b", "", "The Campaign"), el("span", "", `${n} levels cleared · ★ ${stars}`)), side, el("div", "tools", by(1.35, "Zoom in", "+"), by(1 / 1.35, "Zoom out", "−")), el("footer", "", shut, button("Reset Campaign", "red", api.reset), button("Main menu", "blue", api.stop)));
    box.hidden = false; appear = fresh.length ? { ids: fresh, at: performance.now() / 1000 + .5 } : null; chosen = first || S.sea.level; const from = LEVELS[S.sea.level], to = LEVELS[chosen]; mid = first ? { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 } : { x: from.x, y: from.y }; zoom = innerWidth < 760 ? 2.6 : 4.2 * Math.max(1, innerHeight / 900); clampMid(); card();
    let grab = null, moved = 0; const fingers = new Map();
    canvas.addEventListener("pointerdown", (e) => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); grab = [e.clientX, e.clientY]; moved = 0; });
    canvas.addEventListener("pointermove", (e) => {
      if (!fingers.has(e.pointerId)) { const r = canvas.getBoundingClientRect(); canvas.style.cursor = nearest(mid.x + (e.clientX - r.left - r.width / 2) / zoom, mid.y + (e.clientY - r.top - r.height / 2) / zoom, 3) ? "pointer" : "grab"; return; }
      const old = [...fingers.values()], gap = (f) => Math.hypot(f[0][0] - f[1][0], f[0][1] - f[1][1]); if (fingers.size === 2) { const was = gap(old); fingers.set(e.pointerId, [e.clientX, e.clientY]); zoom = Math.max(1.3, Math.min(8, zoom * gap([...fingers.values()]) / was)); moved = 99; return; }
      const dx = e.clientX - grab[0], dy = e.clientY - grab[1]; moved += Math.abs(dx) + Math.abs(dy); if (moved < 6) return; mid.x -= dx / zoom; mid.y -= dy / zoom; clampMid(); grab = [e.clientX, e.clientY]; fingers.set(e.pointerId, grab); });
    const lift = (e) => { if (moved < 6 && fingers.size === 1 && e.type === "pointerup" && !trip) { const r = canvas.getBoundingClientRect(), id = nearest(mid.x + (e.clientX - r.left - r.width / 2) / zoom, mid.y + (e.clientY - r.top - r.height / 2) / zoom, 6); if (id) choose(id); } fingers.delete(e.pointerId); const rest = [...fingers.values()][0]; if (rest) grab = rest; };
    canvas.addEventListener("pointerup", lift); canvas.addEventListener("pointercancel", lift);
    canvas.addEventListener("wheel", (e) => { e.preventDefault(); zoom = Math.max(1.3, Math.min(8, zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15))); }, { passive: false });
    cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  }
  function close() { box.hidden = true; trip = null; cancelAnimationFrame(raf); box.replaceChildren(); }

  return {
    show, close, key, get open() { return !box.hidden; }, get busy() { return !!trip; },
    mini(canvas, S) { // the level you are in, seen from above
      const d = Math.min(2, devicePixelRatio || 1), w = Math.round(canvas.clientWidth * d); if (!w) return; if (canvas.width !== w) canvas.width = canvas.height = w;
      const g = canvas.getContext("2d"), l = levelOf(S), z = ZONES[l.zone], k = w / (S.sea.room * 2.25), X = (x) => w / 2 + (x - l.x) * k, Y = (y) => w / 2 + (y - l.y) * k, dot = (x, y, r, color) => { g.fillStyle = INK; g.beginPath(); g.arc(X(x), Y(y), (r + 1.4) * d, 0, TAU); g.fill(); g.fillStyle = color; g.beginPath(); g.arc(X(x), Y(y), r * d, 0, TAU); g.fill(); };
      g.fillStyle = "#c9d6de"; g.fillRect(0, 0, w, w); const s = S.sea.room * k; g.fillStyle = z.water[1]; g.beginPath(); g.roundRect(w / 2 - s, w / 2 - s, s * 2, s * 2, 10 * d); g.fill();
      if (l.place) { const p = isle(l.id, k / GROW); g.drawImage(p, w / 2 - p.width / 2, w / 2 - p.height / 2 / .86, p.width, p.height / .86); for (const t of thingsOf(S, l.place)) if (t.t === "npc") dot(l.x + t.x, l.y + t.y, 3, "#8dff9a"); }
      if (S.sea.merchant) dot(S.sea.merchant.x, S.sea.merchant.y, 3.4, "#ffd23d"); if (S.sea.event && S.sea.event.kind !== "raid") dot(S.sea.event.x, S.sea.event.y, 3.4, "#7fe0ff");
      for (const m of S.mobs) { const at = toWorld(S, m.x, m.y); dot(at.x, at.y, m.altar ? 4.5 : 2.4, "#ff5a4a"); }
      const me = S.players[0]; if (!S.floor.has(`${Math.floor(me.x)},${Math.floor(me.y)}`)) { const at = toWorld(S, me.x, me.y); dot(at.x, at.y, 3, "#ffffff"); }
      const r = 7 * d; g.save(); g.translate(X(S.sea.x + CENTER), Y(S.sea.y + CENTER)); g.rotate(S.sea.a); g.beginPath(); g.moveTo(0, -r * 1.35); g.lineTo(r, r); g.lineTo(0, r * .5); g.lineTo(-r, r); g.closePath(); g.fillStyle = "#ffffff"; g.strokeStyle = INK; g.lineWidth = 3 * d; g.stroke(); g.fill(); g.restore();
    },
  };
}
