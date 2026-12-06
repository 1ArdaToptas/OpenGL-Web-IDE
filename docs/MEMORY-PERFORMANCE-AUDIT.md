# Bellek ve Performans Denetimi (2026-12-06)

Değişiklik listesi: [OPTIMIZATION-REPORT.md](OPTIMIZATION-REPORT.md) · güvenlik: [SECURITY-AUDIT.md](SECURITY-AUDIT.md).

## Ölçüm yöntemi

**Makine:** Windows 11, tek geliştirici bilgisayarı; ölçümler sırayla (eşzamanlı değil) koşuldu.

**Tarayıcı modu:** `frontend/perf/measure-web.mjs`.

- Derlenmiş site `vite preview` ile `127.0.0.1:4175`'te sunulur. Betik, sunulan ana betiğin istenen derlemeyle aynı
  olduğunu doğrular, yanlış derleme sunuluyorsa durur.
- Tarayıcı: Playwright ile başsız Microsoft Edge, 1280×800, tanıtım turu kapalı.
- **Süreç ağacı MB:** o Edge örneğinin tüm süreç ağacının (sekme, GPU, Worker'lar) özel belleği, Windows
  `PrivatePageCount` toplamı. Görev Yöneticisi'nde görülene en yakın sayı.
- **JS yığını MB:** ana sayfanın JS yığını, CDP `JSHeapUsedSize`; Worker'lar dahil değil.
- **Ana iş CPU sn:** ana iş parçacığının birikimli görev süresi, CDP `TaskDuration`.
- Her örnekten önce 1,5 sn beklenir, çöp toplama zorlanır, 0,5 sn daha beklenir.
- **Eski** = değişiklikler öncesi `main` (725eda9). **Yeni** = bu turun kodu. İkisi `_dist-eski` / `_dist-yeni` klasörlerine ayrı ayrı derlenip aynı betikle ölçüldü.

**Yerel mod servisi:** `perf/measure_backend.py`.

- Servis süreci ve çocuklarının `PrivatePageCount` toplamı ölçülür, geçici workspace ile.
- "Eski" ölçüm için `backend/events.py` ve `backend/__main__.py` geçici olarak HEAD sürümüne döndürüldü, ölçümden sonra geri kondu.

## Tarayıcı modu: önce / sonra

| Adım | Eski süreç ağacı MB | Yeni süreç ağacı MB | Fark | Not |
|---|---|---|---|---|
| 1 Açılış (boşta) | 327,0 | 327,1 | ≈ | Ölçüm gürültüsü ±5 MB |
| 2 Proje açık | 360,0 | 358,3 | ≈ | |
| 3 İlk derleme, başlangıç programı çalışıyor | 770,3 | 746,4 | ≈ | Derleyici + program |
| 4 Durduruldu | 797,6 | 773,5 | ≈ | |
| 5 10 çalıştır/durdur döngüsü sonrası | 754,9 | 679,0 | ≈ | İki sürümde de sızıntı yok |
| 6 Sonsuz `printf`, 20 sn | **5181,3**, sonra sekme çöktü ("Target crashed") | **654,8** | −4527 | Bkz. aşağıdaki ayrıntılar |
| 7 Sel durdurulduktan sonra | ölçülemedi (çöktü) | 583,6 | — | |
| 8 Bellek bombası, tepe | **7996,6** (program 4080 MB ayırdı) | **624,8** (program 1008 MB'ta NULL aldı) | −7372 | `malloc(16 MB)` döngüsü |
| 8 Bellek bombası bitti | 575,1 | 607,4 | +32 | Bkz. aşağıdaki ayrıntılar |
| 9 3,5 dk boşta | 524,4 | **390,1** | **−134,3** | Derleyici Worker'ı 3 dk boşta kapanır |
| 10 Boşta sonrası derleme | 523,9 | 675,0 | +151 | Worker yeniden kuruldu; kapatılan eskisinin belleği henüz geri verilmemiş olabilir (3 dk sonra yine kapanır) |

"Yeni" sütunu, bu turun son kodunun (`frontend/dist`) koşusudur. Çıktı birleştiricinin ilk sürümüyle yapılan ara koşu da aynı tabloyu verdi (`printf` seli 633 MB, bomba tepesi 666 MB, boşta 388 MB).

Ayrıntılar:

- **Adım 6, eski sürüm:** adım 5 → 6 arasında ana iş parçacığı `TaskDuration` 1,55 → 42,46 sn oldu (+40,9 sn), JS yığını 43,2 MB. Durdur düğmesi tıklanamadı.
- **Adım 6, yeni sürüm:** ana iş parçacığı CPU'su 20 sn içinde 0,04 sn arttı (ara koşu: 0,06 sn). Durdur'un tepki süresi 0 sn (ölçüm çözünürlüğü 0,1 sn).
- **Adım 8, son satır (+32 MB):** iki sürüm bu noktada farklı bir geçmişten geliyor. Eskide adım 6–7 atlandı (çöküyordu). Bu fark sızıntı değil: adım 9'da yeni sürüm 390 MB'a iniyor.

Tekrarlanabilirlik:

- Aynı senaryonun ayrı koşularında adımlar 1–5 ±25 MB oynadı.
- Eski sürümde bellek bombası tepesi iki koşuda 6261 MB ve 7997 MB çıktı.
- Eski sürümde çıktı seli iki koşuda 5107 ve 5181 MB'ta çöktü.

### Derleme süresi (derleyici boşta kapatılınca maliyet)

Ayrı koşu: `--sadece-derleme`. Proje açılır, aynı küçük programla ölçülür:

1. İlk derleme.
2. Sıcak derleme.
3. 3,5 dk boşta beklenir.
4. Yeniden derlenir.

Süre, Çalıştır tıklamasından durum çubuğunun "Hazır"a dönmesine kadar ölçülür: derleme + programın çalışıp bitmesi, sayfa içi `MutationObserver` ile.

| Ölçüm | Eski | Yeni |
|---|---|---|
| İlk derleme (derleyici indirme + kurulum dahil) | 1,35 sn | 1,41 sn |
| Sıcak derleme | 0,16 sn | 0,17 sn |
| 3,5 dk boşta, süreç ağacı | 504,9 MB | **365,2 MB** (−139,7) |
| Boşta sonrası derleme | 0,11 sn | **0,77 sn** (+0,66: Worker yeniden kuruluyor) |
| Boşta sonrası derlemenin hemen ardından, süreç ağacı | 587,9 MB | 653,4 MB |

Son satırda yeni sürüm daha yüksek: Worker yeni kuruldu, sonlandırılan eski Worker'ın belleği henüz geri verilmemiş olabilir.

**Değiş tokuş:** 3 dk'dan uzun aradan sonraki ilk derleme ~0,7 sn uzar. Karşılığında boşta ~140 MB geri verilir. Sürekli çalışırken (3 dk içinde tekrar derleme) fark yok.

## Yerel mod servisi: önce / sonra

| Adım | Eski MB | Yeni MB | Not |
|---|---|---|---|
| 1 Boşta | 59,1 | 59,1 | |
| 2 200 WS bağlan/doğrula/kopar | 62,2 (0,9 sn) | 62,6 (1,1 sn) | Sızıntı yok |
| 3 5 × derle + çalıştır (3 sn, Job Object sonlandırır) | 62,2 | 62,6 | Derleme/çalıştırma ayrı süreçlerde; servis büyümüyor |
| 4 Kimlik öncesi 8 eşzamanlı WS, her biri 15 MB mesaj | tepe 62,5 | tepe 65,0 | İkisinde de bağlantılar kapatıldı (`ConnectionClosedError`) |

**Sonuç (yerel mod):**

- Servis tarafında ölçülebilir bir bellek sorunu bulunmadı.
- `ws_max_size` ve EventHub değişiklikleri savunma derinliği için yapıldı. Bellek kazancı iddia edilmiyor.
- Eski/yeni arasındaki 0,4–2,5 MB fark ölçüm gürültüsü düzeyinde.
- Derleme ve çalıştırma sınırları zaten Job Object ile uygulanıyor: 1024 MB, 4 süreç, 1 MB çıktı, 300 sn ([SECURITY-REVIEW.md](SECURITY-REVIEW.md)).

## Disk / ağ

- **Hizmet çalışanı önbelleği.**
  - Son iki derleme karşılaştırıldı (`_dist-eski` → `_dist-yeni`). Yeni sürümde olmayan 19 dosya, toplam 4,72 MB.
  - En büyüğü eski ana betik, 4,6 MB.
  - Bunlar eskiden her yayında ziyaretçinin önbelleğinde kalıcı kalıyordu; şimdi silinir.
  - Derleyici dosyaları (`llvm.core` 69,3 MB, `llvm-resources` 28,2 MB) içerik değişmedikçe aynı adı korur ve silinmez.
- **İlk açılış indirmesi değişmedi:** `assets/` toplam 112,2 MB (103 dosya); derleyici yalnız ilk derlemede iner.
