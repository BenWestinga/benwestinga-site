// The connection with the server: accounts, progress and playing with someone else.
const API = "/api/wreck/";
// Accounts will belong to the whole website, not to this game. Until then everybody plays as a guest and this browser remembers everything.
export const ACCOUNTS = false;
let token = null;
try { if (ACCOUNTS) token = localStorage.getItem("wreck-and-roll.token"); else for (const k of Object.keys(localStorage)) if (k === "wreck-and-roll.token" || /^wreck-and-roll\.save\.(?!-\.)/.test(k)) localStorage.removeItem(k); } catch { /* storage blocked */ }
const keep = (t) => { token = t; try { if (t) localStorage.setItem("wreck-and-roll.token", t); else localStorage.removeItem("wreck-and-roll.token"); } catch { /* storage blocked */ } };

export async function ask(path, body, leaving = false) { // leaving: the page closes, so nobody waits for the answer
  let reply, data;
  try {
    reply = await fetch(API + path, { method: body ? "POST" : "GET", headers: { ...(body && { "Content-Type": "application/json" }), ...(token && { Authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body), keepalive: leaving, signal: AbortSignal.timeout(8000) });
    data = await reply.json();
  } catch { throw new Error("The game server is not reachable"); } // also when this site has no game server
  if (!reply.ok) { if (reply.status === 401 && token && path !== "login") keep(null); throw Object.assign(new Error(data.error || "Something went wrong"), { status: reply.status }); }
  if (data.token) keep(data.token);
  return data;
}
export const signedIn = () => !!token;
export const online = () => ask("status").then((r) => r.ok === true, () => false);
export async function signOut() { try { await ask("logout", {}); } catch { /* forget it here anyway */ } keep(null); }

// One room with two seats. on: room, peer, gone, here, left, lost, back, closed, error, progress, message
export function connect(on) {
  let socket, seat = null, joined = false, over = false, lostAt = 0, timer;
  const call = (name, ...args) => on[name]?.(...args);
  function open(first) {
    socket = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}${API}ws`);
    socket.onopen = () => { if (token) control({ t: "hello", token }); control(seat ? { t: "back", ...seat } : first); };
    socket.onmessage = ({ data }) => {
      if (data[0] === ">" || data[0] === "~") return call("message", JSON.parse(data.slice(1)));
      const m = JSON.parse(data);
      if (m.t === "cup") seat = null, joined = true;
      if (m.t === "room") seat = { code: m.code, seat: m.seat, key: m.key };
      if (m.t === "back") lostAt = 0;
      if (m.t === "error" || m.t === "closed") close();
      call(m.t, m);
    };
    socket.onclose = () => {
      if (over) return;
      if (joined) { over = true; return call("closed"); } // a tournament does not wait for you
      if (!seat) { over = true; return call("error", { text: "The game server is not reachable" }); }
      if (!lostAt) { lostAt = Date.now(); call("lost"); }
      if (Date.now() - lostAt > 45000) { over = true; return call("closed"); }
      timer = setTimeout(open, 700);
    };
  }
  const ready = () => socket?.readyState === 1, control = (m) => { if (ready()) socket.send(JSON.stringify(m)); };
  function close() { over = true; clearTimeout(timer); if (ready()) { try { socket.send('{"t":"leave"}'); } catch { /* closing */ } } socket?.close(); }
  addEventListener("pagehide", close, { once: true });
  return {
    start: open, close, control, // control: for the server itself, not for your friend
    send(m) { if (ready()) socket.send(`>${JSON.stringify(m)}`); },
    // Positions: skipped when the line is busy, because a newer one follows at once.
    quick(m) { if (ready() && socket.bufferedAmount < 60000) socket.send(`~${JSON.stringify(m)}`); },
    drop() { socket?.close(); }, // for tests: as if the connection fails
  };
}
