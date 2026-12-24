// Muse Live Studio - quay avatar khong vien den: goi muse.ai -> tach video Element POP-OUT ->
// mo rong khung + object-fit:cover lap day 4 goc -> quay 60 FPS an chuot ->
// gui tin nhan -> cho doc xong. Chay: node src/record-avatar.js <file-raw.mp4> <giay-quay>
const { chromium } = require("playwright-core");
const { execSync, spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const W = +(process.env.MLS_W || process.env.AO_W || 720);
const H = +(process.env.MLS_H || process.env.AO_H || 1280);
const OUT = process.argv[2] || path.join(ROOT, "output", "record-avatar-raw.mp4");
fs.mkdirSync(path.join(ROOT, "output"), { recursive: true });
const GIAY = parseInt(process.argv[3] || "65", 10);
const MSG = process.env.MLS_MESSAGE
  || (process.env.MLS_MESSAGE_FILE ? fs.readFileSync(process.env.MLS_MESSAGE_FILE, "utf8") : "");
if (!MSG) { console.error("Set MLS_MESSAGE or MLS_MESSAGE_FILE with the text to send during the call."); process.exit(2); }
const vnc = (cmd) => execSync(`python3 ${path.join(ROOT, "scripts", "vnc-input.py")} ${cmd}`, { stdio: "inherit" });
const log = (...a) => console.log(new Date().toISOString(), ...a);

(async () => {
  // Chuyen quyen dieu khien ve agent truoc khi quay
  fs.writeFileSync(path.join(ROOT, "control-state.json"),
    JSON.stringify({ owner: "agent", since: new Date().toISOString() }));
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${process.env.MLS_CDP_PORT || 9222}`);
  const ctx = browser.contexts()[0];
  let page = ctx.pages().find(p => p.url().includes("muse.ai"));
  if (!page) throw new Error("khong thay tab muse.ai");
  // Don tab phu/cua so tach cu, giu 1 tab muse.ai
  for (const p of ctx.pages()) if (p !== page) await p.close().catch(() => {});
  await page.bringToFront();
  await page.waitForTimeout(1000);
  // Neu dat MLS_CHAT_PATTERN thi bat buoc mo dung doan chat do truoc khi goi;
  // khong tim thay thi dung lai, khong quay nham doan chat khac.
  if (process.env.MLS_CHAT_PATTERN) {
    const { openChat } = require("./open-chat");
    await openChat(page, log);
  }

  // Neu dang trong cuoc goi cu thi ngat truoc
  const endBtn = page.getByRole("button", { name: /end call/i }).first();
  if (await endBtn.count().catch(() => 0)) {
    await endBtn.click({ timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(3000);
    log("da ngat cuoc goi cu");
  }

  // Bam Call, cho video avatar xuat hien
  const callBtn = page.locator('button[aria-label="Call"]').first();
  log("nut Call:", await callBtn.count());
  await callBtn.click({ timeout: 15000 });
  const vid = page.locator('video[data-testid="voice-video-stream"]').first();
  await vid.waitFor({ state: "visible", timeout: 60000 });
  await page.waitForTimeout(6000);
  const box = await vid.boundingBox();
  log("video box:", JSON.stringify(box));
  if (!box) throw new Error("khong thay video avatar");
  await page.screenshot({ path: "output/kv-sau-goi.png" });

  // Mo picker Element POP-OUT bang chuot that qua VNC (toa do da kiem chung gd2)
  vnc(`click ${process.env.MLS_EXT_MENU_X || 628} ${process.env.MLS_EXT_MENU_Y || 66}`); // menu Extensions (toa do chuan 720x1280)
  await page.waitForTimeout(1800);
  await page.screenshot({ path: "output/kv-ext-menu.png" });
  vnc(`click ${process.env.MLS_POPOUT_ITEM_X || 435} ${process.env.MLS_POPOUT_ITEM_Y || 205}`); // Element POP-OUT
  await page.waitForTimeout(1800);
  await page.screenshot({ path: "output/kv-epo-popup.png" });
  vnc(`click ${process.env.MLS_PICK_X || 475} ${process.env.MLS_PICK_Y || 155}`); // Pick Element
  await page.waitForTimeout(1500);
  log("host picker:", await page.evaluate(() => !!document.getElementById("element-pop-out-host")));

  // Click video -> panel -> Cua so rieng
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(600);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(1200);
  const winRect = await page.evaluate(() => {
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
  log("nut Cua so rieng:", JSON.stringify(winRect));
  if (!winRect) throw new Error("picker khong hien panel");
  const before = ctx.pages().length;
  await page.mouse.click(winRect.x + winRect.w / 2, winRect.y + winRect.h / 2);
  await page.waitForTimeout(4000);
  log("pages truoc/sau:", before, ctx.pages().length);
  const popup = ctx.pages().find(p => p !== page && !p.url().startsWith("chrome-extension"));
  if (!popup) throw new Error("khong thay cua so tach");
  await popup.bringToFront();
  await popup.waitForTimeout(1000);

  // Mo rong cua so tach bang CDP setWindowBounds (resizeTo khong an voi popup)
  const cdp = await ctx.newCDPSession(popup);
  const { windowId } = await cdp.send("Browser.getWindowForTarget");
  await cdp.send("Browser.setWindowBounds", { windowId,
    bounds: { left: 0, top: 0, width: W, height: H, windowState: "normal" } });
  await popup.waitForTimeout(2000);
  log("popup sau setWindowBounds:", JSON.stringify(await popup.evaluate(() =>
    ({ iw: innerWidth, ih: innerHeight, ow: outerWidth, oh: outerHeight, x: screenX, y: screenY }))));

  // object-fit:cover lap day 4 goc, khong vien den
  const coverInfo = await popup.evaluate(() => {
    const st = document.createElement("style");
    st.textContent = `html,body{margin:0!important;padding:0!important;width:100%!important;height:100%!important;overflow:hidden!important;background:#fff!important;}
      body>*:not(video){display:none!important;}
      video{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;object-fit:cover!important;object-position:center!important;display:block!important;}`;
    document.head.appendChild(st);
    const v = document.querySelector("video");
    if (v) {
      v.style.setProperty("object-fit", "cover", "important");
      v.style.setProperty("width", "100vw", "important");
      v.style.setProperty("height", "100vh", "important");
    }
    return new Promise(res => setTimeout(() => {
      const vv = document.querySelector("video");
      const r = vv ? vv.getBoundingClientRect() : null;
      res({ iw: innerWidth, ih: innerHeight, title: document.title,
        video: vv ? { x: r.x, y: r.y, w: r.width, h: r.height, vw: vv.videoWidth, vh: vv.videoHeight,
          fit: getComputedStyle(vv).objectFit, ready: vv.readyState, paused: vv.paused } : null });
    }, 800));
  });
  log("COVER:", JSON.stringify(coverInfo));

  // Dua cua so tach len tren, F11 toan man hinh bang phim that qua VNC
  await popup.bringToFront();
  await popup.waitForTimeout(800);
  vnc(`click ${Math.round(W/2)} 300`);
  await popup.waitForTimeout(500);
  vnc("key 0xffc8");
  await popup.waitForTimeout(2000);
  const fsInfo = await popup.evaluate(() => {
    const v = document.querySelector("video");
    const r = v ? v.getBoundingClientRect() : null;
    return { iw: innerWidth, ih: innerHeight, fs: !!document.fullscreenElement,
      video: v ? { x: r.x, y: r.y, w: r.width, h: r.height, fit: getComputedStyle(v).objectFit } : null };
  });
  log("TOAN MAN HINH:", JSON.stringify(fsInfo));
  await popup.screenshot({ path: "output/kv-toan-man-hinh.png" });
  // Chup man hinh X that de chac cua so tach dang o tren
  execSync(`ffmpeg -nostdin -y -v error -f x11grab -draw_mouse 0 -video_size ${W}x${H} -framerate 1 -i ${process.env.MLS_DISPLAY || ":97"} -frames:v 1 ${path.join(ROOT, "output", "kv-man-hinh-x.png")}`);

  // Bat dau quay 60 FPS an chuot
  const rec = spawn(path.join(ROOT, "scripts", "record.sh"), [String(GIAY), OUT],
    { stdio: ["ignore", "inherit", "inherit"] });
  log("bat dau quay", GIAY, "giay ->", OUT);
  await popup.waitForTimeout(1200);
  // Gui yeu cau doc bang evaluate, KHONG focus tab chinh (tranh keo tab chinh len tren popup)
  const sent = await page.evaluate((msg) => {
    const ta = document.querySelector('textarea[placeholder="Message"]');
    if (!ta) return "khong thay textarea";
    const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set;
    setter.call(ta, msg);
    ta.dispatchEvent(new Event("input", { bubbles: true }));
    return new Promise(res => setTimeout(() => {
      ta.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true }));
      setTimeout(() => res("da Enter, textarea con: " + JSON.stringify(ta.value.slice(0, 40))), 600);
    }, 400));
  }, MSG);
  log("gui yeu cau doc:", sent);
  // Du phong: neu Enter gia lap khong gui duoc, gui bang phim that roi dua popup len tren ngay
  const conChu = await page.evaluate(() => {
    const ta = document.querySelector('textarea[placeholder="Message"]');
    return ta ? ta.value.length : -1;
  });
  if (conChu > 0) {
    log("Enter gia lap chua gui, dung phim that, con", conChu, "ky tu");
    const ta = page.locator('textarea[placeholder="Message"]').first();
    await ta.press("Enter");
    await popup.bringToFront();
    vnc(`click ${Math.round(W/2)} 300`);
    log("da gui bang phim that va dua popup len tren");
  }
  await new Promise(res => rec.on("close", res));
  log("quay xong");
  await browser.close();
})().catch(e => { console.error("LOI:", e.message); process.exit(1); });
