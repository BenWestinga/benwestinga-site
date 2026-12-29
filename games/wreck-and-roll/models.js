// Every texture and 3D model is made here with code, so there are no image files to load.
import * as T from "../../assets/vendor/three.min.js";
import { ITEMS, MATERIALS, BLOCKS, GEAR, MONSTERS, VARIANTS, CROPS } from "./data.js";

const TAU = Math.PI * 2;
export function shade(hex, f) { // f < 0 darker, f > 0 lighter
  const n = parseInt(hex.slice(1), 16), to = f < 0 ? 0 : 255, a = Math.abs(f);
  return `#${[n >> 16, n >> 8 & 255, n & 255].map((c) => Math.round(c + (to - c) * a).toString(16).padStart(2, "0")).join("")}`;
}

/* ---------- Textures ---------- */

const SIZE = 256;
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function noise(u, v, fx, fy, s) { // repeats every 1 in u and v
  const x = u * fx, y = v * fy, xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi;
  const sx = a * a * (3 - 2 * a), sy = b * b * (3 - 2 * b), w = (n, m) => ((n % m) + m) % m;
  const p = (i, j) => hash(w(xi + i, fx), w(yi + j, fy), s);
  return (p(0, 0) * (1 - sx) + p(1, 0) * sx) * (1 - sy) + (p(0, 1) * (1 - sx) + p(1, 1) * sx) * sy;
}
function fbm(u, v, fx, fy, s, oct = 4) {
  let sum = 0, amp = .5, total = 0;
  for (let i = 0; i < oct; i++) { sum += noise(u, v, fx << i, fy << i, s + i) * amp; total += amp; amp /= 2; }
  return sum / total;
}
const ridge = (n, p) => (1 - Math.abs(n * 2 - 1)) ** p;
function cells(u, v, f, s) { // distance to the nearest random dot
  const x = u * f, y = v * f, xi = Math.floor(x), yi = Math.floor(y); let best = 9;
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
    const cx = ((xi + i) % f + f) % f, cy = ((yi + j) % f + f) % f;
    best = Math.min(best, Math.hypot(xi + i + hash(cx, cy, s) - x, yi + j + hash(cx, cy, s + 9) - y));
  }
  return Math.min(1, best);
}
// Each returns a height between 0 and 1.
const HEIGHT = {
  wood(u, v) {
    const warp = fbm(u, v, 3, 1, 3, 3), grain = fbm(u, v, 40, 3, 5, 3);
    const ring = .5 + .5 * Math.sin((u * 7 + warp * 2.2) * TAU);
    return .25 + .3 * ring + .45 * grain - .35 * ridge(fbm(u, v, 9, 1, 8, 2), 14);
  },
  weave(u, v) { const a = Math.floor(u * 8), b = Math.floor(v * 8), over = (a + b) % 2, x = over ? v * 8 % 1 : u * 8 % 1; return .2 + .6 * Math.sin(x * Math.PI) + .25 * noise(u, v, over ? 64 : 12, over ? 12 : 64, 4); },
  sand: (u, v) => .25 + .35 * fbm(u, v, 5, 5, 2) + .4 * noise(u, v, 110, 110, 3) - .2 * ridge(fbm(u, v, 1, 7, 6, 2), 8),
  stone: (u, v) => .15 + .8 * fbm(u, v, 5, 5, 11, 6) + .1 * noise(u, v, 90, 90, 1) - .5 * ridge(fbm(u, v, 3, 3, 21, 4), 22),
  bone: (u, v) => .55 + .35 * fbm(u, v, 3, 12, 31) - .5 * Math.max(0, .3 - cells(u, v, 11, 5)),
  shell: (u, v) => .35 + .3 * (.5 + .5 * Math.sin((v * 12 + fbm(u, v, 3, 3, 4) * 1.5) * TAU)) + .3 * fbm(u, v, 4, 4, 6),
  metal: (u, v) => .5 + .22 * (noise(u, v, 4, 128, 7) - .5) + .25 * (fbm(u, v, 4, 4, 9) - .5) - .3 * ridge(noise(u, v, 7, 5, 13), 60),
  coral: (u, v) => 1 - cells(u, v, 9, 3) * .9 + .15 * fbm(u, v, 20, 20, 2) - .15,
  scales(u, v) {
    let h = 0; const y = v * 8;
    for (let r = Math.floor(y) - 1; r <= Math.floor(y) + 1; r++) { const x = u * 8 + (((r % 2) + 2) % 2) * .5, dx = x - Math.floor(x) - .5, dy = y - r; const q = Math.hypot(dx * 1.7, dy * .8); if (dy >= 0 && q < 1) h = Math.max(h, .3 + .7 * (1 - q) * .8 + dy * .2); }
    return Math.min(1, h);
  },
  ice: (u, v) => .5 + .3 * fbm(u, v, 3, 3, 41) + .5 * ridge(fbm(u, v, 3, 3, 47, 3), 20),
  marble: (u, v) => .85 - .7 * ridge(fbm(u + .15 * noise(u, v, 3, 3, 2), v, 3, 3, 51, 5), 13) + .06 * noise(u, v, 40, 40, 3),
};
const CONTRAST = { wood: .75, weave: .8, sand: .4, stone: .8, bone: .4, shell: .4, metal: .3, coral: .8, scales: .9, ice: .7, marble: .8 };
const heights = {};
function heightOf(kind) {
  if (!heights[kind]) {
    const h = heights[kind] = new Float32Array(SIZE * SIZE);
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) h[y * SIZE + x] = Math.max(0, Math.min(1, HEIGHT[kind](x / SIZE, y / SIZE)));
  }
  return heights[kind];
}
function toTexture(paint, color) {
  const c = document.createElement("canvas"); c.width = c.height = SIZE;
  const ctx = c.getContext("2d"), img = ctx.createImageData(SIZE, SIZE);
  for (let i = 0; i < SIZE * SIZE; i++) { paint(img.data, i * 4, i); img.data[i * 4 + 3] = 255; }
  ctx.putImageData(img, 0, 0);
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
  if (color) t.colorSpace = T.SRGBColorSpace;
  return t;
}
const bumps = {};
const bump = (kind) => bumps[kind] ||= toTexture((d, o, i) => { d[o] = d[o + 1] = d[o + 2] = heightOf(kind)[i] * 255; });
function colorTexture(kind, hex, dirt = 0) {
  const n = parseInt(hex.slice(1), 16), rgb = [n >> 16, n >> 8 & 255, n & 255], h = heightOf(kind), k = CONTRAST[kind];
  return toTexture((d, o, i) => {
    const u = i % SIZE / SIZE, v = Math.floor(i / SIZE) / SIZE;
    const f = 1 + (h[i] - .55) * k, spot = dirt ? Math.max(0, fbm(u, v, 4, 4, 77, 3) - .5) * dirt : 0;
    for (let c = 0; c < 3; c++) d[o + c] = Math.min(255, rgb[c] * f * (1 - spot) + [60, 70, 66][c] * spot);
  }, true);
}

/* ---------- Materials ---------- */

const materials = {};
export function materialOf(id) {
  return materials[id] ||= (() => {
    const m = MATERIALS[id] || { tex: "wood", metal: 0, rough: .85, color: "#8a6038" };
    const glow = { crystal: .35, star: .3, amber: .12, abyss: .1 }[id] || 0;
    return new T.MeshStandardMaterial({
      map: colorTexture(m.tex, m.color, { copper: .8, bronze: .5, iron: .5, wood: .4 }[id] || 0), bumpMap: bump(m.tex), bumpScale: m.metal > .5 ? .8 : 2.5,
      metalness: m.metal, roughness: m.rough, emissive: glow ? m.color : "#000000", emissiveIntensity: glow,
    });
  })();
}
let shared;
export function basics() {
  return shared ||= {
    matte: new T.MeshStandardMaterial({ vertexColors: true, roughness: .82, map: colorTexture("sand", "#e8e8e8"), bumpMap: bump("sand"), bumpScale: .6 }),
    metal: new T.MeshStandardMaterial({ vertexColors: true, roughness: .36, metalness: .85, map: colorTexture("metal", "#f4f4f4"), bumpMap: bump("metal"), bumpScale: .5 }),
    wet: new T.MeshStandardMaterial({ vertexColors: true, roughness: .28, metalness: .05, map: colorTexture("sand", "#ececec"), bumpMap: bump("stone"), bumpScale: .9 }),
    glow: new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    flash: new T.MeshBasicMaterial({ color: "#ffffff" }),
    raft: new T.MeshStandardMaterial({ map: colorTexture("wood", "#8d7358", .9), bumpMap: bump("wood"), bumpScale: 3, roughness: .92, vertexColors: true }),
    good: new T.MeshBasicMaterial({ color: "#7dff9b", transparent: true, opacity: .5, depthWrite: false }),
    bad: new T.MeshBasicMaterial({ color: "#ff3b3b", transparent: true, opacity: .5, depthWrite: false }),
  };
}

/* ---------- Geometry helpers ---------- */

