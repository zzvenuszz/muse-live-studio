// Kiem tra trang + service worker extension + nut tren muse.ai
const { chromium } = require("playwright-core");
(async () => {
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${process.env.MLS_CDP_PORT || 9222}`);
  const ctx = browser.contexts()[0];
  console.log("PAGES:");
  for (const p of ctx.pages()) console.log(" -", p.url(), "|", await p.title().catch(() => "?"));
  console.log("SERVICE WORKERS:");
  for (const w of ctx.serviceWorkers()) console.log(" -", w.url());
  const page = ctx.pages().find(p => p.url().includes("muse.ai"));
  if (page) {
    const info = await page.evaluate(() => {
      const btns = [...document.querySelectorAll("button,[role=button],a")].map(e => ({
        tag: e.tagName, text: (e.innerText || "").trim().slice(0, 60),
        aria: e.getAttribute("aria-label") || "", title: e.getAttribute("title") || "",
        testid: e.getAttribute("data-testid") || ""
      })).filter(b => b.text || b.aria || b.title || b.testid);
      return { url: location.href, title: document.title,
        head: document.body.innerText.slice(0, 400), btns: btns.slice(0, 80),
        videos: [...document.querySelectorAll("video")].map(v => v.getAttribute("data-testid") || v.className) };
    });
    console.log(JSON.stringify(info, null, 1));
  }
  await browser.close();
})().catch(e => { console.error("LOI:", e.message); process.exit(1); });
