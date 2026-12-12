# Mặt B — Tiệm đĩa than 3D · Kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Web bán đĩa than "Mặt B" hoàn chỉnh. Trang chủ là sân khấu 3D chuyển cảnh theo cuộn. Shop chạy trọn luồng danh sách → chi tiết (nghe thử trên máy quay đĩa 3D) → giỏ → thanh toán giả lập. Dữ liệu là album thật.

**Architecture:** Next.js App Router, dữ liệu tĩnh `src/data/catalog.json` do script lấy từ iTunes Search API sinh ra một lần. State phía client (giỏ, yêu thích, tài khoản, đơn, trình phát) đặt trong các store Zustand có persist. 3D bằng React Three Fiber, mỗi trang tối đa một `<Canvas>`. Sân khấu trang chủ theo "cách C": ảnh tách lớp có parallax, cộng sàn gỗ, đĩa và cột sáng 3D thật. Chuyển cảnh bằng GSAP ScrollTrigger + Lenis.

**Tech Stack:** Next.js (bản mới nhất từ `create-next-app@latest`), TypeScript, Tailwind CSS, three, @react-three/fiber, @react-three/drei, gsap + @gsap/react, lenis, zustand, sharp (script xử lý ảnh), Vitest + @testing-library/react + jsdom, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-07-mat-b-vinyl-shop-design.md`. Mọi implementer đọc spec trước khi làm task của mình.

## Cách đội vận hành (theo yêu cầu người dùng)

- **Boss = Opus 5.5 (phiên chính).** Không tự viết code tính năng. Boss giao từng task cho một subagent **Sonnet** mới, review kết quả (đúng spec, chất lượng code, test xanh), với task giao diện thì mở browser pane chụp màn hình so với `design/references/target-hero.webp`. Boss duyệt hoặc trả về sửa, rồi mới giao task kế tiếp.
- **Worker = Sonnet.** Mỗi worker chỉ nhận đúng một task, gồm checklist của task đó, phần Global Constraints và đường dẫn spec. Làm xong thì tick checklist, chạy lệnh kiểm tra, commit, và báo lại: những gì đã làm, output lệnh test, những chỗ phải tự quyết.
- **Chạy song song:** chỉ khi hai task không đụng cùng file. Các cặp an toàn: Task 2 ∥ Task 8 (sau Task 1); Task 9 ∥ Task 5–7 (sau Task 4). Còn lại chạy tuần tự.

## Global Constraints

- Toàn bộ chữ trên giao diện là **tiếng Việt**. Tên shop: **Mặt B**, dòng phụ **TIỆM ĐĨA THAN**.
- Font qua `next/font/google` với `subsets: ['latin','vietnamese']`: **Great Vibes** (`--font-script`), **Playfair Display** (`--font-serif`), **Be Vietnam Pro** (`--font-sans`).
- Màu (Tailwind theme tokens): `ink #050403`, `umber #1a0e05`, `amber #8a5a22`, `gold #ffcf86`, `cream #f3e6cf`, `velvet #5a1414`.
- Chặn index: `metadata.robots = { index:false, follow:false }` ở root layout; `src/app/robots.ts` trả `Disallow: /`; header `X-Robots-Tag: noindex, nofollow` trong `next.config`.
- Hiệu năng: tối đa 1 `<Canvas>`/trang, `dpr={[1,1.5]}`, texture ≤ 2048px WebP/JPG, `frameloop` dừng khi canvas ngoài màn hình. Mục tiêu 60fps trên laptop GPU tích hợp.
- Tôn trọng `prefers-reduced-motion`: tắt parallax/scrub, chỉ dùng fade.
- Trang shop/giỏ/thanh toán **không** scroll-jacking. Mọi thao tác kéo thả đều có nút thay thế dùng được bằng bàn phím.
- Đường dẫn (route) tiếng Việt không dấu: `/cua-hang`, `/dia/[slug]`, `/gio-hang`, `/thanh-toan`, `/dat-hang-thanh-cong`, `/nghe-si`, `/nghe-si/[slug]`, `/yeu-thich`, `/dang-nhap`, `/tai-khoan`, `/gioi-thieu`.
- Giá hiển thị bằng `formatVnd()`: `1.250.000 ₫`.
- Trước khi viết code Next.js, đọc trang tài liệu tương ứng trong `node_modules/next/dist/docs/`, không dựa vào API nhớ sẵn.
- Commit sau mỗi task. Commit message kết thúc bằng dòng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Lệnh kiểm tra chuẩn: `npm run lint`, `npm run test` (Vitest), `npm run e2e` (Playwright, tự khởi động `next dev`), `npm run build`.

## Review Focus