function roundBox(w, h, d, r = Math.min(w, h, d) * .12) {
  r = Math.min(r, Math.min(w, h, d) * .49);
  const g = new T.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, half = [w / 2, h / 2, d / 2];
  for (let i = 0; i < p.count; i++) {
    const c = [p.getX(i), p.getY(i), p.getZ(i)].map((v, a) => Math.abs(v) > half[a] * .9 ? v : Math.sign(v) * (half[a] - r));
    const inner = c.map((v, a) => Math.max(-half[a] + r, Math.min(half[a] - r, v))), dir = c.map((v, a) => v - inner[a]), len = Math.hypot(...dir) || 1;
    p.setXYZ(i, ...inner.map((v, a) => v + dir[a] / len * r));
    n.setXYZ(i, ...dir.map((v) => v / len));
  }
  return g;
}
const SHAPES = {
  box: ([w, h, d, r]) => roundBox(w, h, d, r),
  ball: ([x, y = x, z = x]) => new T.SphereGeometry(1, 16, 12).scale(x, y, z),
  dome: ([x, y = x, z = x]) => new T.SphereGeometry(1, 16, 8, 0, TAU, 0, Math.PI / 2).scale(x, y, z),
  cyl: ([top, bottom, h, sides = 14]) => new T.CylinderGeometry(top, bottom, h, sides),
  cone: ([r, h, sides = 10]) => new T.ConeGeometry(r, h, sides),
  cap: ([r, len]) => new T.CapsuleGeometry(r, len, 4, 10),
  ring: ([r, tube]) => new T.TorusGeometry(r, tube, 6, 18),
};
const helper = new T.Object3D();
const tint = new T.Color();
// part: [shape, size, position, rotation, color, surface]
function mergeParts(parts, uvScale = 1) {
  const pos = [], nor = [], col = [], uv = [];
  for (const [kind, size, at = [0, 0, 0], rot = [0, 0, 0], color = "#ffffff"] of parts) {
    let g = SHAPES[kind](size);
    helper.position.set(...at); helper.rotation.set(...rot); helper.updateMatrix();
    g.applyMatrix4(helper.matrix);
    if (g.index) g = g.toNonIndexed();
    tint.set(color);
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i));
      pos.push(x, y, z); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(tint.r, tint.g, tint.b);
      if (b >= a && b >= c) uv.push(x * uvScale + .5, z * uvScale + .5); else if (a > c) uv.push(z * uvScale + .5, y * uvScale); else uv.push(x * uvScale + .5, y * uvScale);
    }
    g.dispose();
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("normal", new T.BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute("color", new T.BufferAttribute(new Float32Array(col), 3));
  g.setAttribute("uv", new T.BufferAttribute(new Float32Array(uv), 2));
  return g;
}
function mesh(geometry, material) {
  const m = new T.Mesh(geometry, material);
  m.castShadow = m.receiveShadow = material !== basics().glow;
  return m;
}
const sculptCache = new Map();
// Turns a list of coloured parts into as few meshes as possible. "cacheKey" shares the geometry.
function sculpt(cacheKey, parts) {
  if (!sculptCache.has(cacheKey)) {
    const by = {};
    for (const p of parts()) (by[p[5] || "matte"] ||= []).push(p);
    sculptCache.set(cacheKey, Object.entries(by).map(([surface, list]) => [surface, mergeParts(list, 1.5)]));
  }
  const group = new T.Group();
  for (const [surface, g] of sculptCache.get(cacheKey)) group.add(mesh(g, basics()[surface]));
  return group;
}

/* ---------- Building blocks ---------- */

