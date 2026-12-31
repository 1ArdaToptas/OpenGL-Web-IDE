# Tema güncellemesi raporu: Yakut, Lagün, Windows 98 Klasik

Renklerin tek kaynağı [`palettes.ts`](../frontend/src/features/theme/palettes.ts); aşağıdaki tablolar özettir, tam liste oradadır.

## 1. Eklenen temalar

| Kimlik | Ad (arayüzde) | Tür | Karakter |
|---|---|---|---|
| `yakut` | Yakut | koyu | Bordo zemin, yakut kırmızısı vurgu, pembe ikincil renk |
| `lagun` | Lagün | koyu | Petrol mavisi zemin, turkuaz vurgu, deniz mavisi ve mint ikincil renkler |
| `win98` | Windows 98 Klasik | açık | Klasik gri, mavi geçişli başlık çubukları, kabartmalı düğmeler, MS-DOS siyahı terminal |

Mevcut sekiz temanın kimlikleri, sırası ve kayıtlı tercihler (`localStorage` → `oglide.theme`) aynı kaldı.

## 2. Ana renk paletleri

| Rol | Yakut | Lagün | Windows 98 |
|---|---|---|---|
| Zemin | `#1c070d` | `#06262f` | `#c0c0c0` |
| Panel / seçili satır | `#2a0d16` / `#3d1521` | `#0b3640` / `#124a55` | `#c0c0c0` / `#000080` |
| Kenarlık | `#5a2231` | `#1f5f6b` | `#ffffff`, `#dfdfdf`, `#808080`, `#000000` |
| Metin / ikincil metin | `#f7eeee` / `#cfb6bc` | `#f2fbfb` / `#b3cdd0` | `#000000` / `#404040` |
| Vurgu | `#d11a48` | `#2dd4bf` | `#000080` → `#1a6fc4` (başlık) |
| İkincil | `#ffb3c7` | `#8fd8ff`, `#a3f0c4` | – |
| Hata / uyarı / başarı | `#ff8552` / `#ffd24a` / `#7fdca4` | `#ff9494` / `#ffd479` / `#a3f0c4` | `#900000` / `#663d00` / `#005500` |

**Yakut'ta hata neden turuncu?** Vurgu zaten kırmızı. Hata da kırmızı olsaydı Çalıştır ile Durdur düğmeleri karışırdı.

## 3. Değiştirilen dosyalar

| Dosya | Değişiklik |
|---|---|
| `features/theme/palettes.ts` | Üç palet; isteğe bağlı `success`, `accentFg`, `widgets`, `skin` alanları. Eski temalarda tanımsızdır ve vurgu rengine düşer |
| `features/theme/theme.ts` | `skin` değişkenleri uygulanır, temadan çıkınca silinir |
| `features/theme/ThemePicker.tsx` | Kaydırılabilir liste, klavyeyle gezilen satır görünür kalır |
| `features/editor/monacoSetup.ts` | Yeni temalarda menü, öneri, arama kutusu, liste ve parantez renkleri |
| `index.css` | Windows 98 biçimi (tek blok), `accent-color`, başarı rengi |
| `App.tsx` | Tema `useLayoutEffect` ile uygulanır (ayrı pencere geride kalmasın) |
| `App`, `Toolbar`, `DownloadStatus`, `FileTree`, `Splitter`, `NotifyProvider`, `NewProjectDialog`, `Tour`, `ViewerWindow` | `ui-*` kanca sınıfları; yalnız Windows 98 kuralları kullanır |
| `NewProjectDialog` | 375 px ekrandan taşıyordu, artık sığıyor (bütün temalarda) |
| `palettes`, `theme`, `ThemePicker` testleri; `e2e-web/tour-theme`, `e2e-web/viewer-notify` | Yeni ve genişletilmiş testler |

Yeni CSS dosyası veya bağımlılık yok. Windows logosu, simgesi veya yazı tipi dosyası eklenmedi; yazı tipi, bilgisayarda varsa Tahoma'dır.

### Windows 98 biçimi

- **Düğme:** dört çizgili kabartma; basılınca ve açıkken içe çöker. Ana düğmede siyah dış çizgi, pasifte kabartma yazı.
- **Pencere:** yeni proje, onay, tur ve görüntü pencerelerinde mavi başlık çubuğu ve 3B çerçeve. Dosyalar panelinin başlığı da öyle.
- **Sekme:** seçili sekme öne çıkar.
- **Alanlar:** giriş kutuları, dosya listesi, editör ve terminal içe gömülü; açılır listelerde kabartmalı ok düğmesi.
- **Diğer:** bölmeli durum çubuğu, parçalı ilerleme çubuğu, 16 px kabartmalı kaydırma çubukları (editör ve terminal dahil). OpenGL alanının çevresi klasik masaüstü yeşili.