1. **Lệch hydration do store persist:** số lượng giỏ trên Header phải render `0` ở server và chỉ cập nhật sau khi mount, không có cảnh báo hydration. → test trong Task 4 và Task 7.
2. **Hai đoạn nhạc phát chồng nhau / nhạc vẫn phát khi chuyển trang:** chỉ một trình phát toàn cục; phát bài mới thì dừng bài cũ; đổi route thì dừng. → test trong Task 6.
3. **Đĩa không có đoạn nghe thử hoặc tải lỗi:** nút hiện "Chưa có bản nghe thử" và bị disable; lỗi mạng thì hiện thông báo, không treo UI. → test trong Task 6.
4. **Vượt tồn kho / hết hàng:** không thêm quá `stock`; `stock === 0` thì nút "Hết hàng" bị disable. → test trong Task 4 và Task 6.
5. **Không có WebGL / reduced-motion:** trang chủ hiện ảnh tĩnh `public/stage/hero-fallback.webp` kèm chữ, không trắng trang, và shop vẫn dùng được. → test trong Task 10.

---

## Bản đồ file

```
scripts/
  catalog-seed.json          # 24 mục: truy vấn iTunes + thể loại, định dạng, giá
  build-catalog.mjs          # iTunes + Wikipedia → src/data/catalog.json, public/covers, public/artists
  process-stage.mjs          # sharp: tách alpha, xóa watermark, phóng to → public/stage/*
src/
  app/                       # các route ở Global Constraints + layout.tsx, not-found.tsx, robots.ts, page.tsx (trang chủ)
  data/catalog.json          # sinh tự động, CÓ commit
  lib/types.ts               # Album, Track, Artist, Genre, Format, GenreSlug
  lib/catalog.ts             # truy vấn, lọc, sắp xếp, tìm kiếm
  lib/text.ts                # normalizeVi, slugify
  lib/format.ts              # formatVnd
  lib/checkout.ts            # phí ship, tổng tiền, validate, mã đơn
  store/{cart,wishlist,auth,orders,player}.ts
  hooks/useHydrated.ts
  components/layout/         # Header, Footer, CartDrawer, SmoothScroll(Lenis)
  components/shop/           # AlbumCard, FilterPanel, SortSelect, SearchBox, Tracklist, ProductInfo, PreviewButton
  components/checkout/       # CheckoutSteps, CustomerForm, ShippingForm, PaymentStep, FakeQr, OrderSummary
  components/three/          # Vinyl, Turntable, StageFloor, LightBeams, Dust, useCoverTexture
  components/home/           # HomeExperience, HeroStage, Loader, SceneCurtain, SceneFeatured, SceneGenres, SceneArtists, SceneWhy, SceneOutro
  components/product/        # ListeningRoom
tests/unit/*.test.ts(x)      # Vitest
tests/e2e/*.spec.ts          # Playwright
public/stage/ public/covers/ public/artists/
```

---

### Task 1: Khung dự án, giao diện gốc, công cụ test

**Files:**
- Create: dự án Next.js tại thư mục gốc repo (giữ nguyên `design/`, `docs/`, `.superpowers/` → thêm vào `.gitignore`)
- Create: `src/app/layout.tsx`, `src/app/page.tsx` (placeholder), `src/app/robots.ts`, `src/app/not-found.tsx`, `src/components/layout/Header.tsx`, `src/components/layout/Footer.tsx`, `vitest.config.ts`, `playwright.config.ts`, `tests/unit/smoke.test.ts`, `tests/e2e/shell.spec.ts`
- Modify: `next.config.*` (header X-Robots-Tag), `tailwind`/`globals.css` (tokens màu, font)

**Interfaces:**
- Produces: `<Header />` (logo icon đĩa + "MẶT B"; menu `CỬA HÀNG • NGHỆ SĨ • TÌM KIẾM • GIỎ (n)`, n đọc từ store ở Task 4, tạm để 0), `<Footer />`, CSS vars `--font-script|serif|sans`, Tailwind colors ở Global Constraints. Scripts trong package.json: `test`, `e2e`, `lint`, `build`, `catalog`, `stage`.

- [ ] `git init`; chạy `npx create-next-app@latest . --ts --tailwind --eslint --app --src-dir --use-npm --yes` (nếu không cho cài vào thư mục có sẵn file thì tạo ở thư mục tạm rồi chuyển vào); cài `three @react-three/fiber @react-three/drei gsap @gsap/react lenis zustand` và dev `vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/jest-dom @playwright/test sharp`; `npx playwright install chromium`.
- [ ] Viết `tests/e2e/shell.spec.ts`: mở `/` → có link "MẶT B"; `meta[name="robots"]` chứa `noindex`; `/khong-ton-tai` hiện chữ "Không tìm thấy trang"; `/robots.txt` chứa `Disallow: /`.
- [ ] Chạy `npm run e2e`: FAIL.
- [ ] Làm layout (fonts, metadata robots, `lang="vi"`, nền `ink`, chữ `cream`), Header/Footer theo Global Constraints, not-found (giữ không khí sân khấu tối, có nút "Về cửa hàng"), robots.ts, header noindex.
- [ ] `npm run e2e` PASS, `npm run test` PASS (smoke), `npm run build` PASS.
- [ ] Commit `chore: scaffold Mặt B app shell`.

