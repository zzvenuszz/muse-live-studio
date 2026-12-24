// Don dep sau quay: ngat cuoc goi, dong cua so tach/tab phu, giu 1 tab muse.ai dang nhap.
const { chromium } = require("playwright-core");
(async () => {
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${process.env.MLS_CDP_PORT || 9222}`);
  const ctx = browser.contexts()[0];
  let pages = ctx.pages();
  // 1. Bam End call neu dang trong cuoc goi
  for (const p of pages) {
    if (p.url().includes("muse.ai")) {
      const btn = p.getByRole("button", { name: /end call/i }).first();
      if (await btn.count().catch(() => 0)) {
        await btn.click({ timeout: 5000 }).catch(() => {});
        await p.waitForTimeout(2000);
        console.log("da bam End call");
      }
    }
  }
  // 2. Dong moi tab/cua so tach, chi giu mot tab muse.ai
  pages = ctx.pages();
  let keep = pages.find(p => p.url().includes("muse.ai"));
  if (!keep) { keep = await ctx.newPage(); await keep.goto("https://muse.ai/", { waitUntil: "domcontentloaded", timeout: 90000 }).catch(() => {}); }
  for (const p of ctx.pages()) if (p !== keep) await p.close().catch(() => {});
  if (!keep.url().includes("muse.ai")) await keep.goto("https://muse.ai/", { waitUntil: "domcontentloaded", timeout: 90000 }).catch(() => {});
  await keep.bringToFront().catch(() => {});
  await keep.waitForTimeout(1500);
  console.log("tab con lai:", ctx.pages().map(p => p.url()).join(" | "));
  console.log("title:", await keep.title().catch(() => "?"));
  await browser.close();
})().catch(e => { console.error("LOI:", e.message); process.exit(1); });
