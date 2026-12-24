const { chromium } = require("playwright-core");
(async () => {
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${process.env.MLS_CDP_PORT || 9222}`);
  const ctx = browser.contexts()[0];
  const page = ctx.pages().find(p => p.url().includes("muse.ai"));
  const info = await page.evaluate(() => ({
    tail: document.body.innerText.slice(-2500),
    btns: [...document.querySelectorAll("button")].map(e => ({
      aria: e.getAttribute("aria-label") || "", pressed: e.getAttribute("aria-pressed") || "",
      text: (e.innerText || "").trim().slice(0, 30) })).filter(b => /mute|call|audio/i.test(b.aria)),
    audios: [...document.querySelectorAll("audio,video")].map(v => ({
      tag: v.tagName, testid: v.getAttribute("data-testid") || "", muted: v.muted, volume: v.volume,
      paused: v.paused, src: (v.srcObject ? "srcObject" : (v.src || "").slice(0, 60)) }))
  }));
  console.log(JSON.stringify(info, null, 1));
  await browser.close();
})().catch(e => { console.error("LOI:", e.message); process.exit(1); });
