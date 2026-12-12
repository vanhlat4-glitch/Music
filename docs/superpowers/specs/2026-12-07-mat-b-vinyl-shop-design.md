# Mặt B — Tiệm đĩa than 3D · Thiết kế

*Ngày: 2026-12-07 · Hạn nộp: ~2026-12-21 (2 tuần)*

## 1. Mục đích và lý do

Đây là bài tập môn **Thiết kế giao diện & Tương tác người máy (UI/UX)**. Nhóm phải làm wireframe → mockup → prototype → web hoàn chỉnh. Người dùng (chủ dự án) phụ trách **web hoàn chỉnh**, làm trước. Các thành viên khác sẽ dựng wireframe/mockup dựa trên web này sau. Tài liệu này chỉ bàn về web.

Lý do: các bài dùng AI thường giống nhau (giao diện na ná, hóa đơn kiểu "170–200k"). Mục tiêu là một web **bán đĩa than** dạng **3D, animation đẹp, cuộn tới đâu chuyển cảnh tới đó**, để nổi bật hơn mọi bài khác. Tương tác chủ đạo là **cầm đĩa đặt lên máy quay đĩa, máy chạy và phát đoạn nhạc demo**. Tương tác này lấp đúng chỗ trống của các shop đĩa than Việt Nam thật (diathan.com, vinylsaigon.vn…), vốn thường ghi "Hiện chưa có bản nghe thử". Đây là lập luận UX chính cho báo cáo.

Tham chiếu chất lượng: https://fizzi-demo.vercel.app/ (mượt, không lag). Bài học rút ra: **một vật thể 3D đơn giản dùng lại nhiều lần, mỗi sản phẩm chỉ thay texture**. Ở đây vật thể đó là đĩa than, mỗi đĩa chỉ khác nhãn giữa (ảnh bìa).

## 2. Mục tiêu / Không làm / Thất bại nếu

**Mục tiêu**
- Trang chủ trưng bày **thật hoành tráng**: sân khấu tối, chùm sáng vàng ấm, đĩa lơ lửng, chuyển cảnh theo cuộn.
- **Shop đầy đủ, chuyên nghiệp**: danh sách + lọc + tìm kiếm, chi tiết sản phẩm có nghe thử 3D, giỏ hàng, thanh toán, đặt hàng thành công, tài khoản.
- **Thông tin thật** tối đa: album, nghệ sĩ, ảnh bìa, tracklist, năm, hãng, đoạn nghe thử. Trường nào không có dữ liệu thật thì được bịa cho hợp lý (người dùng cho phép).
- Áp dụng nguyên tắc UX tốt (Baymard, heuristics Nielsen), để báo cáo môn học có cái để nói.

**Không làm**
- Không có backend thật, không có thanh toán thật, không có tài khoản thật. Đăng nhập, thanh toán và đơn hàng đều giả lập, lưu localStorage.
- Không làm wireframe, mockup, prototype (thành viên khác làm).
- Không cần đa ngôn ngữ: giao diện chỉ tiếng Việt.

**Thất bại nếu** (dù kỹ thuật chạy được)
- Lag hoặc giật trên laptop tầm trung lúc thuyết trình.
- Animation làm khó mua hàng: khóa cuộn ở trang shop, không tìm được nút, phải kéo thả mới nghe được.
- Trông như template AI chung chung.
- Text tiếng Việt bị lỗi font hoặc dấu.

## 3. Ràng buộc

- **Thời gian:** 2 tuần.
- **Chạy ở đâu:** (1) localhost trên laptop khi thuyết trình; (2) deploy lên **Vercel**, link để tự do (không mật khẩu), giữ bí mật, giảng viên cam kết không public. Bắt buộc **chặn Google index** (`<meta name="robots" content="noindex,nofollow">`, header `X-Robots-Tag: noindex`, `robots.txt` Disallow). Người dùng đã chấp nhận rủi ro bản quyền khi dùng ảnh bìa và đoạn nghe thử thật trên link này.
- **Hiệu năng:** 60fps trên laptop tầm trung có GPU tích hợp. Chỉ dùng một `<Canvas>` cho mỗi trang. DPR tối đa 1.5. Texture ≤ 2K, định dạng WebP/KTX2. Dừng render khi canvas ra khỏi màn hình.
- **Font phải hỗ trợ tiếng Việt.**

