// Draws the game in 3D. It only reads the game state, it never changes the rules.
import * as T from "../shared/vendor/three.min.js";
import { ITEMS, BLOCKS, GEAR, MONSTERS } from "./data.js";
import { key, CENTER, LOW, defOf, focus as focusOf, shopSpot, onBoat, SIDES } from "./sim.js";
import { dry } from "./campaign.js";
import { basics, sculpt, makeBlock, makeItem, makeAnything, makePlayer, dressPlayer, makeMonster, moveLimbs, makeShot, makeCrop, makeFlag, levelStuds, makeShop, floorGeometry, logGeometry } from "./models.js";
import { PETS, SHIP, THINGS } from "./models-extra.js";
import { SAILS, RAFTS, LIGHTS, TRAILS, FLAGS } from "./cosmetics.js";
import { createWorldView } from "./worldview.js";

const PITCH = Math.asin(.67);          // how low the camera looks
const FOV = 26;
// The light through one whole day. hour: 0 = sunrise, 1 = the sun is gone, 2 = the next sunrise.
const LIGHT = [
  { hour: 0, sun: "#ff9a62", power: .35, sky: "#c9a9b8", ground: "#5a5560", hemi: 1.05, deep: "#123f5c", shallow: "#4a8590", top: "#39629f", low: "#ffb38a", lamp: .55 },
  { hour: .07, sun: "#ffb072", power: 2.1, sky: "#d8c3c4", ground: "#6a645f", hemi: 1.0, deep: "#0f4866", shallow: "#48939c", top: "#3f7cc0", low: "#ffcfa0", lamp: .15 },
  { hour: .24, sun: "#ffe3b4", power: 2.9, sky: "#c4e0ee", ground: "#6d7a72", hemi: 1.1, deep: "#0b4f6e", shallow: "#339fae", top: "#2370c8", low: "#c4e2ec", lamp: 0 },
  { hour: .5, sun: "#fff6e4", power: 3.3, sky: "#bfe3f5", ground: "#6d7f78", hemi: 1.2, deep: "#0a5476", shallow: "#30a9b8", top: "#1268c4", low: "#a9dcf0", lamp: 0 },
  { hour: .74, sun: "#ffdc9c", power: 3.0, sky: "#cfd9dc", ground: "#75766a", hemi: 1.05, deep: "#0c4c69", shallow: "#3a98a2", top: "#2d6fb8", low: "#e2d8bd", lamp: 0 },
  { hour: .9, sun: "#ff9648", power: 2.4, sky: "#d3a99c", ground: "#66534f", hemi: .9, deep: "#183d58", shallow: "#5c7f88", top: "#465a9c", low: "#ff9d5e", lamp: .2 },
  { hour: 1, sun: "#ff6a3c", power: .3, sky: "#8a7aa8", ground: "#3d3848", hemi: .85, deep: "#0f2a45", shallow: "#38546f", top: "#27356c", low: "#c9664f", lamp: .7 },
  { hour: 1.05, sun: "#9db9ff", power: .7, sky: "#40568f", ground: "#161c2c", hemi: .62, deep: "#030f20", shallow: "#0b3048", top: "#060c22", low: "#182a4c", lamp: 1 },
  { hour: 1.5, sun: "#b4c9ff", power: 1.35, sky: "#4a63a0", ground: "#1a2132", hemi: .66, deep: "#041528", shallow: "#0e3c56", top: "#081028", low: "#1d3156", lamp: 1 },
  { hour: 1.93, sun: "#a4bcff", power: .7, sky: "#4b5b90", ground: "#1e2232", hemi: .7, deep: "#05182b", shallow: "#164056", top: "#0e1a3c", low: "#3a4266", lamp: 1 },
  { hour: 2, sun: "#ff9a62", power: .35, sky: "#c9a9b8", ground: "#5a5560", hemi: 1.05, deep: "#123f5c", shallow: "#4a8590", top: "#39629f", low: "#ffb38a", lamp: .55 },
];

const WAVES = `
  vec3 waves(vec2 p, float t) { // x and y: slope, z: height
    vec3 r = vec3(0.0);
    vec4 k[5]; k[0] = vec4(0.55, 0.25, 0.9, 0.075); k[1] = vec4(-0.35, 0.8, 1.2, 0.05); k[2] = vec4(1.3, -0.7, 1.7, 0.028); k[3] = vec4(-1.7, -1.2, 2.2, 0.018); k[4] = vec4(0.4, 2.6, 2.6, 0.012);
    for (int i = 0; i < 5; i++) { float a = dot(p, k[i].xy) + t * k[i].z; r.xy += k[i].xy * cos(a) * k[i].w; r.z += sin(a) * k[i].w; }
    return r;
  }`;
const waterShader = {
  vertexShader: `${WAVES}
    uniform float time, heading; uniform vec2 drift; varying vec3 world;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.0);
      vec2 q = w.xz - 4.5; w.y += waves(vec2(q.x * cos(heading) - q.y * sin(heading), q.x * sin(heading) + q.y * cos(heading)) + 4.5 + drift, time).z;
      world = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: `${WAVES}
    uniform float time, sunPower, heading; uniform float moon; uniform vec3 sunDir, body, sun, deep, shallow, top, low, lamp, lampPos; uniform sampler2D raft; uniform vec2 drift, span; uniform vec4 haze, isle[6]; uniform vec3 room, mist; uniform int isles; varying vec3 world;
    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    const mat2 turn = mat2(0.8, 0.6, -0.6, 0.8);
    float soft(vec2 p) { float s = noise(p) * 0.5; p = turn * p * 2.03 + 1.7; s += noise(p) * 0.27; p = turn * p * 2.11 + 4.1; s += noise(p) * 0.15; p = turn * p * 2.07; return s + noise(p) * 0.08; }
    float ripples(vec2 p) { return noise(turn * p * 1.4 + time * vec2(0.35, 0.2)) * 0.5 + noise(turn * turn * p * 3.1 - time * vec2(0.3, 0.45)) * 0.28 + noise(p * 6.7 + time * vec2(-0.6, 0.5)) * 0.14 + noise(turn * p * 14.0 + time * vec2(0.7, -0.8)) * 0.08; }
    void main() {
      mat2 turned = mat2(cos(heading), sin(heading), -sin(heading), cos(heading)); // the raft turns, so the sea turns the other way
      vec2 here = world.xz, p = turned * (here - 4.5) + 4.5 + drift; // the pattern of the waves belongs to the sea, not to the raft
      float shore = 0.0, shoal = 0.0, reef = 0.0, coast = 99.0;
      for (int i = 0; i < 6; i++) { // shallow water and foam around islands
        if (i >= isles) break;
        vec2 d = here - isle[i].xy; float l = length(d), r = isle[i].z, s = isle[i].w; if (l > r * 1.25 + 6.0) continue;
        bool low = s > 50.0; if (low) s -= 100.0; vec2 b = turned * d; float a = atan(b.y, b.x), k = l - r * (1.0 + 0.13 * sin(a * 3.0 + s) + 0.08 * sin(a * 5.0 + s * 2.3));
        if (low) reef = max(reef, smoothstep(1.2, -1.2, k)); else { k -= r * 0.07; coast = min(coast, k); shore = max(shore, smoothstep(0.75, -0.15, k)); }
        shoal = max(shoal, smoothstep(5.0, -0.5, k));
      }
      float far = length(cameraPosition - world), detail = 1.0 / (1.0 + far * far * 0.0009);
      float e = 0.06, h = ripples(p);
      vec2 slope = waves(p, time).xy + vec2(ripples(p + vec2(e, 0)) - h, ripples(p + vec2(0, e)) - h) / e * 0.13 * detail; slope = slope * turned; // back to the direction you look in
      vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y)), v = normalize(cameraPosition - world), l = normalize(sunDir);
      float fresnel = 0.03 + 0.97 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
      vec3 r = reflect(-v, n);
      vec3 sky = mix(low, top, pow(clamp(r.y, 0.0, 1.0), 0.6));
      float near = texture2D(raft, (here + 24.0) / 48.0).r;                       // 1 under the raft, fading outwards
      float shade = texture2D(raft, (here + l.xz / max(l.y, 0.3) * 0.55 + 24.0) / 48.0).r;   // the raft's shadow on the water
      float height = waves(p, time).z;
      vec3 blue = mix(deep, shallow, clamp(0.28 + height * 2.2 + near * 0.35 + (h - 0.5) * 0.5, 0.0, 1.0));
      blue = mix(blue, shallow * 1.2 + vec3(0.02, 0.05, 0.04) * sunPower * 0.3, shoal * 0.6);
      blue = mix(blue, mix(shallow * 1.5, vec3(0.5, 0.38, 0.26) * (0.15 + 0.28 * sunPower), smoothstep(0.35, 0.7, soft(p * 1.3))), reef * 0.75);
      blue *= 0.55 + 0.45 * max(dot(n, l), 0.0) + 0.15;
      blue *= 1.0 - 0.55 * smoothstep(0.45, 0.9, shade);
      vec3 color = mix(blue, sky, fresnel);
      float glint = pow(max(dot(n, normalize(body + v)), 0.0), 900.0) * smoothstep(0.45, 0.7, soft(p * 4.0 + time * 0.6));
      color += sun * glint * sunPower * 0.9;
      // The sun or moon itself, mirrored and broken up by the waves.
      vec2 calm = (waves(p, time).xy * turned) * 0.09 + slope * 0.07;
      vec3 back = reflect(-v, normalize(vec3(-calm.x, 1.0, -calm.y)));
      float near2 = dot(back, body);
      color += mix(sun, vec3(0.86, 0.92, 1.0), moon) * (smoothstep(0.9988, 0.9994, near2) * mix(0.8, 0.62, moon) + pow(max(near2, 0.0), 160.0) * mix(0.25, 0.16, moon)) * min(1.0, sunPower * mix(0.5, 1.1, moon));
      float web = abs(noise(p * 2.3 + time * 0.25) - noise(p * 2.1 - time * 0.22 + 7.0));
      color += shallow * smoothstep(0.09, 0.0, web) * 0.16 * detail;
      float wash = max(near, shore * 0.85) + (soft(p * 2.2 + time * 0.3) - 0.5) * 0.6 + sin(time * 1.3 + p.x * 0.7 + p.y) * 0.05;
      float foam = smoothstep(0.3, 0.46, wash) * (0.35 + 0.65 * smoothstep(0.38, 0.6, soft(p * 4.5 - time * 0.25)));
      // Waves that roll onto the beach: they get higher near the sand, break, and run up.
      float roll = sin(coast * 2.1 + time * 1.15 + soft(p * 0.45) * 5.0), near3 = smoothstep(5.5, 0.6, coast) * smoothstep(-0.9, 0.0, coast);
      foam = max(foam, smoothstep(0.8, 0.98, roll) * near3 * (0.45 + 0.55 * smoothstep(0.35, 0.6, soft(p * 3.8 + time * 0.2))));
      color += shallow * smoothstep(0.2, 0.75, roll) * near3 * 0.22;
      float lace = smoothstep(0.35 + 0.25 * sin(time * 0.9 + soft(p * 0.6) * 6.0), 0.0, abs(coast)) * smoothstep(0.4, 0.62, soft(p * 5.2 - time * 0.15)); foam = max(foam, lace * 0.9);
      float caps = smoothstep(0.105, 0.17, height) * smoothstep(0.5, 0.68, soft(p * 3.4 + time * 0.3)) * detail;
      vec3 white = mix(low, vec3(1.0), 0.5) * (0.35 + 0.2 * sunPower);
      color = mix(color, white, clamp(foam * 0.75 + caps * 0.5, 0.0, 0.85));
      color += lamp * 0.35 / (1.0 + dot(here - lampPos.xz, here - lampPos.xz) * 0.35) * (0.3 + fresnel);
      color = mix(color, low, smoothstep(45.0, 150.0, far));
      color = mix(color, haze.rgb, min(1.0, haze.a * 3.0) * smoothstep(span.x, span.y, far));
      if (room.z > 0.0) { vec2 b = abs(turned * (here - room.xy)); float o = max(b.x, b.y) - room.z; color = mix(color, mist, smoothstep(0.0, 7.0, o + (soft(p * 0.5 + time * 0.05) - 0.5) * 5.0) * 0.92); }
      float clear = coast > 90.0 ? 1.0 : max(smoothstep(-0.2, 4.2, coast + (soft(p * 0.8) - 0.5) * 0.8) * 0.55 + 0.45, clamp(foam, 0.0, 1.0)); clear *= smoothstep(-1.4, -0.35, coast); // near the beach you see the sand through the water
      gl_FragColor = vec4(color, clear);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};
