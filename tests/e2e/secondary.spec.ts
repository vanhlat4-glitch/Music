import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";

const NAME = "Trần Thu Hà";
const EMAIL = "thu.ha@example.com";
const PASS = "matkhau123";

const nav = (page: Page) => page.getByRole("navigation", { name: "Menu chính" });

async function register(page: Page) {
  await page.goto("/dang-nhap");
  await page.getByRole("tab", { name: "Đăng ký" }).click();
  const panel = page.getByRole("tabpanel", { name: "Đăng ký" });
  await panel.getByLabel("Họ và tên").fill(NAME);
  await panel.getByLabel("Email").fill(EMAIL);
  await panel.getByLabel(/^Mật khẩu/).fill(PASS);
  await panel.getByRole("button", { name: "Tạo tài khoản" }).click();
  await expect(page).toHaveURL(/\/tai-khoan$/);
}

async function placeOrder(page: Page): Promise<string> {
  await page.goto("/dia/link-hoang-thuy-linh");
  await page.getByTestId("product-info").getByRole("button", { name: "Thêm vào giỏ" }).click();
  await expect(nav(page).getByRole("link", { name: "GIỎ (1)" })).toBeVisible();
  await page.goto("/thanh-toan");
  await page.getByLabel("Họ và tên").fill("Nguyễn Văn A");
  await page.getByLabel("Số điện thoại").fill("0912345678");
  await page.getByLabel("Tỉnh / Thành phố").selectOption("Hà Nội");
  await page.getByLabel("Quận / Huyện").fill("Ba Đình");
  await page.getByLabel("Địa chỉ").fill("1 Phố Huế");
  await page.getByRole("button", { name: "Tiếp tục" }).click();
  await page.getByRole("button", { name: "Tiếp tục" }).click();
  await page.getByLabel(/Thanh toán khi nhận hàng/).check();
  await page.getByRole("button", { name: "Đặt hàng" }).click();
  await expect(page).toHaveURL(/\/dat-hang-thanh-cong\?ma=MB-/);
  return (await page.getByTestId("order-code").innerText()).trim();
}

