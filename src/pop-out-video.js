// Tach video avatar bang Element POP-OUT: Alt+Shift+P -> click video -> Cua so rieng
const { chromium } = require("playwright-core");
(async () => {
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${process.env.MLS_CDP_PORT || 9222}`);
  const ctx = browser.contexts()[0];
  const page = ctx.pages().find(p => p.url().includes("muse.ai"));
  await page.bringToFront();
  const vid = page.locator('video[data-testid="voice-video-stream"]').first();
  const box = await vid.boundingBox();
  console.log("video box:", JSON.stringify(box));
  if (!box) throw new Error("khong thay video avatar, cuoc goi chua chay?");
  console.log("host picker:", await page.evaluate(() => !!document.getElementById("element-pop-out-host")));
  await page.waitForTimeout(1500);
  const hostCount = await page.evaluate(() => document.querySelectorAll("div").length);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(600);
  await page.screenshot({ path: "output/gd2-picker-hover.png" });
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(1000);
  await page.screenshot({ path: "output/gd2-picker-panel.png" });
  const winRect = await page.evaluate(() => {
    // tim host picker co shadow chua nut #win
    for (const el of document.querySelectorAll("*")) {
      if (el.shadowRoot) {
        const b = el.shadowRoot.getElementById("win");
        if (b) { const r = b.getBoundingClientRect();
          const desc = el.shadowRoot.getElementById("desc");
          return { x: r.x, y: r.y, w: r.width, h: r.height, desc: desc ? desc.textContent : "" }; }
      }
    }
    return null;
  });
  console.log("nut Cua so rieng:", JSON.stringify(winRect));
  if (!winRect) throw new Error("picker khong hien panel");
  const before = ctx.pages().length;
  await page.mouse.click(winRect.x + winRect.w / 2, winRect.y + winRect.h / 2);
  await page.waitForTimeout(4000);
  console.log("pages truoc/sau:", before, ctx.pages().length);
  for (const p of ctx.pages()) console.log(" -", p.url(), "|", await p.title().catch(() => "?"));
  await page.screenshot({ path: "output/gd2-sau-tach-goc.png" });
  const popup = ctx.pages().find(p => p !== page && !p.url().startsWith("chrome-extension"));
  if (popup) {
    await popup.bringToFront();
    await popup.waitForTimeout(1000);
    const info = await popup.evaluate(() => ({
      url: location.href, title: document.title, iw: innerWidth, ih: innerHeight,
      videos: [...document.querySelectorAll("video")].map(v => { const r = v.getBoundingClientRect();
        return { w: Math.round(r.width), h: Math.round(r.height), ready: v.readyState, paused: v.paused, vw: v.videoWidth, vh: v.videoHeight }; }),
      text: document.body.innerText.slice(0, 200)
    }));
    console.log("POPUP:", JSON.stringify(info, null, 1));
    await popup.screenshot({ path: "output/gd2-popup.png" });
  }
  await browser.close();
})().catch(e => { console.error("LOI:", e.message); process.exit(1); });
