import { defineConfig } from "@playwright/test";

// CI makinesinde ekran kartı yok: Edge, yazılımsal WebGL'i (SwiftShader) yalnız bu bayraklarla açar.
// Yerelde aynı koşul: CI=1 npm run e2e:web
const ci = !!process.env.CI;
const softwareGL = { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] };

// Tarayıcı modu E2E (ADR-019): backend YOK — derlenmiş site statik sunulur, derleme/çalıştırma tarayıcıda.
export default defineConfig({
  testDir: "e2e-web",
  workers: 1,
  forbidOnly: ci, // unutulan test.only yayın kapısını delmesin
  fullyParallel: ci, // --shard testleri dosyaya göre değil tek tek bölsün (3 dosya: biri boş kalıyordu)
  retries: ci ? 1 : 0, // ikinci denemede geçen test raporda "flaky" görünür
  timeout: 180_000,
  expect: { timeout: 30_000 },
  reporter: [["list"]],
  webServer: {
    command: "npx vite preview --host 127.0.0.1 --port 4173 --strictPort",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: false,
  },
  use: {
    baseURL: "http://127.0.0.1:4173",
    headless: true,
    viewport: { width: 1280, height: 900 },
    trace: "retain-on-failure",
  },
  // Varsayılan Edge; Firefox ve WebKit (Safari motoru) `npm run e2e:web:all` ile.
  projects: [
    { name: "edge", use: { browserName: "chromium", channel: "msedge", launchOptions: ci ? softwareGL : {} } },
    { name: "firefox", use: { browserName: "firefox" } },
    // Playwright'ın Windows WebKit'inde OffscreenCanvas yok (gerçek Safari 17+'da var): yalnız çizim gerektirmeyenler
    { name: "webkit", use: { browserName: "webkit" }, grep: /@tum-tarayicilar/ },
  ],
});
