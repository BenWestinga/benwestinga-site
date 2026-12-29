// What you have earned. With the game server the server decides and keeps it; without one this browser does.
import * as net from "./net.js";
import { fresh, report, settle, mayUnlock, summary, styleOf, ownedBy, levelOf } from "./progress.js";
import { cleanStyle } from "./cosmetics.js";

export function createAccount(store, on) { // on.news({ ach, bps }), on.profile(profile from the server), on.change()
  function local() {
    const p = { ...fresh(), ...store.get("progress", {}) }, old = store.get("record", 0); // "record": from older versions of the game
    if (old > p.best.endless) { p.best.endless = old; p.best.endlessAt = Date.now(); settle(p); }
    return p;
  }
  let p = local(), hide = [], name = "", online = false, saving, run = null;
  const signed = () => online && !!name, me = () => signed() ? name.toLowerCase() : "-";
  function news(n) { if (n.ach.length || n.bps.length) on.news(n); }
  function take(profile) { name = profile.name; p = profile.p; hide = profile.hide; on.profile(profile); on.change(); }
  function leave() { name = ""; p = local(); hide = []; run = null; on.change(); }
  async function begin(S, friendsRun) { // gives this game a number, so nothing is ever counted twice
    run = null; if (S.cheat || S.mode === "versus") return;
    S.runs ||= {}; const old = S.runs[me()];
    if (!signed()) { const runs = store.get("runs", {}); if (!runs[old]) { S.runs["-"] = `l${Date.now().toString(36)}`; runs[S.runs["-"]] = { tally: {}, time: 0 }; for (const k of Object.keys(runs).slice(0, -12)) delete runs[k]; store.set("runs", runs); p.games++; store.set("progress", p); } run = S.runs["-"]; return; }
    if (old) { run = old; if (await send(S) !== 410) return; }
    try { run = S.runs[me()] = (await net.ask("run", { mode: S.mode, with: friendsRun })).run; } catch { run = null; }
  }
  async function send(S, leaving) { // returns 0, or the number of the problem
    if (!run || S.cheat || S.mode === "versus") return 0; const mine = run, r = summary(S);
    if (!signed()) {
      const runs = store.get("runs", {}), mineToo = runs[mine]; if (!mineToo) return 0; const n = report(p, mineToo, r);
      for (const id of r.bps) if (!p.bps[id] && mayUnlock(p, r, id)) { p.bps[id] = Date.now(); const more = settle(p); n.ach.push(...more.ach); n.bps.push(...more.bps); }
      store.set("runs", runs); store.set("progress", p); news(n); on.change(); return 0;
    }
    try { const a = await net.ask("report", { run: mine, ...r }, leaving); if (signed()) { p = a.p; news(a.news); on.change(); } return 0; } catch (e) { if (e.status === 410) run = null; return e.status || 1; }
  }
  // Clothes and other things to show off.
  function changed() {
    if (!signed()) { store.set("progress", p); return; }
    clearTimeout(saving); saving = setTimeout(() => net.ask("style", { style: p.style, shown: p.shown, hide }).catch(() => {}), 500);
  }
  return {
    get p() { return p; }, get hide() { return hide; }, get name() { return name; }, get online() { return online; }, get run() { return run; },
    signed, me, take, leave, begin, send, news,
    async check() { online = await net.online(); if (online && net.signedIn() && !name) await net.ask("me").then((r) => take(r.profile), () => {}); return online; },
    owned: () => ownedBy(p), style: () => styleOf(p), level: () => levelOf(p),
    wear(kind, id) { const s = { ...p.style }; if (s[kind] === id || !id) delete s[kind]; else s[kind] = id; p.style = cleanStyle(s, ownedBy(p)); changed(); on.change(); },
    show(id) { p.shown = p.shown.includes(id) ? p.shown.filter((x) => x !== id) : [...p.shown, id].slice(-6); changed(); },
    hiding(part) { hide = hide.includes(part) ? hide.filter((x) => x !== part) : [...hide, part]; changed(); },
    progress(m) { p = m.p; news(m.news); on.change(); }, // the server counted a match
  };
}
