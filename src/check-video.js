const { chromium } = require("playwright-core");
(async () => {
  const b = await chromium.connectOverCDP(`http://127.0.0.1:${process.env.MLS_CDP_PORT || 9222}`);
  const p = b.contexts()[0].pages().find(x => x.url().includes("muse.ai"));
  const info = await p.evaluate(() => ({
    win: [innerWidth, innerHeight], dpr: devicePixelRatio,
    videos: [...document.querySelectorAll("video")].map(v => ({
      testid: v.getAttribute("data-testid") || "", vw: v.videoWidth, vh: v.videoHeight,
      w: Math.round(v.getBoundingClientRect().width), h: Math.round(v.getBoundingClientRect().height),
      paused: v.paused }))
  }));
  console.log(JSON.stringify(info));
  await b.close();
})().catch(e => { console.error("LOI:", e.message); process.exit(1); });