### Task 2: Script dữ liệu danh mục (album thật)

**Files:**
- Create: `scripts/catalog-seed.json`, `scripts/build-catalog.mjs`, `src/lib/types.ts`, `src/data/catalog.json` (output), `public/covers/*`, `public/artists/*`, `tests/unit/catalog-data.test.ts`

**Interfaces:**
- Produces (`src/lib/types.ts`):
```ts
export type GenreSlug = 'v-pop'|'viet-nam-xua'|'us-uk-pop'|'rock'|'jazz'|'lofi-chill'|'khong-loi-co-dien'|'chau-a-the-gioi';
export type Format = 'LP12' | 'SINGLE7';
export interface Genre { slug: GenreSlug; name: string; tagline: string }
export interface Track { no: number; side: 'A'|'B'; title: string; durationMs: number; previewSrc: string | null }
export interface Artist { slug: string; name: string; photoSrc: string | null; bio: string; country: string }
export interface Album {
  slug: string; title: string; artistSlug: string; artistName: string; genre: GenreSlug;
  format: Format; discs: number; rpm: 33 | 45; year: number; label: string; country: string;
  catalogNo: string; condition: string; priceVnd: number; stock: number;
  coverSrc: string; accentColor: string; description: string; tracks: Track[];
  region: 'vn' | 'intl'; itunesCollectionId: number | null; isFeatured: boolean;
}
export interface Catalog { genres: Genre[]; albums: Album[]; artists: Artist[] }
```
- Tên thể loại hiển thị: V-Pop · Việt Nam xưa · US-UK Pop · Rock · Jazz · Lofi & Chill · Không lời & Cổ điển · Châu Á & Thế giới.

- [ ] Viết `tests/unit/catalog-data.test.ts` trên `catalog.json`: đúng 24 album; mỗi `GenreSlug` đúng 3 album; slug duy nhất; có ít nhất 4 `SINGLE7` và ít nhất 14 `LP12`; `LP12` có giá trong [800000, 1400000], `SINGLE7` trong [450000, 700000]; `SINGLE7` thì `rpm===45` và có 1–2 track; mọi `coverSrc` trỏ tới file có thật trong `public/`; mọi album có ít nhất 1 track có `previewSrc` khác null; `accentColor` khớp `/^#[0-9a-f]{6}$/i`; có ít nhất 6 album `region:'vn'`; mỗi `artistSlug` có trong `artists`; đúng 6 album `isFeatured`.
- [ ] Chạy `npm run test`: FAIL.
- [ ] Viết `catalog-seed.json`: 24 mục `{ query, entity:'album'|'song', genre, format, priceVnd, stock, isFeatured }`. Chọn từ danh sách gợi ý ở spec §10, giữ tác phẩm nổi tiếng, có tiếng Việt, tiếng Anh và tiếng khác. Thể loại "Việt Nam xưa" ưu tiên Khánh Ly/Thái Thanh/Lệ Thu/dân ca. Đặt 1–2 mục `stock: 0` để test "Hết hàng".
- [ ] Viết `build-catalog.mjs`: với mỗi mục gọi `https://itunes.apple.com/search` (`country=vn`, fallback `country=us`) rồi `lookup?id=<collectionId>&entity=song`; lấy title, artist, year, genre, dòng `copyright` → `label`, tracks (chia đôi A/B; single: bài 1 là A, bài 2 là B), `previewUrl` → `previewSrc`. Tải ảnh bìa (đổi `100x100bb` → `1200x1200bb`) về `public/covers/<slug>.jpg`. Tính `accentColor` bằng `sharp(...).stats().dominant`. Ảnh nghệ sĩ lấy từ Wikipedia REST `https://vi.wikipedia.org/api/rest_v1/page/summary/<tên>` (fallback `en.`) → `originalimage`/`thumbnail` → `public/artists/<slug>.jpg`, `bio` = `extract` rút gọn ≤ 400 ký tự (không có thì để `photoSrc:null`, bio tự viết). Các trường thiếu (`catalogNo`, `description`, `country`, `condition:'Mới · Nguyên seal'`) tự sinh cho hợp lý, ghi chú trong code là dữ liệu bịa. Thêm cờ `--cache-audio`: tải preview về `public/previews/<slug>-<no>.m4a` và ghi lại `previewSrc` thành đường dẫn local. Nghỉ ~300ms giữa các request.
- [ ] Chạy `npm run catalog`, rồi `npm run test`: PASS. Nếu một album không tìm thấy hoặc không có preview thì đổi album khác trong seed (ghi lại trong báo cáo).
- [ ] Commit `feat: real catalog data from iTunes`.

