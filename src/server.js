// Muse Live Studio control gateway: take over / hand back page plus a
// WebSocket proxy to websockify (noVNC).
//
// SECURITY: there is no built-in authentication. Bind only to localhost or a
// private overlay network address (for example a Tailscale IP) via
// MLS_BIND_HOST. Never expose this port to the public internet: anyone who
// can reach it can see and control the signed-in browser.
const http = require("http"), fs = require("fs"), net = require("net"), path = require("path");
const ROOT = path.join(__dirname, "..");
const STATE = process.env.MLS_STATE_FILE || path.join(process.env.MLS_INSTANCE_DIR || ROOT, "control-state.json");
const BIND_HOST = process.env.MLS_BIND_HOST || "127.0.0.1";
const PORT = +(process.env.MLS_PORT || 6080);
const WEBSOCKIFY_PORT = +(process.env.MLS_WEBSOCKIFY_PORT || 6081);
const NOVNC_DIR = process.env.NOVNC_DIR || "/usr/share/novnc";
const readState = () => { try { return JSON.parse(fs.readFileSync(STATE, "utf8")); } catch { return { owner: "agent", since: null }; } };
const writeState = s => fs.writeFileSync(STATE, JSON.stringify(s));
fs.mkdirSync(path.dirname(STATE), { recursive: true });
if (!fs.existsSync(STATE)) writeState({ owner: "agent", since: new Date().toISOString() });

const server = http.createServer((req, res) => {
  if (req.url === "/" || req.url === "/index.html") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return res.end(fs.readFileSync(path.join(ROOT, "public", "index.html"), "utf8").replaceAll("__MLS_SESSION_NAME__", process.env.MLS_SESSION_NAME || "main"));
  }
  if (req.url.startsWith("/core/") || req.url.startsWith("/vendor/")) {
    const f = path.join(NOVNC_DIR, req.url.split("?")[0]);
    if (fs.existsSync(f)) {
      res.writeHead(200, { "Content-Type": f.endsWith(".js") ? "text/javascript" : "application/octet-stream" });
      return res.end(fs.readFileSync(f));
    }
  }
  if (req.url === "/api/state") {
    if (req.method === "POST") {
      let b = ""; req.on("data", c => b += c); req.on("end", () => {
        const owner = JSON.parse(b || "{}").owner === "user" ? "user" : "agent";
        const s = { owner, since: new Date().toISOString() }; writeState(s);
        res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify(s));
      }); return;
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify(readState()));
  }
  res.writeHead(404); res.end("not found");
});

// Proxy WebSocket (/websockify) to websockify on localhost.
server.on("upgrade", (req, socket, head) => {
  const upstream = net.connect(WEBSOCKIFY_PORT, "127.0.0.1", () => {
    let raw = `${req.method} ${req.url} HTTP/1.1\r\n`;
    for (let i = 0; i < req.rawHeaders.length; i += 2) raw += `${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}\r\n`;
    upstream.write(raw + "\r\n");
    if (head && head.length) upstream.write(head);
    socket.pipe(upstream); upstream.pipe(socket);
  });
  upstream.on("error", () => socket.destroy());
  socket.on("error", () => upstream.destroy());
});
server.listen(PORT, BIND_HOST, () =>
  console.log(`Muse Live Studio control: http://${BIND_HOST}:${PORT}/ (private network only)`));
