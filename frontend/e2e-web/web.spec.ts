import { type Page, expect, test } from "@playwright/test";

const BG = [26, 26, 31];
const near = (a: number[], b: number[], tol: number) => a.every((v, i) => Math.abs(v - b[i]) <= tol);
/** Işık ve malzeme örneğinin merkezi — yerel GPU referansı (MinGW + gerçek OpenGL, 2026-12-02 ölçüldü) */
const REF_ISIK_MERKEZ = [178, 45, 45];
let n = 0;
const uniqueName = (p: string) => `${p}-${Date.now().toString(36)}-${n++}`;
const terminal = (page: Page) => page.locator(".xterm-rows");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

// Tanıtım turu kendi testlerinde (learn.spec.ts); burada ilk girişte açılıp araya girmesin
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("oglide.tour", "done"));
});

/** Araç çubuğundaki tema seçiciden tema seçer. */
async function pickTheme(page: Page, label: string) {
  await page.getByRole("button", { name: /^Tema: / }).click();
  await page.getByRole("listbox", { name: "Temalar" }).getByRole("option", { name: label }).click();
  await expect(page.getByRole("button", { name: `Tema: ${label}` })).toBeVisible();
}

async function openWeb(page: Page) {
  await page.goto("/");
  await expect(page.getByText(/Tarayıcı modu/)).toBeVisible();
}

async function createProject(page: Page, name: string, example?: string) {
  await page.getByRole("button", { name: "Yeni proje" }).click();
  const d = page.getByRole("dialog", { name: "Yeni proje" });
  await d.getByLabel("Proje adı").fill(name);
  if (example) await d.getByLabel("Örnek").selectOption({ label: example });
  await d.getByRole("button", { name: "Oluştur" }).click();
  await expect(d).toBeHidden();
  await expect(page.locator(".monaco-editor").first()).toBeVisible();
}

/** Editöre metin ekler. Firefox'ta Playwright'ın insertText'i Monaco'da metni iki kez ekliyor (test aracı
 *  tuhaflığı; gerçek yazma etkilenmez) — orada gerçek tuş vuruşları kullanılır. */
async function insertCode(page: Page, text: string) {
  if (test.info().project.name === "firefox") {
    // Gerçek yazmada Monaco parantez/tırnak kapatır ve girinti ekler; satır satır yazıp otomatik ekleri sileriz
    const lines = text.split("\n");
    for (const [i, line] of lines.entries()) {
      if (line) await page.keyboard.type(line);
      await page.keyboard.press("Shift+End");
      await page.keyboard.press("Delete");
      if (i < lines.length - 1) await page.keyboard.press("Enter");
    }
  } else {
    await page.keyboard.insertText(text);
  }
}

/** Canvas'ta yatay bir satır: beyaz (çizgi) piksel oranı ve kesik sayısı — glLineStipple doğrulaması için. */
async function canvasRow(page: Page, yFrac: number): Promise<{ lit: number; runs: number }> {
  const png = (await page.getByLabel(/Program penceresi/).screenshot()).toString("base64");
  return page.evaluate(async ([b64, yf]) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = new OffscreenCanvas(img.width, img.height);
    const ctx = c.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    // Çizgi x ∈ [-0.9, 0.9] NDC → genişliğin %5–%95'i
    const x0 = Math.round(img.width * 0.05), x1 = Math.round(img.width * 0.95);
    const d = ctx.getImageData(x0, Math.round(img.height * (yf as number)), x1 - x0, 1).data;
    let lit = 0, runs = 0, prev = false;
    for (let i = 0; i < x1 - x0; i++) {
      const on = d[i * 4] > 128 && d[i * 4 + 1] > 128 && d[i * 4 + 2] > 128;
      if (on) lit++;
      if (on && !prev) runs++;
      prev = on;
    }
    return { lit: lit / (x1 - x0), runs };
  }, [png, yFrac] as const);
}

async function showTerminal(page: Page) {
  await page.getByRole("tab", { name: "Terminal" }).click();
}

/** Canvas ekran görüntüsündeki merkez piksel (program OffscreenCanvas'ta; doğrudan okunamaz). */
async function canvasCenter(page: Page): Promise<number[]> {
  const png = (await page.getByLabel(/Program penceresi/).screenshot()).toString("base64");
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = new OffscreenCanvas(img.width, img.height);
    const ctx = c.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    return [...ctx.getImageData(img.width >> 1, img.height >> 1, 1, 1).data.slice(0, 3)];
  }, png);
}

test("kurulumsuz: tarayıcıda derler, ziyaretçinin GPU'sunda çizer", async ({ page }) => {
  await openWeb(page);
  await createProject(page, uniqueName("ucgen"));
  await button(page, "Çalıştır").click(); // kaydet → derle (tarayıcıda clang) → çalıştır
  await expect(page.getByRole("tab", { name: "Görüntü" })).toHaveAttribute("aria-selected", "true", { timeout: 120_000 });
  await expect(page.getByLabel(/Program penceresi/)).toBeVisible();
  // Başlangıç: turuncu dolu üçgen (masaüstü GPU referansı 255,128,0)
  await expect.poll(async () => near(await canvasCenter(page), [255, 128, 0], 12), { timeout: 20_000 }).toBe(true);
  await showTerminal(page);
  await expect(terminal(page)).toContainText("clang → WebAssembly");
  await button(page, "Durdur").click();
  await expect(terminal(page)).toContainText("Program durduruldu");
});

test("sonsuz döngü sayfayı dondurmaz; Durdur anında çalışır", async ({ page }) => {
  await openWeb(page);
  await createProject(page, uniqueName("dongu"));
  await page.locator(".monaco-editor .view-lines").first().click();
  await page.keyboard.press("Control+A");
  await insertCode(page, '#include <stdio.h>\nint main(void) { printf("basladi\\n"); for (;;) {} }\n');
  await button(page, "Çalıştır").click();
  await expect(page.getByRole("status")).toHaveText("Çalışıyor…", { timeout: 120_000 });
  // Ana iş parçacığı serbest: arayüz tepki veriyor
  await page.getByRole("tab", { name: "Terminal" }).click();
  await expect(terminal(page)).toContainText("basladi");
  const t0 = Date.now();
  await button(page, "Durdur").click();
  await expect(terminal(page)).toContainText("Program durduruldu");
  expect(Date.now() - t0).toBeLessThan(3000);
  await expect(button(page, "Çalıştır")).toBeEnabled();
});

