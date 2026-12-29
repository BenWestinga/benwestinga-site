// Saved Campaigns. auto: where you stopped. checkpoint: the moment you arrived at this level; when you sink you go back to that.
// A guest's Campaign stays in this browser. With an account it is kept there, see games/shared/site/saves.js, and nothing of it stays in this browser.
import * as Sim from "./sim.js";
import * as net from "./net.js";
import { MAIN } from "./world.js";
import { createSaveClient } from "../shared/site/saves.js";

const SAY = { dirty: "Not saved yet", saving: "Saving…", saved: "Saved", offline: "No connection. Your progress is only in this tab", waiting: "Saving in a moment…" };
// on: hold() stops the game for a question, resume() goes on, restart(state) starts from another save, menu() leaves without saving
export function createSaves(store, account, ui, on) {
  const { el } = ui, line = document.getElementById("saving"), client = createSaveClient({ gameId: "wreck-and-roll", schemaVersion: 1, session: net.site });
  let mine = { auto: null, checkpoint: null }, asked = "", hush; // mine: what is in the account, with what happened since
  const guest = (slot) => { const d = store.get(`save.-.${slot}`, null); return d?.state ? d : null; }, putGuest = (slot, state) => store.set(`save.-.${slot}`, { state, at: Date.now() });
  const send = () => { client.checkpoint(mine).catch(() => {}); };
  const describe = (state) => { const text = state?.auto || state?.checkpoint; if (!text) return "No Campaign"; const S = Sim.unpack(text), done = MAIN.filter((id) => S.sea.quests[id] === 2).length; return `${Object.keys(S.sea.clear).length} levels cleared, ${done === MAIN.length ? "finished" : `chapter ${done + 1} of ${MAIN.length}`}, ${Math.round(S.time / 60)} minutes played`; };

  client.onStatus((status) => {
    clearTimeout(hush); line.textContent = SAY[status] || "Not saved"; line.className = status; line.hidden = false; if (status === "saved") hush = setTimeout(() => { line.hidden = true; }, 2500);
    if (["retry", "conflict", "signedout", "invalid", "upgrade"].includes(status)) { on.hold(); ask(status); } else if (status === "changed") on.menu();
  });
  function ask(what) { // the game stands still until you have chosen
    asked = what; const close = () => { asked = ""; on.resume(); }, leave = ["Stop without saving", "red", () => { asked = ""; client.discard(); on.menu(); }];
    if (what === "retry") return ui.modal("Not saved yet", [el("p", "", "The website cannot be reached. Your progress is only in this tab, so do not close it.")], [["Try again", "", () => { close(); client.retry(); }], leave]);
    if (what === "signedout") return ui.modal("You are signed out", [el("p", "", `Sign in as ${account.name} again to keep your progress. It is only in this tab now. A new tab opens; come back here when you are done.`)], [["Sign in", "", () => net.signIn(true)], leave]);
    if (what === "conflict") {
      const there = client.latest, when = there.updatedAt ? new Date(there.updatedAt).toLocaleString("en-GB", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "";
      return ui.modal("Two different Campaigns", [el("p", "", "You also played somewhere else. Which one do you want to keep?"), el("div", "versions", el("div", "", el("b", "", "In your account"), el("span", "", describe(there.state)), el("small", "", when)), el("div", "", el("b", "", "In this tab"), el("span", "", describe(mine)), el("small", "", "Now")))],
        [["Load the one in my account", "", () => { asked = ""; mine = client.resolve("load").state; on.restart(pick("auto") || pick("checkpoint")); }],
          ["Keep the one in this tab", "red", () => ui.modal("Are you sure?", [el("p", "", `This will be gone: ${describe(there.state)}.`)], [["Yes, keep this tab", "red", () => { close(); client.resolve("replace"); }], ["No", "blue", () => ask("conflict")]])]]);
    }
    ui.modal("This cannot be saved", [el("p", "", what === "upgrade" ? "The game was updated. Reload the page to go on. What was saved before is still there." : "Something in this game is not right, so it was not saved. What was saved before is still there. Reload the page to go back to that.")], [["Reload", "", () => { client.discard(); location.reload(); }], ["Play on without saving", "blue", () => { asked = ""; on.resume(); }]]);
  }
  const pick = (slot) => mine[slot] ? { state: mine[slot] } : null;
  net.site.on(() => { if (asked === "signedout" && client.canRecover()) ui.modal("Welcome back", [el("p", "", "Your progress of this tab is still here.")], [["Save it and go on", "", () => { asked = ""; client.recover().catch(() => ask("signedout")); on.resume(); }], ["Stop without saving", "red", () => { asked = ""; client.discard(); on.menu(); }]]); });
  addEventListener("beforeunload", (e) => { if (client.pending) e.preventDefault(); });

  return {
    // Gets the newest from the account first. Fails when that is not possible; then nothing may be started, because that would hide what you have.
    async get(slot) {
      if (!account.signed()) { if (net.site.state.kind === "error") throw new Error("Your account cannot be reached now."); return guest(slot); }
      if (!client.pending) mine = (await client.load()).state; return pick(slot);
    },
    save(S, slot) { const state = Sim.pack(S); if (!account.mine) return putGuest(slot, state); if (!client.ready) return; mine = { ...mine, [slot]: state }; send(); },
    // Sinking: that is also where you go on.
    async back() { if (!account.mine) { const d = guest("checkpoint"); if (d) putGuest("auto", d.state); return d; } if (client.ready) { mine = { ...mine, auto: mine.checkpoint }; send(); } return pick("checkpoint"); },
    async wipe() { if (!account.mine) { for (const slot of ["auto", "checkpoint"]) store.set(`save.-.${slot}`, { state: "" }); return; } if (!client.ready) await client.load(); mine = { auto: null, checkpoint: null }; send(); },
    // A Campaign that you played as a guest. Only for an account that never saved one.
    offer: () => account.signed() && client.ready && !client.stored && !client.pending ? guest("auto") || guest("checkpoint") : null,
    async adopt() { mine = { auto: guest("auto")?.state ?? null, checkpoint: guest("checkpoint")?.state ?? null }; const saved = client.checkpoint(mine); await client.flush(); await saved; for (const slot of ["auto", "checkpoint"]) store.set(`save.-.${slot}`, { state: "" }); return pick("auto") || pick("checkpoint"); },
    // Everything saved? true or false, and never longer than a few seconds.
    settled: (leaving) => Promise.race([client.flush(leaving).then(() => true, () => false), new Promise((done) => setTimeout(done, 4000, false))]),
    forget() { asked = ""; client.discard(); mine = { auto: null, checkpoint: null }; line.hidden = true; }, get pending() { return client.pending; },
  };
}
