import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// WAV ~15s: im lặng (trạng thái "playing" xác định, không phụ thuộc mạng iTunes) hoặc nhiễu trắng (cho thanh nhịp).
function wav(noisy: boolean): Buffer {
  const rate = 8000, n = rate * 15, data = Buffer.alloc(n);
  for (let i = 0; i < n; i++) {
    if (!noisy) { data[i] = 128; continue; }
    let v = 0;
    [[90, 1], [180, 0.8], [360, 0.6], [700, 0.4], [1300, 0.25], [2300, 0.12], [3300, 0.05]].forEach(([f, a], k) => {
      v += a * Math.sin((2 * Math.PI * f * i) / rate) * (0.55 + 0.45 * Math.sin(i / (700 + k * 260) + k));
    });
    data[i] = Math.max(0, Math.min(255, 128 + Math.round(v * 36 + (Math.random() - 0.5) * 6)));
  }
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + n, 4); h.write("WAVE", 8); h.write("fmt ", 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate, 28); h.writeUInt16LE(1, 32); h.writeUInt16LE(8, 34);
  h.write("data", 36); h.writeUInt32LE(n, 40);
  return Buffer.concat([h, data]);
}

async function stubAudio(page: Page, noisy = false) {
  const body = wav(noisy);
  await page.route("**/api/preview/**", (route) => route.fulfill({ status: 200, contentType: "audio/wav", body }));
}

const URL = "/dia/link-hoang-thuy-linh";

async function openRoom(page: Page) {
  await page.getByTestId("listen-cta").click();
  const overlay = page.getByTestId("listening-overlay");
  await expect(overlay).toBeVisible();
  return overlay;
}