## 4. Hướng tiếp cận (đã chọn)

Dựng sân khấu ở trang chủ thế nào:

| | Cách | Đánh đổi |
|---|---|---|
| A | Ảnh nền phẳng + đĩa 3D + hiệu ứng ánh sáng | Giống ảnh mẫu 100%, nhẹ nhất. Nhưng camera không "vào" được sân khấu. |
| B | Dựng toàn bộ sân khấu bằng 3D | 3D nhất, nhưng nặng, cần nhiều mô hình, khó đẹp bằng ảnh trong 2 tuần, dễ lag. |
| **C ✅** | **Lai: ảnh tách lớp có parallax + 3D thật ở sàn gỗ, đĩa, cột sáng** | Giống ảnh, có chiều sâu thật khi chuyển động, vẫn nhẹ. Cần ảnh tách lớp (đã có). |

Người dùng chọn **C**.

Công nghệ (Claude quyết, người dùng giao): **Next.js (App Router, TypeScript)**, **React Three Fiber + drei**, **GSAP + ScrollTrigger**, **Lenis** (cuộn mượt), **Zustand + persist** (giỏ hàng, yêu thích, tài khoản, đơn hàng), **Tailwind CSS**. Âm thanh dùng HTMLAudio hoặc Web Audio. Deploy lên Vercel.

## 5. Phong cách hình ảnh (đã chốt)

- **Ảnh mục tiêu:** `design/references/target-hero.webp`. Trang chủ phải trông như ảnh này.
- Không khí: sân khấu/nhà hát tắt đèn, **đen chuyển dần sang vàng hổ phách** (kiểu poster `ref-symphony-poster.webp`), chùm sáng lớn ở giữa gần phủ khung, khói mờ, hạt bụi lấp lánh, sàn gỗ, rèm nhung đỏ, ban công gỗ, giàn đèn.
- Logo: icon đĩa vàng + chữ "MẶT B" có chân, góc trái. Menu bên phải gồm chữ có chân viết hoa, ngăn cách bằng dấu "•": CỬA HÀNG • NGHỆ SĨ • TÌM KIẾM • GIỎ (0).
- Tiêu đề "Mặt B": **chữ viết tay, màu vàng ánh kim** (gradient vàng, highlight, bóng). Dòng phụ "◆ TIỆM ĐĨA THAN ◆" là chữ có chân viết hoa giãn rộng, hai bên có đường kẻ mảnh.
- Font đề xuất (đều hỗ trợ tiếng Việt): **Great Vibes** cho tiêu đề viết tay, **Playfair Display / Cormorant Garamond** cho chữ có chân (menu, dòng phụ, tiêu đề mục), **Be Vietnam Pro** cho nội dung và UI shop.
- Bảng màu gốc: đen `#050403`, nâu tối `#1a0e05`, hổ phách `#8a5a22`, vàng ấm `#ffcf86`, kem `#f3e6cf`, đỏ nhung `#5a1414`.
- Trang shop, giỏ hàng và thanh toán **giữ cùng tông tối ấm** nhưng ưu tiên dễ đọc: nền tối phẳng, chữ kem, độ tương phản đạt WCAG AA, không có hiệu ứng nặng.

## 6. Tài sản sân khấu (đã có trong repo)

- `design/stage-layers/backdrop.webp`: lớp sau cùng, gồm phông rèm đỏ phẳng, chùm sáng giữa, khói và sàn gỗ. Còn dấu ✦ của Gemini ở góc phải dưới, **phải xóa**. Kích thước 1270×800, **cần phóng to (upscale) ~2×**.
- `design/stage-layers/curtains-sides-whitebg.webp`: rèm vén hai bên + ban công, **nền trắng → phải tách thành PNG/WebP có alpha** (mép mềm, không viền trắng). Nên tách thành 2 file trái/phải để trượt độc lập.
- `design/stage-layers/truss-whitebg.png`: giàn đèn, **nền trắng → tách alpha**. Cẩn thận giữ lại tròng đèn sáng (màu vàng ấm, không trắng thuần).
- `design/references/old-stage-full.webp`: ảnh sân khấu đầy đủ, chỉ để tham khảo vị trí và tỷ lệ khi ghép lớp.
- Theo lưu ý của Gemini: chân rèm phông phải hòa vào sàn gỗ 3D (Fog hoặc gradient alpha), không để lộ đường cắt.