test("sonsuz printf seli sekmeyi kilitlemez: Durdur anında çalışır, çıktı 1 MB'ta kesilir", async ({ page }) => {
  await openWeb(page);
  await createProject(page, uniqueName("sel"));
  await page.locator(".monaco-editor .view-lines").first().click();
  await page.keyboard.press("Control+A");
  await insertCode(page, '#include <stdio.h>\nint main(void) { for (;;) printf("cok uzun bir satir cikti 0123456789\\n"); }\n');
  await button(page, "Çalıştır").click();
  await expect(page.getByRole("status")).toHaveText("Çalışıyor…", { timeout: 120_000 });
  await page.waitForTimeout(5000); // sınır (1 MB) bu sürede çoktan aşılır; eskiden sekme burada boğuluyordu
  const t0 = Date.now();
  await button(page, "Durdur").click();
  await page.getByRole("tab", { name: "Terminal" }).click();
  await expect(terminal(page)).toContainText("çıktı sınırı aşıldı");
  expect(Date.now() - t0).toBeLessThan(3000);
  await expect(button(page, "Çalıştır")).toBeEnabled();
});

test("program belleği 1 GB ile sınırlı: malloc döngüsü NULL alır, program düzgün biter", async ({ page }) => {
  await openWeb(page);
  await createProject(page, uniqueName("bellek"));
  await page.locator(".monaco-editor .view-lines").first().click();
  await page.keyboard.press("Control+A");
  await insertCode(
    page,
    '#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\nint main(void) { size_t n = 0; for (;;) { char *p = malloc(16u << 20); if (!p) break; memset(p, 1, 16u << 20); n++; }\n printf("ayrilan MB: %zu\\n", n * 16); return 0; }\n',
  );
  await button(page, "Çalıştır").click();
  // Çalıştırma başlarken alt panel Görüntü'ye geçer (gizli xterm satır çizmez) ve program hızlı biter:
  // Terminal'i her denemede yeniden seçip oku
  await expect
    .poll(
      async () => {
        await page.getByRole("tab", { name: "Terminal" }).click();
        return terminal(page).innerText();
      },
      { timeout: 120_000 },
    )
    .toMatch(/ayrilan MB: \d+/);
  const mb = Number((await terminal(page).innerText()).match(/ayrilan MB: (\d+)/)![1]);
  expect(mb).toBeGreaterThan(512); // sınır makul: küçük programlar etkilenmez
  expect(mb).toBeLessThanOrEqual(1024);
});

test("klavye ve fare tarayıcıdaki programa ulaşır", async ({ page }) => {
  await openWeb(page);
  await createProject(page, uniqueName("girdi"), "Klavye ve fare (animasyon)");
  await button(page, "Çalıştır").click();
  const canvas = page.getByLabel(/Program penceresi/);
  await expect(canvas).toBeVisible({ timeout: 120_000 });
  await showTerminal(page);
  await expect(terminal(page)).toContainText("Tuşlar:");
  await page.getByRole("tab", { name: "Görüntü" }).click();
  await canvas.click();
  await canvas.press("r");
  await showTerminal(page);
  await expect(terminal(page)).toContainText(/CLICK \d+ \d+/);
  await expect(terminal(page)).toContainText("KEY r");
  await button(page, "Durdur").click();
});

test("derleme hatası Sorunlar paneline düşer", { tag: "@tum-tarayicilar" }, async ({ page }) => {
  await openWeb(page);
  await createProject(page, uniqueName("hata"));
  await page.locator(".monaco-editor .view-lines").first().click();
  await page.keyboard.press("Control+End");
  await insertCode(page, "\nint bozuk = ;\n");
  await button(page, "Derle").click();
  await expect(page.getByRole("tab", { name: /Sorunlar \(\d+\)/ })).toHaveAttribute("aria-selected", "true", { timeout: 120_000 });
  // Satır numarası belirgin etiketle, açıklama herkesin anlayacağı dille + nasıl düzeltilir
  const problem = page.getByRole("button", { name: /Satır \d+.*Burada bir değer yazılmamış \(Düzeltmek için: .*\)/ });
  await expect(problem).toBeVisible();
  await expect(problem.locator(".oglide-line-badge")).toHaveText(/^Satır \d+$/);
  await expect(page.getByTitle("expected expression")).toBeVisible(); // özgün ileti ipucunda

  // Editörde hatalı satırın üzerine gelince Türkçe açıklama + özgün ileti
  await page.locator(".monaco-editor .squiggly-error").first().hover({ force: true });
  // Editörde hatalı satır: tüm satır vurgusu + satır sonunda "N. satırda hata"
  await expect(page.locator(".monaco-editor .oglide-line-error").first()).toBeVisible();
  await expect(page.locator(".oglide-after-error").first()).toContainText("satırda");
  const hover = page.locator(".monaco-hover").filter({ hasText: "Burada bir değer yazılmamış" });
  await expect(hover).toBeVisible({ timeout: 10_000 });
  await expect(hover).toContainText("Düzeltmek için");
  await expect(hover).toContainText("Derleyicinin özgün iletisi: expected expression");
});

async function createModern(page: Page, name: string, example?: string) {
  await page.getByRole("button", { name: "Yeni proje" }).click();
  const d = page.getByRole("dialog", { name: "Yeni proje" });
  await d.getByLabel("Proje adı").fill(name);
  await d.getByLabel(/^Modern/).check();
  if (example) await d.getByLabel("Örnek").selectOption({ label: example });
  await d.getByRole("button", { name: "Oluştur" }).click();
  await expect(d).toBeHidden();
  await expect(page.locator(".monaco-editor").first()).toBeVisible();
}


