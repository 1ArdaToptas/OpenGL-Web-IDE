// Tarayıcı modu bellek/CPU ölçümü (docs/MEMORY-PERFORMANCE-AUDIT.md). Tekrarlanabilir: aynı senaryolar, aynı sıra.
// Kullanım (frontend/ içinde, önce `npm run build`):  node perf/measure-web.mjs [etiket]
// - Derlenmiş site `vite preview` ile 127.0.0.1:4175'te sunulur (backend yok).
// - Ölçüt 1: bu Edge örneğinin TÜM süreç ağacının özel belleği (Windows PrivatePageCount toplamı, MB) — sekme +
//   GPU + Worker'lar dahil; kullanıcının Görev Yöneticisi'nde gördüğüne en yakın sayı.
// - Ölçüt 2: ana sayfanın JS yığını (CDP Performance.getMetrics JSHeapUsedSize, MB; Worker'lar hariç).
// - Ölçüt 3: ana iş parçacığı CPU süresi (CDP TaskDuration, s) — senaryo boyunca artış.
import { chromium } from "@playwright/test";
import { execFileSync, spawn } from "node:child_process";

const label = process.argv[2] ?? "olcum";
const DIST = process.argv[3] ?? "dist"; // ör. eski/yeni sürümü ayrı klasörlerden ölçmek için
const PORT = 4175;
const URL_ = `http://127.0.0.1:${PORT}/`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function treePrivateMB(rootPid) {
  const ps = `
$all = Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,PrivatePageCount
$ids = New-Object System.Collections.Generic.HashSet[int]; [void]$ids.Add(${rootPid})
do { $n = $ids.Count; foreach ($p in $all) { if ($ids.Contains([int]$p.ParentProcessId)) { [void]$ids.Add([int]$p.ProcessId) } } } while ($ids.Count -ne $n)
$sum = 0; foreach ($p in $all) { if ($ids.Contains([int]$p.ProcessId)) { $sum += [int64]$p.PrivatePageCount } }
[int64]($sum / 1KB)`; // tamsayı KB: Türkçe yerelde ondalık virgül sorunu olmasın
  return +(Number(execFileSync("powershell", ["-NoProfile", "-Command", ps], { encoding: "utf8" }).trim()) / 1024).toFixed(1);
}

const freePort = () =>
  execFileSync("powershell", ["-NoProfile", "-Command", `Get-NetTCPConnection -LocalPort ${PORT} -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }; exit 0`]);