### Task 3: Thư viện danh mục, chữ và định dạng giá

**Files:**
- Create: `src/lib/text.ts`, `src/lib/format.ts`, `src/lib/catalog.ts`, `tests/unit/catalog-lib.test.ts`, `tests/unit/format.test.ts`

**Interfaces:**
- Consumes: types + `catalog.json` (Task 2)
- Produces:
```ts
normalizeVi(s: string): string            // bỏ dấu (NFD), đ→d, lowercase, gộp khoảng trắng
formatVnd(n: number): string              // 1250000 → "1.250.000 ₫"
getCatalog(): Catalog
getAlbum(slug: string): Album | undefined
getArtist(slug: string): Artist | undefined
getAlbumsByArtist(slug: string): Album[]
getRelated(album: Album, n = 4): Album[]  // cùng nghệ sĩ trước, rồi cùng thể loại, loại chính nó
export interface AlbumFilter { q?: string; genres?: GenreSlug[]; formats?: Format[]; priceMin?: number; priceMax?: number; region?: 'vn'|'intl' }
export type AlbumSort = 'featured'|'newest'|'price-asc'|'price-desc'|'name';
filterAlbums(albums: Album[], f: AlbumFilter): Album[]
sortAlbums(albums: Album[], s: AlbumSort): Album[]   // không mutate input
```
- [ ] Test: `normalizeVi('Sơn Tùng M-TP')==='son tung m-tp'`; `normalizeVi('Đen Vâu')==='den vau'`; `formatVnd(1250000)==='1.250.000 ₫'`; `formatVnd(0)==='0 ₫'`; tìm `q:'son tung'` khớp album có artist "Sơn Tùng M-TP"; `q` khớp cả tên bài trong tracks; `genres:['jazz']` ra 3 album; lọc giá gồm cả hai biên; `sortAlbums(...,'price-asc')` tăng dần và input không đổi; `getRelated` không chứa album gốc và trả ≤ n.
- [ ] `npm run test`: FAIL → làm → PASS.
- [ ] Commit `feat: catalog query library`.

### Task 4: Các store (giỏ, yêu thích, tài khoản, đơn hàng)

**Files:**
- Create: `src/store/cart.ts`, `src/store/wishlist.ts`, `src/store/auth.ts`, `src/store/orders.ts`, `src/hooks/useHydrated.ts`, `tests/unit/stores.test.ts`
- Modify: `src/components/layout/Header.tsx` (GIỎ (n) đọc từ store, chỉ sau khi hydrated)

**Interfaces:**
- Produces (Zustand + `persist`, key `matb-*`):
```ts
useCart: { items: {slug: string; qty: number}[]; addItem(slug, qty?=1): void; setQty(slug, qty): void; removeItem(slug): void; clear(): void }
cartCount(items): number
cartLines(items, getAlbum): { album: Album; qty: number; lineTotal: number }[]
useWishlist: { slugs: string[]; toggle(slug): void; has(slug): boolean }
useAuth: { user: {name: string; email: string} | null; register(name,email,password): {ok:boolean; error?:string}; login(email,password): {ok:boolean; error?:string}; logout(): void }   // giả lập, lưu localStorage, mật khẩu chỉ so khớp cục bộ
useOrders: { orders: Order[]; add(o: Order): void }
useHydrated(): boolean
```
- [ ] Test: `addItem` cộng dồn; không vượt `stock` của album; album `stock 0` không thêm được; `setQty(slug,0)` thì xóa; `cartCount` cộng đúng; `cartLines` tính `lineTotal = price*qty`; wishlist `toggle` hai lần thì trở về rỗng; `login` sai mật khẩu trả `{ok:false,error:'Email hoặc mật khẩu không đúng'}`; render `<Header/>` trong lần render đầu có chữ `GIỎ (0)` dù store có hàng (Review Focus 1).
- [ ] FAIL → làm → PASS.
- [ ] Commit `feat: client stores`.

### Task 5: Trang Cửa hàng

**Files:**
- Create: `src/app/cua-hang/page.tsx`, `src/components/shop/{AlbumCard,FilterPanel,SortSelect,SearchBox}.tsx`, `tests/e2e/shop.spec.ts`

**Interfaces:**
- Consumes: `filterAlbums`, `sortAlbums`, `formatVnd`, `useWishlist`, `useCart`
- Produces: `<AlbumCard album />` (ảnh bìa, tên, nghệ sĩ, nhãn "Single 7″" nếu là single, giá, tim yêu thích, nút thêm nhanh; dùng lại ở trang chủ và trang nghệ sĩ). Bộ lọc đồng bộ với query URL: `?q=&the-loai=jazz,rock&dinh-dang=LP12&gia=0-1000000&khu-vuc=vn&sap-xep=price-asc`.

