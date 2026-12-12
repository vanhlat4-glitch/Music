import { test, expect } from "./fixtures";

test.describe("app shell", () => {
  test("trang chủ có logo MẶT B và chặn index", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: /MẶT B/ }).first()).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );
    await expect(page.locator("html")).toHaveAttribute("lang", "vi");
  });

  test("menu chính có đủ các mục", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Menu chính" });
    await expect(nav.getByRole("link", { name: "CỬA HÀNG" })).toHaveAttribute("href", "/cua-hang");
    await expect(nav.getByRole("link", { name: "NGHỆ SĨ" })).toHaveAttribute("href", "/nghe-si");
    await expect(nav.getByRole("link", { name: "TÌM KIẾM" })).toHaveCount(0);
    await expect(nav.getByRole("link", { name: /GIỎ \(0\)/ })).toHaveAttribute("href", "/gio-hang");
  });

  test("trang không tồn tại hiện thông báo tiếng Việt", async ({ page }) => {
    await page.goto("/khong-ton-tai");
    await expect(page.getByText("Không tìm thấy trang")).toBeVisible();
    await expect(page.getByRole("link", { name: "Về cửa hàng" })).toHaveAttribute("href", "/cua-hang");
  });

  test("robots.txt chặn toàn bộ", async ({ request }) => {
    const res = await request.get("/robots.txt");
    expect(res.ok()).toBeTruthy();
    expect(await res.text()).toContain("Disallow: /");
  });

  test("header X-Robots-Tag noindex", async ({ request }) => {
    const res = await request.get("/");
    expect(res.headers()["x-robots-tag"]).toBe("noindex, nofollow");
  });
});