## 7. Trang chủ: kịch bản cuộn (đã duyệt)

1. **Mở màn:** dựng đúng ảnh mục tiêu. Đĩa 3D lơ lửng xoay chậm, nhấp nhô, có bóng đổ trên sàn. Các lớp ảnh lệch nhau theo chuột (parallax). Đĩa nghiêng nhẹ theo chuột. Chữ "Mặt B" ánh vàng hiện dần. Có dòng "CUỘN ĐỂ BƯỚC VÀO ↓".
2. **Kéo màn:** cuộn thì camera tiến lại, rèm hai bên dạt ra, giàn đèn kéo lên. Đĩa lật nằm ngang và hạ xuống mâm máy quay đĩa trồi lên từ sàn. Chữ: "Đặt đĩa. Hạ kim. Nghe chậm lại."
3. **Đĩa nổi bật:** các bìa album xếp vòng tròn (carousel) 3D. Đĩa đang chọn trượt ra khỏi bìa. Ánh đèn sân khấu đổi màu theo màu chủ đạo của bìa. Có nút [▶ Nghe thử] [Thêm vào giỏ].
4. **Thể loại:** cuộn tới đâu đèn chiếu rọi vào từng thể loại tới đó (8 thể loại).
5. **Nghệ sĩ:** ảnh nghệ sĩ như poster dưới đèn, tên chạy ngang cỡ lớn.
6. **Vì sao Mặt B:** đĩa bay qua lại trái/phải theo cuộn (kiểu Fizzi), xen kẽ các cam kết: chính hãng · nghe thử trước khi mua · đóng gói chống cong vênh · giao toàn quốc.
7. **Kết:** chữ lớn + đăng ký nhận tin + footer (thông tin shop bịa, chính sách, mạng xã hội).

## 8. Trang chi tiết đĩa (đã duyệt)

- Bên trái là cảnh 3D: bìa album + máy quay đĩa (mâm, cần đọc). **Kéo đĩa từ bìa thả lên mâm** thì cần đọc hạ xuống, đĩa quay, nhạc phát (đoạn 30 giây). Bấm một bài trong tracklist thì kim nhảy sang bài đó. Có nút **[▶ Nghe thử]** cho người không muốn kéo, và cho bàn phím/accessibility.
- Bên phải: tên album, nghệ sĩ, giá, tình trạng hàng, thông số (kích thước 12"/7", tốc độ 33/45 vòng/phút, số đĩa, hãng, năm, quốc gia, mã catalogue nếu có, tình trạng đĩa: Mới/Mint), nút Thêm vào giỏ + Yêu thích, tracklist chia Mặt A/Mặt B, mô tả, bộ ảnh (bìa trước, ảnh nghệ sĩ), breadcrumb, gợi ý đĩa cùng thể loại/nghệ sĩ.
- Album đầy đủ dùng đĩa 12". Single dùng đĩa 7" (nhỏ hơn rõ trong 3D).

## 9. Các trang

Trang chủ · Cửa hàng (lọc: thể loại, định dạng album/single, khoảng giá, khu vực VN/quốc tế; sắp xếp; tìm kiếm tức thì) · Chi tiết đĩa · Giỏ hàng (drawer nhanh + trang đầy đủ) · Thanh toán 3 bước (Thông tin → Giao hàng → Thanh toán COD/QR giả lập) · Đặt hàng thành công (mã đơn) · Nghệ sĩ (danh sách + trang nghệ sĩ) · Yêu thích · Đăng nhập/Đăng ký (giả lập) · Tài khoản & lịch sử đơn · Giới thiệu/Liên hệ · 404.

Thanh toán: cho phép mua không cần đăng nhập, form ít ô, validate rõ ràng, hiện tạm tính + phí ship + tổng xuyên suốt. QR là mã giả (ví dụ dạng VietQR với nội dung chuyển khoản là mã đơn) kèm nút "Tôi đã chuyển khoản".

## 10. Danh mục và dữ liệu

