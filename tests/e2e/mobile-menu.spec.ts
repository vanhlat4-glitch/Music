import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";

const openBtn = (page: Page) => page.getByRole("button", { name: "Mở menu" });
const closeBtn = (page: Page) => page.getByRole("button", { name: "Đóng menu" });
const sheet = (page: Page) => page.locator("#mobile-menu");

test.describe("menu di động (390x844)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("thanh đầu trang một dòng: logo, GIỎ (n), nút menu; menu chính ẩn", async ({ page }) => {
    await page.goto("/cua-hang");
    await expect(page.locator("[data-site-logo]")).toBeVisible();
    await expect(page.getByRole("link", { name: "GIỎ (0)" })).toBeVisible();
    await expect(openBtn(page)).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByRole("navigation", { name: "Menu chính" })).toBeHidden();
    const h = await page.locator("body > header").evaluate((el) => el.getBoundingClientRect().height);
    expect(h).toBeLessThan(90);
  });

  test("mở: link + tài khoản, focus vào link đầu, khóa cuộn; Esc đóng và trả focus về nút", async ({ page }) => {
    await page.goto("/cua-hang");
    await openBtn(page).click();
    await expect(sheet(page)).toBeVisible();
    await expect(closeBtn(page)).toHaveAttribute("aria-expanded", "true");
    await expect(closeBtn(page)).toHaveAttribute("aria-controls", "mobile-menu");
    const nav = sheet(page).getByRole("navigation", { name: "Menu di động" });
    await expect(nav.getByRole("link", { name: "CỬA HÀNG" })).toBeFocused();
    await expect(nav.getByRole("link", { name: "NGHỆ SĨ" })).toHaveAttribute("href", "/nghe-si");
    await expect(nav.getByRole("link", { name: "TÌM KIẾM" })).toHaveCount(0);
    await expect(nav.getByRole("link", { name: "ĐĂNG NHẬP" })).toHaveAttribute("href", "/dang-nhap");
    expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe("hidden");

    await page.keyboard.press("Escape");
    await expect(sheet(page)).toHaveCount(0);
    await expect(openBtn(page)).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe("");
  });

  test("dialog Menu: aria-modal, nội dung phía sau inert, Tab xoay vòng trong header (logo, GIỎ, nút menu, 3 liên kết)", async ({ page }) => {
    await page.goto("/cua-hang");
    await openBtn(page).focus();
    await page.keyboard.press("Enter");
    const dlg = page.getByRole("dialog", { name: "Menu" });
    await expect(dlg).toHaveAttribute("aria-modal", "true");
    await expect(dlg.getByRole("link", { name: "CỬA HÀNG" })).toBeFocused();
    expect(await page.evaluate(() => document.getElementById("main")?.hasAttribute("inert"))).toBe(true);
    expect(await page.evaluate(() => document.querySelector("body > footer")?.hasAttribute("inert"))).toBe(true);
    const seen = new Set<string>();
    for (let i = 0; i < 16; i++) {
      await page.keyboard.press("Tab");
      const where = await page.evaluate(() => {
        const a = document.activeElement as HTMLElement | null;
        if (!a || a === document.body) return "BODY";
        if (a.closest("#mobile-menu")) return `sheet:${a.textContent?.trim()}`;
        if (a.closest("header")) return `header:${a.getAttribute("aria-label") ?? a.textContent?.trim()}`;
        return "OUT";
      });
      expect(where).not.toBe("BODY");
      expect(where).not.toBe("OUT");
      seen.add(where);
    }
    expect([...seen].sort()).toEqual(
      ["header:Đóng menu", "header:GIỎ (0)", "header:MẶT B", "sheet:CỬA HÀNG", "sheet:NGHỆ SĨ", "sheet:ĐĂNG NHẬP"].sort(),
    );
    // Shift+Tab từ logo (điểm đầu) quay vòng về liên kết cuối.
    await page.locator("[data-site-logo]").focus();
    await page.keyboard.press("Shift+Tab");
    await expect(dlg.getByRole("link", { name: "ĐĂNG NHẬP" })).toBeFocused();
    await page.keyboard.press("Escape");
    expect(await page.evaluate(() => document.getElementById("main")?.hasAttribute("inert"))).toBe(false);
  });

  test("bấm liên kết: điều hướng và menu đóng", async ({ page }) => {
    await page.goto("/");
    await openBtn(page).click();
    await sheet(page).getByRole("link", { name: "NGHỆ SĨ" }).click();
    await expect(page).toHaveURL(/\/nghe-si$/);
    await expect(sheet(page)).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe("");
    await expect(page.getByRole("heading", { name: "NGHỆ SĨ", level: 1 })).toBeVisible();
  });

  test("đổi route (nút Back) khi menu đang mở thì menu đóng", async ({ page }) => {
    await page.goto("/gioi-thieu");
    await page.getByRole("contentinfo").getByRole("link", { name: "Cửa hàng" }).click();
    await expect(page).toHaveURL(/\/cua-hang$/);
    await openBtn(page).click();
    await expect(sheet(page)).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/gioi-thieu$/);
    await expect(sheet(page)).toHaveCount(0);
  });

  test("giảm chuyển động: tấm menu không có hoạt ảnh", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/cua-hang");
    await openBtn(page).click();
    const name = await sheet(page).evaluate((el) => getComputedStyle(el).animationName);
    expect(name).toBe("none");
  });

  test("trang chủ: header cố định vẫn có menu, nút GIỎ và logo", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("[data-site-logo]")).toBeVisible();
    await expect(page.getByRole("link", { name: "GIỎ (0)" })).toBeVisible();
    await openBtn(page).click();
    await expect(sheet(page).getByRole("link", { name: "CỬA HÀNG" })).toBeVisible();
    await expect(closeBtn(page)).toBeVisible();
    await closeBtn(page).click();
    await expect(sheet(page)).toHaveCount(0);
    await expect(openBtn(page)).toBeFocused();
  });

  test("ngăn kéo giỏ: có hoạt ảnh trượt ra khi đóng, xong thì gỡ khỏi DOM", async ({ page }) => {
    await page.goto("/cua-hang");
    await page.getByRole("link", { name: "GIỎ (0)" }).click();
    const d = page.getByRole("dialog", { name: "Giỏ hàng" });
    await expect(d).toBeVisible();
    await page.evaluate(() => {
      const w = window as unknown as { __leaveAnim?: string };
      new MutationObserver(() => {
        const el = document.querySelector<HTMLElement>("#cart-drawer[data-leaving]");
        if (el && !w.__leaveAnim) w.__leaveAnim = getComputedStyle(el).animationName;
      }).observe(document.body, { subtree: true, attributes: true, childList: true });
    });
    await d.getByRole("button", { name: "Đóng giỏ hàng" }).click();
    await expect(d).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { __leaveAnim?: string }).__leaveAnim)).toBe("drawer-out");
    await expect(page.locator("#cart-drawer")).toHaveCount(0);
  });
});

test.describe("màn rộng (1280x800)", () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  test("menu chính đầy đủ một hàng, không có nút menu", async ({ page }) => {
    await page.goto("/cua-hang");
    await expect(openBtn(page)).toBeHidden();
    const nav = page.getByRole("navigation", { name: "Menu chính" });
    await expect(nav.getByRole("link", { name: "CỬA HÀNG" })).toBeVisible();
    const ys = await nav.locator("a").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
    expect(new Set(ys).size).toBe(1);
  });
});

test.describe("tablet (820x1180)", () => {
  test.use({ viewport: { width: 820, height: 1180 } });
  test("dùng menu di động, thanh đầu trang một dòng", async ({ page }) => {
    await page.goto("/cua-hang");
    await expect(openBtn(page)).toBeVisible();
    const h = await page.locator("body > header").evaluate((el) => el.getBoundingClientRect().height);
    expect(h).toBeLessThan(90);
  });
});
