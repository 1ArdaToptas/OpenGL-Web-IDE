# Görüntüleme Penceresi ve Merkezi Uyarı Sistemi — Uygulama Raporu

Tarih: 2026-12-08 · Kapsam: frontend (backend/motor değişmedi). Görev kaydı: `docs/TASKS.md`.

## 1. Değişen dosyalar

| Dosya | Değişiklik |
|---|---|
| `frontend/src/App.tsx` | `NotifyProvider` ile sarıldı; hata bandı kaldırıldı → bağlama göre başlıklı bildirim; `window.confirm` → özel onay; kaydedilmemiş değişiklik uyarıları; bağlantı/İnternet durumu bildirimleri; alt sekme çubuğunun sağ ucuna görüntü düğmesi; görüntü alanı tek kapsayıcıda (yer tutucu + yuva); `ViewerWindow` entegrasyonu |
| `frontend/src/runtime/runner.ts` | `REFIT_EVENT`; `fit()` ayrı pencerede (`data-grow="1"`) doğal boyutun üstüne ölçekler, panelde eskisi gibi küçültür |
| `frontend/src/ui/Icon.tsx` | check, info, warning, error, popout, dock, fullscreen, maximize, minimize, dockBack, restore |
| `frontend/src/App.test.tsx` | confirm testleri özel onaya taşındı; kirli sekme ve yinelenen dosya testleri |
| `frontend/e2e/ide.spec.ts` | yerel modda dosya silme: yerel `dialog` yerine özel onay |

## 2. Eklenen bileşenler

| Dosya | Görev |
|---|---|
| `features/notify/notifyStore.ts` | Bildirim deposu (`useSyncExternalStore`): tür başına süre (başarı 3 sn, bilgi 4 sn, uyarı/hata kalıcı), anahtar ile yerinde güncelleme, aynı içerik tekrarında `×n` sayacı (spam yok), en fazla 4 görünür (taşmada en eski kalıcı olmayan düşer) |
| `features/notify/NotifyProvider.tsx` | `useNotify()` → `notify`, `dismiss`, `dismissKey`, `confirm`. Köşe yığını (mobilde tam genişlik), `role="alert"` yalnız hatada, odak çalmaz. `ConfirmDialog`: `alertdialog`, başlık + açıklama + sonuç, odak Vazgeç'te (Enter tehlikeli işlemi tetiklemez), Escape iptal, Tab iki düğmede döner, arka plan tıklaması kapatmaz, üst üste onay açılmaz (aynı anahtar aynı sözü döndürür, farklısı `false`) |
| `features/viewer/viewerDom.ts` | `placeHost` (düğümü belgeler arası taşır, video oynatmayı sürdürür, yeniden sığdırma olayı), `syncStyles`/`syncTheme`, `popupFeatures` (oranlı, ekrana sığan boyut) |
| `features/viewer/ViewerWindow.tsx` | Ayrı pencere çerçevesi ve denetimleri; açılır pencere engelliyse uygulama içi genişletilmiş panel |

Tüm renkler tema değişkenleri (`bg-surface`, `text-fg`, `border-danger` …); sabit renk yok.

## 3. Görüntüleme penceresi nasıl çalışır

