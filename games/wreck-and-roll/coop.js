// Two players on one raft. The host runs the game; the guest sends what they do and gets back what happened.
import * as Sim from "./sim.js";
import * as Sea from "./campaign.js";
import { MONSTERS, VARIANTS } from "./data.js";

const TYPES = Object.keys(MONSTERS), KINDS = Object.keys(VARIANTS);
const r2 = (v) => Math.round(v * 100) / 100, r3 = (v) => Math.round(v * 1000) / 1000;
const FLAGS = ["stun", "stone", "ice", "bubble", "slow", "burnFor", "rush", "bite", "slip", "hit"];
const TEAM = ["items", "gear", "made", "goal", "night", "day", "long", "lvl", "over", "kills", "bps", "learned", "cheat"];
const OWN = ["bar", "sel", "back", "wear", "taken", "choices", "owed", "stats", "down", "away", "ready", "kills"];
const MOVING = ["x", "y", "fx", "fy", "walk", "swim", "hp", "breath", "hurt", "hidden", "shield", "lucky", "slip", "swing", "hand", "steer", "fish", "fallen"];
const SHIP = ["x", "y", "vx", "vy", "turn"], LOCAL = [...SHIP, "drift", "tick", "bolt", "told", "merchant"]; // the ship and the merchant move all the time, so they travel with the positions

/* ---------- The computer that runs the game ---------- */
export function createHost(net) {
  let sent, blocks, guest, pushes, count, heavy, wait = 0, tick = 0;
  const reset = () => { sent = {}; blocks = new Map(); guest = { at: null, attack: false, x: 0, y: 0 }; pushes = []; count = 0; heavy = 0; };
  reset();
  function difference(S) { // only what changed since the last time
    const now = { xp: S.xp, seen: [...S.seen], floor: [...S.floor.keys()] }, out = {};
    for (const k of TEAM) now[k] = S[k];
    if (heavy++ % 15 === 0) now.tally = S.tally; // changes all the time, and only matters now and then
    if (S.sea) for (const k in S.sea) if (!LOCAL.includes(k)) now[`sea.${k}`] = k === "event" && S.sea.event ? { ...S.sea.event, x: r2(S.sea.event.x), y: r2(S.sea.event.y) } : S.sea[k];
    S.players.forEach((p, i) => { now[`p${i}`] = Object.fromEntries(OWN.map((k) => [k, p[k]])); now[`b${i}`] = Object.fromEntries(Object.entries(p.buffs).map(([k, b]) => [k, { ...b, left: Math.ceil(b.left) }])); });
    let any = false;
    for (const k in now) { const text = JSON.stringify(now[k]); if (sent[k] !== text) { sent[k] = text; out[k] = now[k]; any = true; } }
    const changed = [], gone = [], here = new Set();
    for (const b of S.blocks.values()) { const slim = [b.id, b.type, b.x, b.y, b.lvl, r2(b.hp), b.max, b.crop, b.by, b.rot], text = JSON.stringify(slim); here.add(b.id); if (blocks.get(b.id) !== text) { blocks.set(b.id, text); changed.push(slim); } }
    for (const id of blocks.keys()) if (!here.has(id)) { blocks.delete(id); gone.push(id); }
    if (changed.length) { out.set = changed; any = true; }
    if (gone.length) { out.gone = gone; any = true; }
    return any ? out : null;
  }
  return {
    start(S, crew, more) { reset(); net.send({ k: "start", state: Sim.pack(S), crew, ...more }); difference(S); },
    message(S, m) {
      if (m.k === "i" && [m.x, m.y, m.fx, m.fy, m.w].every(Number.isFinite)) {
        pushes = pushes.filter((p) => p.n > m.n); // pushes the guest has not felt yet
        const two = (v) => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite) ? { x: v[0], y: v[1] } : null, s = two(m.s) || { x: 0, y: 0 };
        guest = { attack: !!m.a, aim: two(m.aim), x: s.x, y: s.y, at: { x: m.x + pushes.reduce((s, p) => s + p.dx, 0), y: m.y + pushes.reduce((s, p) => s + p.dy, 0), fx: m.fx, fy: m.fy, walk: m.w } };
      }
      if (m.k === "a" && typeof m.name === "string" && Array.isArray(m.args) && m.args.length < 5) Sim.act(S, S.players[1], m.name, ...m.args);
    },
    input: () => ({ x: guest.x, y: guest.y, attack: guest.attack, ...(guest.aim && { aim: guest.aim }), ...(guest.at && { at: guest.at }) }),
    idle() { guest.attack = false; },
    // After every step: did something else than walking move the guest?
    moved(S) {
      const p = S.players[1], a = guest.at; if (!a) return;
      const dx = p.x - a.x, dy = p.y - a.y;
      if (Math.abs(dx) + Math.abs(dy) < 1e-4) return;
      a.x = p.x; a.y = p.y; pushes.push({ n: ++count, dx, dy }); net.send({ k: "push", n: count, dx, dy });
    },
    send(S, events, dt) {
      const list = events.filter((e) => e.type !== "no" || e.who === 1);
      if (list.length) net.send({ k: "e", t: r3(S.time), e: list });
      if ((wait -= dt) > 0) return;
      wait = Math.max(0, wait + .05);
      if (tick++ % 2 === 0 || list.length) { const c = difference(S); if (c) net.send({ k: "c", ...c }); }
      net.quick({
        k: "s", t: r3(S.time), l: r2(S.left), ...(S.sea && { w: [...SHIP.map((k) => r3(S.sea[k])), ...["x", "y", "tx", "ty"].map((k) => r2(S.sea.merchant[k]))] }),
        p: S.players.map((p) => MOVING.map((k) => typeof p[k] === "number" ? r3(p[k]) : +!!p[k])),
        m: S.mobs.map((m) => [m.id, TYPES.indexOf(m.type), KINDS.indexOf(m.variant), r2(m.x), r2(m.y), r2(m.z), r2(m.hp), m.max, r2(m.angle), FLAGS.reduce((s, f, i) => s | (m[f] > 0) << i, 0)]),
        o: S.loot.map((l) => [l.id, l.item, l.n, r2(l.x), r2(l.y), r2(l.z), l.life > 1e6 ? 999 : r2(l.life)]),
        h: S.shots.map((s) => [s.id, s.kind, r2(s.x), r2(s.y), r2(s.vx), r2(s.vy), r2(s.life), s.lob ? 1 : 0, s.wait > 0 ? 1 : 0]),
      });
    },
  };
}