- [ ] Mục "TÌM KIẾM" trên Header dẫn tới `/cua-hang?focus=search` và tự focus ô tìm kiếm (sửa `Header.tsx`).
- [ ] E2E: `/cua-hang` hiện 24 thẻ; chọn thể loại Jazz còn 3 thẻ và URL có `the-loai=jazz`; gõ "son tung" (không dấu) thấy album Sơn Tùng; tìm "zzzz" hiện "Không tìm thấy đĩa phù hợp" kèm nút "Xóa bộ lọc"; tải lại trang giữ nguyên bộ lọc; bấm thẻ thì sang `/dia/<slug>`.
- [ ] FAIL → làm (lưới responsive 2/3/4 cột, bộ lọc thành ngăn trượt trên mobile, có đếm số kết quả) → PASS.
- [ ] Commit `feat: shop listing with filters`.

### Task 6: Trang chi tiết đĩa (phần 2D) và trình phát nghe thử

**Files:**
- Create: `src/app/dia/[slug]/page.tsx`, `src/components/shop/{ProductInfo,Tracklist,PreviewButton}.tsx`, `src/store/player.ts`, `tests/unit/player.test.ts`, `tests/e2e/product.spec.ts`

**Interfaces:**
- Produces:
```ts
usePlayer: { current: { albumSlug: string; trackNo: number } | null; status: 'idle'|'loading'|'playing'|'paused'|'error';
  volume: number; play(albumSlug, trackNo): Promise<void>; pause(): void; stop(): void; setVolume(v: number): void }
```
  Dùng một `HTMLAudioElement` toàn cục duy nhất. Có thanh điều khiển nhỏ: tắt/bật tiếng và thanh âm lượng (`setVolume`). Bộ ảnh sản phẩm gồm bìa trước và ảnh nghệ sĩ (nếu có). `generateStaticParams` cho 24 slug; slug lạ thì `notFound()`. Bên trái trang là vùng `data-testid="listening-room"`: tạm hiện ảnh bìa, Task 12 thay bằng 3D.
- [ ] Unit (mock Audio): `play(a,1)` rồi `play(b,2)` thì chỉ có một nguồn đang phát; `stop()` đưa status về `idle`; lỗi audio thì status `error` (Review Focus 2, 3).
- [ ] E2E: trang chi tiết hiện tên, nghệ sĩ, giá dạng `₫`, thông số (12″/7″, 33/45 vòng/phút, số đĩa, hãng, năm), tracklist chia "Mặt A"/"Mặt B"; bấm "Thêm vào giỏ" thì Header thành `GIỎ (1)`; album `stock 0` có nút "Hết hàng" bị disable; track không có preview có nút "Chưa có bản nghe thử" bị disable; bấm ▶ một bài rồi chuyển trang thì âm thanh dừng; `/dia/khong-co` ra 404; có breadcrumb `Trang chủ / Cửa hàng / <Thể loại> / <Album>`; có mục "Có thể bạn cũng thích" gồm 4 thẻ.
- [ ] FAIL → làm → PASS.
- [ ] Commit `feat: product detail and preview player`.

### Task 7: Giỏ hàng, thanh toán 3 bước, đặt hàng thành công

**Files:**
- Create: `src/lib/checkout.ts`, `src/components/layout/CartDrawer.tsx`, `src/app/gio-hang/page.tsx`, `src/app/thanh-toan/page.tsx`, `src/app/dat-hang-thanh-cong/page.tsx`, `src/components/checkout/*`, `tests/unit/checkout.test.ts`, `tests/e2e/checkout.spec.ts`

