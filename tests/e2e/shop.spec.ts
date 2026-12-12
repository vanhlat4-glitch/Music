import { test, expect } from "./fixtures";

const cards = (page: import("@playwright/test").Page) => page.locator('[data-testid="album-card"]');

test.describe("trang cửa hàng", () => {
  test("hiện đủ 24 thẻ và số kết quả", async ({ page }) => {
    await page.goto("/cua-hang");
    await expect(cards(page)).toHaveCount(24);
    await expect(page.getByText("24 đĩa")).toBeVisible();
  });

  test("lọc thể loại Jazz còn 3 thẻ và URL có the-loai=jazz", async ({ page }) => {
    await page.goto("/cua-hang");
    await page.getByRole("checkbox", { name: "Jazz" }).check();
    await expect(cards(page)).toHaveCount(3);
    await expect(page).toHaveURL(/the-loai=jazz/);
  });

  test("URL đã lọc không bao giờ hiện danh sách mặc định (không nhấp nháy / CLS)", async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __maxVisible: number; __counts: string[] };
      w.__maxVisible = 0;
      w.__counts = [];
      const sample = () => {
        const visible = [...document.querySelectorAll('[data-testid="album-card"]')].filter(
          (c) => getComputedStyle(c).visibility !== "hidden",
        ).length;
        if (visible > w.__maxVisible) w.__maxVisible = visible;
        const m = document.body?.innerText.match(/(\d+) đĩa/); // innerText bỏ qua phần tử visibility:hidden
        if (m && !w.__counts.includes(m[1])) w.__counts.push(m[1]);
      };
      new MutationObserver(sample).observe(document, { childList: true, subtree: true, attributes: true });
      const loop = () => {
        sample();
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    });
    await page.goto("/cua-hang?the-loai=jazz", { waitUntil: "commit" });
    await expect(cards(page)).toHaveCount(3);
    await expect(page.getByText("3 đĩa")).toBeVisible();
    await page.waitForTimeout(500);
    const seen = await page.evaluate(() => {
      const w = window as unknown as { __maxVisible: number; __counts: string[] };
      return { __maxVisible: w.__maxVisible, __counts: w.__counts };
    });
    expect(seen.__maxVisible).toBeLessThanOrEqual(3);
    expect(seen.__counts).not.toContain("24");
  });

  test("failsafe: chặn JS vẫn hiện cửa hàng cho URL có query trong ~4s", async ({ page }) => {
    await page.route("**/_next/static/chunks/**", (r) => (r.request().url().includes(".js") ? r.abort() : r.continue()));
    await page.goto("/cua-hang?the-loai=jazz", { waitUntil: "commit" });
    await expect(page.locator("[data-shop-root]")).toBeVisible({ timeout: 4000 });
    await expect(cards(page).first()).toBeVisible();
  });

  test("tham số không liên quan (utm_*) không ẩn cửa hàng", async ({ page }) => {
    await page.goto("/cua-hang?utm_source=x", { waitUntil: "commit" });
    await expect(page.locator("html[data-shop-q]")).toHaveCount(0);
    await expect(cards(page)).toHaveCount(24);
  });

  test("?focus=search vẫn focus ô tìm kiếm khi tải thẳng", async ({ page }) => {
    await page.goto("/cua-hang?focus=search");
    await expect(page.getByRole("searchbox", { name: "Tìm kiếm" })).toBeFocused();
    await expect(cards(page)).toHaveCount(24);
  });

  test("tìm không dấu 'hoang thuy linh' ra album của Hoàng Thùy Linh", async ({ page }) => {
    await page.goto("/cua-hang");
    await page.getByRole("searchbox", { name: "Tìm kiếm" }).fill("hoang thuy linh");
    await expect(cards(page)).toHaveCount(1);
    await expect(cards(page).first()).toContainText("Hoàng Thùy Linh");
    await expect(page).toHaveURL(/q=hoang/);
  });

  test("không có kết quả thì hiện thông báo và nút Xóa bộ lọc", async ({ page }) => {
    await page.goto("/cua-hang");
    await page.getByRole("searchbox", { name: "Tìm kiếm" }).fill("zzzz");
    await expect(page.getByText("Không tìm thấy đĩa phù hợp")).toBeVisible();
    await page.getByRole("button", { name: "Xóa bộ lọc" }).first().click();
    await expect(cards(page)).toHaveCount(24);
  });

  test("tải lại trang giữ nguyên bộ lọc", async ({ page }) => {
    await page.goto("/cua-hang");
    await page.getByRole("checkbox", { name: "Jazz" }).check();
    await expect(page).toHaveURL(/the-loai=jazz/);
    await page.reload();
    await expect(cards(page)).toHaveCount(3);
    await expect(page.getByRole("checkbox", { name: "Jazz" })).toBeChecked();
  });

  test("tham số URL không hợp lệ bị bỏ qua", async ({ page }) => {
    await page.goto("/cua-hang?the-loai=xyz&gia=abc&sap-xep=bậy&khu-vuc=moon");
    await expect(cards(page)).toHaveCount(24);
  });

  test("sắp xếp theo giá tăng dần", async ({ page }) => {
    await page.goto("/cua-hang?sap-xep=price-asc");
    await expect(page.getByLabel("Sắp xếp")).toHaveValue("price-asc");
    await expect(cards(page).first()).toContainText("490.000 ₫");
  });

  test("bấm thẻ sang /dia/<slug>", async ({ page }) => {
    await page.goto("/cua-hang");
    const first = cards(page).first();
    const href = await first.getByRole("link").first().getAttribute("href");
    expect(href).toMatch(/^\/dia\/.+/);
    await first.getByRole("link").first().click();
    await expect(page).toHaveURL(/\/dia\/.+/);
  });

  test("tim yêu thích và thêm nhanh không điều hướng", async ({ page }) => {
    await page.goto("/cua-hang");
    const first = cards(page).first();
    const heart = first.getByRole("button", { name: /^Yêu thích / });
    await heart.click();
    await expect(first.getByRole("button", { name: /^Yêu thích /, pressed: true })).toHaveAttribute("aria-pressed", "true");
    await first.getByRole("button", { name: "Thêm vào giỏ" }).click();
    await expect(page).toHaveURL(/\/cua-hang/);
    await expect(page.getByRole("link", { name: /GIỎ \(1\)/ })).toBeVisible();
  });

  test("bấm CỬA HÀNG trên header khi đang lọc thì xóa bộ lọc", async ({ page }) => {
    await page.goto("/cua-hang?the-loai=jazz");
    await expect(cards(page)).toHaveCount(3);
    await page.getByRole("navigation", { name: "Menu chính" }).getByRole("link", { name: "CỬA HÀNG" }).click();
    await expect(page).toHaveURL(/\/cua-hang$/);
    await expect(cards(page)).toHaveCount(24);
    await expect(page.getByRole("checkbox", { name: "Jazz" })).not.toBeChecked();
  });

  test("mobile: ngăn bộ lọc focus vào trong, Esc đóng và trả focus", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/cua-hang");
    const trigger = page.getByRole("button", { name: "Bộ lọc", exact: true });
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Bộ lọc" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Đóng bộ lọc" })).toBeFocused();
    await page.keyboard.press("Tab");
    expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("khoảng giá tùy chỉnh vẫn áp dụng và có thể xóa", async ({ page }) => {
    await page.goto("/cua-hang?gia=0-500000");
    await expect(cards(page)).toHaveCount(1);
    await page.getByRole("button", { name: /Khoảng giá tùy chỉnh/ }).click();
    await expect(cards(page)).toHaveCount(24);
  });
});