test.describe("trang phụ", () => {
  test("đăng ký rồi đăng nhập lại: Header hiện tên", async ({ page }) => {
    await page.goto("/");
    await expect(nav(page).getByRole("link", { name: "ĐĂNG NHẬP" })).toBeVisible();
    await register(page);
    await expect(nav(page).getByRole("link", { name: new RegExp(`Tài khoản: ${NAME}`) })).toHaveAttribute("href", "/tai-khoan");
    await expect(page.getByTestId("account-name")).toHaveText(NAME);

    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await expect(page).toHaveURL(/\/dang-nhap$/);
    await expect(nav(page).getByRole("link", { name: "ĐĂNG NHẬP" })).toBeVisible();

    const panel = page.getByRole("tabpanel", { name: "Đăng nhập" });
    await panel.getByLabel("Email").fill(EMAIL);
    await panel.getByLabel("Mật khẩu").fill("sai-mat-khau");
    await panel.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(panel.getByRole("alert").filter({ hasText: "Email hoặc mật khẩu không đúng" })).toBeVisible();
    await panel.getByLabel("Mật khẩu").fill(PASS);
    await panel.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page).toHaveURL(/\/tai-khoan$/);
    await expect(nav(page).getByRole("link", { name: new RegExp(`Tài khoản: ${NAME}`) })).toBeVisible();
  });

  test("form đăng ký: lỗi từng ô, focus ô lỗi đầu, email trùng", async ({ page }) => {
    await page.goto("/dang-nhap");
    const tab = page.getByRole("tab", { name: "Đăng nhập" });
    await tab.focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("tab", { name: "Đăng ký" })).toBeFocused();
    await expect(page.getByRole("tab", { name: "Đăng ký" })).toHaveAttribute("aria-selected", "true");

    const panel = page.getByRole("tabpanel", { name: "Đăng ký" });
    await panel.getByRole("button", { name: "Tạo tài khoản" }).click();
    await expect(panel.getByRole("alert")).toContainText("Vui lòng kiểm tra lại");
    await expect(panel.getByLabel("Họ và tên")).toBeFocused();
    await expect(panel.getByLabel("Họ và tên")).toHaveAttribute("aria-invalid", "true");
    await expect(panel.getByText("Vui lòng nhập họ tên")).toBeVisible();
    await expect(panel.getByText("Vui lòng nhập email")).toBeVisible();
    await expect(panel.getByText("Vui lòng nhập mật khẩu")).toBeVisible();

    await panel.getByLabel("Họ và tên").fill(NAME);
    await panel.getByLabel("Email").fill("khong-hop-le");
    await panel.getByLabel(/^Mật khẩu/).fill("123");
    await panel.getByRole("button", { name: "Tạo tài khoản" }).click();
    await expect(panel.getByLabel("Email")).toBeFocused();
    await expect(panel.getByText(/Email không hợp lệ/)).toBeVisible();
    await expect(panel.getByText(/ít nhất 6 ký tự/).last()).toBeVisible();
  });

  test("email đã đăng ký và ?next= ngoài site bị bỏ qua", async ({ page }) => {
    await register(page);
    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await page.goto("/dang-nhap?tab=dang-ky&next=//evil.example");
    const panel = page.getByRole("tabpanel", { name: "Đăng ký" });
    await panel.getByLabel("Họ và tên").fill("Người khác");
    await panel.getByLabel("Email").fill(EMAIL);
    await panel.getByLabel(/^Mật khẩu/).fill(PASS);
    await panel.getByRole("button", { name: "Tạo tài khoản" }).click();
    await expect(panel.getByText("Email đã được đăng ký")).toBeVisible();
    await expect(panel.getByLabel("Email")).toBeFocused();
    await panel.getByLabel("Email").fill("khac@example.com");
    await panel.getByRole("button", { name: "Tạo tài khoản" }).click();
    await expect(page).toHaveURL(/\/tai-khoan$/);
  });

  test("?next= nội bộ được tôn trọng sau đăng nhập", async ({ page }) => {
    await register(page);
    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await page.goto("/dang-nhap?next=/yeu-thich");
    const panel = page.getByRole("tabpanel", { name: "Đăng nhập" });
    await panel.getByLabel("Email").fill(EMAIL);
    await panel.getByLabel("Mật khẩu").fill(PASS);
    await panel.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page).toHaveURL(/\/yeu-thich$/);
  });

  test("đặt một đơn thì /tai-khoan có mã đơn, trạng thái, tổng", async ({ page }) => {
    await register(page);
    const code = await placeOrder(page);
    await page.goto("/tai-khoan");
    const row = page.getByTestId("order-row").filter({ hasText: code });
    await expect(row).toBeVisible();
    await expect(row).toContainText("Đang xử lý");
    await expect(row).toContainText("₫");
  });

  test("/tai-khoan khi chưa đăng nhập chuyển về /dang-nhap", async ({ page }) => {
    await page.goto("/tai-khoan");
    await expect(page).toHaveURL(/\/dang-nhap$/);
    await expect(page.getByTestId("account-name")).toHaveCount(0);
  });

  test("thả tim một đĩa thì /yeu-thich có đĩa đó; rỗng có link về cửa hàng", async ({ page }) => {
    await page.goto("/yeu-thich");
    await expect(page.getByText("Chưa có đĩa yêu thích")).toBeVisible();
    await expect(page.getByRole("link", { name: "Khám phá cửa hàng" })).toHaveAttribute("href", "/cua-hang");

    await page.goto("/cua-hang");
    const card = page.getByTestId("album-card").first();
    const title = (await card.getByRole("heading").innerText()).trim();
    await expect(async () => {
      await card.getByRole("button", { name: /^Yêu thích / }).click();
      await expect(card.getByRole("button", { name: /^Yêu thích /, pressed: true })).toHaveAttribute("aria-pressed", "true", { timeout: 1000 });
    }).toPass();
    await page.goto("/yeu-thich");
    const wished = page.getByTestId("album-card");
    await expect(wished).toHaveCount(1);
    await expect(wished.first()).toContainText(title);
  });

  test("nghệ sĩ: lưới, trang chi tiết có đĩa, slug lạ là 404", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    await page.goto("/nghe-si");
    await expect(page.getByRole("heading", { level: 1, name: "NGHỆ SĨ" })).toBeVisible();
    await page.getByRole("link", { name: /Hoàng Thùy Linh/ }).first().click();
    await expect(page).toHaveURL(/\/nghe-si\/hoang-thuy-linh$/);
    await expect(page.getByRole("heading", { level: 1, name: "Hoàng Thùy Linh" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toContainText("Nghệ sĩ");
    expect(await page.getByTestId("album-card").count()).toBeGreaterThan(0);
    await page.goto("/nghe-si/khong-co-nghe-si-nay");
    await expect(page.getByText("Không tìm thấy trang")).toBeVisible();
    expect(errors.filter((e) => !/404/.test(e))).toEqual([]);
  });

  test("giới thiệu có đủ 4 neo (R11) và link chính sách ở footer dẫn đúng mục", async ({ page }) => {
    await page.goto("/gioi-thieu");
    for (const id of ["doi-tra", "van-chuyen", "bao-mat", "lien-he"]) {
      await expect(page.locator(`section#${id}`)).toHaveCount(1);
    }
    await page.goto("/");
    await page.getByRole("navigation", { name: "Chính sách" }).getByRole("link", { name: "Bảo mật" }).click();
    await expect(page).toHaveURL(/\/gioi-thieu#bao-mat$/);
    await expect(page.locator("#bao-mat")).toBeInViewport();
    await expect(page.locator("#bao-mat").getByRole("heading", { name: "Bảo mật" })).toBeVisible();
  });

  test("form liên hệ: validate và thông báo thành công", async ({ page }) => {
    await page.goto("/gioi-thieu#lien-he");
    const form = page.getByRole("form", { name: "Liên hệ với tiệm" });
    await form.getByRole("button", { name: "Gửi lời nhắn" }).click();
    await expect(form.getByLabel("Họ và tên")).toBeFocused();
    await expect(form.getByText("Vui lòng nhập nội dung")).toBeVisible();
    await form.getByLabel("Họ và tên").fill(NAME);
    await form.getByLabel("Email").fill(EMAIL);
    await form.getByLabel("Nội dung").fill("Tiệm có nhận đĩa cũ không ạ?");
    await form.getByRole("button", { name: "Gửi lời nhắn" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Cảm ơn" })).toBeVisible();
  });
});
