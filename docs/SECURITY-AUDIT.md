# Güvenlik Denetimi (2026-12-06)

Önceki gözden geçirme ve tehdit modeli: [SECURITY-REVIEW.md](SECURITY-REVIEW.md) (burada tekrarlanmaz).
RAM/CPU bulguları: [MEMORY-PERFORMANCE-AUDIT.md](MEMORY-PERFORMANCE-AUDIT.md). Yapılan değişikliklerin özeti:
[OPTIMIZATION-REPORT.md](OPTIMIZATION-REPORT.md). Test çıktıları: [TEST-RESULTS.md](TEST-RESULTS.md). Açık kalanlar:
[REMAINING-RISKS.md](REMAINING-RISKS.md).

## Kapsam ve yöntem

- **İki çalışma biçimi:** tarayıcı modu (GitHub Pages, sunucusuz; kullanıcı kodu ziyaretçinin sekmesinde Worker + WASM
  olarak çalışır) ve yerel mod (`127.0.0.1` FastAPI servisi + MinGW + Job Object sanal alanı).
- **Kod incelemesi:** `backend/` (security, app, api, jobs, events, stream, `__main__`), `engine/sandbox*`,
  `frontend/src/runtime` + `compiler`, `public/sw.js`, `vite.config.ts`, bağımlılıklar.
- **Denemeler** yalnızca bu makinede, geçici workspace ve kontrollü sınırlarla yapıldı (çıktı seli, bellek bombası,
  büyük kimliksiz WS mesajı). Canlı Pages sitesine saldırı/yük testi yapılmadı.
- **Araçlar:** `npm audit`, `pip-audit`, `git grep` / `git log -p` ile sır taraması, Playwright (Edge/Firefox/WebKit), pytest.

**Bu mimaride olmayanlar (denetlenecek yüzey yok):** çok kullanıcılı hesap/oturum, kullanıcılar arası IDOR, SQL/NoSQL
veritabanı, sunucu tarafında kullanıcı kodu çalıştıran paylaşımlı altyapı (Docker/gVisor/Firecracker), Xvfb/EGL.
Yerel modda token sahibi makinenin kullanıcısıdır; tarayıcı modunda kod ziyaretçinin kendi sekmesinde çalışır.
Tarayıcı modundaki OpenGL → WebGL2 eşlemesi gerçek GPU çizimidir (ADR-019), hazır görüntü değildir.

## Bulgular ve düzeltmeler

