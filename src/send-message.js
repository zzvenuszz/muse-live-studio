const { chromium } = require("playwright-core");
const fs = require("fs");
const MSG = process.env.MLS_MESSAGE
  || (process.env.MLS_MESSAGE_FILE ? fs.readFileSync(process.env.MLS_MESSAGE_FILE, "utf8") : "")
  || process.argv.slice(2).join(" ");
if (!MSG) { console.error("Set MLS_MESSAGE, MLS_MESSAGE_FILE, or pass the message as arguments."); process.exit(2); }
(async () => {
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${process.env.MLS_CDP_PORT || 9222}`);
  const ctx = browser.contexts()[0];
  const page = ctx.pages().find(p => p.url().includes("muse.ai"));
  const ta = page.locator('textarea[placeholder="Message"]').first();
  console.log("textarea:", await ta.count());
  await ta.click();
  await ta.fill(MSG);
  await page.waitForTimeout(500);
  await ta.press("Enter");
  console.log("da gui tin nhan luc", new Date().toISOString());
  await browser.close();
})().catch(e => { console.error("LOI:", e.message); process.exit(1); });
