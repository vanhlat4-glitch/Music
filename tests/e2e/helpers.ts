import { expect, type Page } from "@playwright/test";

/** Đặt sẵn giỏ hàng vào localStorage (định dạng persist của zustand) rồi quay về trang đích. */
export async function seedCart(page: Page, items: { slug: string; qty: number }[] = [{ slug: "link-hoang-thuy-linh", qty: 2 }]) {
  await page.goto("/gioi-thieu");
  await page.evaluate((it) => {
    localStorage.setItem("matb-cart", JSON.stringify({ state: { items: it }, version: 0 }));
  }, items);
}

export async function fillCustomerFields(page: Page) {
  await page.getByLabel("Họ và tên").fill("Nguyễn Văn A");
  await page.getByLabel("Số điện thoại").fill("0912345678");
  await page.getByLabel("Tỉnh / Thành phố").selectOption("Hà Nội");
  await page.getByLabel("Quận / Huyện").fill("Ba Đình");
  await page.getByLabel("Địa chỉ").fill("1 Phố Huế");
}

/** Đi hết 3 bước thanh toán COD, trả về mã đơn. Gọi `onStep(tên)` ở mỗi bước để kiểm tra thêm. */
export async function placeCodOrder(page: Page, onStep?: (step: string) => Promise<void>): Promise<string> {
  await page.goto("/thanh-toan");
  await onStep?.("thong-tin");
  await fillCustomerFields(page);
  await page.getByRole("button", { name: "Tiếp tục" }).click();
  await expect(page.getByLabel(/Giao nhanh/)).toBeVisible();
  await onStep?.("van-chuyen");
  await page.getByRole("button", { name: "Tiếp tục" }).click();
  await page.getByLabel(/Thanh toán khi nhận hàng/).check();
  await onStep?.("thanh-toan");
  await page.getByRole("button", { name: "Đặt hàng" }).click();
  await expect(page).toHaveURL(/\/dat-hang-thanh-cong\?ma=MB-/);
  await expect(page.getByTestId("order-code")).toBeVisible();
  await onStep?.("thanh-cong");
  return (await page.getByTestId("order-code").innerText()).trim();
}
