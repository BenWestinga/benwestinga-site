// Every texture and 3D model is made here with code, so there are no image files to load.
import * as T from "../shared/vendor/three.min.js";
import { ITEMS, MATERIALS, BLOCKS, GEAR, MONSTERS, VARIANTS, CROPS } from "./data.js";
import { EXTRA_BLOCKS, EXTRA_GEAR, EXTRA_ITEMS, EXTRA_SHOTS, EARNED_HATS, RAIDER_BOAT, EXTRA_STATIONS, SHOP_BOAT, THINGS } from "./models-extra.js";
import { OUTFITS, SKINS } from "./cosmetics.js";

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
  sand: (u, v) => .25 + .35 * fbm(u, v, 5, 5, 2) + .4 * noise(u, v, 110, 110, 3) - .2 * ridge(fbm(u, v, 1, 7, 6, 2), 8),
  stone: (u, v) => .15 + .8 * fbm(u, v, 5, 5, 11, 6) + .1 * noise(u, v, 90, 90, 1) - .5 * ridge(fbm(u, v, 3, 3, 21, 4), 22),
  metal: (u, v) => .5 + .22 * (noise(u, v, 4, 128, 7) - .5) + .25 * (fbm(u, v, 4, 4, 9) - .5) - .3 * ridge(noise(u, v, 7, 5, 13), 60),
  coral: (u, v) => 1 - cells(u, v, 9, 3) * .9 + .15 * fbm(u, v, 20, 20, 2) - .15,
  ice: (u, v) => .5 + .3 * fbm(u, v, 3, 3, 41) + .5 * ridge(fbm(u, v, 3, 3, 47, 3), 20),
};
const CONTRAST = { wood: .75, sand: .4, stone: .8, metal: .3, coral: .8, ice: .7 };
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
    const glow = { crystal: .35, ruby: .25, star: .3, slime: .08 }[id] || 0;
    return new T.MeshStandardMaterial({
      map: colorTexture(m.tex, m.color, { iron: .5, wood: .4 }[id] || 0), bumpMap: bump(m.tex), bumpScale: m.metal > .5 ? .8 : 2.5,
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
    flash: new T.MeshBasicMaterial({ color: "#ffffff" }), stone: new T.MeshStandardMaterial({ map: colorTexture("stone", "#8f948c"), roughness: .95 }), ice: new T.MeshStandardMaterial({ color: "#a9e4f7", roughness: .08, emissive: "#2f7f9a", emissiveIntensity: .35 }),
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
  leaf: ([w, h, l]) => new T.SphereGeometry(1, 6, 4).scale(w, h, l), stone: ([x, y = x, z = x]) => new T.SphereGeometry(1, 7, 5).scale(x, y, z),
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
    helper.position.set(...at); helper.rotation.set(rot[0], rot[1], rot[2], rot[3] || "XYZ"); helper.updateMatrix(); // YXZ: first the direction, then up or down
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
export function sculpt(cacheKey, parts) {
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
  gate: () => ({ main: [["box", [.15, 1.02, .24, .03], [-.42, .51, 0]], ["box", [.15, 1.02, .24, .03], [.42, .51, 0]], ["box", [1, .13, .26, .03], [0, 1.02, 0]], ...[-.24, 0, .24].map((x) => ["box", [.22, .84, .09, .02], [x, .46, 0]])],
    extra: [["box", [.7, .07, .13, .01], [0, .25, 0], [0, 0, 0], IRON, "metal"], ["box", [.7, .07, .13, .01], [0, .68, 0], [0, 0, 0], IRON, "metal"], ["ball", [.05], [.22, .46, .08], [0, 0, 0], GOLD, "metal"]] }),
  spikes() {
    const main = [["box", [.94, .07, .94, .02], [0, .035, 0]]];
    for (let x = -1; x < 2; x++) for (let z = -1; z < 2; z++) main.push(["cone", [.085, .4 + (x * z ? 0 : .08), 7], [x * .3, .25, z * .3], [z * .12, 0, -x * .12]]);
    return { main };
  },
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
};
const STATION_PARTS = {
  table: () => [["box", [.96, .11, .92, .03], [0, .66, 0], [0, 0, 0], "#96683f"], ["box", [.86, .1, .82, .02], [0, .57, 0], [0, 0, 0], "#6b4629"], ...four((a) => [["box", [.13, .56, .13, .02], [Math.sin(a + TAU / 8) * .52, .28, Math.cos(a + TAU / 8) * .52], [0, 0, 0], "#6b4629"]]), ["box", [.8, .06, .7, .02], [0, .16, 0], [0, 0, 0], "#7a5535"],
    ["box", [.44, .015, .36], [-.18, .722, .12], [0, .15, 0], "#d8c79c"], ["cyl", [.022, .026, .36, 7], [.24, .74, .16], [TAU / 4, 0, .5], "#a87843"], ["box", [.18, .08, .08, .02], [.33, .755, .3], [0, .5, 0], "#7d8288", "metal"], ["box", [.44, .015, .12, .005], [-.05, .725, -.27], [0, -.2, 0], "#aeb4ba", "metal"], ["box", [.14, .05, .13, .02], [-.32, .74, -.23], [0, -.2, 0], "#5a3a20"], ["cyl", [.07, .06, .13, 10], [.34, .78, -.26], [0, 0, 0], "#6f4a2c"], ["cyl", [.012, .012, .2, 5], [.33, .88, -.26], [.2, 0, .1], "#c9a26a"]],
  campfire: () => [...Array.from({ length: 9 }, (_, i) => ["ball", [.12, .09, .1], [Math.sin(i * TAU / 9) * .37, .06, Math.cos(i * TAU / 9) * .37], [0, i, 0], shade("#77777a", (i % 3 - 1) * .15)]), ["cyl", [.28, .3, .04, 14], [0, .03, 0], [0, 0, 0], "#26201d"], ...[0, 1, 2, 3].map((i) => ["cyl", [.05, .065, .56, 8], [Math.sin(i * 1.57) * .1, .17, Math.cos(i * 1.57) * .1], [1, i * 1.57, 0, "YXZ"].slice(0, 3), i % 2 ? "#5a3d26" : "#3b2a1e"]), ["ball", [.14, .05, .14], [0, .07, 0], [0, 0, 0], "#ff7a1e", "glow"]],
};
// Blocks with their own colours instead of one material. head = the part that moves.
const OWN_PARTS = {
  banana: () => ({ body: [["ball", [.42, .015, .34], [0, .012, 0], [0, .4, 0], "#a9cfdc", "wet"], ["ball", [.36, .1, .15], [0, .09, 0], [0, .5, 0], "#6f98ac", "wet"], ["ball", [.3, .06, .152], [.01, .07, .01], [0, .5, 0], "#dfe9ec", "wet"], ["cone", [.15, .2, 4], [-.33, .09, .18], [0, .5, TAU / 4], "#54798c", "wet"], ["box", [.16, .012, .14, .005], [.02, .12, -.14], [.5, .5, 0], "#54798c", "wet"], ["ball", [.035, .03, .035], [.23, .14, -.07], [0, 0, 0], "#ffffff", "wet"], ["ball", [.018], [.235, .165, -.07], [0, 0, 0], "#111111"], ["ring", [.035, .012], [.345, .09, -.185], [0, .5 + TAU / 4, 0], "#c98a7a", "wet"]] }),
  slimePuddle: () => ({ body: [["ball", [.46, .05, .42], [0, .02, 0], [0, 0, 0], "#6cc24a", "wet"], ["ball", [.22, .05, .2], [.28, .03, .26], [0, 0, 0], "#5bb03b", "wet"], ["ball", [.18, .05, .22], [-.3, .03, -.26], [0, 0, 0], "#7fd45c", "wet"], ...[[.1, .1, .1, .09], [-.16, .08, .16, .06], [-.05, .07, -.2, .05], [.24, .07, -.1, .04]].map(([x, y, z, r]) => ["ball", [r], [x, y, z], [0, 0, 0], "#a4ea84", "wet"])] }),
  mousetrap: () => ({ body: [["box", [.94, .09, .8, .02], [0, .05, 0], [0, 0, 0], "#b98a55"], ["cyl", [.045, .045, .7, 8], [0, .12, 0], [0, 0, TAU / 4], "#8a9096", "metal"], ["cone", [.13, .2, 3], [0, .17, .2], [0, .5, 0], "#ffd02e"], ["ball", [.03], [.04, .19, .27], [0, 0, 0], "#e0a812"], ["box", [.3, .02, .2], [0, .1, .2], [0, 0, 0], "#d9303a"]], headAt: [0, .13, 0], head: [["box", [.05, .05, .4, .01], [-.36, 0, -.2], [0, 0, 0], "#aeb4ba", "metal"], ["box", [.05, .05, .4, .01], [.36, 0, -.2], [0, 0, 0], "#aeb4ba", "metal"], ["box", [.77, .06, .06, .01], [0, 0, -.4], [0, 0, 0], "#aeb4ba", "metal"]] }),
  barrel: () => ({ body: [["cyl", [.3, .3, .8, 16], [0, .42, 0], [0, 0, 0], "#8d3b32"], ["ball", [.37, .3, .37], [0, .42, 0], [0, 0, 0], "#8d3b32"], ...[.14, .42, .7].map((y, i) => ["ring", [i === 1 ? .365 : .325, .025], [0, y, 0], [TAU / 4, 0, 0], IRON, "metal"]), ["ball", [.14, .14, .05], [0, .42, .34], [0, 0, 0], "#f3ead6"], ...[-1, 1].map((q) => ["ball", [.035, .04, .02], [q * .05, .44, .385], [0, 0, 0], "#1c1613"]), ["box", [.09, .05, .03, .01], [0, .34, .37], [0, 0, 0], "#f3ead6"], ["cyl", [.018, .018, .22, 6], [.05, .9, 0], [0, 0, -.4], "#d8c79c"], ["ball", [.045], [.095, 1, 0], [0, 0, 0], "#ff9a2e", "glow"]] }),
  glove: () => ({ body: [["box", [.82, .16, .82, .04], [0, .08, 0], [0, 0, 0], WOOD], ["box", [.5, .4, .5, .06], [0, .34, 0], [0, 0, 0], "#6b4629"]], headAt: [0, .62, 0], head: [["cyl", [.12, .12, .34, 10], [0, 0, .1], [TAU / 4, 0, 0], "#8a9096", "metal"], ["ring", [.14, .035], [0, 0, .2], [0, 0, 0], "#aeb4ba", "metal"], ["ball", [.24, .22, .25], [0, .02, .42], [0, 0, 0], "#d9303a", "wet"], ["ball", [.1, .09, .14], [-.2, .06, .36], [0, .3, 0], "#d9303a", "wet"], ["cyl", [.17, .17, .1, 12], [0, 0, .22], [TAU / 4, 0, 0], "#f3ead6"]] }),
  fishSlapper: () => ({ body: [["cyl", [.36, .42, .16, 12], [0, .08, 0], [0, 0, 0], WOOD], ["cyl", [.08, .1, .6, 10], [0, .4, 0], [0, 0, 0], "#8a9096", "metal"]], headAt: [0, .72, 0], head: [["cyl", [.13, .13, .1, 12], [0, 0, 0], [0, 0, 0], GOLD, "metal"], ...[0, 1].flatMap((i) => { const q = i ? -1 : 1; return [["ball", [.11, .17, .32], [0, .02, q * .42], [0, 0, 0], "#7fa3b5", "wet"], ["ball", [.09, .1, .28], [0, -.05, q * .42], [0, 0, 0], "#dfe9ee", "wet"], ["cone", [.15, .2, 4], [0, .02, q * .78], [q * -TAU / 4, 0, 0], "#5c8296", "wet"], ...[-1, 1].map((s) => ["ball", [.035], [s * .09, .07, q * .24], [0, 0, 0], "#111111", "wet"])]; })] }),
  eelTank: () => ({ body: [["box", [.9, .18, .9, .04], [0, .09, 0], [0, 0, 0], IRON, "metal"], ["box", [.9, .1, .9, .03], [0, .97, 0], [0, 0, 0], IRON, "metal"], ...four((a) => [["cyl", [.035, .035, .8, 6], [Math.sin(a + TAU / 8) * .56, .55, Math.cos(a + TAU / 8) * .56], [0, 0, 0], GOLD, "metal"]]), ["box", [.74, .7, .74, .06], [0, .55, 0], [0, 0, 0], "#2f86a3", "wet"], ...[0, 1, 2, 3, 4].map((i) => ["ball", [.1, .07, .06], [-.24 + i * .12, .5 + Math.sin(i * 1.4) * .13, .37], [0, 0, 0], "#f1e04a", "glow"]), ["ball", [.03], [.29, .54, .42], [0, 0, 0], "#111111"], ["ball", [.09], [0, 1.1, 0], [0, 0, 0], "#7fe3ff", "glow"]] }),
  bubbler: () => ({ body: [["box", [.8, .3, .8, .08], [0, .15, 0], [0, 0, 0], "#e66aa0"], ["cyl", [.25, .32, .3, 14], [0, .42, 0], [0, 0, 0], "#f3ead6"], ["ball", [.05], [.3, .33, .3], [0, 0, 0], "#ffd02e"], ["ball", [.05], [-.3, .33, .3], [0, 0, 0], "#63bb2f"]], headAt: [0, .68, 0], head: [["cyl", [.05, .05, .24, 8], [0, 0, 0], [0, 0, 0], "#2f9bd6"], ["ring", [.2, .04], [0, .26, .05], [0, 0, 0], "#2f9bd6"], ["ball", [.18, .18, .03], [0, .26, .05], [0, 0, 0], "#bfeeff", "wet"], ["ball", [.09], [.18, .5, .08], [0, 0, 0], "#bfeeff", "wet"], ["ball", [.06], [-.12, .55, .02], [0, 0, 0], "#dff7ff", "wet"]] }),
  sprinkler: () => ({ body: [["box", [.7, .1, .7, .03], [0, .05, 0], [0, 0, 0], IRON, "metal"], ["cyl", [.24, .27, .56, 14], [0, .38, 0], [0, 0, 0], "#c91f1f", "wet"], ["cyl", [.275, .275, .22, 14], [0, .38, 0], [0, 0, 0], "#f3ead6"], ["cone", [.05, .16, 8], [0, .38, .29], [0, 0, .5], "#c91f1f"], ["cyl", [.1, .24, .16, 12], [0, .73, 0], [0, 0, 0], "#c91f1f", "wet"]], headAt: [0, .86, 0], head: [["cyl", [.05, .05, .12, 8], [0, 0, 0], [0, 0, 0], "#aeb4ba", "metal"], ["box", [.6, .06, .07, .02], [0, .07, 0], [0, 0, 0], "#aeb4ba", "metal"], ...[-1, 1].map((q) => ["cone", [.05, .12, 8], [q * .32, .1, 0], [0, 0, q * -.6], "#ff9a2e", "glow"])] }),
  duck: () => ({ body: [["ball", [.42, .3, .46], [0, .32, -.04], [0, 0, 0], "#ffd02e", "wet"], ["cone", [.16, .3, 8], [0, .52, -.46], [-.7, 0, 0], "#ffd02e", "wet"], ["ball", [.27, .26, .26], [0, .78, .18], [0, 0, 0], "#ffd02e", "wet"], ["ball", [.14, .045, .15], [0, .72, .46], [0, 0, 0], "#f2812a", "wet"], ...[-1, 1].flatMap((q) => [["ball", [.05, .065, .03], [q * .12, .86, .4], [0, 0, 0], "#111111", "wet"], ["ball", [.1, .18, .28], [q * .38, .4, -.08], [.2, 0, 0], "#f5bd18", "wet"]])] }),
  repairCrab: () => ({ body: [["box", [.84, .12, .84, .03], [0, .06, 0], [0, 0, 0], WOOD], ...four((a) => [["cyl", [.03, .03, .14, 6], [Math.sin(a + TAU / 8) * .5, .17, Math.cos(a + TAU / 8) * .5], [0, 0, 0], GOLD, "metal"]])], headAt: [0, .14, 0], head: [["ball", [.29, .16, .23], [0, .2, 0], [0, 0, 0], "#e0662a"], ...[-1, 1].flatMap((q) => [["cyl", [.02, .025, .14, 6], [q * .09, .37, .14], [0, 0, 0], "#e0662a"], ["ball", [.055], [q * .09, .46, .15], [0, 0, 0], "#f3efe2", "wet"], ["ball", [.03], [q * .09, .46, .19], [0, 0, 0], "#1a1410", "wet"], ["cap", [.035, .14], [q * .3, .24, .14], [1, 0, q * -.5], "#e0662a"], ...[0, 1, 2].map((i) => ["cap", [.025, .14], [q * .29, .09, .08 - i * .12], [0, 0, q * .8], "#b94c1c"])]), ["cyl", [.022, .022, .4, 7], [.36, .42, .24], [0, 0, 0], "#a87843"], ["box", [.24, .13, .13, .02], [.36, .62, .24], [0, 0, 0], "#aeb4ba", "metal"], ["dome", [.2, .13, .18], [0, .32, -.03], [0, 0, 0], "#ffd02e"], ["cyl", [.24, .24, .025, 14], [0, .33, 0], [0, 0, 0], "#ffd02e"]] }),
  coop: () => ({ body: [["box", [.86, .1, .8, .02], [0, .08, 0], [0, 0, 0], WOOD], ["box", [.76, .5, .66, .03], [0, .38, -.03], [0, 0, 0], "#b98a55"], ["cyl", [.16, .16, .03, 14], [0, .4, .31], [TAU / 4, 0, 0], "#2a1a10"], ...[-1, 1].map((q) => ["box", [.56, .07, .84, .02], [q * .22, .76, -.03], [0, 0, q * -.62], "#a33a2c"]), ["ball", [.12, .11, .12], [0, .39, .33], [0, 0, 0], "#fbfaf4"], ["ball", [.08], [0, .5, .37], [0, 0, 0], "#fbfaf4"], ["cone", [.03, .08, 5], [0, .49, .47], [TAU / 4, 0, 0], "#f2a02a"], ["ball", [.02, .05, .04], [0, .59, .37], [0, 0, 0], "#d9303a"], ...[-1, 1].map((q) => ["ball", [.014], [q * .045, .52, .44], [0, 0, 0], "#111111"]), ["box", [.24, .03, .26, .01], [0, .1, .47], [.4, 0, 0], WOOD]] }),
  hammock: () => ({ body: [...[-1, 1].map((q) => ["cyl", [.045, .055, .8, 8], [q * .43, .4, 0], [0, 0, q * -.12], WOOD]), ...[-3, -2, -1, 0, 1, 2, 3].map((i) => ["box", [.125, .03, .52, .01], [i * .115, .24 + i * i * .03, 0], [0, 0, i * .2], i % 2 ? "#f3ead6" : "#d97a4a"]), ["ball", [.09, .06, .18], [-.3, .52, 0], [0, 0, -.5], "#2f9bd6"], ...[-1, 1].map((q) => ["cyl", [.012, .012, .2, 5], [q * .4, .6, 0], [0, 0, q * .5], "#c7b283"])] }),
};
Object.assign(OWN_PARTS, EXTRA_BLOCKS); Object.assign(STATION_PARTS, EXTRA_STATIONS);
// A fire that only burns while the machine works.
const fireIn = (group, size, x, y, z) => { const f = flame(); f.name = "fire"; f.scale.set(size, size, size * .5); f.position.set(x, y, z); f.visible = false; group.add(f); group.userData.fire = f; };
const formCache = {};
export function makeBlock(id) {
  const def = BLOCKS[id], group = new T.Group();
  if (def.station) {
    group.add(sculpt(`station ${id}`, STATION_PARTS[id]));
    if (id === "campfire") group.add(flame()); if (id === "furnace") fireIn(group, .62, 0, .1, .42);
    return group;
  }
  if (OWN_PARTS[id]) {
    const p = OWN_PARTS[id]();
    group.add(sculpt(`own ${id}`, () => p.body));
    if (p.head) { const head = group.userData.head = sculpt(`own head ${id}`, () => p.head); head.position.set(...p.headAt); group.add(head); }
    if (id === "torch") { const f = flame(); f.scale.setScalar(.62); f.position.y = .66; group.add(f); } if (id === "generator") fireIn(group, .34, -.16, .2, .31);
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
  egg: (c) => [["ball", [.14, .18, .14], [0, .17, 0], [0, 0, .2], c, "wet"], ...[[.08, .22, .1], [-.09, .14, .09], [.02, .1, .13]].map((p) => ["ball", [.018], p, [0, 0, 0], "#c2a478"])],
  // Special items
  bandage: (c) => [["cyl", [.17, .17, .22, 16], [0, .17, 0], [TAU / 4, 0, 0], c], ["cyl", [.06, .06, .23, 10], [0, .17, 0], [TAU / 4, 0, 0], "#b9a98e"], ["box", [.3, .02, .2, .01], [.16, .02, 0], [0, 0, 0], c], ["box", [.13, .04, .01], [0, .25, .115], [0, 0, 0], "#d9303a"], ["box", [.04, .13, .01], [0, .25, .115], [0, 0, 0], "#d9303a"]],
  bomb: (c) => [["ball", [.2], [0, .2, 0], [0, 0, 0], c, "wet"], ["cyl", [.06, .07, .08, 10], [.05, .4, 0], [0, 0, -.25], "#4a4d52", "metal"], ["cyl", [.013, .013, .16, 6], [.11, .5, 0], [0, 0, -.6], "#d8c79c"], ["ball", [.045], [.16, .56, 0], [0, 0, 0], "#ffb02e", "glow"]],
  glueBomb: (c) => [["ball", [.2, .19, .2], [0, .19, 0], [0, 0, 0], c, "wet"], ["ball", [.09, .05, .08], [.1, .05, .14], [0, 0, 0], shade(c, .2), "wet"], ["ball", [.07, .1, .06], [-.13, .1, .12], [0, 0, 0], shade(c, .2), "wet"], ["cyl", [.05, .06, .07, 8], [0, .39, 0], [0, 0, 0], "#7a5535"], ["ball", [.03], [.06, .27, .17], [0, 0, 0], "#e4ffd6", "wet"]],
  fireBottle: (c) => [["cyl", [.11, .12, .28, 14], [0, .15, 0], [0, 0, 0], "#4e8a4a", "wet"], ["cyl", [.04, .11, .1, 12], [0, .34, 0], [0, 0, 0], "#4e8a4a", "wet"], ["cyl", [.04, .04, .1, 10], [0, .43, 0], [0, 0, 0], "#4e8a4a", "wet"], ["cyl", [.125, .125, .12, 14], [0, .15, 0], [0, 0, 0], "#f3e3bf"], ["cone", [.06, .2, 8], [0, .57, 0], [0, 0, 0], c, "glow"], ["cone", [.03, .1, 7], [0, .54, .03], [0, 0, 0], "#ffe27a", "glow"]],
  iceBall: (c) => [["ball", [.19], [0, .19, 0], [0, 0, 0], c, "wet"], ...[0, 1, 2, 3, 4, 5].map((i) => ["cone", [.05, .16, 5], [Math.sin(i) * .17, .2 + Math.cos(i * 1.9) * .13, Math.cos(i) * .17], [Math.cos(i) * 1.3, 0, -Math.sin(i) * 1.3], "#e6fbff", "wet"])],
  smoke: (c) => [["cyl", [.1, .1, .24, 12], [0, .12, 0], [0, 0, 0], "#4a5a6a"], ["cyl", [.105, .105, .05, 12], [0, .12, 0], [0, 0, 0], "#ffd02e"], ...[[0, .34, 0, .11], [.12, .4, .04, .09], [-.11, .42, 0, .1], [.02, .52, 0, .11]].map(([x, y, z, r]) => ["ball", [r], [x, y, z], [0, 0, 0], c])],
  conch: (c) => [["cone", [.17, .4, 12], [-.04, .17, 0], [0, .3, TAU / 4], c, "wet"], ["ball", [.18, .15, .15], [.12, .17, 0], [0, 0, 0], c, "wet"], ["ball", [.09, .11, .05], [.16, .15, .12], [0, .4, 0], "#d9707a", "wet"], ...[0, 1, 2].map((i) => ["cone", [.04, .1, 6], [.18 - i * .11, .32 - i * .03, 0], [0, 0, .2], shade(c, .3), "wet"])],
  soda: (c) => [["cyl", [.13, .13, .34, 16], [0, .19, 0], [0, 0, 0], c, "metal"], ["cyl", [.11, .11, .37, 16], [0, .19, 0], [0, 0, 0], "#d5dbe0", "metal"], ["box", [.08, .16, .02, .01], [0, .2, .13], [0, 0, .5], "#ffffff"], ["cyl", [.013, .013, .24, 6], [.05, .46, 0], [0, 0, -.25], "#ffd02e"]],
  bubbleShield: (c) => [["ball", [.23], [0, .23, 0], [0, 0, 0], c, "wet"], ["ball", [.06, .04, .03], [-.08, .34, .17], [0, 0, .6], "#ffffff", "glow"], ["ball", [.08], [.22, .08, .1], [0, 0, 0], shade(c, .4), "wet"]],
  gullWhistle: (c) => [["ball", [.13, .13, .08], [-.05, .14, 0], [0, 0, 0], "#aeb4ba", "metal"], ["box", [.24, .08, .1, .02], [.12, .21, 0], [0, 0, 0], "#aeb4ba", "metal"], ["ring", [.06, .015], [-.18, .22, 0], [0, 0, 0], "#d9303a"], ["cone", [.05, .26, 4], [-.05, .36, 0], [0, 0, .4], c], ["cone", [.04, .2, 4], [.04, .35, .02], [0, 0, -.2], c]],
  cookie: (c) => [["cyl", [.2, .2, .07, 18], [0, .2, 0], [TAU / 4 - .3, 0, 0], c], ...[[.07, .27], [-.08, .24], [.02, .14], [-.1, .13], [.12, .16]].map(([x, y]) => ["ball", [.03, .03, .02], [x, y, .04 + (.2 - y) * .3], [0, 0, 0], "#4a2a18"]), ["ball", [.05, .05, .02], [0, .21, .045], [0, 0, 0], "#63bb2f"]],
  pearlHome: (c) => [["dome", [.24, .1, .2], [0, .02, 0], [0, 0, 0], "#d98aa0", "wet"], ["ball", [.13], [0, .2, .02], [0, 0, 0], c, "wet"], ["ball", [.035], [-.04, .26, .12], [0, 0, 0], "#ffffff", "glow"], ["ball", [.24, .2, .04], [0, .24, -.17], [-.4, 0, 0], "#d98aa0", "wet"]],
  firework: (c) => [["cyl", [.09, .09, .34, 12], [0, .3, 0], [0, 0, 0], c], ["cyl", [.095, .095, .07, 12], [0, .3, 0], [0, 0, 0], "#ffd02e"], ["cone", [.12, .16, 12], [0, .55, 0], [0, 0, 0], "#2f9bd6"], ["cyl", [.013, .013, .3, 6], [.05, .08, 0], [0, 0, 0], "#a87843"], ["ball", [.04], [0, .11, 0], [0, 0, 0], "#ffb02e", "glow"]],
  medusa: (c) => [["ball", [.18, .22, .09], [0, .24, 0], [0, 0, 0], c], ...[-1, 1].map((q) => ["ball", [.045, .03, .03], [q * .07, .27, .08], [0, 0, 0], "#d8f24a", "glow"]), ["box", [.1, .02, .02], [0, .14, .08], [0, 0, 0], "#3d4438"], ...[-2, -1, 0, 1, 2].map((i) => ["cap", [.025, .14], [i * .075, .45 - Math.abs(i) * .04, 0], [0, 0, -i * .35], shade(c, i % 2 * .15), "wet"])],
  log: (c) => [["cyl", [.11, .12, .5, 10], [0, .12, 0], [0, .4, TAU / 4], c], ["cyl", [.095, .095, .51, 10], [0, .12, 0], [0, .4, TAU / 4], shade(c, .4)], ["cyl", [.04, .05, .16, 7], [.05, .24, .02], [.5, 0, -.4], shade(c, -.15)]],
  rock: (c) => [["ball", [.2, .15, .17], [-.04, .13, 0], [.2, .4, .1], c], ["ball", [.13, .11, .12], [.14, .1, .07], [0, .8, .4], shade(c, -.15)], ["ball", [.09, .07, .09], [-.1, .08, .15], [0, 0, 0], shade(c, .15)]],
  pile: (c) => [["dome", [.25, .19, .23], [0, 0, 0], [0, 0, 0], c], ["dome", [.13, .1, .12], [.15, 0, .12], [0, 0, 0], shade(c, -.1)], ["ball", [.03], [-.17, .03, .17], [0, 0, 0], shade(c, .1)]],
  gem: (c) => [["cone", [.11, .2, 6], [0, .27, 0], [0, 0, 0], c, "wet"], ["cyl", [.11, .07, .16, 6], [0, .09, 0], [0, 0, 0], shade(c, -.15), "wet"], ["cone", [.07, .22, 6], [.14, .1, .06], [.2, 0, -.5], shade(c, .15), "wet"], ["cone", [.06, .17, 6], [-.13, .08, .07], [.2, 0, .5], shade(c, .05), "wet"]],
  ingot: (c, s = "metal") => [["box", [.36, .1, .17, .025], [0, .05, .08], [0, .1, 0], c, s], ["box", [.36, .1, .17, .025], [0, .05, -.11], [0, -.05, 0], shade(c, -.1), s], ["box", [.36, .1, .17, .025], [0, .15, -.02], [0, .3, 0], shade(c, .1), s]],
  fish: (c) => [["ball", [.23, .1, .075], [0, .12, 0], [0, .3, 0], c, "wet"], ["ball", [.18, .06, .076], [.01, .09, .01], [0, .3, 0], shade(c, .5), "wet"], ["cone", [.1, .14, 4], [-.24, .12, .075], [0, .3, -TAU / 4], shade(c, -.2), "wet"], ["cone", [.05, .1, 4], [0, .22, 0], [0, .3, .3], shade(c, -.2), "wet"], ["ball", [.018], [.15, .14, .035], [0, 0, 0], "#111111", "wet"]],
  ball: (c) => [["ball", [.19, .175, .19], [0, .175, 0], [0, 0, .1], c, "wet"], ["cyl", [.018, .025, .08, 6], [.01, .37, 0], [0, 0, .3], "#4e6b2c"], ["ball", [.09, .015, .05], [.07, .36, .02], [0, .4, .2], "#5a9440"]],
  root: (c) => [["cone", [.09, .42, 10], [0, .14, 0], [0, .4, TAU / 4 + .15], c, "wet"], ["ball", [.09, .08, .09], [-.19, .17, .08], [0, 0, 0], c, "wet"], ...[-1, 0, 1].map((i) => ["ball", [.1, .02, .035], [-.3, .2 + i * .02, .12 + i * .05], [0, i * .5 + .4, -.3], "#5a9440"])],
  seeds: (c) => [["ball", [.16, .18, .13], [0, .17, 0], [0, 0, 0], "#c2a878"], ["cyl", [.09, .05, .08, 10], [0, .36, 0], [0, 0, 0], "#b1966a"], ["ring", [.065, .02], [0, .325, 0], [TAU / 4, 0, 0], "#8b5a2b"], ["ball", [.075, .075, .03], [0, .17, .125], [0, 0, 0], c, "wet"], ["ball", [.03, .04, .025], [.2, .04, .12], [0, 0, .5], c], ["ball", [.03, .04, .025], [-.17, .04, .16], [0, 0, -.5], c]],
  bowl: (c) => [["dome", [.24, .19, .24], [0, .2, 0], [Math.PI, 0, 0], "#8a5c36"], ["ring", [.235, .022], [0, .2, 0], [TAU / 4, 0, 0], "#a87345"], ["cyl", [.22, .22, .03, 18], [0, .195, 0], [0, 0, 0], c, "wet"], ["ball", [.05, .03, .05], [.07, .22, .05], [0, 0, 0], shade(c, .4), "wet"], ["ball", [.04, .025, .04], [-.08, .215, -.03], [0, 0, 0], "#5a9440"], ["ball", [.045, .03, .045], [-.03, .22, .11], [0, 0, 0], shade(c, -.25), "wet"]],
};
Object.assign(ITEM_PARTS, EXTRA_ITEMS);
export const makeItem = (id) => sculpt(`item ${id}`, () => ITEM_PARTS[ITEMS[id].shape](ITEMS[id].color));

/* ---------- Weapons and armor ---------- */

// Weapons and trinkets with a shape of their own.
const GEAR_LOOKS = {
  slingshot: (c) => [["cyl", [.035, .04, .4, 8], [0, .02, 0], [0, 0, 0], c], ...[-1, 1].flatMap((q) => [["cap", [.03, .22], [q * .1, .3, 0], [0, 0, q * -.5], c], ["cyl", [.01, .01, .2, 5], [q * .09, .42, -.06], [0, q * .6, TAU / 4], "#d9303a"]]), ["box", [.09, .07, .03, .01], [0, .42, -.12], [0, 0, 0], "#5a3a20"]],
  paddle: () => [["cyl", [.03, .035, .8, 8], [0, .2, 0], [0, 0, 0], "#a87843"], ["box", [.24, .46, .05, .02], [0, .78, 0], [0, 0, 0], "#b98a55"], ["cone", [.09, .2, 4], [.07, 1.06, 0], [0, 0, -.3], "#b98a55"], ["box", [.25, .08, .055, .01], [0, .66, 0], [0, 0, 0], "#d9303a"], ["ring", [.04, .015], [0, .5, 0], [TAU / 4, 0, 0], "#c7b283"]],
  pan: () => [["cyl", [.03, .035, .4, 8], [0, .1, 0], [0, 0, 0], "#3a2618"], ["cyl", [.25, .22, .07, 20], [0, .53, 0], [TAU / 4, 0, 0], "#3c4046", "metal"], ["cyl", [.21, .21, .02, 20], [0, .53, .035], [TAU / 4, 0, 0], "#5b6067", "metal"], ["ball", [.09, .09, .02], [.03, .55, .045], [0, 0, 0], "#fbfaf4"], ["ball", [.04, .04, .025], [.03, .55, .06], [0, 0, 0], "#ffb52e", "wet"]],
  swordfish: () => [["ball", [.1, .3, .08], [0, .28, 0], [0, 0, 0], "#3f6f9a", "wet"], ["ball", [.07, .26, .07], [.03, .27, .02], [0, 0, 0], "#dfe9ee", "wet"], ["cone", [.035, .7, 6], [0, .88, 0], [0, 0, 0], "#aebfca", "wet"], ["cone", [.12, .2, 4], [0, -.1, 0], [0, 0, 0], "#2f5577", "wet"], ["cone", [.05, .2, 4], [-.12, .32, 0], [0, 0, .9], "#2f5577", "wet"], ...[-1, 1].map((q) => ["ball", [.03], [.02, .46, q * .07], [0, 0, 0], "#111111", "wet"])],
  blunderbuss: (c) => [["box", [.08, .1, .34, .02], [0, 0, -.1], [.2, 0, 0], "#6b4629"], ["cyl", [.05, .05, .5, 10], [0, .06, .24], [TAU / 4, 0, 0], c, "metal"], ["cyl", [.13, .05, .16, 14], [0, .06, .54], [TAU / 4, 0, 0], c, "metal"], ["cyl", [.1, .1, .02, 12], [0, .06, .615], [TAU / 4, 0, 0], "#14110f"]],
  iceStaff: (c) => [["cyl", [.028, .034, 1.05, 8], [0, .22, 0], [0, 0, 0], "#6f86a0"], ["cone", [.09, .26, 6], [0, .92, 0], [0, 0, 0], "#bff1ff", "glow"], ["cone", [.09, .14, 6], [0, .73, 0], [Math.PI, 0, 0], "#bff1ff", "glow"], ...[-1, 1].map((q) => ["cap", [.025, .22], [q * .12, .82, 0], [0, 0, q * -.4], c, "wet"])],
  anchor: () => [["cyl", [.05, .05, .95, 10], [0, .32, 0], [0, 0, 0], "#4a5360", "metal"], ["ring", [.09, .03], [0, -.2, 0], [0, 0, 0], "#6f7a88", "metal"], ["box", [.44, .07, .07, .02], [0, .02, 0], [0, 0, 0], "#4a5360", "metal"], ...[-1, 1].flatMap((q) => [["cap", [.05, .26], [q * .15, .78, 0], [0, 0, q * 1.1], "#4a5360", "metal"], ["cone", [.1, .2, 4], [q * .32, .66, 0], [Math.PI, 0, q * -.3], "#6f7a88", "metal"]]), ["ball", [.07, .05, .06], [.06, .5, .04], [0, 0, 0], "#4d7a3a"]],
  trident: (c) => [["cyl", [.028, .03, 1.15, 8], [0, .28, 0], [0, 0, 0], "#c98f2a", "metal"], ["box", [.32, .05, .05, .02], [0, .84, 0], [0, 0, 0], c, "metal"], ...[-1, 0, 1].map((q) => ["cone", [.045, q ? .26 : .36, 5], [q * .14, q ? .98 : 1.03, 0], [0, 0, 0], q ? c : "#fff3a0", q ? "metal" : "glow"])],
  rocket: () => [["cyl", [.12, .12, .85, 14], [0, .1, .1], [TAU / 4, 0, 0], "#5f7a4a"], ["cyl", [.15, .12, .1, 14], [0, .1, .55], [TAU / 4, 0, 0], "#3f5232"], ["cyl", [.1, .1, .02, 12], [0, .1, .605], [TAU / 4, 0, 0], "#14110f"], ["cone", [.08, .16, 10], [0, .1, .62], [TAU / 4, 0, 0], "#d9303a"], ["box", [.06, .16, .07, .02], [0, -.05, .05], [0, 0, 0], "#3a2618"], ["box", [.05, .08, .14, .01], [-.12, .22, .15], [0, 0, 0], "#26282b"]],
  snorkel: () => [["box", [.34, .17, .08, .05], [-.03, .2, 0], [0, 0, 0], "#2f9bd6", "wet"], ["box", [.28, .11, .03, .03], [-.03, .2, .04], [0, 0, 0], "#c9f1ff", "wet"], ["cyl", [.03, .03, .42, 8], [.2, .3, 0], [0, 0, 0], "#ffd02e"], ["cap", [.03, .1], [.13, .07, .03], [0, 0, TAU / 4], "#ffd02e"], ["cyl", [.04, .04, .05, 8], [.2, .51, 0], [0, 0, 0], "#d9303a"]],
  flippers: () => [-1, 1].flatMap((q) => [["box", [.16, .05, .34, .02], [q * .13, .05, .08], [.1, q * .15, 0], "#63bb2f", "wet"], ["ball", [.07, .07, .1], [q * .12, .09, -.14], [0, 0, 0], "#3b7d17", "wet"], ["box", [.025, .06, .3, .01], [q * .13, .08, .09], [.1, q * .15, 0], "#3b7d17"]]),
  runningShoes: () => [-1, 1].flatMap((q) => [["box", [.13, .06, .34, .02], [q * .1, .03, 0], [0, 0, 0], "#ffffff"], ["box", [.12, .1, .22, .04], [q * .1, .1, -.04], [0, 0, 0], "#d9303a"], ["ball", [.06, .05, .09], [q * .1, .08, .1], [0, 0, 0], "#d9303a"], ["box", [.125, .02, .1], [q * .1, .13, -.03], [.4, 0, 0], "#ffd02e"]]),
  spikeShell: () => [["dome", [.24, .2, .24], [0, .03, 0], [0, 0, 0], "#5c7a45", "wet"], ...[[0, .25, 0, 0, 0], ...[0, 1, 2, 3, 4].map((i) => [Math.sin(i * TAU / 5) * .16, .18, Math.cos(i * TAU / 5) * .16, Math.cos(i * TAU / 5) * .8, -Math.sin(i * TAU / 5) * .8])].map(([x, y, z, a, b]) => ["cone", [.045, .18, 6], [x, y + .04, z], [a, 0, b], "#e8e2cf"])],
  luckyCoin: () => [["cyl", [.2, .2, .05, 22], [0, .21, 0], [TAU / 4 - .15, .3, 0], GOLD, "metal"], ["ring", [.18, .02], [0, .21, .02], [-.15, .3, 0], "#fff0a8", "metal"], ["ball", [.05, .07, .02], [.01, .25, .045], [0, .3, 0], "#fff0a8", "metal"], ["ball", [.05, .07, .02], [.01, .17, .045], [0, .3, 0], "#fff0a8", "metal"]],
  angryMask: () => [["ball", [.2, .24, .09], [0, .25, 0], [0, 0, 0], "#b5301f"], ...[-1, 1].flatMap((q) => [["ball", [.055, .035, .03], [q * .08, .29, .085], [0, 0, q * .4], "#fff3a0", "glow"], ["box", [.12, .035, .03, .01], [q * .08, .36, .08], [0, 0, q * .4], "#1c1613"], ["cone", [.04, .16, 6], [q * .15, .48, 0], [0, 0, q * -.4], "#e8e2cf"]]), ["box", [.18, .06, .03, .01], [0, .13, .08], [0, 0, 0], "#1c1613"], ...[-1, 0, 1].map((i) => ["cone", [.022, .05, 4], [i * .05, .13, .1], [Math.PI, 0, 0], "#fffbe8"])],
  heartNecklace: () => [["ring", [.17, .015], [0, .32, 0], [0, 0, 0], GOLD, "metal"], ...[-1, 1].map((q) => ["ball", [.075, .08, .05], [q * .055, .15, .03], [0, 0, q * .4], "#e2323b", "wet"]), ["cone", [.115, .16, 10], [0, .06, .03], [Math.PI, 0, 0], "#e2323b", "wet"]],
  vampireTooth: () => [["ring", [.16, .014], [0, .34, 0], [0, 0, 0], "#5a3a20"], ["cone", [.07, .28, 8], [0, .1, .02], [Math.PI, 0, 0], "#fffbe8", "wet"], ["cyl", [.075, .07, .06, 8], [0, .25, .02], [0, 0, 0], GOLD, "metal"], ["ball", [.03], [0, .02, .05], [0, 0, 0], "#c1121f", "wet"]],
  starCompass: (c) => [["cyl", [.21, .21, .07, 22], [0, .21, 0], [TAU / 4 - .3, 0, 0], GOLD, "metal"], ["cyl", [.17, .17, .075, 22], [0, .21, .003], [TAU / 4 - .3, 0, 0], "#1b2c55"], ["cone", [.035, .14, 4], [.03, .27, .06], [-.3, 0, -.5], "#ff5b4a", "glow"], ["cone", [.035, .14, 4], [-.03, .15, .025], [-.3, 0, Math.PI - .5], c, "glow"]],
};
Object.assign(GEAR_LOOKS, EXTRA_GEAR);
export function makeGear(id) { // weapons point up, with the hand at (0, 0, 0)
  const g = GEAR[id], c = ITEMS[g.mat].color, s = { wood: "matte", stone: "matte", ruby: "wet", crystal: "wet" }[g.mat] || "metal";
  return sculpt(`gear ${id}`, () => GEAR_LOOKS[id]?.(c) || ({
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
const bootGeo = (id) => sculpt(`boot ${id}`, () => { const g = GEAR[id], c = ITEMS[g.mat].color, s = { wood: "matte", stone: "matte", ruby: "wet", crystal: "wet" }[g.mat] || "metal"; return [["box", [.18, .2, .2, .04], [0, -.1, -.01], [0, 0, 0], c, s], ["box", [.19, .1, .3, .04], [0, -.2, .05], [0, 0, 0], shade(c, -.18), s]]; });

/* ---------- The player: torn clothes until you wear armor ---------- */

// Everything you can choose for your own character.
export const STYLE = {
  skin: ["#f3cda8", "#e3ae84", "#c98f68", "#a06a42", "#74492c", "#4c2f1e", "#7fc95a", "#6fb0e6"],
  hair: ["Spiky", "Short", "Long", "Bun", "Mohawk", "Curly", "Bald"],
  hairColor: ["#3a2618", "#15110f", "#8a4f24", "#d9a441", "#c8452a", "#e8e4dc", "#3f8fd8", "#e66aa0"],
  face: ["Nothing", "Beard", "Moustache", "Glasses", "Eye patch", "Freckles"],
  hat: ["Nothing", "Bandana", "Captain", "Straw hat", "Rubber duck", "Crown"],
  shirt: ["#b8ad94", "#d9303a", "#2f9bd6", "#63bb2f", "#ffc72e", "#8e4fb0", "#2c3542", "#e8873a"],
  pants: ["#4d5a63", "#7a5535", "#26303c", "#8d1620", "#3b7d17", "#d8c79c"],
};
export const LOOK = { skin: 2, hair: 0, hairColor: 0, face: 1, hat: 0, shirt: 0, pants: 0 };
export const fixLook = (look = {}) => Object.fromEntries(Object.keys(LOOK).map((k) => [k, Number.isInteger(look?.[k]) && look[k] >= 0 && look[k] < STYLE[k].length ? look[k] : LOOK[k]]));

const HAIR = {
  Spiky: (c) => [["dome", [.215, .2, .215], [0, .06, -.02], [-.2, 0, 0], c], ...[-.13, -.04, .05, .13].map((x, i) => ["cone", [.06, .15, 5], [x, .15, .15 - Math.abs(x) * .4], [1.9, 0, x * 2 + i * .1], shade(c, .06)]), ["cone", [.07, .16, 5], [0, .24, -.1], [-.7, 0, .3], c]],
  Short: (c) => [["dome", [.215, .19, .215], [0, .06, -.02], [-.25, 0, 0], c], ["ball", [.1, .04, .06], [-.06, .19, .13], [0, 0, .3], shade(c, .06)]],
  Long: (c) => [["dome", [.22, .2, .22], [0, .06, -.02], [-.2, 0, 0], c], ["box", [.36, .36, .1, .05], [0, -.08, -.17], [.1, 0, 0], c], ...[-1, 1].map((q) => ["cap", [.05, .2], [q * .19, -.04, -.03], [0, 0, 0], shade(c, .06)])],
  Bun: (c) => [["dome", [.215, .19, .215], [0, .06, -.02], [-.25, 0, 0], c], ["ball", [.1], [0, .29, -.08], [0, 0, 0], c], ["ring", [.06, .02], [0, .22, -.06], [TAU / 4 - .4, 0, 0], "#d9303a"]],
  Mohawk: (c) => [-2, -1, 0, 1, 2].map((i) => ["cone", [.06, .22, 5], [0, .27 - i * i * .022, i * .075], [i * .3, 0, 0], c]),
  Curly: (c) => Array.from({ length: 16 }, (_, i) => { const a = i * 2.4, r = .06 + i * .009; return ["ball", [.085], [Math.sin(a) * r * 1.15, .24 - i * .011, Math.cos(a) * r - .05], [0, 0, 0], shade(c, i % 2 * .08)]; }),
  Bald: () => [],
};
const FACE = {
  Nothing: () => [], Beard: (c) => [["ball", [.13, .055, .08], [0, -.13, .1], [0, 0, 0], shade(c, .05)]],
  Moustache: (c) => [-1, 1].map((q) => ["ball", [.055, .022, .03], [q * .045, -.055, .19], [0, 0, q * -.3], c]),
  Glasses: () => [...[-1, 1].map((q) => ["ring", [.058, .012], [q * .075, .04, .2], [0, 0, 0], "#1c1613"]), ["box", [.05, .012, .012], [0, .045, .21], [0, 0, 0], "#1c1613"]],
  "Eye patch": () => [["ball", [.055, .055, .03], [-.075, .04, .188], [0, 0, 0], "#15120f"], ["ring", [.2, .01], [0, .06, 0], [TAU / 4 - .1, .25, 0], "#15120f"]],
  Freckles: () => [-1, 1].flatMap((q) => [[.1, -.02], [.12, -.045], [.075, -.04]].map(([x, y]) => ["ball", [.009], [q * x, y, .172], [0, 0, 0], "#8a4f2a"])),
};
const HAT = {
  Nothing: () => [], Bandana: () => [["dome", [.225, .17, .225], [0, .07, 0], [-.15, 0, 0], "#d9303a"], ["ball", [.05], [0, .06, -.23], [0, 0, 0], "#b9222c"], ...[-1, 1].map((q) => ["cone", [.05, .16, 4], [q * .05, -.03, -.25], [Math.PI - .2, 0, q * .3], "#d9303a"]), ...[-1, 0, 1].map((i) => ["ball", [.02], [i * .1, .15, .185 - Math.abs(i) * .03], [0, 0, 0], "#ffffff"])],
  Captain: () => [["ball", [.36, .07, .23], [0, .13, 0], [0, 0, 0], "#1f1d24"], ["dome", [.2, .18, .19], [0, .14, 0], [0, 0, 0], "#1f1d24"], ["ring", [.2, .018], [0, .17, 0], [TAU / 4, 0, 0], GOLD, "metal"], ["ball", [.05, .05, .015], [0, .21, .18], [0, 0, 0], "#e8e2cf"]],
  "Straw hat": () => [["cyl", [.36, .37, .025, 20], [0, .13, 0], [0, 0, 0], "#e0bd66"], ["dome", [.2, .16, .2], [0, .14, 0], [0, 0, 0], "#e0bd66"], ["cyl", [.205, .21, .05, 18], [0, .17, 0], [0, 0, 0], "#d9303a"]],
  "Rubber duck": () => [["ball", [.13, .1, .16], [0, .29, -.02], [0, 0, 0], "#ffd02e", "wet"], ["ball", [.09], [0, .42, .06], [0, 0, 0], "#ffd02e", "wet"], ["ball", [.045, .02, .05], [0, .4, .15], [0, 0, 0], "#f2812a", "wet"], ...[-1, 1].map((q) => ["ball", [.016], [q * .04, .445, .13], [0, 0, 0], "#111111"])],
  Crown: () => [["cyl", [.17, .15, .1, 14], [0, .23, 0], [0, 0, 0], GOLD, "metal"], ...[0, 1, 2, 3, 4].map((i) => ["cone", [.05, .13, 5], [Math.sin(i * TAU / 5) * .13, .33, Math.cos(i * TAU / 5) * .13], [0, 0, 0], GOLD, "metal"]), ["ball", [.03], [0, .23, .16], [0, 0, 0], "#e2323b", "glow"]],
};
Object.assign(HAT, EARNED_HATS);
// dress: clothes you earned, { outfit, hat }. They go over your own look.
export function makePlayer(style, dress = {}) {
  const look = fixLook(style), outfit = Object.hasOwn(OUTFITS, dress.outfit || "") ? OUTFITS[dress.outfit] : null, hat = Object.hasOwn(EARNED_HATS, dress.hat || "") ? dress.hat : STYLE.hat[look.hat];
  const SKIN = STYLE.skin[look.skin], SHIRT = outfit?.shirt || STYLE.shirt[look.shirt], PANTS = outfit?.pants || STYLE.pants[look.pants], id = `${Object.values(look).join(".")} ${outfit ? dress.outfit : ""} ${hat}`, hair = STYLE.hairColor[look.hairColor];
  const g = new T.Group(), u = g.userData;
  u.body = new T.Group(); g.add(u.body);
  u.body.add(sculpt(`player body ${id}`, () => [
    ["box", [.4, .38, .26, .09], [0, .52, 0], [0, 0, 0], SHIRT], ["box", [.38, .16, .25, .06], [0, .33, 0], [0, 0, 0], PANTS],
    ...[-.16, -.08, 0, .08, .16].flatMap((x, i) => [["cone", [.05, .11 + (i % 2) * .05, 3], [x, .31, .125], [Math.PI, i, 0], SHIRT], ["cone", [.05, .1 + (i % 3) * .04, 3], [x, .31, -.125], [Math.PI, i, 0], SHIRT]]),
    ["box", [.11, .035, .02, .005], [.08, .6, .128], [0, 0, .5], SKIN], ["box", [.09, .03, .02, .005], [-.1, .48, .128], [0, 0, -.7], SKIN], ["box", [.13, .035, .02, .005], [.02, .55, -.128], [0, 0, -.4], SKIN],
    ["box", [.1, .1, .015, .004], [-.09, .61, .128], [0, 0, .15], "#7a5a48"], ["box", [.09, .08, .015, .004], [.1, .35, .125], [0, 0, -.2], "#7b6a4c"], ["ring", [.185, .022], [0, .4, 0], [TAU / 4, 0, 0], "#b59a63"],
    ["cyl", [.075, .08, .08, 10], [0, .73, 0], [0, 0, 0], SKIN], ...[-1, 1].map((q) => ["ball", [.1, .09, .1], [q * .21, .64, 0], [0, 0, 0], SHIRT]),
    ...(outfit ? [["box", [.42, .07, .28, .03], [0, .42, 0], [0, 0, 0], outfit.trim, outfit.shine], ["box", [.08, .3, .02, .008], [0, .55, .132], [0, 0, 0], outfit.trim, outfit.shine], ...[-1, 1].map((q) => ["ball", [.12, .06, .12], [q * .22, .7, 0], [0, 0, 0], outfit.trim, outfit.shine])] : []),
  ]));
  if (outfit?.cape) { u.cape = new T.Group(); u.cape.position.set(0, .7, -.15); u.cape.add(sculpt(`cape ${dress.outfit}`, () => [["box", [.46, .28, .03, .012], [0, -.14, -.02], [.1, 0, 0], outfit.cape], ["box", [.54, .3, .03, .012], [0, -.38, -.06], [.2, 0, 0], outfit.cape], ["box", [.56, .04, .035, .01], [0, -.52, -.09], [.2, 0, 0], outfit.trim, outfit.shine]])); u.body.add(u.cape); }
  u.head = new T.Group(); u.head.position.y = .88; u.body.add(u.head);
  u.head.add(sculpt(`player head ${id}`, () => [
    ["ball", [.2, .21, .2], [0, .02, 0], [0, 0, 0], SKIN], ["ball", [.035, .035, .04], [0, -.01, .2], [0, 0, 0], shade(SKIN, -.08)], ...[-1, 1].flatMap((q) => [["ball", [.045, .05, .03], [q * .075, .04, .175], [0, 0, 0], "#f4f1ea", "wet"], ["ball", [.024, .03, .02], [q * .075, .04, .197], [0, 0, 0], "#2a1d15", "wet"], ["box", [.08, .02, .02, .005], [q * .075, .1, .19], [0, 0, q * -.12], shade(hair, -.1)], ["ball", [.03, .045, .03], [q * .2, .01, 0], [0, 0, 0], SKIN]]),
    ["box", [.08, .014, .02, .004], [0, -.085, .18], [0, 0, 0], "#7a3f33"], ...FACE[STYLE.face[look.face]](hair),
  ]));
  // A hat covers the top of your hair; a helmet covers everything.
  u.hair = sculpt(`player hair ${id}`, () => [...(hat !== "Nothing" && !["Long"].includes(STYLE.hair[look.hair]) ? [["ball", [.205, .1, .205], [0, .02, -.025], [0, 0, 0], STYLE.hair[look.hair] === "Bald" ? SKIN : hair]] : HAIR[STYLE.hair[look.hair]](hair)), ...HAT[hat]()]);
  u.head.add(u.hair);
  u.legs = [-1, 1].map((q) => { const l = new T.Group(); l.position.set(q * .1, .27, 0); l.add(sculpt(`player leg ${id}`, () => [["cyl", [.085, .07, .17, 9], [0, -.06, 0], [0, 0, 0], PANTS], ...[0, 1, 2, 3].map((i) => ["cone", [.035, .07, 3], [Math.sin(i * 1.57) * .055, -.17, Math.cos(i * 1.57) * .055], [Math.PI, i, 0], PANTS]), ["cyl", [.05, .045, .12, 8], [0, -.17, 0], [0, 0, 0], SKIN], ["ball", [.065, .04, .11], [0, -.23, .035], [0, 0, 0], SKIN]])); g.add(l); return l; });
  u.hands = [-1, 1].map((q) => { const h = new T.Group(); h.add(sculpt(`player fist ${id}`, () => [["ball", [.095, .09, .1], [0, 0, 0], [0, 0, 0], SKIN], ...[-1, 0, 1].map((i) => ["ball", [.03, .035, .035], [i * .045, .015, .08], [0, 0, 0], shade(SKIN, .06)]), ["cyl", [.05, .055, .07, 8], [0, 0, -.09], [TAU / 4, 0, 0], "#d6ccb4"]])); h.position.set(q * .29, .45, .08); g.add(h); return h; });
  u.worn = {};
  return g;
}

/* ---------- Your own flag ---------- */
export const FLAG = { w: 96, h: 64 };
export function paintFlag(canvas, flag = {}, trim = "") { // your drawing with your name under it. trim: a border you earned
  const c = canvas.getContext("2d"), W = canvas.width = 384, H = canvas.height = 256;
  c.imageSmoothingEnabled = false; c.fillStyle = "#f3ead6"; c.fillRect(0, 0, W, H);
  const name = () => { if (trim) { c.strokeStyle = trim; c.lineWidth = 26; c.strokeRect(0, 0, W, H); c.strokeStyle = "#1c121660"; c.lineWidth = 3; c.strokeRect(14, 14, W - 28, H - 28); } if (!flag.name) return; c.font = "900 46px 'Arial Rounded MT Bold', 'Trebuchet MS', sans-serif"; c.textAlign = "center"; c.lineJoin = "round"; c.lineWidth = 12; c.strokeStyle = "#1c1216"; c.strokeText(flag.name, W / 2, H - 20, W - 24); c.fillStyle = "#ffffff"; c.fillText(flag.name, W / 2, H - 20, W - 24); };
  if (flag.art) { const i = new Image(); i.onload = () => { c.drawImage(i, 0, 0, W, H); name(); canvas.changed?.(); }; i.src = flag.art; }
  else { // until you draw your own: a duck skull
    c.fillStyle = "#22262e"; c.fillRect(0, 0, W, H); c.fillStyle = "#ffd02e";
    const dot = (x, y, a, b, color) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fill(); };
    c.save(); c.translate(192, 100); c.strokeStyle = "#f3ead6"; c.lineWidth = 16; c.lineCap = "round"; for (const q of [-1, 1]) { c.beginPath(); c.moveTo(-90 * q, -46); c.lineTo(90 * q, 66); c.stroke(); } dot(0, 0, 62, 56, "#ffd02e"); dot(0, 26, 44, 16, "#f2812a"); dot(-22, -14, 12, 15, "#22262e"); dot(22, -14, 12, 15, "#22262e"); c.restore();
  }
  name();
}
export function makeFlag(flag, side = 1, trim = "") { // side: which way it blows, -1 is left
  const g = new T.Group(), canvas = document.createElement("canvas"), t = new T.CanvasTexture(canvas); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  canvas.changed = () => { t.needsUpdate = true; };
  paintFlag(canvas, flag, trim); t.needsUpdate = true;
  g.add(sculpt("flag pole", () => [["cyl", [.05, .07, 3.3, 10], [0, 1.45, 0], [0, 0, 0], "#7a5535"], ["ball", [.1], [0, 3.15, 0], [0, 0, 0], GOLD, "metal"], ...[1.95, 3].map((y) => ["ring", [.07, .02], [0, y, 0], [TAU / 4, 0, 0], "#c7b283"]), ["ring", [.09, .04], [0, .1, 0], [TAU / 4, 0, 0], "#c7b283"]]));
  const cloth = new T.Mesh(new T.PlaneGeometry(1.65, 1.1, 14, 6), new T.MeshStandardMaterial({ map: t, side: T.DoubleSide, roughness: .9 }));
  cloth.geometry.translate(.86 * side, 0, 0); cloth.position.set(.04 * side, 2.48, 0); cloth.castShadow = true; g.add(cloth);
  const p = cloth.geometry.attributes.position, flat = Float32Array.from(p.array);
  g.userData.wave = (time) => { for (let i = 0; i < p.count; i++) { const x = Math.abs(flat[i * 3]), y = flat[i * 3 + 1]; p.setZ(i, Math.sin(x * 4.2 - time * 5) * .11 * x + Math.sin(x * 2 + y * 3 - time * 3.1) * .05 * x); p.setY(i, y - x * x * .05); } p.needsUpdate = true; cloth.geometry.computeVertexNormals(); };
  g.userData.dispose = () => { t.dispose(); cloth.geometry.dispose(); cloth.material.dispose(); };
  return g;
}
const skinMaterials = {};
const skinOf = (id) => skinMaterials[id] ||= new T.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: .6, color: SKINS[id].color, emissive: SKINS[id].glow, emissiveIntensity: SKINS[id].power });
export function dressPlayer(player, wear, skin) {
  const u = player.userData;
  for (const slot of ["weapon", "helmet", "chest", "boots"]) {
    const id = wear[slot];
    if (u.worn[slot]?.id === (id || undefined)) continue;
    for (const o of u.worn[slot]?.objects || []) o.removeFromParent();
    const objects = [];
    if (id && slot === "boots") for (const leg of u.legs) { const b = bootGeo(id); b.position.y = -.02; leg.add(b); objects.push(b); }
    else if (id) {
      const o = makeGear(id);
      if (slot === "weapon" && SKINS[skin]) o.traverse((q) => { if (q.isMesh) q.material = skinOf(skin); });
      if (slot === "weapon") { o.rotation.x = GEAR[id].kind === "bow" && id !== "iceStaff" ? 0 : .9; u.hands[1].add(o); }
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
const ringOf7 = (fn) => Array.from({ length: 7 }, (_, i) => fn(i * TAU / 7));
const LOOKS = {
  ...Object.fromEntries(["pirateRaft", "raidBarge", "archerShip", "cannonShip"].map((id, i) => [id, () => RAIDER_BOAT(i + 1, MONSTERS[id].size * 1.12)])),
  archerfish: (c, s = "wet") => ({
    body: [["ball", [.2, .26, .4], [0, .3, 0], [-.25, 0, 0], c, s], ["ball", [.17, .15, .34], [0, .2, .05], [-.25, 0, 0], "#e8eef0", s], ["cone", [.1, .26, 9], [0, .44, .42], [TAU / 4 - .45, 0, 0], shade(c, .15), s], ["ring", [.06, .025], [0, .5, .54], [-.45, 0, 0], "#d98a7a", s], ...[-1, 1].flatMap((q) => EYE(q * .14, .44, .2, .065)), ...[-.12, .04, .2].map((z) => ["ball", [.205, .2, .035], [0, .32 + z * .25, z], [-.25, 0, 0], shade(c, -.4), s]), ["box", [.03, .22, .3, .01], [0, .58, -.12], [-.5, 0, 0], shade(c, -.2), s]],
    limbs: [limb([["box", [.03, .36, .22, .01], [0, 0, -.12], [0, 0, 0], shade(c, -.2), s]], [0, .2, -.4], "y", .5, 8), ...[-1, 1].map((q) => limb([["box", [.2, .02, .14, .01], [q * .1, 0, 0], [0, 0, q * -.4], shade(c, .2), s]], [q * .17, .24, .08], "z", .5 * q, 9, 0))],
  }),
  shrimp: (c, s = "wet") => ({
    body: [...[0, 1, 2, 3, 4].map((i) => ["ball", [.2 - i * .02, .18 - i * .018, .15], [0, .36 - i * i * .018, .18 - i * .15], [i * .18, 0, 0], i % 2 ? shade(c, -.14) : c, s]), ["cone", [.09, .3, 7], [0, .46, .36], [TAU / 4 - .2, 0, 0], c, s], ...[-1, 1].flatMap((q) => [...EYE(q * .11, .52, .26, .05), ["cap", [.01, .5], [q * .16, .66, .3], [.7, 0, q * -.5], shade(c, .3)]]), ["box", [.3, .03, .2, .01], [0, .06, -.5], [.4, 0, 0], shade(c, .2), s]],
    limbs: [limb([["cap", [.05, .16], [0, 0, .08], [TAU / 4, 0, 0], c, s], ["ball", [.13, .12, .24], [0, .02, .32], [0, 0, 0], shade(c, .12), s], ["cone", [.05, .2, 6], [0, .1, .54], [TAU / 4, 0, 0], "#5a4a48", s]], [.24, .3, .2], "x", .2, 4), limb([["cap", [.035, .14], [0, 0, .06], [TAU / 4, 0, 0], c, s], ["ball", [.06, .05, .1], [0, 0, .2], [0, 0, 0], shade(c, .12), s]], [-.22, .3, .2], "x", .3, 5)],
  }),
  mortarClam: (c, s = "wet") => ({
    body: [["dome", [.46, .22, .42], [0, .26, 0], [Math.PI, 0, 0], c, s], ...ringOf7((a) => ["cap", [.035, .34], [Math.sin(a) * .28, .2, Math.cos(a) * .26], [Math.cos(a) * 1.1, 0, -Math.sin(a) * 1.1], shade(c, .22), s]), ["ball", [.38, .08, .34], [0, .28, 0], [0, 0, 0], "#f0c4c8", "wet"], ["cyl", [.13, .16, .3, 14], [0, .44, .06], [.35, 0, 0], "#3a3f46", "metal"], ["ring", [.13, .03], [0, .58, .11], [TAU / 4 + .35, 0, 0], GOLD, "metal"], ...EYE(-.2, .4, .22, .06), ...EYE(.2, .4, .22, .06)],
    limbs: [limb([["dome", [.46, .24, .42], [0, 0, .3], [0, 0, 0], shade(c, .08), s], ...[-.26, -.13, 0, .13, .26].map((x) => ["cap", [.03, .34], [x, .16 - x * x, .34], [TAU / 4, 0, x], shade(c, .26), s])], [0, .4, -.36], "x", .14, 2.4)].map((l) => ({ ...l, base: [-.75, 0, 0] })),
  }),
  slug: (c, s = "wet") => ({
    body: [["ball", [.27, .19, .44], [0, .18, -.05], [0, 0, 0], c, s], ["ball", [.32, .06, .5], [0, .05, -.05], [0, 0, 0], shade(c, .35), s], ["ball", [.17, .17, .18], [0, .3, .3], [0, 0, 0], c, s], ...[-1, 1].flatMap((q) => [["cap", [.025, .17], [q * .08, .5, .34], [.2, 0, q * -.25], c, s], ...EYE(q * .11, .62, .36, .055)]), ["ball", [.07, .025, .03], [0, .24, .46], [0, 0, 0], "#27401c"], ...[[.1, .35, -.1], [-.1, .36, .02], [.02, .36, -.26]].map((p) => ["ball", [.05, .03, .06], p, [0, 0, 0], "#f1a83a", s])],
    limbs: [limb([["cone", [.12, .34, 8], [0, 0, -.12], [-TAU / 4, 0, 0], shade(c, -.12), s]], [0, .13, -.4], "y", .5, 3)],
  }),
  rat: (c, s) => ({
    body: [["ball", [.2, .19, .32], [0, .24, -.04], [0, 0, 0], c, s], ["cone", [.15, .3, 9], [0, .27, .34], [TAU / 4, 0, 0], c, s], ["ball", [.035], [0, .27, .5], [0, 0, 0], "#e08a94"], ...[-1, 1].flatMap((q) => [["ball", [.1, .1, .03], [q * .12, .45, .16], [0, q * .4, 0], "#d99a9a"], ...EYE(q * .08, .34, .33, .035, "#a11f12")]), ["box", [.05, .06, .02], [0, .18, .46], [0, 0, 0], "#fffbe8"]],
    limbs: [...[-1, 1].flatMap((q) => [-1, 1].map((z) => limb([["cap", [.035, .07], [0, -.07, 0], [0, 0, 0], shade(c, -.2), s], ["ball", [.045, .025, .07], [0, -.13, .03], [0, 0, 0], "#d99a9a"]], [q * .13, .15, z * .16], "x", .8, 16, q * z))), limb([["cap", [.022, .4], [0, .04, -.24], [1.3, 0, 0], "#d99a9a"]], [0, .22, -.32], "y", .5, 9)],
  }),
  frog: (c, s = "wet") => ({
    body: [["ball", [.34, .26, .34], [0, .3, 0], [0, 0, 0], c, s], ["ball", [.29, .16, .28], [0, .22, .08], [0, 0, 0], shade(c, .55), s], ...[-1, 1].flatMap((q) => [["ball", [.1], [q * .16, .54, .14], [0, 0, 0], c, s], ...EYE(q * .16, .56, .2, .075, "#1a1410")]), ["box", [.36, .025, .04, .01], [0, .32, .32], [0, 0, 0], "#2c5a1a"], ...[[.12, .52, -.12], [-.15, .5, -.08], [0, .54, -.02]].map((p) => ["ball", [.05, .025, .05], p, [0, 0, 0], shade(c, -.25), s])],
    limbs: [...[-1, 1].map((q) => limb([["ball", [.11, .13, .2], [q * .04, 0, 0], [0, 0, 0], shade(c, -.1), s], ["box", [.17, .04, .26, .02], [q * .08, -.13, .12], [0, q * .4, 0], shade(c, -.2), s]], [q * .31, .17, -.1], "x", .35, 9, 0)), ...[-1, 1].map((q) => limb([["cap", [.045, .1], [0, -.08, 0], [0, 0, 0], c, s], ["ball", [.08, .025, .09], [0, -.15, .03], [0, 0, 0], shade(c, -.2), s]], [q * .2, .2, .24], "x", .3, 9, 1))],
  }),
  lobster: (c, s) => { const m = humanoid({ skin: c, shirt: c, pants: shade(c, -.25), surface: s, held: [["cyl", [.03, .03, .8, 7], [0, -.32, .2], [TAU / 4, 0, 0], "#7a5535"], ["cone", [.07, .26, 5], [0, -.32, .7], [TAU / 4, 0, 0], "#aeb4ba", "metal"]], head: [["ball", [.18, .17, .2], [0, 1, .03], [0, 0, 0], c, s], ...[-1, 1].flatMap((q) => [...EYE(q * .09, 1.13, .12, .055), ["cap", [.012, .5], [q * .12, 1.3, .1], [.5, 0, q * -.4], shade(c, .2), s]]), ["dome", [.19, .13, .2], [0, 1.08, -.03], [0, 0, 0], "#8a9096", "metal"], ["cone", [.05, .2, 5], [0, 1.28, -.05], [-.3, 0, 0], "#ffc72e"]], extra: [...[.48, .6, .72].map((y) => ["box", [.43, .05, .28, .02], [0, y, 0], [0, 0, 0], shade(c, .18), s]), ["ball", [.16, .06, .14], [0, .3, -.22], [.5, 0, 0], shade(c, -.1), s], ["ball", [.18, .04, .1], [0, .2, -.36], [.8, 0, 0], shade(c, .1), s]] });
    m.limbs[2].parts = [["cap", [.05, .16], [0, -.1, 0], [0, 0, 0], c, s], ["ball", [.14, .18, .12], [0, -.32, .04], [0, 0, 0], c, s], ["cone", [.06, .24, 6], [-.07, -.52, .06], [Math.PI, 0, 0], shade(c, .15), s], ["cone", [.06, .24, 6], [.08, -.52, .06], [Math.PI, 0, 0], shade(c, .15), s]]; return m; },
  pelican: (c, s) => { const m = LOOKS.gull(c, s); m.body.push(["ball", [.1, .12, .2], [0, .24, .48], [.2, 0, 0], "#f2a02a"], ["box", [.09, .03, .42, .01], [0, .33, .5], [0, 0, 0], "#e8832a"], ["ball", [.07, .09, .07], [0, .16, .46], [0, 0, 0], "#f3ead6"], ["ball", [.13, .05, .1], [0, .45, .2], [0, 0, 0], "#4a5a3a"], ["ring", [.12, .015], [0, .42, .24], [TAU / 4, 0, 0], "#26282b"]); return m; },
  starfish: (c, s) => ({
    body: [["ball", [.2, .14, .2], [0, .28, 0], [0, 0, 0], shade(c, .1), s], ...EYE(-.08, .4, .1, .055), ...EYE(.08, .4, .1, .055), ["box", [.1, .025, .02], [0, .31, .19], [0, 0, 0], "#5a2410"]],
    limbs: [{ ...limb([0, 1, 2, 3, 4].flatMap((i) => { const a = i * TAU / 5, x = Math.sin(a), z = Math.cos(a); return [["ball", [.13, .08, .3], [x * .27, 0, z * .27], [0, a, 0], c, s], ["ball", [.06, .06, .12], [x * .52, 0, z * .52], [0, a, 0], shade(c, -.12), s], ...[.18, .3, .42].map((r) => ["ball", [.03], [x * r, .075, z * r], [0, 0, 0], shade(c, .5), s])]; }), [0, .25, 0], "spin", 1, 7)}],
  }),
  seahorse: (c, s) => ({
    body: [["ball", [.18, .26, .2], [0, .52, 0], [0, 0, 0], c, s], ["ball", [.12, .2, .13], [0, .84, .08], [.3, 0, 0], c, s], ["ball", [.13, .13, .15], [0, 1.04, .15], [0, 0, 0], c, s], ["cyl", [.035, .055, .24, 8], [0, 1, .35], [TAU / 4, 0, 0], shade(c, .2), s], ...EYE(-.1, 1.09, .2, .045), ...EYE(.1, 1.09, .2, .045), ...[0, 1, 2, 3].map((i) => ["cone", [.04, .13, 4], [0, 1.18 - i * .13, .02 - i * .05], [-.7, 0, 0], "#d9303a", s]), ["cap", [.09, .16], [0, .28, -.04], [.4, 0, 0], shade(c, -.1), s], ["ring", [.12, .05], [0, .13, .08], [0, TAU / 4, 0], shade(c, -.15), s], ["box", [.2, .2, .14, .05], [0, .78, -.24], [0, 0, 0], "#5a5344"], ["ball", [.11], [0, .98, -.23], [0, 0, 0], "#6f8f62"], ["dome", [.12, .09, .12], [0, 1.02, -.23], [0, 0, 0], "#8a9096", "metal"], ...EYE(-.045, 1, -.125, .025, "#a11f12"), ...EYE(.045, 1, -.125, .025, "#a11f12")],
    limbs: [-1, 1].map((q) => limb([["box", [.2, .18, .03, .01], [q * .1, 0, 0], [0, 0, q * .3], "#ffe08a", s]], [q * .15, .58, -.02], "y", .8, 16, 0)),
  }),
  mimic: (c, s) => ({
    body: [["cyl", [.29, .31, .5, 14], [0, .4, 0], [0, 0, 0], c, s], ["ring", [.31, .03], [0, .26, 0], [TAU / 4, 0, 0], IRON, "metal"], ["ring", [.3, .03], [0, .6, 0], [TAU / 4, 0, 0], IRON, "metal"], ["ball", [.27, .05, .27], [0, .66, 0], [0, 0, 0], "#3a0d10"], ...Array.from({ length: 7 }, (_, i) => ["cone", [.035, .13, 5], [Math.sin((i - 3) * .42) * .27, .71, Math.cos((i - 3) * .42) * .27], [0, 0, 0], "#fffbe8"]), ["ball", [.08, .03, .22], [.02, .66, .26], [.4, 0, 0], "#d9434e", "wet"]],
    limbs: [{ ...limb([["cyl", [.27, .29, .16, 14], [0, .08, .28], [0, 0, 0], c, s], ["ring", [.29, .03], [0, .05, .28], [TAU / 4, 0, 0], IRON, "metal"], ...EYE(-.11, .1, .56, .07, "#d8c21a"), ...EYE(.11, .1, .56, .07, "#d8c21a"), ...[-2, -1, 0, 1, 2].map((i) => ["cone", [.035, .12, 5], [i * .09, -.03, .53 - Math.abs(i) * .04], [Math.PI, 0, 0], "#fffbe8"])], [0, .74, -.28], "x", .22, 9), base: [-.3, 0, 0] }, ...[-1, 1].map((q) => limb([["cap", [.05, .08], [0, -.07, 0], [0, 0, 0], shade(c, -.3), s], ["ball", [.09, .05, .12], [0, -.15, .03], [0, 0, 0], shade(c, -.4), s]], [q * .15, .2, 0], "x", .8, 11, q > 0 ? Math.PI : 0))],
  }),
  siren: (c, s) => ({
    body: [["box", [.3, .32, .2, .08], [0, .72, 0], [0, 0, 0], "#d9a98a", s], ...[-1, 1].map((q) => ["ball", [.085, .08, .06], [q * .08, .78, .09], [0, 0, 0], "#d98aa0", "wet"]), ["cone", [.2, .6, 12], [0, .36, -.03], [Math.PI, 0, 0], c, "wet"], ["ball", [.18, .12, .15], [0, .56, 0], [0, 0, 0], c, "wet"], ["ball", [.16, .17, .16], [0, 1.02, .02], [0, 0, 0], "#d9a98a", s], ...EYE(-.06, 1.04, .15, .035, "#1f6f5a"), ...EYE(.06, 1.04, .15, .035, "#1f6f5a"), ["ball", [.035, .045, .02], [0, .94, .16], [0, 0, 0], "#7a1f2c"], ["dome", [.18, .17, .18], [0, 1.06, -.02], [-.2, 0, 0], "#c8452a"], ["box", [.32, .5, .1, .05], [0, .86, -.15], [.1, 0, 0], "#c8452a"], ["ring", [.15, .02], [0, 1.14, 0], [TAU / 4 - .2, 0, 0], GOLD, "metal"]],
    limbs: [limb([["ball", [.24, .03, .14], [0, -.02, .12], [0, 0, 0], shade(c, .2), "wet"], ["cap", [.07, .14], [0, 0, 0], [TAU / 4, 0, 0], c, "wet"]], [0, .1, .02], "y", .5, 5), ...[-1, 1].map((q) => ({ ...limb([["cap", [.045, .24], [0, -.12, 0], [0, 0, 0], "#d9a98a", s], ["ball", [.05], [0, -.28, 0], [0, 0, 0], "#d9a98a", s]], [q * .2, .84, 0], "x", .4, 4, q), base: [-1.1, 0, q * .5] }))],
  }),
  penguin: (c, s) => ({
    body: [["ball", [.27, .38, .25], [0, .44, 0], [0, 0, 0], c, s], ["ball", [.21, .31, .14], [0, .41, .14], [0, 0, 0], "#f4f1ea", s], ["ball", [.2, .18, .19], [0, .84, .02], [0, 0, 0], c, s], ["cone", [.06, .18, 7], [0, .82, .25], [TAU / 4, 0, 0], "#f2a02a"], ...[-1, 1].flatMap((q) => [...EYE(q * .08, .9, .16, .05, "#a11f12"), ["box", [.1, .025, .03, .008], [q * .08, .97, .19], [0, 0, q * .45], "#0f1318"]]), ["ring", [.19, .035], [0, .7, .02], [TAU / 4, 0, 0], "#d9303a"], ["box", [.07, .2, .03, .01], [.1, .6, .22], [.2, 0, -.2], "#d9303a"]],
    limbs: [...[-1, 1].map((q) => limb([["ball", [.05, .22, .11], [q * .03, -.16, 0], [0, 0, q * .3], shade(c, -.15), s]], [q * .26, .6, 0], "z", .5 * q, 12, 0)), ...[-1, 1].map((q) => limb([["ball", [.1, .04, .15], [0, -.03, .06], [0, 0, 0], "#f2a02a"]], [q * .12, .08, 0], "x", .6, 11, q > 0 ? Math.PI : 0))],
  }),
  octopus: (c, s = "wet") => ({
    body: [["ball", [.34, .36, .34], [0, .72, -.04], [-.15, 0, 0], c, s], ["ball", [.27, .2, .27], [0, .44, 0], [0, 0, 0], shade(c, .12), s], ...[-1, 1].flatMap((q) => [...EYE(q * .14, .56, .23, .08, "#1a1410"), ["box", [.15, .035, .05, .01], [q * .14, .66, .27], [0, 0, q * .4], shade(c, -.3), s]]), ["ball", [.06, .06, .05], [0, .42, .27], [0, 0, 0], shade(c, -.4), s], ...[[.2, .86, .1], [-.18, .92, .06], [.02, 1.02, .08], [-.24, .74, -.1]].map((p) => ["ball", [.05, .05, .03], p, [0, 0, 0], shade(c, .35), s])],
    limbs: Array.from({ length: 8 }, (_, i) => ({ ...limb([["cap", [.075, .2], [0, -.08, .1], [-.9, 0, 0], c, s], ["cap", [.055, .2], [0, -.2, .3], [-1.4, 0, 0], shade(c, .1), s], ["ball", [.05], [0, -.18, .45], [0, 0, 0], shade(c, .35), s]], [Math.sin(i * TAU / 8) * .18, .36, Math.cos(i * TAU / 8) * .18], "x", .28, 5, i * 1.7), base: [0, i * TAU / 8, 0] })),
  }),
  shark: (c, s = "wet") => ({
    body: [["ball", [.29, .32, .5], [0, .62, 0], [0, 0, 0], c, s], ["ball", [.24, .2, .44], [0, .5, .04], [0, 0, 0], "#dfe6ea", s], ["cone", [.22, .36, 10], [0, .7, .55], [TAU / 4 + .1, 0, 0], c, s], ["box", [.34, .1, .22, .04], [0, .5, .44], [.15, 0, 0], "#5a1218"], ...Array.from({ length: 8 }, (_, i) => ["cone", [.028, .1, 4], [(i - 3.5) * .045, i % 2 ? .55 : .46, .53 - Math.abs(i - 3.5) * .02], [i % 2 ? Math.PI : 0, 0, 0], "#ffffff"]), ...EYE(-.2, .78, .34, .045, "#111111"), ...EYE(.2, .78, .34, .045, "#111111"), ["cone", [.16, .36, 4], [0, 1.02, -.08], [-.4, 0, 0], shade(c, -.15), s], ["cone", [.12, .34, 4], [0, .8, -.56], [-.7, 0, 0], shade(c, -.15), s], ["cone", [.1, .24, 4], [0, .5, -.56], [-2.3, 0, 0], shade(c, -.15), s]],
    limbs: [...[-1, 1].map((q) => limb([["cap", [.075, .12], [0, -.11, 0], [0, 0, 0], shade(c, -.1), s], ["box", [.17, .08, .28, .03], [0, -.24, .06], [0, 0, 0], "#d9303a"]], [q * .16, .3, 0], "x", .7, 8, q > 0 ? Math.PI : 0)), ...[-1, 1].map((q) => limb([["cone", [.1, .34, 4], [q * .16, 0, -.04], [0, 0, q * -1.9], shade(c, -.1), s]], [q * .24, .56, .1], "z", .3, 6, q))],
  }),
  witch: (c, s) => humanoid({ skin: "#8fbf7a", shirt: c, pants: shade(c, -.25), surface: s, reach: .9, held: [["cyl", [.022, .028, 1, 7], [0, -.3, .1], [.2, 0, 0], "#5a3a20"], ["ball", [.09], [0, .22, .2], [0, 0, 0], "#c98bff", "glow"]], head: [["ball", [.16, .18, .16], [0, 1, .02], [0, 0, 0], "#8fbf7a", s], ["cone", [.035, .16, 6], [0, .98, .22], [TAU / 4 + .3, 0, 0], "#7aad66"], ...EYE(-.06, 1.04, .14, .04, "#7a1fb0"), ...EYE(.06, 1.04, .14, .04, "#7a1fb0"), ["cyl", [.33, .34, .03, 16], [0, 1.13, 0], [0, 0, 0], shade(c, -.35)], ["cone", [.19, .46, 12], [0, 1.36, -.03], [-.15, 0, .1], shade(c, -.35)], ["cyl", [.185, .195, .05, 14], [0, 1.17, 0], [0, 0, 0], "#ffc72e"], ...[-1, 1].map((q) => ["ball", [.05, .16, .03], [q * .15, .92, .02], [0, 0, q * .15], "#4d7a3a", "wet"])], extra: [["cone", [.3, .5, 12], [0, .4, 0], [0, 0, 0], c, s], ["box", [.42, .05, .27, .02], [0, .56, 0], [0, 0, 0], "#ffc72e"]] }),
  robot: (c, s = "metal") => ({
    body: [["box", [.56, .5, .42, .06], [0, .7, 0], [0, 0, 0], c, s], ["box", [.32, .2, .03, .02], [0, .72, .22], [0, 0, 0], "#26282b", "metal"], ...[-1, 0, 1].map((i) => ["ball", [.035], [i * .09, .72, .24], [0, 0, 0], ["#ff5b4a", "#ffc72e", "#63e05a"][i + 1], "glow"]), ["box", [.4, .28, .34, .05], [0, 1.12, 0], [0, 0, 0], shade(c, .15), s], ["box", [.3, .09, .03, .02], [0, 1.14, .175], [0, 0, 0], "#ff5b4a", "glow"], ["cyl", [.015, .015, .2, 6], [.1, 1.35, 0], [0, 0, 0], "#4a4d52", "metal"], ["ball", [.05], [.1, 1.46, 0], [0, 0, 0], "#ff5b4a", "glow"], ["box", [.5, .12, .36, .03], [0, .42, 0], [0, 0, 0], "#4a4d52", s], ...[[.2, .9, .215], [-.2, .9, .215], [.2, .52, .215], [-.2, .52, .215]].map((p) => ["ball", [.03], p, [0, 0, 0], "#b36a35", "metal"]), ["ball", [.12, .09, .02], [-.16, .6, .213], [0, 0, 0], "#a2592a"]],
    limbs: [...[-1, 1].map((q) => limb([["cyl", [.07, .07, .22, 8], [0, -.1, 0], [0, 0, 0], "#4a4d52", s], ["box", [.2, .12, .3, .03], [0, -.27, .04], [0, 0, 0], c, s]], [q * .16, .36, 0], "x", .5, 5, q > 0 ? Math.PI : 0)), ...[-1, 1].map((q) => limb([["cyl", [.06, .06, .34, 8], [0, -.17, 0], [0, 0, 0], "#4a4d52", s], ["box", [.22, .24, .22, .05], [0, -.44, 0], [0, 0, 0], shade(c, -.12), s], ["ball", [.11], [0, .02, 0], [0, 0, 0], shade(c, .15), s]], [q * .38, .9, 0], "x", .5, 5, q > 0 ? 0 : Math.PI))],
  }),
  duckKing: (c, s = "wet") => ({
    body: [["ball", [.44, .32, .5], [0, .4, -.04], [0, 0, 0], c, s], ["cone", [.16, .34, 8], [0, .62, -.5], [-.7, 0, 0], c, s], ["ball", [.28, .27, .27], [0, .9, .2], [0, 0, 0], c, s], ["ball", [.16, .05, .17], [0, .84, .5], [0, 0, 0], "#f2812a", s], ["ball", [.13, .04, .13], [0, .77, .47], [.2, 0, 0], "#c9601a", s], ...[-1, 1].flatMap((q) => [["ball", [.055, .07, .03], [q * .12, .98, .42], [0, 0, 0], "#ff2a1a", "glow"], ["box", [.16, .035, .04, .01], [q * .12, 1.06, .43], [0, 0, q * .45], "#5a3a08"]]), ["cyl", [.2, .17, .13, 12], [0, 1.19, .16], [0, 0, 0], GOLD, "metal"], ...[0, 1, 2, 3, 4].map((i) => ["cone", [.05, .15, 5], [Math.sin(i * TAU / 5) * .17, 1.31, .16 + Math.cos(i * TAU / 5) * .17], [0, 0, 0], GOLD, "metal"]), ["ball", [.4, .1, .4], [0, .62, -.12], [0, 0, 0], "#b01e2e"]],
    limbs: [...[-1, 1].map((q) => limb([["ball", [.1, .2, .3], [0, 0, -.04], [.2, 0, 0], shade(c, -.12), s]], [q * .42, .46, 0], "z", .3 * q, 7, 0)), ...[-1, 1].map((q) => limb([["cyl", [.035, .035, .14, 6], [0, -.06, 0], [0, 0, 0], "#f2812a"], ["box", [.2, .04, .24, .02], [0, -.13, .07], [0, 0, 0], "#f2812a"]], [q * .17, .15, 0], "x", .7, 7, q > 0 ? Math.PI : 0))],
  }),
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
    if (variant === "chief") look.body.push(["cyl", [.022, .026, 1.1, 7], [0, .95, -.24], [-.12, 0, 0], "#5a3a20"], ["box", [.44, .3, .02, .006], [.23, 1.32, -.29], [0, .1, 0], "#b9202c"], ["ball", [.06, .06, .02], [.23, 1.33, -.27], [0, .1, 0], "#f3ead6"], ["cone", [.05, .16, 5], [0, 1.56, -.31], [0, 0, 0], GOLD, "metal"]);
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
    if (l.axis === "spin") l.o.rotation.y = t * l.freq * pace;
    else if (l.axis === "slide") l.o.position.x = l.at[0] + v;
    else l.o.rotation[l.axis] = b["xyz".indexOf(l.axis)] + v;
  }
}
export const makeShot = (kind) => sculpt(`shot ${kind}`, () => ({ // a shot can have the same name as an item, such as "rocket": the shot goes first
  ...EXTRA_SHOTS, bolt: [["ring", [.95, .035], [0, 0, 0], [TAU / 4, 0, 0], "#ffe27a", "glow"], ["ring", [.55, .025], [0, 0, 0], [TAU / 4, 0, 0], "#ffffff", "glow"]],
  arrow: [["cyl", [.018, .018, .5, 6], [0, 0, 0], [TAU / 4, 0, 0], "#a87843"], ["cone", [.04, .12, 6], [0, 0, .3], [TAU / 4, 0, 0], "#aeb4ba", "metal"], ["box", [.09, .01, .1], [0, 0, -.22], [0, 0, 0], "#e8e2cf"]],
coconut: [["ball", [.14], [0, 0, 0], [0, 0, 0], "#6d4527"], ...[-1, 0, 1].map((i) => ["ball", [.022], [i * .04, .05 + (i ? 0 : -.05), .13], [0, 0, 0], "#2a1a10"])],
  pebble: [["ball", [.08, .07, .08], [0, 0, 0], [0, 0, 0], "#85888c"]],
  ice: [["cone", [.09, .34, 6], [0, 0, .1], [TAU / 4, 0, 0], "#bff1ff", "glow"], ["ball", [.09], [0, 0, -.06], [0, 0, 0], "#e6fbff", "glow"]],
  rocket: [["cyl", [.07, .07, .36, 10], [0, 0, 0], [TAU / 4, 0, 0], "#d9303a"], ["cone", [.08, .15, 10], [0, 0, .25], [TAU / 4, 0, 0], "#f3ead6"], ["cone", [.06, .24, 8], [0, 0, -.28], [-TAU / 4, 0, 0], "#ffb02e", "glow"]],
  egg: [["ball", [.1, .1, .14], [0, 0, 0], [0, 0, 0], "#f3ead6", "wet"]],
  note: [["ball", [.09, .07, .06], [0, -.05, 0], [0, 0, 0], "#e66aa0", "glow"], ["cyl", [.018, .018, .28, 6], [.075, .09, 0], [0, 0, 0], "#e66aa0", "glow"], ["box", [.12, .05, .03], [.12, .21, 0], [0, 0, -.4], "#e66aa0", "glow"]],
  magic: [["ball", [.13], [0, 0, 0], [0, 0, 0], "#c98bff", "glow"], ["ball", [.07], [0, .02, -.17], [0, 0, 0], "#7a3fd0", "glow"]],
  gull: [["ball", [.09, .08, .18], [0, 0, 0], [0, 0, 0], "#f4f4ef"], ["cone", [.03, .1, 6], [0, 0, .2], [TAU / 4, 0, 0], "#e8a02c"], ...[-1, 1].map((q) => ["box", [.3, .02, .12, .01], [q * .2, .04, -.02], [0, q * .25, q * .3], "#c9ccc8"])],
  harpoon: [["cyl", [.028, .028, .7, 6], [0, 0, 0], [TAU / 4, 0, 0], "#5b6067", "metal"], ["cone", [.08, .2, 4], [0, 0, .42], [TAU / 4, 0, 0], "#aeb4ba", "metal"]],
  ball: [["ball", [.14], [0, 0, 0], [0, 0, 0], "#26282b", "metal"]],
  ink: [["ball", [.13, .13, .17], [0, 0, 0], [0, 0, 0], "#1c1430", "wet"], ["ball", [.07], [.05, .04, -.14], [0, 0, 0], "#1c1430", "wet"]],
}[kind] || ITEM_PARTS[ITEMS[kind].shape](ITEMS[kind].color)));
const makeBag = () => sculpt("bag", () => [["ball", [.3, .32, .2], [0, .32, 0], [0, 0, 0], "#a3683a"], ["box", [.5, .2, .4, .08], [0, .55, 0], [0, 0, 0], "#8a5229"], ["box", [.34, .2, .1, .04], [0, .22, .19], [0, 0, 0], "#8a5229"], ["box", [.07, .24, .43, .02], [-.13, .5, 0], [0, 0, 0], "#5a3a20"], ["box", [.07, .24, .43, .02], [.13, .5, 0], [0, 0, 0], "#5a3a20"], ["box", [.09, .07, .03, .01], [-.13, .43, .22], [0, 0, 0], "#e0ab35", "metal"], ["box", [.09, .07, .03, .01], [.13, .43, .22], [0, 0, 0], "#e0ab35", "metal"], ["ring", [.1, .025], [0, .68, 0], [0, 0, 0], "#5a3a20"], ["cyl", [.09, .09, .56, 12], [0, .72, -.05], [0, 0, TAU / 4], "#5f7a4a"]]);
export function makeAnything(id) { return id === "bag" ? makeBag() : BLOCKS[id] ? makeBlock(id) : GEAR[id] ? makeGear(id) : makeItem(id); }

export const makeShop = () => { const g = new T.Group(), boat = sculpt("shop boat", SHOP_BOAT), gus = sculpt("shop gus", THINGS.fisher); gus.position.set(-.05, .05, .3); gus.rotation.y = -TAU / 4; g.add(boat, gus); g.userData.gus = gus; return g; };
