import { test, expect, type Page } from "@playwright/test";

// WAV im lặng ~15s: trạng thái "playing" xác định, không phụ thuộc mạng iTunes.
function silentWav(): Buffer {
  const rate = 8000, n = rate * 15;
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + n, 4); h.write("WAVE", 8); h.write("fmt ", 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate, 28); h.writeUInt16LE(1, 32); h.writeUInt16LE(8, 34);
  h.write("data", 36); h.writeUInt32LE(n, 40);
  return Buffer.concat([h, Buffer.alloc(n, 128)]);
}
async function stubAudio(page: Page) {
  // Chromium tự động hoá báo `userActivation.hasBeenActive = true` ngay từ đầu; ép về false để thử đúng luồng "chưa tương tác" (cử chỉ thật mới kích hoạt).
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "userActivation", { value: { hasBeenActive: false, isActive: false }, configurable: true });
  });
  const body = silentWav();
  await page.route("**/api/preview/**", (route) => route.fulfill({ status: 200, contentType: "audio/wav", body }));
}
/** Cuộn (bằng script, KHÔNG phải cử chỉ người dùng) tới đoạn đứng yên của cảnh ③ rồi chờ bảng điều khiển hiện. */
async function toFeatured(page: Page) {
  await expect(page.locator("canvas")).toHaveCount(1, { timeout: 15_000 });
  const ready = () =>
    page.evaluate(() => {
      const el = document.querySelector('[data-scene="featured"]') as HTMLElement;
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + window.innerHeight * 0.4);
      const panel = el.querySelector("[data-featured-panel]") as HTMLElement & { inert: boolean };
      return !panel.inert && parseFloat(panel.style.opacity || "0") > 0.9;
    });
  await expect.poll(ready, { timeout: 30_000, intervals: [250, 500, 1000] }).toBe(true);
}
const status = (page: Page) => page.locator('[data-scene="featured"]').getAttribute("data-player-status");


