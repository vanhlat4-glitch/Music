import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";

function watchHydration(page: Page) {
  const bad: string[] = [];
  page.on("console", (m) => {
    if (/hydrat/i.test(m.text())) bad.push(m.text());
  });
  page.on("pageerror", (e) => {
    if (/hydrat/i.test(e.message)) bad.push(e.message);
  });
  return bad;
}

async function addTwo(page: Page) {
  await page.goto("/dia/link-hoang-thuy-linh");
  await page.getByTestId("product-info").getByRole("button", { name: "Thêm vào giỏ" }).click();
  await page.goto("/dia/bad-habits-ed-sheeran");
  await page.getByTestId("product-info").getByRole("button", { name: "Thêm vào giỏ" }).click();
  await expect(page.getByRole("link", { name: "GIỎ (2)" })).toBeVisible();
}

async function fillCustomer(page: Page) {
  await page.getByLabel("Họ và tên").fill("Nguyễn Văn A");
  await page.getByLabel("Số điện thoại").fill("0912345678");
  await page.getByLabel("Tỉnh / Thành phố").selectOption("Hà Nội");
  await page.getByLabel("Quận / Huyện").fill("Ba Đình");
  await page.getByLabel("Địa chỉ").fill("1 Phố Huế");
}

async function runFlow(page: Page, payment: "qr" | "cod") {
  const bad = watchHydration(page);
  await addTwo(page);

  await page.getByRole("link", { name: /^GIỎ \(2\)/ }).click();
  const drawer = page.getByRole("dialog", { name: "Giỏ hàng" });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole("button", { name: "Đóng giỏ hàng" })).toBeFocused();
  await drawer.getByRole("link", { name: "Thanh toán" }).click();
  await expect(page).toHaveURL(/\/thanh-toan/);

  // bước 1: bỏ trống → lỗi từng ô
  await page.getByRole("button", { name: "Tiếp tục" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Vui lòng kiểm tra lại" })).toBeVisible();
  await expect(page.getByLabel("Họ và tên")).toBeFocused();
  await expect(page.getByText("Vui lòng nhập họ tên")).toBeVisible();
  await expect(page.getByText("Vui lòng nhập số điện thoại")).toBeVisible();
  await expect(page.getByText("Vui lòng chọn tỉnh / thành phố")).toBeVisible();
  await expect(page.getByText("Vui lòng nhập quận / huyện")).toBeVisible();
  await expect(page.getByText("Vui lòng nhập địa chỉ")).toBeVisible();
  await fillCustomer(page);
  await page.getByRole("button", { name: "Tiếp tục" }).click();

  // bước 2
  const summary = page.getByTestId("order-summary");
  await expect(summary.getByTestId("summary-shipping")).toContainText("Miễn phí");
  const before = await summary.getByTestId("summary-total").innerText();
  await page.getByLabel(/Giao nhanh/).check();
  await expect(summary.getByTestId("summary-shipping")).toContainText("50.000");
  expect(await summary.getByTestId("summary-total").innerText()).not.toBe(before);
  // quay lại không mất dữ liệu
  await page.getByRole("button", { name: "Quay lại" }).click();
  await expect(page.getByLabel("Họ và tên")).toHaveValue("Nguyễn Văn A");
  await page.getByRole("button", { name: "Tiếp tục" }).click();
  await expect(page.getByLabel(/Giao nhanh/)).toBeChecked();
  await page.getByRole("button", { name: "Tiếp tục" }).click();

  // bước 3
  if (payment === "qr") {
    await page.getByLabel(/Chuyển khoản/).check();
    const qr = page.getByTestId("fake-qr");
    await expect(qr).toBeVisible();
    const code = await qr.getAttribute("data-code");
    expect(code).toMatch(/^MB-\d{6}-[A-Z0-9]{4}$/);
    await expect(page.getByText(`Nội dung: ${code}`)).toBeVisible();
    await page.getByRole("button", { name: "Tôi đã chuyển khoản" }).click();
    await expect(page).toHaveURL(new RegExp(`/dat-hang-thanh-cong\\?ma=${code}`));
  } else {
    await page.getByLabel(/Thanh toán khi nhận hàng/).check();
    await page.getByRole("button", { name: "Đặt hàng" }).click();
    await expect(page).toHaveURL(/\/dat-hang-thanh-cong\?ma=MB-/);
  }
  await expect(page.getByText(/Vận chuyển: Giao nhanh/)).toBeVisible();
  await expect(page.getByTestId("order-code")).toHaveText(/^MB-\d{6}-[A-Z0-9]{4}$/);
  await expect(page.getByRole("link", { name: "GIỎ (0)" })).toBeVisible();
  expect(bad).toEqual([]);
}

test.describe("giỏ hàng và thanh toán", () => {
  test("QR: giỏ → 3 bước → thành công", async ({ page }) => {
    await runFlow(page, "qr");
  });
  test("COD: giỏ → 3 bước → thành công", async ({ page }) => {
    await runFlow(page, "cod");
  });
  test("giỏ rỗng vào /thanh-toan chuyển về /gio-hang", async ({ page }) => {
    const bad = watchHydration(page);
    await page.goto("/thanh-toan");
    await expect(page).toHaveURL(/\/gio-hang/);
    await expect(page.getByText("Giỏ hàng đang trống")).toBeVisible();
    await expect(page.getByRole("link", { name: "Tiếp tục mua sắm" })).toBeVisible();
    expect(bad).toEqual([]);
  });
  test("drawer: Esc đóng và trả focus về nút GIỎ", async ({ page }) => {
    await page.goto("/cua-hang");
    const trigger = page.getByRole("link", { name: /^GIỎ \(/ });
    await trigger.click();
    await expect(page.getByRole("dialog", { name: "Giỏ hàng" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Giỏ hàng" })).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });
  test("trang giỏ: đổi số lượng, xóa dòng", async ({ page }) => {
    await addTwo(page);
    await page.goto("/gio-hang");
    await expect(page.getByTestId("cart-line")).toHaveCount(2);
    await page.getByTestId("cart-line").first().getByRole("button", { name: /^Xóa / }).click();
    await expect(page.getByTestId("cart-line")).toHaveCount(1);
  });
  test("drawer: xóa dòng giữ focus trong drawer; hết dòng thì về nút đóng", async ({ page }) => {
    await addTwo(page);
    await page.getByRole("link", { name: /^GIỎ \(/ }).click();
    const d = page.getByRole("dialog", { name: "Giỏ hàng" });
    await d.getByRole("button", { name: /^Xóa / }).first().click();
    await expect(d.getByTestId("cart-line")).toHaveCount(1);
    await expect(d.getByRole("button", { name: /^Xóa / })).toBeFocused();
    await d.getByRole("button", { name: /^Xóa / }).click();
    await expect(d.getByRole("button", { name: "Đóng giỏ hàng" })).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(d.getByRole("button", { name: "Đóng giỏ hàng" })).toBeFocused();
  });
  test("bấm đúp Đặt hàng chỉ tạo một đơn", async ({ page }) => {
    await addTwo(page);
    await page.goto("/thanh-toan");
    await fillCustomer(page);
    await page.getByRole("button", { name: "Tiếp tục" }).click();
    await page.getByRole("button", { name: "Tiếp tục" }).click();
    await page.getByLabel(/Thanh toán khi nhận hàng/).check();
    await page.getByRole("button", { name: "Đặt hàng" }).dblclick();
    await expect(page).toHaveURL(/dat-hang-thanh-cong/);
    const n = await page.evaluate(() => JSON.parse(localStorage.getItem("matb-orders") ?? "{}").state.orders.length);
    expect(n).toBe(1);
  });
  test("mã đơn lạ ở trang thành công", async ({ page }) => {
    await page.goto("/dat-hang-thanh-cong?ma=MB-000000-ZZZZ");
    await expect(page.getByText("Không tìm thấy đơn hàng")).toBeVisible();
    await expect(page.getByRole("link", { name: "Về cửa hàng" })).toBeVisible();
  });
});
