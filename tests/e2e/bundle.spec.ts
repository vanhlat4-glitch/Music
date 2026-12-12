import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";

// Dấu hiệu nhận biết mã three / GSAP trong một chunk JS (không phụ thuộc tên file băm).
const FAMILIES = { three: /WebGLRenderer/, gsap: /ScrollTrigger/ };
const HEAVY = Object.values(FAMILIES);

async function heavyChunks(page: Page, path: string) {
  const scripts = new Set<string>();
  page.on("response", (res) => {
    const url = res.url();
    if (/\.js(\?|$)/.test(url)) scripts.add(url);
  });
  await page.goto(path, { waitUntil: "networkidle" });
  const hits: string[] = [];
  const families = new Set<string>();
  for (const url of scripts) {
    const res = await page.request.get(url);
    const body = await res.text();
    if (HEAVY.some((re) => re.test(body))) hits.push(url);
    for (const [name, re] of Object.entries(FAMILIES)) if (re.test(body)) families.add(name);
  }
  return { total: scripts.size, hits, families };
}

test.describe("bundle 3D chỉ ở trang chủ và (khi mở) phòng nghe của trang chi tiết đĩa", () => {
  for (const path of ["/dia/link-hoang-thuy-linh", "/cua-hang", "/gio-hang", "/thanh-toan", "/nghe-si", "/nghe-si/hoang-thuy-linh", "/gioi-thieu", "/yeu-thich"]) {
    test(`${path} không tải chunk three/GSAP`, async ({ page }) => {
      const { total, hits } = await heavyChunks(page, path);
      expect(total).toBeGreaterThan(0);
      expect(hits).toEqual([]);
    });
  }
});

test("đối chứng: trang chủ tải cả chunk three lẫn GSAP (bộ dò hoạt động)", async ({ page }) => {
  const { families } = await heavyChunks(page, "/");
  expect([...families].sort()).toEqual(["gsap", "three"]);
});

test("trang chi tiết đĩa kể cả khi mở phòng nghe vẫn không nạp chunk three/GSAP nặng", async ({ page }) => {
  const before = await heavyChunks(page, "/dia/link-hoang-thuy-linh");
  expect(before.families.has("three")).toBe(false);
  const scripts = new Set<string>();
  page.on("response", (res) => {
    if (/\.js(\?|$)/.test(res.url())) scripts.add(res.url());
  });
  await page.getByTestId("listen-cta").click();
  await expect(page.getByTestId("listening-overlay")).toBeVisible();
  await page.waitForTimeout(500);
  for (const url of scripts) {
    const body = await (await page.request.get(url)).text();
    expect(FAMILIES.three.test(body)).toBe(false);
  }
});

test.describe("bộ đo FPS ?fps=1", () => {
  test("không có tham số thì không có lớp phủ", async ({ page }) => {
    await page.goto("/dia/link-hoang-thuy-linh");
    await page.waitForTimeout(500);
    await expect(page.locator("[data-fps-meter]")).toHaveCount(0);
  });

  test("có ?fps=1 thì hiện lớp phủ FPS (trong phòng nghe)", async ({ page }) => {
    await page.goto("/dia/link-hoang-thuy-linh?fps=1");
    await page.getByTestId("listen-cta").click();
    await expect(page.locator("[data-fps-meter]")).toBeVisible();
    await expect(page.locator("[data-fps-meter]")).toContainText("FPS");
  });
});

test.describe("chặn index khi deploy", () => {
  for (const path of ["/", "/cua-hang", "/dia/link-hoang-thuy-linh", "/gio-hang", "/nghe-si", "/khong-ton-tai", "/robots.txt"]) {
    test(`X-Robots-Tag trên ${path}`, async ({ request }) => {
      const res = await request.get(path);
      expect(res.headers()["x-robots-tag"]).toBe("noindex, nofollow");
    });
  }

  for (const path of ["/", "/cua-hang"]) {
    test(`meta robots noindex trong HTML ${path}`, async ({ request }) => {
      const html = await (await request.get(path)).text();
      expect(html).toMatch(/<meta name="robots" content="[^"]*noindex/);
    });
  }

  test("robots.txt Disallow: /", async ({ request }) => {
    const res = await request.get("/robots.txt");
    expect(res.status()).toBe(200);
    const text = await res.text();
    expect(text).toMatch(/User-Agent: \*/i);
    expect(text).toContain("Disallow: /");
  });
});