const skyShader = {
  vertexShader: "varying vec3 dir; void main() { dir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform vec3 top, low, sun, body; uniform float time, sunPower, stars, moon; varying vec3 dir;
    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += noise(p) * a; p = p * 2.1 + 3.7; a *= 0.5; } return s; }
    void main() {
      vec3 d = normalize(dir); float up = max(d.y, 0.0);
      vec3 c = mix(low, top, pow(up, 0.45));
      vec3 b = normalize(body);
      float s = max(dot(d, b), 0.0), shown = min(1.0, sunPower * 0.8 + 0.25);
      c += sun * (pow(s, 12.0) * 0.18 + pow(s, 90.0) * 0.35) * min(1.0, sunPower * 0.5);
      vec3 disc = c;
      if (moon > 0.5) { // craters and a soft edge
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), b)), high = cross(b, side); vec2 q = vec2(dot(d, side), dot(d, high)) / 0.052;
        float r = length(q), spots = smoothstep(0.42, 0.7, fbm(q * 1.7 + 9.0)) * 0.4 + smoothstep(0.55, 0.8, noise(q * 5.0 + 3.0)) * 0.16;
        c = mix(c, vec3(0.95, 0.97, 1.0) * (1.25 - spots) * (1.0 - 0.3 * r * r), smoothstep(1.0, 0.94, r) * shown);
      } else c = mix(c, mix(sun, vec3(1.0), 0.45) * 3.0, smoothstep(0.99875, 0.99905, s) * shown);
      disc = c - disc;
      if (d.y > 0.02) {
        vec2 p = d.xz / (d.y + 0.16) * 0.95 + time * 0.012;
        float cloud = smoothstep(0.42, 0.66, fbm(p)), thick = smoothstep(0.5, 0.95, fbm(p + 0.12));
        c = mix(c, mix(vec3(1.0), low * 0.75, thick) * (0.28 + 0.24 * sunPower), cloud * smoothstep(0.02, 0.2, d.y) * 0.85 * (1.0 - 0.7 * clamp(length(disc), 0.0, 1.0)));
        c += stars * step(0.9975, hash(floor(d.xz / (d.y + 0.4) * 160.0))) * (1.0 - cloud);
      }
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

const TAU = Math.PI * 2, mix = (a, b, t) => a + (b - a) * t;
const reach = (now, goal, speed, dt) => now + (goal - now) * (1 - Math.exp(-speed * dt));
const turn = (now, goal, speed, dt) => { let d = (goal - now) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return now + d * (1 - Math.exp(-speed * dt)); };

