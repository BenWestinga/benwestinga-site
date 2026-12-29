// Draws the world of the Campaign around the raft: islands, people, ships, weather and the parts of your own ship.
import * as T from "../../assets/vendor/three.min.js";
import { CENTER, key } from "./sim.js";
import { ZONES, zoneAt, TALL, NIGHTS, edge, natureOf, ringOf } from "./world.js";
import { nearPlaces, thingsOf, lies, zoneNow, goalOf, toWorld, toLocal } from "./campaign.js";
import { SHIP, WILDLIFE, THINGS, SCENERY } from "./models-extra.js";
import { basics, sculpt, makeBlock, makeItem, shade } from "./models.js";

const TAU = Math.PI * 2, REACH = 36; // how far away you still see an island
const mix = (a, b, t) => a + (b - a) * t;
// How high the land is. t: 0 in the middle, 1 at the edge.
const rise = (t) => { if (t >= 1) return -.26 - (t - 1) * 3.4; const k = Math.max(0, (t - .3) / .7); return .24 - .5 * k * k * (3 - 2 * k) * (.35 + .65 * k); };
export function heightAt(p, wx, wy) { if (p.barge) return .02; const dx = wx - p.x, dy = wy - p.y; return rise(Math.hypot(dx, dy) / edge(p, Math.atan2(dy, dx))) - (p.reef ? .8 : 0); }