- **24 đĩa, 8 thể loại × 3**: V-Pop · Việt Nam xưa · US-UK Pop · Rock · Jazz · Lofi/Chill · Không lời & Cổ điển · Châu Á & Thế giới (K-Pop/J-Pop/Pháp…). Trộn **album (12")** và **single (7")**. Có cả tiếng Việt, tiếng Anh và tiếng khác. Ưu tiên tác phẩm **nổi tiếng**.
- **Nguồn dữ liệu thật:** iTunes Search API (`itunes.apple.com/search|lookup`, `country=vn`), đã thử và chạy được với Sơn Tùng M-TP và Khánh Ly. Lấy về tên album, nghệ sĩ, tracklist, năm, thể loại, dòng ℗/© (hãng), **ảnh bìa** (sửa URL `100x100bb` thành kích thước lớn) và **`previewUrl` 30 giây cho từng bài**. Ảnh nghệ sĩ lấy từ Wikipedia/Wikimedia.
- **Giá:** bịa theo mặt bằng shop VN: LP khoảng 800.000–1.400.000 ₫, single 7" khoảng 450.000–700.000 ₫. Tồn kho, mã catalogue và mô tả nếu không có thật thì được bịa.
- Dữ liệu được tạo **một lần bằng script** (`scripts/build-catalog`) thành JSON tĩnh trong repo. Ảnh bìa tải về `public/`, để không phụ thuộc mạng khi build.
- **Đoạn nghe thử:** mặc định phát trực tiếp từ `previewUrl` (cần mạng). *Còn mở:* có tải sẵn về máy để chạy không cần mạng khi thuyết trình hay không. Builder nên làm sao cho đổi được dễ dàng (đường dẫn audio đọc từ JSON).
- Danh sách gợi ý (builder chốt theo dữ liệu có trên iTunes VN, người dùng có thể đổi): Sơn Tùng M-TP, Hoàng Thùy Linh "LINK", Vũ., Đen (single) · Khánh Ly, Thái Thanh, Lệ Thu / album dân ca và tiền chiến · Taylor Swift, Adele "21", Ed Sheeran · Queen, Nirvana "Nevermind", Pink Floyd · Miles Davis "Kind of Blue", Norah Jones "Come Away With Me", Frank Sinatra · Nujabes "Modal Soul", album/single Lofi Girl · Yiruma "First Love", Ludovico Einaudi, tuyển tập Chopin/Beethoven · NewJeans, YOASOBI, Joe Hisaishi (Ghibli), Édith Piaf.

## 11. UX và khả năng tiếp cận

- Trang chủ có màn hình chờ ("Đang lên đèn sân khấu…" kèm phần trăm tải), có nút bỏ qua phần mở màn/nhảy tới cửa hàng, và menu luôn truy cập được.
- Tôn trọng `prefers-reduced-motion`: tắt parallax, chuyển cảnh bằng fade đơn giản.
- Mọi thao tác kéo thả đều có nút thay thế. Có trạng thái focus rõ khi dùng bàn phím. Ảnh có alt text.
- Âm thanh chỉ phát khi người dùng chủ động. Có nút tắt/bật tiếng và thanh âm lượng.
- **Mobile:** phải dùng được. Có thể giảm 3D (bỏ bớt lớp, giữ đĩa). Các trang shop responsive đầy đủ.
- Không khóa cuộn (scroll-jacking) ở trang shop, giỏ hàng và thanh toán. Trên trang chủ, cuộn kiểu "ghim cảnh" được phép nhưng tổng độ dài phải hợp lý.

## 12. Thứ tự ưu tiên nếu thiếu thời gian *(Claude quyết)*

1. Luồng mua hàng chạy trọn: Cửa hàng → Chi tiết → Giỏ → Thanh toán → Thành công, với dữ liệu thật.
2. Trang chủ cảnh ① Mở màn và ② Kéo màn, đúng ảnh mục tiêu.
3. Nghe thử 3D trên trang chi tiết (kéo đĩa lên mâm + nút thay thế).
4. Cảnh ③ Đĩa nổi bật.
5. Cảnh ④–⑦, trang Nghệ sĩ, Yêu thích, Tài khoản/lịch sử đơn.
6. Trau chuốt: hiệu ứng hậu kỳ, âm thanh UI, tối ưu mobile.

## 13. Để builder tự quyết

Cấu trúc thư mục; cách cắt ảnh và xử lý alpha; dựng mô hình máy quay đĩa (tự dựng từ khối cơ bản hoặc dùng GLB CC0); chi tiết timing animation; số lượng hạt bụi và hiệu ứng hậu kỳ (bloom…) miễn giữ được 60fps; nội dung chữ phụ (slogan, chính sách, giới thiệu); thông tin shop giả (địa chỉ, hotline); icon set.
