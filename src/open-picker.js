// Mo picker Element POP-OUT qua CDP Extensions.triggerAction, bam Pick Element
const { chromium } = require("playwright-core");
(async () => {
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${process.env.MLS_CDP_PORT || 9222}`);
  const ctx = browser.contexts()[0];
  const page = ctx.pages().find(p => p.url().includes("muse.ai"));
  await page.bringToFront();
  const cdp = await ctx.newCDPSession(page);
  const targets = await cdp.send("Target.getTargets");
  console.log(targets.targetInfos.map(t => t.type + " " + t.url.slice(0, 90)).join("\n"));
  const tab = targets.targetInfos.find(t => t.url.includes("muse.ai"));
  try {
    const r = await cdp.send("Extensions.triggerAction", {
      id: process.env.MLS_POPOUT_EXTENSION_ID || "admdhdijnheneioeidgjcdgfhmonfnlp", targetId: tab.targetId });
    console.log("triggerAction OK", JSON.stringify(r));
  } catch (e) { console.log("triggerAction LOI:", e.message); }
  await page.waitForTimeout(2500);
  for (const p of ctx.pages()) console.log("PAGE:", p.url(), "|", await p.title().catch(() => "?"));
  await page.screenshot({ path: "output/gd2-popup-ext.png" });
  await browser.close();
})().catch(e => { console.error("LOI:", e.message); process.exit(1); });