// Tiny parts, and the thin legs of monsters with many legs, do not get their own shadow. That saves a lot of drawing on a busy night.
function lightShadow(monster) {
  const parts = []; monster.traverse((o) => { if (o.isMesh && o.castShadow) parts.push(o); });
  for (const o of parts) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius < (parts.length > 7 ? .24 : .17)) o.castShadow = false; }
  return monster;
}
export function createView(canvas, overlay) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const small = matchMedia("(pointer: coarse)").matches;
  let ratio = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75, Math.sqrt(3.7e6 / Math.max(1, innerWidth * innerHeight))); // never more pixels than a 1440p screen
  const paint = overlay.getContext("2d");
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(FOV, 1, 1, 400);
  const sun = new T.DirectionalLight("#fff", 3), hemi = new T.HemisphereLight("#fff", "#888", 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 70 });
  sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  scene.add(sun, sun.target, hemi);
  const lamps = Array.from({ length: 5 }, () => { const l = new T.PointLight("#ffb060", 0, 6, 1.6); scene.add(l); return l; });

  // The raft mask tells the water where to draw foam. It covers 48 x 48 tiles around the origin.
  const MASK = 192, maskData = new Uint8Array(MASK * MASK), mask = new T.DataTexture(maskData, MASK, MASK, T.RedFormat);
  mask.magFilter = mask.minFilter = T.LinearFilter;
  const shared = Object.fromEntries(["sun", "deep", "shallow", "top", "low", "lamp"].map((k) => [k, { value: new T.Color() }]));
  Object.assign(shared, { moon: { value: 0 }, body: { value: new T.Vector3(1, 1, 1) }, time: { value: 0 }, sunPower: { value: 1 }, stars: { value: 0 }, sunDir: { value: new T.Vector3(1, 1, 1) }, raft: { value: mask }, lampPos: { value: new T.Vector3() }, drift: { value: new T.Vector2() }, room: { value: new T.Vector3() }, mist: { value: new T.Color() }, heading: { value: 0 }, span: { value: new T.Vector2(1, 100) }, haze: { value: new T.Vector4() }, isles: { value: 0 }, isle: { value: Array.from({ length: 6 }, () => new T.Vector4()) } });
  const water = new T.Mesh(new T.PlaneGeometry(320, 320, 160, 160).rotateX(-Math.PI / 2), new T.ShaderMaterial({ ...waterShader, uniforms: shared, transparent: true }));
  water.position.set(CENTER, -.42, CENTER); water.frustumCulled = false;
  const sky = new T.Mesh(new T.SphereGeometry(200, 32, 20), new T.ShaderMaterial({ ...skyShader, uniforms: shared, side: T.BackSide, depthWrite: false }));
  scene.add(water, sky);
  // Shadows of clouds that drift over the raft and the sea.
  const clouds = new T.Mesh(new T.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time: shared.time, strength: { value: .2 } },
    vertexShader: "varying vec2 p; void main() { vec4 w = modelMatrix * vec4(position, 1.0); p = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `uniform float time, strength; varying vec2 p;
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() { vec2 q = p * 0.13 + time * vec2(0.055, 0.02); float n = noise(q) * 0.6 + noise(q * 2.3 + 5.0) * 0.28 + noise(q * 5.1) * 0.12; gl_FragColor = vec4(0.01, 0.03, 0.08, smoothstep(0.48, 0.68, n) * strength); }`,
  }));
  clouds.position.set(CENTER, .05, CENTER); clouds.renderOrder = 2; scene.add(clouds);
  // Soft dark spots where things touch the deck.
  const SPOTS = 400, spotImage = document.createElement("canvas"); spotImage.width = spotImage.height = 64;
  { const g = spotImage.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "#000"); r.addColorStop(.45, "#000b"); r.addColorStop(1, "#0000"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }
  const ground2 = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(spotImage), transparent: true, opacity: .5, depthWrite: false, toneMapped: false }), SPOTS);
  ground2.frustumCulled = false; ground2.renderOrder = 1; scene.add(ground2);
  function updateSpots() {
    let n = 0;
    const add = (x, y, size) => { const h = land.ground(x, y); if (n >= SPOTS || h === null || !S.sea && !S.floor.has(key(x, y))) return; dummy.position.set(x, h + .03, y); dummy.rotation.set(0, 0, 0); dummy.scale.set(size, 1, size); dummy.updateMatrix(); ground2.setMatrixAt(n++, dummy.matrix); };
    for (const p of S.players) if (!p.away) add(p.x, p.y, .85);
    for (const m of S.mobs) if (!(m.under > 0) && !MONSTERS[m.type].boat) add(m.x, m.y, m.size * (MONSTERS[m.type].fly ? .75 : 1.05));
    for (const b of S.blocks.values()) add(b.x + .5, b.y + .5, 1.55);
    for (const l of S.loot) add(l.x, l.y, .5);
    ground2.count = n; ground2.instanceMatrix.needsUpdate = true;
  }

  function environment(target) { // soft reflections for metal and wet things
    const s = new T.Scene();
    s.add(new T.Mesh(new T.SphereGeometry(10, 24, 16), new T.ShaderMaterial({ side: T.BackSide, vertexShader: "varying vec3 d; void main() { d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "varying vec3 d; void main() { vec3 c = mix(vec3(0.75, 0.86, 0.95), vec3(0.32, 0.55, 0.85), max(d.y, 0.0)); if (d.y < 0.0) c = mix(vec3(0.5, 0.62, 0.64), vec3(0.12, 0.2, 0.22), min(1.0, -d.y * 2.5)); c += vec3(5.0, 4.4, 3.6) * smoothstep(0.93, 0.98, dot(d, normalize(vec3(0.5, 0.75, 0.45)))) + vec3(1.2) * smoothstep(0.85, 0.95, dot(d, normalize(vec3(-0.8, 0.5, 0.2)))); gl_FragColor = vec4(c, 1.0); }" })));
    const gen = new T.PMREMGenerator(target), env = gen.fromScene(s, .03).texture;
    gen.dispose();
    return env;
  }
  scene.environment = environment(renderer);

  const world = new T.Group(); scene.add(world);
  let floors = [], floorSign = "", S = null, P = null, people = [], flags = [], hour = -1, shake = 0, time = 0, menu = true, orbit = 0, slowFrames = 0, frames = 0;
  const focus = new T.Vector3(CENTER, 0, CENTER);
  let shopBoat = null, cam = 30, pull = 1, styles = [], compass = null, lag = 0, tilt = 0, dip = 0; // compass: which way the camera looks; lag: how far it is behind the raft
  const leaps = []; // what you caught, on its way to your hands
  const views = { links: new Map(), cracks: new Map(), blocks: new Map(), mobs: new Map(), loot: new Map(), shots: new Map() };

  /* ---------- Particles and rings ---------- */
  const COUNT = 420, bits = [], dummy = new T.Object3D(), tint = new T.Color();
  const cloud = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ roughness: .7 }), COUNT);
  const sparks = new T.InstancedMesh(new T.SphereGeometry(.5, 6, 5), new T.MeshBasicMaterial({ toneMapped: false }), COUNT);
  for (const c of [cloud, sparks]) { c.count = 0; c.frustumCulled = false; for (let i = 0; i < COUNT; i++) c.setColorAt(i, tint); scene.add(c); }
  const rings = Array.from({ length: 14 }, () => { const m = new T.Mesh(new T.RingGeometry(.82, 1, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false })); m.visible = false; m.userData.t = 9; scene.add(m); return m; });
  const words = [];
  function burst(x, y, z, color, n, { speed = 2.4, up = 3, size = .09, glow = false, life = .6, low = .03 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, s = speed * (.3 + Math.random() * .7);
      bits.push({ x, y, z, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: up * (.4 + Math.random() * .8), size: size * (.5 + Math.random()), color, glow, low, life: life * (.6 + Math.random() * .6), max: life, r: Math.random() * 6 });
    }
    if (bits.length > COUNT) bits.splice(0, bits.length - COUNT);
  }
  function ring(x, y, color, size = 1.2, time = .45) {
    const r = rings.find((o) => o.userData.t >= o.userData.max) || rings[0];
    Object.assign(r.userData, { t: 0, max: time, size }); r.material.color.set(color); r.position.set(x, S?.floor.has(key(x, y)) ? .06 : (S?.sea && land.ground(x, y) || -.36) + .06, y); r.visible = true;
  }
  const say = (x, y, text, color = "#fff", size = 1, z = 1.3) => words.push({ x, y, z, text, color, size, life: .95 });
  const land = createWorldView(scene, shared, { burst, ring, world, far: () => cam });
  const wet = (o) => !S.floor.has(key(o.x, o.y)) && !(S.sea && dry(S, o.x, o.y)) && !onBoat(S, o.x, o.y);
  const blockColor = (id) => ITEMS[id]?.color || "#8a6038";
  const effects = {
    hit(e) { burst(e.x, e.z, e.y, "#ffe9b0", e.crit ? 12 : 5, { glow: true, size: .07, life: .3, speed: 4 }); say(e.x, e.y, String(Math.round(e.dmg)) + (e.crit ? "!" : ""), e.crit ? "#ffd23d" : "#ffffff", e.crit ? 1.5 : 1, e.z + .5); if (e.crit) shake = Math.max(shake, .1); },
    kill(e) { burst(e.x, .4, e.y, e.color, e.boss ? 70 : 14, { size: .12 * e.size, up: 4 }); ring(e.x, e.y, "#ffffff", .9 * e.size, .3); if (MONSTERS[e.mob]?.boat) { burst(e.x, .3, e.y, "#8a6038", 60, { size: .24, up: 6, speed: 4, life: 1.2, low: -.45 }); for (let i = 0; i < 3; i++) ring(e.x, e.y, "#e8fbff", 2 + i * 1.6, .7 + i * .2); shake = .35; } if (e.boss) { shake = .5; ring(e.x, e.y, "#ffd23d", 6, .9); burst(e.x, .6, e.y, "#ffd23d", 60, { glow: true, speed: 6, up: 7, life: 1.1 }); } },
    place(e) { burst(e.x, .1, e.y, "#d8ccb4", 14, { size: .11, up: 1.6, speed: 3 }); burst(e.x, .5, e.y, blockColor(e.block), 6); ring(e.x, e.y, "#fff3c4", 1.1); shake = Math.max(shake, .06); },
    remove(e) { burst(e.x, .4, e.y, blockColor(e.block), 14); },
    chip(e) { burst(e.x, .5, e.y, blockColor(e.block), 3, { size: .07 }); },
    break(e) { burst(e.x, .5, e.y, blockColor(e.block), 30, { size: .16, up: 4 }); shake = Math.max(shake, .16); },
    upgrade(e) { for (const [i, c] of ["#ffd23d", "#fff6c8", "#ff9d2e"].entries()) ring(e.x, e.y, c, 1.2 + i * .6, .5 + i * .15); burst(e.x, .5, e.y, "#ffd23d", 34, { glow: true, up: 6, life: .9 }); say(e.x, e.y, "Upgraded!", "#ffd23d", 1.4, 1.6); },
    level(e) { ring(e.x, e.y, "#ffd23d", 4.5, .8); ring(e.x, e.y, "#ffffff", 2.6, .6); burst(e.x, .8, e.y, "#ffd23d", 50, { glow: true, up: 7, speed: 4, life: 1.1 }); },
    chosen(e) { ring(e.x, e.y, "#7fe3ff", 2.4, .6); burst(e.x, .6, e.y, "#7fe3ff", 24, { glow: true, up: 5 }); },
    boom(e) { ring(e.x, e.y, "#ffb45a", e.radius * 1.2, .35); burst(e.x, .4, e.y, "#ff8a2a", 26, { glow: true, speed: 5, size: .16, life: .45 }); burst(e.x, .4, e.y, "#4a4540", 16, { size: .15 }); shake = Math.max(shake, .22); },
    parry(e) { burst(e.x, .6, e.y, "#fff3b0", 9, { glow: true, speed: 4, life: .3 }); say(e.x, e.y, "Blocked!", "#bfe9ff", .9); },
    hurt(e) { burst(e.x, .7, e.y, "#c1121f", 8, { size: .07 }); if (e.who === P.id) shake = Math.max(shake, .14); },
    revive(e) { ring(e.x, e.y, "#8dff9a", 5, .9); burst(e.x, .6, e.y, "#8dff9a", 50, { glow: true, up: 6 }); },
    eat(e) { burst(e.x, 1, e.y, "#8dff9a", 12, { glow: true, up: 2.5, speed: 1.2 }); say(e.x, e.y, `+${e.heal}`, "#8dff9a", 1.2, 1.7); },
    plant(e) { burst(e.x, .5, e.y, "#4a3323", 12); }, ripe(e) { burst(e.x, .8, e.y, "#9be36b", 16, { glow: true, up: 3 }); },
    harvest(e) { burst(e.x, .7, e.y, ITEMS[e.item].color, 22, { up: 5 }); ring(e.x, e.y, "#9be36b", 1.3); say(e.x, e.y, `+${e.n} ${ITEMS[e.item].name}`, "#c9ff9e", 1.1); },
    mend(e) { burst(e.x, .9, e.y, "#7dffb0", 3, { glow: true, up: 1.5, speed: .8, size: .06 }); },
machine(e) {
      const b = [...S.blocks.values()].find((o) => o.id === e.id); if (b) { b.fire = .3; b.angle = e.angle; } // for the player on the other computer
      if (e.block === "cannon") { burst(e.x, .8, e.y, "#c9c2b8", 10, { size: .16, up: 1.5 }); shake = Math.max(shake, .05); }
      if (e.block === "duck") { ring(e.x, e.y, "#ffe27a", 3, .4); say(e.x, e.y, "SQUEAK!", "#ffe27a", 1.1, 1.6); }
      if (e.block === "bubbler") burst(e.x, 1.1, e.y, "#bfeeff", 12, { glow: true, up: 2, speed: 3, size: .13 });
      if (e.block === "sprinkler") burst(e.x, .9, e.y, "#ff5a2a", 22, { glow: true, up: 2.4, speed: 5 });
      if (e.block === "fishSlapper") ring(e.x, e.y, "#bfe0ee", 1.7, .25);
    },
    zap(e) { const n = Math.max(3, Math.round(Math.hypot(e.tx - e.x, e.ty - e.y) * 6)); for (let i = 0; i <= n; i++) burst(mix(e.x, e.tx, i / n) + (Math.random() - .5) * .2, .7 + (Math.random() - .5) * .3, mix(e.y, e.ty, i / n), "#9ff0ff", 1, { glow: true, speed: .3, up: .3, life: .22, size: .11 }); },
    snap(e) { burst(e.x, .3, e.y, "#e8eaec", 10, { up: 4 }); say(e.x, e.y, "SNAP!", "#ffe27a", 1.4); shake = Math.max(shake, .1); },
    slip(e) { burst(e.x, .2, e.y, "#a9cfdc", 8, { speed: 3 }); say(e.x, e.y, "Whoops!", "#fff0b0", .9); },
    freeze(e) { ring(e.x, e.y, "#c9f4ff", e.radius * 1.2, .5); burst(e.x, .4, e.y, "#d9f8ff", 34, { glow: true, speed: 4, life: .7 }); },
    splat(e) { ring(e.x, e.y, "#8fe06a", e.radius * 1.2, .45); burst(e.x, .3, e.y, "#6cc24a", 34, { speed: 4, size: .15 }); },
    puff(e) { burst(e.x, .6, e.y, "#c9f1ea", 24, { glow: true, up: 2 }); ring(e.x, e.y, "#c9f1ea", 1.6); },
    special(e) {
      const c = ITEMS[e.item].color;
      if (e.item === "conch") { for (let i = 0; i < 4; i++) ring(e.x, e.y, "#ffe2d6", 4 + i * 3, .5 + i * .15); shake = Math.max(shake, .25); }
      else if (e.item === "medusa") { ring(e.x, e.y, "#d8f24a", 13, .7); shake = Math.max(shake, .15); }
      else if (e.item === "smoke") burst(e.x, .4, e.y, "#a4a4ac", 46, { size: .24, up: 1.6, life: 1.2 });
      else { ring(e.x, e.y, c, 1.5, .4); burst(e.x, .7, e.y, c, 16, { glow: true }); }
    },
    down(e) { burst(e.x, .5, e.y, "#c1121f", 24); say(e.x, e.y, "Knocked out!", "#ff9a8a", 1.4, 1.6); shake = Math.max(shake, .3); },
    pickup(e) { if (e.fresh && e.who === P.id) { say(e.x, e.y, `New: ${ITEMS[e.item].name}`, "#ffe27a", 1.15, 1.9); ring(e.x, e.y, "#ffe27a", .9, .35); } },
    splash(e) { for (const [i, n] of [1.5, 2.4].entries()) ring(e.x, e.y, "#e8fbff", n, .5 + i * .3); burst(e.x, -.3, e.y, "#d4f3ff", 34, { up: 5.5, speed: 2.6, size: .1, low: -.45, life: .8 }); },
    climb(e) { burst(e.x, .4, e.y, "#d4f3ff", 16, { up: 2.5, size: .07 }); },
    stroke(e) { ring(e.x, e.y, "#cfeff7", 1, .7); burst(e.x + e.fx * .5, -.3, e.y + e.fy * .5, "#e2f8ff", 6, { up: 2.6, speed: 1.1, size: .07, low: -.45 }); },
    gasp(e) { burst(e.x, -.2, e.y, "#9fdcf2", 12, { up: 2, speed: .8, size: .1, low: -.4 }); say(e.x, e.y, "Out of breath!", "#ffb0a0", 1.1, .8); shake = Math.max(shake, .1); },
    word(e) { say(e.x, e.y, e.text, e.color); },
    warn(e) { if (!e.r) ring(e.x, e.y, "#ffe27a", 1.2, 1.2); }, peck(e) { const u = people[e.who]?.userData; if (u) u.peck = { x: e.x, y: e.y, t: .4 }; burst(e.x, .7, e.y, "#d9303a", 5, { size: .06 }); }, merchant() { const at = shopSpot(S); if (at) ring(at.x, at.y, "#ffd23d", 4, 1); },
    strike(e) { land.flash(); let x = e.x, y = e.y; for (let i = 0; i < 26; i++) { x = mix(x, e.x, .3) + (Math.random() - .5) * .45; y = mix(y, e.y, .3) + (Math.random() - .5) * .25; for (let k = 0; k < 2; k++) bits.push({ x, y: .1 + i * .28 + k * .14, z: y, vx: 0, vz: 0, vy: 0, size: .13, color: "#dfeaff", glow: true, low: 0, life: .22, max: .22, r: 0 }); } ring(e.x, e.y, "#ffffff", 1.6, .4); burst(e.x, .2, e.y, "#ffe27a", 18, { glow: true, speed: 4 }); shake = Math.max(shake, .25); },
    whale(e) { ring(e.x, e.y, "#e8fbff", 5, 1); burst(e.x, 0, e.y, "#e8f8ff", 50, { up: 8, speed: 3, size: .14, low: -.45, life: 1.1 }); },
    opened(e) { burst(e.x, .5, e.y, "#ffe27a", e.big ? 40 : 20, { glow: true, up: 4 }); ring(e.x, e.y, "#ffe27a", e.big ? 4 : 1.8, .6); if (e.big) shake = Math.max(shake, .3); },
    turned(e) { ring(e.x, e.y, "#d8ccb4", 1.4, .4); say(e.x, e.y, e.sign, "#ffe27a", 1.1, 2); }, squeak(e) { ring(e.x, e.y, "#ffe27a", 2.4, .4); say(e.x, e.y, "SQUEAK!", "#ffe27a", 1.3, 1.8); },
    part(e) { for (const [i, c] of ["#7fe3ff", "#ffffff"].entries()) ring(e.x, e.y, c, 3 + i * 2, .7 + i * .2); burst(e.x, .8, e.y, "#7fe3ff", 40, { glow: true, up: 6, life: 1 }); },
    bite(e) { for (const [i, n] of [.5, .95].entries()) ring(e.x, e.y, "#ffffff", n, .4 + i * .2); burst(e.x, -.3, e.y, "#d4f3ff", 12, { up: 3.2, speed: 1.2, size: .07, low: -.45 }); if (e.who === P.id) say(e.x, e.y, "Pull!", "#ffe27a", 1.5, .7); },
    missed(e) { ring(e.x, e.y, "#cfeff7", 1.1, .5); if (e.who === P.id) say(e.x, e.y, "It got away", "#cfdfe8", 1, .6); },
    caught(e) { const p = S.players[e.who]; if (!p) return; const mesh = makeItem(e.item); mesh.scale.setScalar(1.15); world.add(mesh); leaps.push({ mesh, x: e.x, y: e.y, who: p, t: 0 }); ring(e.x, e.y, "#e8fbff", 1.6, .5); burst(e.x, -.3, e.y, "#d4f3ff", 22, { up: 4.5, speed: 1.6, size: .08, low: -.45, life: .8 }); },
    drink(e) { burst(e.x, 1, e.y, "#8fdcff", 12, { glow: true, up: 2.2, speed: 1, size: .07 }); }, watered(e) { burst(e.x, .9, e.y, "#8fdcff", 18, { up: 1.6, speed: 1, size: .07 }); ring(e.x, e.y, "#8fdcff", 1, .4); },
    switch(e) { ring(e.x, e.y, "#ffd23d", .8, .3); }, fuelled(e) { burst(e.x, .8, e.y, "#4a4540", 10, { up: 1.8, size: .1 }); ring(e.x, e.y, "#ffb45a", 1.1, .4); },
    plug(e) { burst(e.x, .5, e.y, "#ff6a4a", 16, { glow: true, speed: 2.4, up: 3, size: .06 }); ring(e.x, e.y, "#ff6a4a", 1, .35); }, unplug(e) { burst(e.x, .4, e.y, "#8a5a3a", 8); },
    melt(e) { burst(e.x, .5, e.y, "#ff8a2a", 14, { glow: true, up: 3, size: .07 }); }, molten(e) { burst(e.x, .8, e.y, "#ffb45a", 14, { glow: true, up: 4, size: .08 }); },
    cannon(e) { burst(e.x, .8, e.y, "#c9c2b8", 22, { size: .22, up: 1.8, life: .9 }); shake = Math.max(shake, .1); }, bump(e) { burst(e.x, .1, e.y, "#d4f3ff", 26, { up: 3.5, speed: 3, size: .1, low: -.45 }); shake = Math.max(shake, .22); },
    checkpoint() { ring(P.x, P.y, "#ffd23d", 7, 1.1); burst(P.x, 1, P.y, "#ffb52e", 60, { glow: true, up: 8, speed: 3, life: 1.3 }); }, blueprint() { ring(P.x, P.y, "#7fb8ff", 4, .9); burst(P.x, 1, P.y, "#9fd0ff", 50, { glow: true, up: 7, speed: 3, life: 1.2 }); },
    quest() { burst(P.x, 1.2, P.y, "#8dff9a", 30, { glow: true, up: 5, life: .9 }); }, boss(e) { shake = .5; },
  };

  /* ---------- Raft ---------- */
  function rebuildFloor() {
    const sign = `${S.seed} ${[...S.floor.keys()].join()}`;
    if (sign === floorSign) return;
    floorSign = sign;
    floors.forEach((f) => { world.remove(f); f.dispose(); }); floors = [];
    const groups = new Map();
    for (const k of S.floor.keys()) {
      const [x, y] = k.split(",").map(Number), r = Math.abs(Math.sin(x * 127.1 + y * 311.7) * 43758.5) % 1, v = r < .13 ? 3 : r < .3 ? 2 : r < .65 ? 1 : 0;
      if (!groups.has(v)) groups.set(v, []);
      groups.get(v).push([x, y, r]);
    }
    const add = (geometry, material, list, set) => {
      const mesh = new T.InstancedMesh(geometry, material, list.length);
      list.forEach((t, i) => { dummy.position.set(t[0] + .5, 0, t[1] + .5); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); set?.(t); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); });
      mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; world.add(mesh); floors.push(mesh);
    };
    for (const [v, list] of groups) add(floorGeometry(v), basics().raft, list, ([x, y, r]) => { dummy.rotation.y = ((x + y) % 2 ? Math.PI / 2 : 0) + (r > .5 ? Math.PI : 0); dummy.position.y = -(r * 7 % 1) * .02; });
    add(logGeometry(), basics().raft, [...S.floor.keys()].map((k) => k.split(",").map(Number)));
    const solid = new Float32Array(MASK * MASK);
    for (const k of S.floor.keys()) { const [x, y] = k.split(",").map(Number); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const a = (x + 24) * 4 + i, b = (y + 24) * 4 + j; if (a >= 0 && b >= 0 && a < MASK && b < MASK) solid[b * MASK + a] = 1; } }
    let from = solid, to = new Float32Array(MASK * MASK);
    for (let pass = 0; pass < 6; pass++) { // blur
      const s = pass % 2 ? MASK : 1;
      for (let i = 0; i < to.length; i++) to[i] = ((from[i - s * 2] || 0) + (from[i - s] || 0) + from[i] + (from[i + s] || 0) + (from[i + s * 2] || 0)) / 5;
      [from, to] = [to, from];
    }
    for (let i = 0; i < maskData.length; i++) maskData[i] = Math.min(255, from[i] * 255);
    mask.needsUpdate = true;
  }

  /* ---------- Keep the 3D objects in step with the game ---------- */
  function sync(map, list, make, update, idOf = (o) => o.id) {
    const seen = new Set();
    for (const o of list) {
      const id = idOf(o); seen.add(id);
      let v = map.get(id);
      if (!v) { v = make(o); map.set(id, v); world.add(v); }
      update(v, o);
    }
    for (const [id, v] of map) if (!seen.has(id)) { v.userData.done?.(); world.remove(v); map.delete(id); }
  }
  // Wires: they hang between two machines and glow while there is power on them.
  const wireOff = new T.MeshStandardMaterial({ color: "#5a2f26", roughness: .6 }), wireOn = new T.MeshBasicMaterial({ color: "#ff4a2e", toneMapped: false }), pulse = new T.MeshBasicMaterial({ color: "#ffe0b0", toneMapped: false }), bead = new T.SphereGeometry(.065, 8, 6), PLUG = { lamp: .3, lever: .16, generator: .36, fabricator: .5, gunTurret: .3, shockTower: .4 };
  // A rope: a row of short rods along a line. path(t) gives the point at 0..1.
  const rod = new T.CylinderGeometry(1, 1, 1, 6), ropeUp = new T.Vector3(0, 1, 0), ropeA = new T.Vector3(), ropeB = new T.Vector3(), ropeTo = new T.Vector3();
  function makeRope(n, material) { const m = new T.InstancedMesh(rod, material, n); m.frustumCulled = false; return m; }
  function layRope(rope, thick, path) {
    path(0, ropeA); for (let i = 0; i < rope.count; i++) { path((i + 1) / rope.count, ropeB); ropeTo.copy(ropeB).sub(ropeA); const l = ropeTo.length() || .001; dummy.position.copy(ropeA).addScaledVector(ropeTo, .5); dummy.quaternion.setFromUnitVectors(ropeUp, ropeTo.multiplyScalar(1 / l)); dummy.scale.set(thick, l * 1.08, thick); dummy.updateMatrix(); rope.setMatrixAt(i, dummy.matrix); ropeA.copy(ropeB); }
    rope.instanceMatrix.needsUpdate = true; dummy.rotation.set(0, 0, 0);
  }
  // From the plug down to the planks, along the planks, and up again. On the way it bends to one side a little.
  const wirePath = (a, b, h0, h1) => { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, bend = Math.min(.28, d * .07); return (t, out) => { const s = t * t * (3 - 2 * t), side = Math.sin(t * Math.PI) * bend, high = .075 + (h0 - .075) * Math.max(0, 1 - t * d / .55) ** 2 + (h1 - .075) * Math.max(0, 1 - (1 - t) * d / .55) ** 2; return out.set(a.x + .5 + dx * s - dy / d * side, high, a.y + .5 + dy * s + dx / d * side); }; };
  function makeWire() { const g = new T.Group(), tube = makeRope(24, wireOff), dot = new T.Mesh(bead, pulse); tube.castShadow = true; g.add(tube, dot); Object.assign(g.userData, { tube, dot, done() { tube.dispose(); } }); return g; }
  function layWire(v, a, b, live) {
    const u = v.userData, sign = [a.x, a.y, b.x, b.y].join(); if (u.sign !== sign) { u.sign = sign; layRope(u.tube, .04, u.path = wirePath(a, b, PLUG[a.type] ?? .25, PLUG[b.type] ?? .25)); }
    u.tube.material = live ? wireOn : wireOff; u.dot.visible = live; if (live) u.path((time * .9 + a.x * .3) % 1, u.dot.position);
  }
  let trial = null; // the wire you are laying right now
  function showWire(wire) {
    if (!wire) { if (trial) trial.visible = false; return; } if (!trial) { trial = makeWire(); world.add(trial); } trial.visible = true;
    layWire(trial, wire.from, wire.to, Math.floor(time * 4) % 2 === 0); trial.userData.dot.visible = false;
  }
  // Planks that are being broken get deeper and deeper cracks.
  const crackLook = () => { const g = sculpt("cracks", () => [[-.22, .12, .5, .7], [.02, -.1, .62, -.5], [.24, .16, .44, .35], [-.12, -.3, .3, 1.3], [.18, -.3, .34, -1.1], [-.3, -.12, .26, -.2]].map(([x, z, l, a]) => ["box", [.055, .02, l, .004], [x, 0, z], [0, a, 0], "#1c120c"])); return g; };

  let hurtBlock = null, hurtLook = 0;
  const solidAt = (x, y) => { const b = S.blocks.get(key(x, y)); return b && defOf(b).solid && !defOf(b).door; };
  function updateBlock(v, b, dt) {
    const u = v.userData, def = defOf(b);
    u.age = (u.age ?? 0) + dt;
    const grow = Math.min(1, u.age / .28), pop = 1 + Math.sin(grow * Math.PI) * .22; // squash and stretch when placed
    v.scale.set(grow < 1 ? 1.12 - .12 * grow : 1, grow < 1 ? Math.max(.05, grow) * pop : 1, grow < 1 ? 1.12 - .12 * grow : 1);
    v.position.set(b.x + .5 + (b.shake > 0 ? Math.sin(time * 70) * .035 : 0), 0, b.y + .5);
    if (def.form === "gate") {
      const side = (solidAt(b.x, b.y - 1) || solidAt(b.x, b.y + 1)) && !(solidAt(b.x - 1, b.y) || solidAt(b.x + 1, b.y));
      v.rotation.y = side !== !!(b.rot & 1) ? Math.PI / 2 : 0;
    } else v.rotation.y = -(b.rot || 0) * Math.PI / 2;
    if (u.lvl !== b.lvl) { u.studs?.removeFromParent(); u.lvl = b.lvl; if (b.lvl > 1) { u.studs = levelStuds(b.lvl - 1); v.add(u.studs); } }
    if (u.head) {
      const act = b.fire > 0 ? Math.sin(Math.min(1, b.fire / .3) * Math.PI) : 0;
      b.fire -= dt; // also counts down on the other player's computer
      if (b.type === "rainBarrel") { u.head.visible = b.water > 0; u.head.position.y = reach(u.head.position.y, .2 + .5 * Math.min(1, (b.water || 0) / (2 + b.lvl)), 5, dt); }
      else if (b.type === "lever") u.head.rotation.x = reach(u.head.rotation.x, b.on ? .7 : -.7, 16, dt);
      else if (b.type === "lamp") u.head.visible = b.live > 0;
      else if (b.type === "generator") { u.spin = reach(u.spin || 0, b.live ? 16 : 0, 2, dt); u.head.rotation.x += dt * u.spin; if (b.live && Math.random() < dt * 5) burst(b.x + .22, 1.15, b.y + .34, "#6a6660", 1, { up: 1.6, speed: .2, size: .13, life: .9 }); }
      else if (b.type === "shockTower") { u.head.rotation.y += dt * (b.live ? 5 : 0); u.head.scale.setScalar(b.live ? 1 + Math.sin(time * 21) * .12 : .55); }
      else if (b.type === "fishSlapper") { u.spin = reach(u.spin || .6, b.fire > 0 ? 26 : .6, 7, dt); u.head.rotation.y += dt * u.spin; }
      else if (b.type === "sprinkler") u.head.rotation.y += dt * (S.day ? .4 : 9);
      else if (b.type === "repairCrab") { u.head.rotation.y = Math.sin(time * .7 + b.x) * .9; u.head.position.y = .14 + Math.abs(Math.sin(time * 4)) * .04; }
      else if (b.type === "beehive") u.head.rotation.y += dt * (b.fire > 0 ? 9 : 1.6);
      else if (b.type === "mousetrap") u.head.rotation.x = reach(u.head.rotation.x, b.fire > 0 || b.cd > 0 && b.cd < 4.9 ? Math.PI : 0, b.fire > 0 ? 40 : 3, dt);
      else if (b.type === "glove") { u.angle = turn(u.angle || 0, b.angle || 0, 20, dt); u.head.rotation.y = u.angle; u.head.position.set(Math.sin(u.angle) * act * .75, .62, Math.cos(u.angle) * act * .75); }
      else if (b.type === "helm") { const s = S.sea, busy = S.players.some((p) => p.steer); u.spin = (u.spin || 0) + (s ? s.w * 3.2 : 0) * dt; if (!busy) u.spin = reach(u.spin % (Math.PI / 4), 0, 3, dt); u.head.rotation.z = -u.spin + (busy ? Math.sin(time * 2) * .04 : 0); }
      else if (b.type === "repairDrone") { const o = hurtBlock || b; u.gx = reach(u.gx ?? b.x, o.x, 2, dt); u.gy = reach(u.gy ?? b.y, o.y, 2, dt); const dx = u.gx - b.x, dy = u.gy - b.y, a = -v.rotation.y; u.head.position.set(dx * Math.cos(a) + dy * Math.sin(a), 1.35 + Math.sin(time * 2.4 + b.x) * .12, -dx * Math.sin(a) + dy * Math.cos(a)); u.head.rotation.y += dt * 3; }
      else if (["vortex", "moonLamp", "clockPost", "clam", "aquarium"].includes(b.type)) u.head.rotation.y += dt * ({ vortex: 3.4, clam: 0, clockPost: 0 }[b.type] ?? .6);
      else { u.angle = turn(u.angle || 0, (b.angle || 0) - v.rotation.y, 14, dt); u.head.rotation.y = u.angle; u.head.position.z = b.fire > 0 ? -Math.cos(u.angle) * .1 : 0; u.head.position.x = b.fire > 0 ? -Math.sin(u.angle) * .1 : 0; }
    }
    if (b.type === "duck" && b.fire > 0) v.scale.y *= 1 - Math.sin(b.fire / .3 * Math.PI) * .3;
    const fire = ["campfire", "torch"].includes(b.type) && v.getObjectByName("flame"), oven = u.fire; if (oven) { oven.visible = b.type === "furnace" ? !!b.jobs?.length : b.live > 0; if (oven.visible) { u.size ??= oven.scale.y; oven.scale.y = u.size * (1 + Math.sin(time * 19 + b.x) * .16); if (b.type === "furnace" && Math.random() < dt * 6) burst(b.x + .5, 1.3, b.y + .36, "#8a8680", 1, { up: 1.5, speed: .2, size: .16, life: 1 }); } }
    if (fire) { const n = b.type === "torch" ? .62 : 1, f = 1 + Math.sin(time * 17 + b.x) * .13 + Math.sin(time * 29) * .08; fire.scale.set(n * (1 + Math.sin(time * 13) * .08), n * f, n); fire.rotation.y += dt * 3; }
    const stage = b.crop ? `${b.crop.id} ${b.crop.days}` : "";
    if (u.stage !== stage) { u.crop?.removeFromParent(); u.stage = stage; if (b.crop) { u.crop = makeCrop(b.crop.id, 1 - b.crop.days / (b.crop.total + .01) + (b.crop.days ? 0 : .01)); v.add(u.crop); } }
    if (b.type === "planter") { const wet = !!b.crop?.wet; if (wet !== !!u.soil) { if (wet) v.add(u.soil = sculpt("wet soil", () => [["box", [.8, .02, .8, .01], [0, .325, 0], [0, 0, 0], "#170d08"], ...[-.24, 0, .24].map((x) => ["cap", [.063, .6], [x, .325, 0], [TAU / 4, 0, 0], "#1d110a"])])); else { u.soil.removeFromParent(); u.soil = null; } } }
  }
  const ball = new T.SphereGeometry(1, 20, 14).scale(.75, .75, .75).translate(0, .5, 0), bubbleSkin = new T.MeshStandardMaterial({ color: "#aee9ff", transparent: true, opacity: .33, roughness: .05, metalness: .1, depthWrite: false });
  function updateMob(v, m, dt) {
    const u = v.userData, t = MONSTERS[m.type], swim = !t.fly && !t.boat && !t.water && wet(m), lift = S.sea ? land.ground(m.x, m.y) || 0 : 0;
    u.low = reach(u.low ?? -.5, t.boat ? -.1 : t.water ? -.3 : swim ? -.42 * Math.min(1.2, m.size) - .1 : 0, 9, dt);
    u.angle = turn(u.angle ?? m.angle, m.angle, 10, dt);
    const lunge = m.bite > 0 ? Math.sin(m.bite / .25 * Math.PI) : 0, bob = t.fly ? Math.sin(m.t * 3) * .12 : Math.abs(Math.sin(m.t * 7)) * .035;
    if (t.boat) { // it rocks on the waves, and tips over a little when it loses
      const k = Math.min(1, .5 + (u.age = (u.age ?? 0) + dt)) * m.size * 1.12, bad = 1 - m.hp / m.max; v.position.set(m.x, u.low + Math.sin(time * 1.2 + m.id) * .04 - bad * .08, m.y); v.rotation.set(Math.sin(time * .8 + m.id) * .012, u.angle, Math.sin(time * 1.05 + m.id) * .015 + bad * .05); v.scale.setScalar(k);
      if (bad > .4 && Math.random() < dt * 8 * bad) burst(m.x + (Math.random() - .5) * 2, .5, m.y + (Math.random() - .5) * 2, "#5a5650", 1, { up: 2, speed: .3, size: .24, life: 1.2 });
      const skin = m.hit > .06 ? "flash" : ""; if (u.skin !== skin) { u.skin = skin; v.traverse((o) => { if (o.isMesh) { o.userData.mat ||= o.material; o.material = skin ? basics()[skin] : o.userData.mat; } }); } return;
    }
    if (m.under > 0 && Math.random() < dt * 14) burst(m.x, -.3, m.y, "#d4f3ff", 1, { up: 1.4, speed: .4, size: .07, low: -.45 });
    v.position.set(m.x + Math.sin(u.angle) * lunge * .18, u.low + lift + m.z + bob, m.y + Math.cos(u.angle) * lunge * .18);
    v.rotation.set(lunge * .3, u.angle, t.fly ? 0 : Math.sin(m.t * 7) * .05);
    u.age = (u.age ?? 0) + dt;
    const s = m.size * 1.12 * Math.min(1, .3 + u.age * 2), squash = m.hit > 0 ? .16 * m.hit / .15 : 0;
    v.scale.set(s * (1 + squash), s * (1 - squash), s * (1 + squash));
    if (m.shell > 0) { v.scale.y *= .72; v.position.y -= .05; v.rotation.y += Math.sin(time * 30) * .04; } else if (!(m.stun > 0) || m.bubble > 0) moveLimbs(v, m.t, m.rush > 0 ? 2 : m.slow > 0 ? .5 : 1);
    const skin = m.hit > .06 ? "flash" : m.stone > 0 ? "stone" : m.ice > 0 ? "ice" : "";
    if (u.skin !== skin) { u.skin = skin; v.traverse((o) => { if (o.isMesh) { o.userData.mat ||= o.material; o.material = skin ? basics()[skin] : o.userData.mat; } }); }
    if (m.bubble > 0 !== !!u.bubble) { if (u.bubble) { u.bubble.removeFromParent(); u.bubble = null; burst(m.x, .6 + m.z, m.y, "#bfeeff", 10, { glow: true, size: .06 }); } else v.add(u.bubble = new T.Mesh(ball, bubbleSkin)); }
    if (m.cast) { v.rotation.z = Math.sin(time * 34) * .05; v.scale.y *= .9; } // winding up for a big one
    if (m.slip > 0) v.rotation.z = Math.sin(time * 20) * .7;
    if (m.burnFor > 0 && Math.random() < dt * 14) burst(m.x, .5 + m.z, m.y, "#ff8a2a", 1, { glow: true, up: 2, speed: .5 });
    if (t.boss || m.variant === "golden") if (Math.random() < dt * 8) burst(m.x, .6 * m.size, m.y, "#ffd23d", 1, { glow: true, up: 1.5, speed: m.size, size: .05 });
  }
  function updatePlayer(player, p, dt) {
    player.visible = !p.away;
    if (p.away) return;
    const u = player.userData, swing = p.swing > 0 ? Math.sin(p.swing / .18 * Math.PI) : 0;
    dressPlayer(player, p.wear, styles[p.id]?.skin);
    u.lift = reach(u.lift ?? 0, S.sea && !p.swim ? land.ground(p.x, p.y) || 0 : 0, 12, dt); if (u.cape) u.cape.rotation.x = reach(u.cape.rotation.x, p.walk ? .75 + Math.sin(time * 9) * .08 : .12 + Math.sin(time * 1.6) * .04, 6, dt);
    company(player, p, dt);
    const float = (p.fish > 0 || p.tug > 0) && p.floats; u.angle = turn(u.angle ?? 0, float ? Math.atan2(float[0] - p.x, float[1] - p.y) : Math.atan2(p.fx, p.fy), 20, dt); // while fishing you watch the float
    // lie: 0 upright, 1 flat in the water. deep: 0 on deck, 1 in the sea.
    u.deep = reach(u.deep ?? 0, p.swim ? 1 : 0, p.swim ? 9 : 14, dt); u.lie = reach(u.lie ?? 0, p.swim && p.walk ? 1 : 0, 7, dt);
    const { deep, lie } = u, hop = !p.swim && deep > .05 ? Math.sin(Math.min(1, deep) * Math.PI) * .3 : 0;
    player.position.set(p.x - Math.sin(u.angle) * .62 * lie, Math.abs(Math.sin(p.walk)) * .05 * (1 - deep) + hop + deep * (mix(-1.02, -.44, lie) + Math.sin(time * 2.3) * .045) + u.lift, p.y - Math.cos(u.angle) * .62 * lie);
    player.rotation.set(lie * 1.32, u.angle, lie * Math.sin(p.walk * .5) * .16);
    u.head.rotation.x = -lie * .95;
    if (p.swim) u.wet = 4; else if (u.wet > 0) { u.wet -= dt; if (Math.random() < dt * 9 * u.wet / 4) burst(p.x, .5 + Math.random() * .5, p.y, "#bfe9f7", 1, { up: .3, speed: .3, size: .05 }); }
    u.body.rotation.x = p.walk ? .07 : 0; u.body.rotation.z = Math.sin(p.walk) * .04;
    u.body.scale.y = 1 + (p.walk ? 0 : Math.sin(time * 2.4) * .012);
    u.legs.forEach((l, i) => { l.rotation.x = p.swim ? Math.sin((lie > .3 ? p.walk * 1.6 : time * 5) + i * Math.PI) * .45 : Math.sin(p.walk + i * Math.PI) * .75 * (p.walk ? 1 : 0); });
    const weapon = !p.steer && GEAR[p.wear.weapon], tool = p.fish > 0 || p.tug > 0 ? "rod" : p.steer ? "wheel" : "";
    if (u.tool !== tool) { u.tool = tool; u.rod?.removeFromParent(); u.rod = null; if (tool === "rod") { u.rod = sculpt("fishing pole", POLE); u.tip = new T.Object3D(); u.tip.position.set(0, 1.42, 0); u.rod.add(u.tip); u.hands[1].add(u.rod); u.thrown = 0; } if (u.worn.weapon?.objects[0]) u.worn.weapon.objects[0].visible = !tool; }
    u.hands.forEach((h, i) => {
      const q = i ? 1 : -1, walk = p.walk ? Math.sin(p.walk + i * Math.PI) * .12 : 0;
      h.rotation.set(0, 0, 0);
      if (p.swim && !(p.swing > 0)) { // front crawl while moving, treading water when still
        const a = p.walk * .5 + i * Math.PI, w = time * 3.2;
        h.position.set(q * mix(.4 + Math.sin(w) * .1, .25, lie), mix(.68 + Math.cos(w) * .04, .72 + Math.cos(a) * .42, lie), mix(.16 + Math.cos(w * .5) * .1, .02 + Math.sin(a) * .34, lie));
        h.rotation.x = lie * (a % 6.28); return;
      }
      if (p.steer && !p.walk) { // both hands go round with the wheel, and grab a new spoke now and then
        const a = Math.sin((S.sea?.w || 0) * 1.6 + Math.sin(time * 5) * .25 * Math.min(1, Math.abs(S.sea?.w || 0) * 2)) * .9, r = .25; h.position.set(q * r * Math.cos(a), .74 - q * r * Math.sin(a), .5); u.body.rotation.x = .1; u.body.rotation.z = -(S.sea?.w || 0) * .1; return;
      }
      if (!weapon) h.position.set(q * .29 - q * (q === p.hand ? swing * .17 : 0), .45 + (q === p.hand ? swing * .08 : 0), .1 - walk + (q === p.hand ? swing * .72 : 0)); // the original punch
      else if (weapon.kind === "bow") { h.position.set(i ? .06 : -.02, .52, i ? .36 : .3 - swing * .28); if (i) h.rotation.y = 0; }
      else if (i) {
        if (weapon.kind === "spear") { h.position.set(.26, .48, .12 + swing * .6); h.rotation.x = .5; }
        else { h.position.set(.31 - swing * .22, .47 + swing * .12, .13 + swing * .32); h.rotation.set(-.55 + swing * 1.5, swing * .9 * p.hand, swing * .7 * p.hand); }
      } else h.position.set(-.29, .45, .1 + walk);
    });
    fishingLine(player, p, dt);
    if (p.down) { player.rotation.set(-1.45, u.angle, 0); player.position.y = .14; u.head.rotation.x = 0; } // knocked out: flat on your back
    player.visible = !(p.hurt > 0 && Math.floor(time * 24) % 2);
    if (p.shield > 0 !== !!u.shield) { if (u.shield) { u.shield.removeFromParent(); u.shield = null; } else { player.add(u.shield = new T.Mesh(ball, bubbleSkin)); u.shield.scale.setScalar(1.15); } }
    if (p.hidden > 0 && Math.random() < dt * 30) burst(p.x, .3 + Math.random() * .8, p.y, "#a4a4ac", 1, { size: .22, up: .8, speed: .6, life: .8 });
    if (p.lucky > 0 && Math.random() < dt * 10) burst(p.x, .4, p.y, "#ffd23d", 1, { glow: true, up: 2.5, speed: 1, size: .06 });
    if (p.buffs.speed && p.walk && Math.random() < dt * 20) burst(p.x, .1, p.y, "#fff0b0", 1, { up: 1, speed: .4, size: .08 });
  }

  // Rod, line and float. The float flies out when you throw, bobs on the waves, and goes under when something bites.
  const POLE = () => [["cyl", [.022, .03, .5, 8], [0, .05, 0], [0, 0, 0], "#5a3a20"], ["cyl", [.013, .022, .62, 7], [0, .58, 0], [0, 0, 0], "#a87345"], ["cyl", [.006, .013, .56, 6], [0, 1.15, 0], [0, 0, 0], "#d9b07a"], ["cyl", [.055, .055, .06, 12], [.05, .12, 0], [0, 0, TAU / 4], "#aeb4ba", "metal"]];
  const FLOAT = () => [["ball", [.085], [0, .02, 0], [0, 0, 0], "#d9303a", "wet"], ["ball", [.078, .06, .078], [0, -.03, 0], [0, 0, 0], "#f6f1e6", "wet"], ["cyl", [.012, .012, .14, 6], [0, .12, 0], [0, 0, 0], "#f6f1e6"]];
  const lineSkin = new T.MeshBasicMaterial({ color: "#f4f8fa" }), tipAt = new T.Vector3();
  function fishingLine(player, p, dt) {
    const u = player.userData, on = (p.fish > 0 || p.tug > 0) && p.floats && u.rod && !p.down; if (!on) { if (u.line) u.line.visible = u.float.visible = false; return; }
    if (!u.line) { u.line = makeRope(12, lineSkin); u.float = sculpt("float", FLOAT); world.add(u.line, u.float); }
    u.line.visible = u.float.visible = true; if (u.thrown < 1 && (u.thrown = Math.min(1, u.thrown + dt / .5)) === 1) { ring(p.floats[0], p.floats[1], "#e8fbff", .7, .5); burst(p.floats[0], -.3, p.floats[1], "#d4f3ff", 7, { up: 2.2, size: .06, low: -.45 }); }
    const pull = p.tug > 0, k = u.thrown, back = Math.sin(k * Math.PI) * (k < .5 ? -1 : .4), [right, left] = [u.hands[1], u.hands[0]]; right.position.set(.12, .56, .32); left.position.set(-.02, .46, .26); right.rotation.set(.62 + back * .6 + (pull ? -.35 + Math.sin(time * 38) * .05 : Math.sin(time * 1.7) * .03), 0, 0);
    player.updateWorldMatrix(true, true); u.tip.getWorldPosition(tipAt); world.worldToLocal(tipAt);
    const [x, y] = p.floats, f = u.float.position, go = Math.max(0, (k - .35) / .65), nibble = !pull && Math.sin(time * .9 + p.id) > .93 ? Math.sin(time * 26) * .025 : 0;
    f.set(mix(tipAt.x, x, go), go < 1 ? mix(tipAt.y, -.36, go) + Math.sin(go * Math.PI) * .7 : -.35 + Math.sin(time * 2.1) * .035 + nibble - (pull ? .1 + Math.abs(Math.sin(time * 13)) * .07 : 0), mix(tipAt.z, y, go)); if (pull) { f.x += Math.sin(time * 17) * .07; f.z += Math.cos(time * 14) * .07; if (Math.random() < dt * 30) burst(f.x, -.3, f.z, "#d4f3ff", 1, { up: 2.4, speed: .9, size: .06, low: -.45 }); }
    u.float.rotation.set(Math.sin(time * 1.9) * .14, 0, Math.cos(time * 1.6) * .14);
    const slack = pull ? 0 : .32 * go; layRope(u.line, .008, (t, out) => out.set(mix(tipAt.x, f.x, t), mix(tipAt.y, f.y + .15, t) - Math.sin(t * Math.PI) * slack, mix(tipAt.z, f.z, t)));
  }
  function flyHome(dt) {
    for (let i = leaps.length - 1; i >= 0; i--) { const l = leaps[i]; l.t += dt / .62; if (l.t >= 1) { world.remove(l.mesh); leaps.splice(i, 1); continue; } l.mesh.position.set(mix(l.x, l.who.x, l.t), mix(-.3, .9, l.t) + Math.sin(l.t * Math.PI) * 1.5, mix(l.y, l.who.y, l.t)); l.mesh.rotation.set(time * 9, time * 5, 0); }
  }

  // The small friend that follows you, and the trail behind your feet.
  function company(player, p, dt) {
    const u = player.userData, style = styles[p.id] || {}, bird = p.wear.trinket === "shoulderParrot"; if (bird !== !!u.bird) { u.bird?.removeFromParent(); u.bird = null; if (bird) { u.bird = sculpt("pet parrot", PETS.parrot); u.bird.scale.setScalar(1.25); world.add(u.bird); } }
    if (u.bird) { const k = u.peck; if (k && (k.t -= dt) <= 0) u.peck = null; const out = k ? Math.sin(Math.max(0, k.t) / .4 * Math.PI) : 0, sx = p.x + Math.cos(u.angle || 0) * .3, sy = p.y - Math.sin(u.angle || 0) * .3; u.bird.position.set(mix(sx, k?.x ?? sx, out), (p.swim ? .3 : .82) + (u.lift || 0) + Math.abs(Math.sin(time * 3)) * .03, mix(sy, k?.y ?? sy, out)); u.bird.rotation.y = u.angle || 0; u.bird.visible = !p.away; }
    if (style.pet && PETS[style.pet] && !u.pet) { u.pet = sculpt(`pet ${style.pet}`, PETS[style.pet]); u.pet.scale.setScalar(1.15); world.add(u.pet); Object.assign(u, { px: p.x - .8, py: p.y }); }
    if (u.pet) {
      const dx = p.x - u.px, dy = p.y - u.py, d = Math.hypot(dx, dy), fly = ["parrot", "ghostling"].includes(style.pet); if (d > 9) { u.px = p.x - .8; u.py = p.y; } else if (d > 1) { const k = Math.min(1, dt * 3.4) * (d - 1) / d; u.px += dx * k; u.py += dy * k; }
      const moving = d > 1.15, low = S.floor.has(key(u.px, u.py)) ? 0 : S.sea && land.ground(u.px, u.py) || -.42; u.pet.visible = !p.away; u.pet.position.set(u.px, low + (fly ? .75 + Math.sin(time * 3) * .1 : Math.abs(Math.sin(time * 11)) * (moving ? .09 : 0)), u.py); u.pet.rotation.y = turn(u.pet.rotation.y, Math.atan2(dx, dy), 7, dt);
    }
    if (style.trail && p.walk && Math.random() < dt * 16) burst(p.x, p.swim ? -.3 : .12 + (u.lift || 0), p.y, TRAILS[style.trail][1], 1, { glow: style.trail !== "snow", up: 1.3, speed: .4, size: .09, life: .8, low: -.4 });
  }

  /* ---------- Light ---------- */
  const COLORS = ["sun", "sky", "ground", "deep", "shallow", "top", "low"], NUMBERS = ["power", "hemi", "lamp"];
  for (const l of LIGHT) for (const n of COLORS) l[n] = new T.Color(l[n]);
  const now = Object.fromEntries(COLORS.map((n) => [n, new T.Color()]));
  // Sun and moon both climb on the left and go down on the right.
  function skyPath(hour, dir) {
    const night = hour >= 1, a = Math.PI * (.09 + .82 * (hour % 1));
    // The moon hangs behind the raft, so you can see it mirrored in the water.
    return night ? dir.set(-.5 * Math.cos(a), .56 + .16 * Math.sin(a), -.62).normalize() : dir.set(-Math.cos(a), .3 + Math.sin(a) * .95, .4).normalize();
  }
  const side = new T.Vector3(), high = new T.Vector3();
  const lampColor = (i) => LIGHTS[styles[i]?.light]?.[1] || "#ffd9a0";
  function light(dt) {
    const clock = Math.min(1, Math.max(0, 1 - S.left / S.long));
    if (hour < 0 && menu) hour = .1;
    const goal = menu ? (hour + dt / 45) % 2 : S.day ? S.night ? clock : .62 + .38 * clock : 1 + clock;
    if (hour < 0) hour = goal;
    const away = ((goal - hour + 3) % 2) - 1;
    hour = menu ? goal : (hour + away * (1 - Math.exp(-2.5 * dt)) + 2) % 2;
    const i = Math.max(1, LIGHT.findIndex((l) => l.hour >= hour)), a = LIGHT[i - 1], b = LIGHT[i], t = (hour - a.hour) / (b.hour - a.hour);
    for (const n of COLORS) now[n].copy(a[n]).lerp(b[n], t);
    for (const n of NUMBERS) now[n] = mix(a[n], b[n], t);
    if (!menu) land.tint(now, dt); else { shared.haze.value.w = 0; scene.fog = null; } if (scene.fog) shared.span.value.set(scene.fog.near, scene.fog.far);
    for (const n of ["sun", "deep", "shallow", "top", "low"]) shared[n].value.copy(now[n]);
    const k = now.lamp, night = hour >= 1;
    shared.sunPower.value = now.power; shared.time.value = time; shared.moon.value = night ? 1 : 0;
    shared.stars.value = Math.max(0, Math.min(1, Math.min(hour - 1, 2 - hour) * 14));
    const body = shared.body.value, dir = shared.sunDir.value;
    skyPath(hour, dir); if (S.sea && !menu) { const c = Math.cos(S.sea.a), n = Math.sin(S.sea.a), { x, z } = dir; dir.x = x * c + z * n; dir.z = z * c - x * n; } // the sun stays where it is when the raft turns
    body.copy(dir);
    if (menu) { // low above the horizon, passing behind the name of the game
      const x = -1 + 2 * (hour % 1), way = Math.PI - (.3 + Math.sin(orbit) * .3) + x * -.36; // relative to where the camera looks
      body.set(-Math.sin(way), .115 - x * x * .1, Math.cos(way)).normalize(); dir.z = .5; dir.normalize();
    }
    sun.color.copy(now.sun); sun.intensity = now.power * (night ? 1 : 1.3);
    // The shadow picture moves in whole dots, or the edges of all shadows would shiver while you move.
    const dot = 30 / sun.shadow.mapSize.x; side.set(0, 1, 0).cross(dir).normalize(); high.copy(dir).cross(side); const u = Math.round((focus.x * side.x + focus.z * side.z) / dot) * dot, v = Math.round((focus.x * high.x + focus.z * high.z) / dot) * dot, w = focus.x * dir.x + focus.z * dir.z;
    sun.target.position.set(0, 0, 0).addScaledVector(side, u).addScaledVector(high, v).addScaledVector(dir, w); sun.position.copy(dir).multiplyScalar(32).add(sun.target.position);
    hemi.color.copy(now.sky); hemi.groundColor.copy(now.ground); hemi.intensity = now.hemi * (night ? 1 : .62);
    scene.environmentIntensity = mix(.3, .16, k); renderer.toneMappingExposure = 1.02;
    clouds.visible = !S.sea || menu; clouds.material.uniforms.strength.value = night ? .1 : .3 * Math.min(1, now.power / 2.5);
    const p = P, spots = [...S.blocks.values()].filter((b) => defOf(b).light && (!defOf(b).needs || b.live)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
    lamps.forEach((l, i) => {
      if (!i) { l.position.set(p.x, 1.7, p.y + .3); l.color.set(lampColor(p.id)); l.intensity = 5 * k; l.distance = 7; return; }
      const b = spots[i - 1];
      l.intensity = b ? (6 + b.lvl * 2 + Math.sin(time * 11 + i) * .9) * (.15 + .85 * k) : 0;
      if (b) { l.position.set(b.x + .5, b.type === "lantern" || b.type === "lamp" ? 1.2 : .8, b.y + .5); l.color.set(["eelTank", "tesla", "barrier", "aquarium", "shockTower"].includes(b.type) ? "#6fe6ff" : b.type === "lamp" ? "#ffeeb8" : b.type === "moonLamp" ? "#cfe0ff" : b.type === "lantern" && styles[0]?.light ? lampColor(0) : "#ff9a45"); l.distance = (b.type === "lamp" ? 9 : 6) + b.lvl; }
    });
    shared.lampPos.value.set(p.x, 0, p.y); shared.lamp.value.set(lampColor(p.id)).multiplyScalar(k * .25);
  }

  /* ---------- Camera ---------- */
  let width = 0, height = 0, scale = 1;
  function place(dt) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w !== width || h !== height || renderer.getPixelRatio() !== ratio) {
      width = w; height = h; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
      const d = Math.min(devicePixelRatio || 1, 2); overlay.width = w * d; overlay.height = h * d; paint.setTransform(d, 0, 0, d, 0, 0);
      camera.aspect = w / h; camera.updateProjectionMatrix();
    }
    if (menu) {
      orbit += dt * .07;
      const wide = w > h, r = wide ? 12.5 : 21, a = .3 + Math.sin(orbit) * .3;
      camera.position.set(CENTER + Math.sin(a) * r, 3.4 + Math.sin(orbit * 1.7) * .4, CENTER + Math.cos(a) * r);
      camera.lookAt(CENTER, wide ? 1.9 : 2.8, CENTER);
      focus.set(CENTER, 0, CENTER);
      return;
    }
    // Between "Normal" and "Close" of the first prototype.
    const tile = Math.max(40, Math.min(w / 10, Math.min(w / 17, (h - 100) / 11.2) * 1.22, 92 * scale)), far = h / (2 * tile * Math.tan(FOV * Math.PI / 360)) * pull;
    // On an island the camera goes along with you. While sailing it moves back, so you see more of the sea.
    const loose = S.sea ? mix(.72, 1, Math.max(0, Math.min(1, (Math.hypot(P.x - CENTER, P.y - CENTER) - 4) / 5))) : .72, ahead = P.steer ? 1.1 : 0;
    pull = reach(pull, P.steer ? 1.6 : S.sea?.fight ? 1.18 : 1, 2.2, dt); cam = far;
    // The camera turns along a little later than the raft, so you see the raft swing round.
    if (S.sea) { compass ??= S.sea.a; let off = compass - S.sea.a; off *= Math.exp(-(P.steer ? 1.5 : 4) * dt); if (Math.abs(off) < .0005) off = 0; compass = S.sea.a + Math.max(-.85, Math.min(.85, off)); lag = compass - S.sea.a; } else lag = 0;
    const reach2 = ahead * (S.sea?.v || 0) * .32;
    focus.x = reach(focus.x, mix(CENTER, P.x, loose), 5, dt); focus.z = reach(focus.z, mix(CENTER, P.y, loose) + .25 - reach2, 5, dt);
    shake = Math.max(0, shake - dt * .9);
    const j = shake * shake * 2.2;
    camera.position.set(focus.x + Math.sin(time * 61) * j - Math.sin(lag) * Math.cos(PITCH) * far, Math.sin(PITCH) * far + Math.sin(time * 47) * j, focus.z + Math.cos(lag) * Math.cos(PITCH) * far);
    camera.lookAt(focus.x + Math.sin(time * 61) * j, 0, focus.z);
  }
  const spot = new T.Vector3(), ray = new T.Raycaster(), ground = new T.Plane(new T.Vector3(0, 1, 0), 0);
  const project = (x, y, z) => { spot.set(x, z, y).project(camera); return [(spot.x + 1) / 2 * width, (1 - spot.y) / 2 * height]; };
  function tileAt(px, py) {
    ray.setFromCamera(new T.Vector2(px / width * 2 - 1, 1 - py / height * 2), camera);
    return ray.ray.intersectPlane(ground, spot) ? { x: Math.floor(spot.x), y: Math.floor(spot.z) } : null;
  }

  /* ---------- Build preview and outline ---------- */
  let ghost = null, ghostId = null;
  const outline = new T.Group();
  for (const [w, d, x, z] of [[1.04, .05, 0, .5], [1.04, .05, 0, -.5], [.05, 1.04, .5, 0], [.05, 1.04, -.5, 0]]) { const m = new T.Mesh(new T.BoxGeometry(w, .04, d), new T.MeshBasicMaterial({ color: "#fff", toneMapped: false })); m.position.set(x, .04, z); outline.add(m); }
  scene.add(outline);
  function showBuild(build) {
    const id = build?.at ? build.id : null;
    if (id !== ghostId) { ghost?.removeFromParent(); ghost = id && makeBlock(id); ghostId = id; if (ghost) { scene.add(ghost); ghost.traverse((o) => { o.castShadow = false; }); } }
    const face = !build && !menu && S && !S.over && !P.down ? focusOf(S, P)?.b : null;
    outline.visible = !!(id || face);
    if (ghost) {
      const good = build.ok ? basics().good : basics().bad;
      ghost.traverse((o) => { if (o.isMesh) o.material = good; });
      ghost.position.set(build.at.x + .5, .02 + Math.sin(time * 5) * .02, build.at.y + .5); ghost.rotation.y = reach(ghost.rotation.y, -(build.rot || 0) * Math.PI / 2, 18, .016);
      outline.position.set(build.at.x + .5, .02, build.at.y + .5);
      outline.children.forEach((c) => c.material.color.set(build.ok ? "#8dff9a" : "#ff4a4a"));
    } else if (face) { outline.position.set(face.x + .5, .02, face.y + .5); outline.children.forEach((c) => c.material.color.set("#ffffff")); }
  }

  /* ---------- Things drawn on top: health bars and words ---------- */
  function bar(x, y, z, part, color, w) {
    const [sx, sy] = project(x, y, z); w *= scale;
    paint.fillStyle = "#140d10cc"; paint.beginPath(); paint.roundRect(sx - w / 2 - 2, sy - 2, w + 4, 10, 4); paint.fill();
    paint.fillStyle = color; paint.beginPath(); paint.roundRect(sx - w / 2, sy, Math.max(2, w * Math.max(0, part)), 6, 3); paint.fill();
  }
  function drawOverlay(dt) {
    paint.clearRect(0, 0, width, height);
    if (menu) return;
    land.overlay(paint, width, height, dt, project, P, scale, (x, y, text, color, size) => { paint.textAlign = "center"; paint.font = `900 ${Math.round(size * scale)}px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`; paint.lineWidth = 4 * scale; paint.lineJoin = "round"; paint.strokeStyle = "#1c1216"; paint.strokeText(text, x, y); paint.fillStyle = color; paint.fillText(text, x, y); });
    for (const m of S.mobs) if (m.hp < m.max && !MONSTERS[m.type].boss && !(m.under > 0)) MONSTERS[m.type].boat ? bar(m.x, m.y, 1.5, m.hp / m.max, "#ff8a3a", 130) : bar(m.x, m.y, m.z + m.size * 1.45, m.hp / m.max, "#e23b3b", 34 + m.size * 12);
    for (const b of S.blocks.values()) if (b.hp < b.max - .5) bar(b.x + .5, b.y + .5, 1.35, b.hp / b.max, "#5fd06f", 40);
    for (const b of S.blocks.values()) { // a dry plant shows a drop, a machine without power a lightning bolt
      const drop = b.type === "planter" && b.crop?.days > 0 && !b.crop.wet && S.sea?.sky !== "rain", bolt = defOf(b).needs && !b.live; if (!drop && !bolt) continue;
      const [x, y] = project(b.x + .5, b.y + .5, b.type === "lamp" ? 1.75 : 1.25), n = 8 * scale; paint.lineWidth = 4; paint.lineJoin = "round"; paint.strokeStyle = "#140d10"; paint.fillStyle = drop ? "#7fd4ff" : "#ffcf3a"; paint.beginPath();
      if (drop) { paint.moveTo(x, y - n * 1.2); paint.quadraticCurveTo(x + n * 1.3, y + n * .3, x, y + n); paint.quadraticCurveTo(x - n * 1.3, y + n * .3, x, y - n * 1.2); } else [[.25, -1.2], [-.7, .2], [-.05, .2], [-.3, 1.2], [.75, -.25], [.1, -.25]].forEach(([a, c], i) => paint[i ? "lineTo" : "moveTo"](x + a * n, y + c * n));
      paint.closePath(); paint.stroke(); paint.fill();
    }
    for (const p of S.players) if (p !== P && !p.away) { // your friend
      const [x, y] = project(p.x, p.y, p.down ? .9 : 1.85);
      paint.textAlign = "center"; paint.font = `900 ${Math.round(14 * scale)}px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`; paint.lineWidth = 4 * scale; paint.strokeStyle = "#1c1216"; paint.lineJoin = "round"; paint.strokeText(p.name || "Friend", x, y); paint.fillStyle = "#ffe27a"; paint.fillText(p.name || "Friend", x, y);
      bar(p.x, p.y, p.down ? .8 : 1.72, p.hp / p.stats.max, "#e23b3b", 44);
    }
    const p = P;
    if (p.swim || p.breath < p.stats.breath - .05) { // breath, as a row of bubbles
      const [x, y] = project(p.x, p.y, p.swim ? .55 : 1.75), n = 6, part = p.breath / p.stats.breath * n, blink = p.breath < 1 && Math.floor(time * 6) % 2;
      for (let i = 0; i < n; i++) {
        const full = Math.max(0, Math.min(1, part - i)), bx = x + (i - (n - 1) / 2) * 15;
        paint.beginPath(); paint.arc(bx, y, 6.5, 0, 7); paint.fillStyle = "#0c2333c0"; paint.fill(); paint.lineWidth = 2; paint.strokeStyle = blink ? "#ff6a5a" : "#0b1a26"; paint.stroke();
        if (full > .05) { paint.beginPath(); paint.arc(bx, y, 5.2 * full, 0, 7); paint.fillStyle = blink ? "#ff9a8a" : "#7fdcff"; paint.fill(); paint.beginPath(); paint.arc(bx - 1.6, y - 1.8, 1.5 * full, 0, 7); paint.fillStyle = "#ffffffd0"; paint.fill(); }
      }
    }
    paint.textAlign = "center"; paint.lineJoin = "round";
    for (const w of words) {
      w.life -= dt; w.z += dt * 1.1;
      const [x, y] = project(w.x, w.y, w.z), grow = 1 + Math.max(0, w.life - .8) * 3;
      paint.globalAlpha = Math.min(1, w.life * 3);
      paint.font = `900 ${Math.round(17 * w.size * grow * scale)}px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`;
      paint.lineWidth = 5 * scale; paint.strokeStyle = "#1c1216"; paint.strokeText(w.text, x, y);
      paint.fillStyle = w.color; paint.fillText(w.text, x, y);
    }
    paint.globalAlpha = 1;
    for (let i = words.length - 1; i >= 0; i--) if (words[i].life <= 0) words.splice(i, 1);
  }
  function updateBits(dt) {
    let a = 0, b = 0;
    for (let i = bits.length - 1; i >= 0; i--) {
      const p = bits[i];
      if ((p.life -= dt) <= 0) { bits.splice(i, 1); continue; }
      p.vy -= (p.glow ? 5 : 11) * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y = Math.max(p.low, p.y + p.vy * dt);
      dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(p.r + time * 4, p.r, 0); dummy.scale.setScalar(p.size * Math.min(1, p.life / p.max * 2)); dummy.updateMatrix();
      const target = p.glow ? sparks : cloud, n = p.glow ? b++ : a++;
      target.setMatrixAt(n, dummy.matrix); target.setColorAt(n, tint.set(p.color));
    }
    cloud.count = a; sparks.count = b;
    for (const c of [cloud, sparks]) { c.instanceMatrix.needsUpdate = true; c.instanceColor.needsUpdate = true; }
    for (const r of rings) if (r.visible) { const u = r.userData; u.t += dt; const k = u.t / u.max; if (k >= 1) r.visible = false; else { r.scale.setScalar(u.size * (1 - (1 - k) ** 3)); r.material.opacity = (1 - k) * .9; } }
  }

  /* ---------- Pictures for the menus ---------- */
  let studio = null;
  const icons = new Map();
  const large = new Map(); // the last few big pictures
  function icon(id, px = 112) { // a small canvas with a picture of a block, item or piece of gear
    if (px === 112 && icons.has(id)) return icons.get(id); if (px > 112 && large.has(`${id}@${px}`)) return large.get(`${id}@${px}`);
    if (!studio) {
      const c = document.createElement("canvas"), r = new T.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true });
      r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
      const s = new T.Scene(), cam = new T.OrthographicCamera(-.5, .5, .5, -.5, .1, 20), key = new T.DirectionalLight("#fff3dc", 3.4), rim = new T.DirectionalLight("#9fd0ff", 1.3);
      key.position.set(-2, 4, 3); rim.position.set(3, 2, -2); s.add(key, rim, new T.HemisphereLight("#dff1ff", "#7a6a5a", 1.3));
      s.environment = environment(r); s.environmentIntensity = .7;
      studio = { c, r, s, cam };
    }
    const { c, r, s, cam } = studio, block = BLOCKS[id], gear = GEAR[id], mob = id.startsWith("mob:") && id.split(":"), look = id.startsWith("look:") && JSON.parse(id.slice(5)), pet = id.startsWith("pet:") && PETS[id.slice(4)], model = look ? makePlayer(look, look.dress) : pet ? sculpt(`pet ${id.slice(4)}`, pet) : id.startsWith("ship:") ? sculpt(`ship ${id.slice(5)} `, SHIP[id.slice(5)]) : id.startsWith("thing:") ? sculpt(`thing ${id.slice(6)}`, THINGS[id.slice(6)]) : mob ? makeMonster(mob[1], mob[2]) : makeAnything(id), holder = new T.Group();
    if (gear?.slot === "weapon") model.rotation.set(0, gear.kind === "bow" && id !== "iceStaff" && id !== "slingshot" ? Math.PI / 2 : 0, gear.id === "slingshot" ? 0 : -.75);
    else model.rotation.y = block ? .6 : .35;
    holder.add(model); s.add(holder);
    holder.updateMatrixWorld(true);
    const min = new T.Vector3(9, 9, 9), max = new T.Vector3(-9, -9, -9), v = new T.Vector3();
    cam.position.set(0, block ? 5 : 3.4, 6); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); // measure as the camera sees it
    model.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 3) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).applyMatrix4(cam.matrixWorldInverse); min.min(v); max.max(v); } });
    const half = Math.max(max.x - min.x, max.y - min.y) / 2 * 1.08, x = (min.x + max.x) / 2, y = (min.y + max.y) / 2;
    Object.assign(cam, { left: x - half, right: x + half, top: y + half, bottom: y - half }); cam.updateProjectionMatrix();
    if (studio.px !== px) { studio.px = px; r.setSize(px, px, false); }
    r.render(s, cam); s.remove(holder);
    const out = document.createElement("canvas"); out.width = out.height = px;
    out.getContext("2d").drawImage(c, 0, 0);
    if (px > 112) { large.set(`${id}@${px}`, out); if (large.size > 90) large.delete(large.keys().next().value); } else if (!look) icons.set(id, out);
    return out;
  }

  /* ---------- Every frame ---------- */
  return {
    icon, tileAt, project,
    // The spot on the ground under the mouse.
    pointAt(px, py) { ray.setFromCamera(new T.Vector2(px / width * 2 - 1, 1 - py / height * 2), camera); return ray.ray.intersectPlane(ground, spot) ? { x: spot.x, y: spot.z } : null; },
    hasIcon: (id, px = 112) => px > 112 ? large.has(`${id}@${px}`) : icons.has(id),
    // me = which of the players is you; crew = the name, character and flag of everyone on board
    setGame(state, me = 0, crew = []) {
      S = state; P = S.players[me]; hour = -1; styles = S.players.map((p, i) => crew[i]?.style || {}); pull = 1; compass = null; hurtBlock = null; land.setGame(S);
      const deck = RAFTS[styles[0].raft]; basics().raft.color.set(deck?.[1] || "#ffffff").multiplyScalar(deck?.[2] || 1);
      for (const l of leaps) world.remove(l.mesh); leaps.length = 0; for (const o of [...people, ...flags]) { if (o.userData.line) world.remove(o.userData.line, o.userData.float); o.userData.bird?.removeFromParent(); o.userData.dispose?.(); o.userData.pet?.removeFromParent(); world.remove(o); }
      people = S.players.map((p, i) => { const o = makePlayer(p.look, styles[i]); o.scale.setScalar(1.12); o.rotation.order = "YXZ"; world.add(o); return o; });
      flags = S.players.map((p, i) => { const f = makeFlag(crew[i]?.flag, i ? 1 : -1, FLAGS[styles[i].flag]?.[1]); const row = [...S.floor.keys()].filter((k) => k.endsWith(`,${LOW}`)).map((k) => parseInt(k)); f.position.set(i ? Math.max(...row) + 1.08 : Math.min(...row) - .08, 0, LOW + .6); world.add(f); return f; });
      if (shopBoat) { world.remove(shopBoat); shopBoat = null; } words.length = bits.length = 0; for (const m of Object.values(views)) { for (const v of m.values()) { v.userData.done?.(); world.remove(v); } m.clear(); }
    },
    setScale(v) { scale = v; },
    setMenu(on) { menu = on; if (!on) focus.set(CENTER, 0, CENTER); },
    event(e) { effects[e.type]?.(e); },
    render(dt, build, wire) {
      time += dt;
      rebuildFloor();
      if ((hurtLook -= dt) <= 0) { hurtLook = .4; hurtBlock = null; for (const b of S.blocks.values()) if (b.hp < b.max * .99 && (!hurtBlock || b.hp / b.max < hurtBlock.hp / hurtBlock.max)) hurtBlock = b; }
      place(dt); land.update(dt, time, P, { sail: styles[0]?.sail, sailColor: SAILS[styles[0]?.sail]?.[1] }); light(dt); S.players.forEach((p, i) => updatePlayer(people[i], p, dt)); for (const f of flags) f.userData.wave(time);
      sync(views.blocks, S.blocks.values(), (b) => makeBlock(b.type), (v, b) => updateBlock(v, b, dt));
      if (S.links.length || views.links.size) { const by = new Map([...S.blocks.values()].map((b) => [b.id, b])); sync(views.links, S.links.map(([a, b]) => ({ a: by.get(a), b: by.get(b) })).filter((l) => l.a && l.b), makeWire, (v, l) => layWire(v, l.a, l.b, !!(l.a.live && l.b.live)), (l) => `${l.a.id} ${l.b.id}`); }
      showWire(wire); flyHome(dt);
      const cracks = S.cracks || {}; sync(views.cracks, Object.keys(cracks).filter((k) => S.floor.has(k)), crackLook, (v, k) => { const [x, y] = k.split(",").map(Number), n = Math.min(1, cracks[k]); v.position.set(x + .5, .035, y + .5); v.rotation.y = x * 1.57; v.scale.set(.5 + n * .5, 1, .5 + n * .5); }, (k) => k);
      sync(views.mobs, S.mobs, (m) => lightShadow(makeMonster(m.type, m.variant)), (v, m) => updateMob(v, m, dt));
      sync(views.loot, S.loot, (l) => { const g = makeItem(l.item); g.scale.setScalar(.85); return g; }, (v, l) => { v.position.set(l.x, l.z + .06 + Math.sin(time * 3 + l.id) * .04 + (S.sea ? land.ground(l.x, l.y) ?? -.38 : 0), l.y); v.rotation.y = time * 1.4 + l.id; v.visible = l.life > 6 || Math.floor(time * 8) % 2 === 0; });
      sync(views.shots, S.shots, (s) => { const g = makeShot(s.kind); if (s.kind === "slam") g.scale.set(s.r || 1, 1, s.r || 1); return g; }, (v, s) => { v.visible = !(s.wait > 0); v.position.set(s.x, s.kind === "bolt" || s.kind === "slam" ? .07 + (S.sea && land.ground(s.x, s.y) || 0) : s.lob ? .5 + Math.sin(Math.max(0, s.life) / .5 * Math.PI) * 1.6 : s.kind === "gull" ? 1.1 : .55, s.y); v.rotation.y = Math.atan2(s.vx, s.vy); if (s.lob && s.kind !== "bolt" && s.kind !== "slam") v.rotation.x = time * 9; if (s.kind === "gull") v.rotation.z = Math.sin(time * 25 + s.id) * .5; if (s.kind === "rocket" && Math.random() < dt * 40) burst(s.x, .55, s.y, "#c9c2b8", 1, { up: .4, speed: .3, size: .12, life: .4 }); });
      const berth = shopSpot(S); if (berth) { // the merchant comes from another side every time, with the counter towards you
        if (!shopBoat) { shopBoat = makeShop(); world.add(shopBoat); shopBoat.userData.far = 11; } const u = shopBoat.userData, [sx, sy] = SIDES[u.side = S.shopSide || 0]; u.far = reach(u.far, 0, 1.6, dt); u.at = berth; shopBoat.position.set(berth.x + sx * u.far, -.06 + Math.sin(time * 1.1) * .04, berth.y + sy * u.far); shopBoat.rotation.set(0, -u.side * TAU / 4, Math.sin(time * .9) * .012);
        const g = u.gus; g.rotation.y = turn(g.rotation.y, Math.atan2(P.x - berth.x, P.y - berth.y) - shopBoat.rotation.y, 5, dt); g.position.y = .05 + Math.abs(Math.sin(time * 1.8)) * .02;
      } else if (shopBoat) { const u = shopBoat.userData, [sx, sy] = SIDES[u.side]; u.far += dt * 4; shopBoat.position.x += sx * dt * 4; shopBoat.position.z += sy * dt * 4; if (u.far > 14) { world.remove(shopBoat); shopBoat = null; } }
      tilt = reach(tilt, (S.sea?.w || 0) * Math.min(1, S.sea?.v / 4 || 0) * .055, 3, dt); dip = reach(dip, -Math.min(.03, (S.sea?.v || 0) * .004), 2, dt); // it leans over in a bend, and lifts its nose
      world.rotation.z = Math.sin(time * .8) * .0035 + tilt; world.rotation.x = Math.sin(time * .63) * .003 - dip; world.position.y = CENTER * (world.rotation.x - world.rotation.z);
      showBuild(build); updateBits(dt); updateSpots();
      renderer.render(scene, camera);
      drawOverlay(dt);
      // Lower the sharpness a little when the device cannot keep up.
      frames++; if (dt > .026) slowFrames++;
      if (frames === 90) { if (slowFrames > 45 && ratio > .7) { ratio = Math.max(.7, ratio - .25); if (ratio <= 1 && !small) sun.shadow.mapSize.set(1024, 1024); } frames = slowFrames = 0; }
    },
    stats: () => ({ ...renderer.info.render, ...renderer.info.memory, ratio }),
  };
}