const IRON = "#4a4d52", GOLD = "#e0ab35", WOOD = "#7a5535";
const four = (fn) => [0, 1, 2, 3].map((i) => fn(i * TAU / 4, i)).flat();
const around = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
const FORM_PARTS = {
  block: () => ({ main: [["box", [.97, .92, .97, .05], [0, .46, 0]]] }),
  bricks() {
    const main = [["box", [.9, .86, .9, .01], [0, .43, 0]]];
    for (let r = 0; r < 4; r++) for (const s of [-1, 1]) {
      const y = .115 + r * .23, alongX = r % 2;
      main.push(["box", alongX ? [.96, .2, .465, .03] : [.465, .2, .96, .03], alongX ? [0, y, s * .245] : [s * .245, y, 0]]);
    }
    return { main };
  },
  tiles() {
    const main = [["box", [.88, .86, .88, .01], [0, .43, 0]]];
    for (let x = -1; x < 2; x++) for (let y = 0; y < 3; y++) for (let z = -1; z < 2; z++) if (x || z || y === 2) main.push(["box", [.295, .285, .295, .035], [x * .325, .155 + y * .305, z * .325]]);
    return { main };
  },
  carved: () => ({ main: [["box", [.86, .92, .86, .03], [0, .46, 0]], ["box", [.98, .13, .98, .03], [0, .065, 0]], ["box", [.98, .13, .98, .03], [0, .86, 0]], ["box", [.5, .06, .5, .03], [0, .95, 0]],
    ...four((a) => [["box", [.3, .3, .1, .03], around(a, .43, .46), [0, a, Math.PI / 4]], ["box", [.1, .74, .1, .02], [Math.sin(a + TAU / 8) * .62, .46, Math.cos(a + TAU / 8) * .62]]])] }),
  pillar: () => ({ main: [["box", [.94, .14, .94, .03], [0, .07, 0]], ["cyl", [.33, .36, .72, 18], [0, .5, 0]], ["ring", [.35, .045], [0, .19, 0], [TAU / 4, 0, 0]], ["ring", [.34, .045], [0, .8, 0], [TAU / 4, 0, 0]], ["box", [.94, .14, .94, .03], [0, .9, 0]]] }),
  crate: () => ({ main: [["box", [.84, .84, .84, .01], [0, .46, 0]], ...four((a) => [["box", [.13, .92, .13, .02], [Math.sin(a + TAU / 8) * .59, .46, Math.cos(a + TAU / 8) * .59]],
    ["box", [.96, .12, .1, .02], around(a, .43, .06), [0, a, 0]], ["box", [.96, .12, .1, .02], around(a, .43, .86), [0, a, 0]], ["box", [1.02, .11, .06, .02], around(a, .44, .46), [0, a, .72]]])] }),
  fence: () => ({ main: [["box", [.18, .72, .18, .03], [0, .36, 0]], ["cone", [.13, .12, 4], [0, .78, 0], [0, TAU / 8, 0]], ...four((a) => [["box", [.09, .1, .5, .02], around(a, .25, .24), [0, a, 0]], ["box", [.09, .1, .5, .02], around(a, .25, .52), [0, a, 0]], ["box", [.1, .62, .08, .02], around(a, .34, .32), [0, a, 0]]])] }),
  gate: () => ({ main: [["box", [.15, 1.02, .24, .03], [-.42, .51, 0]], ["box", [.15, 1.02, .24, .03], [.42, .51, 0]], ["box", [1, .13, .26, .03], [0, 1.02, 0]], ...[-.24, 0, .24].map((x) => ["box", [.22, .84, .09, .02], [x, .46, 0]])],
    extra: [["box", [.7, .07, .13, .01], [0, .25, 0], [0, 0, 0], IRON, "metal"], ["box", [.7, .07, .13, .01], [0, .68, 0], [0, 0, 0], IRON, "metal"], ["ball", [.05], [.22, .46, .08], [0, 0, 0], GOLD, "metal"]] }),
  spikes() {
    const main = [["box", [.94, .07, .94, .02], [0, .035, 0]]];
    for (let x = -1; x < 2; x++) for (let z = -1; z < 2; z++) main.push(["cone", [.085, .4 + (x * z ? 0 : .08), 7], [x * .3, .25, z * .3], [z * .12, 0, -x * .12]]);
    return { main };
  },
  barricade: () => ({ main: [["box", [.9, .12, .14, .02], [0, .3, 0]], ...[-.3, .3].flatMap((x) => [["cyl", [.055, .075, 1.12, 8], [x, .42, 0], [.72, 0, 0]], ["cyl", [.055, .075, 1.12, 8], [x, .42, 0], [-.72, 0, 0]], ["cone", [.06, .2, 8], [x, .91, .43], [.72, 0, 0]], ["cone", [.06, .2, 8], [x, .91, -.43], [-.72, 0, 0]]])],
    extra: [-.3, .3].map((x) => ["ring", [.1, .035], [x, .42, 0], [0, TAU / 4, 0], "#b59a63"]) }),
  net: () => ({ main: [...four((a) => [["cyl", [.05, .05, .2, 8], [Math.sin(a + TAU / 8) * .62, .08, Math.cos(a + TAU / 8) * .62]]])], extra: [-.36, -.18, 0, .18, .36].flatMap((v) => [["cyl", [.018, .018, .92, 5], [v, .05, 0], [TAU / 4, 0, 0], "#c7b283"], ["cyl", [.018, .018, .92, 5], [0, .05, v], [0, 0, TAU / 4], "#c7b283"]]) }),
  planter: () => ({ main: four((a) => [["box", [.96, .42, .1, .03], around(a, .43, .21), [0, a, 0]]]), extra: [["box", [.8, .3, .8, .02], [0, .17, 0], [0, 0, 0], "#3d2a1c"], ...[-.24, 0, .24].map((x) => ["cap", [.06, .6], [x, .32, 0], [TAU / 4, 0, 0], "#4a3323"])] }),
  lantern: () => ({ main: [["box", [.4, .1, .4, .03], [0, .05, 0]], ["cyl", [.06, .08, .62, 8], [0, .38, 0]], ["box", [.36, .06, .36, .02], [0, .7, 0]], ["cone", [.29, .2, 4], [0, 1.12, 0], [0, TAU / 8, 0]], ...four((a) => [["box", [.04, .3, .04, .01], [Math.sin(a + TAU / 8) * .22, .87, Math.cos(a + TAU / 8) * .22]]])], extra: [["ball", [.12, .15, .12], [0, .87, 0], [0, 0, 0], "#ffd27a", "glow"]] }),
  reinforced: () => ({ main: [["box", [.93, .9, .93, .04], [0, .46, 0]]], extra: four((a) => [["box", [.17, .98, .17, .03], [Math.sin(a + TAU / 8) * .585, .49, Math.cos(a + TAU / 8) * .585], [0, 0, 0], IRON, "metal"], ["box", [.96, .11, .05, .02], around(a, .47, .47), [0, a, 0], IRON, "metal"], ["ball", [.045], around(a, .5, .47), [0, 0, 0], "#8a8f96", "metal"]]) }),
  bulwark: () => ({ main: [["box", [1, 1.02, 1, .05], [0, .51, 0]], ...four((a) => [["box", [.32, .24, .32, .04], [Math.sin(a + TAU / 8) * .47, 1.13, Math.cos(a + TAU / 8) * .47]]])], extra: [.24, .78].flatMap((y) => four((a) => [["box", [1.03, .12, .05, .02], around(a, .495, y), [0, a, 0], IRON, "metal"], ...[-.35, 0, .35].map((x) => ["ball", [.035], [Math.sin(a) * .525 + Math.cos(a) * x, y, Math.cos(a) * .525 - Math.sin(a) * x], [0, 0, 0], GOLD, "metal"])])) }),
  launcher: () => ({ main: [["box", [.7, .16, .7, .04], [0, .08, 0]], ["cyl", [.16, .24, .42, 10], [0, .36, 0]]],
    head: [["box", [.16, .14, .95, .03], [0, 0, .05]], ["box", [.95, .09, .1, .03], [0, .02, .34]]], headExtra: [["cyl", [.012, .012, .62, 5], [-.24, .03, .12], [TAU / 4, 0, .72], "#e8dfc8"], ["cyl", [.012, .012, .62, 5], [.24, .03, .12], [TAU / 4, 0, -.72], "#e8dfc8"], ["cyl", [.025, .025, .7, 6], [0, .1, .16], [TAU / 4, 0, 0], WOOD], ["cone", [.05, .14, 6], [0, .1, .57], [TAU / 4, 0, 0], "#aeb4ba", "metal"]] }),
  cannon: () => ({ main: [["box", [.8, .2, .8, .04], [0, .1, 0]], ["box", [.14, .4, .5, .03], [-.27, .38, 0]], ["box", [.14, .4, .5, .03], [.27, .38, 0]]],
    head: [["cyl", [.17, .23, .9, 16], [0, .02, .16], [TAU / 4, 0, 0]], ["ball", [.23], [0, .02, -.28]], ["ring", [.18, .04], [0, .02, .6]], ["ring", [.21, .035], [0, .02, .1]]], headExtra: [["cyl", [.12, .12, .02, 14], [0, .02, .615], [TAU / 4, 0, 0], "#0c0c0e"]] }),
  decoy: () => ({ main: [["box", [.5, .08, .5, .02], [0, .04, 0]], ["cyl", [.05, .06, .95, 8], [0, .5, 0]], ["cyl", [.045, .045, .9, 8], [0, .72, 0], [0, 0, TAU / 4]]], extra: [["cyl", [.17, .27, .5, 10], [0, .58, 0], [0, 0, 0], "#8d3b32"], ["ball", [.17, .19, .17], [0, 1, 0], [0, 0, 0], "#d8c08c"], ["cyl", [.3, .3, .03, 14], [0, 1.1, 0], [0, 0, 0], "#5a4327"], ["cyl", [.14, .17, .16, 12], [0, 1.18, 0], [0, 0, 0], "#5a4327"], ["ball", [.025], [-.06, 1.02, .16], [0, 0, 0], "#1c1613"], ["ball", [.025], [.06, 1.02, .16], [0, 0, 0], "#1c1613"], ["box", [.12, .02, .02], [0, .94, .165], [0, 0, 0], "#1c1613"]] }),
  mender: () => ({ main: [["box", [.7, .14, .7, .04], [0, .07, 0]], ["cyl", [.14, .22, .5, 10], [0, .38, 0]], ["ring", [.24, .05], [0, .66, 0], [TAU / 4, 0, 0]]], head: [["box", [.09, .46, .09, .02], [0, .28, 0]], ["box", [.3, .14, .14, .03], [0, .52, 0]]], extra: [["ball", [.13], [0, .66, 0], [0, 0, 0], "#7dffb0", "glow"]] }),
};
const STATION_PARTS = {
  table: () => [["box", [.96, .11, .92, .03], [0, .66, 0], [0, 0, 0], "#96683f"], ["box", [.86, .1, .82, .02], [0, .57, 0], [0, 0, 0], "#6b4629"], ...four((a) => [["box", [.13, .56, .13, .02], [Math.sin(a + TAU / 8) * .52, .28, Math.cos(a + TAU / 8) * .52], [0, 0, 0], "#6b4629"]]), ["box", [.8, .06, .7, .02], [0, .16, 0], [0, 0, 0], "#7a5535"],
    ["box", [.44, .015, .36], [-.18, .722, .12], [0, .15, 0], "#d8c79c"], ["cyl", [.022, .026, .36, 7], [.24, .74, .16], [TAU / 4, 0, .5], "#a87843"], ["box", [.18, .08, .08, .02], [.33, .755, .3], [0, .5, 0], "#7d8288", "metal"], ["box", [.44, .015, .12, .005], [-.05, .725, -.27], [0, -.2, 0], "#aeb4ba", "metal"], ["box", [.14, .05, .13, .02], [-.32, .74, -.23], [0, -.2, 0], "#5a3a20"], ["cyl", [.07, .06, .13, 10], [.34, .78, -.26], [0, 0, 0], "#6f4a2c"], ["cyl", [.012, .012, .2, 5], [.33, .88, -.26], [.2, 0, .1], "#c9a26a"]],
  campfire: () => [...Array.from({ length: 9 }, (_, i) => ["ball", [.12, .09, .1], [Math.sin(i * TAU / 9) * .37, .06, Math.cos(i * TAU / 9) * .37], [0, i, 0], shade("#77777a", (i % 3 - 1) * .15)]), ["cyl", [.28, .3, .04, 14], [0, .03, 0], [0, 0, 0], "#26201d"], ...[0, 1, 2, 3].map((i) => ["cyl", [.05, .065, .56, 8], [Math.sin(i * 1.57) * .1, .17, Math.cos(i * 1.57) * .1], [1, i * 1.57, 0, "YXZ"].slice(0, 3), i % 2 ? "#5a3d26" : "#3b2a1e"]), ["ball", [.14, .05, .14], [0, .07, 0], [0, 0, 0], "#ff7a1e", "glow"]],
  furnace: () => [["box", [.92, .74, .88, .09], [0, .37, 0], [0, 0, 0], "#77716d"], ["box", [.98, .12, .94, .04], [0, .06, 0], [0, 0, 0], "#5d5855"], ["box", [.8, .14, .76, .05], [0, .79, 0], [0, 0, 0], "#6a6461"], ["cyl", [.15, .18, .42, 10], [.16, 1.02, -.16], [0, 0, 0], "#5d5855"], ["cyl", [.12, .12, .03, 10], [.16, 1.235, -.16], [0, 0, 0], "#151312"], ...[-1, 1].flatMap((s) => [.2, .42, .62].map((y, i) => ["box", [.2, .16, .06, .03], [s * .35, y, .43], [0, 0, 0], shade("#857d78", (i - 1) * .12)])), ["box", [.46, .1, .1, .03], [0, .6, .43], [0, 0, 0], "#8d8680"], ["box", [.42, .36, .02], [0, .36, .44], [0, 0, 0], "#1a1210"], ["box", [.34, .2, .03, .01], [0, .28, .445], [0, 0, 0], "#ff8a2a", "glow"], ...[-.12, 0, .12].map((x) => ["cyl", [.014, .014, .36, 6], [x, .36, .475], [0, 0, 0], "#33353a", "metal"])],
  anvil: () => [["cyl", [.36, .4, .36, 12], [0, .18, 0], [0, 0, 0], "#6f4c30"], ["ring", [.38, .03], [0, .26, 0], [TAU / 4, 0, 0], IRON, "metal"], ["box", [.5, .1, .36, .03], [0, .41, 0], [0, 0, 0], "#5b6067", "metal"], ["box", [.26, .16, .24, .03], [0, .52, 0], [0, 0, 0], "#5b6067", "metal"], ["box", [.6, .16, .32, .03], [.02, .67, 0], [0, 0, 0], "#767c84", "metal"], ["cone", [.13, .34, 10], [-.42, .68, 0], [0, 0, TAU / 4], "#767c84", "metal"], ["cyl", [.024, .024, .44, 7], [.1, .79, .02], [TAU / 4, 0, 1], "#a87843"], ["box", [.2, .1, .1, .02], [.3, .8, .13], [0, .6, 0], "#9aa0a6", "metal"]],
  fabricator: () => [["box", [.94, .16, .9, .04], [0, .08, 0], [0, 0, 0], "#3c4046", "metal"], ["box", [.84, .6, .72, .05], [0, .46, -.04], [0, 0, 0], "#8a5a36", "metal"], ["box", [.9, .08, .8, .03], [0, .78, -.03], [0, 0, 0], "#4a4d52", "metal"], ["box", [.4, .26, .04, .02], [-.14, .52, .33], [0, 0, 0], "#7fe3ff", "glow"], ["box", [.48, .34, .03, .02], [-.14, .52, .315], [0, 0, 0], "#2a2d31", "metal"], ["ring", [.12, .035], [.28, .58, .35], [0, 0, 0], GOLD, "metal"], ["ring", [.08, .03], [.28, .36, .35], [0, 0, 0], "#aeb4ba", "metal"], ["cyl", [.07, .07, .44, 10], [.3, 1, -.2], [0, 0, 0], "#6f7f90", "metal"], ["cyl", [.05, .05, .3, 10], [.12, .95, -.2], [0, 0, 0], "#c9733c", "metal"], ["box", [.05, .3, .05], [-.32, .95, 0], [0, 0, 0], "#aeb4ba", "metal"], ["ball", [.06], [-.32, 1.12, 0], [0, 0, 0], "#d6362b", "metal"]],
};
const formCache = {};
export function makeBlock(id) {
  const def = BLOCKS[id], group = new T.Group();
  if (def.station) {
    group.add(sculpt(`station ${id}`, STATION_PARTS[id]));
    if (id === "campfire") group.add(flame());
    return group;
  }
  if (def.form === "floor") {
    const t = mesh(floorGeometry(1), materialOf(def.mat)); t.position.y = .1; t.scale.y = 1.6; group.add(t);
    return group;
  }
  const f = formCache[def.form] ||= (() => {
    const p = FORM_PARTS[def.form]();
    return { main: mergeParts(p.main), extra: p.extra, head: p.head && mergeParts(p.head), headExtra: p.headExtra };
  })();
  group.add(mesh(f.main, materialOf(def.mat)));
  if (f.extra) group.add(sculpt(`form ${def.form}`, () => f.extra));
  if (f.head) {
    const head = group.userData.head = new T.Group();
    head.position.y = .62;
    head.add(mesh(f.head, materialOf(def.mat)));
    if (f.headExtra) head.add(sculpt(`head ${def.form}`, () => f.headExtra));
    group.add(head);
  }
  return group;
}
export const levelStuds = (n) => sculpt(`studs ${n}`, () => Array.from({ length: n }, (_, i) => ["ball", [.05], [(i - (n - 1) / 2) * .15, .1, .5], [0, 0, 0], "#ffd24a", "metal"]));
export function flame() {
  const g = sculpt("flame", () => [["cone", [.15, .5, 9], [0, .32, 0], [0, 0, 0], "#ff6a14", "glow"], ["cone", [.1, .36, 8], [.03, .27, .03], [0, 0, 0], "#ffb52e", "glow"], ["cone", [.05, .22, 7], [0, .2, .05], [0, 0, 0], "#fff2b0", "glow"]]);
  g.name = "flame";
  return g;
}
export function makeCrop(id, growth) { // growth from 0 to 1
  const crop = CROPS[id], color = ITEMS[crop.gives].color, ripe = growth >= 1, s = .35 + growth * .65;
  return sculpt(`crop ${id} ${growth.toFixed(2)}`, () => [-.24, .02, .26].flatMap((x, i) => {
    const z = (i % 2 - .5) * .3, h = .42 * s, parts = [["cyl", [.018, .025, h, 6], [x, .34 + h / 2, z], [0, 0, 0], "#4e7a35"]];
    for (let k = 0; k < 4; k++) parts.push(["ball", [.05 * s, .02, .13 * s], [x + Math.sin(k * 1.7) * .09 * s, .36 + h * (.35 + k * .18), z + Math.cos(k * 1.7) * .09 * s], [.5, k * 1.7, 0], shade("#5a9440", (k % 2) * .15 - .05)]);
    if (ripe) for (let k = 0; k < 3; k++) parts.push(["ball", [.075, .08, .075], [x + Math.sin(k * 2.1) * .1, .42 + h * .4 + k * .06, z + Math.cos(k * 2.1) * .1], [0, 0, 0], color, "wet"]);
    return parts;
  }));
}