/* ---------- The other computer ---------- */
const BEHIND = .1; // everything except yourself is shown a tenth of a second late, so it moves smoothly
export function createGuest(net) {
  let S = null, shots = [], events = [], at = 0, felt = 0, wait = 0, chart = 0, mobs = new Map(), loot = new Map();
  const blend = (a, b, t) => a + (b - a) * t;
  const spin = (a, b, t) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * t; };
  function change(m) {
    for (const k of TEAM) if (k in m) S[k] = m[k];
    if ("xp" in m) S.xp = m.xp; if (m.tally) S.tally = m.tally;
    if (S.sea) { let sea = false; for (const k in m) if (k.startsWith("sea.")) { S.sea[k.slice(4)] = m[k]; sea = true; } if (sea) Sea.look(S); }
    if (m.seen) S.seen = new Set(m.seen);
    if (m.floor) S.floor = new Map(m.floor.map((k) => [k, 1]));
    S.players.forEach((p, i) => { if (m[`p${i}`]) Object.assign(p, m[`p${i}`]); if (m[`b${i}`]) p.buffs = m[`b${i}`]; });
    for (const id of m.gone || []) for (const [k, b] of S.blocks) if (b.id === id) S.blocks.delete(k);
    for (const [id, type, x, y, lvl, hp, max, crop, by, rot] of m.set || []) { const k = Sim.key(x, y), old = S.blocks.get(k); if (old?.id !== id) for (const [was, b] of S.blocks) if (b.id === id) S.blocks.delete(was); /* it was moved */ if (old?.id === id) Object.assign(old, { shake: hp < old.hp ? .2 : 0, lvl, hp, max, crop, rot }); else S.blocks.set(k, { id, type, x, y, lvl, hp, max, crop, by, rot, cd: 0 }); }
  }
  function show(a, b, t, dt) {
    S.left = b.l; S.time = blend(a.t, b.t, t);
    if (b.w) {
      const w = (i) => Math.abs(b.w[i] - a.w[i]) < 20 ? blend(a.w[i], b.w[i], t) : b.w[i], s = S.sea; s.x = w(0); s.y = w(1); s.vx = w(2); s.vy = w(3); s.turn = b.w[4]; Object.assign(s.merchant, { x: w(5), y: w(6), tx: b.w[7], ty: b.w[8] });
      if ((chart -= dt) <= 0) { chart = .4; Sea.look(S); }
    }
    S.players.forEach((p, i) => {
      const from = a.p[i], to = b.p[i];
      MOVING.forEach((k, n) => {
        if (i === 1 && ["x", "y", "fx", "fy", "walk", "swim", "swing", "hand"].includes(k) && !p.down) return; // you move yourself
        p[k] = k === "swim" ? !!to[n] : ["x", "y"].includes(k) && Math.abs(to[n] - from[n]) < 2 || k === "walk" && to[n] > from[n] ? blend(from[n], to[n], t) : to[n];
      });
    });
    const before = new Map(a.m.map((m) => [m[0], m])), alive = new Map();
    S.mobs = b.m.map((n) => {
      const o = before.get(n[0]) || n, m = mobs.get(n[0]) || { id: n[0], type: TYPES[n[1]], variant: KINDS[n[2]], size: MONSTERS[TYPES[n[1]]].size * VARIANTS[KINDS[n[2]]].size, name: `${VARIANTS[KINDS[n[2]]].name} ${MONSTERS[TYPES[n[1]]].name}`.trim(), t: n[0], angle: n[8], vx: 0, vy: 0 };
      m.x = blend(o[3], n[3], t); m.y = blend(o[4], n[4], t); m.z = blend(o[5], n[5], t); m.hp = n[6]; m.max = n[7]; m.angle = spin(o[8], n[8], t); m.t += dt;
      FLAGS.forEach((f, i) => { const on = n[9] >> i & 1; m[f] = f === "bite" ? on ? m.bite > 0 ? Math.max(.01, m.bite - dt) : .25 : 0 : on ? .1 : 0; });
      alive.set(m.id, m); return m;
    });
    mobs = alive;
    const laid = new Map(a.o.map((l) => [l[0], l])), lying = new Map();
    S.loot = b.o.map((n) => { const o = laid.get(n[0]) || n, l = loot.get(n[0]) || { id: n[0], item: n[1], n: n[2], vx: 0, vy: 0, vz: 0 }; l.x = blend(o[3], n[3], t); l.y = blend(o[4], n[4], t); l.z = blend(o[5], n[5], t); l.life = n[6]; lying.set(l.id, l); return l; });
    loot = lying;
    const late = b.t - S.time;
    S.shots = b.h.map(([id, kind, x, y, vx, vy, life, lob, w]) => ({ id, kind, x: x - vx * late, y: y - vy * late, vx, vy, life: life + late, lob, wait: w }));
    for (const x of S.blocks.values()) { x.shake = Math.max(0, (x.shake || 0) - dt); x.cd -= dt; }
  }
  return {
    get S() { return S; },
    message(m) {
      if (m.k === "start") { S = Sim.unpack(m.state); shots = []; events = []; felt = 0; mobs = new Map(); loot = new Map(); return; }
      if (!S) return;
      if (m.k === "s") { shots.push(m); m.at = performance.now(); if (shots.length > 12) shots.shift(); }
      if (m.k === "e") events.push(m);
      if (m.k === "c") change(m);
      if (m.k === "push") { felt = m.n; const p = S.players[1]; p.x += m.dx; p.y += m.dy; }
    },
    frame(input, dt, paused) {
      const last = shots.at(-1), p = S.players[1];
      const still = paused || S.over || S.players.some((q) => q.choices && !q.away);
      if (!still && !p.down) {
        p.cd -= dt; p.swing -= dt;
        const wet = p.swim; Sim.movePlayer(S, p, input, dt); if (wet !== p.swim) p.stroke = .3;
        if (input.attack && p.cd <= 0 && !p.steer) Sim.swing(S, p, input.aim);
      }
      if ((wait -= dt) <= 0) { wait = Math.max(0, wait + 1 / 30); net.quick({ k: "i", x: r3(p.x), y: r3(p.y), fx: r3(p.fx), fy: r3(p.fy), w: r2(p.walk), a: input.attack && !still ? 1 : 0, n: felt, ...(input.aim && { aim: [r2(input.aim.x), r2(input.aim.y)] }), ...(p.steer && !still && { s: [r2(input.x), r2(input.y)] }) }); }
      if (!last) return;
      const goal = Math.min(last.t, last.t + (performance.now() - last.at) / 1000 - BEHIND);
      at += still ? 0 : dt; at = Math.abs(goal - at) > .4 ? goal : at + (goal - at) * Math.min(1, dt * 6);
      while (shots.length > 2 && shots[1].t <= at) shots.shift();
      const [a, b = a] = shots;
      show(a, b, b.t > a.t ? Math.max(0, Math.min(1, (at - a.t) / (b.t - a.t))) : 1, still ? 0 : dt);
      while (events.length && (events[0].t <= at + .02 || still)) for (const e of events.shift().e) if (!(e.type === "swing" && e.who === 1)) S.events.push(e);
    },
    // The host is gone for good: go on alone with what this computer knows.
    takeOver() {
      const old = S.mobs; S.mobs = []; S.shots = [];
      if (S.sea) { S.sea.fight = null; S.sea.vx = S.sea.vy = 0; if (S.day) old.length = 0; } // guards come back by themselves
      for (const m of old) { const n = Sim.spawnMonster(S, m.type, m.variant, m.x, m.y); n.hp = Math.min(n.hp, m.hp); }
      for (const l of S.loot) if (l.life >= 999) l.life = 1e9;
      const seed = Math.floor(Math.random() * 2 ** 31); for (const k in S.dice) S.dice[k] = seed + k.length | 0;
      S.nextId = Math.max(S.nextId, ...S.mobs.map((m) => m.id), ...S.loot.map((l) => l.id), ...[...S.blocks.values()].map((b) => b.id)) + 1; S.spawn = 1;
      Sim.setAway(S, 0, true);
      return S;
    },
  };
}