test("modern: GLFW + shader + VAO/VBO/EBO tarayıcıda; merkez piksel masaüstüyle aynı", async ({ page }) => {
  await openWeb(page);
  await createModern(page, uniqueName("kare"));
  await button(page, "Çalıştır").click();
  await expect(page.getByLabel(/Program penceresi/)).toBeVisible({ timeout: 120_000 });
  // Dönen kare: merkez rengi dönüşten bağımsız (masaüstü GPU referansı 127,0,127)
  await expect.poll(async () => near(await canvasCenter(page), [127, 0, 127], 12), { timeout: 20_000 }).toBe(true);
  await showTerminal(page);
  await expect(terminal(page)).toContainText("GL_VERSION: 3.3 Core");
  await button(page, "Durdur").click();
  await expect(terminal(page)).toContainText("Program durduruldu");
});

test("modern: Küp (perspektif + derinlik testi) çizilir", async ({ page }) => {
  await openWeb(page);
  await createModern(page, uniqueName("kup"), "Küp (statik)");
  await button(page, "Çalıştır").click();
  await expect(page.getByLabel(/Program penceresi/)).toBeVisible({ timeout: 120_000 });
  await expect.poll(async () => near(await canvasCenter(page), BG, 6), { timeout: 20_000 }).toBe(false);
  await showTerminal(page);
  await expect(terminal(page)).not.toContainText("hata");
  await button(page, "Durdur").click();
});

test("modern: shader hatası programın kendi günlüğünde, doğru satırla görünür", async ({ page }) => {
  await openWeb(page);
  await createModern(page, uniqueName("shader"));
  await page.getByRole("list", { name: "Proje dosyaları" }).getByRole("button", { name: "basic.frag", exact: true }).click();
  await page.locator(".monaco-editor .view-lines").first().click();
  await page.keyboard.press("Control+A");
  await insertCode(page, "#version 330 core\nout vec4 FragColor;\nvoid main() { FragColor = vec4(1.0) + yok; }\n");
  await button(page, "Çalıştır").click();
  await showTerminal(page);
  await expect(terminal(page)).toContainText("shaders/basic.frag: shader derleme hatası", { timeout: 120_000 });
  await expect(terminal(page)).toContainText(/0:3: '?yok'?/); // #line ile öğrencinin 3. satırı
  await expect(terminal(page)).toContainText("Program çıkış kodu 1");
});

test("modern: GLFW tuş/fare geri çağırmaları; Escape while döngüsünü bitirir", async ({ page }) => {
  await openWeb(page);
  await createModern(page, uniqueName("glfwgirdi"));
  await page.locator(".monaco-editor .view-lines").first().click();
  await page.keyboard.press("Control+A");
  await insertCode(page, 
    [
      "#include <glad/gl.h>",
      "#include <GLFW/glfw3.h>",
      "#include <stdio.h>",
      "static void key(GLFWwindow *w, int k, int sc, int action, int mods) {",
      "    (void)sc; (void)mods;",
      '    if (action == GLFW_PRESS) printf("KEY %d\\n", k);',
      "    if (k == GLFW_KEY_ESCAPE && action == GLFW_PRESS) glfwSetWindowShouldClose(w, GLFW_TRUE);",
      "}",
      "static void mouse(GLFWwindow *w, int b, int action, int mods) {",
      "    (void)mods; double x, y; glfwGetCursorPos(w, &x, &y);",
      '    if (action == GLFW_PRESS) printf("CLICK %d %.0f %.0f\\n", b, x, y);',
      "}",
      "int main(void) {",
      "    glfwInit();",
      '    GLFWwindow *w = glfwCreateWindow(800, 600, "Girdi", NULL, NULL);',
      "    glfwMakeContextCurrent(w); gladLoadGL(glfwGetProcAddress);",
      "    glfwSetKeyCallback(w, key); glfwSetMouseButtonCallback(w, mouse);",
      '    printf("hazir\\n");',
      "    while (!glfwWindowShouldClose(w)) {",
      "        glClearColor(0.2f, 0.3f, 0.3f, 1.0f); glClear(GL_COLOR_BUFFER_BIT);",
      "        glfwSwapBuffers(w); glfwPollEvents();",
      "    }",
      '    printf("bitti\\n"); glfwTerminate(); return 0;',
      "}",
    ].join("\n"),
  );
  await button(page, "Çalıştır").click();
  const canvas = page.getByLabel(/Program penceresi/);
  await expect(canvas).toBeVisible({ timeout: 120_000 });
  // Viewport + glClear doğru: temizleme rengi (0.2, 0.3, 0.3) → (51, 77, 77)
  await expect.poll(async () => near(await canvasCenter(page), [51, 77, 77], 3), { timeout: 20_000 }).toBe(true);
  await canvas.click();
  await canvas.press("w");
  await canvas.press("Escape");
  await showTerminal(page);
  await expect(terminal(page)).toContainText(/CLICK 0 \d+ \d+/);
  await expect(terminal(page)).toContainText("KEY 87");
  await expect(terminal(page)).toContainText("KEY 256");
  await expect(terminal(page)).toContainText("bitti");
  await expect(terminal(page)).toContainText("Program çıkış kodu 0");
});

test("projeler tarayıcıda saklanır (yenileme sonrası kalır)", { tag: "@tum-tarayicilar" }, async ({ page }) => {
  await openWeb(page);
  const name = uniqueName("kalici");
  await createProject(page, name);
  await page.reload();
  await expect(page.getByText(/Tarayıcı modu/)).toBeVisible();
  await expect(page.getByLabel("Proje", { exact: true }).locator("option", { hasText: name })).toHaveCount(1);
});