/* ---------- The raft ---------- */

const floorCache = {};
export function floorGeometry(variant) { // three worn boards per square, with clear gaps between squares
  return floorCache[variant] ||= (() => {
    const parts = [];
    for (let i = -1; i < 2; i++) {
      const r = hash(i + 5, variant, 3), broken = variant === 3 && i === 1, len = broken ? .56 : .93 - r * .03, tone = shade("#ffffff", -.05 - r * .22);
      parts.push(["box", [.285, .12, len, .022], [i * .305, -.065 - r * .018, broken ? -.17 : 0], [(r - .5) * .02, (r - .5) * .025, 0], tone]);
      if (broken) parts.push(["box", [.12, .1, .26, .02], [i * .305 - .07, -.075, .2], [0, .12, 0], tone]);
      for (const z of [-.37, .37]) if (!broken || z < 0) parts.push(["cyl", [.02, .02, .02, 6], [i * .305, -.004 - r * .018, z], [0, 0, 0], "#3a3430"]);
    }
    if (variant === 2) parts.push(["box", [.5, .03, .16, .01], [-.12, .008, .1], [0, .35, 0], "#c7b59a"], ["cyl", [.018, .018, .02, 6], [-.32, .03, .17], [0, 0, 0], "#3a3430"], ["cyl", [.018, .018, .02, 6], [.08, .03, .03], [0, 0, 0], "#3a3430"]);
    return mergeParts(parts);
  })();
}
export const logGeometry = () => floorCache.log ||= mergeParts([["cyl", [.2, .2, 1, 12], [0, -.33, .24], [0, 0, TAU / 4], "#cbb9a4"], ["cyl", [.19, .19, 1, 12], [0, -.33, -.24], [0, 0, TAU / 4], "#b9a792"], ["ring", [.21, .035], [.2, -.33, .24], [0, TAU / 4, 0], "#e8d3a0"]]);

/* ---------- Items ---------- */

const ITEM_PARTS = {
  log: (c) => [["cyl", [.11, .12, .5, 10], [0, .12, 0], [0, .4, TAU / 4], c], ["cyl", [.095, .095, .51, 10], [0, .12, 0], [0, .4, TAU / 4], shade(c, .4)], ["cyl", [.04, .05, .16, 7], [.05, .24, .02], [.5, 0, -.4], shade(c, -.15)]],
  plank: (c) => [["box", [.52, .06, .15, .01], [0, .05, -.05], [0, .2, 0], c], ["box", [.52, .06, .15, .01], [0, .11, .04], [0, -.25, 0], shade(c, .12)], ["box", [.5, .06, .14, .01], [0, .17, 0], [0, .1, 0], shade(c, -.1)]],
  leaf: (c) => [0, 1, 2, 3, 4].map((i) => ["ball", [.05, .24, .02], [(i - 2) * .07, .22, Math.sin(i * 2) * .04], [0, i, (2 - i) * .25], shade(c, (i % 3 - 1) * .18), "wet"]),
  rock: (c) => [["ball", [.2, .15, .17], [-.04, .13, 0], [.2, .4, .1], c], ["ball", [.13, .11, .12], [.14, .1, .07], [0, .8, .4], shade(c, -.15)], ["ball", [.09, .07, .09], [-.1, .08, .15], [0, 0, 0], shade(c, .15)]],
  ore: (c) => [["ball", [.2, .16, .18], [0, .14, 0], [.2, .4, .1], "#68666a"], ["ball", [.12, .1, .12], [.14, .1, .06], [0, 0, 0], "#5a585c"], ...[[-.09, .24, .08], [.05, .27, .02], [.02, .16, .17], [-.15, .13, .1], [.17, .17, .11]].map((p, i) => ["ball", [.05, .042, .05], p, [i, i, 0], c, "metal"])],
  pile: (c) => [["dome", [.25, .19, .23], [0, 0, 0], [0, 0, 0], c], ["dome", [.13, .1, .12], [.15, 0, .12], [0, 0, 0], shade(c, -.1)], ["ball", [.03], [-.17, .03, .17], [0, 0, 0], shade(c, .1)]],
  bone: (c) => [["cyl", [.04, .04, .38, 8], [0, .1, 0], [0, .5, TAU / 4], c], ...[-1, 1].flatMap((s) => [-1, 1].map((q) => ["ball", [.062], [s * .19 * Math.cos(.5) + q * .02, .1 + q * .04, -s * .19 * Math.sin(.5)], [0, 0, 0], c]))],
  shell: (c) => [["dome", [.24, .13, .2], [0, .02, 0], [0, 0, 0], c, "wet"], ...[-2, -1, 0, 1, 2].map((i) => ["cap", [.022, .2], [i * .06, .12 - Math.abs(i) * .018, .03], [1.25, i * .3, 0, "YXZ"].slice(0, 3), shade(c, .3), "wet"])],
  hide: (c) => [["box", [.4, .045, .32, .02], [0, .04, 0], [0, .2, 0], c], ["box", [.34, .045, .28, .02], [0, .085, 0], [0, -.1, 0], shade(c, .15)], ["box", [.12, .04, .1, .02], [.2, .04, .16], [0, .7, 0], c]],
  coral: (c) => [["cyl", [.03, .06, .26, 8], [0, .13, 0], [0, 0, 0], c], ...[0, 1, 2, 3, 4].map((i) => ["cap", [.032, .15], [Math.sin(i * 1.3) * .1, .24 + i * .02, Math.cos(i * 1.3) * .08], [Math.cos(i * 1.3) * .6, 0, -Math.sin(i * 1.3) * .6], shade(c, i % 2 * .2)])],
  scale: (c) => [0, 1, 2].map((i) => ["ball", [.12, .025, .15], [(i - 1) * .12, .06 + i * .035, i % 2 * .1 - .04], [.2, i * .5, (i - 1) * .3], shade(c, i * .12), "metal"]),
  gem: (c) => [["cone", [.11, .2, 6], [0, .27, 0], [0, 0, 0], c, "wet"], ["cyl", [.11, .07, .16, 6], [0, .09, 0], [0, 0, 0], shade(c, -.15), "wet"], ["cone", [.07, .22, 6], [.14, .1, .06], [.2, 0, -.5], shade(c, .15), "wet"], ["cone", [.06, .17, 6], [-.13, .08, .07], [.2, 0, .5], shade(c, .05), "wet"]],
  pearl: (c) => [["ball", [.13], [0, .13, 0], [0, 0, 0], c, "wet"], ["ball", [.08], [.16, .08, .07], [0, 0, 0], shade(c, -.06), "wet"], ["ball", [.07], [-.13, .07, .1], [0, 0, 0], shade(c, -.03), "wet"]],
  ingot: (c, s = "metal") => [["box", [.36, .1, .17, .025], [0, .05, .08], [0, .1, 0], c, s], ["box", [.36, .1, .17, .025], [0, .05, -.11], [0, -.05, 0], shade(c, -.1), s], ["box", [.36, .1, .17, .025], [0, .15, -.02], [0, .3, 0], shade(c, .1), s]],
  rope: (c) => [0, 1, 2].map((i) => ["ring", [.16 - i * .015, .045], [0, .05 + i * .08, 0], [TAU / 4, 0, i], shade(c, (i - 1) * .1)]),
  gear: (c) => [["cyl", [.15, .15, .07, 18], [0, .19, 0], [TAU / 4, 0, 0], c, "metal"], ["cyl", [.055, .055, .08, 10], [0, .19, 0], [TAU / 4, 0, 0], "#26282b"], ...Array.from({ length: 8 }, (_, i) => ["box", [.06, .07, .065, .01], [Math.sin(i * TAU / 8) * .17, .19 + Math.cos(i * TAU / 8) * .17, 0], [0, 0, -i * TAU / 8], c, "metal"])],
  fish: (c) => [["ball", [.23, .1, .075], [0, .12, 0], [0, .3, 0], c, "wet"], ["ball", [.18, .06, .076], [.01, .09, .01], [0, .3, 0], shade(c, .5), "wet"], ["cone", [.1, .14, 4], [-.24, .12, .075], [0, .3, -TAU / 4], shade(c, -.2), "wet"], ["cone", [.05, .1, 4], [0, .22, 0], [0, .3, .3], shade(c, -.2), "wet"], ["ball", [.018], [.15, .14, .035], [0, 0, 0], "#111111", "wet"]],
  meat: (c) => [["ball", [.17, .11, .13], [.03, .12, 0], [0, .4, .2], c, "wet"], ["ball", [.1, .08, .09], [-.12, .1, .05], [0, 0, 0], shade(c, .35), "wet"], ["cone", [.06, .14, 8], [.2, .18, -.04], [0, 0, -1], shade(c, -.2), "wet"]],
  ball: (c) => [["ball", [.19, .175, .19], [0, .175, 0], [0, 0, .1], c, "wet"], ["cyl", [.018, .025, .08, 6], [.01, .37, 0], [0, 0, .3], "#4e6b2c"], ["ball", [.09, .015, .05], [.07, .36, .02], [0, .4, .2], "#5a9440"]],
  root: (c) => [["cone", [.09, .42, 10], [0, .14, 0], [0, .4, TAU / 4 + .15], c, "wet"], ["ball", [.09, .08, .09], [-.19, .17, .08], [0, 0, 0], c, "wet"], ...[-1, 0, 1].map((i) => ["ball", [.1, .02, .035], [-.3, .2 + i * .02, .12 + i * .05], [0, i * .5 + .4, -.3], "#5a9440"])],
  berries: (c) => [[0, .09, 0], [.13, .08, .03], [-.12, .08, .05], [.04, .08, .14], [.03, .2, .05], [-.06, .19, .03]].map((p, i) => ["ball", [.078], p, [0, 0, 0], shade(c, (i % 3 - 1) * .15), "wet"]),
  seeds: (c) => [["ball", [.16, .18, .13], [0, .17, 0], [0, 0, 0], "#c2a878"], ["cyl", [.09, .05, .08, 10], [0, .36, 0], [0, 0, 0], "#b1966a"], ["ring", [.065, .02], [0, .325, 0], [TAU / 4, 0, 0], "#8b5a2b"], ["ball", [.075, .075, .03], [0, .17, .125], [0, 0, 0], c, "wet"], ["ball", [.03, .04, .025], [.2, .04, .12], [0, 0, .5], c], ["ball", [.03, .04, .025], [-.17, .04, .16], [0, 0, -.5], c]],
  bowl: (c) => [["dome", [.24, .19, .24], [0, .2, 0], [Math.PI, 0, 0], "#8a5c36"], ["ring", [.235, .022], [0, .2, 0], [TAU / 4, 0, 0], "#a87345"], ["cyl", [.22, .22, .03, 18], [0, .195, 0], [0, 0, 0], c, "wet"], ["ball", [.05, .03, .05], [.07, .22, .05], [0, 0, 0], shade(c, .4), "wet"], ["ball", [.04, .025, .04], [-.08, .215, -.03], [0, 0, 0], "#5a9440"], ["ball", [.045, .03, .045], [-.03, .22, .11], [0, 0, 0], shade(c, -.25), "wet"]],
};
export function makeItem(id) {
  const it = ITEMS[id];
  return sculpt(`item ${id}`, () => it.shape === "ingot" ? ITEM_PARTS.ingot(it.color, ["brick", "marble"].includes(id) ? "matte" : "metal") : ITEM_PARTS[it.shape](it.color));
}

