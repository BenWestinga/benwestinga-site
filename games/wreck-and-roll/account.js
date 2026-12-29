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
  let p = local(), hide = [], listed = false, name = "", ref = null, online = false, saving, learning, run = null;
  // Signed in, and what we have here is of that account.
  const signed = () => !!ref && net.site.state.kind === "member" && net.site.state.accountRef === ref, me = () => signed() ? name.toLowerCase() : "-";
  function news(n) { if (n.ach.length || n.bps.length) on.news(n); }
  function take(profile, id = ref) { ref = id; name = profile.name; p = profile.p; hide = profile.hide; listed = profile.listed; on.profile(profile); on.change(); }
  function leave() { clearTimeout(saving); clearTimeout(learning); ref = null; name = ""; p = local(); hide = []; listed = false; run = null; on.profile(null); on.change(); }
  // Makes this page fit whoever is signed in now. Somebody who is signed out keeps their game until they stop it.
  async function follow(playing) {
    const s = net.site.state; if (s.kind === "member" && s.accountRef === ref || s.kind !== "member" && (!ref || playing || s.kind === "error")) return;
    if (ref) leave(); if (s.kind === "member") { const { profile } = await net.ask("me"); if (net.site.state.accountRef === s.accountRef) take(profile, s.accountRef); }
  }
  async function begin(S, friendsRun) { // gives this game a number, so nothing is ever counted twice
    run = null; if (S.cheat || S.mode === "versus") return;
    S.runs ||= {}; const old = S.runs[me()];
    if (!signed()) { const runs = store.get("runs", {}); if (!runs[old]) { S.runs["-"] = `l${Date.now().toString(36)}`; runs[S.runs["-"]] = { tally: {}, time: 0 }; for (const k of Object.keys(runs).slice(0, -12)) delete runs[k]; store.set("runs", runs); p.games++; store.set("progress", p); } run = S.runs["-"]; return; }
    delete S.runs["-"];
    if (old) { run = old; if (await send(S) !== 410) return; }
    try { run = S.runs[me()] = (await net.ask("run", { mode: S.mode, ...(friendsRun && { with: friendsRun }), ...(S.time > 5 && { from: summary(S) }) })).run; } catch { run = null; }
  }
  async function send(S, leaving) { // returns 0, or the number of the problem
    if (!run || S.cheat || S.mode === "versus" || ref && !signed()) return 0; const mine = run, r = summary(S);
    if (!signed()) {
      const runs = store.get("runs", {}), mineToo = runs[mine]; if (!mineToo) return 0; const n = report(p, mineToo, r);
      for (const id of r.bps) if (!p.bps[id] && mayUnlock(p, r, id)) { p.bps[id] = Date.now(); const more = settle(p); n.ach.push(...more.ach); n.bps.push(...more.bps); }
      store.set("runs", runs); store.set("progress", p); news(n); on.change(); return 0;
    }
    try { const a = await net.ask("report", { run: mine, ...r }, leaving); if (signed()) { p = a.p; news(a.news); on.change(); } return 0; } catch (e) { if (e.status === 410) run = null; return e.status || 1; }
  }
  // Clothes and other things to show off.
  function changed() {
    if (!ref) { store.set("progress", p); return; }
    clearTimeout(saving); saving = setTimeout(() => signed() && net.ask("save", { style: p.style, shown: p.shown, hide, listed }).catch(() => {}), 500);
  }
  return {
    get p() { return p; }, get hide() { return hide; }, get listed() { return listed; }, get name() { return name; }, get online() { return online; }, get run() { return run; },
    signed, me, leave, follow, begin, send, news, get mine() { return !!ref; }, // mine: what is here is of an account, so it does not belong in this browser
    async check() { await net.site.check(); online = await net.online(); await follow().catch(() => {}); return online; },
    async list(on) { const { profile } = await net.ask("save", { listed: on }); listed = profile.listed; }, // on the lists of best players, or not
    know(ids) { clearTimeout(learning); learning = setTimeout(() => signed() && net.ask("save", { known: ids }).catch(() => {}), 4000); }, // for the Atlas
    owned: () => ownedBy(p), style: () => styleOf(p), level: () => levelOf(p),
    wear(kind, id) { const s = { ...p.style }; if (s[kind] === id || !id) delete s[kind]; else s[kind] = id; p.style = cleanStyle(s, ownedBy(p)); changed(); on.change(); },
    show(id) { p.shown = p.shown.includes(id) ? p.shown.filter((x) => x !== id) : [...p.shown, id].slice(-6); changed(); },
    hiding(part) { hide = hide.includes(part) ? hide.filter((x) => x !== part) : [...hide, part]; changed(); },
    progress(m) { p = m.p; news(m.news); on.change(); }, // the server counted a match
  };
}