test("kod/çıktı bölücüsü sürüklenir (60/40), yenilemede korunur, çift tıkla yarıya döner", { tag: "@tum-tarayicilar" }, async ({ page }) => {
  await openWeb(page);
  await createProject(page, uniqueName("bolucu"));
  const sep = page.getByRole("separator", { name: "Kod ve çıktı bölücüsü" });
  const heights = async () => {
    const c = (await page.getByTestId("code-area").boundingBox())!.height;
    const o = (await page.getByTestId("output-area").boundingBox())!.height;
    return c / (c + o);
  };
  expect(await heights()).toBeCloseTo(0.5, 1);

  const main = (await page.getByRole("main").boundingBox())!;
  const box = (await sep.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, main.y + main.height * 0.6, { steps: 8 });
  await page.mouse.up();
  await expect(sep).toHaveAttribute("aria-valuenow", "60");
  expect(await heights()).toBeCloseTo(0.6, 1);

  await page.reload();
  await expect(page.getByRole("separator", { name: "Kod ve çıktı bölücüsü" })).toHaveAttribute("aria-valuenow", "60");

  await page.getByRole("separator", { name: "Kod ve çıktı bölücüsü" }).dblclick();
  await expect(page.getByRole("separator", { name: "Kod ve çıktı bölücüsü" })).toHaveAttribute("aria-valuenow", "50");
});

test("ilk derlemede derleyici indirme ilerlemesi durum çubuğunda görünür, bitince kaybolur", async ({ page }) => {
  test.skip(test.info().project.name !== "edge", "ağ yavaşlatma CDP ile; yalnız Chromium");
  // Yavaş bağlantı taklidi (~25 MB/sn): yerel sunucuda indirme göz açıp kapayana kadar biterdi
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 20,
    downloadThroughput: 25 * 1024 * 1024,
    uploadThroughput: 1024 * 1024,
  });
  await openWeb(page);
  await createProject(page, uniqueName("indir"));
  await button(page, "Çalıştır").click();
  const bar = page.getByRole("progressbar", { name: "Derleyici indiriliyor" });
  await expect(bar).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/yalnız ilk seferde\) %\d+/)).toBeVisible();
  await expect(page.getByLabel(/Program penceresi/)).toBeVisible({ timeout: 120_000 });
  await expect(bar).toBeHidden();
});

test("OffscreenCanvas'sız tarayıcı açılışta uyarılır; çalıştırma boş ekran yerine hata verir", { tag: "@tum-tarayicilar" }, async ({ page }) => {
  // Desteklemeyen tarayıcıyı taklit et (Edge/Firefox'ta); Playwright WebKit'te zaten yok
  await page.addInitScript(() => {
    delete (HTMLCanvasElement.prototype as { transferControlToOffscreen?: unknown }).transferControlToOffscreen;
  });
  await openWeb(page);
  await expect(page.getByRole("alert").filter({ hasText: "eksik: OffscreenCanvas" })).toBeVisible();
  await createProject(page, uniqueName("destek"));
  await button(page, "Çalıştır").click();
  await expect(page.getByRole("tab", { name: "Terminal" })).toHaveAttribute("aria-selected", "true", { timeout: 120_000 });
  await expect(terminal(page)).toContainText("OffscreenCanvas desteklemiyor");
  await expect(page.getByRole("status")).toHaveText("Hazır");
});


test("bir kez açılıp derlendikten sonra internet olmadan da açılır, derler ve çalışır", async ({ page, context }) => {
  await openWeb(page);
  await page.evaluate(() => navigator.serviceWorker.ready); // önbellekleyici etkin
  await createProject(page, uniqueName("cevrimdisi"));
  await button(page, "Çalıştır").click(); // derleyici indirilir → önbelleğe girer
  await expect(page.getByLabel(/Program penceresi/)).toBeVisible({ timeout: 120_000 });
  await button(page, "Durdur").click();

  await context.setOffline(true);
  try {
    await page.reload();
    await expect(page.getByText(/Tarayıcı modu/)).toBeVisible();
    await page.getByRole("button", { name: "Yeni proje" }).click();
    const d = page.getByRole("dialog", { name: "Yeni proje" });
    await d.getByLabel("Proje adı").fill(uniqueName("internetsiz"));
    await d.getByRole("button", { name: "Oluştur" }).click();
    await expect(page.locator(".monaco-editor").first()).toBeVisible();
    await button(page, "Çalıştır").click();
    await expect.poll(async () => near(await canvasCenter(page), [255, 128, 0], 12), { timeout: 60_000 }).toBe(true);
  } finally {
    await context.setOffline(false);
  }
});

test("yayınlanan sayfada CSP var; editör, derleme ve çalıştırma politikayı ihlal etmez", async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { __csp: string[] }).__csp = [];
    document.addEventListener("securitypolicyviolation", (e) =>
      (window as unknown as { __csp: string[] }).__csp.push(`${e.violatedDirective} ${e.blockedURI}`),
    );
  });
  await openWeb(page);
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content");
  // Yönergeler tek tek: bazı güvenlik yazılımları (ör. Kaspersky) politikaya kendi adreslerini ekliyor
  const directive = (name: string) => (csp ?? "").split(";").map((d) => d.trim().split(/\s+/)).find((d) => d[0] === name) ?? [];
  expect(directive("script-src")).toEqual(expect.arrayContaining(["'self'", "'wasm-unsafe-eval'"]));
  expect(directive("script-src")).not.toContain("'unsafe-eval'");
  expect(directive("object-src")).toEqual(["object-src", "'none'"]);
  await createProject(page, uniqueName("csp"));
  await button(page, "Çalıştır").click();
  await expect(page.getByLabel(/Program penceresi/)).toBeVisible({ timeout: 120_000 });
  await button(page, "Durdur").click();
  expect(await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp)).toEqual([]);
});

