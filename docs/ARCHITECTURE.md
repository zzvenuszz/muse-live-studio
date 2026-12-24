# Muse Live Studio — kiến trúc

## Thành phần

| Thành phần | Vai trò |
|---|---|
| Xvfb `:97` | Màn hình ảo khổ dọc (mặc định 720×1280), tách riêng khỏi các dịch vụ khác trên máy |
| `src/browser.js` | Chromium headed với profile bền vững (`profile/`), CDP chỉ nghe `127.0.0.1:9222`, cấp sẵn quyền micro/camera giả, nạp mọi extension unpacked trong `extensions/` |
| PulseAudio ảo | `loaao` (loa, thu tiếng từ `loaao.monitor`), `micphat` + `microao` (micro giả, phát file tiếng vào bằng `scripts/play-into-mic.sh`) |
| x11vnc + websockify | Chỉ nghe localhost (5907/6081); chuột/phím thật gửi qua RFB bằng `scripts/vnc-input.py` |
| `src/server.js` + `public/index.html` | Cổng điều khiển: trang take over / hand back (noVNC), API trạng thái `GET/POST /api/state`, proxy WebSocket tới websockify |
| `scripts/record.sh` | ffmpeg `x11grab -draw_mouse 0` 60 FPS + PulseAudio, H.264 `libx264` preset `veryfast`, AAC 128k |
| `src/record-avatar.js` | Chuỗi trọn gói: mở đúng đoạn chat (nếu đặt `MLS_CHAT_PATTERN`) → bấm Call → tách video avatar bằng Element POP-OUT → giãn cửa sổ + `object-fit: cover` → F11 → quay ẩn con trỏ → gửi nội dung cần đọc |
| `src/cleanup.js` | Sau quay: End call, đóng cửa sổ tách/tab phụ, chỉ giữ một tab muse.ai đã đăng nhập |

## Take over / hand back

Trạng thái lưu ở `control-state.json` (`owner: "agent" | "user"`). Mặc định agent điều khiển, người dùng chỉ xem. Bấm **Cầm quyền** thì `viewOnly` tắt, người dùng chạm/vuốt/gõ trực tiếp (hỗ trợ touch + bàn phím ảo trên điện thoại); trong lúc đó `src/control.js` từ chối các lệnh thao tác (`mo`, `bam`, `go`) để không tranh chuột/phím. Xác thực (CAPTCHA, 2FA, passkey) luôn để người dùng tự làm ở chế độ cầm quyền.

## Vì sao bấm menu Extensions bằng chuột thật?

Phím tắt giả lập (Alt+Shift+P qua CDP) và `Extensions.triggerAction` không mở được picker của Element POP-OUT; chuột thật qua RFB/VNC thì được. Vì vậy `src/record-avatar.js` dùng `scripts/vnc-input.py click X Y` với tọa độ hiệu chuẩn cho khung 720×1280 (chỉnh qua biến môi trường `MLS_EXT_MENU_X/Y`, `MLS_POPOUT_ITEM_X/Y`, `MLS_PICK_X/Y`).

## Lấp đầy khung, không viền đen

Cửa sổ tách được giãn bằng CDP `Browser.setWindowBounds` ( `window.resizeTo` không ăn với popup), bơm CSS `video{position:fixed;inset:0;width:100vw;height:100vh;object-fit:cover}` và ẩn overlay của extension, rồi F11 toàn màn hình bằng phím thật qua VNC. Kết quả: video lấp đầy 4 góc khung, cắt bớt hai bên, mặt ở giữa, không méo hình, không cần cắt trong ffmpeg.

Nội dung cần đọc được gửi bằng `evaluate` (setter value + input event + Enter) để không focus tab chính, tránh tab chính trồi lên trên cửa sổ tách lúc quay; có dự phòng gửi phím thật rồi đưa popup lên trên ngay.

## Kiểm chứng đã chạy thật

- Quay 720×1280: đúng 60 FPS (1.800 khung/30 giây), tiếng đo được rõ, con trỏ không vào hình dù nằm giữa màn hình.
- Quay 1080×1920: vẫn đủ 60 FPS trên VPS ARM 4 nhân (CPU khoảng 55–67% tổng), nhưng video avatar nguồn chỉ khoảng 448×768 nên không nét hơn — chuẩn quay giữ 720×1280, phóng khi dựng.
- Chuỗi tự động trọn gói (gọi → tách video → gửi kịch bản → quay kèm tiếng) đã chạy thành công nhiều lần; lần quay đầu có thể im lặng không rõ nguyên nhân nên luôn kiểm tra mức tiếng ngay sau mỗi lần quay.

## Bảo mật

- Cổng điều khiển **không có mật khẩu**: chỉ bind localhost hoặc IP mạng riêng (Tailscale/VPN) qua `MLS_BIND_HOST`, không mở public.
- CDP, x11vnc, websockify chỉ nghe localhost.
- `profile/` chứa phiên đăng nhập: không commit, không chia sẻ. `.gitignore` đã chặn sẵn cùng `control-state.json`, `output/`, `extensions/` của bên thứ ba.

## Một app, nhiều session

`src/manager.js` là app duy nhất; `src/session-config.js` đọc registry `sessions.json`, kiểm chứng không trùng tên session, display, profile/instance, mọi cổng và tên thiết bị âm thanh. Manager spawn `scripts/start.sh` cho từng session với biến môi trường riêng, theo dõi tiến trình theo process group, phục vụ danh sách session, route take over `/s/<session>/`, API trạng thái và start/stop/restart từng session. Mỗi session vẫn có cổng điều khiển trực tiếp riêng để tương thích link cũ (ví dụ 6080 và 6083). x11vnc chạy `-listen 127.0.0.1 -no6 -noipv6` để không phát sinh socket IPv6 `[::]:5900`. Mọi extension unpacked trong `<instanceDir>/extensions/` được nạp khi Chromium khởi động; extension VPN chỉ cài sẵn, không tự bật.
