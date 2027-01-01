import { type Locator, type Page, expect, test } from "@playwright/test";

/* Görüntüleme penceresi (ayrı pencere) ve merkezi uyarı sistemi — gerçek uygulamada, gerçek tarayıcıda.
 * Ayrıntılar: docs/UI-VIEWER-NOTIFICATIONS-REPORT.md */

const near = (a: number[], b: number[], tol: number) => a.every((v, i) => Math.abs(v - b[i]) <= tol);
let n = 0;
const uniqueName = (p: string) => `${p}-${Date.now().toString(36)}-${n++}`;
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const programWindow = (page: Page) => page.getByLabel(/Program penceresi/);

/** Yerel (native) alert/confirm/prompt açılırsa kaydedilir; testlerin sonunda boş olmalı. */
let nativeDialogs: string[] = [];
test.beforeEach(async ({ page }) => {
  nativeDialogs = [];
  page.on("dialog", (d) => {
    nativeDialogs.push(`${d.type()}: ${d.message()}`);
    void d.dismiss();
  });
  await page.addInitScript(() => localStorage.setItem("oglide.tour", "done"));
});
test.afterEach(() => {
  expect(nativeDialogs, "yerel tarayıcı iletişim kutusu açılmamalı").toEqual([]);
});

async function openWeb(page: Page) {
  await page.goto("/");
  await expect(page.getByText(/Tarayıcı modu/)).toBeVisible();
}

async function createProject(page: Page, name: string) {
  await page.getByRole("button", { name: "Yeni proje" }).click();
  const d = page.getByRole("dialog", { name: "Yeni proje" });
  await d.getByLabel("Proje adı").fill(name);
  await d.getByRole("button", { name: "Oluştur" }).click();
  await expect(d).toBeHidden();
  await expect(page.locator(".monaco-editor").first()).toBeVisible();
}

/** Editörün tüm içeriğini değiştirir (Monaco modeli üzerinden; Firefox'ta yazma tuhaflığını atlar). */
async function setCode(page: Page, code: string) {
  await page.locator(".monaco-editor .view-lines").first().click();
  await page.keyboard.press("Control+A");
  await page.keyboard.press("Delete");
  if (test.info().project.name === "firefox") {
    for (const [i, line] of code.split("\n").entries()) {
      if (line) await page.keyboard.type(line);
      await page.keyboard.press("Shift+End");
      await page.keyboard.press("Delete");
      if (i < code.split("\n").length - 1) await page.keyboard.press("Enter");
    }
  } else {
    await page.keyboard.insertText(code);
  }
}

/** Arka planı verilen renge boyayan, sürekli çizen GLUT programı. */
const clearProgram = (r: number, g: number, b: number, w = 300, h = 300) =>
  [
    "#include <GL/glut.h>",
    `static void d(void) { glClearColor(${r}.0f, ${g}.0f, ${b}.0f, 1.0f); glClear(GL_COLOR_BUFFER_BIT); glutSwapBuffers(); }`,
    `int main(int argc, char **argv) { glutInit(&argc, argv); glutInitDisplayMode(GLUT_DOUBLE | GLUT_RGB); glutInitWindowSize(${w}, ${h});`,
    "glutCreateWindow(\"v\"); glutDisplayFunc(d); glutIdleFunc(glutPostRedisplay); glutMainLoop(); return 0; }",
    "",
  ].join("\n");

/** Canvas ekran görüntüsünün merkez pikseli (program OffscreenCanvas'ta çizer, doğrudan okunamaz). */
async function centerPixel(canvas: Locator, evalPage: Page): Promise<number[]> {
  const png = (await canvas.screenshot()).toString("base64");
  return evalPage.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = new OffscreenCanvas(img.width, img.height);
    const ctx = c.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    return [...ctx.getImageData(img.width >> 1, img.height >> 1, 1, 1).data.slice(0, 3)];
  }, png);
}

