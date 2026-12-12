# Triển khai Mặt B lên Vercel (checklist)

Mặt B là đồ án môn HCI, **không phải** trang thương mại thật. Mọi route đều được chặn index (xem mục 3).

## 1. Chuẩn bị

- Node.js: dùng **Node 20 LTS trở lên** (đã chạy thử với Node 24). Trên Vercel chọn Node 22.x trong Project Settings → General → Node.js Version.
- Cài đặt và kiểm tra cục bộ trước khi đẩy lên:

  ```bash
  npm ci
  npm run lint && npm run test && npm run build && npm run e2e
  ```

- Không cần biến môi trường nào. `NEXT_DIST_DIR` chỉ dùng cho e2e (build vào `.next-e2e`), **đừng** đặt biến này trên Vercel.
- `vercel.json` đã có sẵn: gửi header `X-Robots-Tag: noindex, nofollow` cho mọi đường dẫn (song song với `headers()` trong `next.config.ts`).

## 2. Triển khai

Cách A, nhanh nhất qua giao diện:
1. Đẩy repo lên GitHub, vào vercel.com → Add New → Project → Import repo.
2. Framework tự nhận là Next.js; giữ nguyên Build Command (`next build`) và Output Directory mặc định.
3. Bấm Deploy.

Cách B, qua CLI (cần đăng nhập Vercel của bạn):

```bash
npx vercel          # bản preview
npx vercel --prod   # bản production
```

**Link deploy là link "không công khai":** trang chặn công cụ tìm kiếm nhưng ai có link vẫn xem được. Chỉ gửi cho giảng viên / nhóm, không đăng công khai. Dữ liệu catalog (giá, tồn kho, mô tả) là **hư cấu** cho mục đích học tập.

## 3. Kiểm tra chặn index sau khi deploy

Thay `<url>` bằng link deploy (ví dụ `https://mat-b-xxx.vercel.app`):

```bash
curl -I https://<url>/
curl -I https://<url>/cua-hang
curl -I https://<url>/dia/link-hoang-thuy-linh
curl https://<url>/robots.txt
```

Cần thấy:
- header `x-robots-tag: noindex, nofollow` trên **mọi** phản hồi (kể cả 404);
- `robots.txt` có `User-Agent: *` và `Disallow: /`;
- trong HTML có `<meta name="robots" content="noindex, nofollow">`.

(Preview deployment của Vercel còn tự thêm `x-robots-tag: noindex` riêng; production phải có header của dự án.)

## 4. Đo FPS (mục tiêu trang chủ ≥ 55 FPS ở 1440×900)

FPS không đo tin cậy được trong trình duyệt headless (WebGL phần mềm), nên có sẵn lớp phủ đo FPS bật bằng tham số URL, **không tốn chi phí khi không có tham số**:

1. Mở `https://<url>/?fps=1` (hoặc `http://localhost:3000/?fps=1`) bằng Chrome trên laptop thật.
2. Góc phải-dưới hiện `NN FPS` (trung bình mỗi 0,5 giây) và `thấp nhất 5s`.
3. Cuộn chậm từ đầu trang tới hết vùng sân khấu (cảnh "đĩa nổi bật"), nhìn số FPS. Cũng dùng được ở `/dia/<slug>?fps=1` (phòng nghe).
4. Chuẩn: ≥ 55 FPS khi đứng yên và khi cuộn trên laptop GPU tích hợp. Nếu thấp: đóng tab khác, bật tăng tốc phần cứng của Chrome (Settings → System), cắm điện.

Canvas luôn dùng `dpr={[1, 1.5]}`; frameloop dừng khi sân khấu / phòng nghe ra khỏi màn hình.

## 5. Âm thanh nghe thử (offline)

- Đoạn nghe thử 30 giây lấy từ URL preview của iTunes (`audio-ssl.itunes.apple.com`), nên **cần Internet** khi nghe. Mất mạng thì nút nghe thử báo lỗi nhưng trang vẫn dùng được.
- Muốn demo offline: tải sẵn âm thanh vào `public/previews/` và trỏ catalog vào đó:

  ```bash
  npm run catalog -- --cache-audio
  ```

  (thêm `--force` để tải lại cả bìa, ảnh nghệ sĩ và âm thanh đã có). Cần Internet khi chạy lệnh này; sau đó commit `src/data/catalog.json` và `public/previews/` rồi deploy lại. Lưu ý dung lượng repo tăng thêm khoảng vài chục MB.

## 6. Hiệu năng

- Lighthouse (mobile, bản production) trên `/cua-hang`: Performance ≥ 85. Chạy lại:

  ```bash
  npm run build && npm run start      # cổng 3000
  npx lighthouse http://localhost:3000/cua-hang --chrome-flags="--headless=new" --view
  ```

  Kết quả dao động theo tải máy; chạy 3 lần và lấy giá trị giữa.
- Bundle 3D (three / R3F / drei / GSAP) chỉ tải ở `/` và `/dia/[slug]`: có e2e `tests/e2e/bundle.spec.ts` kiểm tra các trang cửa hàng, giỏ, thanh toán, nghệ sĩ không tải chunk này. Link logo về trang chủ cố tình dùng `prefetch={false}` để các trang khác không kéo bundle 3D về.