/* ---------- Weapons and armor ---------- */

export function makeGear(id) { // weapons point up, with the hand at (0, 0, 0)
  const g = GEAR[id], c = ITEMS[g.mat].color, s = { wood: "matte", stone: "matte", bone: "matte", hide: "matte", shell: "wet", obsidian: "wet" }[g.mat] || "metal";
  return sculpt(`gear ${id}`, () => ({
    club: () => [["cyl", [.09, .035, .62, 9], [0, .24, 0], [0, 0, 0], s === "matte" ? c : "#6b4a2e"], ["ball", [.1, .08, .1], [0, .55, 0], [0, 0, 0], c, s], ["ring", [.09, .025], [0, .42, 0], [TAU / 4, 0, 0], c, s], ["cyl", [.045, .045, .14, 8], [0, 0, 0], [0, 0, 0], "#3d2a1c"]],
    spear: () => [["cyl", [.026, .03, 1.15, 8], [0, .3, 0], [0, 0, 0], "#7a5535"], ["cone", [.075, .28, 4], [0, 1, 0], [0, 0, 0], c, s], ["ring", [.035, .02], [0, .84, 0], [TAU / 4, 0, 0], "#b59a63"]],
    sword: () => [["box", [.1, .66, .03, .012], [0, .48, 0], [0, 0, 0], c, s], ["cone", [.07, .14, 4], [0, .87, 0], [0, TAU / 8, 0], c, s], ["box", [.28, .06, .07, .02], [0, .13, 0], [0, 0, 0], "#8a6a35", "metal"], ["cyl", [.032, .032, .2, 8], [0, .01, 0], [0, 0, 0], "#4a2f1d"], ["ball", [.045], [0, -.11, 0], [0, 0, 0], "#8a6a35", "metal"]],
    axe: () => [["cyl", [.03, .035, .85, 8], [0, .28, 0], [0, 0, 0], "#7a5535"], ["box", [.26, .24, .05, .02], [.14, .58, 0], [0, 0, 0], c, s], ["box", [.06, .36, .035, .012], [.28, .58, 0], [0, 0, 0], shade(c, .2), s], ["box", [.1, .14, .08, .02], [-.05, .58, 0], [0, 0, 0], c, s]],
    hammer: () => [["cyl", [.035, .04, .85, 8], [0, .28, 0], [0, 0, 0], "#7a5535"], ["box", [.46, .26, .26, .04], [0, .7, 0], [0, 0, 0], c, s], ["box", [.05, .3, .3, .02], [.17, .7, 0], [0, 0, 0], shade(c, -.25), s], ["box", [.05, .3, .3, .02], [-.17, .7, 0], [0, 0, 0], shade(c, -.25), s]],
    bow: () => [...[-1, 1].flatMap((q) => [["cap", [.03, .3], [0, q * .2, -.03], [q * -.3, 0, 0], c, s], ["cap", [.024, .22], [0, q * .43, -.14], [q * -.75, 0, 0], c, s]]), ["cyl", [.008, .008, 1, 5], [0, 0, -.2], [0, 0, 0], "#ece4cf"], ["cyl", [.04, .04, .16, 8], [0, 0, 0], [0, 0, 0], "#4a2f1d"]],
    helmet: () => [["dome", [.235, .25, .245], [0, .05, 0], [0, 0, 0], c, s], ["ring", [.232, .03], [0, .06, 0], [TAU / 4, 0, 0], shade(c, -.25), s], ["box", [.05, .17, .03, .01], [0, 0, .235], [0, 0, 0], shade(c, -.2), s], ["box", [.05, .05, .42, .02], [0, .28, 0], [0, 0, 0], shade(c, .15), s]],
    chest: () => [["box", [.47, .4, .32, .08], [0, .2, 0], [0, 0, 0], c, s], ["box", [.18, .24, .04, .02], [-.1, .24, .155], [0, 0, 0], shade(c, .12), s], ["box", [.18, .24, .04, .02], [.1, .24, .155], [0, 0, 0], shade(c, .12), s], ["ball", [.12, .1, .13], [-.25, .36, 0], [0, 0, .3], shade(c, -.12), s], ["ball", [.12, .1, .13], [.25, .36, 0], [0, 0, -.3], shade(c, -.12), s], ["box", [.48, .06, .33, .02], [0, .03, 0], [0, 0, 0], "#4a2f1d"]],
    boots: () => [-1, 1].flatMap((q) => [["box", [.17, .2, .19, .04], [q * .12, .14, -.02], [0, 0, 0], c, s], ["box", [.18, .1, .29, .04], [q * .12, .05, .04], [0, 0, 0], shade(c, -.18), s]]),
  })[g.kind]());
}
const bootGeo = (id) => sculpt(`boot ${id}`, () => { const g = GEAR[id], c = ITEMS[g.mat].color, s = { hide: "matte", shell: "wet", obsidian: "wet" }[g.mat] || "metal"; return [["box", [.18, .2, .2, .04], [0, -.1, -.01], [0, 0, 0], c, s], ["box", [.19, .1, .3, .04], [0, -.2, .05], [0, 0, 0], shade(c, -.18), s]]; });

/* ---------- The player: torn clothes until you wear armor ---------- */