async function runAndWait(page: Page) {
  await button(page, "Çalıştır").click();
  await expect(page.getByRole("status")).toHaveText("Çalışıyor…", { timeout: 120_000 });
}

test("görüntü düğmesi çıktı sekme çubuğunun sağ ucunda; sekmeleri daraltmaz", { tag: "@tum-tarayicilar" }, async ({ page }) => {
  await openWeb(page);
  const tabs = page.getByRole("tablist").last();
  const btn = page.getByRole("button", { name: "Ayrı pencerede aç" });
  await expect(btn).toBeVisible();
  await expect(btn).toHaveAttribute("title", "Ayrı pencerede aç");
  const [t, b] = [(await tabs.boundingBox())!, (await btn.boundingBox())!];
  expect(b.x).toBeGreaterThanOrEqual(t.x + t.width - 1); // sekmelerden sonra
  const bar = (await btn.locator("..").boundingBox())!;
  expect(bar.x + bar.width - (b.x + b.width)).toBeLessThan(16); // sağ uçta
  for (const name of ["Terminal", "Sorunlar", "Görüntü"]) {
    const tab = page.getByRole("tab", { name: new RegExp(`^${name}`) });
    const w = (await tab.boundingBox())!.width;
    expect(w).toBeGreaterThan(40); // daralmamış
  }
});

test("ayrı pencere aynı render oturumunu gösterir; yeniden çalıştırma günceller; kapatınca program sürer", async ({ page, context }) => {
  await openWeb(page);
  await createProject(page, uniqueName("goruntu"));
  await setCode(page, clearProgram(1, 0, 0));
  await runAndWait(page);
  await expect.poll(async () => near(await centerPixel(programWindow(page), page), [255, 0, 0], 10), { timeout: 20_000 }).toBe(true);

  const popupPromise = context.waitForEvent("page");
  await page.getByRole("button", { name: "Ayrı pencerede aç" }).click();
  const popup = await popupPromise;
  await expect(popup.getByRole("toolbar", { name: "Görüntü penceresi denetimleri" })).toBeVisible();

  // Aynı canvas taşındı: ana pencerede yok, açılır pencerede var ve çizmeye devam ediyor
  await expect(programWindow(page)).toHaveCount(0);
  await expect(page.getByText(/Görüntü ayrı pencerede gösteriliyor/)).toBeVisible();
  await expect(programWindow(popup)).toBeVisible();
  await expect.poll(async () => near(await centerPixel(programWindow(popup), page), [255, 0, 0], 10), { timeout: 10_000 }).toBe(true);

  // Yeniden çalıştırma → yeni render oturumu yine açılır pencerede görünür
  await button(page, "Durdur").click(); // çalışırken Çalıştır pasif (mevcut davranış)
  await expect(page.getByRole("status")).toHaveText("Hazır");
  await expect(popup.getByRole("toolbar", { name: "Görüntü penceresi denetimleri" })).toBeVisible(); // durdurunca pencere açık kalır
  await setCode(page, clearProgram(0, 0, 1));
  await button(page, "Çalıştır").click();
  await expect.poll(async () => near(await centerPixel(programWindow(popup), page), [0, 0, 255], 10), { timeout: 120_000 }).toBe(true);
  await expect(programWindow(page)).toHaveCount(0);

  // Pencere kapanınca program durmaz; görüntü ana arayüze döner
  await popup.close();
  await expect(page.getByRole("status")).toHaveText("Çalışıyor…");
  await expect(programWindow(page)).toBeVisible();
  await expect(page.getByRole("tab", { name: "Görüntü" })).toHaveAttribute("aria-selected", "true");
  await expect.poll(async () => near(await centerPixel(programWindow(page), page), [0, 0, 255], 10), { timeout: 10_000 }).toBe(true);
  await button(page, "Durdur").click();
  await expect(page.getByRole("status")).toHaveText("Hazır");
});