| Tespit edilen sorun | Önem derecesi | Etkilenen dosya | Kök neden | Yapılan düzeltme | Test | Sonuç |
|---|---|---|---|---|---|---|
| Yayınlanan pakette **eski DOMPurify 3.4.15** vardı; GHSA-hrxw-jjj6-2g2j (<3.5.0) ve önceki DOMPurify uyarıları bu kopyayı kapsıyor | Orta | `frontend/vite-plugins.mjs`, `package.json` | Monaco, DOMPurify'ı kendi `esm/vs/base/browser/dompurify/` kopyasından göreli yolla alıyor; Faz 6'daki `overrides` yalnız `node_modules/dompurify`'ı güncelledi (npm audit temiz göründü, çalışan kod değişmedi). Monaco `SAFE_FOR_TEMPLATES` kullanmadığı için son uyarı doğrudan sömürülemez | `overrides: dompurify ^3.5.1` + `monacoDompurify()` Vite eklentisi (`frontend/vite-plugins.mjs`) Monaco'nun içe aktarmasını güncel pakete yönlendirir | `npm audit`; derlenmiş pakette sürüm araması; tüm E2E (Monaco açılır, düzenlenir) | `npm audit` 0; yayın paketinde yalnız DOMPurify 3.5.1 (önce 3.4.15); tüm E2E geçti |
| GitHub Pages sayfasında **CSP yok** | Orta (savunma derinliği) | `frontend/vite-plugins.mjs` | Pages yanıt başlığı koyamıyor; yerel moddaki CSP başlığı statik sitede yok | Derlemede `<meta http-equiv="Content-Security-Policy">`: `default-src 'self'`, `script-src 'self' 'wasm-unsafe-eval'`, `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`, `connect-src 'self'`… Yerel modda başlıkla kesişir (daha sıkı olan geçerli) | Yeni E2E: meta var, Monaco + derleme + çalıştırma sırasında `securitypolicyviolation` olayı yok; tüm E2E paketi CSP altında | Edge/Firefox/WebKit 78 geçti; yerel mod (başlık + meta kesişimi) 10/10 |
| Tarayıcıda **sonsuz `printf`** sekmeyi kilitleyip çökertiyordu (5,2 GB, Durdur tıklanamıyor, "Target crashed") | Orta (erişilebilirlik; paylaşılan örnek kodla ziyaretçinin sekmesi düşürülebilir) | `runtime/program-worker.ts`, `runner.ts`, yeni `outputBatch.ts` | Her `fd_write` ayrı `postMessage`; ana iş parçacığı mesaj kuyruğunu eritemiyor, 1 MB sınırı ana iş parçacığında uygulandığı için kuyruk sınırsız büyüyor | Seyrek çıktı hemen, sel birleştirilerek gönderilir (50 ms'de en çok 64 mesaj + 64 KiB'lık paketler), 1 MB sınırı Worker'da uygulanır, sonrası gönderilmez; çok baytlı karakter bölünmez | `outputBatch.test.ts` (8); ölçüm senaryosu 6–7 | 655 MB, ana iş parçacığı 0,04 sn/20 sn, Durdur anında |
| Tarayıcıda **program belleği sınırsız** (wasm32: 4 GB) — `malloc` döngüsü süreç ağacını 6–8 GB'a çıkarıyordu | Orta | `compiler/compiler.ts` | Bağlayıcıya `--max-memory` verilmiyordu | `-Wl,--max-memory=1 GiB` (yerel moddaki Job Object sınırıyla aynı); aşınca `malloc` NULL döner | `compiler.test.ts`; ölçüm senaryosu 8 | Tepe 624,8 MB, program 1008 MB ayırıp NULL aldı |
| Kimlik doğrulama **öncesi WS mesaj boyutu** 16 MiB'e kadar kabul ediliyordu | Düşük | `backend/__main__.py` | uvicorn varsayılan `ws_max_size` = 16 MiB; protokoldeki en büyük meşru mesaj SDP (≤ 64 000 B) | `ws_max_size = 128 KiB` | `test_server_config_limits_websocket_message_size`; ölçüm senaryosu 4 | Her iki sürümde de 8×15 MB bağlantı kapatıldı ve bellek artmadı (servis ilk mesajı kimlik olarak çözemeyince kapatıyor); değişiklik savunma derinliği, **ölçülebilir kazanç iddia edilmiyor** |
| **EventHub** abonesi kalmayan projelerin boş kayıtları silinmiyordu; aboneliği olmayan projeye `publish` de kayıt açıyordu | Düşük (yalnız kimliği doğrulanmış istemci; proje adı sayısıyla doğrusal) | `backend/events.py` | `unsubscribe` boş sözlüğü bırakıyor, `publish` `defaultdict` ile anahtar yaratıyordu | Boşalan anahtar silinir; `publish` `get(project, {})` | `tests/backend/test_events.py` (3) | Birim testte 100 aboneliksiz yayın + çift abonelik iptali sonrası `_subs == {}` |
| `filelock 4.2.10` (30 bilinen açık) | Düşük (yalnız geliştirici venv'i; uygulama kullanmıyor, `pip-audit`'in bağımlılığı) | `.venv` | Eski sürüm | `filelock 4.3.3` | `pip-audit --skip-editable` | "No known vulnerabilities found" |
| `.gitignore` yalnız `.env`'yi kapsıyordu | Düşük | `.gitignore` | `.env.local`, anahtar/sertifika dosyaları kapsanmıyordu | `.env.*`, `*.pem`, `*.key` eklendi | `git grep` + `git log -p --all` sır taraması | İzlenen dosyalarda ve geçmişte sır bulunmadı |

## Yeniden doğrulanan mevcut kontroller (değişiklik yok)

| Kontrol | Nerede | Kanıt |
|---|---|---|
| Yalnız `127.0.0.1`, Host/Origin izin listesi, Bearer token (`compare_digest`), WS ilk mesajla kimlik + zaman aşımı | `backend/security.py`, `app.py` | `tests/backend/test_security.py` (21 test) |
| Yol koruması (`resolve()` + `is_relative_to`, symlink/junction reddi), ad doğrulama | `backend/workspace.py` | `test_workspace.py`, `test_api_files.py` |
| Komut enjeksiyonu yok: argv listesi, `shell=False`, derleme ayarları beyaz liste, `CMakeLists.txt` kullanıcıya kapalı | `engine/` | `test_sandbox.py`, `test_build_args.py`, `test_project.py` |
| Çalıştırma sınırları: Job Object (300 sn, 1024 MB, 4 süreç, 1 MB çıktı), ağaç öldürme, Low IL | `engine/sandbox*.py`, `run.py` | `test_sandbox.py` (16), `test_native_build_run.py` |
| İstek gövdesi 4 MB sınırı, güvenlik başlıkları + CSP (yerel), `server` başlığı yok | `backend/app.py`, `security.py` | `test_static.py`, `test_main.py` |
| Günlükte token ve ev dizini gizlenir; günlük yalnız konsola | `backend/logging_setup.py` | `test_main.py` |
| Görüntü akışında girdi şeması + 256 B + 200/sn sınırı | `backend/stream.py` | Şema: `test_stream_api.py`, `tests/engine/test_stream_input.py`; boyut ve hız sınırının testi yoktu → bu turda `tests/backend/test_stream_input_limits.py` (3) eklendi |
| Kullanıcı kodu (tarayıcı) yalnız Worker'da, DOM'a erişmez; çıktı xterm'e düz metin, HTML olarak işlenmez | `frontend/src/runtime` | Kodda `innerHTML`/`dangerouslySetInnerHTML`/`eval`/`new Function` yok (`grep`) |

Bu turda yapılan tüm testler ve sonuçları: [TEST-RESULTS.md](TEST-RESULTS.md).
