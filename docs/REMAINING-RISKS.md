# Kalan Riskler ve Test Edilemeyenler (2026-12-06)

Önceden kabul edilmiş riskler [SECURITY-REVIEW.md](SECURITY-REVIEW.md#kabul-edilen--açık-riskler) içinde (Low IL ağ/dosya
okuma, derleyici dosya okuma kanalı, sistem Python 3.11.1, görüntü akışı ICE adayları…); burada tekrarlanmaz, yalnız bu
denetimin eklediği ya da değiştirdiği maddeler var.

## Açık kalan riskler

| Risk | Önem | Neden açık | Öneri |
|---|---|---|---|
| Monaco'daki DOMPurify artık npm paketinden geliyor; Monaco'nun kendi kopyasıyla API farkı çıkarsa hover/markdown görünümü bozulabilir | Düşük | Yönlendirme Monaco iç yoluna bağlı (`esm/vs/base/browser/dompurify/`); Monaco güncellemesinde yol değişirse eklenti sessizce devre dışı kalır | Monaco yükseltirken derleme çıktısında DOMPurify sürümünü ara ([TEST-RESULTS.md](TEST-RESULTS.md#bağımlılık-ve-sır-taraması) yöntemi) |
| Geliştirme sunucusunda (`npm run dev`) Monaco hâlâ gömülü DOMPurify'ı kullanır | Düşük | Vite ön paketleme (esbuild) eklentinin `resolveId`'sini atlar; yalnız yayın derlemesi düzeltildi | Yalnız geliştirici makinesi, yerel içerik — kabul |
| Pages'te `frame-ancestors` (çerçeveleme koruması) yok | Düşük | `<meta>` CSP'de geçersiz; Pages başlık koyamaz. Sayfa sır/oturum tutmadığı için tıklama-kaçırmanın hedefi yok | Özel alan + başlık destekli barındırmaya geçilirse eklensin |
| CSP `style-src 'unsafe-inline'` | Düşük | Monaco çalışma anında `<style>` ekliyor | Monaco nonce desteği gelirse kaldırılsın |
| Hizmet çalışanı budaması: yeni sürüm yayınlanınca **eski sürümle açık kalmış sekme** tembel yüklenen bir parçayı isterse ağdan ister; Pages'te eski dosya artık yok | Düşük | Budamadan bağımsız olarak Pages zaten eski dosyaları kaldırıyor; sayfa yenilenince düzelir | Kabul |
| Çıktı birleştirme: 50 ms içinde 64'ten fazla yazım yapıp **hemen ardından çıktısız sonsuz döngüye giren** programın son paketi, program bitene ya da yeni yazım yapana dek görünmez (Durdur'da kaybolur) | Düşük | Meşgul döngüde Worker'ın zamanlayıcısı çalışamaz; seyrek çıktı (ör. `printf` + döngü) etkilenmez (E2E "sonsuz döngü…") | Kabul; ihtiyaç olursa `SharedArrayBuffer` ile paylaşılan halka tampon (COOP/COEP başlığı ister, Pages veremez) |
| Tarayıcı modunda konsol programı çalışınca alt panel Görüntü sekmesine geçer; çıktı için Terminal'e elle geçmek gerekir (önceden de böyleydi) | Düşük (kullanılabilirlik) | Bu denetimin kapsamı dışında; E2E'lerde ve ölçüm betiğinde fark edildi | Program pencere açmazsa Terminal'de kalmak ayrı bir iş olarak değerlendirilebilir |
| Tarayıcı modunda program **CPU**'su sınırsız (sonsuz döngü bir çekirdeği yer) | Düşük | Worker kendi iş parçacığında; arayüz akıcı kalır, Durdur anında sonlandırır; 300 sn zaman aşımı var | Kabul |
| Derleyici ilk açılışta ~100 MB indirir, Monaco tüm dilleriyle gelir (ana betik 4,6 MB) | Düşük (ağ) | Önbellekte kalır; Monaco'yu yalnız C/C++ ile derlemek arayüzde kapsamlı değişiklik ister | Ayrı bir iş olarak değerlendirilebilir |

## Test edilemeyenler / ek altyapı gerektirenler

| Konu | Neden test edilmedi | Gereken |
|---|---|---|
| Canlı GitHub Pages sitesinde CSP ve önbellek budaması | Üretim ortamına dokunulmadı (izin dışı); aynı derleme yerelde `vite preview` ile Edge/Firefox/WebKit'te test edildi | Sonraki yayından sonra sitede elle kontrol: Geliştirici Araçları → Konsol'da CSP ihlali yok, Application → Cache Storage'da yalnız güncel `assets/` |
| Safari/macOS ve mobil tarayıcılarda bellek sınırı ve çıktı seli | Bu makinede yok (WebKit motoru Playwright ile yalnız etiketli testlerde) | macOS/iOS cihaz |
| Düşük bellekli makinede (≤ 4 GB) 1 GB program sınırının davranışı | Tek test makinesi | Farklı donanım |
| Yerel modda AppContainer ile ağ/dosya okuma yalıtımı | Mimari değişiklik; OpenGL/GPU uyumluluğu araştırılmalı (SECURITY-REVIEW risk 1) | Ayrı araştırma |
| Uzun süreli (saatlerce) kullanım sızıntısı | Ölçüm en fazla ~10 dk; 10 çalıştır/durdur döngüsünde artış yok | Saatlik dayanıklılık koşusu |