test("tema değişince açık olan ayrı pencere de hemen değişir (Windows 98 başlık çubuğu dahil)", async ({ page, context }) => {
  await openWeb(page);
  const popupPromise = context.waitForEvent("page");
  await page.getByRole("button", { name: "Ayrı pencerede aç" }).click();
  const popup = await popupPromise;
  await expect(popup.getByRole("toolbar", { name: "Görüntü penceresi denetimleri" })).toBeVisible();
  const header = () => popup.locator("header").evaluate((el) => [document.documentElement.dataset.theme, getComputedStyle(el).backgroundColor, getComputedStyle(el).backgroundImage]);
  const pick = async (label: string) => {
    await page.getByRole("button", { name: /^Tema: / }).click();
    await page.getByRole("option", { name: label }).click();
  };
  await pick("Windows 98 Klasik");
  await expect.poll(header).toEqual(["win98", "rgb(0, 0, 128)", expect.stringContaining("linear-gradient")]);
  await pick("Lagün");
  await expect.poll(header).toEqual(["lagun", "rgb(11, 54, 64)", "none"]);
  await pick("Yakut");
  await expect.poll(header).toEqual(["yakut", "rgb(42, 13, 22)", "none"]);
});

test("ayrı pencere: oran korunarak ölçeklenir, büyütülür; tam ekran ve sekmeye geri al", async ({ page, context }) => {
  await openWeb(page);
  await createProject(page, uniqueName("olcek"));
  await setCode(page, clearProgram(0, 1, 0, 400, 200));
  await runAndWait(page);
  const popupPromise = context.waitForEvent("page");
  await page.getByRole("button", { name: "Ayrı pencerede aç" }).click();
  const popup = await popupPromise;
  const canvas = programWindow(popup);
  await expect(canvas).toBeVisible();

  const box = async () => (await canvas.boundingBox())!;
  await popup.setViewportSize({ width: 1000, height: 700 });
  await expect.poll(async () => (await box()).width, { timeout: 5000 }).toBeGreaterThan(800); // panelde 400'de kalırdı
  // Yeniden boyutlanma bir kare sürebilir (yüklü CI makinesi): son hâl beklenir
  const ratioError = async () => {
    const b = await box();
    return Math.abs(b.width / b.height - 2);
  };
  await expect.poll(ratioError, { timeout: 5000 }).toBeLessThan(0.05); // 400×200 oranı korunur
  await popup.setViewportSize({ width: 500, height: 600 });
  await expect.poll(async () => (await box()).width, { timeout: 5000 }).toBeLessThanOrEqual(500); // pencereye tam sığar
  await expect.poll(ratioError, { timeout: 5000 }).toBeLessThan(0.05);
  expect(near(await centerPixel(canvas, page), [0, 255, 0], 10)).toBe(true);

  // Tam ekran (tarayıcı izin verdiyse) — düğme durumu belgeyle eşleşir
  const fs = popup.getByRole("button", { name: "Tam ekran" });
  await fs.click();
  const entered = await popup.evaluate(() => !!document.fullscreenElement);
  if (entered) {
    await expect(popup.getByRole("button", { name: "Tam ekrandan çık" })).toBeVisible();
    await popup.getByRole("button", { name: "Tam ekrandan çık" }).click();
    await expect(fs).toBeVisible();
  } else {
    test.info().annotations.push({ type: "not", description: "Bu tarayıcı başsız modda tam ekranı reddetti" });
  }

  // Sekmeye geri al: pencere kapanır, görüntü panele döner, program sürer
  // Tıklama pencereyi kapattığı için Firefox'ta click() "sayfa kapandı" ile dönebilir — beklenen; kapanış olayını bekle
  await Promise.all([popup.waitForEvent("close"), popup.getByRole("button", { name: "Sekmeye geri al" }).click().catch(() => {})]);
  await expect(programWindow(page)).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Çalışıyor…");
  await button(page, "Durdur").click();
});

