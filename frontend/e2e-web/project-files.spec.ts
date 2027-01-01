// ZIP indirme/yükleme, bilgisayardan dosya ekleme, yeniden adlandırma.
import { readFileSync } from "node:fs";
import { type Page, expect, test } from "@playwright/test";
import { strToU8, unzipSync, zipSync } from "fflate";

const ALL = { tag: "@tum-tarayicilar" };
let n = 0;
const uniqueName = (p: string) => `${p}-${Date.now().toString(36)}-${n++}`;
const code = (page: Page) => page.locator(".monaco-editor .view-lines").first();
const project = (page: Page) => page.getByLabel("Proje", { exact: true });
const toasts = (page: Page) => page.getByRole("region", { name: "Bildirimler" });
const toTop = (page: Page) => page.keyboard.press(test.info().project.name === "webkit" ? "Meta+ArrowUp" : "Control+Home");

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("oglide.tour", "done"));
  await page.goto("/");
  await expect(page.getByText(/Tarayıcı modu/)).toBeVisible();
});

async function createProject(page: Page, name: string) {
  await page.getByRole("button", { name: "Yeni proje" }).click();
  const d = page.getByRole("dialog", { name: "Yeni proje" });
  await d.getByLabel("Proje adı").fill(name);
  await d.getByRole("button", { name: "Oluştur" }).click();
  await expect(d).toBeHidden();
  await expect(code(page)).toBeVisible();
}

async function menu(page: Page, item: string) {
  await page.getByRole("button", { name: "Proje işlemleri" }).click();
  await page.getByRole("menuitem", { name: item }).click();
}

const upload = (page: Page, input: "zip-input" | "file-input", name: string, data: Uint8Array) =>
  page.getByTestId(input).setInputFiles({ name, mimeType: "application/octet-stream", buffer: Buffer.from(data) });

test("ZIP: kaydedilmemiş değişiklik dahil iner; geri yüklenince yeni adla ve aynı içerikle açılır", ALL, async ({ page }) => {
  const name = uniqueName("zip");
  await createProject(page, name);
  await code(page).click();
  await toTop(page);
  await page.keyboard.type("//zipdeneme ");
  const downloading = page.waitForEvent("download");
  await menu(page, "ZIP olarak indir");
  const dl = await downloading;
  expect(dl.suggestedFilename()).toBe(`${name}.zip`);
  const zip = new Uint8Array(readFileSync(await dl.path()));
  const text = new TextDecoder().decode(unzipSync(zip)["src/main.c"]);
  expect(text).toMatch(/^\/\/zipdeneme /);

  await upload(page, "zip-input", `${name}.zip`, zip);
  await expect(project(page)).toHaveValue(`${name}-2`);
  await expect(code(page)).toContainText("zipdeneme");
  await expect(project(page).locator("option", { hasText: name })).toHaveCount(2); // eskisi duruyor
});

test("yabancı ZIP: dosyalar yerine konur, alınmayanlar söylenir, program çalışır; bozuk ZIP açık hata verir", async ({ page }) => {
  const src = '#include <stdio.h>\nint main(void){FILE*f=fopen("src/veri.ppm","rb");printf("bayt=%d\\n",f?fgetc(f):-1);return 0;}\n';
  await upload(page, "zip-input", "Ödev 7.zip", zipSync({ "Ödev 7/main.c": strToU8(src), "Ödev 7/veri.ppm": new Uint8Array([200, 0]), "Ödev 7/a.exe": new Uint8Array(3) }));
  await expect(project(page)).toHaveValue("Odev_7");
  await expect(toasts(page)).toContainText("1 dosya alınmadı");
  await expect(toasts(page)).toContainText("a.exe");
  await page.getByRole("button", { name: "Çalıştır", exact: true }).click();
  await expect(page.getByText(/Program çıkış kodu 0/)).toBeVisible({ timeout: 120_000 }); // alt çubuk
  await page.getByRole("tab", { name: "Terminal" }).click();
  await expect(page.locator(".xterm-rows")).toContainText("bayt=200");

  await upload(page, "zip-input", "bozuk.zip", strToU8("zip değil"));
  await expect(toasts(page)).toContainText("Geçerli, parolasız bir ZIP");
  await expect(project(page)).toHaveValue("Odev_7");
});

