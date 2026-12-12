import { test, expect } from "./fixtures";

const KNOWN = "/api/preview/link-hoang-thuy-linh/1";

test.describe("proxy nghe thử /api/preview", () => {
  test("album/bài không có trong catalog → 404 (không bao giờ gọi URL tùy ý)", async ({ request }) => {
    expect((await request.get("/api/preview/khong-co-album/1")).status()).toBe(404);
    expect((await request.get("/api/preview/link-hoang-thuy-linh/9999")).status()).toBe(404);
    expect((await request.get("/api/preview/link-hoang-thuy-linh/abc")).status()).toBe(404);
    expect((await request.get("/api/preview/https%3A%2F%2Fevil.test%2Fx.m4a/1")).status()).toBe(404);
  });

  test("Range trên bài có thật → 206 + Content-Range + cache dài (bỏ qua nếu không có mạng tới Apple)", async ({ request }) => {
    const res = await request.get(KNOWN, { headers: { Range: "bytes=0-1023" } });
    test.skip(res.status() === 502, "Không tới được máy chủ nghe thử của Apple từ môi trường này");
    expect(res.status()).toBe(206);
    expect(res.headers()["content-range"]).toMatch(/^bytes 0-1023\/\d+$/);
    expect(res.headers()["accept-ranges"]).toBe("bytes");
    expect(res.headers()["cache-control"]).toContain("immutable");
    expect((await res.body()).length).toBe(1024);
    expect(res.headers()["x-robots-tag"]).toContain("noindex");
  });
});

test.describe("lặt vặt", () => {
  test("trang đăng nhập không còn câu 'Tài khoản giả lập cho đồ án'", async ({ page }) => {
    await page.goto("/dang-nhap");
    await expect(page.getByRole("tab", { name: "Đăng ký" })).toBeVisible();
    await expect(page.getByText(/Tài khoản giả lập/)).toHaveCount(0);
  });

  // LƯU Ý: cảnh báo React "script tag" chỉ phát ra ở bản DEV; trên bản production (npm run e2e) test này luôn xanh
  // và không bắt được hồi quy. Nó chỉ có giá trị khi chạy `npm run e2e:dev`, nên bỏ qua trừ khi E2E_DEV=1 / --dev.
  test("điều hướng client tới /cua-hang không gây lỗi 'script tag' trong console", async ({ page }) => {
    test.skip(process.env.E2E_DEV !== "1", "Cảnh báo 'script tag' chỉ có ở bản dev: chạy bằng npm run e2e:dev");
    const errors: string[] = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto("/");
    await page.getByRole("navigation", { name: "Menu chính" }).getByRole("link", { name: "CỬA HÀNG" }).click();
    await expect(page).toHaveURL(/\/cua-hang$/, { timeout: 20_000 });
    await expect(page.locator('[data-testid="album-card"]').first()).toBeVisible();
    expect(errors.filter((e) => /script tag/i.test(e))).toEqual([]);
  });
});