/** Bir kez çizen (idle yok) program: tarayıcı son kareyi atarsa ancak expose → display ile geri gelir. */
const staticProgram = [
  "#include <GL/glut.h>",
  "static void d(void) { glClear(GL_COLOR_BUFFER_BIT); glColor3f(1.0f, 0.5f, 0.0f); glRectf(-0.5f, -0.5f, 0.5f, 0.5f); glFlush(); }",
  "int main(int argc, char **argv) { glutInit(&argc, argv); glutInitWindowSize(500, 400); glutCreateWindow(\"s\");",
  "glClearColor(0.0f, 0.0f, 0.5f, 1.0f); glutDisplayFunc(d); glutMainLoop(); return 0; }",
  "",
].join("\n");
const hostBg = (canvas: Locator) => canvas.evaluate((c) => getComputedStyle(c.parentElement!).backgroundColor);

test("ayrı pencere programın pencere boyutunda açılır; zemin glClearColor; geri alınca/boyutlanınca görüntü kaybolmaz", async ({ page, context }) => {
  await openWeb(page);
  await createProject(page, uniqueName("statik"));
  await setCode(page, staticProgram);
  await runAndWait(page);
  const ORANGE = [255, 128, 0];
  await expect.poll(async () => near(await centerPixel(programWindow(page), page), ORANGE, 12), { timeout: 20_000 }).toBe(true);
  await expect.poll(() => hostBg(programWindow(page))).toBe("rgb(0, 0, 128)"); // tema değil programın rengi

  const popupPromise = context.waitForEvent("page");
  await page.getByRole("button", { name: "Ayrı pencerede aç" }).click();
  const popup = await popupPromise;
  const canvas = programWindow(popup);
  await expect(canvas).toBeVisible();
  // 500×400 program → tuval doğal boyutta (+2 px kenarlık); Firefox iç yüksekliği birkaç px eksik verebilir
  await expect.poll(async () => Math.round((await canvas.boundingBox())!.width), { timeout: 5000 }).toBeGreaterThanOrEqual(480);
  const cb = (await canvas.boundingBox())!;
  expect(cb.width).toBeLessThanOrEqual(503);
  expect(Math.abs(cb.width / cb.height - 502 / 402)).toBeLessThan(0.03);
  expect(await hostBg(canvas)).toBe("rgb(0, 0, 128)");
  await expect.poll(async () => near(await centerPixel(canvas, page), ORANGE, 12), { timeout: 10_000 }).toBe(true);

  // Sekmeye geri al → aynı görüntü ana sekmede (program yalnız bir kez çizmiş olsa da)
  await Promise.all([popup.waitForEvent("close"), popup.getByRole("button", { name: "Sekmeye geri al" }).click().catch(() => {})]);
  await expect.poll(async () => near(await centerPixel(programWindow(page), page), ORANGE, 12), { timeout: 10_000 }).toBe(true);

  // Sekme değiştir ve bölücüyü büyüt/küçült → görüntü bozulmaz, oran korunur
  await page.getByRole("tab", { name: "Terminal" }).click();
  await page.getByRole("tab", { name: "Görüntü" }).click();
  await expect.poll(async () => near(await centerPixel(programWindow(page), page), ORANGE, 12), { timeout: 10_000 }).toBe(true);
  const sep = page.getByRole("separator", { name: "Kod ve çıktı bölücüsü" });
  for (const y of [120, 760, 300]) {
    const sb = (await sep.boundingBox())!;
    await page.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2);
    await page.mouse.down();
    await page.mouse.move(sb.x + sb.width / 2, y, { steps: 8 });
    await page.mouse.up();
    const slot = (await page.getByTestId("view-slot").boundingBox())!;
    await expect.poll(async () => {
      const b = (await programWindow(page).boundingBox())!;
      return b.width <= slot.width + 1 && b.height <= slot.height + 1 && Math.abs(b.width / b.height - 502 / 402) < 0.05;
    }, { timeout: 5000 }).toBe(true);
    await expect.poll(async () => near(await centerPixel(programWindow(page), page), ORANGE, 12), { timeout: 10_000 }).toBe(true);
  }
  await button(page, "Durdur").click();
});

