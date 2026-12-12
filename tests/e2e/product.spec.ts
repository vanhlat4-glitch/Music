import { test, expect } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

// File âm thanh WAV im lặng ~1s để trạng thái "playing" xác định, không phụ thuộc mạng iTunes.
function silentWav(): Buffer {
  const rate = 8000, n = rate * 15, data = Buffer.alloc(n);
  data.fill(128);
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + n, 4); h.write("WAVE", 8); h.write("fmt ", 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate, 28); h.writeUInt16LE(1, 32); h.writeUInt16LE(8, 34);
  h.write("data", 36); h.writeUInt32LE(n, 40);
  return Buffer.concat([h, data]);
}

test.describe("trang chi tiết đĩa", () => {
  test("hiện tên, nghệ sĩ, giá, thông số và tracklist chia mặt", async ({ page }) => {
    await page.goto("/dia/link-hoang-thuy-linh");
    await expect(page.getByRole("heading", { level: 1, name: "LINK" })).toBeVisible();
    await expect(page.getByTestId("product-info").getByText("Hoàng Thùy Linh").first()).toBeVisible();
    await expect(page.getByTestId("product-price")).toContainText("₫");
    const specs = page.getByTestId("product-specs");
    await expect(specs).toContainText("12″");
    await expect(specs).toContainText("33 vòng/phút");
    await expect(specs).toContainText("Số đĩa");
    await expect(specs).toContainText("The Leader Entertainment");
    await expect(specs).toContainText("2022");
    await expect(page.getByRole("heading", { name: "Mặt A" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Mặt B" })).toBeVisible();
    await expect(page.getByTestId("product-gallery")).toBeVisible();
  });

  test("single 7″ chỉ có Mặt A và 45 vòng/phút", async ({ page }) => {
    await page.goto("/dia/bad-habits-ed-sheeran");
    await expect(page.getByTestId("product-specs")).toContainText("7″");
    await expect(page.getByTestId("product-specs")).toContainText("45 vòng/phút");
    await expect(page.getByRole("heading", { name: "Mặt A" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Mặt B" })).toHaveCount(0);
  });

  test("bấm Thêm vào giỏ thì Header thành GIỎ (1)", async ({ page }) => {
    await page.goto("/dia/link-hoang-thuy-linh");
    await expect(page.getByRole("link", { name: "GIỎ (0)" })).toBeVisible();
    await page.getByTestId("product-info").getByRole("button", { name: "Thêm vào giỏ" }).click();
    await expect(page.getByRole("link", { name: "GIỎ (1)" })).toBeVisible();
  });

  test("album hết hàng có nút Hết hàng bị disable", async ({ page }) => {
    await page.goto("/dia/tac-pham-de-doi-le-thu");
    await expect(page.getByTestId("product-info").getByRole("button", { name: "Hết hàng" })).toBeDisabled();
  });

  test("breadcrumb và mục Có thể bạn cũng thích gồm 4 thẻ", async ({ page }) => {
    await page.goto("/dia/link-hoang-thuy-linh");
    const bc = page.getByRole("navigation", { name: "Breadcrumb" });
    await expect(bc).toContainText("Trang chủ");
    await expect(bc.getByRole("link", { name: "Cửa hàng" })).toBeVisible();
    await expect(bc.getByRole("link", { name: "V-Pop" })).toHaveAttribute("href", "/cua-hang?the-loai=v-pop");
    await expect(bc.getByText("LINK")).toBeVisible();
    const related = page.getByRole("region", { name: "Có thể bạn cũng thích" });
    await expect(related.getByTestId("album-card")).toHaveCount(4);
  });

  test("slug lạ ra 404", async ({ page }) => {
    await page.goto("/dia/khong-co");
    await expect(page.getByText("Không tìm thấy trang")).toBeVisible();
  });

  test("khu ảnh tĩnh, tracklist tĩnh (không nút phát từng bài), CTA Nghe thử nổi bật, không canvas", async ({ page }) => {
    await page.goto("/dia/link-hoang-thuy-linh");
    const gallery = page.getByTestId("product-gallery");
    await expect(gallery.getByRole("img", { name: /Bìa đĩa LINK/ })).toBeVisible();
    await page.getByRole("button", { name: /^Xem ảnh nghệ sĩ/ }).click();
    await expect(gallery.getByRole("img", { name: /Ảnh nghệ sĩ Hoàng Thùy Linh/ })).toBeVisible();
    await expect(page.getByText("Kéo đĩa")).toHaveCount(0);
    await expect(page.locator("canvas")).toHaveCount(0);
    const tracklist = page.getByTestId("tracklist");
    await expect(tracklist.getByRole("button")).toHaveCount(0);
    await expect(tracklist.getByText("Gieo Quẻ")).toBeVisible();
    await expect(tracklist.getByText("3:").first()).toBeVisible();
    const cta = page.getByTestId("listen-cta");
    await expect(cta).toBeVisible();
    await expect(cta).toBeEnabled();
    const [c, add] = await Promise.all([cta.boundingBox(), page.getByTestId("product-info").getByRole("button", { name: "Thêm vào giỏ" }).boundingBox()]);
    expect(c!.height).toBeGreaterThan(add!.height); // nút to hơn nút Thêm vào giỏ
  });

  test("không WebGL: Nghe thử mở phòng nghe với bìa tĩnh, phát, chuyển bài, Esc đóng và trả focus; axe sạch", async ({ page }) => {
    await page.route("**/api/preview/**", (route) =>
      route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav() }),
    );
    await page.goto("/dia/link-hoang-thuy-linh");
    await page.getByTestId("listen-cta").click();
    const overlay = page.getByTestId("listening-overlay");
    await expect(overlay).toBeVisible();
    await expect(overlay).toHaveAttribute("role", "dialog");
    await expect(overlay.getByRole("img", { name: /Bìa đĩa LINK/ })).toBeVisible();
    await expect(page.locator("canvas")).toHaveCount(0);
    await expect(overlay).toHaveAttribute("data-player-status", "playing");
    await expect(page.getByTestId("ov-track-1")).toHaveAttribute("aria-current", "true");
    await page.getByTestId("ov-track-2").click();
    await expect(page.getByTestId("ov-track-2")).toHaveAttribute("aria-current", "true");
    await expect(page.getByTestId("now-playing")).toHaveText("See Tình");
    await expect(overlay).toHaveAttribute("data-player-status", "playing", { timeout: 10_000 });
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("listening-overlay")).toHaveCount(0);
    await expect(page.getByTestId("listen-cta")).toBeFocused();
  });

  test("mobile 390x844: nút Nghe thử nằm trọn trong màn hình đầu khi vừa tải trang", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dia/link-hoang-thuy-linh");
    const box = (await page.getByTestId("listen-cta").boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(844);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    await expect(page.getByTestId("listen-cta")).toBeInViewport({ ratio: 1 });
  });
});