test("yeni sürüm yayınlanınca önbellekteki eski sürüm dosyaları silinir, güncel olanlar kalır", async ({ page }) => {
  await openWeb(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  // Önceki bir yayından kalmış gibi duran dosya; güncel sürümün ana betiği önbellekte olmalı
  const stale = await page.evaluate(async () => {
    const c = await caches.open("oglide-v1");
    const url = new URL("assets/index-ESKISURUM.js", location.href).href;
    await c.put(url, new Response("// eski", { headers: { "Content-Type": "text/javascript" } }));
    return url;
  });
  const mainScript = await page.evaluate(() => (document.querySelector('script[src*="assets/index-"]') as HTMLScriptElement).src);
  const manifest: string[] = await (await page.request.get("asset-manifest.json")).json();
  expect(manifest).toContain(mainScript.split("/assets/")[1]);

  await page.reload(); // sayfa ağdan gelir → manifestte olmayan girdiler silinir
  await expect(page.getByText(/Tarayıcı modu/)).toBeVisible();
  const has = (u: string) => page.evaluate(async (x) => !!(await (await caches.open("oglide-v1")).match(x)), u);
  await expect.poll(() => has(stale)).toBe(false);
  expect(await has(mainScript)).toBe(true);
});

test("glLineStipple ve glShadeModel(GL_FLAT): masaüstü GPU ile aynı sonuç", async ({ page }) => {
  // İnce çizgiler ölçülür: tuval 1:1 gösterilsin (küçültmede 1–2 px çizgi komşu piksellerle karışır)
  await page.setViewportSize({ width: 1400, height: 1800 });
  await openWeb(page);
  await createProject(page, uniqueName("desen"), "Çizgi deseni ve düz gölgeleme (statik)");
  await button(page, "Çalıştır").click();
  await expect(page.getByLabel(/Program penceresi/)).toBeVisible({ timeout: 120_000 });
  // GL_FLAT: üçgen son köşesinin rengi (masaüstü referansı 0,0,255)
  await expect.poll(async () => near(await canvasCenter(page), [0, 0, 255], 12), { timeout: 20_000 }).toBe(true);
  // 0x00FF × 4: 32 px çizgi / 32 px boşluk → satırın ~yarısı dolu, ~12 kesik (masaüstü: %51, 12)
  const row = await canvasRow(page, (1 + 0.55) / 2);
  expect(row.lit).toBeGreaterThan(0.4);
  expect(row.lit).toBeLessThan(0.62);
  expect(row.runs).toBeGreaterThanOrEqual(10);
  expect(row.runs).toBeLessThanOrEqual(13);
});

test("klasik Legacy programı (windows.h koruması, gl/glu/glut başlıkları, GL_FLAT, desenli GL_LINE_LOOP) derlenir ve çizer", async ({ page }) => {
  await openWeb(page);
  await createProject(page, uniqueName("klasik"));
  await page.locator(".monaco-editor .view-lines").first().click();
  await page.keyboard.press("Control+A");
  await page.keyboard.press("Delete");
  await insertCode(page, [
    "#ifdef _WIN32",
    "#include <windows.h>",
    "#endif",
    "#include <GL/gl.h>",
    "#include <GL/glu.h>",
    "#include <GL/glut.h>",
    "#include <stdlib.h>",
    "static void kare(void) { glBegin(GL_LINE_LOOP); glVertex2f(-30, -30); glVertex2f(30, -30); glVertex2f(30, 30); glVertex2f(-30, 30); glEnd(); }",
    "static void display(void) {",
    "glClear(GL_COLOR_BUFFER_BIT); glColor3f(1, 1, 1); glLoadIdentity(); kare();",
    "glEnable(GL_LINE_STIPPLE); glLineStipple(1, 0xF0F0); glLoadIdentity(); glScalef(0.5f, 0.5f, 1); kare(); glDisable(GL_LINE_STIPPLE);",
    "glFlush(); }",
    "static void reshape(int w, int h) { glViewport(0, 0, (GLsizei)w, (GLsizei)h); glMatrixMode(GL_PROJECTION); glLoadIdentity();",
    "glOrtho(-50, 50, -50, 50, -1, 1); glMatrixMode(GL_MODELVIEW); }",
    "static void keyboard(unsigned char key, int x, int y) { (void)x; (void)y; if (key == 27) exit(0); }",
    "int main(int argc, char **argv) { glutInit(&argc, argv); glutInitDisplayMode(GLUT_SINGLE | GLUT_RGB);",
    "glutInitWindowSize(500, 500); glutInitWindowPosition(100, 100); glutCreateWindow(argv[0]);",
    "glClearColor(0, 0, 0, 0); glShadeModel(GL_FLAT);",
    "glutDisplayFunc(display); glutReshapeFunc(reshape); glutKeyboardFunc(keyboard); glutMainLoop(); return 0; }",
    "",
  ].join("\n"));
  await button(page, "Çalıştır").click();
  await expect(page.getByLabel(/Program penceresi/)).toBeVisible({ timeout: 120_000 });
  await expect(page.getByRole("tab", { name: /Sorunlar \(0\)/ })).toBeVisible();
  // Dış kare düz: kenar satırı (y = 30 → %20 yukarıdan) beyaz; iç kare desenli: kenarı (y = 15 → %35) kesik kesik
  // 1 px'lik keskin çizgiler: hedef satırın ±3 px çevresinde en çok dolu satırı al
  const bestRow = async (fy: number) => {
    const rows = await Promise.all([-3, -2, -1, 0, 1, 2, 3].map((d) => canvasRow(page, fy + d / 500)));
    return rows.sort((a, b) => b.lit - a.lit)[0];
  };
  await expect.poll(async () => (await bestRow(0.5 - 0.3)).runs, { timeout: 20_000 }).toBe(1);
  expect((await bestRow(0.5 - 0.15)).runs).toBeGreaterThan(3);
});


test("GLAUX (eski kitap örnekleri): tarayıcıda derlenir, masaüstüyle aynı çizer", async ({ page }) => {
  await openWeb(page);
  await createProject(page, uniqueName("glaux"), "GLAUX (eski kitap örnekleri) (statik)");
  // #include satırlarında kütüphane durumu
  await expect(page.locator(".oglide-inc-ok").filter({ hasText: "GLAUX" })).toBeVisible();
  await expect(page.locator(".oglide-inc-partial").filter({ hasText: "Windows" })).toBeVisible(); // #ifdef _WIN32 içinde: atlanır
  await button(page, "Çalıştır").click();
  await expect(page.getByLabel(/Program penceresi/)).toBeVisible({ timeout: 120_000 });
  await expect(page.getByRole("tab", { name: /Sorunlar \(0\)/ })).toBeVisible();
  // Ortadaki dolu küre (masaüstü referansı 255,204,0)
  await expect.poll(async () => near(await canvasCenter(page), [255, 204, 0], 12), { timeout: 20_000 }).toBe(true);
});

test("tema: Sakura (toz pembe) seçilir, editör ve sayfa renkleri değişir, yenilemede korunur", { tag: "@tum-tarayicilar" }, async ({ page }) => {
  await openWeb(page);
  await createProject(page, uniqueName("tema"));
  const bodyBg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const editorBg = () => page.evaluate(() => getComputedStyle(document.querySelector(".monaco-editor .monaco-editor-background")!).backgroundColor);
  expect(await bodyBg()).toBe("rgb(15, 23, 42)"); // standart (koyu)

  await pickTheme(page, "Sakura (toz pembe)");
  await expect.poll(bodyBg).toBe("rgb(255, 244, 248)");
  await expect.poll(editorBg).toBe("rgb(255, 247, 250)");

  await page.reload();
  await expect(page.getByRole("button", { name: "Tema: Sakura (toz pembe)" })).toBeVisible();
  await expect.poll(bodyBg).toBe("rgb(255, 244, 248)");

  await pickTheme(page, "Standart (koyu)");
  await expect.poll(bodyBg).toBe("rgb(15, 23, 42)");
});


test("tema değişince terminal renkleri de hemen değişir", { tag: "@tum-tarayicilar" }, async ({ page }) => {
  await openWeb(page);
  await createProject(page, uniqueName("terminal-tema"));
  await page.getByRole("tab", { name: "Terminal" }).click();
  const termBg = () => page.evaluate(() => getComputedStyle(document.querySelector(".xterm-scrollable-element")!).backgroundColor);
  await expect.poll(termBg).toBe("rgb(15, 23, 42)");
  await pickTheme(page, "Sakura (toz pembe)");
  await expect.poll(termBg).toBe("rgb(255, 244, 248)");
  await pickTheme(page, "Standart (koyu)");
  await expect.poll(termBg).toBe("rgb(15, 23, 42)");
});

/** Tuvalde (0..1, 0..1; y aşağı) bir noktanın rengi. */
async function canvasAt(page: Page, fx: number, fy: number): Promise<number[]> {
  const png = (await page.getByLabel(/Program penceresi/).screenshot()).toString("base64");
  return page.evaluate(async ([b64, x, y]) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = new OffscreenCanvas(img.width, img.height);
    const ctx = c.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    return [...ctx.getImageData(Math.round(img.width * (x as number)), Math.round(img.height * (y as number)), 1, 1).data.slice(0, 3)];
  }, [png, fx, fy] as const);
}