- **Düğme:** alt panel sekme çubuğunun (Terminal · Sorunlar · Görüntü) sağ ucunda, `ml-auto`; ipucu "Ayrı pencerede aç", `aria-pressed`. `md` ve üstünde kısa yazı, dar ekranda yalnız simge. Not: "sekme çubuğu" olarak görüntünün yaşadığı **çıktı** sekme çubuğu seçildi; editör dosya sekmeleri çubuğuna taşımak tek satırlık iştir.
- **Aynı render oturumu:** sahte/yeni canvas yok. Tarayıcı modunda programın canvas'ını taşıyan kapsayıcı (`canvasHost`; canvas `transferControlToOffscreen` ile Worker'da çizer) `window.open("")` ile açılan aynı kökenli pencerenin belgesine `adoptNode` ile **taşınır**. Worker, OffscreenCanvas ve girdi dinleyicileri aynen sürer (Edge ve Firefox'ta deneyle doğrulandı). Yerel modda WebRTC `<video>` (StreamView) aynı şekilde sabit bir kapsayıcıya portal'lanıp taşınır; belge değişiminde duraklayan video `play()` ile sürdürülür.
- **Senkron / yeniden çalıştırma:** yeni çalıştırma canvas'ı aynı kapsayıcıya koyduğu için görüntü kendiliğinden ayrı pencerede güncellenir.
- **Boyut:** ayrı pencere programın kendi pencere boyutunda açılır (`glutInitWindowSize` / `glfwCreateWindow`; runner boyutu tuvale `data-program-size` olarak yazar) + 41 px başlık; ekrana sığmazsa oran korunarak küçülür, boyut bilinmiyorsa 640×480.
- **Zemin rengi:** görüntü alanı (sekmede ve ayrı pencerede) tema rengi değil programın `glClearColor` rengiyle dolar: Worker `glClearColor` çağrısını sarar, renk değişince `clear` iletisi gönderir; çağrılmazsa OpenGL varsayılanı siyah. Tuval kenarlığı saydam: program penceresi alanla kesintisiz görünür.
- **Ölçek:** pencerede `ResizeObserver` → `REFIT_EVENT` → `fit()`; oran korunur, ayrı pencerede büyütülür. Büyütme CSS ölçeğidir: çizim tamponu programın pencere boyutunda kalır (GLUT `reshape` anlamını değiştirmemek için; bkz. §6).
- **Yeniden çizim (expose):** görüntü taşındığında, sekme yeniden göründüğünde ya da boyutu değiştiğinde runner Worker'a `expose` gönderir; GLUT taklidi gerçek GLUT gibi `display`'i yeniden çağırır (GLFW programları zaten her karede çizer). Böylece yalnız bir kez çizen programlarda tarayıcı son kareyi atsa bile görüntü geri gelir.
- **Kapatma:** pencere kapanınca (`pagehide`) kapsayıcı ana arayüzdeki yuvaya döner, Görüntü sekmesi seçilir, **program durdurulmaz**. Ana sayfa kapanırsa ayrı pencere de kapanır.
- **Denetimler:** Büyüt / Normal boyut (açılır pencerede `moveTo`/`resizeTo`, panelde kenar boşluğu), Tam ekran / Tam ekrandan çık (`requestFullscreen`), Sekmeye geri al, Kapat; uygulama içi panelde ayrıca Küçült (görüntü gizlenir, oturum sürer) ve Escape.
- **Yedek:** `window.open` `null` dönerse (engelleyici) bilgi bildirimi + uygulama içi genişletilmiş panel.

### 3.1 Kullanıcı geri bildirimiyle yapılan düzeltmeler (2026-12-08)

| Bildirilen | Neden / bulgu | Düzeltme |
|---|---|---|
| Sekmeye geri alınca görüntü kayboluyor | Edge, Firefox (gerçek GPU) ve yerleşik tarayıcıda yeniden üretilemedi; olası neden: tarayıcının taşıma/gizleme sonrası OffscreenCanvas karesini atması, yalnız bir kez çizen programın yeniden çizmemesi | `expose` → `display` (yukarıda); E2E: bir kez çizen programla geri al, sekme değiştir, bölücü sürükle → merkez piksel aynı |
| Zemin tema rengi | Kap ve sahne `bg-stage` + `p-2` dolgu | Program rengi (yukarıda); dolgu kaldırıldı |
| Ayrı pencere program boyutunda değil | Sabit 960 px genişlik | Program boyutu + başlık (yukarıda); E2E: 500×400 program → tuval doğal boyutta |
| Bölücüyle büyüt/küçült → görüntü bozuluyor | Tuval kabı esnek öğe olarak `min-width: auto` ile tuval genişliğinin altına inemiyordu; dar panelde tuval taşıyor/kırpılıyordu | Kap `min-w-0 min-h-0 overflow-hidden`; E2E: bölücü 3 konum + dar pencere → tuval yuvaya sığar, oran korunur |
| Turda ayrı pencere yok | — | 5. adım "Ayrı pencere" (`data-tour="viewer"`), tur 6 adım |

Ayrıca uygulama içi panelde Küçült düğmesi küçültülünce "Geri yükle" olur.

Düzeltme turunun testleri: vitest **494/494** (yeni: GLUT expose, runner zemin rengi ve expose, popupFeatures program boyutu, tur 6 adım); web E2E tam koşu 100 geçti, 4 kaldı, 1 atlandı. Kalan 4 (Edge + Firefox'ta `glLineStipple` ve `display list` testleri) uygulama hatası değildi: dolgu kalkınca panel ölçeği değişti, 800×600 tuval küçültülürken 1–2 px çizgiler karıştı ve sabit satır örneklemesi çizgiyi kaçırdı (ekran görüntüsünde çizim doğru). Bu iki test tuvali 1:1 gösterecek yükseklikte pencereyle çalışacak şekilde düzeltildi ve 4/4 geçti; tam koşu bu düzeltmeden sonra yinelenmedi. Yerel E2E **10/10**.

## 4. Taşınan uyarılar / onaylar

| Önce | Sonra |
|---|---|
| `window.confirm` dosya silme | Onay "Dosyayı silmek istiyor musun?" → başarı "Dosya silindi" |
| `window.confirm` proje silme | Onay "Projeyi silmek istiyor musun? … geri alınamaz" / Vazgeç · Projeyi sil → "Proje silindi" |
| Üst kırmızı hata bandı (tüm hatalar) | Bağlama göre başlıklı hata bildirimi (Projeler yüklenemedi, Dosya açılamadı, Derleme başlatılamadı, Program çalıştırılamadı, Dosya kaydedilemedi …); ağ hatası → "Sunucuya bağlanılamadı"; 401 → mevcut token yardımı |
| Yinelenen dosya adı (bant) | Satır içi hata, alanın altında (`aria-invalid`) |
| Uyarı yoktu | Kaydedilmemiş değişiklikle sekme kapatma / proje değiştirme / yeni proje → onay "Kaydedilmemiş değişiklikler var" |
| Uyarı yoktu | Sunucu bağlantısı koptu (kalıcı) → yeniden kuruldu; İnternet kesildi (kalıcı) → geri geldi |
| — | Başarı: proje/dosya oluşturuldu, kaydedildi (Ctrl+S) |

Bilerek bildirim **verilmeyenler** (gereksiz popup yok): derleme hataları (Sorunlar paneli + editör), çalışma zamanı çıktısı ve kaynak sınırı (terminal), derleme/çalıştırma başladı (durum çubuğu), tema değişimi (görünür değişim). **Durdur** onaysız: açık, geri alınabilir eylem.

Kalan tek yerel iletişim kutusu: kaydedilmemiş değişiklikle sekme kapatılırken `beforeunload` — tarayıcı sayfa kapanışında başka bir arayüze izin vermez.

## 5. Test sonuçları

| Paket | Sonuç |
|---|---|
| `npx tsc --noEmit` | temiz |
| vitest | **491/491** (yeni: notify 8, viewer 6, App +3) |
| pytest | **314/314** (backend değişmedi) |
| web E2E (Edge, Firefox, WebKit) | **102/103**, 1 atlandı (önceden var: ağ yavaşlatma yalnız Chromium). Yeni 9 test × tarayıcı = 25. İlk koşuda Firefox'ta 1 test aracı yarışı ("Sekmeye geri al" pencereyi kapattığı için `click()` "sayfa kapandı" döndü) → kapanış olayı beklenerek düzeltildi, Edge + Firefox yeniden geçti. Tam ekran her iki tarayıcıda gerçekten girildi. |
| yerel E2E | **10/10** (dosya silme testi özel onaya taşındı) |

İstenen 15 senaryo → kanıt (`e2e-web/viewer-notify.spec.ts` gerçek uygulamada, gerçek tarayıcıda):

| # | Senaryo | Kanıt |
|---|---|---|
| 1 | Düğme konumu | "düğme … sağ ucunda; sekmeleri daraltmaz" (3 tarayıcı) |
| 2 | Pencere açılır | "aynı render oturumunu gösterir" — gerçek açılır pencere (`context.waitForEvent("page")`) |
| 3 | Aynı render | ana pencerede canvas yok, açılır pencerede merkez piksel programın rengi |
| 4 | Yeniden çalıştırma günceller | kırmızı → mavi, açılır pencerede |
| 5 | Kapanınca oturum sürer | `popup.close()` sonrası durum "Çalışıyor…", görüntü panelde ve çizmeye devam |
| 6 | Tam ekran ve boyut | 1000×700'de genişlik > 800 ve oran 2:1; 500 px'te küçülür; tam ekran düğmesi (başsız tarayıcı reddederse not düşülür) |
| 7 | Proje silme onayı | Enter (odak Vazgeç) silmez, Escape iptal, Tab → onay siler |
| 8 | Kaydedilmemiş değişiklik | Vazgeç içeriği korur, "Kaydetmeden devam et" kapatır |
| 9 | Derleme hatası doğru yerde | Sorunlar sekmesi seçilir, bildirim alanı boş |
| 10 | Başarı bildirimi | "Proje oluşturuldu" görünür, ~3 sn sonra kaybolur |
| 11 | Kritik uyarı kalır | İnternet kesildi uyarısı 7 sn sonra hâlâ görünür; tekrar olay tek kayıt |
| 12 | Tüm temalar | 8 temada onay penceresi başlık/metin/düğme kontrastı ≥ 4.5:1 |
| 13 | Mobil / dar ekran | 375 px'te bildirim ve onay ekran içinde, yatay kaydırma yok |
| 14 | Klavye onayı | #7 ve vitest (odak tuzağı, odak geri dönüşü) |
| 15 | Yerel diyalog kalmadı | her E2E testi `page.on("dialog")` ile izlenir, sayı 0; kaynakta `alert/confirm/prompt` yok |

Ek olarak yerleşik tarayıcıda elle bakıldı: bildirim köşede, düğme çubuğun sağ ucunda; bu ortam açılır pencereyi engellediği için uygulama içi panel yedeği gerçek koşulda göründü (aynı turuncu üçgen), Escape ile sekmeye döndü, program sürdü.

## 6. Çözülemeyen / bilinçli sınırlar

- **Yerel modda ayrı pencere E2E ile denenmedi:** WebRTC `<video>`'nun taşınması ve `play()` ile sürdürülmesi birim testinde; gerçek tarayıcıda yerel mod + ayrı pencere kombinasyonu otomatik test edilmedi.

- **Küçültme (minimize):** tarayıcılar açılır pencereyi API ile simge durumuna küçültmeye izin vermez; işletim sistemi başlık çubuğu bunu sağlar. Uygulama içi panelde Küçült düğmesi vardır.
- **Ölçek kalitesi:** ayrı pencerede büyütme CSS ölçeğidir; çizim tamponu programın `glutInitWindowSize` boyutunda kalır. Gerçek çözünürlük artışı GLUT `reshape` geri çağrısını tetiklemeyi gerektirir (program davranışını değiştirir) — ayrı bir karar olarak bırakıldı.
- **Açılır pencere engelleyiciler:** engellenirse uygulama içi panel kullanılır; kullanıcı siteye izin verirse ayrı pencere açılır.
- **Spec'teki bazı örnekler uygulanmadı çünkü karşılığı yok:** "oturum süresi dolmak üzere" (oturum yok; token süreç ömrü boyunca geçerli), "kaynak kullanım sınırı" ayrı bildirim değil — terminalde kesilme iletisiyle gösterilir.
- **Proje kapatma onayı:** ayrı "proje kapat" eylemi yok; proje değiştirmede kaydedilmemiş değişiklik onayı bunu karşılar.
