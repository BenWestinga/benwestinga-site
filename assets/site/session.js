// Who is signed in on this page. The homepage and every game use this one file.
// kind: "loading", "none" (this website has no accounts yet), "error", "guest" or "member".
export function createSession({ fetch: get = (...a) => globalThis.fetch(...a), channel, watch = true } = {}) {
  let state = { kind: "loading" }, asking = null, turn = 0; // turn: goes up with everything we know for sure, so an older answer cannot undo it
  const listeners = new Set();
  const wire = channel ?? (typeof BroadcastChannel === "function" && watch ? new BroadcastChannel("site-account") : null);
  function become(next) { const old = state; state = next; if (old.kind !== next.kind || old.contextId !== next.contextId || old.username !== next.username) for (const run of [...listeners]) run(next, old); return state; }
  const view = (v) => v.signedIn ? { kind: "member", registrationOpen: v.registrationOpen, username: v.username, contextId: v.contextId, accountRef: v.accountRef, canAdmin: v.canAdmin } : { kind: "guest", registrationOpen: v.registrationOpen };
  const problem = (status, code, message, more = {}) => Object.assign(new Error(message), { status, code, ...more });

  // Sends the mark of this page along. An answer for an account that is no longer on this page is thrown away.
  async function api(method, path, body, { leaving = false, timeout = 12000 } = {}) {
    const mark = state.contextId, headers = {}; if (mark) headers["X-Player-Context"] = mark; if (method !== "GET") { headers["X-Game-Client"] = "1"; headers["Content-Type"] = "application/json"; }
    let reply, data = null;
    try { reply = await get(`/api/${path}`, { method, headers, body: method === "GET" ? undefined : typeof body === "string" ? body : JSON.stringify(body ?? {}), credentials: "same-origin", cache: "no-store", keepalive: leaving, signal: AbortSignal.timeout(timeout) }); if (reply.status !== 204) data = await reply.json(); } catch { throw reply && !/json/.test(reply.headers.get("content-type") || "") ? problem(reply.status, "no_server", "This website has no accounts yet.") : problem(0, "offline", "The website cannot be reached."); }
    if (mark !== state.contextId && !path.startsWith("auth/")) throw problem(409, "session_changed", "Another account is signed in now.");
    if (reply.ok) return data;
    const { code = "failed", message = "Something went wrong.", field } = data?.error || {}, after = Number(reply.headers.get("retry-after")) || 0;
    if (mark && mark === state.contextId && code === "signed_out") sure({ kind: "guest", registrationOpen: state.registrationOpen }); // no waiting: the server is certain
    if (mark && (code === "signed_out" || code === "session_changed")) check();
    throw problem(reply.status, code, message, { field, retryAfter: after, latest: data?.latest });
  }
  const sure = (next) => { turn++; return become(next); };
  // Asks the server again. Used when the page opens, and when you come back to it.
  function check() {
    return asking ||= (async () => {
      const mine = turn;
      try {
        const reply = await get("/api/session", { credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(8000) });
        const data = /json/.test(reply.headers.get("content-type") || "") ? await reply.json() : null;
        if (mine !== turn) { asking = null; return check(); }
        if (data) return reply.ok ? become(view(data)) : unsure();
        return reply.status === 404 || reply.ok ? become({ kind: "none" }) : unsure(); // a website with only pages
      } catch { return unsure(); } finally { asking = null; }
    })();
  }
  const unsure = () => state.kind === "member" ? state : become({ kind: "error" }); // never pretend that you are a guest
  const tell = () => { try { wire?.postMessage("changed"); } catch { /* the other pages find out when you go there */ } };
  if (wire) wire.onmessage = () => check();
  if (watch) { const again = () => { if (document.visibilityState === "visible" && state.kind !== "loading") check(); }; addEventListener("focus", again); addEventListener("pageshow", (e) => { if (e.persisted) check(); }); document.addEventListener("visibilitychange", again); }

  return {
    get state() { return state; }, api, check, on(run) { listeners.add(run); return () => listeners.delete(run); },
    async register(username, email, password) { const v = view(await api("POST", "auth/register", { username, ...(email && { email }), password })); sure(v); tell(); return v; },
    async login(identifier, password) { const v = view(await api("POST", "auth/login", { identifier, password })); sure(v); tell(); return v; },
    // Only says that you are signed out when the server is sure of it.
    async logout(everywhere = false) { await api("POST", everywhere ? "auth/logout-all" : "auth/logout"); sure({ kind: "guest", registrationOpen: state.registrationOpen }); tell(); },
    async over(path, body) { await api("POST", path, body); sure({ kind: "guest", registrationOpen: state.registrationOpen }); tell(); }, // a new password, or no account any more: signed out everywhere
  };
}