async function runCode(page: Page, code: string) {
  await page.locator(".monaco-editor .view-lines").first().click();
  await page.keyboard.press("Control+A");
  await page.keyboard.press("Delete");
  await insertCode(page, code);
  await button(page, "Çalıştır").click();
  await expect(page.getByLabel(/Program penceresi/)).toBeVisible({ timeout: 120_000 });
}

test("GLAUX tarzı main'de çiz + Sleep: çizim Sleep süresince ekranda kalır, sonra program biter", async ({ page }) => {
  await openWeb(page);
  await createProject(page, uniqueName("sleep"));
  await runCode(page, [
    "#include <GL/gl.h>",
    "#include <GL/glaux.h>",
    "int main(void) {",
    "auxInitDisplayMode(AUX_SINGLE | AUX_RGBA); auxInitPosition(0, 0, 400, 400); auxInitWindow(\"s\");",
    "glClearColor(0, 0, 0, 0); glClear(GL_COLOR_BUFFER_BIT); glColor3f(0, 1, 0);",
    "glRectf(-0.5f, -0.5f, 0.5f, 0.5f); glFlush();",
    "Sleep(2500); return 0; }",
    "",
  ].join("\n"));
  await expect(page.getByRole("status")).toHaveText("Çalışıyor…");
  await expect.poll(async () => near(await canvasCenter(page), [0, 255, 0], 8), { timeout: 2000 }).toBe(true);
  await expect(page.getByRole("status")).toHaveText("Hazır", { timeout: 10_000 }); // Sleep bitince main döner
});

test("program pencere boyutu (glutInitWindowSize / varsayılan 300x300) sayfada oranı korunarak gösterilir", async ({ page }) => {
  await openWeb(page);
  await createProject(page, uniqueName("boyut"));
  await runCode(page, [
    "#include <GL/glut.h>",
    "static void d(void) { glClear(GL_COLOR_BUFFER_BIT); glFlush(); }",
    "int main(int argc, char **argv) { glutInit(&argc, argv); glutInitWindowSize(400, 200);",
    "glutCreateWindow(\"b\"); glutDisplayFunc(d); glutMainLoop(); return 0; }",
    "",
  ].join("\n"));
  // Boyut program pencereyi açınca uygulanır; yük altında bir kare sürebilir → bekleyerek ölç
  const ratio = async () => {
    const box = (await page.getByLabel(/Program penceresi/).boundingBox())!;
    return box.width / box.height;
  };
  await expect.poll(async () => Math.abs((await ratio()) - (400 + 2) / (200 + 2)), { timeout: 10_000 }).toBeLessThan(0.05); // 1 px kenarlık
});

test("ışık ve malzeme örneği: masaüstü GPU referansıyla aynı renkler", async ({ page }) => {
  await openWeb(page);
  await createProject(page, uniqueName("isik"), "Işık ve malzeme (statik)");
  await button(page, "Çalıştır").click();
  await expect(page.getByLabel(/Program penceresi/)).toBeVisible({ timeout: 120_000 });
  await expect(page.getByRole("tab", { name: /Sorunlar \(0\)/ })).toBeVisible();
  // Referanslar: yerel MinGW + gerçek OpenGL (tests/engine/test_native_build_run.py ile aynı noktalar)
  await expect.poll(async () => near(await canvasCenter(page), REF_ISIK_MERKEZ, 14), { timeout: 20_000 }).toBe(true);
});

