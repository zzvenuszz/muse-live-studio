// One Muse Live Studio app managing many isolated browser sessions.
// Routes: / (session list), /s/<name>/ (take-over page for that session),
// /s/<name>/websockify, /api/sessions, POST /api/sessions/<name>/<start|stop|restart>.
// SECURITY: no built-in authentication. Bind only to localhost or a private
// overlay-network address (MLS_BIND_HOST), never to the public internet.
const http = require("http"), fs = require("fs"), net = require("net"), path = require("path");
const { spawn } = require("child_process");
const { ROOT, loadSessions, sessionEnv } = require("./session-config");
const BIND_HOST = process.env.MLS_BIND_HOST || "127.0.0.1";
const PORT = +(process.env.MLS_MANAGER_PORT || 6079);
const NOVNC_DIR = process.env.NOVNC_DIR || "/usr/share/novnc";
const sessions = new Map(loadSessions().map(s => [s.name, { config: s, child: null, startedAt: null, exit: null }]));

function publicSession(s) {
  const c = s.config;
  return { name: c.name, label: c.label, running: !!s.child, pid: s.child?.pid || null,
    startedAt: s.startedAt, exit: s.exit, display: c.display,
    controlPort: c.controlPort, websockifyPort: c.websockifyPort, vncPort: c.vncPort, cdpPort: c.cdpPort,
    takeOverPath: `/s/${c.name}/`, directControlPort: c.controlPort };
}
function start(name) {
  const s = sessions.get(name); if (!s) throw new Error("unknown session");
  if (s.child) return publicSession(s);
  fs.mkdirSync(s.config.outputDir, { recursive: true });
  const log = fs.openSync(path.join(s.config.outputDir, "session.log"), "a");
  const child = spawn(path.join(ROOT, "scripts", "start.sh"), [], {
    cwd: ROOT, detached: true, stdio: ["ignore", log, log],
    env: { ...process.env, ...sessionEnv(s.config), MLS_MANAGED: "1" },
  });
  s.child = child; s.startedAt = new Date().toISOString(); s.exit = null;
  child.on("exit", (code, signal) => { if (s.child === child) { s.child = null; s.exit = { code, signal, at: new Date().toISOString() }; } });
  return publicSession(s);
}
function stop(name) {
  const s = sessions.get(name); if (!s) throw new Error("unknown session");
  if (s.child) { try { process.kill(-s.child.pid, "SIGTERM"); } catch { try { s.child.kill("SIGTERM"); } catch {} } }
  return publicSession(s);
}
async function restart(name) { stop(name); await new Promise(r => setTimeout(r, 1200)); const s = sessions.get(name); if (s) s.child = null; return start(name); }
function json(res, code, value) { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(value)); }
function sessionPage(s) {
  let html = fs.readFileSync(path.join(ROOT, "public", "index.html"), "utf8");
  // The shared page uses relative API/WebSocket paths so it works under /s/<name>/.
  return html.replaceAll("__MLS_SESSION_NAME__", s.config.label);
}
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/") {
      const items = [...sessions.values()].map(s => `<li><a href="/s/${s.config.name}/">${s.config.label}</a> — ${s.child ? "running" : "stopped"} (direct port ${s.config.controlPort})</li>`).join("");
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      return res.end(`<!doctype html><meta charset="utf-8"><title>Muse Live Studio sessions</title><h1>Muse Live Studio sessions</h1><ul>${items}</ul>`);
    }
    if (url.pathname === "/api/sessions" && req.method === "GET") return json(res, 200, [...sessions.values()].map(publicSession));
    let m = url.pathname.match(/^\/api\/sessions\/([^/]+)\/(start|stop|restart)$/);
    if (m && req.method === "POST") {
      const name = decodeURIComponent(m[1]);
      return json(res, 200, m[2] === "start" ? start(name) : m[2] === "stop" ? stop(name) : await restart(name));
    }
    m = url.pathname.match(/^\/s\/([^/]+)(\/.*)?$/);
    if (m) {
      const s = sessions.get(decodeURIComponent(m[1]));
      if (!s) return json(res, 404, { error: "unknown session" });
      const rest = m[2] || "/";
      if (rest === "/" || rest === "/index.html") { res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); return res.end(sessionPage(s)); }
      if (rest === "/api/state") {
        const read = () => { try { return JSON.parse(fs.readFileSync(s.config.stateFile, "utf8")); } catch { return { owner: "agent", since: null }; } };
        if (req.method === "POST") {
          let b = ""; req.on("data", c => b += c); req.on("end", () => {
            const owner = JSON.parse(b || "{}").owner === "user" ? "user" : "agent";
            const state = { owner, since: new Date().toISOString() };
            fs.mkdirSync(path.dirname(s.config.stateFile), { recursive: true });
            fs.writeFileSync(s.config.stateFile, JSON.stringify(state)); json(res, 200, state);
          }); return;
        }
        return json(res, 200, read());
      }
      if (rest.startsWith("/core/") || rest.startsWith("/vendor/")) {
        const f = path.join(NOVNC_DIR, rest);
        if (fs.existsSync(f)) { res.writeHead(200, { "Content-Type": f.endsWith(".js") ? "text/javascript" : "application/octet-stream" }); return res.end(fs.readFileSync(f)); }
      }
    }
    json(res, 404, { error: "not found" });
  } catch (e) { json(res, 500, { error: e.message }); }
});
server.on("upgrade", (req, socket, head) => {
  const m = req.url.match(/^\/s\/([^/]+)\/websockify(?:\?.*)?$/);
  const s = m && sessions.get(decodeURIComponent(m[1]));
  if (!s) return socket.destroy();
  const upstream = net.connect(s.config.websockifyPort, "127.0.0.1", () => {
    let raw = `${req.method} /websockify HTTP/1.1\r\n`;
    for (let i = 0; i < req.rawHeaders.length; i += 2) raw += `${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}\r\n`;
    upstream.write(raw + "\r\n"); if (head?.length) upstream.write(head);
    socket.pipe(upstream); upstream.pipe(socket);
  });
  upstream.on("error", () => socket.destroy()); socket.on("error", () => upstream.destroy());
});
if (require.main === module) {
  server.listen(PORT, BIND_HOST, () => {
    console.log(`Muse Live Studio manager: http://${BIND_HOST}:${PORT}/ (private network only)`);
    if (process.env.MLS_MANAGER_AUTOSTART !== "0") for (const s of sessions.values()) if (s.config.autostart) start(s.config.name);
  });
}
module.exports = { server, sessions, start, stop, restart, publicSession };