export function makePlayer() {
  const SKIN = "#c98f68", SHIRT = "#b8ad94", PANTS = "#4d5a63", g = new T.Group(), u = g.userData;
  u.body = new T.Group(); g.add(u.body);
  u.body.add(sculpt("player body", () => [
    ["box", [.4, .38, .26, .09], [0, .52, 0], [0, 0, 0], SHIRT], ["box", [.38, .16, .25, .06], [0, .33, 0], [0, 0, 0], PANTS],
    ...[-.16, -.08, 0, .08, .16].flatMap((x, i) => [["cone", [.05, .11 + (i % 2) * .05, 3], [x, .31, .125], [Math.PI, i, 0], SHIRT], ["cone", [.05, .1 + (i % 3) * .04, 3], [x, .31, -.125], [Math.PI, i, 0], SHIRT]]),
    ["box", [.11, .035, .02, .005], [.08, .6, .128], [0, 0, .5], SKIN], ["box", [.09, .03, .02, .005], [-.1, .48, .128], [0, 0, -.7], SKIN], ["box", [.13, .035, .02, .005], [.02, .55, -.128], [0, 0, -.4], SKIN],
    ["box", [.1, .1, .015, .004], [-.09, .61, .128], [0, 0, .15], "#7a5a48"], ["box", [.09, .08, .015, .004], [.1, .35, .125], [0, 0, -.2], "#7b6a4c"], ["ring", [.185, .022], [0, .4, 0], [TAU / 4, 0, 0], "#b59a63"],
    ["cyl", [.075, .08, .08, 10], [0, .73, 0], [0, 0, 0], SKIN], ...[-1, 1].map((q) => ["ball", [.1, .09, .1], [q * .21, .64, 0], [0, 0, 0], SHIRT]),
  ]));
  u.head = new T.Group(); u.head.position.y = .88; u.body.add(u.head);
  u.head.add(sculpt("player head", () => [
    ["ball", [.2, .21, .2], [0, .02, 0], [0, 0, 0], SKIN], ["ball", [.035, .035, .04], [0, -.01, .2], [0, 0, 0], shade(SKIN, -.08)], ...[-1, 1].flatMap((q) => [["ball", [.045, .05, .03], [q * .075, .04, .175], [0, 0, 0], "#f4f1ea", "wet"], ["ball", [.024, .03, .02], [q * .075, .04, .197], [0, 0, 0], "#2a1d15", "wet"], ["box", [.08, .02, .02, .005], [q * .075, .1, .19], [0, 0, q * -.12], "#3a2618"], ["ball", [.03, .045, .03], [q * .2, .01, 0], [0, 0, 0], SKIN]]),
    ["box", [.08, .014, .02, .004], [0, -.085, .18], [0, 0, 0], "#7a3f33"], ["ball", [.13, .055, .08], [0, -.13, .1], [0, 0, 0], "#4a3020"],
  ]));
  u.hair = sculpt("player hair", () => [["dome", [.215, .2, .215], [0, .06, -.02], [-.2, 0, 0], "#3a2618"], ...[-.13, -.04, .05, .13].map((x, i) => ["cone", [.06, .15, 5], [x, .15, .15 - Math.abs(x) * .4], [1.9, 0, x * 2 + i * .1], "#442d1c"]), ["cone", [.07, .16, 5], [0, .24, -.1], [-.7, 0, .3], "#3a2618"]]);
  u.head.add(u.hair);
  u.legs = [-1, 1].map((q) => { const l = new T.Group(); l.position.set(q * .1, .27, 0); l.add(sculpt("player leg", () => [["cyl", [.085, .07, .17, 9], [0, -.06, 0], [0, 0, 0], PANTS], ...[0, 1, 2, 3].map((i) => ["cone", [.035, .07, 3], [Math.sin(i * 1.57) * .055, -.17, Math.cos(i * 1.57) * .055], [Math.PI, i, 0], PANTS]), ["cyl", [.05, .045, .12, 8], [0, -.17, 0], [0, 0, 0], SKIN], ["ball", [.065, .04, .11], [0, -.23, .035], [0, 0, 0], SKIN]])); g.add(l); return l; });
  u.hands = [-1, 1].map((q) => { const h = new T.Group(); h.add(sculpt("player fist", () => [["ball", [.095, .09, .1], [0, 0, 0], [0, 0, 0], SKIN], ...[-1, 0, 1].map((i) => ["ball", [.03, .035, .035], [i * .045, .015, .08], [0, 0, 0], shade(SKIN, .06)]), ["cyl", [.05, .055, .07, 8], [0, 0, -.09], [TAU / 4, 0, 0], "#d6ccb4"]])); h.position.set(q * .29, .45, .08); g.add(h); return h; });
  u.worn = {};
  return g;
}
export function dressPlayer(player, wear) {
  const u = player.userData;
  for (const slot of ["weapon", "helmet", "chest", "boots"]) {
    const id = wear[slot];
    if (u.worn[slot]?.id === (id || undefined)) continue;
    for (const o of u.worn[slot]?.objects || []) o.removeFromParent();
    const objects = [];
    if (id && slot === "boots") for (const leg of u.legs) { const b = bootGeo(id); b.position.y = -.02; leg.add(b); objects.push(b); }
    else if (id) {
      const o = makeGear(id);
      if (slot === "weapon") { o.rotation.x = GEAR[id].kind === "bow" ? 0 : .9; u.hands[1].add(o); }
      if (slot === "helmet") { o.position.y = 0; u.head.add(o); }
      if (slot === "chest") { o.position.y = .33; u.body.add(o); }
      objects.push(o);
    }
    u.worn[slot] = { id: id || undefined, objects };
  }
  u.hair.visible = !wear.helmet;
}

/* ---------- Monsters ---------- */