test.describe("trang chủ — cảnh mở màn", () => {
  test("hiện tiêu đề Mặt B, TIỆM ĐĨA THAN và nút Vào cửa hàng", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Mặt B", level: 1 })).toBeVisible();
    await expect(page.getByText("TIỆM ĐĨA THAN").first()).toBeVisible();
    const link = page.getByRole("link", { name: "Vào cửa hàng" });
    await expect(link).toHaveAttribute("href", "/cua-hang");
    await page.waitForTimeout(1500);
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test.describe("giảm chuyển động", () => {
    test.use({ reducedMotion: "reduce" });
    test("hiện ảnh dự phòng, chữ và nút, không có canvas", async ({ page }) => {
      const errors: string[] = [];
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      await page.goto("/");
      await expect(page.locator('img[src*="hero-fallback"]')).toHaveCount(1);
      await expect(page.locator("canvas")).toHaveCount(0);
      await expect(page.getByRole("heading", { name: "Mặt B", level: 1 })).toBeAttached();
      await expect(page.getByRole("link", { name: "Vào cửa hàng" })).toBeVisible();
      expect(errors, errors.join("\n")).toEqual([]);
    });
  });

  test("Canvas ném lỗi thì error boundary chuyển sang ảnh dự phòng, trang vẫn dùng được", async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { __MATB_FAIL_CANVAS: boolean }).__MATB_FAIL_CANVAS = true;
    });
    await page.goto("/");
    await expect(page.locator('img[src*="hero-fallback"]')).toHaveCount(1);
    await expect(page.locator("canvas")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Vào cửa hàng" })).toBeVisible();
  });

  test("dò WebGL thất bại thì hiện ảnh dự phòng", async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { __MATB_NO_WEBGL: boolean }).__MATB_NO_WEBGL = true;
    });
    await page.goto("/");
    await expect(page.locator('img[src*="hero-fallback"]')).toHaveCount(1);
    await expect(page.locator("canvas")).toHaveCount(0);
  });

  test("cảnh Lật sang Mặt B: đĩa lật 180° khi cuộn, chữ hiện từng dòng, không có máy quay đĩa, cuộn ngược về đầu thì hero hiện lại", async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto("/");
    await expect(page.getByTestId("stage")).toBeVisible({ timeout: 15_000 });
    await expect(page.locator("canvas")).toHaveCount(1);
    const op = (id: string) =>
      page.evaluate((t) => Number(getComputedStyle(document.querySelector(`[data-testid="${t}"]`)!.closest("[data-flip-title],[data-flip-line]")!).opacity), id);
    const vinyl = () => page.evaluate(() => window.__MATB_VINYL?.() ?? null);
    const heroOpacity = () =>
      page.evaluate(() => Number(getComputedStyle(document.querySelector("[data-hero-text]")!).opacity));
    await expect.poll(() => op("flip-title"), { timeout: 15_000 }).toBeLessThan(0.05); // trước cảnh: chữ chưa hiện
    await expect(page.locator('.pin-spacer:has([data-scene="curtain"])')).toHaveCount(1); // chế độ live: có ghim
    await expect.poll(vinyl, { timeout: 15_000 }).not.toBeNull();
    const v0 = await vinyl();
    expect(v0!.turntable).toBe(false); // trang chủ không còn máy quay đĩa
    expect(v0!.flip).toBeLessThan(0.02);
    // Giữa cảnh ghim: header cố định vẫn thấy và bấm được.
    await page.evaluate(() => window.scrollTo(0, window.innerHeight * 1.5));
    await page.waitForTimeout(800);
    const nav = page.getByRole("link", { name: "CỬA HÀNG" }).first();
    await expect(nav).toBeVisible();
    await expect(nav).toBeInViewport({ ratio: 1 });
    await nav.click({ trial: true }); // không bị phần tử khác che
    // Cuộn tới ~72% cảnh ghim (hero 100svh + 105% ghim): đĩa đã lật xong, đủ ba dòng chữ.
    await page.evaluate(() => window.scrollTo(0, window.innerHeight * 1.76));
    await expect.poll(async () => (await vinyl())!.flip, { timeout: 20_000 }).toBeGreaterThan(0.99);
    await expect(page.getByTestId("flip-title")).toHaveText("Lật sang Mặt B");
    await expect(page.getByTestId("flip-line-a")).toHaveText("Mặt A ai cũng biết.");
    await expect(page.getByTestId("flip-line-b")).toHaveText("Mặt B mới là của bạn.");
    for (const id of ["flip-title", "flip-line-b"]) await expect.poll(() => op(id), { timeout: 20_000 }).toBeGreaterThan(0.99);
    await expect(page.getByTestId("flip-line-b")).toBeVisible();
    await expect.poll(heroOpacity).toBeLessThan(0.05);
    // Cuối cảnh (~97%): chữ mờ đi, đĩa thu nhỏ tới chỗ băng chuyền.
    await page.evaluate(() => window.scrollTo(0, window.innerHeight * 2.02));
    await expect.poll(async () => (await vinyl())!.scale, { timeout: 20_000 }).toBeLessThan(0.9);
    await expect.poll(() => op("flip-line-b"), { timeout: 20_000 }).toBeLessThan(0.05);
    // Cuộn ngược về đầu: chạy ngược, đĩa úp lại, chữ biến mất, tiêu đề hero hiện lại.
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(heroOpacity, { timeout: 20_000 }).toBeGreaterThan(0.99);
    await expect.poll(async () => (await vinyl())!.flip, { timeout: 20_000 }).toBeLessThan(0.02);
    expect((await vinyl())!.scale).toBeCloseTo(1, 2);
    await expect.poll(() => op("flip-title"), { timeout: 20_000 }).toBeLessThan(0.05);
    await expect(page.getByRole("heading", { name: "Mặt B", level: 1 })).toBeVisible();
  });

  test("chữ viết tay vàng (title-gold-script) chỉ ở đúng ba tiêu đề: Mặt B (hero), Lật sang Mặt B, Đĩa nổi bật", async ({ page }) => {
    await page.goto("/");
    const titles = await page.evaluate(() =>
      [...document.querySelectorAll(".title-gold-script")].map((e) => ({
        text: e.textContent?.trim(),
        clip: getComputedStyle(e).backgroundClip,
        font: getComputedStyle(e).fontFamily,
        scene: e.closest("[data-scene],[data-home-hero] section")?.getAttribute("data-scene") ?? "hero",
      })),
    );
    expect(titles.map((t) => t.text)).toEqual(["Mặt B", "Lật sang Mặt B", "Đĩa nổi bật"]);
    expect(titles.map((t) => t.scene)).toEqual(["hero", "curtain", "featured"]);
    for (const t of titles) {
      expect(t.clip).toBe("text");
      expect(t.font).toMatch(/Great_Vibes|Great Vibes/i);
    }
    // Bản copy ở các cảnh khác không dùng lớp này.
    expect(await page.locator('[data-scene="genres"] .title-gold-script, [data-scene="artists"] .title-gold-script, [data-scene="why"] .title-gold-script, [data-scene="outro"] .title-gold-script').count()).toBe(0);
  });

  test.describe("giảm chuyển động — cảnh Lật sang Mặt B", () => {
    test.use({ reducedMotion: "reduce" });
    test("không ghim, không canvas, đĩa đã lật (SVG mặt B) và chữ hiện khi cuộn tới", async ({ page }) => {
      await page.goto("/");
      await expect(page.locator("canvas")).toHaveCount(0);
      const sec = page.locator('[data-scene="curtain"]');
      await sec.scrollIntoViewIfNeeded();
      for (const id of ["flip-title", "flip-line-a", "flip-line-b"]) {
        const el = page.getByTestId(id);
        await expect(el).toBeVisible();
        await expect
          .poll(() => el.evaluate((e) => Number(getComputedStyle(e.closest("[data-flip-title],[data-flip-line]")!).opacity)), { timeout: 10_000 })
          .toBeGreaterThan(0.99);
      }
      await expect(sec.locator("svg textPath")).toContainText("MẶT B");
      await expect(page.locator('.pin-spacer:has([data-scene="curtain"])')).toHaveCount(0);
    });
  });

  test("sân khấu còn hiện trong vùng sân khấu và ẩn sau sentinel", async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto("/");
    const stage = page.getByTestId("stage");
    await expect(stage).toBeVisible({ timeout: 15_000 });
    await page.evaluate(() => window.scrollTo(0, window.innerHeight));
    await page.waitForTimeout(400);
    await expect(stage).toBeVisible(); // 1 viewport: vẫn trong vùng (khoảng cuộn tạm thời)
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(stage).toBeHidden({ timeout: 15_000 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(stage).toBeVisible({ timeout: 15_000 });
  });

  test("cảnh đĩa nổi bật: › đổi tên album và màu đèn, phím mũi tên, thêm vào giỏ", async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto("/");
    await expect(page.locator("canvas")).toHaveCount(1, { timeout: 15_000 });
    const section = page.locator('[data-scene="featured"]');
    await expect(section).toHaveAttribute("aria-roledescription", "carousel");
    // Cuộn tới đoạn đứng yên của cảnh (khung sticky đã dính đỉnh), rồi CHỜ bảng điều khiển hết `inert`
    // (cảnh chỉ đăng ký sau khi canvas sẵn sàng, rồi bố cục đổi do ScrollTrigger pin/refresh; cuộn một lần
    // rồi bấm ngay là đua với bước đó, nên cuộn lại trong vòng poll tới khi cảnh thực sự hiện).
    const panelReady = () =>
      page.evaluate(() => {
        const el = document.querySelector('[data-scene="featured"]') as HTMLElement;
        window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + window.innerHeight * 0.4);
        const panel = el.querySelector("[data-featured-panel]") as HTMLElement & { inert: boolean };
        // Trước khi cảnh đăng ký, panel chưa inert và chưa có opacity inline: phải chờ opacity do cảnh đặt (~1).
        return !panel.inert && parseFloat(panel.style.opacity || "0") > 0.9;
      });
    await expect.poll(panelReady, { timeout: 30_000, intervals: [250, 500, 1000] }).toBe(true);
    const title = section.getByRole("heading", { level: 3 });
    await expect(title).toHaveCount(1); // chỉ album hiện tại hiển thị
    await expect(title).toBeVisible({ timeout: 15_000 });
    const first = await title.textContent();
    const accent = () =>
      page.evaluate(() => (document.querySelector("[data-featured-wash]") as HTMLElement).style.getPropertyValue("--feat-accent"));
    const accent0 = await accent();
    await section.getByRole("button", { name: "Đĩa tiếp theo" }).click();
    await expect(title).not.toHaveText(first!);
    await expect.poll(accent).not.toBe(accent0); // màu đèn chuyển sang accent mới
    const second = await title.textContent();
    await section.evaluate((el) => el.focus({ preventScroll: true })); // focus() mặc định có thể cuộn lệch khung sticky
    // Phím mũi tên khi cảnh đang focus. Cảnh chỉ nhận phím khi khung sticky hiện > 55% (IntersectionObserver
    // bất đồng bộ): chờ điều kiện đó thật sự đúng (và quan sát viên của app đã kịp chạy) rồi mới bấm phím.
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const stick = document.querySelector('[data-scene="featured"] > .sticky') as HTMLElement;
          const io = new IntersectionObserver(
            ([e]) => {
              if (e.intersectionRatio > 0.6) {
                io.disconnect();
                requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
              }
            },
            { threshold: [0, 0.6, 1] },
          );
          io.observe(stick);
        }),
    );
    await page.keyboard.press("ArrowRight");
    await expect(title).not.toHaveText(second!);
    await page.keyboard.press("ArrowLeft");
    await expect(title).toHaveText(second!);
    await expect(section.getByRole("status").first()).toContainText(second!);
    // Thêm vào giỏ tăng GIỎ; đĩa có đường dẫn chi tiết. Chờ hoạt cảnh chữ (trễ 0,33s + 0,6s) xong và khung sticky còn đúng chỗ
    // (nút đang trồi lên thì Playwright coi là chưa ổn định và cuộn lệch khỏi khung).
    await page.waitForTimeout(1200);
    await expect.poll(panelReady, { timeout: 30_000, intervals: [250, 500, 1000] }).toBe(true);
    await section.getByRole("button", { name: "Thêm vào giỏ" }).click();
    await expect(page.getByRole("link", { name: /GIỎ \(1\)/ })).toBeVisible();
    await expect(section.getByRole("link", { name: "Xem chi tiết" }).first()).toHaveAttribute("href", /^\/dia\//);
  });

  test("vòng bìa nổi bật được dựng sớm lúc nhàn rỗi (chưa cuộn) và số đèn trong scene không đổi (không biên dịch lại shader)", async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto("/");
    await expect(page.locator("canvas")).toHaveCount(1, { timeout: 15_000 });
    await page.waitForFunction(() => typeof window.__MATB_LIGHT_COUNT === "function", null, { timeout: 15_000 });
    const lights = () => page.evaluate(() => window.__MATB_LIGHT_COUNT!());
    const hasRing = () => page.evaluate(() => !!window.__MATB_GL);
    const before = await lights();
    expect(before).toBeGreaterThanOrEqual(3);
    // Không cuộn: sau khi hero ổn định, tải/giải mã bìa + dựng vòng (còn ẩn) chạy lúc rảnh -> hết cú giật khi cảnh ② ghim.
    await expect.poll(hasRing, { timeout: 40_000, intervals: [300, 500, 1000] }).toBe(true);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await page.waitForTimeout(1500); // đủ để compileAsync + khung hình đầu của vòng
    expect(await lights()).toBe(before);
  });

  test("điều hướng phía client: trang chủ -> cửa hàng -> quay lại không rò canvas / pin-spacer", async ({ page }) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await expect(page.locator("canvas")).toHaveCount(1, { timeout: 15_000 });
    await expect(page.getByTestId("stage")).toBeVisible({ timeout: 15_000 });
    const spacers = () => page.locator(".pin-spacer").count();
    const frames = () => page.evaluate(() => window.__MATB_FRAMES ?? 0);
    await expect.poll(spacers, { timeout: 15_000 }).toBeGreaterThan(0);
    await page.waitForTimeout(3000); // các cảnh đăng ký ghim dần sau khi canvas sẵn sàng: chờ số pin ổn định
    const pins = await spacers();

    // vào vùng ghim màn kéo (sân khấu đang hiện) để vòng lặp render đang chạy lúc rời trang
    await page.evaluate(() => window.scrollTo(0, window.innerHeight * 1.5));
    await expect.poll(frames, { timeout: 10_000 }).toBeGreaterThan(0);
    const f0 = await frames();
    await expect.poll(frames, { timeout: 10_000 }).toBeGreaterThan(f0 + 3); // đang render thật
    await page.getByRole("navigation", { name: "Menu chính" }).getByRole("link", { name: "CỬA HÀNG" }).click(); // điều hướng client
    await expect(page).toHaveURL(/\/cua-hang/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // Next 16 (cacheComponents) giữ DOM trang trước ở trạng thái ẩn (Activity): canvas có thể còn trong DOM
    // nhưng phải ẩn hẳn, không còn pin-spacer / sân khấu hiện trên /cua-hang.
    await expect(page.locator("canvas:visible")).toHaveCount(0);
    await expect(page.getByTestId("stage")).toBeHidden();
    await expect(page.locator(".pin-spacer")).toHaveCount(0);
    expect(await page.locator("canvas").count()).toBeLessThanOrEqual(1);
    // Canvas bị giữ ẩn trong Activity: vòng lặp render phải dừng hẳn.
    await page.waitForTimeout(500);
    const hidden0 = await frames();
    await page.waitForTimeout(500);
    expect(await frames()).toBe(hidden0);

    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("canvas")).toHaveCount(1, { timeout: 15_000 }); // đúng một canvas, không nhân đôi
    await expect(page.locator("canvas:visible")).toHaveCount(1);
    await expect(page.getByTestId("stage")).toBeVisible({ timeout: 15_000 });
    await expect.poll(spacers, { timeout: 15_000 }).toBe(pins);
    const back0 = await frames();
    await expect.poll(frames, { timeout: 10_000 }).toBeGreaterThan(back0); // quay lại thì render lại
    await page.waitForTimeout(1000);
    expect(errors, errors.join(String.fromCharCode(10))).toEqual([]);
  });

  test("trang đĩa mở phòng nghe rồi Esc: không tải canvas WebGL, đóng gọn", async ({ page }) => {
    await page.goto("/dia/link-hoang-thuy-linh");
    await expect(page.locator("canvas")).toHaveCount(0);
    await page.getByTestId("listen-cta").click();
    await expect(page.getByTestId("listening-overlay")).toBeVisible();
    await expect(page.locator("canvas")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("listening-overlay")).toHaveCount(0);
  });

  test.describe("giảm chuyển động — cảnh đĩa nổi bật", () => {
    test.use({ reducedMotion: "reduce" });
    test("băng chuyền bìa CSS: › đổi tên, phím mũi tên, thêm vào giỏ, không canvas", async ({ page }) => {
      await page.goto("/");
      await expect(page.locator("canvas")).toHaveCount(0);
      const section = page.locator('[data-scene="featured"]');
      await section.scrollIntoViewIfNeeded();
      const title = section.getByRole("heading", { level: 3 });
      await expect(title).toBeVisible();
      const first = await title.textContent();
      await section.getByRole("button", { name: "Đĩa tiếp theo" }).click();
      await expect(title).not.toHaveText(first!);
      const second = await title.textContent();
      await section.focus();
      await page.keyboard.press("ArrowRight");
      await expect(title).not.toHaveText(second!);
      await section.getByRole("button", { name: "Thêm vào giỏ" }).click();
      await expect(page.getByRole("link", { name: /GIỎ \(1\)/ })).toBeVisible();
      await expect(section.locator("article")).toHaveCount(6);
    });

    test("Tab tới cảnh đĩa nổi bật thì có vòng focus vàng nhìn thấy được", async ({ page }) => {
      await page.goto("/");
      let focused = false;
      for (let i = 0; i < 150 && !focused; i++) {
        await page.keyboard.press("Tab");
        focused = await page.evaluate(() => document.activeElement?.matches('[data-scene="featured"]') ?? false);
      }
      expect(focused).toBe(true);
      const o = await page.evaluate(() => {
        const cs = getComputedStyle(document.activeElement!);
        return { style: cs.outlineStyle, width: parseFloat(cs.outlineWidth) };
      });
      expect(o.style).toBe("solid");
      expect(o.width).toBeGreaterThanOrEqual(2);
    });
  });
});

