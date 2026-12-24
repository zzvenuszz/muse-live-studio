const { chromium } = require("playwright-core");
(async () => {
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${process.env.MLS_CDP_PORT || 9222}`);
  const ctx = browser.contexts()[0];
  const page = ctx.pages().find(p => p.url().includes("muse.ai"));
  await page.bringToFront();
  await page.waitForTimeout(800);
  console.log("host truoc:", await page.evaluate(() => !!document.getElementById("element-pop-out-host")));
  await page.mouse.click(360, 700, { button: "right" });
  await page.waitForTimeout(1500);
  console.log("da chuot phai");
  await browser.close();
})().catch(e => { console.error("LOI:", e.message); process.exit(1); });