// Önceki (çöken) bir ölçümden kalan sunucu başka bir derlemeyi sunmasın: portu boşalt, çıkışta (hata olsa da) kapat
freePort();
process.on("exit", () => { try { freePort(); } catch { /* yok */ } });
const server = spawn("npx", ["vite", "preview", "--outDir", DIST, "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], { shell: true, stdio: "ignore" });
for (let i = 0; i < 60; i++) {
  try { if ((await fetch(URL_)).ok) break; } catch { /* henüz değil */ }
  await sleep(500);
}
// Sunulan sayfa gerçekten istenen derleme mi? (ana betik adı DIST/index.html ile aynı olmalı)
{
  const { readFileSync } = await import("node:fs");
  const want = readFileSync(`${DIST}/index.html`, "utf8").match(/assets\/index-[\w-]+\.js/)?.[0];
  const got = (await (await fetch(URL_)).text()).match(/assets\/index-[\w-]+\.js/)?.[0];
  if (!want || want !== got) throw new Error(`Yanlış derleme sunuluyor: beklenen ${want}, gelen ${got}`);
  console.log(JSON.stringify({ derleme: DIST, anaBetik: got }));
}

const bs = await chromium.launchServer({ channel: "msedge", headless: true });
const browser = await chromium.connect(bs.wsEndpoint());
const rootPid = bs.process().pid;
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
await ctx.addInitScript(() => localStorage.setItem("oglide.tour", "done"));
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await cdp.send("Performance.enable");
const metric = async (name) => (await cdp.send("Performance.getMetrics")).metrics.find((m) => m.name === name)?.value ?? 0;

const rows = [];
let runNo = 0; // timedRun sayacı
async function sample(step) {
  await sleep(1500);
  await cdp.send("HeapProfiler.collectGarbage").catch(() => {});
  await sleep(500);
  const row = {
    adim: step,
    surecAgaciMB: treePrivateMB(rootPid),
    jsYiginiMB: +((await metric("JSHeapUsedSize")) / 1048576).toFixed(1),
    anaIsCpuSn: +(await metric("TaskDuration")).toFixed(2),
  };
  rows.push(row);
  console.log(JSON.stringify(row));
}

const editor = () => page.locator(".monaco-editor .view-lines").first();
async function setCode(code) {
  await editor().click();
  await page.keyboard.press("Control+A");
  await page.keyboard.press("Delete");
  await page.keyboard.insertText(code);
}
const runBtn = () => page.getByRole("button", { name: "Çalıştır", exact: true });
const stopBtn = () => page.getByRole("button", { name: "Durdur", exact: true });
const status = () => page.getByRole("status");

await page.goto(URL_);
await page.getByText(/Tarayıcı modu/).waitFor();
await sample("1 açılış (boşta)");

await page.getByRole("button", { name: "Yeni proje" }).click();
const d = page.getByRole("dialog", { name: "Yeni proje" });
await d.getByLabel("Proje adı").fill(`perf-${Date.now().toString(36)}`);
await d.getByRole("button", { name: "Oluştur" }).click();
await editor().waitFor();
await sample("2 proje açık");

const ONLY_COMPILE = process.argv.includes("--sadece-derleme"); // yalnızca derleme süresi (adım 3–8 atlanır)
if (!ONLY_COMPILE) {
await runBtn().click();
await page.getByLabel(/Program penceresi/).waitFor({ timeout: 180_000 });
await sleep(3000);
await sample("3 başlangıç programı çalışıyor (ilk derleme)");
await stopBtn().click();
await status().filter({ hasText: "Hazır" }).waitFor();
await sample("4 durduruldu");

// Sızıntı kontrolü: 10 derle-çalıştır-durdur döngüsü
for (let i = 0; i < 10; i++) {
  await runBtn().click();
  await page.getByLabel(/Program penceresi/).waitFor();
  await status().filter({ hasText: "Çalışıyor" }).waitFor();
  await sleep(1000);
  await stopBtn().click();
  await status().filter({ hasText: "Hazır" }).waitFor();
}
await sample("5 10 çalıştır/durdur döngüsü sonrası");

const SKIP_FLOOD = process.argv.includes("--sel-yok"); // eski sürüm bu adımda çöküyor: diğer adımlar için atla
if (!SKIP_FLOOD) {
// Çıktı seli: sonsuz printf, 20 sn
await setCode('#include <stdio.h>\nint main(void){ for(;;) printf("cok uzun bir satir cikti 0123456789\\n"); }\n');
await runBtn().click();
await status().filter({ hasText: "Çalışıyor" }).waitFor({ timeout: 120_000 });
const cpu0 = await metric("TaskDuration");
await sleep(20_000);
const cpuFlood = (await metric("TaskDuration")) - cpu0;
await sample("6 çıktı seli 20 sn (çalışırken)");
// Durdur'un tepki süresi: ana iş parçacığı boğulmuşsa tıklama gecikir
const t0 = Date.now();
await stopBtn().click({ timeout: 300_000 });
await status().filter({ hasText: "Hazır" }).waitFor({ timeout: 300_000 });
console.log(JSON.stringify({ ciktiSeliAnaIsCpuSn20: +cpuFlood.toFixed(2), durdurTepkiSn: +((Date.now() - t0) / 1000).toFixed(1) }));
await sample("7 çıktı seli durduruldu");
}

// Bellek bombası: malloc NULL dönene dek
await setCode(
  '#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\nint main(void){ size_t n=0; for(;;){ char *p=malloc(16u<<20); if(!p) break; memset(p,1,16u<<20); n++; }\n printf("ayrilan MB: %zu\\n", n*16); return 0; }\n',
);
await runBtn().click();
await status().filter({ hasText: /Çalışıyor|Hazır/ }).waitFor({ timeout: 120_000 });
let peak = 0;
for (let i = 0; i < 20; i++) {
  peak = Math.max(peak, treePrivateMB(rootPid));
  if (await status().filter({ hasText: "Hazır" }).count()) break;
  await sleep(1000);
}
const term = await page.locator(".xterm-rows").innerText();
console.log(JSON.stringify({ bellekBombasiTepeMB: peak, cikti: (term.match(/ayrilan MB: \d+/) ?? ["(yok)"])[0] }));
if (!(await status().filter({ hasText: "Hazır" }).count())) {
  await stopBtn().click();
  await status().filter({ hasText: "Hazır" }).waitFor();
}
await sample("8 bellek bombası bitti");
} // !ONLY_COMPILE

if (ONLY_COMPILE) console.log(JSON.stringify({ derlemeIlkSn: await timedRun() }));

// Derleme süresi (aynı küçük program): derleyici sıcakken, sonra 3,5 dk boşta bekleyip yeniden
async function timedRun() {
  // Durum çubuğu "Hazır"dan çıkıp yeniden "Hazır" olana dek (derleme + kısa programın çalışması). Terminal başsız
  // tarayıcıda geç çizildiği için ölçüt olarak kullanılmaz; durum metni sayfa içinde MutationObserver ile izlenir.
  await setCode(`#include <stdio.h>
int main(void){ puts("BITTI-${++runNo}"); return 0; }
`);
  await page.evaluate(() => {
    const el = document.querySelector('[role="status"]');
    const w = window; w.__t = { left: false, done: 0, t0: performance.now() };
    w.__obs?.disconnect();
    w.__obs = new MutationObserver(() => {
      const ready = /Hazır/.test(el.textContent);
      if (!ready) w.__t.left = true; else if (w.__t.left && !w.__t.done) w.__t.done = performance.now();
    });
    w.__obs.observe(el, { subtree: true, childList: true, characterData: true });
    w.__t.t0 = performance.now();
  });
  await runBtn().click();
  await page.waitForFunction(() => window.__t.done > 0, null, { timeout: 180_000 });
  return +((await page.evaluate(() => window.__t.done - window.__t.t0)) / 1000).toFixed(2);
}
const warm = await timedRun();
await sleep(210_000);
await sample("9 3,5 dk boşta");
const afterIdle = await timedRun();
console.log(JSON.stringify({ derlemeSicakSn: warm, derlemeBostaSonrasiSn: afterIdle }));
await sample("10 boşta sonrası derleme");

console.log("TABLO " + label + " " + JSON.stringify(rows));
await browser.close();
await bs.close();
server.kill();
execFileSync("powershell", ["-NoProfile", "-Command", `Get-NetTCPConnection -LocalPort ${PORT} -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }`]);