## 4. Tema seçici

Listenin sonuna Yakut, Lagün ve Windows 98 Klasik eklendi. Her satırda üç renkli önizleme, etkin temada ✓ var. Tek tıkla, sayfa yenilenmeden uygulanır ve misafir tercihi mevcut yerel kayıtta saklanır.

## 5. Monaco ve terminal

- **Monaco:** tema tanımları paletten döngüyle üretilir. Yeni temalarda Monaco'nun varsayılan renkte kalan parçaları da (sağ tık menüsü, öneri listesi, arama kutusu, parantez renkleri, kenar cetveli) paletten gelir.
- **Terminal:** ANSI renkleri ve kaydırma çubuğu paletten gelir.
- Tema değişince editör ve terminal yeniden oluşturulmaz (testte aynı DOM düğümleri kalıyor).

## 6. Test sonuçları

| Paket | Sonuç |
|---|---|
| Vitest (tamamı) | 542 / 542 |
| Tarayıcı modu E2E, Edge | Tam paket 51 / 51; ardından eklenen ayrı pencere testiyle tema ve pencere testleri 21 / 21 |
| Firefox + WebKit | Tema, tur, bildirim testleri 32 / 32 (ayrı pencere düzeltmesinden önce); tam paket bu tarayıcılarda çalıştırılmadı |
| Yerel mod E2E | 10 / 10 (ayrı pencere düzeltmesinden önce) |
| `tsc`, üretim derlemesi | hatasız |
| pytest | çalıştırılmadı (Python ve şablon dosyaları değişmedi) |

| İstenen kontrol | Nasıl denetlendi |
|---|---|
| 1–3. Türkçe ad, anında değişim, yenilemede korunma | E2E: 11 temanın hepsi seçilir; üç yeni tema ayrıca yenilenir |
| 4–5. Monaco ve terminal renkleri | E2E: ekranda ölçülen zemin ve sözdizimi renkleri palete eşit |
| 6. Popup ve bildirimler | E2E: yeni proje, onay, tur, bildirim, ayrı pencere |
| 7. Kodun korunması | E2E: kaydedilmemiş metin 11 tema değişiminden sonra yerinde |
| 8. Eski temalar | Değişiklikten önceki ve sonraki derleme karşılaştırıldı: 8 tema × 5 ekran (ana, yeni proje, bildirim, onay, tur), **0 piksel fark** |
| 9. Kabartmalı düğmeler | E2E: normal ve basılı gölge ölçülür; temadan çıkınca iz kalmaz |
| 10. Küçük ekran | E2E: 375 px'te pencere ve sayfa taşmaz (araç çubuğu için bkz. bölüm 7) |
| 11. Kontrast | Vitest: metin, sözdizimi ve ANSI renkleri ≥ 4.5:1, odak ≥ 3:1; E2E: onay penceresi |

Testlerin yakaladığı ve düzeltilen hatalar:

- Lagün'de hata ve uyarı renkleri birbirine fazla yakındı.
- Ayrı pencere açıkken tema değişince o pencere **bir önceki temada kalıyordu** (eski hata, bütün temalarda). Düzeltildi ve testi eklendi.

## 7. Bilinen eksikler

- **Dar ekranda araç çubuğu (eski sorun):** 375 px'te sayfa yatay taşmaz ama araç çubuğu kırpılır; Derle, Çalıştır ve Durdur görünmez. Bütün temalarda vardır ve bu çalışmada düzeltilmedi.
- **Bildirim ikonları (eski sorun):** başarı ve hata ikonları, sınıf sırası yüzünden metin renginde çizilir; türü soldaki renkli şerit ve başlık gösterir. Eski temaların görünümü değişmesin diye bırakıldı.
- **Eski temalarda Monaco menüleri:** sağ tık menüsü ve arama kutusu Monaco'nun varsayılan renklerinde kalır. Aynı nedenle dokunulmadı.
- **Firefox:** kabartmalı kaydırma çubuğu desteklenmez, yalnız renkleri uyar.
- **Açılır liste içeriği:** `<select>` seçeneklerini tarayıcı çizer; Windows 98 biçimi yalnız kapalı kutuya uygulanır.