**Interfaces:**
```ts
export type ShippingMethod = 'standard' | 'express';
shippingFee(subtotal: number, m: ShippingMethod): number   // standard 30000, miễn phí khi subtotal ≥ 1500000; express 50000
computeTotals(subtotal: number, m: ShippingMethod): { subtotal: number; shipping: number; total: number }
export interface CustomerInfo { fullName: string; phone: string; email: string; province: string; district: string; address: string; note: string }
validateCustomer(c: CustomerInfo): Partial<Record<keyof CustomerInfo, string>>
  // bắt buộc fullName/phone/province/district/address; phone /^(0|\+84)(3|5|7|8|9)\d{8}$/; email tùy chọn nhưng nếu có thì phải hợp lệ
makeOrderCode(d: Date, rand: () => number): string        // "MB-YYMMDD-XXXX", X là chữ in hoa/số
export interface Order { code: string; createdAt: string; lines: {slug: string; qty: number; price: number}[]; customer: CustomerInfo; shipping: ShippingMethod; payment: 'cod'|'qr'; totals: ReturnType<typeof computeTotals> }
```
- [ ] Unit: phí ship ở biên (1499999 → 30000, 1500000 → 0); express luôn 50000; SĐT `0912345678` hợp lệ, `12345` lỗi "Số điện thoại không hợp lệ"; thiếu họ tên thì lỗi "Vui lòng nhập họ tên"; `makeOrderCode(new Date('2026-12-07'), ()=>0)` bắt đầu bằng `MB-261207-`.
- [ ] E2E: thêm 2 đĩa → mở drawer giỏ (bấm GIỎ) → "Thanh toán" → bước 1 bỏ trống rồi bấm "Tiếp tục" thì hiện lỗi từng ô → điền → bước 2 chọn giao nhanh, tổng cập nhật → bước 3 chọn QR thấy mã QR giả có nội dung là mã đơn → "Tôi đã chuyển khoản" → trang thành công hiện mã `MB-…` và giỏ về 0. Lặp lại với COD. Truy cập `/thanh-toan` khi giỏ rỗng thì chuyển về `/gio-hang` với chữ "Giỏ hàng đang trống". Không có cảnh báo hydration trong console (Review Focus 1).
- [ ] FAIL → làm (thanh tiến trình 3 bước; tóm tắt đơn luôn hiển thị; không bắt đăng nhập; nút "Quay lại" không mất dữ liệu đã nhập) → PASS.
- [ ] Commit `feat: cart and checkout flow`.

### Task 8: Xử lý ảnh sân khấu

**Files:**
- Create: `scripts/process-stage.mjs`, `public/stage/{backdrop,curtain-left,curtain-right,truss,hero-fallback}.webp`, `tests/unit/stage-assets.test.ts`
- Input: `design/stage-layers/*`, `design/references/target-hero.webp`

**Interfaces:**
- Produces: các file trên. `backdrop` khoảng 2540×1600 không alpha; `curtain-left`/`curtain-right` có alpha (mỗi file chỉ một bên, giữ cùng kích thước canvas với backdrop để căn lớp dễ); `truss` có alpha; `hero-fallback` = ảnh mục tiêu đã xóa watermark, dùng làm fallback.
- [ ] Test (đọc bằng sharp): đủ 5 file; `curtain-*` và `truss` có `hasAlpha` và pixel góc giữa-trên của curtain trong suốt (alpha 0); pixel vùng rèm có alpha 255; chiều rộng backdrop ≥ 2400.
- [ ] Làm script: tách nền trắng thành alpha theo độ sáng/độ bão hòa, mép mềm 1–2px, khử viền trắng (decontaminate màu), giữ tròng đèn vàng ấm của truss; tách curtains thành trái/phải ở giữa ảnh; xóa dấu ✦ (vùng ~1120–1180 × 650–710 trên ảnh 1270×800) bằng cách vá từ vùng sàn lân cận; phóng to 2× lanczos3 + sharpen nhẹ; xuất WebP q≈85.
- [ ] `npm run stage` → `npm run test` PASS. Boss mở từng ảnh kiểm tra bằng mắt: không viền trắng, không còn ✦.
- [ ] Commit `feat: processed stage layers`.

### Task 9: Thành phần 3D (đĩa, máy quay đĩa, sàn, ánh sáng)

**Files:**
- Create: `src/components/three/{Vinyl,Turntable,StageFloor,LightBeams,Dust,useCoverTexture}.tsx`, `src/app/dev/three/page.tsx` (trang thử, trả `notFound()` khi production)

**Interfaces:**
```tsx
<Vinyl coverSrc: string; size?: 12 | 7; spinning?: boolean; rpm?: 33|45; {...groupProps} />
  // đĩa thủ tục: mặt đen có rãnh (normal/roughness map vẽ bằng canvas, vân đồng tâm), phản sáng dạng dải; nhãn giữa = ảnh bìa cắt tròn; lỗ tâm. 12″ bán kính 1, 7″ bán kính 0.58
<Turntable state: 'idle' | 'armMoving' | 'playing'; onArmDown?: () => void; platterRef?: Ref<Object3D> />
  // tự dựng từ khối cơ bản: đế gỗ, mâm kim loại có thảm, trục, cần đọc quay quanh trục pivot (góc nghỉ → góc trên đĩa, ~0.8s)
<StageFloor />        // mặt phẳng gỗ (texture vân gỗ procedural hoặc ảnh CC0 nhỏ), MeshReflectorMaterial cường độ thấp, nhận bóng; mép xa mờ dần vào fog màu umber
<LightBeams count?: number />  // hình nón additive + gradient alpha, mô phỏng chùm sáng vàng
<Dust count?: number />        // Points nhấp nháy bay chậm
useCoverTexture(src): Texture  // load, sRGB, cache
```
- [ ] Làm từng component. Trang `/dev/three` dựng: Vinyl 12″ và 7″ cạnh nhau, Turntable với 3 nút chuyển state, sàn, chùm sáng, bụi.
- [ ] Kiểm tra: `npm run build` PASS; boss mở `/dev/three` chụp màn hình: đĩa có rãnh và ánh sáng trượt khi quay, nhãn đúng ảnh bìa, cần đọc hạ và nâng mượt, FPS (drei `<Perf>` hoặc `stats`) ≥ 55 ở 1280×800.
- [ ] Commit `feat: 3D primitives`.