const EYE = (x, y, z, r, iris = "#1a1410") => [["ball", [r], [x, y, z], [0, 0, 0], "#f3efe2", "wet"], ["ball", [r * .55], [x, y, z + r * .62], [0, 0, 0], iris, "wet"]];
const limb = (parts, at, axis, amp, freq, phase = 0) => ({ parts, at, axis, amp, freq, phase });
function humanoid({ skin, shirt = skin, pants = shirt, head, held = [], reach = 0, extra = [], surface }) {
  const arm = (q) => [["cap", [.055, .24], [0, -.13, 0], [0, 0, 0], shirt, surface], ["ball", [.07], [0, -.3, 0], [0, 0, 0], skin, surface], ...(q > 0 ? held : [])];
  return {
    body: [["box", [.4, .42, .25, .08], [0, .6, 0], [.08, 0, 0], shirt, surface], ["box", [.36, .15, .24, .05], [0, .37, 0], [0, 0, 0], pants, surface], ...head, ...extra],
    limbs: [...[-1, 1].map((q) => limb([["cap", [.07, .2], [0, -.13, 0], [0, 0, 0], pants, surface], ["box", [.13, .08, .21, .03], [0, -.27, .04], [0, 0, 0], shade(pants, -.3), surface]], [q * .11, .31, 0], "x", .6, 7, q > 0 ? Math.PI : 0)),
      ...[-1, 1].map((q) => ({ ...limb(arm(q), [q * .26, .76, 0], "x", reach ? .15 : .5, 7, q > 0 ? 0 : Math.PI), base: [-reach, 0, q * .12] }))],
  };
}
const LOOKS = {
  crab: (c, s) => ({
    body: [["ball", [.42, .2, .32], [0, .3, 0], [0, 0, 0], c, s], ["ball", [.36, .1, .27], [0, .2, .02], [0, 0, 0], shade(c, .5), s], ...[[-.2, .44, .08], [.15, .46, -.08], [.05, .47, .1], [-.08, .46, -.12]].map((p) => ["ball", [.045, .025, .045], p, [0, 0, 0], shade(c, .22), s]), ...[-1, 1].flatMap((q) => [["cyl", [.022, .03, .17, 7], [q * .12, .48, .22], [.3, 0, 0], c, s], ...EYE(q * .12, .59, .25, .06)]), ["box", [.18, .03, .04, .01], [0, .26, .31], [0, 0, 0], "#3a1712"]],
    limbs: [...[-1, 1].flatMap((q) => [0, 1, 2].map((i) => limb([["cap", [.035, .2], [q * .13, .03, 0], [0, 0, q * 1.1], c, s], ["cone", [.035, .28, 6], [q * .27, -.1, 0], [Math.PI, 0, q * -.35], shade(c, -.2), s]], [q * .3, .24, .13 - i * .17], "z", .25, 14, i * 2 + (q > 0 ? 3 : 0)))),
      ...[-1, 1].map((q) => limb([["cap", [.045, .16], [q * .06, .02, .1], [1, 0, q * .6], c, s], ["ball", [.14, .11, .17], [q * .12, .08, .28], [0, 0, 0], c, s], ["cone", [.055, .22, 6], [q * .18, .1, .46], [1.6, 0, q * .15], shade(c, .15), s], ["cone", [.045, .2, 6], [q * .06, .08, .45], [1.6, 0, q * -.1], shade(c, .15), s]], [q * .33, .3, .14], "x", .18, 6, q))],
  }),
  zombie: (c, s) => humanoid({ skin: c, shirt: "#5a5344", pants: "#3a4048", reach: 1.35, surface: s, head: [["box", [.32, .33, .3, .1], [0, 1, .03], [0, 0, .08], c, s], ...EYE(-.075, 1.04, .165, .05, "#a11f12"), ...EYE(.08, 1.05, .165, .04, "#a11f12"), ["box", [.15, .07, .03, .01], [0, .9, .175], [0, 0, 0], "#2a1512"], ["box", [.03, .04, .03], [-.03, .92, .19], [0, 0, 0], "#d9d2ad"], ["dome", [.18, .09, .17], [0, 1.13, 0], [0, 0, 0], "#2f3a28"], ["ball", [.05, .16, .02], [.13, 1, .14], [0, 0, .2], "#4d7a3a", "wet"]], extra: [["cone", [.06, .14, 3], [-.1, .36, .13], [Math.PI, 0, 0], "#5a5344"], ["cone", [.06, .16, 3], [.08, .36, .13], [Math.PI, 0, 0], "#5a5344"], ["box", [.13, .04, .02, .005], [.06, .62, .14], [0, 0, .5], shade(c, -.25)]] }),
  skeleton: (c, s) => { const m = humanoid({ skin: c, shirt: c, pants: shade(c, -.12), surface: s, held: makeBowParts(), head: [["ball", [.17, .18, .18], [0, 1.03, 0], [0, 0, 0], c, s], ["box", [.17, .1, .15, .03], [0, .88, .05], [0, 0, 0], c, s], ...[-1, 1].map((q) => ["ball", [.05, .055, .04], [q * .07, 1.02, .15], [0, 0, 0], "#17110d"]), ...[-1, 1].map((q) => ["ball", [.015], [q * .07, 1.02, .19], [0, 0, 0], "#ff5a2a", "glow"]), ...[-2, -1, 0, 1, 2].map((i) => ["box", [.02, .04, .02], [i * .03, .9, .13], [0, 0, 0], "#fffbe8"])] }); m.body.splice(0, 2, ["cyl", [.04, .04, .5, 8], [0, .58, 0], [0, 0, 0], c, s], ...[.5, .61, .72].map((y, i) => ["ring", [.13 + i * .025, .028], [0, y, .02], [TAU / 4, 0, 0], c, s]), ["box", [.28, .1, .16, .04], [0, .37, 0], [0, 0, 0], c, s], ["box", [.4, .06, .08, .02], [0, .79, 0], [0, 0, 0], c, s]); return m; },
  gull: (c, s) => ({
    body: [["ball", [.17, .16, .28], [0, .2, 0], [.15, 0, 0], c, s], ["ball", [.12, .12, .13], [0, .33, .24], [0, 0, 0], c, s], ["cone", [.045, .17, 7], [0, .31, .42], [TAU / 4, 0, 0], "#e8a02c"], ["ball", [.02], [0, .28, .42], [0, 0, 0], "#c0392b"], ...EYE(-.075, .36, .3, .03), ...EYE(.075, .36, .3, .03), ["box", [.16, .03, .2, .01], [0, .2, -.32], [-.2, 0, 0], shade(c, -.25), s]],
    limbs: [-1, 1].map((q) => limb([["box", [.34, .035, .22, .015], [q * .19, 0, 0], [0, 0, 0], shade(c, -.08), s], ["box", [.32, .025, .15, .01], [q * .47, 0, -.05], [0, q * .3, 0], shade(c, -.5), s]], [q * .1, .26, 0], "z", .65 * q, 13, 0)),
  }),
  jelly: (c, s = "wet") => ({
    body: [["dome", [.36, .36, .36], [0, .42, 0], [0, 0, 0], c, s], ["ring", [.33, .045], [0, .42, 0], [TAU / 4, 0, 0], shade(c, .35), s], ["ball", [.2, .15, .2], [0, .5, 0], [0, 0, 0], shade(c, .5), s], ...EYE(-.11, .53, .29, .055), ...EYE(.11, .53, .29, .055)],
    limbs: Array.from({ length: 8 }, (_, i) => limb([["cap", [.028, .28], [0, -.17, 0], [0, 0, 0], shade(c, i % 2 * .3), s]], [Math.sin(i * TAU / 8) * .24, .42, Math.cos(i * TAU / 8) * .24], i % 2 ? "x" : "z", .35, 4, i)),
  }),
  turtle: (c, s) => ({
    body: [["dome", [.42, .32, .48], [0, .24, 0], [0, 0, 0], shade(c, -.2), s], ["ball", [.44, .08, .5], [0, .24, 0], [0, 0, 0], shade(c, .15), s], ...[[0, .54, 0], [.2, .46, .12], [-.2, .46, .12], [.2, .46, -.16], [-.2, .46, -.16], [0, .47, .27], [0, .47, -.29]].map((p) => ["cone", [.1, .1, 6], p, [p[2] * 1.4, 0, -p[0] * 1.6], shade(c, .05), s]), ["ball", [.14, .13, .18], [0, .3, .56], [0, 0, 0], shade(c, .25), s], ["cone", [.07, .12, 6], [0, .27, .74], [1.8, 0, 0], "#cbb377"], ...EYE(-.09, .37, .64, .035, "#c43b1c"), ...EYE(.09, .37, .64, .035, "#c43b1c")],
    limbs: [-1, 1].flatMap((q) => [-1, 1].map((z) => limb([["ball", [.13, .07, .17], [q * .08, -.08, 0], [0, 0, q * -.3], shade(c, .2), s]], [q * .36, .22, z * .28], "x", .5, 7, q * z))),
  }),
  fishman: (c, s = "wet") => humanoid({ skin: c, shirt: shade(c, -.12), pants: shade(c, -.3), surface: s, held: [["cyl", [.022, .022, 1, 7], [0, -.3, .1], [TAU / 4, 0, 0], "#7a5535"], ...[-.06, 0, .06].map((x) => ["cone", [.025, .2, 5], [x, -.3, .68], [TAU / 4, 0, 0], "#aeb4ba", "metal"])], head: [["ball", [.2, .19, .24], [0, 1, .05], [0, 0, 0], c, s], ["ball", [.15, .06, .1], [0, .92, .2], [0, 0, 0], shade(c, .45), s], ["cone", [.14, .26, 4], [0, 1.22, -.04], [-.35, 0, 0], shade(c, -.3), s], ...[-1, 1].flatMap((q) => [...EYE(q * .15, 1.06, .15, .06, "#111111"), ["cone", [.09, .18, 4], [q * .22, .97, -.03], [0, 0, q * -1.7], shade(c, .2), s]])], extra: [["ball", [.14, .17, .05], [0, .6, .12], [0, 0, 0], shade(c, .45), s]] }),
  puffer: (c, s) => ({
    body: [["ball", [.36, .34, .36], [0, .42, 0], [0, 0, 0], c, s], ["ball", [.31, .25, .32], [0, .34, .02], [0, 0, 0], shade(c, .6), s], ...Array.from({ length: 26 }, (_, i) => { const y = 1 - 2 * (i + .5) / 26, r = Math.sqrt(1 - y * y), a = i * 2.4; return ["cone", [.03, .14, 5], [Math.cos(a) * r * .39, .42 + y * .37, Math.sin(a) * r * .39], [Math.sin(a) * r * 1.5 * (y >= 0 ? 1 : 1), 0, -Math.cos(a) * r * 1.5 + (y < -.5 ? Math.PI : 0)], shade(c, -.35), s]; }), ...EYE(-.16, .54, .27, .075), ...EYE(.16, .54, .27, .075), ["ball", [.08, .05, .05], [0, .38, .36], [0, 0, 0], "#a5533c", "wet"]],
    limbs: [-1, 1].map((q) => limb([["box", [.16, .16, .03, .01], [q * .08, 0, 0], [0, 0, 0], shade(c, -.2), s]], [q * .34, .42, 0], "y", .6, 12, 0)),
  }),
  pirate: (c, s) => humanoid({ skin: "#8fa58c", shirt: c, pants: "#2b2a33", surface: s, held: [["box", [.03, .1, .6, .01], [0, -.32, .36], [0, 0, 0], "#c2c8cd", "metal"], ["ring", [.07, .02], [0, -.3, .06], [0, 0, 0], GOLD, "metal"]], head: [["box", [.3, .3, .28, .1], [0, .98, 0], [0, 0, 0], "#8fa58c", s], ...EYE(.075, 1.02, .14, .045, "#a11f12"), ["ball", [.055, .055, .02], [-.075, 1.02, .145], [0, 0, 0], "#15120f"], ["box", [.32, .025, .29, .01], [0, 1.06, 0], [0, 0, .25], "#15120f"], ["ball", [.14, .13, .07], [0, .86, .11], [0, 0, 0], "#4b4a42"], ["ball", [.34, .07, .2], [0, 1.15, 0], [0, 0, 0], "#1f1d24"], ["dome", [.19, .17, .18], [0, 1.16, 0], [0, 0, 0], "#1f1d24"], ["ball", [.05, .05, .015], [0, 1.22, .185], [0, 0, 0], "#e8e2cf"]], extra: [["box", [.05, .4, .02, .005], [0, .6, .14], [0, 0, 0], GOLD, "metal"], ["box", [.42, .07, .27, .02], [0, .43, 0], [0, 0, 0], "#4a2f1d"], ["box", [.09, .08, .03, .01], [0, .43, .14], [0, 0, 0], GOLD, "metal"]] }),
  squid: (c, s = "wet") => ({
    body: [["ball", [.24, .4, .24], [0, .78, -.05], [-.15, 0, 0], c, s], ["cone", [.26, .34, 4], [0, 1.1, -.1], [-.15, 0, 0], shade(c, -.2), s], ["ball", [.22, .17, .22], [0, .44, 0], [0, 0, 0], shade(c, .15), s], ...EYE(-.14, .5, .16, .08), ...EYE(.14, .5, .16, .08), ...[[-.1, .85, .17], [.12, .95, .12], [.02, .72, .2]].map((p) => ["ball", [.04, .04, .02], p, [0, 0, 0], shade(c, -.35), s])],
    limbs: Array.from({ length: 8 }, (_, i) => limb([["cap", [.045, .2], [0, -.12, .06], [-.4, 0, 0], c, s], ["cap", [.03, .16], [0, -.27, .17], [-1.1, 0, 0], shade(c, .25), s]], [Math.sin(i * TAU / 8) * .15, .36, Math.cos(i * TAU / 8) * .15], "x", .25, 6, i, 0)).map((l, i) => ({ ...l, base: [0, i * TAU / 8, 0] })),
  }),
  eel: (c, s = "wet") => ({
    body: [["ball", [.15, .14, .23], [0, .24, .4], [0, 0, 0], c, s], ["cone", [.05, .1, 5], [0, .18, .6], [1.4, 0, 0], shade(c, .3), s], ...[-1, 1].flatMap((q) => [...EYE(q * .09, .33, .48, .04, "#111111"), ["cone", [.015, .07, 4], [q * .05, .16, .56], [Math.PI, 0, 0], "#fffbe8"]])],
    limbs: Array.from({ length: 6 }, (_, i) => limb([["ball", [.145 - i * .015, .15 - i * .014, .17], [0, 0, 0], [0, 0, 0], shade(c, i % 2 * -.12), s], ["box", [.02, .1, .2, .008], [0, .15 - i * .01, 0], [0, 0, 0], shade(c, .3), s]], [0, .2, .2 - i * .2], "slide", .13, 9, -i * .9)),
  }),
  ghost: (c, s) => ({
    body: [["dome", [.27, .3, .25], [0, .72, 0], [0, 0, 0], c, s], ["cyl", [.265, .3, .4, 14], [0, .53, 0], [0, 0, 0], c, s], ...[-1, 1].map((q) => ["ball", [.05, .075, .03], [q * .09, .78, .22], [0, 0, 0], "#10333a"]), ...[-1, 1].map((q) => ["ball", [.02], [q * .09, .78, .25], [0, 0, 0], "#9ffcff", "glow"]), ["ball", [.05, .08, .03], [0, .62, .25], [0, 0, 0], "#10333a"], ["ring", [.29, .02], [0, .45, 0], [1.3, 0, 0], "#7d8288", "metal"]],
    limbs: [...Array.from({ length: 7 }, (_, i) => limb([["cone", [.1, .3, 5], [0, -.13, 0], [Math.PI, 0, 0], shade(c, -.08), s]], [Math.sin(i * TAU / 7) * .2, .36, Math.cos(i * TAU / 7) * .2], "x", .3, 4, i)), ...[-1, 1].map((q) => ({ ...limb([["cap", [.055, .2], [0, -.12, 0], [0, 0, 0], c, s]], [q * .27, .66, .05], "x", .2, 3, q), base: [-1.2, 0, q * .3] }))],
  }),
  hermit: (c, s) => { const m = LOOKS.crab(c, s); m.body.push(["ball", [.38, .36, .4], [0, .58, -.22], [0, 0, 0], "#c7a987"], ["ball", [.27, .26, .27], [.1, .84, -.36], [0, 0, 0], "#b48f6b"], ["ball", [.17, .16, .17], [.16, 1.02, -.44], [0, 0, 0], "#a37c58"], ["cone", [.1, .2, 8], [.2, 1.16, -.5], [-.4, 0, -.3], "#8f6a48"], ...[0, 1, 2, 3, 4].map((i) => ["cone", [.06, .16, 5], [Math.sin(i * 1.2 - 2.4) * .36, .68, -.22 + Math.cos(i * 1.2 - 2.4) * -.3], [0, 0, Math.sin(i * 1.2 - 2.4) * -1.2], "#e6d2b4"])); return m; },
  golem: (c, s) => ({
    body: [["box", [.62, .5, .42, .12], [0, .72, 0], [.1, 0, 0], c, s], ["box", [.4, .22, .32, .08], [0, .42, 0], [0, 0, 0], shade(c, -.2), s], ["box", [.28, .24, .26, .08], [0, 1.06, .1], [0, 0, 0], shade(c, .1), s], ...[-1, 1].map((q) => ["box", [.07, .04, .02, .01], [q * .07, 1.08, .235], [0, 0, q * .25], "#ffb03a", "glow"]), ["ball", [.09, .09, .03], [0, .74, .22], [0, 0, 0], "#ffb03a", "glow"], ["cap", [.045, .16], [.2, 1.04, -.08], [0, 0, -.4], "#dd5f63"], ["cap", [.04, .2], [.29, .98, -.06], [0, 0, -.9], "#e88a7a"], ["cap", [.035, .14], [-.24, 1.02, -.1], [0, 0, .5], "#d9a24a"], ["ball", [.14, .03, .1], [-.2, .98, .08], [0, 0, .2], "#4d7a3a"]],
    limbs: [...[-1, 1].map((q) => limb([["box", [.2, .32, .22, .06], [0, -.15, 0], [0, 0, 0], shade(c, -.12), s]], [q * .17, .33, 0], "x", .4, 5, q > 0 ? Math.PI : 0)), ...[-1, 1].map((q) => limb([["box", [.2, .28, .2, .06], [0, -.12, 0], [0, 0, 0], shade(c, .06), s], ["box", [.28, .32, .28, .08], [0, -.42, .04], [0, 0, 0], shade(c, -.06), s]], [q * .42, .88, 0], "x", .4, 5, q > 0 ? 0 : Math.PI))],
  }),
  diver: (c, s = "metal") => humanoid({ skin: shade(c, -.2), shirt: "#6d5a40", pants: "#55472f", held: [["cyl", [.028, .028, .9, 7], [0, -.3, .15], [TAU / 4, 0, 0], "#5b6067", "metal"], ["cone", [.06, .2, 4], [0, -.3, .68], [TAU / 4, 0, 0], "#aeb4ba", "metal"]], head: [["ball", [.23, .23, .23], [0, 1.03, 0], [0, 0, 0], c, s], ["ring", [.12, .03], [0, 1.04, .19], [0, 0, 0], shade(c, .2), s], ["ball", [.1, .1, .04], [0, 1.04, .195], [0, 0, 0], "#8ff0d8", "glow"], ["ring", [.2, .035], [0, .83, 0], [TAU / 4, 0, 0], shade(c, -.2), s], ...[-1, 1].map((q) => ["cyl", [.07, .07, .04, 10], [q * .22, 1.04, 0], [0, 0, TAU / 4], shade(c, .15), s])], extra: [["cyl", [.09, .09, .42, 10], [-.1, .62, -.2], [0, 0, 0], shade(c, -.1), s], ["cyl", [.09, .09, .42, 10], [.1, .62, -.2], [0, 0, 0], shade(c, -.1), s]] }),
  angler: (c, s = "wet") => ({
    body: [["ball", [.36, .36, .44], [0, .52, 0], [0, 0, 0], c, s], ["box", [.5, .08, .2, .04], [0, .5, .37], [.2, 0, 0], shade(c, -.4), s], ["ball", [.32, .14, .3], [0, .34, .2], [0, 0, 0], shade(c, .15), s], ...Array.from({ length: 9 }, (_, i) => ["cone", [.024, .16, 5], [(i - 4) * .055, .43, .46 - Math.abs(i - 4) * .025], [i % 2 ? Math.PI : 0, 0, 0], "#fff6d8", s]), ...EYE(-.2, .7, .3, .065, "#d8f24a"), ...EYE(.2, .7, .3, .065, "#d8f24a"), ["cap", [.018, .3], [0, .98, .1], [.4, 0, 0], shade(c, -.2), s], ["cap", [.016, .2], [0, 1.1, .3], [1.3, 0, 0], shade(c, -.2), s], ["ball", [.075], [0, 1.02, .46], [0, 0, 0], "#aef7ff", "glow"], ["cone", [.2, .3, 4], [0, .56, -.52], [-TAU / 4, 0, 0], shade(c, -.25), s], ["cone", [.14, .26, 4], [0, .92, -.16], [-.5, 0, 0], shade(c, -.25), s]],
    limbs: [-1, 1].map((q) => limb([["cap", [.06, .14], [0, -.1, 0], [0, 0, 0], shade(c, -.2), s], ["box", [.16, .06, .24, .02], [0, -.22, .06], [0, 0, 0], shade(c, -.3), s]], [q * .17, .25, 0], "x", .6, 8, q > 0 ? Math.PI : 0)),
  }),
};
function makeBowParts() { return [["ring", [.2, .02], [0, -.3, .1], [0, TAU / 4, 0], "#7a5535"], ["cyl", [.012, .012, .5, 5], [0, -.3, .14], [TAU / 4, 0, 0], "#c9b98d"]]; }
const mobCache = new Map();
export function makeMonster(type, variant) {
  const id = `${type} ${variant}`, def = MONSTERS[type], v = VARIANTS[variant];
  if (!mobCache.has(id)) {
    const look = LOOKS[def.look || type](v.tint || def.color, variant === "golden" || variant === "armored" ? "metal" : undefined);
    if (type === "kingCrab") look.body.push(["cyl", [.2, .17, .13, 10], [0, .55, -.05], [0, 0, 0], GOLD, "metal"], ...[0, 1, 2, 3, 4].map((i) => ["cone", [.05, .14, 5], [Math.sin(i * TAU / 5) * .17, .67, -.05 + Math.cos(i * TAU / 5) * .17], [0, 0, 0], GOLD, "metal"]));
    if (variant === "ancient") look.body.push(...[-1, 0, 1].map((x) => ["ball", [.05, .03, .16], [x * .16, .62, -.12], [.4, x, 0], "#4d7a3a", "wet"]));
    mobCache.set(id, look);
  }
  const look = mobCache.get(id), g = new T.Group();
  g.add(sculpt(`mob ${id}`, () => look.body));
  g.userData.limbs = look.limbs.map((l, i) => {
    const o = sculpt(`mob ${id} ${i}`, () => l.parts);
    o.position.set(...l.at); if (l.base) o.rotation.set(...l.base);
    g.add(o);
    return { o, ...l };
  });
  return g;
}
export function moveLimbs(g, t, pace = 1) {
  for (const l of g.userData.limbs) {
    const v = Math.sin(t * l.freq * pace + l.phase) * l.amp, b = l.base || [0, 0, 0];
    if (l.axis === "slide") l.o.position.x = l.at[0] + v;
    else l.o.rotation[l.axis] = b["xyz".indexOf(l.axis)] + v;
  }
}
export const makeShot = (kind) => sculpt(`shot ${kind}`, () => ({
  arrow: [["cyl", [.018, .018, .5, 6], [0, 0, 0], [TAU / 4, 0, 0], "#a87843"], ["cone", [.04, .12, 6], [0, 0, .3], [TAU / 4, 0, 0], "#aeb4ba", "metal"], ["box", [.09, .01, .1], [0, 0, -.22], [0, 0, 0], "#e8e2cf"]],
  dart: [["cyl", [.022, .022, .34, 6], [0, 0, 0], [TAU / 4, 0, 0], "#6b4a2e"], ["cone", [.05, .14, 6], [0, 0, .22], [TAU / 4, 0, 0], "#d5dbe5", "metal"]],
  harpoon: [["cyl", [.028, .028, .7, 6], [0, 0, 0], [TAU / 4, 0, 0], "#5b6067", "metal"], ["cone", [.08, .2, 4], [0, 0, .42], [TAU / 4, 0, 0], "#aeb4ba", "metal"]],
  ball: [["ball", [.14], [0, 0, 0], [0, 0, 0], "#26282b", "metal"]],
  ink: [["ball", [.13, .13, .17], [0, 0, 0], [0, 0, 0], "#1c1430", "wet"], ["ball", [.07], [.05, .04, -.14], [0, 0, 0], "#1c1430", "wet"]],
}[kind]));
export function makeAnything(id) { return BLOCKS[id] ? makeBlock(id) : GEAR[id] ? makeGear(id) : makeItem(id); }