test.describe("cảnh đĩa nổi bật — chuyển đĩa, chọn bằng bìa, tự phát nhạc", () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  test("chưa tương tác: hiện nút Bật âm thanh và không có yêu cầu âm thanh; bấm nút thì phát đĩa đang chọn", async ({ page }) => {
    test.setTimeout(90_000);
    await stubAudio(page);
    const audioReqs: string[] = [];
    page.on("request", (r) => r.url().includes("/api/preview/") && audioReqs.push(r.url()));
    await page.goto("/");
    await toFeatured(page);
    const section = page.locator('[data-scene="featured"]');
    const chip = section.getByRole("button", { name: /Bật âm thanh/ });
    await expect(chip).toBeVisible();
    await page.waitForTimeout(1200);
    expect(await status(page)).toBe("idle");
    expect(audioReqs).toEqual([]);
    await chip.click();
    await expect(section).toHaveAttribute("data-player-status", "playing", { timeout: 20_000 });
    await expect(chip).toHaveCount(0);
    expect(audioReqs.length).toBeGreaterThan(0);
  });

  test("trình duyệt báo hasBeenActive=true từ đầu (Chromium tự động hoá): không có nút Bật âm thanh, vào cảnh là tự phát ngay", async ({ page }) => {
    test.setTimeout(90_000);
    const body = silentWav();
    await page.route("**/api/preview/**", (route) => route.fulfill({ status: 200, contentType: "audio/wav", body }));
    await page.goto("/");
    expect(await page.evaluate(() => navigator.userActivation?.hasBeenActive)).toBe(true);
    await toFeatured(page);
    const section = page.locator('[data-scene="featured"]');
    await expect(section.getByRole("button", { name: /Bật âm thanh/ })).toHaveCount(0);
    await expect(section).toHaveAttribute("data-player-status", "playing", { timeout: 25_000 });
  });

  test("hasBeenActive=true nhưng chưa prime, play() bị chặn (NotAllowedError kiểu WebKit): không báo lỗi mạng, hiện nút Bật âm thanh", async ({ page }) => {
    test.setTimeout(90_000);
    const body = silentWav();
    await page.route("**/api/preview/**", (route) => route.fulfill({ status: 200, contentType: "audio/wav", body }));
    await page.addInitScript(() => {
      const orig = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
        if (this.src.includes("/api/preview/")) return Promise.reject(new DOMException("blocked", "NotAllowedError"));
        return orig.call(this);
      };
    });
    await page.goto("/");
    expect(await page.evaluate(() => navigator.userActivation?.hasBeenActive)).toBe(true);
    await toFeatured(page);
    const section = page.locator('[data-scene="featured"]');
    await expect(section.getByRole("button", { name: /Bật âm thanh/ })).toBeVisible({ timeout: 25_000 });
    expect(await status(page)).toBe("idle");
    await expect(page.getByText(/Không phát được/)).toHaveCount(0);
  });

  test("bấm bìa bên cạnh chọn đĩa đó (con trỏ pointer khi rê); sau cử chỉ đầu, vào cảnh thì tự phát đĩa đang chọn, đổi đĩa thì đổi bài", async ({ page }) => {
    test.setTimeout(120_000);
    await stubAudio(page);
    await page.goto("/");
    await expect(page.locator("canvas")).toHaveCount(1, { timeout: 15_000 });
    await page.mouse.click(5, 5); // cử chỉ đầu tiên (ở hero, chưa tới cảnh)
    await toFeatured(page);
    const section = page.locator('[data-scene="featured"]');
    await expect(section.getByRole("button", { name: /Bật âm thanh/ })).toHaveCount(0);
    await expect(section).toHaveAttribute("data-player-status", "playing", { timeout: 25_000 });
    const album0 = await section.getAttribute("data-player-album");
    const title = section.getByRole("heading", { level: 3 });
    const t0 = await title.textContent();
    // Chờ vòng bìa hiện đủ (bìa bên phải có toạ độ trên màn hình).
    const pos = (i: number) => page.evaluate((k) => window.__MATB_COVER_POS?.(k) ?? null, i);
    await expect.poll(() => pos(1), { timeout: 20_000 }).not.toBeNull();
    await expect.poll(async () => (await pos(1))!.x, { timeout: 10_000 }).toBeGreaterThan(900); // đã trồi lên đúng chỗ
    const right = (await pos(1))!;
    await page.mouse.move(right.x, right.y);
    await expect.poll(() => section.evaluate((el) => (el as HTMLElement).style.cursor)).toBe("pointer");
    const accent0 = await page.evaluate(() => (document.querySelector("[data-featured-wash]") as HTMLElement).style.getPropertyValue("--feat-accent"));
    // Lấy mẫu vị trí bìa mới theo từng khung hình ngay sau khi bấm: phải trượt dần về giữa (không nhảy một phát).
    await page.evaluate(() => {
      const w = window as unknown as { __xs: number[] };
      w.__xs = [];
      const tick = () => {
        const p = window.__MATB_COVER_POS?.(1);
        if (p) w.__xs.push(Math.round(p.x));
        if (w.__xs.length < 400) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await page.mouse.click(right.x, right.y);
    await expect(title).not.toHaveText(t0!);
    await expect.poll(async () => Math.abs((await pos(1))!.x - 720), { timeout: 5_000 }).toBeLessThan(6);
    const xs = await page.evaluate(() => (window as unknown as { __xs: number[] }).__xs);
    const moving = xs.slice(xs.findIndex((x) => Math.abs(x - right.x) > 2));
    const mids = moving.filter((x) => Math.abs(x - 720) > 40 && Math.abs(x - right.x) > 40);
    expect(mids.length, `mẫu x: ${xs.join(",")}`).toBeGreaterThanOrEqual(1); // có khung hình ở giữa đường đi (SwiftShader chỉ ~5 fps nên ít mẫu)
    for (let i = 1; i < moving.length; i++) expect(moving[i], `mẫu x: ${xs.join(",")}`).toBeLessThanOrEqual(moving[i - 1] + 2); // đi một chiều, không giật lùi
    // Xong: bìa mới đã về giữa, màu đèn đã đổi, đĩa mới đang phát (bài đã đổi).
    expect(await page.evaluate(() => (document.querySelector("[data-featured-wash]") as HTMLElement).style.getPropertyValue("--feat-accent"))).not.toBe(accent0);
    await expect.poll(() => section.getAttribute("data-player-album"), { timeout: 20_000 }).not.toBe(album0);
    await expect(section).toHaveAttribute("data-player-status", "playing", { timeout: 20_000 });
    // Bấm vào bìa đang chọn (giữa) không đổi đĩa.
    const centre = (await pos(1))!;
    const t1 = await title.textContent();
    await page.mouse.click(centre.x, centre.y);
    await page.waitForTimeout(500);
    await expect(title).toHaveText(t1!);
  });

  test("tạm dừng thủ công thì không tự phát lại; đổi đĩa hoặc ra rồi vào lại cảnh thì phát; ra khỏi cảnh thì dừng", async ({ page }) => {
    test.setTimeout(120_000);
    await stubAudio(page);
    await page.goto("/");
    await expect(page.locator("canvas")).toHaveCount(1, { timeout: 15_000 });
    await page.mouse.click(5, 5);
    await toFeatured(page);
    const section = page.locator('[data-scene="featured"]');
    await expect(section).toHaveAttribute("data-player-status", "playing", { timeout: 25_000 });
    await section.getByRole("button", { name: /Tạm dừng/ }).click();
    await expect(section).toHaveAttribute("data-player-status", "paused");
    await page.waitForTimeout(1500);
    await expect(section).toHaveAttribute("data-player-status", "paused"); // không giành quyền của người dùng
    // Đổi đĩa -> tự phát đĩa mới.
    const album0 = await section.getAttribute("data-player-album");
    await section.getByRole("button", { name: "Đĩa tiếp theo" }).click();
    await expect.poll(() => section.getAttribute("data-player-album"), { timeout: 20_000 }).not.toBe(album0);
    await expect(section).toHaveAttribute("data-player-status", "playing", { timeout: 20_000 });
    // Ra khỏi cảnh -> giảm dần rồi dừng.
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(section).toHaveAttribute("data-player-status", "idle", { timeout: 10_000 });
    // Vào lại -> phát lại.
    await toFeatured(page);
    await expect(section).toHaveAttribute("data-player-status", "playing", { timeout: 25_000 });
  });

  test("bấm › liên tiếp 3 lần: kết thúc đúng đĩa thứ tư, vòng về giữa, nhạc của đĩa đó, không kẹt trạng thái", async ({ page }) => {
    test.setTimeout(120_000);
    await stubAudio(page);
    await page.goto("/");
    await expect(page.locator("canvas")).toHaveCount(1, { timeout: 15_000 });
    await page.mouse.click(5, 5);
    await toFeatured(page);
    const section = page.locator('[data-scene="featured"]');
    await expect(section).toHaveAttribute("data-player-status", "playing", { timeout: 25_000 });
    const dots = section.getByRole("group", { name: "Chọn đĩa nổi bật" }).getByRole("button");
    const names = await dots.evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")!));
    const next = section.getByRole("button", { name: "Đĩa tiếp theo" });
    await next.click();
    await next.click();
    await next.click();
    const title = section.getByRole("heading", { level: 3 });
    await expect(title).toHaveText(names[3].split(" — ")[0]);
    await expect(dots.nth(3)).toHaveAttribute("aria-current", "true");
    // Bìa thứ tư về đúng giữa khung.
    await expect.poll(async () => Math.abs(((await page.evaluate(() => window.__MATB_COVER_POS?.(3) ?? null)) ?? { x: 0 }).x - 720), { timeout: 8_000 }).toBeLessThan(6);
    // Nhạc: cuối cùng phát đúng đĩa thứ tư (không kẹt "loading" / không phát đĩa trung gian).
    await expect(section).toHaveAttribute("data-player-status", "playing", { timeout: 25_000 });
    const a3 = await section.getAttribute("data-player-album");
    await page.waitForTimeout(2500);
    expect(await section.getAttribute("data-player-album")).toBe(a3);
    await expect(section).toHaveAttribute("data-player-status", "playing");
    await next.click();
    await expect(dots.nth(4)).toHaveAttribute("aria-current", "true");
    await expect.poll(() => section.getAttribute("data-player-album"), { timeout: 20_000 }).not.toBe(a3);
  });

  test.describe("giảm chuyển động", () => {
    test.use({ reducedMotion: "reduce" });
    test("băng chuyền CSS chỉ chuyển mờ (tên + bìa), vẫn tự phát sau cử chỉ đầu và có nút Bật âm thanh trước đó", async ({ page }) => {
      test.setTimeout(60_000);
      await stubAudio(page);
      await page.goto("/");
      await expect(page.locator("canvas")).toHaveCount(0);
      const section = page.locator('[data-scene="featured"]');
      await section.scrollIntoViewIfNeeded();
      await expect(section.getByRole("button", { name: /Bật âm thanh/ })).toBeVisible();
      expect(await status(page)).toBe("idle");
      await section.getByRole("button", { name: "Đĩa tiếp theo" }).click(); // cử chỉ đầu tiên
      const live = section.locator("article:not([hidden])");
      await expect(live).toHaveClass(/feat-in/);
      expect(await live.evaluate((el) => getComputedStyle(el).animationName)).toBe("fade-in"); // chỉ mờ, không trồi
      // Bìa phẳng: chỉ chuyển opacity (không trượt/đổi tỉ lệ).
      const prop = await section.locator("div.cursor-pointer").first().evaluate((el) => getComputedStyle(el).transitionProperty);
      expect(prop).toBe("opacity");
      await expect(section).toHaveAttribute("data-player-status", "playing", { timeout: 20_000 });
      await expect(section.getByRole("button", { name: /Bật âm thanh/ })).toHaveCount(0);
      await expect(section.locator(".feat-out")).toHaveCount(0, { timeout: 3000 }); // bản "ma" tự dọn
    });
  });
});
