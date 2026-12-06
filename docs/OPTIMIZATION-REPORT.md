# Optimizasyon Raporu (2026-12-06)

Bu turda yapılan değişikliklerin listesi. Ölçümler ve yöntem: [MEMORY-PERFORMANCE-AUDIT.md](MEMORY-PERFORMANCE-AUDIT.md);
güvenlik bulguları: [SECURITY-AUDIT.md](SECURITY-AUDIT.md); test çıktıları: [TEST-RESULTS.md](TEST-RESULTS.md).
İlke: çalışan özellik yeniden yazılmadı, mimari değişmedi, hiçbir güvenlik kontrolü gevşetilmedi; her değişiklik
ölçümle ya da testle gerekçelendirildi. Ölçümle doğrulanamayan değişiklik "kazanç" olarak yazılmadı.

| Tespit edilen sorun | Önem derecesi | Etkilenen dosya | Kök neden | Yapılan düzeltme | Test | Sonuç |
|---|---|---|---|---|---|---|
| Çıktı seli sekmeyi boğup çökertiyor | Yüksek (kaynak), Orta (güvenlik) | `frontend/src/runtime/outputBatch.ts` (yeni), `program-worker.ts`, `runner.ts` | Her `fd_write` → ayrı `postMessage`; 1 MB sınırı ana iş parçacığında | `OutputBatcher`: seyrek çıktı hemen gönderilir (50 ms'de ilk 64 mesaj), selde birleştirilir (64 KiB ya da yeni 50 ms penceresi; zamanlayıcı gerekmez, meşgul döngüde de çalışır); 1 MB sınırı Worker'da, kesilince tek `truncated` mesajı | `outputBatch.test.ts` (8), E2E "sonsuz printf seli…", ölçüm 6–7 | 5181 MB + çökme → 655 MB; ana iş parçacığı CPU 0,04 sn/20 sn; Durdur anında |
| Program belleği sınırsız | Orta | `frontend/src/compiler/compiler.ts` | `--max-memory` yok (wasm32 → 4 GB) | `-Wl,--max-memory=1073741824` (`MAX_PROGRAM_MEMORY`) | `compiler.test.ts`, E2E "program belleği 1 GB…", ölçüm 8 | Tepe 7997 MB → 625 MB; program 1008 MB'ta NULL alır |
| Boşta derleyici Worker'ı ~135 MB tutuyor | Orta | `frontend/src/compiler/compiler.ts` | clang Worker'ı ve açılmış kaynakları sayfa ömrü boyunca kalıyordu | 3 dk boşta kalınca Worker sonlandırılır, sonraki derlemede yeniden kurulur (derleme sürerken asla) | `compiler.test.ts` (2 yeni, sahte zamanlayıcı) | 3,5 dk boşta: 505–524 MB → 365–390 MB (üç koşu); bedeli: boşta sonrası ilk derleme +0,66 sn |
| Her yayın ziyaretçinin önbelleğinde kalıcı çöp bırakıyor | Orta (disk) | `frontend/public/sw.js`, `vite-plugins.mjs` | Önbellek yalnız eklenir, hiç budanmaz; içerik özetli adlar her sürümde değişir | Derlemede `asset-manifest.json`; sayfa ağdan gelince listede olmayan `assets/` girdileri silinir (liste alınamazsa hiçbir şey silinmez) | E2E "yeni sürüm yayınlanınca…" | Son iki derleme arasında 19 dosya / 4,72 MB eski girdi silinir (ölçüm: dosya karşılaştırması) |
| Eski DOMPurify yayında | Orta | `frontend/vite-plugins.mjs`, `package.json` | Monaco'nun gömülü kopyası `overrides`'tan etkilenmiyor | Monaco'nun içe aktarması güncel pakete yönlendirildi | Derleme çıktısında sürüm araması, E2E | Bkz. [SECURITY-AUDIT.md](SECURITY-AUDIT.md) |
| Pages'te CSP yok | Orta | `frontend/vite-plugins.mjs` | Statik barındırma başlık koyamıyor | Derlemede CSP `<meta>` | E2E "yayınlanan sayfada CSP var…" | Bkz. [SECURITY-AUDIT.md](SECURITY-AUDIT.md) |
| Kimliksiz WS mesajı 16 MiB'e kadar | Düşük | `backend/__main__.py` | uvicorn varsayılanı | `ws_max_size = 128 KiB` | `test_main.py` | Ölçümde fark yok (savunma derinliği) |
| EventHub boş kayıtları | Düşük | `backend/events.py` | Boşalan anahtar silinmiyordu | Silinir; `publish` kayıt açmaz | `test_events.py` (3) | Birim testte `_subs == {}` |
| Girdi kanalı sınırlarının testi yok | Düşük (test açığı) | `backend/stream.py` | — | Kod değişmedi, test eklendi | `test_stream_input_limits.py` (3) | 256 B ve 200/sn sınırı doğrulandı |
| Geliştirici venv'inde `filelock` açıkları; `.gitignore` dar | Düşük | `.venv`, `.gitignore` | Eski sürüm; `.env.*` kapsanmıyordu | `filelock 4.3.3`; `.env.*`, `*.pem`, `*.key` | `pip-audit`, sır taraması | Temiz |

## Tekrarlanabilir ölçüm araçları (depoya eklendi)

- `frontend/perf/measure-web.mjs` — tarayıcı modu; `node perf/measure-web.mjs <etiket> [dist klasörü] [--sel-yok] [--sadece-derleme]`
- `perf/measure_backend.py` — yerel mod servisi; `.venv/Scripts/python perf/measure_backend.py <etiket> [--ayrinti]`

## Bilerek yapılmayanlar

- Monaco'yu yalnız C/C++ dilleriyle derlemek (indirme boyutunu düşürür) — arayüz kodunda kapsamlı değişiklik ister,
  ölçülen bir bellek sorunu değil; [REMAINING-RISKS.md](REMAINING-RISKS.md).
- Terminal geri kaydırma (5000 satır) ve olay kuyruğu (5000) sınırları ölçümde sorun çıkarmadı; değiştirilmedi.
