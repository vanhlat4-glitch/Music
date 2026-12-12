import { test, expect } from "./fixtures";

const GENRES = [
  "v-pop",
  "viet-nam-xua",
  "us-uk-pop",
  "rock",
  "jazz",
  "lofi-chill",
  "khong-loi-co-dien",
  "chau-a-the-gioi",
];

test.describe("trang chủ — cảnh 4 đến 7", () => {
  test("8 link thể loại đúng URL, link nghệ sĩ và 4 lời hứa có mặt", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    const sec = page.locator('[data-scene="genres"]');
    const links = sec.getByRole("link");
    await expect(links).toHaveCount(8);
    for (const slug of GENRES) {
      await expect(sec.locator(`a[href="/cua-hang?the-loai=${slug}"]`)).toHaveCount(1);
    }
    const artist = page.locator('[data-scene="artists"] a[href^="/nghe-si/"]');
    expect(await artist.count()).toBeGreaterThanOrEqual(4);
    await expect(page.locator('[data-scene="artists"] a[href="/nghe-si"]')).toBeAttached();
    for (const t of ["Đĩa chính hãng", "Nghe thử trước khi mua", "Đóng gói chống cong vênh", "Giao hàng toàn quốc"]) {
      await expect(page.getByRole("heading", { level: 3, name: t })).toBeAttached();
    }
    await expect(page.getByRole("heading", { level: 2, name: "Lật mặt đĩa, nghe điều chưa kể" })).toBeAttached();
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("link thể loại: không ghim cuộn, cả 8 thể loại hiện sẵn, focus/hover làm sáng hàng đang chọn", async ({ page }) => {
    await page.goto("/");
    const sec = page.locator('[data-scene="genres"]');
    await expect(page.locator('.pin-spacer:has([data-scene="genres"])')).toHaveCount(0);
    await sec.scrollIntoViewIfNeeded();
    const first = sec.locator('a[href="/cua-hang?the-loai=v-pop"]');
    const jazz = sec.locator('a[href="/cua-hang?the-loai=jazz"]');
    const last = sec.locator('a[href="/cua-hang?the-loai=chau-a-the-gioi"]');
    await expect(first).toBeVisible();
    await expect(last).toBeVisible();
    await expect(first).toHaveAttribute("data-active", "true");
    await jazz.focus();
    await expect(jazz).toBeFocused();
    await expect(jazz).toHaveAttribute("data-active", "true");
    await expect(first).toHaveAttribute("data-active", "false");
    await last.hover();
    await expect(last).toHaveAttribute("data-active", "true");
    await expect(jazz).toHaveAttribute("data-active", "false");
  });

  test("cảnh cuối: chưa cuộn tới thì chữ chưa hiện; cuộn tới thì đường kẻ kéo ra, chữ trồi lên, vệt sáng vàng quét, form hiện", async ({ page }) => {
    await page.goto("/");
    const outro = page.locator('[data-scene="outro"]');
    const op = (sel: string) => outro.locator(sel).first().evaluate((e) => Number(getComputedStyle(e).opacity));
    const lines = outro.locator("[data-outro-line]");
    await expect(lines).toHaveCount(2);
    // Trước khi cuộn tới: ẩn, đường kẻ chưa có chiều dài, vệt sáng đang ở ngoài mép trái.
    expect(await op("[data-outro-line]")).toBeLessThan(0.05);
    expect(await op("[data-outro-form]")).toBeLessThan(0.05);
    expect(await outro.locator("[data-outro-rule]").first().evaluate((e) => e.getBoundingClientRect().width)).toBeLessThan(1);
    const bgPos = () => outro.locator("[data-outro-sheen]").evaluate((e) => (e as HTMLElement).style.backgroundPosition);
    expect(parseFloat(await bgPos())).toBeGreaterThan(100);
    await outro.evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.1));
    // Đang trồi lên: transform dịch xuống rồi về 0 (không còn hiệu ứng cuối cùng).
    await expect.poll(() => op("[data-outro-line]"), { timeout: 10_000 }).toBeGreaterThan(0.99);
    await expect.poll(() => op("[data-outro-form]"), { timeout: 10_000 }).toBeGreaterThan(0.99);
    await expect(outro.getByRole("heading", { level: 2, name: "Lật mặt đĩa, nghe điều chưa kể" })).toBeVisible();
    await expect.poll(async () => parseFloat(await bgPos()), { timeout: 10_000 }).toBeLessThan(0);
    expect(await outro.locator("[data-outro-rule]").first().evaluate((e) => e.getBoundingClientRect().width)).toBeGreaterThan(30);
    await expect(outro.getByLabel("Email nhận tin từ tiệm")).toBeVisible();
  });

  test.describe("giảm chuyển động — cảnh cuối", () => {
    test.use({ reducedMotion: "reduce" });
    test("chỉ fade: ẩn trước khi cuộn tới, hiện sau đó, không dịch chuyển, không vệt sáng", async ({ page }) => {
      await page.goto("/");
      const outro = page.locator('[data-scene="outro"]');
      const fade = outro.locator("[data-outro-fade]");
      const o = () => fade.evaluate((e) => Number(getComputedStyle(e).opacity));
      expect(await o()).toBeLessThan(0.05);
      await outro.evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.1));
      await expect.poll(o, { timeout: 10_000 }).toBeGreaterThan(0.99);
      expect(await outro.locator("[data-outro-line]").first().evaluate((e) => getComputedStyle(e).transform)).toBe("none");
      expect(parseFloat(await outro.locator("[data-outro-sheen]").evaluate((e) => (e as HTMLElement).style.backgroundPosition))).toBeGreaterThan(100);
      await expect(outro.getByLabel("Email nhận tin từ tiệm")).toBeVisible();
    });
  });

  test("newsletter: email sai hiện lỗi gắn với ô nhập, email đúng hiện Cảm ơn bạn!", async ({ page }) => {
    await page.goto("/");
    const input = page.getByLabel("Email nhận tin từ tiệm");
    await input.scrollIntoViewIfNeeded();
    await input.fill("khong-phai-email");
    await page.getByRole("button", { name: "Đăng ký" }).click();
    const alert = page.getByRole("alert").filter({ hasText: "Email không hợp lệ" });
    await expect(alert).toBeVisible();
    await expect(input).toHaveAttribute("aria-invalid", "true");
    const describedBy = await input.getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();
    await expect(page.locator(`[id="${describedBy}"]`)).toHaveText(/Email không hợp lệ/);
    await expect(page.getByText("Cảm ơn bạn!")).toHaveCount(0);

    await input.fill("minh@example.com");
    await page.getByRole("button", { name: "Đăng ký" }).click();
    await expect(page.getByText("Cảm ơn bạn!")).toBeVisible();
    await expect(page.getByRole("alert").filter({ hasText: "Email không hợp lệ" })).toHaveCount(0);
  });

  test.describe("màn hẹp 390x844", () => {
    test.use({ viewport: { width: 390, height: 844 } });
    test("không ghim, cả 8 link thể loại cuộn tới là thấy và nằm trong khung nhìn", async ({ page }) => {
      await page.goto("/");
      await expect(page.locator('[data-scene="genres"][data-live]')).toHaveCount(0);
      for (const slug of GENRES) {
        const link = page.locator(`[data-scene="genres"] a[href="/cua-hang?the-loai=${slug}"]`);
        await link.scrollIntoViewIfNeeded();
        await expect(link).toBeVisible();
        const box = await link.boundingBox();
        expect(box && box.y >= 0 && box.y + box.height <= 844, slug).toBe(true);
      }
    });
  });

  test("footer có thông tin tiệm, chính sách, điều hướng và mạng xã hội", async ({ page }) => {
    await page.goto("/");
    const footer = page.getByRole("contentinfo");
    await expect(footer.getByRole("link", { name: "Chính sách đổi trả" })).toHaveAttribute("href", "/gioi-thieu#doi-tra");
    await expect(footer.getByRole("link", { name: "Vận chuyển & đóng gói" })).toHaveAttribute("href", "/gioi-thieu#van-chuyen");
    await expect(footer.getByRole("link", { name: "Bảo mật" })).toHaveAttribute("href", "/gioi-thieu#bao-mat");
    for (const n of ["Cửa hàng", "Nghệ sĩ", "Yêu thích", "Tài khoản"]) await expect(footer.getByRole("link", { name: n })).toBeAttached();
    for (const n of ["Facebook", "Instagram", "YouTube", "TikTok"]) {
      const l = footer.getByRole("link", { name: n });
      await expect(l).toHaveAttribute("target", "_blank");
      await expect(l).toHaveAttribute("rel", /noopener/);
    }
    await expect(footer.getByText("Đồ án môn học")).toBeAttached();
  });

  test.describe("giảm chuyển động", () => {
    test.use({ reducedMotion: "reduce" });
    test("không ghim, mọi thể loại và 4 khối đọc được", async ({ page }) => {
      await page.goto("/");
      await expect(page.locator('[data-scene="genres"][data-live]')).toHaveCount(0);
      await expect(page.locator('[data-scene="why"][data-live]')).toHaveCount(0);
      await expect(page.getByRole("link", { name: /Jazz/ })).toBeVisible();
      await expect(page.getByRole("heading", { level: 3, name: "Giao hàng toàn quốc" })).toBeVisible();
    });
  });
});
