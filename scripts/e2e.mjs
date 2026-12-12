// Chạy e2e: build production riêng một lần (trừ --dev / E2E_DEV=1), rồi 2 pha tuần tự:
//   1) project chromium (thương mại, 3D tắt) - 3 worker
//   2) project webgl (SwiftShader) - 1 worker
// Pha 2 luôn chạy dù pha 1 hỏng; exit code != 0 nếu một pha hỏng. Tham số thêm (vd. `checkout.spec.ts`,
// `-g "gio hang"`) được chuyển nguyên dạng (mảng, không ghép chuỗi) cho cả hai pha.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import net from "node:net";

const PORT = 3210;
const dev = process.argv.includes("--dev") || process.env.E2E_DEV === "1";
const extra = process.argv.slice(2).filter((a) => a !== "--dev");
const require = createRequire(import.meta.url);
const playwrightCli = require.resolve("@playwright/test/cli");
const nextBin = require.resolve("next/dist/bin/next");

let child = null;
let interrupted = false;
for (const sig of ["SIGINT", "SIGTERM", "SIGBREAK"]) {
  process.on(sig, () => {
    interrupted = true;
    // Chuyển tín hiệu cho playwright để nó tự dọn webServer (next start) trước khi thoát.
    if (child) child.kill(sig === "SIGBREAK" ? "SIGTERM" : sig);
    else process.exit(130);
  });
}

const run = (args, env = {}) =>
  new Promise((resolve) => {
    child = spawn(process.execPath, args, { stdio: "inherit", env: { ...process.env, ...env } });
    child.on("exit", (code, signal) => {
      child = null;
      resolve(code ?? (signal ? 130 : 1));
    });
    child.on("error", () => resolve(1));
  });

const portInUse = () =>
  new Promise((resolve) => {
    const s = net.connect({ port: PORT, host: "127.0.0.1" });
    s.once("connect", () => (s.destroy(), resolve(true)));
    s.once("error", () => resolve(false));
  });

if (await portInUse()) {
  console.error(
    `[e2e] Cổng ${PORT} đang bị chiếm (có thể là server e2e cũ còn sót sau khi bị ngắt). ` +
      `Hãy tắt tiến trình đó rồi chạy lại, ví dụ: netstat -ano | findstr :${PORT}  rồi  taskkill /F /T /PID <pid>. ` +
      `Script không tự kill tiến trình lạ.`,
  );
  process.exit(1);
}

const env = { E2E_DEV: dev ? "1" : "" };
if (!dev) {
  const b = await run([nextBin, "build"], { NEXT_DIST_DIR: ".next-e2e" });
  if (b !== 0 || interrupted) process.exit(b || 130);
  env.E2E_SKIP_BUILD = "1";
}
// --pass-with-no-tests: bộ lọc file/tên chỉ khớp ở một project thì pha còn lại không tính là lỗi.
const phase = (project, workers) => [playwrightCli, "test", `--project=${project}`, `--workers=${workers}`, "--pass-with-no-tests", ...extra];
const a = await run(phase("chromium", 3), env);
const b = interrupted ? 130 : await run(phase("webgl", 1), env);
console.log(`\n[e2e] chromium: ${a === 0 ? "PASS" : "FAIL"}, webgl: ${b === 0 ? "PASS" : "FAIL"}`);
process.exit(a || b);
