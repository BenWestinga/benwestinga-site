// Saved Campaigns. auto: where you stopped. checkpoint: the moment you arrived at this level; when you sink you go back to that.
// Kept in this browser and, when you have an account, also on the server. The newest one is used.
import * as Sim from "./sim.js";
import * as net from "./net.js";
import { MAIN } from "./world.js";

export function createSaves(store, account) {
  const at = (slot) => `save.${account.me()}.${slot}`, stamp = {};
  function put(slot, data, leaving) { // at once in the browser, a moment later on the server
    data.at = Math.max(Date.now(), (stamp[slot] || 0) + 1); stamp[slot] = data.at;
    store.set(at(slot), data); if (account.signed()) net.ask("slot", { name: slot, data }, leaving && data.state.length < 60000).catch(() => {});
  }
  async function get(slot) { // null when there is nothing
    let data = store.get(at(slot), null);
    if (account.signed()) try { const there = (await net.ask(`slot?name=${slot}`)).data; if (there && !(data?.at >= there.at)) data = there; } catch { /* then the one in this browser */ }
    return data?.state ? data : null;
  }
  return {
    get,
    save(S, slot, leaving) { const done = MAIN.filter((id) => S.sea.quests[id] === 2).length; put(slot, { state: Sim.pack(S), info: `${Object.keys(S.sea.clear).length} levels · ${done === MAIN.length ? "finished" : `chapter ${done + 1} of ${MAIN.length}`}` }, leaving); },
    // Sinking: that is also where you go on.
    async back() { const data = await get("checkpoint"); if (data) put("auto", { state: data.state, info: data.info }); return data; },
    wipe() { for (const slot of ["auto", "checkpoint"]) put(slot, { state: "", info: "" }); },
  };
}