### Task 10: Trang chủ: cảnh ① Mở màn (đúng ảnh mục tiêu)

**Files:**
- Create: `src/components/home/{HomeExperience,HeroStage,Loader}.tsx`, `src/components/layout/SmoothScroll.tsx`, `tests/e2e/home.spec.ts`
- Modify: `src/app/page.tsx`

**Interfaces:**
- Consumes: Task 8 assets, Task 9 components.
- Produces: `<HomeExperience>` chứa một `<Canvas>` cố định (fixed) cho mọi cảnh ở trang chủ, và các `<section>` HTML phía trên để ScrollTrigger điều khiển. Các cảnh sau (Task 11, 13, 14) đăng ký timeline của mình bằng `registerScene(id, buildTimeline)` do `HomeExperience` cung cấp qua context.
- [ ] Dựng cảnh: các lớp `backdrop` → `truss` → `curtain-left/right` (plane trong Canvas hoặc lớp DOM với parallax, tùy cách nào khớp ảnh hơn), sàn 3D hòa liền với chân rèm, Vinyl 12″ lơ lửng ở giữa (nhãn đỏ "MẶT B · TIỆM ĐĨA THAN" vẽ bằng canvas), bóng đổ trên sàn, LightBeams, Dust, khói mờ. Chữ HTML: "Mặt B" font script với gradient vàng ánh kim; "◆ TIỆM ĐĨA THAN ◆" có đường kẻ hai bên; "CUỘN ĐỂ BƯỚC VÀO ↓". Di chuột thì các lớp lệch nhau và đĩa nghiêng ±8°. Loader "Đang lên đèn sân khấu… NN%" (drei `useProgress`). Nút "Vào cửa hàng" luôn có.
- [ ] Fallback: không có WebGL hoặc `prefers-reduced-motion: reduce` thì hiện `hero-fallback.webp` kèm chữ, không parallax.
- [ ] E2E: `/` hiện tiêu đề "Mặt B" và "TIỆM ĐĨA THAN"; với `reducedMotion:'reduce'` thì có `img[src*="hero-fallback"]`; không có lỗi console; link "Vào cửa hàng" sang `/cua-hang`.
- [ ] Boss review: chụp 1440×900 và đặt cạnh `target-hero.webp`; bố cục, màu và độ sáng phải giống. Đo FPS ≥ 55.
- [ ] Commit `feat: home hero stage`.

### Task 11: Trang chủ: cảnh ② Kéo màn

**Files:** Create `src/components/home/SceneCurtain.tsx`; Modify `HomeExperience.tsx`

- [ ] Timeline ScrollTrigger (ghim ~150vh, scrub): camera tiến lại; `curtain-left/right` trượt ra hai bên; `truss` kéo lên khỏi khung; Vinyl lật nằm ngang rồi hạ xuống mâm của Turntable trồi lên từ dưới sàn; cần đọc hạ; chữ "Đặt đĩa. Hạ kim. Nghe chậm lại." hiện dần. Cuộn ngược thì chạy ngược mượt. Reduced-motion: không ghim, chỉ fade.
- [ ] E2E: cuộn qua cảnh thì chữ "Đặt đĩa. Hạ kim. Nghe chậm lại." visible. Boss xem quay màn hình hoặc chụp ở 0%, 50%, 100%.
- [ ] Commit `feat: curtain-open scene`.

### Task 12: Phòng nghe 3D trên trang chi tiết

**Files:** Create `src/components/product/ListeningRoom.tsx`, `tests/e2e/listening.spec.ts`; Modify `src/app/dia/[slug]/page.tsx` (thay placeholder; nạp bằng `dynamic(..., {ssr:false})`)

**Interfaces:** Consumes `Vinyl`, `Turntable`, `usePlayer`.
- [ ] Cảnh: bìa album đứng bên trái, Turntable bên phải, nền tối có một chùm sáng vàng. Kéo đĩa (pointer) ra khỏi bìa, đĩa bám theo con trỏ trên mặt phẳng; thả trong vùng mâm thì snap vào tâm → `armMoving` → `playing` và `usePlayer.play(slug, bàiĐầuTiênCóPreview)`; thả ngoài vùng thì đĩa bay về bìa. Bấm bài trong Tracklist thì cần đọc giật nhẹ và đổi bài. Pause thì đĩa giảm tốc dừng. Nút "▶ Nghe thử" làm toàn bộ chuỗi tự động. Phím Enter/Space trên canvas khi focus cũng chạy như vậy. Có `aria-label` mô tả.
- [ ] E2E: bấm "▶ Nghe thử" thì `usePlayer` status `playing` (đọc qua `data-player-status` trên `listening-room`); bấm lại thì `paused`. Boss tự kéo thả thử trong browser pane.
- [ ] Commit `feat: 3D listening room`.

