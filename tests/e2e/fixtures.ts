import { test as base, expect } from "@playwright/test";

/**
 * `test` cho các spec thương mại (giỏ, thanh toán, cửa hàng, chi tiết đĩa): tắt canvas WebGL 3D.
 * Trong Chromium headless WebGL chạy bằng SwiftShader (phần mềm) và ăn hết CPU khi nhiều worker chạy
 * song song. Cảnh 3D đã có spec riêng ở project `webgl` (home/listening) nên ở đây dùng ảnh bìa tĩnh dự phòng.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(() => {
      (window as unknown as { __MATB_NO_WEBGL: boolean }).__MATB_NO_WEBGL = true;
    });
    await use(page);
  },
});

export { expect };
