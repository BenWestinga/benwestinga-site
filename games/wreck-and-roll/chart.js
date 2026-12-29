// The map of the Campaign: dark until you have been there. Drag to move, scroll to zoom, click to put down a marker.
import { WORLD, CELL, ZONES, zoneAt, PLACES, QUESTS, MAIN, edge } from "./world.js";
import { MAPSIZE, visible } from "./campaign.js";
import { CENTER } from "./sim.js";

const TAU = Math.PI * 2;
export const MARKS = [["X", "#ff5a4a"], ["!", "#ffd23d"], ["?", "#7fd0ff"], ["♥", "#ff9ad0"], ["●", "#8dff9a"]];
let paper = null;
function sea() { // the colours of all seas, drawn once
  if (paper) return paper;
  const c = document.createElement("canvas"), n = 150, p = c.getContext("2d"); c.width = c.height = n; const img = p.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const z = ZONES[zoneAt((x + .5) * WORLD / n, (y + .5) * WORLD / n)], v = parseInt(z.color.slice(1), 16), k = .62 + (Math.sin(x * .9 + y * .3) + Math.sin(y * 1.3)) * .025; img.data.set([(v >> 16) * k, (v >> 8 & 255) * k, (v & 255) * k, 255], (y * n + x) * 4); }
  p.putImageData(img, 0, 0); return paper = c;
}
export function createChart({ el, button }, act) {
  let zoom = 0, mid = null, kind = 0;
  const seen = (S, x, y) => S.chart[Math.min(MAPSIZE - 1, Math.max(0, Math.floor(y / CELL))) * MAPSIZE + Math.min(MAPSIZE - 1, Math.max(0, Math.floor(x / CELL)))];
  function draw(canvas, S, k, cx, cy, small) { // k: pixels per metre
    const g = canvas.getContext("2d"), W = canvas.width, H = canvas.height, X = (x) => W / 2 + (x - cx) * k, Y = (y) => H / 2 + (y - cy) * k, d = W / (canvas.clientWidth || W);
    g.fillStyle = "#1a1310"; g.fillRect(0, 0, W, H); g.imageSmoothingEnabled = true; g.drawImage(sea(), X(0), Y(0), WORLD * k, WORLD * k);
    const s = S.sea, text = (t, x, y, size, color) => { g.font = `900 ${size * d}px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`; g.textAlign = "center"; g.lineJoin = "round"; g.lineWidth = 3.5 * d; g.strokeStyle = "#1c1216"; g.strokeText(t, x, y); g.fillStyle = color; g.fillText(t, x, y); };
    for (const p of Object.values(PLACES)) {
      if (!s.found[p.id] && (p.hidden || !seen(S, p.x, p.y))) continue; if (p.hidden === "lantern" && !visible(S, p)) continue;
      const land = ZONES[zoneAt(p.x, p.y)].land; g.beginPath(); for (let i = 0; i <= 28; i++) { const a = i / 28 * TAU, r = edge(p, a) * k; g.lineTo(X(p.x) + Math.cos(a) * r, Y(p.y) + Math.sin(a) * r); } g.closePath();
      g.fillStyle = p.reef ? "#ffffff40" : land[p.sand ? 0 : 1]; g.strokeStyle = p.reef ? "#ffffff90" : land[0]; g.lineWidth = Math.max(1, 1.4 * k); g.fill(); g.setLineDash(p.reef ? [4 * d, 4 * d] : []); g.stroke(); g.setLineDash([]);
    }
    // Fog: everything you have not seen yet.
    g.fillStyle = "#1a1310"; const c = CELL * k, x0 = Math.max(0, Math.floor((cx - W / 2 / k) / CELL)), x1 = Math.min(MAPSIZE - 1, Math.floor((cx + W / 2 / k) / CELL)), y0 = Math.max(0, Math.floor((cy - H / 2 / k) / CELL)), y1 = Math.min(MAPSIZE - 1, Math.floor((cy + H / 2 / k) / CELL));
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) if (!S.chart[j * MAPSIZE + i]) { const e = c * .22; g.beginPath(); g.roundRect(X(i * CELL) - e, Y(j * CELL) - e, c + e * 2, c + e * 2, c * .5); g.fill(); }
    for (const p of Object.values(PLACES)) if (s.found[p.id] && !small && k / d > .85 && !(p.hidden === "lantern" && !visible(S, p))) text(p.name, X(p.x), Y(p.y) + (p.r + 5) * k + 8 * d, 12, s.done[`beacon.${s.beacon}`] && p.things.some((t) => t.id === `beacon.${s.beacon}`) ? "#ffd23d" : "#ffffff");
    if (!small) for (const id in ZONES) { const z = ZONES[id]; if ((s.zone === id || s.flags[`zone.${id}`]) && k / d <= .85) text(z.name, X(z.x), Y(z.y), 14, "#fff3c4"); }
    const goal = MAIN.find((id) => s.quests[id] === 1), at = goal && PLACES[QUESTS[goal].at]; if (at) { const x = Math.max(12 * d, Math.min(W - 12 * d, X(at.x))), y = Math.max(16 * d, Math.min(H - 6 * d, Y(at.y))); text("★", x, y + 6 * d, small ? 18 : 24, "#ffd23d"); }
    const e = s.event; if (e && e.kind !== "whale" && (small ? Math.hypot(e.x - cx, e.y - cy) < 70 : 1)) text({ raid: "⚔", ship: "⚑", treasure: "◆" }[e.kind], X(e.x), Y(e.y) + 6 * d, small ? 15 : 20, "#ff9a5a");
    if (seen(S, s.merchant.x, s.merchant.y)) text("$", X(s.merchant.x), Y(s.merchant.y) + 5 * d, small ? 13 : 17, "#8dff9a");
    for (const [x, y, m] of s.marks) text(MARKS[m][0], X(x), Y(y) + 6 * d, small ? 14 : 20, MARKS[m][1]);
    const x = X(s.x + CENTER), y = Y(s.y + CENTER), r = (small ? 7 : 9) * d; g.save(); g.translate(x, y); g.rotate(Math.PI - s.turn); g.beginPath(); g.moveTo(0, -r * 1.35); g.lineTo(r, r); g.lineTo(0, r * .5); g.lineTo(-r, r); g.closePath(); g.fillStyle = "#ffffff"; g.strokeStyle = "#1c1216"; g.lineWidth = 3 * d; g.stroke(); g.fill(); g.restore();
  }
  return {
    mini(canvas, S) { const d = Math.min(2, devicePixelRatio || 1), w = Math.round(canvas.clientWidth * d); if (!w) return; if (canvas.width !== w) canvas.width = canvas.height = w; draw(canvas, S, w / 130, S.sea.x + CENTER, S.sea.y + CENTER, true); },
    page(S) { // the big map
      const canvas = el("canvas", "chart"), box = el("div", "chart-box", canvas), size = () => { const d = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(canvas.clientWidth * d); canvas.height = Math.round(canvas.clientHeight * d); return d; };
      mid ||= null; zoom ||= 2.2; const here = () => { mid = { x: S.sea.x + CENTER, y: S.sea.y + CENTER }; }; here();
      const paint = () => { if (!canvas.isConnected || !canvas.clientWidth) return; const d = size(); zoom = Math.max(canvas.clientHeight / WORLD * .98, Math.min(7, zoom)); draw(canvas, S, zoom * d, mid.x, mid.y, false); };
      let from = null, moved = 0;
      canvas.addEventListener("pointerdown", (e) => { canvas.setPointerCapture(e.pointerId); from = [e.clientX, e.clientY]; moved = 0; });
      canvas.addEventListener("pointermove", (e) => { if (!from) return; const k = canvas.getBoundingClientRect().width / canvas.clientWidth, dx = (e.clientX - from[0]) / k, dy = (e.clientY - from[1]) / k; moved += Math.abs(dx) + Math.abs(dy); if (moved < 5) return; mid.x = Math.max(0, Math.min(WORLD, mid.x - dx / zoom)); mid.y = Math.max(0, Math.min(WORLD, mid.y - dy / zoom)); from = [e.clientX, e.clientY]; paint(); });
      canvas.addEventListener("pointerup", (e) => { if (from && moved < 5 && e.button === 0) { const r = canvas.getBoundingClientRect(), k = r.width / canvas.clientWidth; act("mark", mid.x + ((e.clientX - r.left) / k - canvas.clientWidth / 2) / zoom, mid.y + ((e.clientY - r.top) / k - canvas.clientHeight / 2) / zoom, kind); setTimeout(paint, 60); } from = null; });
      canvas.addEventListener("wheel", (e) => { e.preventDefault(); zoom *= e.deltaY < 0 ? 1.2 : 1 / 1.2; paint(); }, { passive: false });
      const marks = el("div", "marks", ...MARKS.map(([t, c], i) => { const b = button(t, `tiny blue${i === kind ? " gold" : ""}`, () => { kind = i; for (const o of marks.children) o.classList.toggle("gold", o === b); }); b.style.color = c; b.setAttribute("aria-label", `Marker ${i + 1}`); return b; }));
      const by = (f, name, text) => { const b = button(text, "tiny blue", () => { zoom *= f; paint(); }); b.setAttribute("aria-label", name); return b; };
      box.append(el("div", "chart-tools", marks, by(1.4, "Zoom in", "+"), by(1 / 1.4, "Zoom out", "−"), button("My raft", "tiny blue", () => { here(); paint(); })));
      requestAnimationFrame(paint); const again = setInterval(() => { if (!canvas.isConnected) clearInterval(again); else if (!from) paint(); }, 500);
      return [box, el("p", "", "Click to put down a marker, click it again to take it away. Drag to look around, scroll to zoom.")];
    },
  };
}
