import { test, expect } from "./fixtures";

const SLUGS = [
  "link-hoang-thuy-linh",
  "bao-tang-cua-nuoi-tiec",
  "dua-nhau-di-tron-chill",
  "tinh-nho-khanh-ly",
  "ngay-xua-hoang-thi-thai-thanh",
  "1989-taylor-swift",
  "21-adele",
  "bad-habits-ed-sheeran",
];

test.describe("ngăn kéo giỏ ở trang chủ (Lenis)", () => {
  test.use({ viewport: { width: 1280, height: 600 } });

  test("lăn chuột trên ngăn kéo cuộn danh sách, không cuộn cảnh phía sau", async ({ page }) => {
    await page.addInitScript((slugs) => {
      localStorage.setItem(
        "matb-cart",
        JSON.stringify({ state: { items: slugs.map((slug) => ({ slug, qty: 1 })) }, version: 0 }),
      );
    }, SLUGS);
    await page.goto("/");
    await expect(page.getByRole("link", { name: /^GIỎ \(8\)/ })).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 300));
    await page.waitForTimeout(600);
    const y0 = await page.evaluate(() => window.scrollY);
    expect(y0).toBeGreaterThan(100);

    await page.getByRole("link", { name: /^GIỎ \(8\)/ }).click();
    const drawer = page.getByRole("dialog", { name: "Giỏ hàng" });
    await expect(drawer).toBeVisible();
    const list = drawer.locator("ul");
    expect(await list.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe("hidden");

    const box = (await drawer.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, 600);
    await expect.poll(() => list.evaluate((el) => el.scrollTop), { timeout: 5000 }).toBeGreaterThan(50);
    // lăn trên lớp nền mờ cũng không cuộn cảnh phía sau
    await page.mouse.move(100, 300);
    await page.mouse.wheel(0, 600);
    await page.waitForTimeout(800);
    expect(await page.evaluate(() => window.scrollY)).toBe(y0);

    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.style.overflow)).not.toBe("hidden");
  });

  test("bấm − ở số lượng 1 xóa dòng và focus vẫn nằm trong ngăn kéo", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        "matb-cart",
        JSON.stringify({
          state: { items: [{ slug: "link-hoang-thuy-linh", qty: 1 }, { slug: "21-adele", qty: 1 }] },
          version: 0,
        }),
      );
    });
    await page.goto("/cua-hang");
    await page.getByRole("link", { name: /^GIỎ \(2\)/ }).click();
    const drawer = page.getByRole("dialog", { name: "Giỏ hàng" });
    await expect(drawer).toBeVisible();
    await drawer.getByRole("button", { name: /^Giảm số lượng/ }).first().click();
    await expect(drawer.getByTestId("cart-line")).toHaveCount(1);
    await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))).toBe(true);
  });
});