### Task 13: Trang chủ: cảnh ③ Đĩa nổi bật

**Files:** Create `src/components/home/SceneFeatured.tsx`

- [ ] 6 album `isFeatured` xếp vòng tròn 3D (bìa vuông có đĩa nhô ra). Album đang chọn ra giữa, đĩa trượt khỏi bìa và quay; màu LightBeams/backdrop tint chuyển sang `accentColor` (tween 0.6s). Điều khiển bằng nút ‹ ›, phím mũi tên, vuốt. Panel HTML hiện tên, nghệ sĩ, giá, [▶ Nghe thử] (dùng `usePlayer`), [Thêm vào giỏ], link chi tiết.
- [ ] E2E: bấm › thì tên album đổi; [Thêm vào giỏ] tăng GIỎ. Boss review màu đổi mượt.
- [ ] Commit `feat: featured carousel scene`.

### Task 14: Trang chủ: cảnh ④–⑦

**Files:** Create `src/components/home/{SceneGenres,SceneArtists,SceneWhy,SceneOutro}.tsx`

- [ ] ④ 8 thể loại: cuộn tới đâu một vệt đèn rọi vào thể loại tới đó, mỗi thể loại link sang `/cua-hang?the-loai=<slug>`. ⑤ Nghệ sĩ: ảnh poster dưới đèn, tên chạy ngang cỡ lớn (marquee theo cuộn), link trang nghệ sĩ. ⑥ "Vì sao Mặt B": Vinyl bay qua lại trái/phải theo cuộn, xen kẽ 4 khối chữ "Đĩa chính hãng", "Nghe thử trước khi mua", "Đóng gói chống cong vênh", "Giao hàng toàn quốc". ⑦ Chữ lớn "Lật mặt đĩa, nghe điều chưa kể" + form đăng ký nhận tin (validate email, thông báo "Cảm ơn bạn!") + Footer.
- [ ] E2E: các link thể loại đúng URL; gửi email sai thì hiện lỗi, gửi email đúng thì hiện "Cảm ơn bạn!".
- [ ] Commit `feat: home scenes 4-7`.

### Task 15: Các trang phụ

**Files:** Create `src/app/{nghe-si,nghe-si/[slug],yeu-thich,dang-nhap,tai-khoan,gioi-thieu}/page.tsx`, `tests/e2e/secondary.spec.ts`

- [ ] Nghệ sĩ: lưới ảnh và trang chi tiết (ảnh, bio, các đĩa của nghệ sĩ dùng `AlbumCard`). Yêu thích: danh sách và trạng thái rỗng. Đăng nhập/Đăng ký (tab), giả lập qua `useAuth`. Tài khoản: thông tin và lịch sử đơn từ `useOrders` (mã, ngày, tổng, trạng thái "Đang xử lý"); chưa đăng nhập thì chuyển về `/dang-nhap`. Giới thiệu/Liên hệ: câu chuyện shop, địa chỉ, hotline (bịa), bản đồ dạng ảnh tĩnh, form liên hệ.
- [ ] E2E: đăng ký rồi đăng nhập thì Header hiện tên; đặt một đơn thì `/tai-khoan` có mã đơn đó; thả tim một đĩa thì `/yeu-thich` có đĩa đó.
- [ ] Commit `feat: secondary pages`.

### Task 16: Responsive, accessibility, hiệu năng, deploy

**Files:** sửa ở nơi cần; Create `vercel.json` hoặc `vercel.ts` nếu cần thêm header

- [ ] Mobile 375×812: trang chủ giảm lớp (bỏ truss/parallax, giữ đĩa và sàn), mọi trang shop không tràn ngang. Kiểm tra bàn phím toàn bộ luồng mua. Tương phản AA. Alt text cho ảnh.
- [ ] Hiệu năng: Lighthouse trên `/cua-hang` ≥ 85 Performance; trang chủ FPS ≥ 55 (1440×900); bundle 3D chỉ tải ở trang chủ và trang chi tiết.
- [ ] Chạy `npm run lint && npm run test && npm run e2e && npm run build`: tất cả PASS.
- [ ] Deploy Vercel (người dùng đăng nhập Vercel CLI hoặc import repo), rồi kiểm tra header `X-Robots-Tag` trên URL deploy.
- [ ] Commit `chore: polish, a11y, perf, deploy config`.
