// The whole website on this computer: the pages, the accounts and the rooms of Wreck & Roll, behind one address.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { openDatabase, databaseFile, dataDir } from "./accounts/db.mjs";
import { createAccounts } from "./accounts/service.mjs";
import { createWreckServer } from "./wreck-server.mjs";

const LOCAL = /^(127\.0\.0\.1|localhost|\[::1\])$/;
// Everything that can be set, from the environment. See the table in docs/accounts.md.
export function configFrom(env = process.env) {
  const port = Number(env.PORT || 8000), origin = env.SITE_ORIGIN || `http://127.0.0.1:${port}`, url = new URL(origin), local = LOCAL.test(url.hostname);
  if (url.origin !== origin) throw new Error("SITE_ORIGIN must look like https://example.test, without anything after it");
  if (!local && url.protocol !== "https:") throw new Error("Outside this computer the website needs https. Nothing was started.");
  if (env.HOST && !LOCAL.test(env.HOST)) throw new Error("This server only listens on this computer itself. Nothing was started.");
  if (env.REGISTRATION && !["open", "closed"].includes(env.REGISTRATION)) throw new Error("REGISTRATION is open or closed");
  return { port, origin, local, dir: dataDir(env), registration: env.REGISTRATION === "open", trustProxy: env.TRUST_PROXY === "1" };
}

const ORDINARY = "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors";
export function createSite({ root, isPublic, isMounted, types, ...config }) {
  const db = openDatabase(databaseFile(config.dir)), accounts = createAccounts({ db, ...config }), wreck = createWreckServer({ accounts });
  const server = createServer(async (request, response) => {
    const send = (status, body, headers = {}) => { response.writeHead(status, { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "same-origin", ...headers }); response.end(request.method === "HEAD" ? undefined : body); };
    try {
      const url = new URL(request.url, "http://x");
      if (url.pathname.startsWith("/api/")) return void (await wreck.handle(request, response) || await accounts.handle(request, response));
      if (!accounts.goodHost(request)) return send(302, "", { Location: accounts.site.origin + url.pathname + url.search }); // localhost and 127.0.0.1 have different cookies
      if (!["GET", "HEAD"].includes(request.method)) return send(405, "Not possible");
      let path = decodeURIComponent(url.pathname).slice(1);
      if (/[\\:\0]/.test(path) || path.split("/").includes("..")) return send(404, "Not found");
      if (path && !path.endsWith("/")) { const info = await stat(join(root, path)).catch(() => null); if (info?.isDirectory() && isMounted(`${path}/`)) return send(301, "", { Location: `/${path}/${url.search}` }); }
      if (path === "" || path.endsWith("/")) path += "index.html";
      if (!isPublic(path)) return send(404, "Not found");
      const type = types(path); send(200, await readFile(join(root, path)), { "Content-Type": type, ...(type.startsWith("text/html") && { "Content-Security-Policy": `${ORDINARY} ${path.startsWith("games/") ? "'self'" : "'none'"}` }) });
    } catch { if (!response.headersSent) send(404, "Not found"); }
  });
  server.requestTimeout = 30000; server.headersTimeout = 15000; server.on("upgrade", wreck.upgrade);
  return { server, db, accounts, wreck, async close() { wreck.stop(); accounts.stop(); server.closeAllConnections(); await new Promise((done) => server.close(done)); if (db.isOpen) db.close(); } };
}
