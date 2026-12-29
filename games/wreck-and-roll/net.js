// The connection with the server: progress, best players and playing with others. Who you are is up to the website, see games/shared/site/session.js.
import { createSession } from "../shared/site/session.js";
export const site = createSession();
// leaving: the page closes, so nobody waits for the answer
export const ask = (path, body, leaving = false) => site.api(body ? "POST" : "GET", `wreck/${path}`, body, { leaving, timeout: 8000 });
export const online = () => site.state.kind === "none" ? Promise.resolve(false) : ask("status").then((r) => r.ok === true, () => false);
// Signing in happens on the homepage. aside: in a new tab, so a game that is still going on here is not lost.
export function signIn(aside) { if (aside) window.open("/#inloggen/terug", "_blank"); else window.top.location.href = "/#inloggen/wreck-and-roll"; }

// One room with two seats. on: room, peer, gone, here, left, lost, back, closed, error, progress, message
export function connect(on) {
  let socket, seat = null, joined = false, over = false, lostAt = 0, timer;
  const call = (name, ...args) => on[name]?.(...args);
  function open(first) {
    socket = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/wreck/ws`);
    socket.onopen = () => { if (site.state.contextId) control({ t: "hello", context: site.state.contextId }); control(seat ? { t: "back", ...seat } : first); };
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
