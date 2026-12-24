const { chromium } = require("playwright-core");
(async () => {
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${process.env.MLS_CDP_PORT || 9222}`);
  const ctx = browser.contexts()[0];
  for (const p of ctx.pages()) {
    if (p.url() === "about:blank") { console.log("dong", await p.title().catch(() => "?")); await p.close().catch(e => console.log(e.message)); }
  }
  await new Promise(r => setTimeout(r, 2000));
  const page = ctx.pages().find(p => p.url().includes("muse.ai"));
  await page.bringToFront();
  const v = await page.evaluate(() => [...document.querySelectorAll("video")].map(x => {
    const r = x.getBoundingClientRect();
    return { testid: x.getAttribute("data-testid") || "", w: Math.round(r.width), h: Math.round(r.height), paused: x.paused, ready: x.readyState };
  }));
  console.log(JSON.stringify(v));
  await browser.close();
})().catch(e => { console.error("LOI:", e.message); process.exit(1); });