function landGeometry(p) { // rings of points around the middle, coloured from grass to wet sand
  const [sand, grass] = ZONES[zoneAt(p.x, p.y)].land, rings = [0, .16, .3, .4, .5, .6, .7, .8, .9, 1, 1.1, 1.3], n = 64, pos = [], col = [], uv = [], index = [], c = new T.Color(), a = new T.Color(sand), b = new T.Color(p.sand ? shade(sand, -.12) : grass), wet = new T.Color(shade(sand, -.35));
  const wobble = (x, y) => Math.sin(x * 1.7 + p.x) * .5 + Math.sin(y * 2.1 + p.y) * .5;
  rings.forEach((t, r) => { for (let i = 0; i < n; i++) {
    const turn = i / n * TAU + (r % 2) * TAU / n / 2, d = t * edge(p, turn), x = Math.cos(turn) * d, y = Math.sin(turn) * d, w = wobble(x, y);
    pos.push(x, rise(t) - (p.reef ? .8 : 0) + (t < .9 && t > 0 ? w * .025 : 0), y); uv.push(x * .22, y * .22);
    const green = Math.max(0, Math.min(1, (.66 + w * .1 - t) * 6)); c.copy(a).lerp(b, green); if (t > .92) c.lerp(wet, Math.min(1, (t - .92) * 5)); c.multiplyScalar(.93 + (Math.sin(i * 12.9 + r * 78.2) * 43758.5 % 1) * .07); col.push(c.r, c.g, c.b);
    if (r) { const q = (r - 1) * n, k = (i + 1) % n, o = r * n; if (r % 2) index.push(q + i, q + k, o + i, q + k, o + k, o + i); else index.push(q + i, o + k, o + i, q + i, q + k, o + k); }
  } });
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("color", new T.BufferAttribute(new Float32Array(col), 3)); g.setAttribute("uv", new T.BufferAttribute(new Float32Array(uv), 2)); g.setIndex(index); g.computeVertexNormals(); return g;
}
const EXTRA = {
  board: () => [...[-1, 1].map((q) => ["cyl", [.05, .06, 1.2, 7], [q * .5, .6, 0], [0, 0, 0], "#7a5535"]), ["box", [1.2, .7, .07, .02], [0, .85, 0], [0, 0, 0], "#a8794a"], ["box", [.34, .42, .02, .005], [-.3, .87, .045], [0, 0, .06], "#efe3c0"], ["box", [.3, .36, .02, .005], [.12, .9, .045], [0, 0, -.05], "#efe3c0"], ["box", [.2, .24, .02, .005], [.42, .8, .045], [0, 0, .1], "#ffd9a0"], ["ball", [.03], [-.3, 1.05, .06], [0, 0, 0], "#d9303a"], ["ball", [.03], [.12, 1.05, .06], [0, 0, 0], "#d9303a"]],
  rockWall: () => [["ball", [.62, .8, .6], [0, .4, 0], [0, .4, .1], "#6f736c"], ["ball", [.42, .5, .4], [.18, .85, .05], [.3, 0, 0], "#7b807a"]],
  ship: () => [["box", [3.6, .7, 1.7, .2], [0, .05, 0], [0, 0, .1], "#6b4a32"], ["box", [3.3, .08, 1.45, .02], [0, .42, 0], [0, 0, .1], "#a8794a"], ["cyl", [.08, .11, 2.6, 8], [-.1, 1.6, 0], [0, 0, .16], "#7a5535"], ["box", [.9, .55, .03, .01], [.12, 2.35, 0], [0, 0, Math.PI + .16], "#d9303a"], ["box", [1.1, .7, 1.1, .06], [1.1, .85, 0], [0, 0, .1], "#8a5a38"]],
  treasure: () => [["cyl", [.75, .75, .1, 16], [0, -.05, 0], [0, 0, 0], "#7a5535"], ...THINGS.chest().map((q) => [q[0], q[1], [q[2][0], q[2][1] + .02, q[2][2]], ...q.slice(3)]), ["ball", [.09], [.5, .1, .3], [0, 0, 0], "#ffd24a", "glow"], ["ball", [.06], [-.5, .08, -.2], [0, 0, 0], "#ffd24a", "glow"]],
  whale: () => [["ball", [1.5, .95, 3], [0, -.1, 0], [0, 0, 0], "#3a5a7a", "wet"], ["ball", [1.3, .6, 2.6], [0, -.45, .2], [0, 0, 0], "#c8d6de", "wet"], ["ball", [1.1, .14, .55], [-.75, .15, -3.5], [.3, .5, .1], "#3a5a7a", "wet"], ["ball", [1.1, .14, .55], [.75, .15, -3.5], [.3, -.5, -.1], "#3a5a7a", "wet"], ...[-1, 1].map((q) => ["ball", [.1, .12, .1], [q * 1.25, .1, 1.7], [0, 0, 0], "#14202a", "wet"])],
  lightBall: () => [["cyl", [.16, .2, .05, 8], [0, 0, 0], [0, 0, 0], "#5a3a22"], ["ball", [.15, .19, .15], [0, .2, 0], [0, 0, 0], "#ffd27a", "glow"]],
};
const look = (name) => name === "duck" ? makeBlock("duck") : sculpt(`thing ${name}`, EXTRA[name] || THINGS[name] || WILDLIFE[name] || SCENERY[name]);
// A tree between you and the camera becomes thin, so you never lose yourself in a forest.
const thin = new Map(), thinner = (m) => { if (!thin.has(m)) { const c = m.clone(); c.transparent = true; c.opacity = .22; c.depthWrite = false; thin.set(m, c); } return thin.get(m); };

