import { test, expect } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { placeCodOrder, seedCart } from "./helpers";

/**
 * axe (WCAG 2 A + AA): không được có vi phạm mức serious/critical trên các trang chính, desktop và mobile.
 * Không tắt rule toàn cục. Loại trừ có chủ đích (chỉ trên trang chủ):
 *  - `[data-testid="stage"]`: sân khấu cố định aria-hidden gồm ảnh nền + canvas WebGL trang trí (không có nội dung để kiểm).
 * Màu chữ đè lên ảnh/gradient mà axe không tính được sẽ ở "incomplete" (không phải vi phạm) và được kiểm bằng mắt qua ảnh chụp.
 */
const EXCLUDE_STAGE = '[data-testid="stage"]';

async function audit(page: Page, where: string, exclude: string[] = []) {
  let b = new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]);
  for (const sel of exclude) b = b.exclude(sel);
  const { violations } = await b.analyze();
  const bad = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  const msg = bad
    .map((v) => `${v.id} (${v.impact}): ${v.help}\n` + v.nodes.slice(0, 4).map((n) => `   ${n.target.join(" ")} :: ${n.failureSummary?.split("\n").slice(0, 3).join(" | ")}`).join("\n"))
    .join("\n");
  expect.soft(bad.length, `${where}\n${msg}`).toBe(0);
}

const PAGES: { url: string; exclude?: string[] }[] = [
  { url: "/", exclude: [EXCLUDE_STAGE] },
  { url: "/cua-hang" },
  { url: "/dia/link-hoang-thuy-linh" },
  { url: "/gio-hang" },
  { url: "/thanh-toan" },
  { url: "/nghe-si" },
  { url: "/nghe-si/hoang-thuy-linh" },
  { url: "/yeu-thich" },
  { url: "/dang-nhap" },
  { url: "/tai-khoan" },
  { url: "/gioi-thieu" },
  { url: "/khong-ton-tai" },
];

for (const vp of [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
]) {
  test.describe(`axe ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test("các trang chính", async ({ page }) => {
      test.setTimeout(120_000);
      await seedCart(page);
      for (const p of PAGES) {
        await page.goto(p.url);
        await page.waitForLoadState("load");
        await page.waitForTimeout(400);
        await audit(page, `${vp.name} ${p.url}`, p.exclude);
      }
    });

    test("thanh toán các bước, thành công, ngăn kéo giỏ và menu", async ({ page }) => {
      test.setTimeout(120_000);
      await seedCart(page);
      await placeCodOrder(page, async (step) => audit(page, `${vp.name} thanh toán ${step}`));
      await seedCart(page);
      await page.goto("/cua-hang");
      await page.getByRole("link", { name: /^GIỎ \(/ }).click();
      await expect(page.getByRole("dialog", { name: "Giỏ hàng" })).toBeVisible();
      await audit(page, `${vp.name} ngăn kéo giỏ`);
      if (vp.name === "mobile") {
        await page.keyboard.press("Escape");
        await page.getByRole("button", { name: "Mở menu" }).click();
        await expect(page.locator("#mobile-menu")).toBeVisible();
        await audit(page, "mobile menu mở");
      }
    });
  });
}