test("bilgisayardan dosya ekle: resim eklenir, var olan dosya için sorulur", ALL, async ({ page }) => {
  await createProject(page, uniqueName("ekle"));
  await upload(page, "file-input", "kedi resmi.bmp", new Uint8Array([66, 77, 0]));
  await expect(page.getByRole("button", { name: "kedi_resmi.bmp", exact: true })).toBeVisible();
  await expect(toasts(page)).toContainText('fopen("src/kedi_resmi.bmp", "rb")');

  await upload(page, "file-input", "main.c", strToU8("//disaridan\n"));
  const ask = page.getByRole("alertdialog", { name: "Dosyanın üzerine yazılsın mı?" });
  await ask.getByRole("button", { name: "Vazgeç" }).click();
  await expect(code(page)).toContainText("Başlangıç");
  await upload(page, "file-input", "main.c", strToU8("//disaridan\n"));
  await ask.getByRole("button", { name: "Üzerine yaz" }).click();
  await expect(code(page)).toContainText("disaridan"); // açık sekme de yenilenir
});

test("dosya ve proje adı değişir: açık sekme, içerik ve yenileme korunur", ALL, async ({ page }) => {
  const name = uniqueName("ad");
  await createProject(page, name);
  await code(page).click();
  await toTop(page);
  await page.keyboard.type("//korunan ");
  await page.getByLabel("main.c", { exact: true }).hover();
  await page.getByRole("button", { name: "Yeniden adlandır main.c" }).click();
  const input = page.getByLabel("Dosyanın yeni yolu");
  await input.fill("src/a.exe");
  await input.press("Enter");
  await expect(page.getByText(/İzinli olmayan uzantı/)).toBeVisible();
  await input.fill("src/ana.c");
  await input.press("Enter");
  await expect(input).toBeHidden();
  await expect(page.getByRole("button", { name: "Kapat ana.c" })).toBeVisible();
  await expect(code(page)).toContainText("korunan");
  await expect(page.getByRole("button", { name: "main.c", exact: true })).toHaveCount(0);

  await menu(page, "Projeyi yeniden adlandır");
  const d = page.getByRole("dialog", { name: "Projeyi yeniden adlandır" });
  await d.getByLabel("Yeni ad").fill(`${name}-son`);
  await d.getByRole("button", { name: "Adı değiştir" }).click();
  await expect(project(page)).toHaveValue(`${name}-son`);
  await expect(toasts(page).locator("[role=alert]")).toHaveCount(0);
  await expect(page.getByText("Kaydedildi", { exact: true })).toBeVisible();
  await page.reload();
  await expect(project(page)).toHaveValue(`${name}-son`);
  await expect(code(page)).toContainText("korunan");
  await expect(project(page).locator("option")).toHaveCount(2); // yer tutucu + proje
});

test("proje menüsü klavyeyle kullanılır: aşağı ok açar, oklar gezer, Esc kapatıp odağı geri verir", async ({ page }) => {
  await createProject(page, uniqueName("menu"));
  const button = page.getByRole("button", { name: "Proje işlemleri" });
  await button.focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "ZIP olarak indir" })).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(page.getByRole("menuitem", { name: "Projeyi yeniden adlandır" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(button).toBeFocused();
});

for (const width of [1024, 1280]) {
  test(`${width} px: proje açıkken araç çubuğundaki bütün düğmeler ekrana sığar`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await createProject(page, uniqueName("genislik"));
    const right = await page.locator("header [role=status]").evaluate((el) => el.getBoundingClientRect().right);
    expect(right).toBeLessThanOrEqual(width);
    expect((await project(page).boundingBox())!.width).toBeGreaterThanOrEqual(96); // proje adı okunur
  });
}