export function createWorldView(scene, shared, tools) { // tools: burst, ring
  const root = new T.Group(), sea = new T.Group(); scene.add(root, sea);
  const places = new Map(); let S = null, ship = null, shipSign = "", floats = [], glow = 0, flash = 0;
  const drops = Array.from({ length: 130 }, () => ({ x: Math.random(), y: Math.random(), v: .6 + Math.random() * .8 }));

  function stateOf(t) { const s = S.sea, done = s.done[t.id]; return t.t === "chest" ? done ? "chestOpen" : "chest" : t.t === "gate" ? done ? "gateOpen" : "gate" : t.t === "machine" ? t.look || (done ? "machineOn" : "machine") : t.t === "beacon" ? done ? "beaconOn" : "beacon" : t.t === "dig" ? done ? "dugSpot" : "digSpot" : { stone: "stone", note: "note", totem: "totemStone", altar: "altar", board: "board", poke: t.look, npc: t.look, deco: t.look }[t.t]; }
  function makePlace(p) {
    const g = new T.Group(), v = { p, g, things: new Map(), trees: [], finds: [] };
    if (p.barge) g.add(look("barge"));
    else {
      const land = v.land = new T.Mesh(landGeometry(p), basics().matte); land.receiveShadow = true; g.add(land);
      const { wild, finds } = natureOf(p), lay = (o, n, size) => { o.position.set(n.x - p.x, heightAt(p, n.x, n.y), n.y - p.y); o.rotation.y = n.turn; o.scale.setScalar(size * (.88 + (n.turn * 7 % 1) * .3)); g.add(o); return o; };
      for (const n of wild) { const o = lay(look(n.type), n, n.size || 1); if (TALL.has(n.type)) { const meshes = []; o.traverse((m) => { if (m.isMesh) meshes.push([m, m.material]); }); v.trees.push({ n, meshes, thin: false }); } }
      for (const f of finds) { const o = lay(makeItem(f.item), f, .95); o.position.y += .07; o.rotation.set((f.turn % .5) - .25, f.turn, (f.turn * 3 % .6) - .3); v.finds.push({ f, o }); }
    }
    root.add(g); return v;
  }
  function drop(v) { v.g.removeFromParent(); v.land?.geometry.dispose(); }
  function refresh(v, dt, time, me) {
    const { p, g } = v, seen = new Set(), here = toWorld(S, me.x, me.y);
    thingsOf(S, p).forEach((t, i) => {
      if (t.t === "camp") return;
      const id = `${t.id || t.t} ${i} ${t.x}`, name = stateOf(t); seen.add(id); let o = v.things.get(id);
      if (o?.name !== name) {
        o?.g.removeFromParent(); const h = new T.Group(); h.add(look(name)); h.position.set(t.x, heightAt(p, p.x + t.x, p.y + t.y), t.y); h.rotation.y = t.turn || (t.t === "gate" ? Math.atan2(...inner(p, t)) : 0); if (t.t === "poke") h.scale.setScalar(2.4); if (t.t === "deco" && t.look === "hull") h.scale.setScalar(1.25);
        if (t.ring) for (const q of ringOf(p, t)) { const w = look("rockWall"); w.position.set(q.x - t.x, 0, q.y - t.y); w.rotation.y = q.turn; const k = new T.Group(); k.rotation.y = -h.rotation.y; k.add(w); h.add(k); }
        g.add(h); v.things.set(id, o = { g: h, name, t });
      }
      if (t.t === "npc") { // looks at you when you are close
        const dx = here.x - p.x - t.x, dy = here.y - p.y - t.y, near = Math.hypot(dx, dy) < 7, goal = near ? Math.atan2(dx, dy) : Math.sin(time * .3 + t.x) * .6; let d = (goal - o.g.rotation.y) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; o.g.rotation.y += d * Math.min(1, dt * 5); o.g.position.y = heightAt(p, p.x + t.x, p.y + t.y) + Math.abs(Math.sin(time * 1.8 + t.x)) * .025;
      }
    });
    for (const [id, o] of v.things) if (!seen.has(id)) { o.g.removeFromParent(); v.things.delete(id); }
    for (const { f, o } of v.finds) o.visible = lies(S, f);
    for (const t of v.trees) {
      const at = toLocal(S, t.n.x, t.n.y), dy = at.y - me.y, hides = !me.steer && dy > .1 && dy < 3.1 && Math.abs(at.x - me.x) < 1.25;
      if (hides !== t.thin) { t.thin = hides; for (const [m, was] of t.meshes) m.material = hides ? thinner(was) : was; }
    }
  }
  const inner = (p, t) => { const q = p.things.find((o) => o.behind === t.id); return [t.x - q.x, t.y - q.y]; };

  /* ---------- The parts on your own raft ---------- */
  function hull() { // the sides of the raft through its middle: west, east, front and back
    const go = (dx, dy) => { let i = 0; while (S.floor.has(key(4 + dx * (i + 1), 4 + dy * (i + 1)))) i++; return i; }; return [4 - go(-1, 0), 5 + go(1, 0), 4 - go(0, -1), 5 + go(0, 1)];
  }
  function buildShip(style) {
    const parts = S.sea.parts, sign = `${Object.keys(parts)} ${S.floor.size} ${style.sail || ""}`; if (sign === shipSign && ship) return; shipSign = sign; ship?.removeFromParent(); ship = new T.Group();
    const [west, east, north, south] = hull();
    const spots = { mast: [west - .12, 4.5], motor: [4.5, south + .25], fogLamp: [east - .5, north - .12], filter: [west - .3, 5.5], plow: [4.5, north - .1], keel: [4.5, 4.5], radar: [east + .12, 5.5], telescope: [east + .12, 4.5], diving: [west + .5, south + .3] };
    for (const id in parts) if (SHIP[id]) { const c = id === "mast" ? style.sailColor || "#f0e4c8" : "", o = sculpt(`ship ${id} ${c}`, () => SHIP[id](c || undefined)); o.position.set(spots[id][0], 0, spots[id][1]); o.name = id; ship.add(o); }
    tools.world.add(ship);
  }

  return {
    setGame(state) { S = state; for (const v of places.values()) drop(v); places.clear(); ship?.removeFromParent(); ship = null; for (const f of floats) f.o.removeFromParent(); floats = []; glow = flash = 0; },
    flash() { flash = 1; },
    // Height of whatever is under this spot, or null for open water.
    ground(x, y) {
      if (!S?.sea || S.floor.has(key(x, y))) return S ? 0 : null;
      for (const { p } of places.values()) { const { x: wx, y: wy } = toWorld(S, x, y), d = Math.hypot(p.x - wx, p.y - wy); if (d < p.r * 1.3 + 3 && (p.barge ? Math.abs(p.x - wx) < 2.8 && Math.abs(p.y - wy) < 2.2 : d < edge(p, Math.atan2(wy - p.y, wx - p.x)))) return p.reef ? null : heightAt(p, wx, wy); }
      return null;
    },
    get flashing() { return flash; },
    update(dt, time, me, style = {}) {
      root.visible = sea.visible = !!S?.sea; if (!S?.sea) { shared.isles.value = 0; return; }
      const s = S.sea; flash = Math.max(0, flash - dt * 4); buildShip(style);
      const here = toWorld(S, me.x, me.y), near = nearPlaces(S).filter((p) => Math.hypot(p.x - here.x, p.y - here.y) < p.r + REACH), ids = new Set(near.map((p) => p.id));
      for (const [id, v] of places) if (!ids.has(id)) { drop(v); places.delete(id); }
      let made = 0; for (const p of near) { if (!places.has(p.id)) { if (made++) continue; places.set(p.id, makePlace(p)); } } // one new island per frame, so sailing stays smooth
      let n = 0;
      for (const v of places.values()) {
        const { x, y: z } = toLocal(S, v.p.x, v.p.y); v.g.position.set(x, v.p.barge ? -.02 + Math.sin(time * .9) * .03 : 0, z); v.g.rotation.y = s.a; refresh(v, dt, time, me);
        if (!v.p.barge && n < 6) { shared.isle.value[n].set(x, z, v.p.r, (v.p.s ?? 0) + (v.p.reef ? 100 : 0)); n++; }
      }
      shared.isles.value = n; shared.drift.value.set(s.x, s.y); shared.heading.value = s.a;
      if (ship) { const mast = ship.getObjectByName("mast"), sail = mast && Math.sin(time * 1.3) * .05; if (mast) mast.rotation.y = sail; const radar = ship.getObjectByName("radar"); if (radar) radar.rotation.y = time * 1.6; }
      if (s.v > .6) { // foam behind the raft and along the bow
        const [w, e, n, b] = hull(); if (Math.random() < dt * s.v * (s.parts.motor ? 9 : 6)) tools.burst(mix(w + .4, e - .4, Math.random()), -.32, b + .3, "#e8f8ff", 2, { up: s.parts.motor ? 1.4 : .8, speed: 1.1, low: -.45, size: .11 });
        if (Math.random() < dt * s.v * 3) tools.burst(Math.random() < .5 ? w - .1 : e + .1, -.3, n + Math.random(), "#e8f8ff", 1, { up: 1, speed: 1, low: -.45, size: .09 });
      }
      // What drifts around: the ship in need, treasure, a whale, and the lights of Lantern Night.
      const want = []; const e = s.event; if (e && e.kind !== "raid") { const at = toLocal(S, e.x, e.y); want.push([`event ${e.kind}`, e.kind, at.x, at.y, (e.kind === "whale" ? Math.PI / 2 - (e.a || 0) : .5) + s.a]); }
      if (!S.day && s.night === "lantern") for (let i = 0; i < 16; i++) { const a = i * 2.4, d = 8 + i % 5 * 2.4; want.push([`lantern ${i}`, "lightBall", CENTER + Math.cos(a + time * .02) * d, CENTER + Math.sin(a + time * .02) * d, 0]); }
      floats = floats.filter((f) => want.some((w) => w[0] === f.id) || (f.o.removeFromParent(), false));
      for (const [id, name, x, y, turn] of want) { let f = floats.find((q) => q.id === id); if (!f) { f = { id, o: look(name) }; sea.add(f.o); floats.push(f); } f.o.visible = Math.hypot(x - me.x, y - me.y) < 45; f.o.position.set(x, -.38 + Math.sin(time * 1.4 + x) * .05 + (name === "whale" ? Math.sin(time * .8) * .25 : 0), y); f.o.rotation.set(Math.sin(time * 1.1 + x) * .05, turn, Math.sin(time * .9) * .06); }
      if (e?.kind === "whale" && Math.random() < dt * 3) { const at = toLocal(S, e.x, e.y); tools.burst(at.x, .9, at.y, "#e8f8ff", 8, { up: 5, speed: .8, size: .12, low: -.45 }); }
    },
    // Colours of this part of the sea, mixed into the light of this hour.
    tint(now, dt) {
      if (!S?.sea) { shared.haze.value.w = 0; scene.fog = null; return; }
      const z = zoneNow(S), night = !S.day, kind = night ? S.sea.night : "", foggy = Math.max(z.fog || 0, NIGHTS[kind]?.fog || 0) * (S.sea.parts.fogLamp && z.fog && !NIGHTS[kind]?.fog ? .62 : 1), bright = Math.max(.12, Math.min(1, now.power / 3.1)) * (night ? .55 : 1);
      now.deep.lerp(A.set(z.water[0]).multiplyScalar(bright), z === ZONES.tropic ? 0 : .8); now.shallow.lerp(A.set(z.water[1]).multiplyScalar(bright), z === ZONES.tropic ? 0 : .8);
      if (z !== ZONES.tropic) { now.low.lerp(A.set(z.color).multiplyScalar(bright), .55); now.top.lerp(A.set(z.color).multiplyScalar(bright * .4), .35); now.sun.lerp(A.set(z.color), .18); }
      if (z.dark) { now.power *= .62; now.hemi *= .8; now.lamp = Math.max(now.lamp, .8); }
      if (kind === "green") { now.sun.lerp(A.set("#8dff9a"), .6); now.sky.lerp(A.set("#3f8a4a"), .5); now.low.lerp(A.set("#1f5a34"), .6); }
      if (kind === "storm" || S.sea.sky === "rain" && !night) { now.power *= .6; now.low.lerp(A.set("#59646c").multiplyScalar(bright), .55); now.top.lerp(A.set("#38434e").multiplyScalar(bright), .7); }
      if (flash > .5) now.hemi *= 3.2;
      glow += (foggy - glow) * Math.min(1, dt * .8);
      shared.haze.value.set(now.low.r, now.low.g, now.low.b, glow);
      if (glow > .02) { scene.fog ||= new T.Fog("#fff", 1, 100); scene.fog.color.copy(now.low); scene.fog.near = tools.far() * mix(1.2, .92, glow); scene.fog.far = tools.far() * mix(3.4, 1.65, glow); } else scene.fog = null;
    },
    // Rain, snow and ash, darkness around you, and names above people. Drawn on the flat layer over the 3D picture.
    overlay(paint, w, h, dt, project, me, scale, mark) {
      if (!S?.sea) return; const s = S.sea, z = zoneNow(S), night = !S.day, [px, py] = project(me.x, me.y, .6);
      const dim = z.dark ? .82 : 0, cover = Math.max(dim, glow * .8); if (cover > .05) { const c = z.dark ? "4,3,14" : `${Math.round(Math.min(1, shared.haze.value.x ** .45) * 235)},${Math.round(Math.min(1, shared.haze.value.y ** .45) * 235)},${Math.round(Math.min(1, shared.haze.value.z ** .45) * 235)}`, r = Math.hypot(w, h) * .62, g = paint.createRadialGradient(px, py, r * (s.parts.fogLamp || z.dark ? .34 : .24), px, py, r); g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(1, `rgba(${c},${cover})`); paint.fillStyle = g; paint.fillRect(0, 0, w, h); }
      const rain = night ? s.night === "storm" : s.sky === "rain", kind = rain ? "rain" : z.snow ? "snow" : z.ash ? "ash" : s.zone === "marsh" ? "spore" : "";
      if (kind) {
        const speed = { rain: 1.9, snow: .16, ash: .12, spore: -.05 }[kind], n = kind === "rain" ? drops.length : 70; paint.strokeStyle = "#cfe6f260"; paint.lineWidth = 1.4 * scale; paint.beginPath();
        for (let i = 0; i < n; i++) { const d = drops[i]; d.y += speed * d.v * dt; d.x += (kind === "rain" ? .25 : Math.sin(d.y * 9 + i) * .05) * dt; if (d.y > 1.05) d.y = -.05; if (d.y < -.05) d.y = 1.05; if (d.x > 1) d.x -= 1; if (d.x < 0) d.x += 1; const x = d.x * w, y = d.y * h; if (kind === "rain") { paint.moveTo(x, y); paint.lineTo(x + 5 * d.v, y + 26 * d.v * scale); } else { paint.fillStyle = kind === "snow" ? "#ffffffc0" : kind === "ash" ? i % 4 ? "#6a5a55b0" : "#ff9a4ac0" : "#c8f07a90"; paint.fillRect(x, y, 3.4 * d.v * scale, 3.4 * d.v * scale); } }
        if (kind === "rain") paint.stroke();
      }
      if (flash > 0) { paint.fillStyle = `rgba(235,242,255,${flash * .35})`; paint.fillRect(0, 0, w, h); }
      for (const { p, things } of places.values()) for (const { t } of things.values()) if (t.t === "npc" || t.t === "board") {
        const { x, y } = toLocal(S, p.x + t.x, p.y + t.y), d = Math.hypot(x - me.x, y - me.y); if (d > 13) continue;
        const [sx, sy] = project(x, y, 1.95), sign = t.t === "board" ? s.bounty && !s.bounty.paid && s.bounty.have >= s.bounty.n ? "?" : "" : questSign(t); if (d < 6) mark(sx, sy, t.name, "#ffffff", 13); if (sign) mark(sx, sy - 20 * scale + Math.sin(performance.now() / 250) * 3, sign, "#ffd23d", 26);
      }
    },
  };
  function questSign(t) { const s = S.sea; let sign = ""; for (const id of t.quests || []) { if (!s.quests[id]) sign ||= "!"; else if (s.quests[id] === 1 && goalOf(S, id).done) return "?"; } return sign; }
}
const A = new T.Color();
