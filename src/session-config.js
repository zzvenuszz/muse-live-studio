// Registry for one Muse Live Studio app managing many isolated sessions.
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");

function slug(name) {
  const s = String(name || "main").trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  if (!s) throw new Error("session name must contain letters or numbers");
  return s;
}
function abs(p, fallback) {
  const v = p || fallback;
  return path.isAbsolute(v) ? v : path.join(ROOT, v);
}
function port(v, fallback, label) {
  const n = +(v ?? fallback);
  if (!Number.isInteger(n) || n < 1 || n > 65535) throw new Error(`${label} must be a TCP port`);
  return n;
}
function normalize(raw = {}, index = 0) {
  const name = slug(raw.name || (index === 0 ? "main" : `session-${index + 1}`));
  const instanceDir = abs(raw.instanceDir, name === "main" ? "." : path.join("instances", name));
  const audio = raw.audio || {};
  const suffix = name === "main" ? "" : `-${name}`;
  return {
    name,
    label: raw.label || name,
    autostart: raw.autostart !== false,
    instanceDir,
    profileDir: abs(raw.profileDir, path.join(instanceDir, "profile")),
    extensionsDir: abs(raw.extensionsDir, path.join(instanceDir, "extensions")),
    outputDir: abs(raw.outputDir, path.join(instanceDir, "output")),
    stateFile: abs(raw.stateFile, path.join(instanceDir, "control-state.json")),
    display: raw.display || (name === "main" ? ":97" : `:${97 + index}`),
    width: +(raw.width || 720), height: +(raw.height || 1280),
    bindHost: raw.bindHost || process.env.MLS_BIND_HOST || "127.0.0.1",
    controlPort: port(raw.controlPort, 6080 + index * 3, "controlPort"),
    websockifyPort: port(raw.websockifyPort, 6081 + index * 3, "websockifyPort"),
    vncPort: port(raw.vncPort, 5907 + index, "vncPort"),
    cdpPort: port(raw.cdpPort, 9222 + index, "cdpPort"),
    startUrl: raw.startUrl || "https://muse.ai/",
    locale: raw.locale || "en-US",
    timezone: raw.timezone || process.env.MLS_TIMEZONE || "UTC",
    audio: {
      speakerSink: audio.speakerSink || (name === "main" ? "loaao" : `loa-quay${suffix}`),
      micSink: audio.micSink || (name === "main" ? "micphat" : `micphat-quay${suffix}`),
      micSource: audio.micSource || (name === "main" ? "microao" : `micro-quay${suffix}`),
      setDefault: audio.setDefault ?? (name === "main"),
    },
  };
}
function validate(sessions) {
  const seen = new Map();
  const claim = (kind, value, name) => {
    const key = `${kind}:${value}`;
    if (seen.has(key)) throw new Error(`${kind} ${value} is used by both ${seen.get(key)} and ${name}`);
    seen.set(key, name);
  };
  for (const s of sessions) {
    claim("session", s.name, s.name); claim("display", s.display, s.name);
    claim("profileDir", s.profileDir, s.name); claim("instanceDir", s.instanceDir, s.name);
    for (const k of ["controlPort", "websockifyPort", "vncPort", "cdpPort"]) claim("port", s[k], s.name);
    for (const k of ["speakerSink", "micSink", "micSource"]) claim("audio", s.audio[k], s.name);
  }
  return sessions;
}
function loadSessions(file) {
  const configFile = file || process.env.MLS_SESSIONS_FILE || path.join(ROOT, "sessions.json");
  if (fs.existsSync(configFile)) {
    const data = JSON.parse(fs.readFileSync(configFile, "utf8"));
    const list = Array.isArray(data) ? data : data.sessions;
    if (!Array.isArray(list) || !list.length) throw new Error(`${configFile}: sessions must be a non-empty array`);
    return validate(list.map(normalize));
  }
  // Backward-compatible single default session (existing 6080 layout).
  return validate([normalize({
    name: process.env.MLS_SESSION_NAME || "main",
    instanceDir: process.env.MLS_INSTANCE_DIR || ".",
    profileDir: process.env.MLS_PROFILE_DIR,
    extensionsDir: process.env.MLS_EXTENSIONS_DIR,
    display: process.env.MLS_DISPLAY || ":97",
    width: process.env.MLS_W, height: process.env.MLS_H,
    controlPort: process.env.MLS_PORT, websockifyPort: process.env.MLS_WEBSOCKIFY_PORT,
    vncPort: process.env.MLS_VNC_PORT, cdpPort: process.env.MLS_CDP_PORT,
    startUrl: process.env.MLS_START_URL, locale: process.env.MLS_LOCALE,
    audio: {
      speakerSink: process.env.MLS_SPEAKER_SINK,
      micSink: process.env.MLS_MIC_SINK,
      micSource: process.env.MLS_MIC_SOURCE,
      setDefault: process.env.MLS_SET_DEFAULT_AUDIO === undefined ? undefined : process.env.MLS_SET_DEFAULT_AUDIO === "1",
    },
  })]);
}
function sessionEnv(s) {
  return {
    MLS_SESSION_NAME: s.name, MLS_INSTANCE_DIR: s.instanceDir,
    MLS_PROFILE_DIR: s.profileDir, MLS_EXTENSIONS_DIR: s.extensionsDir,
    MLS_OUTPUT_DIR: s.outputDir, MLS_STATE_FILE: s.stateFile,
    MLS_DISPLAY: s.display, MLS_W: String(s.width), MLS_H: String(s.height),
    MLS_BIND_HOST: s.bindHost, MLS_PORT: String(s.controlPort),
    MLS_WEBSOCKIFY_PORT: String(s.websockifyPort), MLS_VNC_PORT: String(s.vncPort),
    MLS_CDP_PORT: String(s.cdpPort), MLS_START_URL: s.startUrl,
    MLS_LOCALE: s.locale, MLS_TIMEZONE: s.timezone,
    MLS_SPEAKER_SINK: s.audio.speakerSink, MLS_MIC_SINK: s.audio.micSink,
    MLS_MIC_SOURCE: s.audio.micSource,
    MLS_SET_DEFAULT_AUDIO: s.audio.setDefault ? "1" : "0",
  };
}
module.exports = { ROOT, slug, normalize, validate, loadSessions, sessionEnv };
