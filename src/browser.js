// Muse Live Studio - persistent virtual browser.
// Keeps the signed-in profile on disk; CDP listens on localhost only for automation.
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const W = +(process.env.MLS_W || process.env.AO_W || 720);
const H = +(process.env.MLS_H || process.env.AO_H || 1280);
const PROFILE_DIR = process.env.MLS_PROFILE_DIR || path.join(ROOT, "profile");
const START_URL = process.env.MLS_START_URL || "https://muse.ai/";
fs.mkdirSync(PROFILE_DIR, { recursive: true });

// Every unpacked extension in this session extensions/ directory is loaded
// (install the full set each session needs; VPN extensions stay off until used).
// (Bring your own copies, e.g. Element POP-OUT; nothing third-party is bundled.)
const extRoot = process.env.MLS_EXTENSIONS_DIR || path.join(process.env.MLS_INSTANCE_DIR || ROOT, "extensions");
const extensions = fs.existsSync(extRoot)
  ? fs.readdirSync(extRoot, { withFileTypes: true })
      .filter(d => d.isDirectory())
      .map(d => path.join(extRoot, d.name))
      .filter(d => fs.existsSync(path.join(d, "manifest.json")))
  : [];

(async () => {
  const options = {
    headless: false,
    viewport: { width: W, height: H },
    locale: process.env.MLS_LOCALE || "en-US",
    timezoneId: process.env.MLS_TIMEZONE || "UTC",
    ignoreDefaultArgs: ["--disable-extensions"],
    args: [
      "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage",
      `--window-size=${W},${H}`, "--window-position=0,0",
      `--remote-debugging-port=${process.env.MLS_CDP_PORT || 9222}`,
      "--remote-debugging-address=127.0.0.1",
      "--use-fake-ui-for-media-stream",
      "--autoplay-policy=no-user-gesture-required",
      "--disable-gpu-vsync",
      `--lang=${process.env.MLS_LOCALE || "en-US"}`,
      "--no-first-run", "--disable-infobars",
      ...(extensions.length ? [
        "--disable-extensions-except=" + extensions.join(","),
        "--load-extension=" + extensions.join(","),
      ] : []),
    ],
  };
  if (process.env.CHROMIUM_PATH) options.executablePath = process.env.CHROMIUM_PATH;
  const ctx = await chromium.launchPersistentContext(PROFILE_DIR, options);
  const page = ctx.pages()[0] || await ctx.newPage();
  await page.goto(START_URL, { waitUntil: "domcontentloaded", timeout: 90000 })
    .catch(e => console.log("goto error:", e.message.split("\n")[0]));
  console.log("Muse Live Studio browser ready, title:",
    await page.title().catch(() => "?"), "url:", page.url());
  setInterval(() => {}, 1 << 30); // keep process alive; systemd manages lifecycle
})().catch(e => { console.error(e); process.exit(1); });
