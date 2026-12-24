const { chromium } = require("playwright-core");
(async () => {
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${process.env.MLS_CDP_PORT || 9222}`);
  const ctx = browser.contexts()[0];
  for (const p of ctx.pages()) console.log("PAGE:", p.url(), "|", await p.title().catch(() => "?"));
  const popup = ctx.pages().find(p => p.url() === "about:blank");
  if (!popup) throw new Error("khong thay cua so tach");
  await popup.bringToFront();
  const before = await popup.evaluate(() => ({ iw: innerWidth, ih: innerHeight, ow: outerWidth, oh: outerHeight, x: screenX, y: screenY }));
  console.log("truoc:", JSON.stringify(before));
  await popup.evaluate(() => { window.moveTo(0, 0); window.resizeTo(720, 1280); });
  await popup.waitForTimeout(2500);
  // Chuan lap day khung: object-fit cover, khong vien den tren/duoi,
  // an overlay cua extension, mat o giua, cat bot hai ben toc/vai, khong meo hinh.
  await popup.evaluate(() => {
    const st = document.createElement("style");
    st.textContent = `html,body{margin:0!important;padding:0!important;width:100%!important;height:100%!important;overflow:hidden!important;background:#fff!important;}
      body>*:not(video){display:none!important;}
      video{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;object-fit:cover!important;object-position:center!important;display:block!important;}`;
    document.head.appendChild(st);
  });
  await popup.waitForTimeout(800);
  const info = await popup.evaluate(() => ({
    iw: innerWidth, ih: innerHeight, ow: outerWidth, oh: outerHeight, x: screenX, y: screenY,
    title: document.title,
    videos: [...document.querySelectorAll("video")].map(v => { const r = v.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height),
        ready: v.readyState, paused: v.paused, vw: v.videoWidth, vh: v.videoHeight }; }),
    text: document.body.innerText.slice(0, 200)
  }));
  console.log("sau:", JSON.stringify(info, null, 1));
  await popup.screenshot({ path: "output/gd2-popup-rong.png" });
  await browser.close();
})().catch(e => { console.error("LOI:", e.message); process.exit(1); });
