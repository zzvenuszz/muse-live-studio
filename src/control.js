// Agent dieu khien trinh duyet ao qua CDP localhost (MLS_CDP_PORT, default 9222)
// Dung: node src/control.js trangthai | chup <file.png> | mo <url> | bam <chu tren nut> | go <noi dung>
const { chromium } = require("playwright-core");
(async () => {
  const [cmd, ...rest] = process.argv.slice(2);
  const arg = rest.join(" ");
  // Take over/hand back: User dang cam quyen thi agent chi duoc xem/chup, khong tranh chuot phim
  try {
    const st = JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "..", "control-state.json"), "utf8"));
    if (st.owner === "user" && ["mo", "bam", "go"].includes(cmd)) {
      console.log("DUNG: User dang cam quyen dieu khien (take over), agent khong thao tac. Cho hand back.");
      process.exit(2);
    }
  } catch (e) { if (e.code !== "ENOENT") throw e; }
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${process.env.MLS_CDP_PORT || 9222}`);
  const ctx = browser.contexts()[0];
  const page = ctx.pages().find(p => !p.url().startsWith("devtools")) || ctx.pages()[0];
  if (cmd === "trangthai") {
    console.log("url:", page.url());
    console.log("title:", await page.title());
    console.log("noi dung dau trang:\n", (await page.evaluate(() => document.body.innerText.slice(0, 1200))).trim());
  } else if (cmd === "chup") {
    await page.screenshot({ path: arg || "output/screenshot.png" });
    console.log("da chup:", arg, "url:", page.url());
  } else if (cmd === "mo") {
    await page.goto(arg, { waitUntil: "domcontentloaded", timeout: 90000 });
    await page.waitForTimeout(3000);
    console.log("da mo:", page.url(), "title:", await page.title());
  } else if (cmd === "bam") {
    await page.getByText(arg, { exact: false }).first().click({ timeout: 15000 });
    await page.waitForTimeout(2500);
    console.log("da bam:", arg, "url:", page.url());
  } else if (cmd === "go") {
    await page.keyboard.type(arg, { delay: 60 });
    console.log("da go xong");
  } else if (cmd === "fps") {
    const n = await page.evaluate(() => new Promise(r => {
      let c = 0; const t0 = performance.now();
      const loop = () => { c++; if (performance.now() - t0 < 3000) requestAnimationFrame(loop); else r(c); };
      requestAnimationFrame(loop);
    }));
    console.log("rAF khung/3giay:", n, "=", (n / 3).toFixed(1), "fps");
  } else {
    console.log("lenh: trangthai | chup <file> | mo <url> | bam <chu> | go <noi dung> | fps");
  }
  await browser.close(); // chi ngat CDP, khong dong trinh duyet ao
})().catch(e => { console.error("LOI:", e.message.split("\n")[0]); process.exit(1); });
