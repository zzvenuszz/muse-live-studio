// Buoc A: bam Call tren muse.ai, cho ket noi, chup + liet ke DOM cuoc goi
const { chromium } = require("playwright-core");
(async () => {
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${process.env.MLS_CDP_PORT || 9222}`);
  const ctx = browser.contexts()[0];
  const page = ctx.pages().find(p => p.url().includes("muse.ai"));
  if (!page) throw new Error("khong thay tab muse.ai");
  await page.bringToFront();
  await page.waitForTimeout(1000);
  const { openChat } = require("./open-chat");
  if (process.env.MLS_CHAT_PATTERN) await openChat(page);
  await page.screenshot({ path: "output/gd2-truoc-goi.png" });
  const callBtn = page.locator('button[aria-label="Call"]').first();
  console.log("nut Call:", await callBtn.count());
  await callBtn.click({ timeout: 15000 });
  console.log("da bam Call, cho 20 giay...");
  await page.waitForTimeout(20000);
  await page.screenshot({ path: "output/gd2-sau-goi.png" });
  const info = await page.evaluate(() => ({
    url: location.href, title: document.title,
    head: document.body.innerText.slice(0, 800),
    videos: [...document.querySelectorAll("video")].map(v => {
      const r = v.getBoundingClientRect();
      return { testid: v.getAttribute("data-testid") || "", cls: v.className.slice(0, 80),
        x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height),
        ready: v.readyState, paused: v.paused, vw: v.videoWidth, vh: v.videoHeight, muted: v.muted };
    }),
    btns: [...document.querySelectorAll("button")].map(e => e.getAttribute("aria-label") || (e.innerText || "").trim().slice(0, 40)).filter(Boolean).slice(0, 40),
    inputs: [...document.querySelectorAll("[contenteditable=true],textarea,input")].map(e => e.tagName + ":" + (e.getAttribute("aria-label") || e.getAttribute("placeholder") || ""))
  }));
  console.log(JSON.stringify(info, null, 1));
  await browser.close();
})().catch(e => { console.error("LOI:", e.message); process.exit(1); });
