import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

process.env.TZ = "Asia/Ho_Chi_Minh";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: {
    environment: "jsdom",
    include: ["tests/unit/**/*.test.{ts,tsx}"],
    exclude: ["tests/e2e/**", "node_modules/**"],
  },
});