test.describe("phòng nghe toàn màn hình", () => {
  test("trước khi mở: ảnh tĩnh, không canvas, nút Nghe thử nổi bật", async ({ page }) => {
    await page.goto(URL);
    await expect(page.getByTestId("listen-cta")).toBeVisible();
    await expect(page.getByTestId("listen-cta")).toHaveText(/Nghe thử/);
    await expect(page.locator("canvas")).toHaveCount(0);
    await expect(page.getByTestId("product-gallery").getByRole("img", { name: /Bìa đĩa LINK/ })).toBeVisible();
    await expect(page.getByTestId("tracklist").getByRole("button")).toHaveCount(0);
  });

  test("bấm Nghe thử: hiện sân khấu máy hát, bìa đĩa trên giá đỡ, đĩa quay và phát ngay; bài 2 chuyển bài; Esc đóng và trả focus", async ({ page }) => {
    await stubAudio(page);
    await page.goto(URL);
    const overlay = await openRoom(page);
    await expect(overlay).toHaveAttribute("role", "dialog");
    await expect(overlay).toHaveAttribute("aria-modal", "true");
    await expect(overlay.getByTestId("listening-stage").first()).toBeVisible();
    await expect(overlay.getByTestId("stage-cover").first()).toBeVisible();
    await expect(overlay.getByTestId("stage-vinyl-label").first()).toBeVisible();
    await expect(overlay.getByTestId("rpm-badge")).toHaveText("33 RPM");
    await expect(overlay).toHaveAttribute("data-player-status", "playing", { timeout: 15_000 });
    await expect(page.getByTestId("ov-track-1")).toHaveAttribute("aria-current", "true");
    // khóa cuộn nền + inert phía sau
    expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe("hidden");
    await expect(page.locator("#main")).toHaveAttribute("inert", "");
    // âm lượng mặc định 1/3
    await expect(overlay.getByRole("slider", { name: "Âm lượng" })).toHaveValue("0.33");
    // bài 2
    await page.getByTestId("ov-track-2").click();
    await expect(page.getByTestId("ov-track-2")).toHaveAttribute("aria-current", "true", { timeout: 5_000 });
    await expect(page.getByTestId("now-playing")).toHaveText("See Tình");
    await expect(overlay).toHaveAttribute("data-player-status", "playing", { timeout: 15_000 });
    // Esc: đóng, trả focus, mở khóa cuộn
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("listening-overlay")).toHaveCount(0);
    await expect(page.getByTestId("listen-cta")).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe("");
    await expect(page.locator("#main")).not.toHaveAttribute("inert", "");
  });

  test("điều khiển: tạm dừng/tiếp tục, bài trước/sau, tắt tiếng, âm lượng; ✕ đóng", async ({ page }) => {
    await stubAudio(page);
    await page.goto(URL);
    const overlay = await openRoom(page);
    await expect(overlay).toHaveAttribute("data-player-status", "playing", { timeout: 15_000 });
    await overlay.getByRole("button", { name: "Tạm dừng" }).click();
    await expect(overlay).toHaveAttribute("data-player-status", "paused");
    await overlay.getByRole("button", { name: "Phát" }).click();
    await expect(overlay).toHaveAttribute("data-player-status", "playing", { timeout: 10_000 });
    await overlay.getByRole("button", { name: "Bài tiếp theo" }).click();
    await expect(page.getByTestId("now-playing")).toHaveText("See Tình");
    await overlay.getByRole("button", { name: "Bài trước" }).click();
    await expect(page.getByTestId("now-playing")).toHaveText(/Gieo Quẻ/);
    const mute = overlay.getByRole("button", { name: "Tắt tiếng" });
    await mute.click();
    await expect(overlay.getByRole("button", { name: "Bật tiếng" })).toHaveAttribute("aria-pressed", "true");
    await overlay.getByRole("slider", { name: "Âm lượng" }).fill("0.6");
    await expect(overlay.getByRole("slider", { name: "Âm lượng" })).toHaveValue("0.6");
    await overlay.getByRole("button", { name: "Đóng phòng nghe" }).click();
    await expect(page.getByTestId("listening-overlay")).toHaveCount(0);
    await expect(page.getByTestId("listen-cta")).toBeFocused();
  });

  test("thanh nhịp nhảy theo nhạc thật: các thanh khác nhau, biến thiên theo thời gian, không dính trần; nằm yên khi tạm dừng", async ({ page }) => {
    await stubAudio(page, true);
    await page.goto(URL);
    const overlay = await openRoom(page);
    await expect(overlay).toHaveAttribute("data-player-status", "playing", { timeout: 15_000 });
    const scales = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('[data-testid="beat-bars"] [data-bar]')].map((b) => {
          const m = /scaleY\(([\d.]+)\)/.exec((b as HTMLElement).style.transform);
          return m ? Number(m[1]) : 0;
        }),
      );
    await expect.poll(async () => Math.max(...(await scales())), { timeout: 10_000 }).toBeGreaterThan(0.3);
    const frames: number[][] = [];
    for (let i = 0; i < 14; i++) {
      frames.push(await scales());
      await page.waitForTimeout(150);
    }
    const std = (a: number[]) => {
      const m = a.reduce((x, y) => x + y, 0) / a.length;
      return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length);
    };
    const acrossBars = frames.reduce((x, f) => x + std(f), 0) / frames.length;
    const nBars = frames[0].length;
    const overTime = Array.from({ length: nBars }, (_, b) => std(frames.map((f) => f[b]))).reduce((x, y) => x + y, 0) / nBars;
    const saturated = frames.reduce((x, f) => x + f.filter((v) => v > 0.95).length / f.length, 0) / frames.length;
    expect(acrossBars, "các thanh phải khác nhau").toBeGreaterThan(0.08);
    expect(overTime, "mỗi thanh phải biến thiên theo thời gian").toBeGreaterThan(0.02);
    expect(saturated, "không được dính trần").toBeLessThan(0.4);
    await overlay.getByRole("button", { name: "Tạm dừng" }).click();
    await expect.poll(async () => Math.max(...(await scales())), { timeout: 5_000 }).toBeLessThan(0.06);
  });

  test("bẫy focus: Tab / Shift+Tab xoay vòng trong hộp thoại", async ({ page }) => {
    await stubAudio(page);
    await page.goto(URL);
    const overlay = await openRoom(page);
    await expect(page.getByRole("button", { name: "Đóng phòng nghe" })).toBeFocused();
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press("Tab");
      expect(await overlay.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    }
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press("Shift+Tab");
      expect(await overlay.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    }
  });

  test("lỗi tải âm thanh thì hiện thông báo trong phòng nghe", async ({ page }) => {
    await page.route("**/api/preview/**", (route) => route.abort());
    await page.goto(URL);
    const overlay = await openRoom(page);
    await expect(overlay.getByRole("alert")).toContainText("Không phát được bản nghe thử", { timeout: 15_000 });
    await expect(overlay).toHaveAttribute("data-player-status", "error");
  });

  test("giảm chuyển động: mọi điều khiển vẫn dùng được", async ({ page }) => {
    await stubAudio(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(URL);
    const overlay = await openRoom(page);
    await expect(overlay).toHaveAttribute("data-player-status", "playing", { timeout: 15_000 });
    await overlay.getByRole("button", { name: "Tạm dừng" }).click();
    await expect(overlay).toHaveAttribute("data-player-status", "paused");
  });

  test("đổi route (Back) khi phòng nghe đang mở thì đóng hẳn và dừng nhạc", async ({ page }) => {
    await stubAudio(page);
    await page.goto("/cua-hang");
    await page.locator('a[href="/dia/link-hoang-thuy-linh"]').first().click();
    await expect(page).toHaveURL(/\/dia\/link-hoang-thuy-linh/, { timeout: 20_000 });
    const overlay = await openRoom(page);
    await expect(overlay).toHaveAttribute("data-player-status", "playing", { timeout: 15_000 });
    await page.goBack();
    await expect(page).toHaveURL(/\/cua-hang/);
    await expect(page.getByTestId("listening-overlay")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe("");
    await page.goForward();
    await expect(page.getByTestId("listening-overlay")).toHaveCount(0);
    const again = await openRoom(page);
    await expect(again).toHaveAttribute("data-player-status", "playing", { timeout: 15_000 });
  });

  test("axe: phòng nghe đang mở không có vi phạm nghiêm trọng", async ({ page }) => {
    await stubAudio(page);
    await page.goto(URL);
    const overlay = await openRoom(page);
    await expect(overlay).toHaveAttribute("data-player-status", "playing", { timeout: 15_000 });
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const bad = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  });
});
