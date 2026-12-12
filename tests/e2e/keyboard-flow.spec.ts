import { test, expect } from "./fixtures";
import type { Locator, Page } from "@playwright/test";

/** Luôn có phần tử đang focus (không rơi về <body>) sau mỗi thao tác bàn phím. */
async function focusNotLost(page: Page, where: string) {
  // poll: RouteFocus đưa focus về h1/main bằng setTimeout(0) sau khi điều hướng.
  await expect
    .poll(() => page.evaluate(() => !!document.activeElement && document.activeElement !== document.body), {
      message: `focus rơi về <body> sau: ${where}`,
      timeout: 3000,
    })
    .toBe(true);
}

/** Nhấn Tab (hoặc Shift+Tab) tới khi `target` được focus; mỗi bước đều kiểm tra focus không mất. */
async function tabTo(page: Page, target: Locator, label: string, back = false, max = 140) {
  for (let i = 0; i < max; i++) {
    if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return;
    await page.keyboard.press(back ? "Shift+Tab" : "Tab");
    await focusNotLost(page, `${label} (Tab ${i + 1})`);
  }
  throw new Error(`Không Tab tới được: ${label}`);
}

async function typeInto(page: Page, field: Locator, text: string) {
  await field.focus();
  await page.keyboard.type(text);
}

test.describe("luồng mua bằng bàn phím", () => {
  test("cửa hàng → đĩa → thêm giỏ → giỏ → thanh toán 3 bước → thành công", async ({ page }) => {
    await page.goto("/cua-hang");
    await expect(page.getByTestId("album-card")).toHaveCount(24);

    // Tab tới liên kết tới trang đĩa đầu tiên (tên đĩa trong thẻ).
    const firstAlbum = page.getByTestId("album-card").first().locator('a[href^="/dia/"]').last();
    await tabTo(page, firstAlbum, "liên kết đĩa đầu tiên");
    const href = await firstAlbum.getAttribute("href");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    await focusNotLost(page, "mở trang đĩa");

    // Thêm vào giỏ bằng Enter.
    const add = page.getByTestId("product-info").getByRole("button", { name: "Thêm vào giỏ" });
    await tabTo(page, add, "nút Thêm vào giỏ");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("link", { name: "GIỎ (1)" })).toBeVisible();
    await focusNotLost(page, "Thêm vào giỏ");

    // Mở ngăn kéo giỏ bằng bàn phím (Tab ngược về GIỎ), focus vào nút đóng.
    const cart = page.getByRole("link", { name: /^GIỎ \(1\)/ });
    await tabTo(page, cart, "liên kết GIỎ", true);
    await page.keyboard.press("Enter");
    const drawer = page.getByRole("dialog", { name: "Giỏ hàng" });
    await expect(drawer.getByRole("button", { name: "Đóng giỏ hàng" })).toBeFocused();

    // Tab tới Thanh toán trong ngăn kéo.
    const checkout = drawer.getByRole("link", { name: "Thanh toán" });
    await tabTo(page, checkout, "liên kết Thanh toán");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/thanh-toan/);
    await focusNotLost(page, "sang trang thanh toán");

    // Bước 1: thông tin giao hàng.
    await typeInto(page, page.getByLabel("Họ và tên"), "Nguyễn Văn A");
    await typeInto(page, page.getByLabel("Số điện thoại"), "0912345678");
    await page.getByLabel("Tỉnh / Thành phố").focus();
    await page.keyboard.press("H"); // gõ chữ đầu để chọn mục <select> ("Hà Nội" là mục đầu bắt đầu bằng H)
    await expect(page.getByLabel("Tỉnh / Thành phố")).toHaveValue("Hà Nội");
    await typeInto(page, page.getByLabel("Quận / Huyện"), "Ba Đình");
    await typeInto(page, page.getByLabel("Địa chỉ"), "1 Phố Huế");
    await tabTo(page, page.getByRole("button", { name: "Tiếp tục" }), "Tiếp tục (bước 1)");
    await page.keyboard.press("Enter");

    // Bước 2: vận chuyển.
    await expect(page.getByLabel(/Giao nhanh/)).toBeVisible();
    await focusNotLost(page, "sang bước 2");
    await tabTo(page, page.getByRole("button", { name: "Tiếp tục" }), "Tiếp tục (bước 2)");
    await page.keyboard.press("Enter");

    // Bước 3: thanh toán COD bằng phím cách, đặt hàng bằng Enter.
    const cod = page.getByLabel(/Thanh toán khi nhận hàng/);
    await expect(cod).toBeVisible();
    await focusNotLost(page, "sang bước 3");
    await cod.focus();
    await page.keyboard.press("Space");
    await expect(cod).toBeChecked();
    await tabTo(page, page.getByRole("button", { name: "Đặt hàng" }), "nút Đặt hàng");
    await page.keyboard.press("Enter");

    await expect(page).toHaveURL(/\/dat-hang-thanh-cong\?ma=MB-/);
    await expect(page.getByTestId("order-code")).toHaveText(/^MB-\d{6}-[A-Z0-9]{4}$/);
    await focusNotLost(page, "trang thành công");
  });

  test("focus bàn phím luôn có vòng vàng/kem dày >= 2px (12 điểm dừng đầu của /cua-hang)", async ({ page }) => {
    await page.goto("/cua-hang");
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      // poll: màu viền có thể đang chuyển (transition-colors) ngay sau khi focus.
      await expect
        .poll(
          async () => {
            const ring = await page.evaluate(() => {
              const el = document.activeElement as HTMLElement | null;
              if (!el || el === document.body) return "BODY";
              const cs = getComputedStyle(el);
              return `${cs.outlineStyle} ${parseFloat(cs.outlineWidth) >= 2 ? "thick" : "thin"} ${cs.outlineColor}`;
            });
            return ring;
          },
          { message: `Tab ${i + 1}: vòng focus`, timeout: 3000 },
        )
        .toMatch(/^solid thick rgb\((255, 207, 134|243, 230, 207)\)$/); // vàng #ffcf86 hoặc kem #f3e6cf
    }
  });
});
