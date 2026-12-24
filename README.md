# Muse Live Studio

Trình duyệt ảo chạy trên VPS để mở [muse.ai](https://muse.ai), gọi thoại/video với avatar, tách video avatar ra cửa sổ riêng lấp đầy khung hình và quay lại thành video dọc **720×1280, 60 FPS** kèm tiếng thật — không cần ngồi máy tính hay OBS.

> Dự án cộng đồng, không phải sản phẩm chính thức của Meta. "Muse" là tên của trợ lý AI mà studio này ghi hình.

## Tính năng

- **Trình duyệt ảo bền vững**: Chromium trong màn hình ảo Xvfb (720×1280 mặc định), profile giữ nguyên phiên đăng nhập muse.ai qua các lần khởi động lại.
- **Điều khiển từ xa**: trang take over / hand back qua noVNC — xem trực tiếp, bấm **Cầm quyền** để tự chạm/vuốt/gõ từ điện thoại (ví dụ tự vượt CAPTCHA/xác thực), xong **Trả lại cho agent**. Khi người dùng cầm quyền, script tự động bị khóa thao tác chuột/phím.
- **Micro/loa ảo**: PulseAudio null-sink cho loa (thu tiếng) và micro giả (phát file tiếng vào cuộc gọi).
- **Quay 60 FPS kèm tiếng**: ffmpeg `x11grab -draw_mouse 0` (ẩn con trỏ) + tiếng hệ thống, H.264/AAC. Đã kiểm chứng 720×1280 và cả 1080×1920 đều đủ 60 FPS trên VPS ARM 4 nhân, không cần GPU.
- **Tách video avatar không viền đen**: dùng extension Element POP-OUT tách thẻ video ra cửa sổ riêng, giãn toàn màn hình với `object-fit: cover` lấp đầy 4 góc khung.
- **Quay đúng đoạn chat**: đặt `MLS_CHAT_PATTERN` để bắt buộc mở đúng đoạn trò chuyện theo tiêu đề trước khi gọi; không tìm thấy thì dừng, không quay nhầm đoạn chat khác.
- **Dọn dẹp sau quay**: ngắt cuộc gọi, đóng cửa sổ tách/tab phụ, chỉ giữ một tab muse.ai đã đăng nhập.

## Kiến trúc

```
┌──────────────────────────── VPS (Linux) ────────────────────────────┐
│  Xvfb :97  720×1280                                                  │
│    └─ Chromium (profile bền vững, CDP 127.0.0.1:9222)               │
│         ├─ muse.ai — cuộc gọi avatar                                │
│         └─ extensions/ (tùy chọn: Element POP-OUT, VPN, ...)        │
│  PulseAudio ảo: loaao (thu tiếng) · microao (micro giả)             │
│  x11vnc 127.0.0.1:5907 ─ websockify :6081 ─ src/server.js :6080     │
│    └─ trang take over / hand back (noVNC)                           │
│  ffmpeg x11grab + pulse ──► output/*.mp4 (60 FPS, ẩn con trỏ)       │
└──────────────────────────────────────────────────────────────────────┘
        ▲ điều khiển qua mạng riêng (Tailscale/VPN) — không mở public
```

Chi tiết: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Yêu cầu

- Linux (đã chạy thật trên Ubuntu 24.04 ARM64), Node.js ≥ 20
- `ffmpeg`, `xvfb`, `x11vnc`, `websockify`, `novnc`, `pulseaudio`
- Chromium/Chrome (hoặc bản Chromium của Playwright, chỉ định qua `CHROMIUM_PATH`)
- Phần cứng tham khảo: quay 720×1280/60 FPS cần khoảng 2 nhân CPU mạnh + 4 GB RAM; 4 nhân + 8 GB RAM là thoải mái. Không cần GPU.

```bash
sudo apt install ffmpeg xvfb x11vnc websockify novnc pulseaudio
chmod +x scripts/*.sh scripts/*.py
npm install
npx playwright-core install chromium   # hoặc đặt CHROMIUM_PATH tới Chromium có sẵn
```

## Chạy

```bash
cp .env.example .env   # sửa các biến cần thiết, rồi export hoặc dùng systemd EnvironmentFile
./scripts/start.sh
```

Mở trang điều khiển (mặc định `http://127.0.0.1:6080/`), đăng nhập muse.ai bằng tay một lần trong trình duyệt ảo — phiên đăng nhập được giữ trong `profile/`.

> ⚠️ **Bảo mật**: trang điều khiển không có mật khẩu. Chỉ bind `MLS_BIND_HOST` vào localhost hoặc IP mạng riêng (ví dụ Tailscale). **Tuyệt đối không mở cổng này ra Internet công cộng** — ai vào được là xem và điều khiển được trình duyệt đã đăng nhập của bạn. CDP (9222), x11vnc (5907) và websockify (6081) chỉ nghe localhost.

Chạy như dịch vụ systemd: xem [systemd/muse-live-studio.service.example](systemd/muse-live-studio.service.example).

## Quay video avatar

Cần extension Element POP-OUT (không kèm trong repo): giải nén bản unpacked vào `extensions/element-pop-out/` sao cho có `extensions/element-pop-out/manifest.json`, rồi khởi động lại studio.

```bash
# Gửi nội dung cần đọc trong lúc gọi, quay 65 giây:
MLS_MESSAGE='Đếm ba, hai, một, mỗi nhịp cách nhau đúng một giây, rồi đọc: "Xin chào!"' \
  node src/record-avatar.js output/avatar-raw.mp4 65

# Hoặc để nội dung trong file, và khóa đúng đoạn chat theo tiêu đề:
MLS_MESSAGE_FILE=script.txt MLS_CHAT_PATTERN='Kênh của tôi' \
  node src/record-avatar.js output/avatar-raw.mp4 65

node src/cleanup.js   # ngắt gọi, đóng cửa sổ tách, giữ 1 tab muse.ai
```

Quay màn hình thuần (không gọi): `./scripts/record.sh 30 output/test.mp4`

Luôn kiểm tra mức tiếng của file quay ngay sau khi quay (ví dụ `ffmpeg -i file.mp4 -af volumedetect -f null -`); nếu im lặng thì gọi/quay lại.

## Lệnh điều khiển nhanh

```bash
node src/control.js trangthai        # URL + tiêu đề + nội dung đầu trang
node src/control.js chup output/a.png
node src/control.js mo https://example.com
node src/control.js bam "Call"
node src/control.js go "xin chào"
node src/control.js fps              # đo requestAnimationFrame
node src/check.js                    # liệt kê tab, service worker, nút bấm
node src/test-call.js                # bấm Call thử, chụp trước/sau
node src/send-message.js "nội dung"  # gửi tin nhắn trong đoạn chat đang mở
node src/end-call.js
```

## Cấu hình (biến môi trường)

Xem [.env.example](.env.example). Quan trọng nhất: `MLS_BIND_HOST`, `MLS_W`/`MLS_H`, `MLS_CHAT_PATTERN`, `MLS_MESSAGE`/`MLS_MESSAGE_FILE`, `CHROMIUM_PATH`.

## Chạy thử trên Google Colab

Notebook [colab/muse-live-studio-colab-test.ipynb](colab/muse-live-studio-colab-test.ipynb) kiểm chứng phần lõi trên Colab (runtime CPU, không cần GPU, không đăng nhập Muse): cài gói, clone repo, khởi động Xvfb + PulseAudio ảo + Chromium, quay trang kiểm tra 30 giây ở 60 FPS kèm tiếng rồi đo FPS thật và mức tiếng. Mở trực tiếp: https://colab.research.google.com/github/zzvenuszz/muse-live-studio/blob/main/colab/muse-live-studio-colab-test.ipynb

Chạy riêng ô 2b gắn Google Drive và cấp quyền trước, rồi mới Run all (gắn Drive ngay trong Run all thường thất bại không hiện popup). Notebook khôi phục profile Chromium (cookie/phiên đăng nhập) từ `MyDrive/muse-live-studio/profile.tar.gz` nếu có và lưu lại sau khi quay, nên các lần chạy sau không phải đăng nhập lại. File profile chứa phiên đăng nhập, coi như mật khẩu: chỉ để trong Drive riêng, không chia sẻ, không push GitHub.

Ô 3b trong notebook là tùy chọn mở trang take over trong tailnet riêng qua Tailscale Serve (mặc định tắt): tạo auth key reusable + ephemeral + pre-approved trong Tailscale admin, lưu vào Colab Secrets tên `TS_AUTHKEY`, bật MagicDNS + HTTPS Certificates, đặt `ENABLE_TAILSCALE = True`. Serve cho địa chỉ HTTPS `.ts.net` chỉ trong tailnet, không public; auth key không ghi vào notebook/repo.

Colab chỉ hợp để thử nghiệm ngắn: phiên tạm thời, mất profile/file khi ngắt runtime, trang điều khiển không mở được từ ngoài nếu không có tunnel. Chạy lâu dài vẫn nên dùng VPS.

## Ghi chú

- Video avatar nguồn của muse.ai hiện khoảng 448×768, nên quay khung lớn hơn 720×1280 không làm avatar nét hơn; khi dựng có thể phóng lên 1080×1920.
- Tọa độ bấm menu Extensions / Element POP-OUT trong `src/record-avatar.js` được hiệu chuẩn cho khung 720×1280; đổi khổ khung thì chỉnh qua `MLS_EXT_MENU_X/Y`, `MLS_POPOUT_ITEM_X/Y`, `MLS_PICK_X/Y`.
- Không commit `profile/`, `control-state.json`, file quay/chụp trong `output/` hay extension của bên thứ ba — đã có trong `.gitignore`.

## Giấy phép

Muse Live Studio là phần mềm tự do, phát hành theo [GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0-or-later): bạn được dùng, sửa và phân phối, kể cả thương mại, với điều kiện bản phái sinh cũng phải công khai mã nguồn theo cùng giấy phép — kể cả khi chỉ cung cấp qua mạng. Không có bảo hành.

## Một app, nhiều session độc lập

Một tiến trình quản lý duy nhất (`node src/manager.js`, `npm start`) đọc registry `sessions.json` (mẫu: `config/sessions.example.json`) và quản lý nhiều session trình duyệt ảo. Mỗi session có thư mục instance/profile, display Xvfb, cổng điều khiển/websockify/VNC/CDP, loa/micro PulseAudio và thư mục `extensions/` riêng; cài đầy đủ extension session đó cần (ví dụ Element POP-OUT và extension VPN — cài sẵn, không tự bật VPN). Session phụ không đổi loa/micro mặc định của hệ thống.

- Danh sách session: `http://<MLS_BIND_HOST>:6079/`
- Link xem/take over riêng theo route: `http://<MLS_BIND_HOST>:6079/s/<session>/`
- Link trực tiếp tương thích cũ vẫn giữ theo `controlPort` từng session (mẫu: session chính `:6080`, session thứ hai `:6083`).
- Trạng thái: `GET /api/sessions`; điều khiển từng session: `POST /api/sessions/<session>/start|stop|restart`. Start/stop/restart một session không đụng session khác: tiến trình Node mang dấu `--mls-session=<name>`, lệnh dọn tiến trình cũ chỉ khớp đúng display/cổng/session đó.
- Helper CDP đọc `MLS_CDP_PORT` của session đang thao tác (mặc định 9222).
- Chạy một session trực tiếp như trước: `./scripts/start.sh` (mặc định giữ nguyên session chính 6080).

Chuyển đổi từ nhiều service riêng sang manager cần một lần restart có kế hoạch để manager nhận quyền quản lý tiến trình; profile/đăng nhập giữ nguyên vì `instanceDir`/`profileDir` trỏ đúng thư mục cũ. Không restart khi đang quay/gọi.
