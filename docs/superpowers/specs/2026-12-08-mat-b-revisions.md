# Mặt B — Đợt chỉnh sửa sau buổi xem thử · Thiết kế

*Ngày: 2026-12-08 · Bổ sung cho spec gốc `2026-12-07-mat-b-vinyl-shop-design.md` (spec gốc vẫn là nền; mục nào dưới đây mâu thuẫn thì mục dưới đây thắng).*

Người dùng xem bản chạy thử và yêu cầu các thay đổi sau. Các lựa chọn đã được hỏi và chốt.

## 1. Âm thanh (toàn site)

- Âm lượng mặc định **1/3** (0.33).
- **Tăng dần 1,5 giây** từ 0 lên mức âm lượng khi bắt đầu phát / tiếp tục; **giảm dần 1,5 giây** xuống 0 trước khi tạm dừng, dừng, chuyển bài, và trước khi đoạn nghe thử kết thúc.
- Đoạn nghe thử của Apple dài tối đa ~30 giây. Hết đoạn thì **lặp lại bài đang nghe** (giảm dần cuối → quay về đầu → tăng dần), chạy tới khi người dùng dừng.
- **Nguồn nhạc qua web (proxy cùng nguồn):** trình duyệt phát từ một route của chính web (ví dụ `/api/preview/[albumSlug]/[trackNo]`), route này lấy `previewUrl` của đúng bài trong `catalog.json` từ Apple và chuyển tiếp (hỗ trợ `Range`, cache dài). Không nhận URL tùy ý (không phải open proxy). Nhờ cùng nguồn, Web Audio `AnalyserNode` đọc được dữ liệu thật để vẽ thanh nhịp. Không tải nhạc vào repo. Vẫn cần mạng như trước.
- Nút tắt tiếng + thanh âm lượng vẫn có trong phòng nghe.

## 2. Trang chi tiết đĩa (`/dia/[slug]`)

- Khu ảnh bên trái **chỉ còn ảnh tĩnh**: poster album (ảnh bìa) và ảnh nghệ sĩ (bộ ảnh nhỏ để đổi). **Bỏ** cảnh 3D tại chỗ, **bỏ** câu "Kéo đĩa lên mâm" và thao tác kéo thả.
- **Danh sách bài hát trên trang là danh sách tĩnh**: không còn nút phát từng bài.
- Một nút **"Nghe thử" thật nổi bật** (to, vàng, có hiệu ứng mời bấm nhẹ: viền sáng/nhịp thở; tôn trọng reduced-motion) — ai vào trang cũng muốn bấm.
- Bấm "Nghe thử" → **lớp phủ toàn màn hình (phòng nghe)**:
  - Trang phía sau **làm mờ** (backdrop blur tĩnh, không animate blur).
  - Giữa: **máy quay đĩa + đĩa 3D**. Hoạt cảnh ~1,5 giây: đĩa trượt ra khỏi bìa → đặt lên mâm → cần đọc hạ → nhạc tăng dần (theo mục 1).
  - **Bên trái: danh sách bài của album**, bấm bài nào thì chuyển bài đó (kim nhảy, giảm/tăng âm lượng 1,5s).
  - **Thanh nhịp (beat bars)** nhảy theo nhạc thật (AnalyserNode).
  - Điều khiển: phát/tạm dừng, bài trước/sau, tắt tiếng, âm lượng. Nút đóng ✕ + Esc; đóng thì nhạc giảm dần rồi dừng.
  - Hộp thoại đúng chuẩn: `role="dialog"`, `aria-modal`, bẫy focus, trả focus về nút "Nghe thử".
  - Không có WebGL / reduced-motion: phòng nghe vẫn mở, hiện bìa đĩa tĩnh thay cho 3D, mọi điều khiển vẫn dùng được.

## 3. Trang chủ

- **Thay cảnh ② "Đặt đĩa. Hạ kim. Nghe chậm lại." (máy quay đĩa)** bằng cảnh **"Lật sang Mặt B"**: đĩa đang lơ lửng xoay chậm rồi **lật 180°**, lộ nhãn **"MẶT B"** ánh vàng ở mặt sau; chữ chạy theo kể ý nghĩa tên tiệm (ví dụ "Mặt A ai cũng biết. Mặt B mới là của bạn."); sau đó đĩa đi vào băng chuyền Đĩa nổi bật. Dùng lại đĩa 3D có sẵn, **không có máy quay đĩa** ở trang chủ → nhẹ hơn.
- **Font**: tiêu đề cảnh Mặt B mới (thay cho "Đặt đĩa…") và tiêu đề **"Đĩa nổi bật"** dùng **chữ viết tay vàng ánh kim giống chữ "Mặt B" ở đầu trang** (Great Vibes, gradient vàng, highlight, bóng). Chỉ hai chỗ này.
- **Băng chuyền Đĩa nổi bật**:
  - Chuyển đĩa phải có **hoạt cảnh mượt** (vòng xoay, đĩa trượt vào/ra bìa, đèn đổi màu dần) — hiện chưa có.
  - **Bấm vào bìa đĩa bên cạnh** để chọn đĩa đó (ngoài nút mũi tên và chấm).
  - **Tự phát nhạc**: sau **lần bấm/gõ phím đầu tiên** của người dùng ở bất kỳ đâu trên trang, băng chuyền tự phát bài nổi bật của đĩa đang chọn khi cảnh vào khung nhìn và khi đổi đĩa; ra khỏi cảnh thì giảm dần và dừng. Chưa có tương tác thì hiện nút nhỏ **"🔊 Bật âm thanh"**.
- **Cảnh cuối** (outro "Lật mặt đĩa, nghe điều chưa kể" + đăng ký nhận tin): hiện **có hoạt cảnh khi cuộn tới** (chữ hiện dần/trồi lên, ánh vàng quét qua…), không hiện ra ngay một màn tĩnh.
- **Độ mượt**: mọi chuyển cảnh trên trang chủ phải mượt. Người dùng đánh giá lag trên `npm run dev` (chế độ dev chậm hơn bản build nhiều) → tối ưu thật sự và đo trên bản build production; hướng dẫn người dùng chạy bản build để đánh giá.

## 4. Khác

- **Bỏ** câu "Tài khoản giả lập cho đồ án: dữ liệu chỉ lưu trên trình duyệt này, không gửi đi đâu." ở trang đăng nhập/đăng ký.
- Sửa lỗi console dev "Encountered a script tag while rendering React component" ở `src/app/cua-hang/page.tsx` (đoạn script chặn nháy danh sách khi có tham số lọc) mà vẫn giữ hành vi không nháy + các lớp an toàn.

## 5. Ràng buộc giữ nguyên

Mọi ràng buộc của spec gốc §3, §11 (một Canvas/trang, DPR ≤ 1.5, noindex, reduced-motion, bàn phím, AA, tiếng Việt) vẫn áp dụng.
