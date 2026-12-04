// Tanıtım turu, öğrenme yolu (8 ders) ve 7 temalı tasarım sistemi — tarayıcı modu, backend yok.
import { type Page, expect, test } from "@playwright/test";
import { PALETTES, contrast } from "../src/features/theme/palettes";

const ALL = { tag: "@tum-tarayicilar" };
const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`;
};
const toHex = (c: string) =>
  "#" + (c.match(/\d+/g) ?? []).slice(0, 3).map((v) => Number(v).toString(16).padStart(2, "0")).join("");
const style = (page: Page, sel: string, prop: string) =>
  page.evaluate(([s, p]) => getComputedStyle(document.querySelector(s)!).getPropertyValue(p), [sel, prop] as const);
const tour = (page: Page) => page.getByRole("dialog", { name: "Tanıtım turu" });
const active = (page: Page) => page.locator('[data-tour-active="true"]');

async function skipTour(page: Page) {
  await page.addInitScript(() => localStorage.setItem("oglide.tour", "done"));
}
async function openWeb(page: Page) {
  await page.goto("/");
  await expect(page.getByText(/Tarayıcı modu/)).toBeVisible();
}
async function pickTheme(page: Page, label: string) {
  await page.getByRole("button", { name: /^Tema: / }).click();
  await page.getByRole("listbox", { name: "Temalar" }).getByRole("option", { name: label }).click();
  await expect(page.getByRole("button", { name: `Tema: ${label}` })).toBeVisible();
}
async function openLearn(page: Page) {
  await page.getByRole("tab", { name: "Öğren" }).click();
  await expect(page.getByRole("list", { name: "Dersler" })).toBeVisible();
}
const editorText = (page: Page) => page.locator(".monaco-editor .view-lines").first();
/** Dosya başına git. Playwright'ın WebKit'i kendini Mac olarak tanıtır; Monaco orada Mac kısayolunu bekler. */
const toTop = (page: Page) => page.keyboard.press(test.info().project.name === "webkit" ? "Meta+ArrowUp" : "Control+Home");

// ---------------------------------------------------------------- Tanıtım turu

test.describe("tanıtım turu", () => {
  test("ilk girişte açılır; İleri/Geri; her adım doğru alanı vurgular; Bitir kalıcı; ? yeniden başlatır", ALL, async ({ page }) => {
    await openWeb(page);
    await expect(tour(page)).toContainText("1/5");
    await expect(tour(page)).toContainText("Yeni proje");
    await expect(active(page)).toHaveAttribute("data-tour", "new-project");

    const expected = [
      ["2/5", "Örnekler ve dersler", ["learn-tab"]],
      ["3/5", "Çalıştır", ["run"]],
      ["4/5", "Çıktı ve hatalar", ["output"]],
      ["5/5", "Arayüz", ["theme", "splitter", "help"]],
    ] as const;
    for (const [n, title, targets] of expected) {
      await tour(page).getByRole("button", { name: "İleri" }).click();
      await expect(tour(page)).toContainText(n);
      await expect(tour(page)).toContainText(title);
      await expect(active(page)).toHaveCount(targets.length);
      for (const t of targets) await expect(page.locator(`[data-tour="${t}"]`)).toHaveAttribute("data-tour-active", "true");
      if (n === "3/5") await expect(tour(page)).toContainText(/tarayıcında/); // tarayıcı modunda "sunucu" denmez
    }
    await tour(page).getByRole("button", { name: "Geri" }).click();
    await expect(tour(page)).toContainText("4/5");
    await tour(page).getByRole("button", { name: "İleri" }).click();
    await tour(page).getByRole("button", { name: "Bitir" }).click();
    await expect(tour(page)).toBeHidden();
    await expect(active(page)).toHaveCount(0);

    await page.reload();
    await expect(page.getByText(/Tarayıcı modu/)).toBeVisible();
    await expect(tour(page)).toBeHidden();
    await page.getByRole("button", { name: "Yardım: tanıtım turu" }).click();
    await expect(tour(page)).toContainText("1/5");
  });

  test("Geç (ve Esc) turu kapatır, bir daha kendiliğinden açılmaz", ALL, async ({ page }) => {
    await openWeb(page);
    await tour(page).getByRole("button", { name: "Geç" }).click();
    await expect(tour(page)).toBeHidden();
    await page.reload();
    await expect(page.getByText(/Tarayıcı modu/)).toBeVisible();
    await expect(tour(page)).toBeHidden();
    await page.getByRole("button", { name: "Yardım: tanıtım turu" }).click();
    await expect(tour(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(tour(page)).toBeHidden();
  });

  test("mobil ekranda balon alta yaslı, ekrana sığar ve adımlar ilerler", ALL, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await openWeb(page);
    await expect(tour(page)).toHaveAttribute("data-placement", "sheet");
    for (let i = 0; i < 4; i++) {
      const box = (await tour(page).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(375);
      expect(box.y + box.height).toBeLessThanOrEqual(812);
      await tour(page).getByRole("button", { name: "İleri" }).click();
    }
    await expect(tour(page)).toContainText("5/5");
  });

  test("balon seçili temanın renklerini kullanır", ALL, async ({ page }) => {
    await skipTour(page);
    await openWeb(page);
    await pickTheme(page, "Matrix");
    await page.getByRole("button", { name: "Yardım: tanıtım turu" }).click();
    await expect.poll(() => tour(page).evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(rgb(PALETTES.matrix.ui.surface));
  });
});

// ---------------------------------------------------------------- Öğrenme yolu

test.describe("öğrenme yolu", () => {
  test.beforeEach(({ page }) => skipTour(page));

  test("8 ders kartı; açmak tamamlatmaz; işaretleme ve kaldığı yer yenilemede korunur", ALL, async ({ page }) => {
    await openWeb(page);
    await openLearn(page);
    await expect(page.getByRole("list", { name: "Dersler" }).getByRole("listitem")).toHaveCount(8);
    await expect(page.getByText("8 dersten 0'ı tamamlandı")).toBeVisible();

    await page.getByRole("button", { name: "Başlat: Öteleme ve döndürme" }).click();
    await expect(page.getByRole("heading", { name: "3. Öteleme ve döndürme" })).toBeVisible();
    await expect(editorText(page)).toContainText("glTranslatef");
    await expect(page.getByRole("checkbox", { name: "Tamamlandı olarak işaretle" })).not.toBeChecked();
    await expect(page.getByText("8 dersten 0'ı tamamlandı")).toBeVisible();

    await page.getByRole("checkbox", { name: "Tamamlandı olarak işaretle" }).check();
    await expect(page.getByText("8 dersten 1'i tamamlandı")).toBeVisible();
    await expect(page.getByText("%12,5")).toBeVisible();

    await page.reload();
    await openLearn(page);
    await expect(page.getByText("8 dersten 1'i tamamlandı")).toBeVisible();
    await expect(page.getByRole("button", { name: "Kaldığın yerden devam et: Öteleme ve döndürme" })).toBeVisible();
    await page.getByRole("button", { name: "Ayrıntı: Öteleme ve döndürme" }).click();
    await expect(page.getByRole("checkbox", { name: "Tamamlandı olarak işaretle" })).toBeChecked();
    await page.getByRole("button", { name: "Sonraki ders" }).click();
    await expect(page.getByRole("heading", { name: "4. Ölçekleme ve matris yığını" })).toBeVisible();
    for (const h of ["Bu örnekte ne öğreneceksin?", "Kullanılan OpenGL fonksiyonları", "Beklenen görüntü", "Dikkat"]) {
      await expect(page.getByRole("heading", { name: h })).toBeVisible();
    }
  });

  test("ders çalıştırılınca program çizer ve ders tamamlanır; Yeniden başlat kodu ilk hâline döndürür", async ({ page }) => {
    await openWeb(page);
    await openLearn(page);
    await page.getByRole("button", { name: "Ayrıntı: Nokta ve çizgi" }).click();
    await page.getByRole("button", { name: "Dersi çalıştır" }).click(); // ders henüz yüklenmemişken: açar ve çalıştırır
    await expect(page.getByLabel(/Program penceresi/)).toBeVisible({ timeout: 120_000 });
    await expect(page.getByText("8 dersten 1'i tamamlandı")).toBeVisible();
    await expect(page.getByRole("tab", { name: /Sorunlar \(0\)/ })).toBeVisible();
    await page.getByRole("button", { name: "Durdur" }).click();

    // Öğrencinin değişikliği kaydedilir; Yeniden başlat örneğe döndürür
    await editorText(page).click();
    await toTop(page);
    await page.keyboard.insertText("/* benim degisikligim */\n");
    await page.keyboard.press("Control+S");
    await expect(editorText(page)).toContainText("benim degisikligim");
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Yeniden başlat" }).click();
    await expect(editorText(page)).not.toContainText("benim degisikligim");
    await expect(editorText(page)).toContainText("DERS 1");
    await expect(page.getByText("8 dersten 1'i tamamlandı")).toBeVisible(); // tamamlanma korunur
  });
});

// ---------------------------------------------------------------- Temalar

test.describe("temalar", () => {
  test.beforeEach(({ page }) => skipTour(page));

  test("7 tema tek tıkla seçilir: paneller, editör, terminal değişir; yazılan kod kaybolmaz; okunabilirlik yeterli", ALL, async ({ page }) => {
    await openWeb(page);
    await page.getByRole("button", { name: "Yeni proje" }).click();
    const d = page.getByRole("dialog", { name: "Yeni proje" });
    await d.getByLabel("Proje adı").fill(`tema-${Date.now().toString(36)}`);
    await d.getByRole("button", { name: "Oluştur" }).click();
    await expect(page.locator(".monaco-editor").first()).toBeVisible();
    await editorText(page).click();
    await toTop(page);
    await page.keyboard.insertText("/* kaydedilmemis-tema-testi */\n");

    await page.getByRole("button", { name: /^Tema: / }).click();
    const list = page.getByRole("listbox", { name: "Temalar" });
    await expect(list.getByRole("option")).toHaveCount(7);
    await expect(list.locator("[data-swatch]")).toHaveCount(21); // her temada 3 renk önizlemesi
    await page.keyboard.press("Escape");

    for (const [id, p] of Object.entries(PALETTES)) {
      await pickTheme(page, p.label);
      await expect(page.locator("html")).toHaveAttribute("data-theme", id);
      await expect.poll(() => style(page, "body", "background-color")).toBe(rgb(p.ui.bg));
      await expect.poll(() => style(page, "header", "background-color")).toBe(rgb(p.ui.surface));
      await expect.poll(() => style(page, ".monaco-editor .monaco-editor-background", "background-color")).toBe(rgb(p.editor.bg));
      await expect.poll(() => style(page, ".xterm-scrollable-element", "background-color")).toBe(rgb(p.terminal.background));
      // Okunabilirlik: gövde yazısı ve Çalıştır düğmesi (ekranda ölçülen renklerle)
      const fg = toHex(await style(page, "body", "color"));
      expect(contrast(fg, p.ui.bg)).toBeGreaterThanOrEqual(4.5);
      const run = page.getByRole("button", { name: "Çalıştır", exact: true });
      const [runFg, runBg] = await run.evaluate((el) => [getComputedStyle(el).color, getComputedStyle(el).backgroundColor]);
      expect(contrast(toHex(runFg), toHex(runBg))).toBeGreaterThanOrEqual(4.5);
      // Seçili tema listede işaretli
      await page.getByRole("button", { name: /^Tema: / }).click();
      await expect(list.getByRole("option", { name: p.label })).toHaveAttribute("aria-selected", "true");
      await page.keyboard.press("Escape");
    }
    // Kaydedilmemiş değişiklik duruyor: sekmede işaret var ve metin başta
    await expect(page.getByText("kaydedilmedi").first()).toBeAttached(); // sekmede ve dosya ağacında
    await editorText(page).click();
    await toTop(page);
    await expect(editorText(page)).toContainText("kaydedilmemis-tema-testi");

    await page.reload();
    await expect(page.getByRole("button", { name: "Tema: Valve" })).toBeVisible();
    await expect.poll(() => style(page, "body", "background-color")).toBe(rgb(PALETTES.valve.ui.bg));
  });

  test("mobil ekranda tema listesi ekrana sığar ve seçim çalışır", ALL, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await openWeb(page);
    await page.getByRole("button", { name: /^Tema: / }).click();
    const box = (await page.getByRole("listbox", { name: "Temalar" }).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(375);
    await page.getByRole("option", { name: "Gökyüzü" }).click();
    await expect.poll(() => style(page, "body", "background-color")).toBe(rgb(PALETTES.gokyuzu.ui.bg));
  });
});