test("display list + kırpma düzlemi + çokgen deseni + kenar bayrağı", async ({ page }) => {
  // İnce çizgiler ölçülür: tuval 1:1 gösterilsin (küçültmede 1–2 px çizgi komşu piksellerle karışır)
  await page.setViewportSize({ width: 1400, height: 1800 });
  await openWeb(page);
  await createProject(page, uniqueName("liste"), "Display list, kırpma ve desen (statik)");
  await button(page, "Çalıştır").click();
  await expect(page.getByLabel(/Program penceresi/)).toBeVisible({ timeout: 120_000 });
  await expect(page.getByRole("tab", { name: /Sorunlar \(0\)/ })).toBeVisible();
  const bg = [26, 26, 31];
  // Liste üç kez çağrıldı: kırmızı, yeşil, mavi kareler (y = 0.55 → üstten %22.5)
  await expect.poll(async () => near(await canvasAt(page, 0.25, 0.225), [255, 51, 51], 10), { timeout: 20_000 }).toBe(true);
  expect(near(await canvasAt(page, 0.5, 0.225), [51, 255, 51], 10)).toBe(true);
  expect(near(await canvasAt(page, 0.75, 0.225), [51, 51, 255], 10)).toBe(true);
  // Kırpma: dikdörtgenin sol yarısı yok, sağ yarısı yeşil
  expect(near(await canvasAt(page, 0.43, 0.5), bg, 8)).toBe(true);
  expect(near(await canvasAt(page, 0.57, 0.5), [51, 204, 102], 10)).toBe(true);
  // Kenar bayrağı: tel kafes dörtgenin sağ kenarı (x = 0.8 → %90) çizilmez, sol kenarı (x = 0.2 → %60) çizilir
  // 1 px'lik dikey çizgi: konumun ±3 px çevresine bak (kenarlık/yuvarlama kayması)
  const around = async (fx: number) => {
    let max = 0;
    for (let d = -3; d <= 3; d++) max = Math.max(max, ...(await canvasAt(page, fx + d / 800, 0.825)));
    return max;
  };
  expect(await around(0.9)).toBeLessThan(80); // gizli sağ kenar
  expect(await around(0.6)).toBeGreaterThan(150); // görünen sol kenar
});

test("sekme simgesi (favicon) logodan; dosya yüklenir", { tag: "@tum-tarayicilar" }, async ({ page }) => {
  await openWeb(page);
  const href = await page.locator('link[rel="icon"]').getAttribute("href");
  expect(href).toMatch(/favicon.*\.png$/);
  const res = await page.request.get(new URL(href!, page.url()).href);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("image/png");
  expect((await res.body()).length).toBeGreaterThan(1000);
});

test("© düğmesi lisans dosyasını açar: MIT, marka bildirimi ve sitede dağıtılan üçüncü taraf lisanslar", async ({ page }) => {
  await openWeb(page);
  const link = page.getByRole("link", { name: "Lisanslar ve marka bildirimi" });
  await expect(link).toBeVisible();
  const res = await page.request.get(new URL((await link.getAttribute("href"))!, page.url()).href);
  expect(res.status()).toBe(200);
  const text = await res.text();
  for (const s of [
    "MIT License",
    "Hewlett Packard Enterprise",
    "react 19",
    "monaco-editor",
    "@yowasp/clang",
    "LLVM Exceptions to the Apache 2.0 License",
    "Pawel W. Olszta",
    "Arda Toptaş", // UTF-8 doğru okunuyor
  ])
    expect(text).toContain(s);
});

test("GLUT yazı: bitmap yazı gerçek FreeGLUT ile piksel piksel aynı, vektör yazı aynı şekilde", async ({ page }) => {
  // Tuval 1:1 gösterilsin (640×360); referans: aynı örnek gerçek OpenGL + FreeGLUT 3.8.0 (scripts/glut-fonts)
  await page.setViewportSize({ width: 1400, height: 1800 });
  await openWeb(page);
  await createProject(page, uniqueName("yazi"), "Ekrana yazı (bitmap ve vektör yazı tipleri) (statik)");
  await button(page, "Çalıştır").click();
  const canvas = page.getByLabel(/Program penceresi/);
  await expect(canvas).toBeVisible({ timeout: 120_000 });
  await expect(page.getByRole("tab", { name: /Sorunlar \(0\)/ })).toBeVisible();
  const box = async () => (await canvas.boundingBox())!;
  await expect.poll(async () => Math.round((await box()).width), { timeout: 10_000 }).toBe(642); // 640 + 1 px kenarlık × 2
  await page.waitForTimeout(500);
  const shot = (await canvas.screenshot()).toString("base64");
  const ref = (await import("node:fs")).readFileSync(new URL("./fixtures/yazi-referans.png", import.meta.url)).toString("base64");
  const result = await page.evaluate(async ([a, b]) => {
    const load = async (b64: string) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const c = new OffscreenCanvas(img.width, img.height);
      c.getContext("2d")!.drawImage(img, 0, 0);
      return { w: img.width, h: img.height, d: c.getContext("2d")!.getImageData(0, 0, img.width, img.height).data };
    };
    const G = await load(a); // tuval + 1 px kenarlık; kesirli konumda ekran görüntüsü bir satır fazla olabilir
    const R = await load(b);
    const at = (img: typeof G, x: number, y: number) => (y * img.w + x) * 4;
    const bg = [R.d[0], R.d[1], R.d[2]];
    const lit = (img: typeof G, x: number, y: number) => {
      if (x < 0 || y < 0 || x >= img.w || y >= img.h) return false;
      const i = at(img, x, y);
      return Math.abs(img.d[i] - bg[0]) + Math.abs(img.d[i + 1] - bg[1]) + Math.abs(img.d[i + 2] - bg[2]) > 60;
    };
    const near = (img: typeof G, x: number, y: number) => [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => lit(img, x + dx, y + dy)));
    const bitmapRegion = (x: number, y: number) => x < 320 || y > 300; // sol yarı + alttaki ortalanmış satır
    const diffAt = (ox: number, oy: number) => {
      let diff = 0;
      for (let y = 0; y < 360; y++) for (let x = 0; x < 640; x++) {
        if (!bitmapRegion(x, y)) continue;
        const i = at(R, x, y), j = at(G, x + ox, y + oy);
        if ([0, 1, 2].some((k) => Math.abs(R.d[i + k] - G.d[j + k]) > 8)) diff++;
      }
      return diff;
    };
    // Kenarlık 1 px; kesirli yerleşimde ±1 satır/sütun: en iyi hizayı seç
    const [bitmapDiff, ox, oy] = [[1, 1], [1, 2], [2, 1], [2, 2], [0, 1], [1, 0]]
      .map(([x, y]) => [diffAt(x, y), x, y]).sort((p, q) => p[0] - q[0])[0];
    let bitmapLit = 0, strokeLit = 0, strokeMissing = 0, strokeExtra = 0;
    for (let y = 0; y < 360; y++) for (let x = 0; x < 640; x++) {
      if (bitmapRegion(x, y)) { if (lit(R, x, y)) bitmapLit++; continue; }
      // vektör yazı: şekil (1 px komşuluk) — sürücüler çizgi kenarını farklı yumuşatır
      if (lit(R, x, y)) { strokeLit++; if (!near(G, x + ox, y + oy)) strokeMissing++; }
      if (lit(G, x + ox, y + oy) && !near(R, x, y)) strokeExtra++;
    }
    return { bitmapDiff, bitmapLit, strokeLit, strokeMissing, strokeExtra, offset: [ox, oy] };
  }, [shot, ref] as const);
  test.info().annotations.push({ type: "karşılaştırma", description: JSON.stringify(result) });
  expect(result.bitmapLit).toBeGreaterThan(2000); // gerçekten yazı var
  expect(result.bitmapDiff).toBe(0);
  expect(result.strokeLit).toBeGreaterThan(300);
  expect(result.strokeMissing / result.strokeLit).toBeLessThan(0.02);
  expect(result.strokeExtra / result.strokeLit).toBeLessThan(0.02);
});

