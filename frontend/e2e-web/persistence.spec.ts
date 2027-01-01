// Kod kaybı koruması: otomatik kayıt, son proje, iki sekme, depolama kapalıyken çalışma.
import { type Page, expect, test } from "@playwright/test";

const ALL = { tag: "@tum-tarayicilar" };
let n = 0;
const uniqueName = (p: string) => `${p}-${Date.now().toString(36)}-${n++}`;
const code = (page: Page) => page.locator(".monaco-editor .view-lines").first();
const project = (page: Page) => page.getByLabel("Proje", { exact: true });
const editHere = (page: Page) => page.getByRole("button", { name: "Burada düzenle" });

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => localStorage.setItem("oglide.tour", "done"));
});

/** Dosya başı. Playwright'ın WebKit'i kendini Mac olarak tanıtır; Monaco orada Mac kısayolunu bekler. */
const toTop = (page: Page) => page.keyboard.press(test.info().project.name === "webkit" ? "Meta+ArrowUp" : "Control+Home");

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
  await expect(code(page)).toBeVisible();
}

async function typeAtTop(page: Page, text: string) {
  await page.bringToFront();
  await code(page).click();
  await toTop(page);
  await page.keyboard.type(text);
}

/** Depodaki içerik: arayüzün söylediğine değil, gerçekten yazılana bakılır. */
const stored = (page: Page, name: string) =>
  page.evaluate(
    (key) =>
      new Promise<string>((resolve, reject) => {
        const open = indexedDB.open("opengl-web-ide", 1);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const get = open.result.transaction("kv").objectStore("kv").get(key);
          get.onsuccess = () => {
            resolve(JSON.stringify(get.result ?? null));
            open.result.close();
          };
        };
      }),
    `files:${name}`,
  );

test("yazılan kod Ctrl+S olmadan kaydedilir; yenileyince son proje ve kod geri gelir", ALL, async ({ page }) => {
  await openWeb(page);
  const name = uniqueName("oto");
  await createProject(page, name);
  await typeAtTop(page, "//otomatik1 ");
  await expect(page.getByText("Kaydediliyor…")).toBeVisible();
  await expect(page.getByText("Kaydedildi", { exact: true })).toBeVisible();
  expect(await stored(page, name)).toContain("otomatik1");
  await expect(page.getByText("kaydedilmedi")).toHaveCount(0);

  await page.reload(); // kaydedildiği için tarayıcı "ayrılmak istiyor musun" diye sormaz
  await expect(project(page)).toHaveValue(name);
  await expect(code(page)).toContainText("otomatik1");
  await expect(editHere(page)).toHaveCount(0); // kendi eski kilidine takılmaz
});

test("durmadan yazılırken de en geç birkaç saniyede bir kaydedilir", async ({ page }) => {
  await openWeb(page);
  const name = uniqueName("surekli");
  await createProject(page, name);
  await typeAtTop(page, "//");
  let saved = false;
  for (let i = 0; i < 40 && !saved; i++) {
    await page.keyboard.type("abc");
    await page.waitForTimeout(250);
    saved = (await stored(page, name)).includes("//abc");
  }
  expect(saved).toBe(true);
});

test("arayüz yazmanın gerisinde kalınca kod karışmaz (art arda, beklemesiz tuşlar)", ALL, async ({ page }) => {
  await openWeb(page);
  const name = uniqueName("hizli");
  await createProject(page, name);
  await page.waitForTimeout(1000); // renklendirme süslemeleri hazır: her tuşta arayüz işi var
  const text = "//abcdefghijklmnopqrstuvwxyz0123456789 ";
  await typeAtTop(page, text);
  await expect.poll(() => stored(page, name)).toContain(`"${text}/* `);
});

test("iki sekme aynı proje: ikincisi salt okunur, canlı güncellenir; Burada düzenle hiçbir kodu kaybetmez", ALL, async ({ page, context }) => {
  await openWeb(page);
  const name = uniqueName("iki");
  await createProject(page, name);
  const second = await context.newPage();
  await openWeb(second);
  await expect(project(second).locator("option", { hasText: name })).toHaveCount(1);
  await expect(project(second)).toHaveValue(""); // başka sekmede açık proje kendiliğinden açılmaz
  await project(second).selectOption(name);
  await expect(editHere(second)).toBeVisible();
  await expect(second.getByRole("button", { name: "Yeni dosya" })).toHaveCount(0);
  await expect(second.getByRole("button", { name: "Projeyi sil" })).toHaveCount(0);

  await typeAtTop(second, "//yasak "); // salt okunur: yazılmaz
  await expect(code(second)).not.toContainText("yasak");

  await typeAtTop(page, "//birinci ");
  await expect(code(second)).toContainText("birinci"); // düzenleyen kaydedince burada da görünür

  await typeAtTop(page, "//sonanda "); // henüz kaydedilmeden devral
  await editHere(second).click();
  await expect(editHere(page)).toBeVisible();
  await expect(editHere(second)).toHaveCount(0);
  await expect(code(second)).toContainText("sonanda");
  await typeAtTop(second, "//ikinci ");
  await expect(code(page)).toContainText("ikinci");
  const all = await stored(second, name);
  for (const t of ["birinci", "sonanda", "ikinci"]) expect(all).toContain(t);
  expect(all).not.toContain("yasak");

  await second.close(); // kilit tarayıcıca bırakılır
  await editHere(page).click();
  await expect(editHere(page)).toHaveCount(0);
  await typeAtTop(page, "//geri ");
  await expect.poll(() => stored(page, name)).toContain("geri");
});

test("depolama kapalıysa uyarır ama proje açılır ve düzenlenir", ALL, async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException("engelli", "SecurityError");
    };
  });
  await openWeb(page);
  await expect(page.getByText(/Tarayıcı depolamaya izin vermiyor/)).toBeVisible();
  await createProject(page, uniqueName("gecici"));
  await typeAtTop(page, "//gecici ");
  await expect(code(page)).toContainText("gecici");
  await expect(page.getByText("kaydedilmedi")).toHaveCount(0); // bellekteki depoya kaydedildi
});

test("silinen dosya otomatik kayıtla geri gelmez", async ({ page }) => {
  await openWeb(page);
  const name = uniqueName("sil");
  await createProject(page, name);
  await typeAtTop(page, "//x ");
  await page.getByRole("button", { name: "Sil main.c" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Dosyayı sil" }).click();
  await expect(page.locator(".monaco-editor")).toHaveCount(0);
  await page.waitForTimeout(1500);
  expect(await stored(page, name)).toBe("{}");
});