test("projeyi sil: özel onay; Enter ve Escape güvenli, Vazgeç korur, onay siler", { tag: "@tum-tarayicilar" }, async ({ page }) => {
  await openWeb(page);
  const name = uniqueName("silinecek");
  await createProject(page, name);
  const dlg = page.getByRole("alertdialog", { name: "Projeyi silmek istiyor musun?" });

  await page.getByRole("button", { name: "Projeyi sil" }).click();
  await expect(dlg).toBeVisible();
  await expect(dlg).toContainText("geri alınamaz");
  await expect(dlg.getByRole("button", { name: "Vazgeç" })).toBeFocused();
  await page.keyboard.press("Enter"); // odak Vazgeç'te → silmez
  await expect(dlg).toBeHidden();
  await expect(page.getByLabel("Proje", { exact: true })).toHaveValue(name);

  await page.getByRole("button", { name: "Projeyi sil" }).click();
  await page.keyboard.press("Escape");
  await expect(dlg).toBeHidden();

  await page.getByRole("button", { name: "Projeyi sil" }).click();
  await page.keyboard.press("Tab"); // odak tehlikeli düğmeye geçer (tuzak iki düğme arasında)
  await expect(dlg.getByRole("button", { name: "Projeyi sil" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dlg).toBeHidden();
  await expect(page.getByRole("region", { name: "Bildirimler" })).toContainText("Proje silindi");
  await expect(page.getByLabel("Proje", { exact: true })).not.toHaveValue(name);
});

test("sekme kapatılırken sormadan kaydedilir; kaydedilemezse uyarır ve Vazgeç içeriği korur", { tag: "@tum-tarayicilar" }, async ({ page }) => {
  await openWeb(page);
  await createProject(page, uniqueName("kirli"));
  const close = page.getByRole("button", { name: /^Kapat / }).first();
  const type = async (text: string) => {
    await page.locator(".monaco-editor .view-lines").first().click();
    // Dosya başı (WebKit Mac kısayolu bekler): editör yalnız görünen satırları çizer
    await page.keyboard.press(test.info().project.name === "webkit" ? "Meta+ArrowUp" : "Control+Home");
    await page.keyboard.type(text);
  };
  await type("//x1y ");
  await close.click();
  await expect(page.locator(".monaco-editor")).toHaveCount(0);
  await page.getByRole("button", { name: "main.c", exact: true }).click();
  await expect(page.locator(".monaco-editor .view-lines").first()).toContainText("x1y");

  // Depo yazmayı reddediyor (ör. disk dolu): kod sessizce kaybolmaz
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException("dolu", "QuotaExceededError");
    };
  });
  await type("//z2w ");
  await close.click();
  const dlg = page.getByRole("alertdialog", { name: "Kaydedilmemiş değişiklikler var" });
  await expect(dlg).toBeVisible();
  await expect(page.getByRole("region", { name: "Bildirimler" })).toContainText("depolama alanı doldu");
  await dlg.getByRole("button", { name: "Vazgeç" }).click();
  await expect(page.locator(".monaco-editor .view-lines").first()).toContainText("z2w");
  await close.click();
  await dlg.getByRole("button", { name: "Kaydetmeden devam et" }).click();
  await expect(page.locator(".monaco-editor")).toHaveCount(0);
});

test("başarı bildirimi kendiliğinden kapanır; derleme hatası bildirim değil Sorunlar paneline düşer", { tag: "@tum-tarayicilar" }, async ({ page }) => {
  await openWeb(page);
  await createProject(page, uniqueName("bildirim"));
  const toasts = page.getByRole("region", { name: "Bildirimler" });
  await expect(toasts).toContainText("Proje oluşturuldu");
  await expect(toasts).not.toContainText("Proje oluşturuldu", { timeout: 6000 });

  await setCode(page, "int main(void) { int a = ; return 0; }\n");
  await button(page, "Derle").click();
  await expect(page.getByRole("tab", { name: /Sorunlar \(\d+\)/ })).toHaveAttribute("aria-selected", "true", { timeout: 120_000 });
  await expect(toasts.locator("[role=alert], p")).toHaveCount(0); // hata için açılır bildirim yok
});

