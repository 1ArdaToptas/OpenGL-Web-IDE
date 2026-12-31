# README güvenlik bölümü güncellemesi (2026-12-31)

Bu rapor yeni bir güvenlik denetimi değildir. Mevcut denetimlerin ([SECURITY-AUDIT.md](SECURITY-AUDIT.md), [SECURITY-REVIEW.md](SECURITY-REVIEW.md)) README'de nasıl tanıtıldığını ve otomatik taramaların nasıl kurulduğunu anlatır.

## Yapılanlar

| Dosya | Değişiklik |
|---|---|
| `README.md` | İkinci rozet satırı, gezinme bağlantısı, "🔐 Güvenlik" bölümü, katkı bölümüne bir satır. Diğer bölümlere dokunulmadı |
| `SECURITY.md` | Yeni: güvenlik politikası ve bildirim yolu |
| `.github/workflows/security.yml` | Yeni: otomatik taramalar. `pages.yml` değişmedi |

## Rozetler

| Rozet | Kaynak |
|---|---|
| Security (iş akışı) | `security.yml`'in `main` dalındaki gerçek sonucu; elle yazılmış durum yok |
| Güvenlik politikası, proje içi denetim, HTTPS | Durum bildirmeyen, bilgi amaçlı sabit bağlantılar (mavi, "başarılı" demez) |
| Lisans | Zaten vardı |

Sertifika, puan veya bağımsız onay iddiası yok; README ve `SECURITY.md` denetimlerin proje içinde yapıldığını açıkça söyler.

## İş akışı

Tetikleyiciler: `main` push, PR, haftalık (pazartesi 05:17 UTC), elle. Yetki: yalnız `contents: read`. `continue-on-error` yok; bulgu varsa iş kırmızı olur.

| İş | Kapsam | Yerel sonuç (2026-12-31) |
|---|---|---|
| `npm audit` | `frontend`, `spikes/browser`; geliştirme bağımlılıkları dahil, her önem derecesi | 0 zafiyet |
| `pip-audit` | `dev` + `stream` ile kurulan paketler | Zafiyet yok (yerel venv ve Linux/Python 3.12 için çözülen sürümler) |
| Bandit | `backend/`, `engine/` | 0 orta/yüksek. 3 düşük bulgu, atlanan iki bilgi kuralından: B404, B603 ("subprocess kullanılıyor"). `shell=True`'yu yakalayan B602 açık |
| Gitleaks 8.30.1 | Bütün Git geçmişi; indirilen dosyanın SHA-256 özeti doğrulanır | **Yerelde çalıştırılmadı.** Benzer desenlerle yapılan geçmiş taramasında eşleşme yok; bu Gitleaks'in yerine geçmez |
| `dependency-review` | Yalnız PR'da yeni eklenen bağımlılıklar | Çalıştırılmadı (PR gerekir) |

## Doğrulama

| Kontrol | Sonuç |
|---|---|
| İş akışı dosyaları GitHub şemasına uygun (`check-jsonschema`) | ✅ `security.yml` ve `pages.yml` |
| README ve `SECURITY.md`'ye eklenen yerel bağlantılar ve başlık çapaları | ✅ |
| Dış bağlantılar | ✅ 200; yalnız `security.yml` sayfası ve rozeti ilk push'a kadar 404 |
| Görünüm (GitHub'ın Markdown işleyicisi, 1000 ve 375 px) | ✅ yatay taşma yok |
| README'deki sınır değerleri ve denetim tarihleri | ✅ kod ve belgelerle karşılaştırıldı |
| Canlı sitede HTTPS yönlendirmesi ve CSP `<meta>` | ✅ |
| İş akışının GitHub'daki ilk çalışması | ⏳ push sonrası bakılmalı |

## Depo sahibinin yapması gerekenler

1. **Private Vulnerability Reporting kapalı** (GitHub API, 2026-12-31). Açmak için: Settings → Advanced Security → Private vulnerability reporting → Enable. Açılana kadar `SECURITY.md`, ayrıntı yazmadan özel kanal istenen geçici yolu gösterir.
2. Push'tan sonra [ilk Security çalışmasını](https://github.com/1ArdaToptas/OpenGL-Web-IDE/actions/workflows/security.yml) kontrol etmek.

## Bilinen sınırlar

- Python tarafında kilit dosyası yok; `pip-audit` tarama günü kurulan sürümleri denetler, kullanıcının kurduğu sürümler farklı olabilir.
- Taramalar bilinen zafiyetleri ve desenleri bulur; kodun güvenli olduğunu kanıtlamaz.
- JavaScript/TypeScript için statik güvenlik analizi (ör. CodeQL) eklenmedi.
