import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";
import { placeCodOrder, seedCart } from "./helpers";

const noOverflow = async (page: Page, where: string) => {
  const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  expect(m.sw, `${where}: scrollWidth ${m.sw} > innerWidth ${m.iw}`).toBeLessThanOrEqual(m.iw);
};

const STATIC_PAGES = [
  "/",
  "/cua-hang",
  "/dia/link-hoang-thuy-linh",
  "/gio-hang",
  "/nghe-si",
  "/nghe-si/hoang-thuy-linh",
  "/yeu-thich",
  "/dang-nhap",
  "/tai-khoan",
  "/gioi-thieu",
  "/khong-ton-tai",
];

for (const vp of [
  { width: 375, height: 812 },
  { width: 768, height: 1024 },
]) {
  test.describe(`không tràn ngang ${vp.width}x${vp.height}`, () => {
    test.use({ viewport: vp });

    test("mọi trang (giỏ có hàng)", async ({ page }) => {
      await seedCart(page);
      for (const url of STATIC_PAGES) {
        await page.goto(url);
        await page.waitForLoadState("load");
        await noOverflow(page, url);
      }
    });

    test("trang giỏ rỗng và thanh toán từng bước + thành công", async ({ page }) => {
      await page.goto("/gio-hang");
      await expect(page.getByText("Giỏ hàng đang trống")).toBeVisible();
      await noOverflow(page, "/gio-hang (rỗng)");
      await seedCart(page);
      await placeCodOrder(page, async (step) => noOverflow(page, `/thanh-toan ${step}`));
    });

    test("ngăn kéo giỏ hàng mở không làm tràn ngang", async ({ page }) => {
      await seedCart(page);
      await page.goto("/cua-hang");
      await page.getByRole("link", { name: /^GIỎ \(2\)/ }).click();
      await expect(page.getByRole("dialog", { name: "Giỏ hàng" })).toBeVisible();
      await noOverflow(page, "drawer");
    });
  });
}
