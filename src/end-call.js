const { chromium } = require("playwright-core");
(async () => {
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${process.env.MLS_CDP_PORT || 9222}`);
  const ctx = browser.contexts()[0];
  const page = ctx.pages().find(p => p.url().includes("muse.ai"));
  const end = page.locator('button[aria-label="End call"]').first();
  console.log("nut End call:", await end.count());
  if (await end.count()) { await end.click({ timeout: 10000 }); await page.waitForTimeout(3000); }
  for (const p of ctx.pages()) if (p.url() === "about:blank") await p.close().catch(() => {});
  await page.bringToFront();
  console.log("con End call:", await page.locator('button[aria-label="End call"]').count());
  await browser.close();
})().catch(e => { console.error("LOI:", e.message); process.exit(1); });
