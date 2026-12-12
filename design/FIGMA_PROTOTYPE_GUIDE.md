# Hướng dẫn dựng 3 trang Figma cho Mặt B (Wireframe · Component · Prototype)

Tài liệu này hướng dẫn dựng đủ **3 trang Figma** theo yêu cầu môn **Thiết kế Giao diện & Tương tác Người Máy (HCI)** cho cả **Desktop (`1440×900`)** và **Mobile (`390×844`)**, kết hợp 2 file có sẵn trong thư mục `design/`:
- [figma-wireframe.html](file:///d:/HUI_Web3D/design/figma-wireframe.html) — 10 khung Low-Fidelity Wireframe (5 Desktop + 5 Mobile)
- [figma-components.html](file:///d:/HUI_Web3D/design/figma-components.html) — Bảng Design Tokens & 8 nhóm Component States đầy đủ trạng thái

---

## Chuẩn bị chung (5 phút)

1. Mở Figma Desktop, tạo file mới đặt tên: **`Mat B — Vinyl Store (HCI Prototype)`**.
2. Tạo đúng **3 Page** bên cột trái:
   - `Wireframe`
   - `Component`
   - `Prototype`
3. Cài plugin miễn phí **`html.to.design`** trong Figma Community (và tuỳ chọn extension Chrome `html.to.design` để bắt các màn hình trực tiếp từ link Vercel đang deploy).
4. **Khai báo Color Variables / Styles** (bảng màu Mặt B):
   | Token | Mã Hex | Vai trò |
   | --- | --- | --- |
   | `bg/ink` | `#050403` | Nền chính toàn trang |
   | `bg/umber` | `#1a0e05` | Nền card, drawer, toast |
   | `border/amber` | `#8a5a22` | Đường kẻ mảnh, viền card |
   | `accent/gold` | `#ffcf86` | Nhấn chính, giá, active nav, nút |
   | `text/cream` | `#f3e6cf` | Chữ sáng chính |
   | `status/velvet` | `#5a1414` | Nhãn hết hàng / cảnh báo hủy đơn |
5. **Typography** (Google Fonts có sẵn trên Figma):
   - **Script**: `Great Vibes` (tiêu đề Hero)
   - **Display / Heading**: `Playfair Display` (tên đĩa, menu header, tiêu đề khối)
   - **Body / UI**: `Be Vietnam Pro` (mô tả, bộ lọc, thông số kỹ thuật, bảng giá)

---

## Trang 1: `Wireframe` (Low-Fidelity · 10 khung)

### Cách đưa vào Figma
1. Mở [figma-wireframe.html](file:///d:/HUI_Web3D/design/figma-wireframe.html) trên trình duyệt Chrome (hoặc dùng tab import file HTML của plugin `html.to.design`).
2. Kéo/Import thẳng toàn trang vào Page **`Wireframe`**.
3. Kiểm tra lại cấu trúc 2 hàng:
   - **Hàng 1 — Desktop (`1440×900`)**: `01_Desktop_Home` → `02_Desktop_Shop` → `03_Desktop_ProductDetail` → `04_Desktop_ListeningRoom` → `05_Desktop_CartDrawer & Checkout`
   - **Hàng 2 — Mobile (`390×844`)**: `01_Mobile_Home` → `02_Mobile_Shop` → `03_Mobile_ProductDetail` → `04_Mobile_ListeningRoom` → `05_Mobile_CartCheckout`
4. **Mẹo ăn điểm:** Nối các mũi tên chú thích luồng (`Arrow` + `Sticky Note` nhỏ) giữa 5 màn hình để thầy nhìn phát thấy ngay kiến trúc thông tin (Information Architecture) trước khi lên màu High-Fi.

---

## Trang 2: `Component` (Component Sets & Interactive Variants — Trọng tâm chấm điểm)

Thầy sẽ chấm kỹ nhất việc bạn biến các khối lặp lại thành **Interactive Components** thay vì nhân bản tĩnh.

### Bước A — Import & Gom thành Component Set
1. Mở [figma-components.html](file:///d:/HUI_Web3D/design/figma-components.html) trên Chrome → import bằng `html.to.design` vào Page **`Component`**.
2. Với **từng hàng** trong 8 nhóm dưới đây:
   - Quét chọn các trạng thái nằm ngang (hoặc dọc với `TrackRow`) → bấm **`Create multiple components`** (biểu tượng tam giác tách nhỏ ở thanh trên cùng Figma) → bấm ngay nút **`Combine as variants`** ở Inspector bên phải.
   - Đặt tên Property là **`State`** với các giá trị tương ứng:

| Component Set | Các Variants (`State=...`) | Tương tác nội bộ (Prototype tab ngay trong Page `Component`) |
| --- | --- | --- |
| `HeaderNavLink` | `Default`, `Hover`, `Active` | `Default` → `While Hovering` → `Change to: Hover` (`Smart Animate`, `Ease Out`, `200ms`) |
| `Button/Primary` | `Default`, `Hover`, `Focus`, `Disabled` | `Default` → `While Hovering` → `Change to: Hover` (`Dissolve/Smart Animate`, `180ms`) |
| `Button/Secondary` | `Default`, `Hover` | `Default` → `While Hovering` → `Change to: Hover` (`180ms`) |
| `Button/ListenCTA` | `Default`, `Hover` | `Default` → `While Hovering` → `Change to: Hover` (`Smart Animate`, `250ms` để nổi glow & phóng `1.03x`) |
| `ActiveFilterChip` | `Default`, `Hover` | `Default` → `While Hovering` → `Change to: Hover` (`150ms`) |
| `AlbumCard` | `Default`, `Hover`, `Wished`, `Added`, `SoldOut` | • `Default` → `While Hovering` → `Change to: Hover` (`Smart Animate`, `Ease Out`, `300ms` — ảnh phóng `1.05x`, thẻ nâng `-2px`)<br>• Chọn riêng nút **Tim (`♡`)** bên trong `Default`/`Hover` → `On Click` → `Change to: Wished` (`Smart Animate`, `Gentle Spring`, `300ms`)<br>• Chọn riêng nút **Thêm vào giỏ** bên trong `Default`/`Hover` → `On Click` → `Change to: Added` (`Smart Animate`, `220ms`) |
| `GalleryThumbnail` | `Default`, `Hover`, `Selected` | • `Default` → `While Hovering` → `Change to: Hover` (`180ms`)<br>• `Hover` → `On Click` → `Change to: Selected` (`200ms`) |
| `TrackRow` | `Active` (chỉ chữ vàng `#ffcf86` + `MiniEq`, **không viền/nền**), `Hover`, `Default`, `Disabled` | • `Default` → `While Hovering` → `Change to: Hover` (`150ms`)<br>• `Hover` → `On Click` → `Change to: Active` (`Smart Animate`, `200ms`) |
| `PlayerPlayPause` | `Playing`, `Paused` | `On Click` → `Change to` qua lại giữa `Playing` / `Paused` (`Smart Animate`, `200ms`) |
| `ToastNotification` | `CartAdded`, `WishSaved` | Dùng làm Overlay tự đóng bằng `After Delay (2500ms) → Close Overlay` |

> [!TIP]
> Với `AlbumCard`, hãy giữ nguyên tên lớp (`CoverImage`, `HeartIcon`, `AddButton`, `StatusLabel`) giống nhau ở tất cả Variant thì **`Smart Animate`** trên Figma mới tự nội suy phóng to ảnh bìa và nảy trái tim mượt mà!

---

## Trang 3: `Prototype` (High-Fidelity Flows — Desktop 1440 & Mobile 390)

### Bước A — Dựng 10 khung High-Fidelity nhanh từ Web thật
1. Mở link Vercel live của bạn trên Chrome cho từng trang:
   - `/` (Home)
   - `/cua-hang` (Shop — bật sẵn 2–3 filter để thấy Filter Chips)
   - `/dia/tinh-nho` (Product Detail)
   - Bấm **NGHE THỬ** để mở Phòng nghe (Listening Room Overlay — nhớ dùng bản vừa bỏ viền tracklist)
   - Bấm **GIỎ (n)** hoặc `/thanh-toan` (Cart Drawer + Checkout)
2. Dùng `html.to.design` (Chrome extension) chụp **cả bản Desktop (`1440px`) lẫn Mobile (`390px`)**, paste vào Page **`Prototype`**.
3. **Thay thế thủ công (quan trọng để không bị đánh giá là AI tĩnh):** Xóa các thẻ Card / Header / Nút bấm thô mới import, kéo **Instance Component** từ Page **`Component`** thả vào thay thế. Khi đó mọi trạng thái `While Hovering` / `On Click` ở Page 2 tự động chạy trong chế độ `Present`!

### Bước B — Bảng nối dây Flow chính

#### Flow 1 — `Desktop_1440` (Đặt Starting Point `▶` tại `01_Desktop_Home`)
| Từ đối tượng / Frame | Trigger | Action | Đích đến | Animation / Timing |
| --- | --- | --- | --- | --- |
| Home → Nút `Vào cửa hàng` hoặc Header `CỬA HÀNG` | `On Click` | `Navigate to` | `02_Desktop_Shop` | `Smart Animate` · `Ease Out` · `300ms` |
| Shop → Nút `×` trên `ActiveFilterChip` | `On Click` | `Navigate to` | `02b_Desktop_Shop_Filtered` (bớt chip) | `Smart Animate` · `Ease Out` · `250ms` |
| Shop → Nút `Thêm vào giỏ` trên `AlbumCard` | `On Click` | `Open Overlay` | `ToastNotification (CartAdded)` (góc Bottom Right) | `Move In (Top/Bottom)` · `220ms` *(Overlay tự đóng sau `2500ms`)* |
| Shop → Ảnh/Tiêu đề `AlbumCard` | `On Click` | `Navigate to` | `03_Desktop_ProductDetail` | `Smart Animate` · `Ease Out` · `300ms` |
| ProductDetail → `GalleryThumbnail` | `On Click` | `Navigate to` (hoặc Component Swap) | `03b_Desktop_ProductDetail_AltPhoto` | `Dissolve` (Cross-fade) · `Ease Out` · `280ms` |
| ProductDetail → Nút `▶ NGHE THỬ` | `On Click` | `Open Overlay` | `04_Desktop_ListeningRoom` (Centered, Background Blur) | `Dissolve` · `Ease Out` · `300ms` |
| ListeningRoom → Hàng bài `02` | `On Click` | `Swap Overlay` / `Change to` | Bài `02` sáng chữ vàng + `MiniEq` | `Smart Animate` · `200ms` |
| ListeningRoom → Nút `✕` | `On Click` | `Close Overlay` | Quay lại `03_Desktop_ProductDetail` | `Dissolve` · `240ms` |
| Bất kỳ trang → Header `GIỎ (n)` | `On Click` | `Open Overlay` | `CartDrawer` (Manual / Slide from Right) | `Slide In` (Left) · `Ease Out` · `280ms` |
| CartDrawer → `Tiến hành thanh toán` | `On Click` | `Navigate to` | `05_Desktop_Checkout` → `05b_Success` | `Smart Animate` · `300ms` |

#### Flow 2 — `Mobile_390` (Đặt Starting Point thứ 2 tại `01_Mobile_Home`)
Nối tương tự Flow 1 cho 5 màn hình `390×844`, bổ sung thêm 2 Overlay đặc trưng của Mobile:
- Bấm icon **☰** trên Mobile Header → `Open Overlay` (`MobileMenu` sheet từ trên xuống, `Slide In`).
- Bấm nút **Bộ lọc** trên `02_Mobile_Shop` → `Open Overlay` (`MobileFilterDrawer` từ trái sang, `Slide In`).

---

## Checklist ghi điểm tối đa khi thầy vấn đáp

- [ ] Trang `Component` có ít nhất **8 Component Sets** đều có `While Hovering` / `On Click` hoạt động thật (không phải frame tĩnh).
- [ ] Trang `Prototype` khi bấm **Play (`▶`)**: rê chuột vào Navbar thấy gạch vàng trượt; rê chuột vào `AlbumCard` thấy ảnh zoom + nâng thẻ; bấm Tim thấy trái tim nảy + Toast góc dưới; bấm Gallery thấy cross-fade; bấm `NGHE THỬ` mở Phòng nghe với danh sách bài chữ vàng không viền.
- [ ] Có đủ **2 luồng (`Desktop 1440` & `Mobile 390`)** liên thông từ `Wireframe` → `Component` → `Prototype`.
- [ ] Nắm các nguyên lý HCI gắn liền với từng nâng cấp:
  - *Visibility of System Status*: Toast giỏ hàng/yêu thích, badge `GIỎ (n)` nảy, Active Nav gạch chân, bộ đếm `0:12 / 0:30 · Bản nghe thử 30s`.
  - *User Control & Freedom*: Chip bộ lọc bấm `×` gỡ từng mục, hủy đơn hàng trực tiếp trong Tài khoản có xác nhận nội tuyến, nút `✕` / `Esc` thoát Phòng nghe.
  - *Error Prevention & Efficiency*: Tự điền tên/email khi đã đăng nhập, nút `Sao chép` mã đơn & số tài khoản ngân hàng.