test("kritik uyarı kapatılana dek kalır; tekrarlar yığılmaz; bağlantı dönünce başarıya döner", { tag: "@tum-tarayicilar" }, async ({ page, context }) => {
  await openWeb(page);
  const toasts = page.getByRole("region", { name: "Bildirimler" });
  await context.setOffline(true);
  await page.evaluate(() => window.dispatchEvent(new Event("offline"))); // WebKit olayı her zaman yaymıyor
  await expect(toasts).toContainText("İnternet bağlantısı kesildi");
  await page.waitForTimeout(7000); // uyarı süresi (6 sn) geçti → yine de kalıcı
  await expect(toasts).toContainText("İnternet bağlantısı kesildi");
  await page.evaluate(() => window.dispatchEvent(new Event("offline")));
  await expect(toasts.getByText("İnternet bağlantısı kesildi")).toHaveCount(1); // spam yok
  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(toasts).not.toContainText("İnternet bağlantısı kesildi");
  await expect(toasts).toContainText("İnternet bağlantısı geri geldi");
});

const THEMES = ["Standart (koyu)", "Sakura (toz pembe)", "Standart açık", "Orman", "Gökyüzü", "Koyu yeşil", "Endüstri", "Lila", "Yakut", "Lagün", "Windows 98 Klasik"];

test("bildirim ve onay penceresi bütün temalarda okunaklı (WCAG AA kontrast)", async ({ page }) => {
  await openWeb(page);
  await createProject(page, uniqueName("tema"));
  for (const theme of THEMES) {
    await page.getByRole("button", { name: /^Tema: / }).click();
    await page.getByRole("listbox", { name: "Temalar" }).getByRole("option", { name: theme }).click();
    await page.getByRole("button", { name: "Projeyi sil" }).click();
    const dlg = page.getByRole("alertdialog");
    await expect(dlg).toBeVisible();
    const ratios = await dlg.evaluate((el) => {
      const rgb = (s: string) => (s.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
      const lum = (c: number[]) => {
        const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const cr = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
      const bg = rgb(getComputedStyle(el).backgroundColor);
      const pair = (q: string) => { const e = el.querySelector(q)!; const s = getComputedStyle(e); const own = rgb(s.backgroundColor); const a = (s.backgroundColor.match(/[\d.]+/g) ?? [])[3]; return cr(rgb(s.color), a === "0" ? bg : own); };
      return { title: pair("#cf-title"), body: pair("#cf-body"), cancel: pair("button"), danger: pair("button:last-of-type") };
    });
    for (const [k, v] of Object.entries(ratios)) expect(v, `${theme}: ${k}`).toBeGreaterThanOrEqual(4.5);
    await page.keyboard.press("Escape");
    await expect(dlg).toBeHidden();
  }
});

test("dar ekran (375 px): bildirim ve onay ekrana sığar, yatay taşma yok", { tag: "@tum-tarayicilar" }, async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await openWeb(page);
  await createProject(page, uniqueName("mobil"));
  const toast = page.getByRole("region", { name: "Bildirimler" });
  await expect(toast).toContainText("Proje oluşturuldu");
  const tb = (await toast.boundingBox())!;
  expect(tb.x).toBeGreaterThanOrEqual(0);
  expect(tb.x + tb.width).toBeLessThanOrEqual(375);
  await page.getByRole("button", { name: "Projeyi sil" }).click();
  const db = (await page.getByRole("alertdialog").boundingBox())!;
  expect(db.x).toBeGreaterThanOrEqual(0);
  expect(db.x + db.width).toBeLessThanOrEqual(375);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Ayrı pencerede aç" })).toBeVisible();
});
