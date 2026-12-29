// Your own character, flag and account.
import { STYLE, FLAG, fixLook, paintFlag } from "./models.js";
import * as net from "./net.js";

const COLORS = ["#1c1216", "#ffffff", "#8a8f96", "#d9303a", "#f2812a", "#ffd02e", "#63bb2f", "#1f6f3a", "#6cc8f2", "#1f5fb0", "#8e4fb0", "#e66aa0", "#8a5a33", "#f3cda8"];
const NAMES = { skin: "Skin", hair: "Hair", hairColor: "Hair color", face: "Face", hat: "Hat", shirt: "Shirt", pants: "Pants" };

export function createProfile(ui, view, audio, store, account, own) { // own: the page with your profile, from hub.js
  const { el, button } = ui, saved = store.get("profile", {});
  const me = { look: fixLook(saved.look), flag: { name: String(saved.flag?.name || "").slice(0, 14), art: typeof saved.flag?.art === "string" ? saved.flag.art : "" } };
  let tab = "look", timer;
  const keep = () => {
    store.set("profile", me);
    clearTimeout(timer); if (net.signedIn()) timer = setTimeout(() => net.ask("save", { look: me.look, flag: me.flag }).catch(() => {}), 800);
  };
  function take(profile) { me.look = fixLook(profile.look); me.flag = { name: profile.flag.name, art: profile.flag.art }; if (!me.flag.name) me.flag.name = profile.name.slice(0, 14); store.set("profile", me); }
  const portrait = () => { const { outfit, hat } = account.style(); return view.icon(`look:${JSON.stringify({ ...me.look, dress: { outfit, hat } })}`); };

  function lookPage() {
    const page = el("div", "look"), face = portrait(), rows = el("div", "rows"); face.className = "portrait";
    for (const [k, label] of Object.entries(NAMES)) {
      const row = el("div", "choice", el("b", "", label));
      if (STYLE[k][0][0] === "#") row.append(...STYLE[k].map((c, i) => { const b = button("", `dot${me.look[k] === i ? " on" : ""}`, () => { me.look[k] = i; change(); }); b.style.background = c; b.setAttribute("aria-label", `${label} ${i + 1}`); return b; }));
      else { const turn = (d) => () => { me.look[k] = (me.look[k] + d + STYLE[k].length) % STYLE[k].length; change(); }, a = button("◀", "tiny blue", turn(-1)), z = button("▶", "tiny blue", turn(1)); a.setAttribute("aria-label", `Previous ${label}`); z.setAttribute("aria-label", `Next ${label}`); row.append(a, el("span", "", STYLE[k][me.look[k]]), z); }
      rows.append(row);
    }
    page.append(face, rows);
    return page;
  }
  function change() { audio.play("click"); keep(); show(); }

  function flagPage() {
    const board = el("canvas", "board"), c = board.getContext("2d", { willReadFrequently: true }), small = el("canvas", "small"), undo = [];
    board.width = FLAG.w; board.height = FLAG.h; c.fillStyle = "#ffffff"; c.fillRect(0, 0, FLAG.w, FLAG.h);
    let color = COLORS[3], size = 4, fill = false, last = null;
    const show2 = () => paintFlag(small, me.flag), store2 = () => { me.flag.art = board.toDataURL("image/png"); keep(); show2(); };
    if (me.flag.art) { const i = new Image(); i.onload = () => c.drawImage(i, 0, 0, FLAG.w, FLAG.h); i.src = me.flag.art; }
    const remember = () => { undo.push(c.getImageData(0, 0, FLAG.w, FLAG.h)); if (undo.length > 30) undo.shift(); };
    const at = (e) => { const r = board.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * FLAG.w, (e.clientY - r.top) / r.height * FLAG.h]; };
    function dab(x, y) { // hard pixels, so filling works well
      c.fillStyle = color; const r = size / 2;
      for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) if (Math.hypot(i + .5 - x, j + .5 - y) <= Math.max(.7, r)) c.fillRect(i, j, 1, 1);
    }
    function pour(x, y) {
      const img = c.getImageData(0, 0, FLAG.w, FLAG.h), d = new Uint32Array(img.data.buffer), n = parseInt(color.slice(1), 16), to = (255 << 24 | (n & 255) << 16 | n & 0xff00 | n >> 16) >>> 0, start = Math.floor(y) * FLAG.w + Math.floor(x), from = d[start], todo = [start];
      if (from === to || from === undefined) return;
      while (todo.length) { const i = todo.pop(); if (d[i] !== from) continue; d[i] = to; const cx = i % FLAG.w; if (cx) todo.push(i - 1); if (cx < FLAG.w - 1) todo.push(i + 1); if (i >= FLAG.w) todo.push(i - FLAG.w); if (i < d.length - FLAG.w) todo.push(i + FLAG.w); }
      c.putImageData(img, 0, 0);
    }
    board.addEventListener("pointerdown", (e) => { board.setPointerCapture(e.pointerId); remember(); last = at(e); if (fill) { pour(...last); last = null; store2(); } else dab(...last); });
    board.addEventListener("pointermove", (e) => { if (!last) return; const p = at(e), n = Math.ceil(Math.hypot(p[0] - last[0], p[1] - last[1])) + 1; for (let i = 1; i <= n; i++) dab(last[0] + (p[0] - last[0]) * i / n, last[1] + (p[1] - last[1]) * i / n); last = p; });
    board.addEventListener("lostpointercapture", () => { if (last) { last = null; store2(); } });
    const colors = el("div", "colors", ...COLORS.map((k) => { const b = button("", `dot${k === color ? " on" : ""}`, () => { color = k; for (const o of colors.children) o.classList.toggle("on", o === b); }); b.style.background = k; b.setAttribute("aria-label", `Color ${k}`); return b; }));
    const tools = el("div", "tools"), tool = (name, on, run) => { const b = button(name, `tiny ${on ? "gold" : "blue"}`, () => { run(); if (b.dataset.pick) for (const o of tools.querySelectorAll("[data-pick]")) o.className = `tiny ${o === b ? "gold" : "blue"}`; }); return b; };
    for (const [name, s] of [["Thin", 2], ["Normal", 4], ["Thick", 10]]) { const b = tool(name, s === 4, () => { size = s; fill = false; }); b.dataset.pick = 1; tools.append(b); }
    const f = tool("Fill", false, () => { fill = true; }); f.dataset.pick = 1;
    tools.append(f, tool("Undo", false, () => { const i = undo.pop(); if (i) { c.putImageData(i, 0, 0); store2(); } }), tool("Clear", false, () => { remember(); c.fillStyle = "#ffffff"; c.fillRect(0, 0, FLAG.w, FLAG.h); store2(); }));
    const name = el("input"); name.maxLength = 14; name.value = me.flag.name; name.placeholder = "Your name"; name.setAttribute("aria-label", "Name on your flag"); name.addEventListener("input", () => { me.flag.name = name.value.trim(); keep(); show2(); });
    show2();
    return el("div", "flag", el("div", "", board, colors, tools), el("div", "side", el("b", "", "This is how it looks on your raft"), small, el("label", "", "Name on your flag", name)));
  }

  function accountPage(then = show) {
    const page = el("div", "account");
    if (account.signed()) {
      page.append(el("p", "", `You are signed in as ${account.name}. Your character, flag, Campaign and everything you earn are saved in your account.`), button("Sign out", "red", async () => { await net.signOut(); account.leave(); show(); }));
    } else if (!account.online) page.append(el("p", "", "This site has no game server yet, so there are no accounts here. You can play alone, and this browser remembers what you earn."));
    else {
      const field = (label, type, auto) => { const i = el("input"); i.type = type; i.maxLength = type === "password" ? 100 : 16; i.autocomplete = auto; return [el("label", "", label, i), i]; };
      const [a, name] = field("Name", "text", "username"), [b, pass] = field("Password", "password", "current-password"), error = el("p", "error", ""), form = el("form", "", a, b);
      const go = (path) => async () => {
        error.textContent = "One moment…";
        try { const { profile } = await net.ask(path, { name: name.value, pass: pass.value, ...(path === "signup" && { look: me.look, flag: me.flag }) }); account.take(profile); audio.play("upgrade"); then(); } catch (e) { error.textContent = e.message; audio.play("no"); }
      };
      form.addEventListener("submit", (e) => { e.preventDefault(); go("login")(); });
      form.append(el("p", "hint", "Choose a password that you do not use anywhere else. There is no way to get it back, so remember it well."), error, el("div", "row", Object.assign(button("Sign in", "", () => {}), { type: "submit" }), button("New account", "blue", go("signup"))));
      page.append(form);
    }
    return page;
  }
  let back = () => {};
  function show(done) {
    if (done) back = done;
    const tabs = el("div", "pick", ...Object.entries({ look: "Character", flag: "Flag", own: "Profile", account: "Account" }).map(([id, name]) => button(name, tab === id ? "gold" : "blue", () => { tab = id; audio.play("click"); show(); })));
    ui.modal("You", [tabs, { look: lookPage, flag: flagPage, own, account: accountPage }[tab]()], [["Done", "", back]]);
    document.querySelector("#modal .sheet").classList.add("wide");
  }
  // Before you can play: make an account or sign in.
  function signIn(then, stop) { ui.modal("Who are you?", [el("p", "", "Make an account to play. It keeps your Campaign and everything you earn, and your friends can find you."), accountPage(then)], [["Back", "blue", stop]]); }
  const face = () => ({ name: account.name || me.flag.name || "Player", look: me.look, style: account.style() });
  return { me, show, take, signIn, face, card: () => ({ ...face(), flag: me.flag }) };
}
