// Keeps the progress of one game in the account. A game only calls load, checkpoint and flush; everything that can go wrong is handled here.
// status: "saved", "dirty", "saving", "offline", "waiting", or one that stops saving until somebody decides:
// "retry", "conflict", "signedout", "changed", "invalid", "upgrade".
const STOPS = new Set(["retry", "conflict", "signedout", "changed", "invalid", "upgrade"]);
export function createSaveClient({ gameId, schemaVersion, session, pause = 1000, patience = 600000, uuid = () => crypto.randomUUID(), now = Date.now, later = (run, ms) => setTimeout(run, ms), never = clearTimeout }) {
  const path = `me/games/${gameId}/save`, listeners = new Set();
  let mark = null, owner = null, base = 0, count = 0, status = "saved", latest = null, stored = false;
  let sending = null, queued = null, running = false, timer = null, waiting = [];
  function say(next) { if (next !== status) { status = next; for (const run of [...listeners]) run(next); } }
  const pending = () => !!(sending || queued);
  const settle = (upTo) => { waiting = waiting.filter((w) => { if (w.n > upTo) return true; w.done(); return false; }); };
  const giveUp = (code) => { const all = waiting; waiting = []; for (const w of all) w.fail(Object.assign(new Error(code), { code })); };
  function stop(why) { never(timer); timer = null; say(why); }
  function drop() { sending = queued = latest = null; stop("saved"); giveUp("dropped"); }

  async function load() {
    drop(); const { contextId, accountRef } = session.state; mark = null; const save = await session.api("GET", path);
    if (save.schemaVersion !== schemaVersion) { stop("upgrade"); throw Object.assign(new Error("Reload the page"), { code: "upgrade_required" }); }
    mark = contextId; owner = accountRef; base = save.revision; stored = save.revision > 0; say("saved"); return save;
  }
  function checkpoint(state) {
    if (!mark) return Promise.reject(Object.assign(new Error("Load first"), { code: "not_loaded" }));
    const n = ++count; queued = { n, state: JSON.stringify(state) }; const done = new Promise((ok, fail) => waiting.push({ n, done: ok, fail })); done.catch(() => {}); // the status says it too
    if (!STOPS.has(status)) { if (!sending) { say("dirty"); if (!timer) timer = later(() => { timer = null; send(); }, pause); } }
    return done;
  }
  function send(leaving) {
    if (running || STOPS.has(status)) return; never(timer); timer = null;
    if (!sending) { if (!queued) return; sending = { n: queued.n, base, state: queued.state, id: uuid(), tries: 0, since: now() }; queued = null; sending.body = `{"requestId":"${sending.id}","baseRevision":${sending.base},"schemaVersion":${schemaVersion},"state":${sending.state}}`; }
    return attempt(leaving);
  }
  const next = () => { if (pending() && !timer) send(); };
  async function attempt(leaving) {
    const job = sending, from = mark; running = true; say("saving");
    try {
      if (session.state.contextId !== mark) throw Object.assign(new Error(), { code: session.state.kind === "member" ? "session_changed" : "signed_out" });
      const reply = await session.api("PUT", path, job.body, { leaving: leaving && job.body.length < 60000 });
      running = false; if (sending !== job || mark !== from) return next(); // this was for somebody else, or was thrown away
      base = reply.acceptedRevision; stored = true; sending = null; settle(job.n); if (queued) { say("dirty"); send(); } else say("saved");
    } catch (error) {
      running = false; if (sending !== job || mark !== from) return next();
      const { code, status: http } = error;
      if (code === "stale_revision") { latest = error.latest; return stop("conflict"); }
      if (code === "signed_out") return stop("signedout");
      if (code === "session_changed") { mark = null; drop(); return stop("changed"); }
      if (code === "upgrade_required") return stop("upgrade");
      if (http && http !== 429 && http < 500) return stop("invalid");
      job.tries++; if (now() - job.since > patience || job.tries > 12) return stop("retry");
      const calm = http === 429 ? 0 : Math.min(30000, 1000 * 2 ** (job.tries - 1)) * (.7 + Math.random() * .6); // the same message again, a little later each time
      say(http === 429 ? "waiting" : "offline"); timer = later(() => { timer = null; send(); }, Math.max(calm, (error.retryAfter || 0) * 1000));
    }
  }
  // Another account on this page: nothing of the old one stays. The same one, or nobody for now: keep it and wait.
  const off = session.on((next) => { if (!mark) return; if (next.kind === "member" && next.accountRef !== owner) { mark = null; drop(); stop("changed"); } else if (next.kind === "guest" && pending()) stop("signedout"); });

  return {
    load, checkpoint, get status() { return status; }, get pending() { return pending(); }, get latest() { return latest; }, get ready() { return !!mark; }, get stored() { return stored; },
    onStatus(run) { listeners.add(run); return () => listeners.delete(run); },
    // Waits until everything is saved. Fails when somebody has to decide something first.
    async flush(leaving = false) { if (!pending()) return; if (STOPS.has(status)) throw Object.assign(new Error(status), { code: status }); const n = count, all = new Promise((ok, fail) => waiting.push({ n, done: ok, fail })); all.catch(() => {}); send(leaving); return all; },
    retry() { if (status !== "retry" || !sending) return; sending.tries = 0; sending.since = now(); say("dirty"); send(); },
    // After a conflict. "load": take what is on the server, and give it back. "replace": put this tab's progress on top of exactly the save that was shown.
    resolve(choice) {
      if (status !== "conflict" || !latest) return null; const there = latest; latest = null; base = there.revision;
      if (choice === "load") { drop(); return there; }
      queued ||= { n: sending.n, state: sending.state }; sending = null; say("dirty"); send(); return null;
    },
    // Signed out in the middle of a game and signed in again on another page. Only for the same account.
    canRecover: () => status === "signedout" && session.state.kind === "member" && session.state.accountRef === owner,
    async recover() { if (!this.canRecover()) return false; mark = session.state.contextId; await session.api("GET", path); say("dirty"); send(); return true; },
    discard() { mark = null; drop(); }, // signing out clears it always
    close() { this.discard(); off(); },
  };
}
