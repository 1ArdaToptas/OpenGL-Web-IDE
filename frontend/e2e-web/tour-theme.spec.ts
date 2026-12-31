// Tanıtım turu ve 11 temalı tasarım sistemi — tarayıcı modu, backend yok.
import { type Page, expect, test } from "@playwright/test";
import { PALETTES, type Palette, contrast } from "../src/features/theme/palettes";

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
const editorText = (page: Page) => page.locator(".monaco-editor .view-lines").first();
/** Dosya başına git. Playwright'ın WebKit'i kendini Mac olarak tanıtır; Monaco orada Mac kısayolunu bekler. */
const toTop = (page: Page) => page.keyboard.press(test.info().project.name === "webkit" ? "Meta+ArrowUp" : "Control+Home");

// ---------------------------------------------------------------- Tanıtım turu

test.describe("tanıtım turu", () => {
  test("ilk girişte açılır; İleri/Geri; her adım doğru alanı vurgular; Bitir kalıcı; ? yeniden başlatır", ALL, async ({ page }) => {
    await openWeb(page);
    await expect(tour(page)).toContainText("1/6");
    await expect(tour(page)).toContainText("Yeni proje");
    await expect(active(page)).toHaveAttribute("data-tour", "new-project");

    const expected = [
      ["2/6", "Projeler ve örnekler", ["projects"]],
      ["3/6", "Çalıştır", ["run"]],
      ["4/6", "Çıktı ve hatalar", ["output"]],
      ["5/6", "Ayrı pencere", ["viewer"]],
      ["6/6", "Arayüz", ["theme", "splitter", "help"]],
    ] as const;
    for (const [n, title, targets] of expected) {
      await tour(page).getByRole("button", { name: "İleri" }).click();
      await expect(tour(page)).toContainText(n);
      await expect(tour(page)).toContainText(title);
      await expect(active(page)).toHaveCount(targets.length);
      for (const t of targets) await expect(page.locator(`[data-tour="${t}"]`)).toHaveAttribute("data-tour-active", "true");
      if (n === "3/6") await expect(tour(page)).toContainText(/tarayıcında/); // tarayıcı modunda "sunucu" denmez
    }
    await tour(page).getByRole("button", { name: "Geri" }).click();
    await expect(tour(page)).toContainText("5/6");
    await tour(page).getByRole("button", { name: "İleri" }).click();
    await tour(page).getByRole("button", { name: "Bitir" }).click();
    await expect(tour(page)).toBeHidden();
    await expect(active(page)).toHaveCount(0);

    await page.reload();
    await expect(page.getByText(/Tarayıcı modu/)).toBeVisible();
    await expect(tour(page)).toBeHidden();
    await page.getByRole("button", { name: "Yardım: tanıtım turu" }).click();
    await expect(tour(page)).toContainText("1/6");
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
    for (let i = 0; i < 5; i++) {
      const box = (await tour(page).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(375);
      expect(box.y + box.height).toBeLessThanOrEqual(812);
      await tour(page).getByRole("button", { name: "İleri" }).click();
    }
    await expect(tour(page)).toContainText("6/6");
  });

  test("balon seçili temanın renklerini kullanır", ALL, async ({ page }) => {
    await skipTour(page);
    await openWeb(page);
    await pickTheme(page, "Koyu yeşil");
    await page.getByRole("button", { name: "Yardım: tanıtım turu" }).click();
    await expect.poll(() => tour(page).evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(rgb(PALETTES.matrix.ui.surface));
  });
});

// ---------------------------------------------------------------- Temalar

test.describe("temalar", () => {
  test.beforeEach(({ page }) => skipTour(page));

  test("11 tema tek tıkla seçilir: paneller, editör, terminal değişir; yazılan kod kaybolmaz; okunabilirlik yeterli", ALL, async ({ page }) => {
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
    await expect(list.getByRole("option")).toHaveCount(11);
    await expect(list.locator("[data-swatch]")).toHaveCount(33); // her temada 3 renk önizlemesi
    await page.keyboard.press("Escape");

    // Tema değişince editör ve terminal yeniden oluşturulmaz: aynı DOM düğümleri kalır
    await page.evaluate(() => {
      for (const s of [".monaco-editor", ".xterm"]) (document.querySelector(s) as HTMLElement).dataset.ayniDugum = "1";
    });
    for (const [id, p] of Object.entries<Palette>(PALETTES)) {
      await pickTheme(page, p.label);
      await expect(page.locator("html")).toHaveAttribute("data-theme", id);
      await expect.poll(() => style(page, "body", "background-color")).toBe(rgb(p.ui.bg));
      await expect.poll(() => style(page, "header", "background-color")).toBe(rgb(p.skin?.["--w98-face"] ?? p.ui.surface));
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
    await expect(page.locator(".monaco-editor[data-ayni-dugum]")).toHaveCount(1);
    await expect(page.locator(".xterm[data-ayni-dugum]")).toHaveCount(1);
    // Kaydedilmemiş değişiklik duruyor: sekmede işaret var ve metin başta
    await expect(page.getByText("kaydedilmedi").first()).toBeAttached(); // sekmede ve dosya ağacında
    await editorText(page).click();
    await toTop(page);
    await expect(editorText(page)).toContainText("kaydedilmemis-tema-testi");

    await page.reload();
    await expect(page.getByRole("button", { name: "Tema: Windows 98 Klasik" })).toBeVisible(); // son seçilen tema
    await expect.poll(() => style(page, "body", "background-color")).toBe(rgb(PALETTES.win98.ui.bg));
  });

  for (const id of ["yakut", "lagun", "win98"] as const) {
    const p: Palette = PALETTES[id];
    test(`${p.label}: pencere, bildirim, tur, sorunlar ve sözdizimi temaya uyar; dar ekranda taşma yok`, ALL, async ({ page }) => {
      await openWeb(page);
      await pickTheme(page, p.label);
      const inTheme = (loc: ReturnType<Page["locator"]>) =>
        expect.poll(() => loc.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(rgb(p.skin?.["--w98-face"] ?? p.ui.surface));

      await page.getByRole("button", { name: "Yeni proje" }).click();
      const d = page.getByRole("dialog", { name: "Yeni proje" });
      await inTheme(d);
      await d.getByLabel("Proje adı").fill(`t-${id}-${Date.now().toString(36)}`);
      await d.getByRole("button", { name: "Oluştur" }).click();
      await inTheme(page.getByRole("region", { name: "Bildirimler" }).locator("[data-kind=success]").first());

      // Monaco: anahtar sözcük / yorum rengi paletten
      await expect(page.locator(".monaco-editor").first()).toBeVisible();
      await editorText(page).click();
      await toTop(page);
      await page.keyboard.insertText("/* yorum */ static int renk = 1;\n");
      const token = (t: string) =>
        page.evaluate((x) => {
          const el = [...document.querySelectorAll(".monaco-editor .view-line span span")].find((e) => e.textContent?.trim() === x);
          return el ? getComputedStyle(el).color : "";
        }, t);
      await expect.poll(() => token("static")).toBe(rgb(`#${p.syntax.keyword}`));
      await expect.poll(() => token("1")).toBe(rgb(`#${p.syntax.number}`));

      await page.getByRole("button", { name: "Projeyi sil" }).click();
      await inTheme(page.getByRole("alertdialog"));
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "Yardım: tanıtım turu" }).click();
      await inTheme(tour(page));
      await page.keyboard.press("Escape");

      await page.setViewportSize({ width: 375, height: 740 });
      await page.getByRole("button", { name: "Yeni proje" }).click();
      const box = (await d.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(375);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
      await page.keyboard.press("Escape");

      await page.reload();
      await expect(page.getByRole("button", { name: `Tema: ${p.label}` })).toBeVisible();
    });
  }

  test("Windows 98: düğmeler kabartmalı, basılınca içe çöker; başlık çubuğu mavi geçişli; başka temada iz kalmaz", ALL, async ({ page }) => {
    await openWeb(page);
    await pickTheme(page, "Windows 98 Klasik");
    const btn = page.getByRole("button", { name: "Yeni proje" });
    const shadow = () => btn.evaluate((el) => getComputedStyle(el).boxShadow);
    const raised = await shadow();
    expect(raised).toMatch(/^rgb\(0, 0, 0\) -1px -1px .*inset/); // sağ-alt koyu, sol-üst beyaz
    expect(raised).toContain("rgb(255, 255, 255) 1px 1px");
    const box = (await btn.boundingBox())!;
    await page.mouse.move(box.x + 10, box.y + 10);
    await page.mouse.down();
    await expect.poll(shadow).toMatch(/^rgb\(0, 0, 0\) 1px 1px .*inset/);
    await page.mouse.up();
    const title = page.getByRole("dialog", { name: "Yeni proje" }).getByRole("heading");
    expect(await title.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain("rgb(0, 0, 128)");
    await page.keyboard.press("Escape");

    await pickTheme(page, "Standart (koyu)");
    expect(await shadow()).toBe("none");
    expect(await btn.evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).not.toBe("0px");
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