// Doku kaplama: referanslar yerel MinGW + gerçek OpenGL'de aynı noktalardan ölçüldü (2026-12-10; değerler
// OpenGL'in doku ortamı denklemleriyle de birebir: GL_NEAREST süzgeç, 8 bitlik tam sayı çarpımı).
const REF_DOKU_DAMA: [number, number, number[]][] = [
  [0.5, 0.5, [240, 240, 240]], // GL_REPLACE: dama ortası (açık kare); NPOT 40x40 doku
  [0.44, 0.36, [30, 90, 200]], // GL_REPLACE: koyu kare
  [0.175, 0.5, [240, 120, 120]], // GL_MODULATE: açık kare × (1, 0.5, 0.5)
  [0.115, 0.5, [30, 45, 100]], // GL_MODULATE: koyu kare × (1, 0.5, 0.5)
  [0.825, 0.5, [255, 140, 0]], // GL_DECAL: RGBA dokunun opak ortası
  [0.705, 0.64, [51, 204, 76]], // GL_DECAL: saydam köşe → çokgenin yeşili
  [0.875, 0.135, [229, 229, 51]], // eksik mipmap: doku kapalı sayılır, kare kendi rengiyle (siyah değil)
  [0.02, 0.02, [26, 26, 31]], // zemin
  // gluBuild2DMipmaps + GL_LINEAR_MIPMAP_LINEAR, 256 tekrar: ~20 doku pikseli/ekran pikseli → 4.–5. düzey (düz gri)
  [0.25, 0.875, [140, 140, 140]],
  [0.5, 0.875, [140, 140, 140]],
];
const REF_DOKU_PPM: [number, number, number[]][] = [
  [0.5, 0.5, [255, 210, 0]], // ortadaki sarı blok
  [0.3125, 0.3125, [200, 13, 10]], // sol üst: CR, LF baytları
  [0.6875, 0.3125, [26, 0, 255]], // sağ üst: Ctrl-Z, NUL
  [0.3125, 0.6875, [195, 40, 128]], // sol alt: geçersiz UTF-8 (C3 28 80)
  [0.6875, 0.6875, [10, 200, 13]], // sağ alt
  [0.02, 0.02, [26, 26, 31]],
];

async function expectPixels(page: Page, refs: [number, number, number[]][], tol: number) {
  const got = [];
  for (const [fx, fy] of refs) got.push(await canvasAt(page, fx, fy));
  test.info().annotations.push({ type: "pikseller", description: JSON.stringify(got) });
  expect(got.map((px, i) => near(px, refs[i][2], tol) || px)).toEqual(refs.map(() => true));
}

test("doku: dama + GL_MODULATE/REPLACE/DECAL + gluBuild2DMipmaps + eksik doku, masaüstü OpenGL ile aynı", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 1800 }); // tuval 1:1 (800x600)
  await openWeb(page);
  await createProject(page, uniqueName("doku"), "Doku: dama ve glTexEnv (statik)");
  await button(page, "Çalıştır").click();
  await expect(page.getByLabel(/Program penceresi/)).toBeVisible({ timeout: 120_000 });
  await expect(page.getByRole("tab", { name: /Sorunlar \(0\)/ })).toBeVisible();
  await expect.poll(async () => near(await canvasAt(page, 0.5, 0.5), [240, 240, 240], 6), { timeout: 20_000 }).toBe(true);
  await expectPixels(page, REF_DOKU_DAMA, 6);
  await showTerminal(page);
  await expect(terminal(page)).not.toContainText("uyarı");
});

test("doku: ikili PPM dosyası fopen/fread ile okunur, bayt bayt doğru kaplanır", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 1800 });
  await openWeb(page);
  await createProject(page, uniqueName("ppm"), "Doku: PPM dosyasından (statik)");
  await button(page, "Çalıştır").click();
  await expect(page.getByLabel(/Program penceresi/)).toBeVisible({ timeout: 120_000 });
  await expect.poll(async () => near(await canvasAt(page, 0.5, 0.5), [255, 210, 0], 6), { timeout: 20_000 }).toBe(true);
  await expectPixels(page, REF_DOKU_PPM, 6);
  await showTerminal(page);
  await expect(terminal(page)).toContainText("doku.ppm: 30x30");
});
