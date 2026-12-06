# Test Sonuçları (2026-12-06, güvenlik/performans denetimi)

Ortam: Windows 11, Node 22.20, Python 3.11.1 (venv), MinGW-w64 UCRT64 (GCC 16.2), Edge (kararlı) + Playwright Firefox/WebKit.
Hepsi bu turun son kodu üzerinde, değişikliklerden sonra çalıştırıldı. İlgili raporlar: [SECURITY-AUDIT.md](SECURITY-AUDIT.md),
[MEMORY-PERFORMANCE-AUDIT.md](MEMORY-PERFORMANCE-AUDIT.md), [OPTIMIZATION-REPORT.md](OPTIMIZATION-REPORT.md).

## Özet

| Paket | Komut | Sonuç |
|---|---|---|
| Tür denetimi | `npx tsc --noEmit` (frontend/) | Hatasız |
| Birim (frontend) | `npx vitest run` | **475 / 475** geçti (38 dosya) |
| Python (backend + motor, yerel GPU penceresi dahil) | `.venv/Scripts/python -m pytest -q` | **314 / 314** geçti (210 sn); `pytest -q tests/backend` son koşu 184 / 184 |
| E2E tarayıcı modu | `npx playwright test -c playwright.web.config.ts` (Edge + Firefox + WebKit) | **78 geçti, 1 atlandı** (ağ yavaşlatma testi bilerek yalnız Chromium'da) |
| E2E yerel mod | `npx playwright test` (backend + gerçek MinGW derlemesi + GPU) | **10 / 10** geçti |
| Yayın derlemesi | `npm run build` | Başarılı; `dist/asset-manifest.json` = `dist/assets` (103 dosya), `index.html`'de CSP `<meta>` |

## Bu turda eklenen testler

| Test | Dosya | Neyi doğrular |
|---|---|---|
| Seyrek çıktı hemen gönderilir; `printf` + meşgul döngü çıktıyı yutmaz | `src/runtime/outputBatch.test.ts` | Gerileme testi (aşağıya bakın) |
| Pencere başına anlık mesaj sınırı, sonra birleştirme | aynı | Sel durumunda mesaj sayısı sınırlı |
| Birleştirme, stdout/stderr sırası, sınırda kesme + tek bildirim, UTF-8 bölünmez, meşgul döngüde boyutla gönderim | aynı (6 test) | Worker tarafı 1 MB sınırı |
| `--max-memory` bayrağı (64 KiB'ın katı) | `src/compiler/compiler.test.ts` | Program belleği 1 GiB |
| Derleyici Worker'ı boşta kapanır, derleme sürerken kapanmaz, yeni derlemede yeniden kurulur | aynı (2 test) | Boşta bellek geri verilir |
| Olay sırası, yavaş istemci, boş kayıt bırakmama | `tests/backend/test_events.py` (3) | EventHub |
| `ws_max_size`, yalnız `127.0.0.1`, `server` başlığı yok | `tests/backend/test_main.py` | WS mesaj sınırı |
| Girdi kanalı: 256 B üstü ve metin olmayan mesaj atılır; saniyede 200 sınırı, pencere sıfırlanır | `tests/backend/test_stream_input_limits.py` (3) | Önceden testsiz sınırlar |
| Yayında CSP var; Monaco + derleme + çalıştırma `securitypolicyviolation` üretmez | `e2e-web/web.spec.ts` | Edge, Firefox |
| Yeni sürümde önbellekteki eski dosya silinir, güncel ana betik kalır | aynı | Edge, Firefox |
| Sonsuz `printf`: Durdur < 3 sn, "çıktı sınırı aşıldı" | aynı | Edge, Firefox |
| `malloc` döngüsü 512 MB < ayrılan ≤ 1024 MB, program düzgün biter | aynı | Edge, Firefox |

## Sürecte yakalanan sorunlar (dürüst kayıt)

- **Gerileme bulundu ve düzeltildi.**
  - Çıktı birleştiricinin ilk sürümü, `printf("basladi\n"); for(;;){}` gibi programlarda satırı hiç göstermedi. Mevcut E2E "sonsuz döngü sayfayı dondurmaz" Edge ve Firefox'ta kırıldı.
  - Neden: zamanlayıcıyla gönderim, Worker meşgul döngüdeyken hiç çalışmaz.
  - Düzeltme: seyrek çıktı beklemeden gönderilir, birleştirme yalnız sel durumunda devreye girer.
  - Önce iki birim testi yazıldı ve kırmızı görüldü, sonra düzeltildi. Ardından tüm paketler yeniden koşuldu.
- **Antivirüs CSP'yi değiştiriyor.** Bu makinedeki Kaspersky, sayfadaki CSP `<meta>`'sına kendi adreslerini ekliyor. CSP testi metni birebir değil, yönerge yönerge doğrulayacak biçimde düzeltildi.
- **Yanlış ölçümler atıldı.** Ölçüm betiğindeki üç hata nedeniyle bazı ilk sonuçlar geçersizdi:
  - Eski sunucu yanlış derlemeyi sunuyordu.
  - Derleme süresi zaman aşımına denk geldi (180 sn).
  - Terminal gizliyken çizilmiyordu.

  Bu sonuçlar raporlara alınmadı, betik düzeltilip ölçümler yeniden yapıldı.
- **Derleme betiği.** `npm run build` önce `tsc` çalıştırır. Eklentiler ilk denemede `node:fs` türleri yüzünden derlemeyi durdurdu. `@types/node` eklemek yerine eklentiler `frontend/vite-plugins.mjs` dosyasına taşındı, türleri `vite-plugins.d.mts`'te.

## Bağımlılık ve sır taraması

| Denetim | Önce | Sonra |
|---|---|---|
| `npm audit` (frontend, üretim + geliştirme) | 2 yüksek (`dompurify <3.5.0` GHSA-hrxw-jjj6-2g2j, Monaco üzerinden) | **0** (`overrides: dompurify ^3.5.1`) |
| Yayın paketindeki DOMPurify (`grep` ile `dist/assets/*.js`) | **3.4.15**: Monaco'nun gömülü kopyası; eski `overrides` buna ulaşmıyordu | **yalnız 3.5.1** |
| `pip-audit --skip-editable` (venv) | 30 bulgu, hepsi `filelock 4.2.10` (yalnız pip-audit'in bağımlılığı) | "No known vulnerabilities found" (`filelock 4.3.3`) |
| İzlenen dosyalarda sır (`git grep`: anahtar/parola/özel anahtar/`ghp_`/`sk-`/`AKIA`) | Yok | Yok |
| Git geçmişinde aynı desenler (`git log -p --all`) | 0 eşleşme | 0 eşleşme |
| HTML enjeksiyonu noktaları (`innerHTML`, `dangerouslySetInnerHTML`, `eval`, `new Function`, `frontend/src`) | Yok | Yok |

## Ölçüm koşuları

Yöntem ve tablolar [MEMORY-PERFORMANCE-AUDIT.md](MEMORY-PERFORMANCE-AUDIT.md)'de. Yeniden üretmek için:

- Tarayıcı modu (frontend/ içinde):
  `npm run build`, ardından `node perf/measure-web.mjs <etiket> [dist] [--sel-yok] [--sadece-derleme]`
- Yerel mod servisi: `.venv/Scripts/python perf/measure_backend.py <etiket>`

## Çalıştırılmayanlar

Ayrıntı [REMAINING-RISKS.md](REMAINING-RISKS.md#test-edilemeyenler--ek-altyapı-gerektirenler)'de.

- Canlı Pages sitesinde doğrulama yapılmadı: üretime dokunulmadı.
- macOS/iOS'ta test yapılmadı.
- Saatlerce süren dayanıklılık koşusu yapılmadı.
