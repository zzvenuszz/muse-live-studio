const { chromium } = require("playwright-core");
(async () => {
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${process.env.MLS_CDP_PORT || 9222}`);
  const ctx = browser.contexts()[0];
  const page = ctx.pages().find(p => p.url().includes("muse.ai"));
  const r = await page.evaluate(async () => {
    const ac = new AudioContext();
    await ac.resume();
    const o = ac.createOscillator(); o.frequency.value = 880;
    const g = ac.createGain(); g.gain.value = 0.5;
    o.connect(g).connect(ac.destination); o.start();
    await new Promise(r => setTimeout(r, 4000)); o.stop();
    return { state: ac.state, sinkId: ac.sinkId || "", sampleRate: ac.sampleRate };
  });
  console.log(JSON.stringify(r));
  await browser.close();
})().catch(e => { console.error("LOI:", e.message); process.exit(1); });
