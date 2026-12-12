import { defineConfig, devices } from "@playwright/test";

// Cổng riêng cho e2e, tránh đụng dev server người dùng chạy ở 3000/3001.
const PORT = 3210;
const DEV = process.env.E2E_DEV === "1";
const WEBGL_SPECS = /(home|listening)\.spec\.ts/;

export default defineConfig({
  testDir: "./tests/e2e",
  reporter: "list",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    // Spec thương mại: canvas 3D đã tắt (xem fixtures.ts) nên chạy song song được.
    // Số worker giới hạn bằng cờ --workers (mặc định 3 khi chạy `npm run e2e`).
    {
      name: "chromium",
      testIgnore: WEBGL_SPECS,
      fullyParallel: true,
      use: { ...devices["Desktop Chrome"] },
    },
    // Spec có canvas WebGL phần mềm (SwiftShader) rất tốn CPU: tuần tự từng file, KHÔNG phụ thuộc
    // project chromium (để một test hỏng bên kia không làm các spec này "did not run").
    {
      name: "webgl",
      testMatch: WEBGL_SPECS,
      fullyParallel: false,
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    // Mặc định: build production riêng (.next-e2e) rồi `next start` -> không có cold compile.
    // E2E_DEV=1 (npm run e2e:dev): chạy `next dev`.
    command: DEV
      ? `npx next dev --port ${PORT}`
      : process.env.E2E_SKIP_BUILD === "1"
        ? `npx next start --port ${PORT}`
        : `npm run build && npx next start --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    env: { NEXT_DIST_DIR: ".next-e2e" },
    reuseExistingServer: false,
    timeout: 300_000,
    stdout: "pipe",
  },
});
