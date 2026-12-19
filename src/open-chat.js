// Open a specific chat by title pattern before calling/recording.
// Set MLS_CHAT_PATTERN to a regular expression matching the chat title or
// sidebar entry, e.g. MLS_CHAT_PATTERN="My channel". If the chat cannot be
// found this throws, so recording never happens in the wrong chat.
async function openChat(page, log = console.log) {
  const pattern = new RegExp(process.env.MLS_CHAT_PATTERN || "", "i");
  const onTarget = async () => {
    const t = await page.title().catch(() => "");
    const h = await page.evaluate(() => {
      const els = [...document.querySelectorAll("h1,h2,[role=heading]")];
      return els.map(e => (e.textContent || "").trim()).filter(Boolean).join(" | ");
    }).catch(() => "");
    return pattern.test(t) || pattern.test(h);
  };
  if (await onTarget()) { log("already in target chat:", await page.title()); return true; }
  const item = page.locator("a,button,[role=button],[role=listitem]")
    .filter({ hasText: pattern }).first();
  if (await item.count().catch(() => 0)) {
    await item.click({ timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(3000);
  }
  if (await onTarget()) { log("opened target chat:", await page.title()); return true; }
  throw new Error("target chat not found (MLS_CHAT_PATTERN) - stopping instead of recording in the wrong chat");
}
module.exports = { openChat };
if (require.main === module) {
  (async () => {
    const { chromium } = require("playwright-core");
    const browser = await chromium.connectOverCDP(
      `http://127.0.0.1:${process.env.MLS_CDP_PORT || 9222}`);
    const page = browser.contexts()[0].pages().find(p => p.url().includes("muse.ai"));
    if (!page) throw new Error("muse.ai tab not found");
    await openChat(page);
    console.log("OK target chat");
  })().catch(e => { console.error(e.message); process.exit(2); });
}
