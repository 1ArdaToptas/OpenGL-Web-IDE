# Güvenlik Politikası

OpenGL Web IDE bireysel bir açık kaynak projedir. Bağımsız bir kuruluş tarafından denetlenmedi ve sertifikası yoktur. Yapılan denetimler proje içi çalışmalardır; sonuçları ve açık riskler [aşağıda](#bilinen-güvenlik-riskleri) bağlantılıdır.

## Desteklenen sürümler

| Sürüm | Güvenlik güncellemesi |
|---|---|
| [Canlı site](https://1ardatoptas.github.io/OpenGL-Web-IDE/) ve `main` dalının son hâli | ✅ |
| Eski commit'ler, fork'lar ve değiştirilmiş kopyalar | ❌ |

Numaralı sürüm yayınlanmıyor. Yerel modu kullanıyorsan bildirmeden önce `main`'in son hâlinde dene.

## Güvenlik açığı bildirme

> [!IMPORTANT]
> Açığın ayrıntılarını, örnek saldırı kodunu veya kişisel veriyi **herkese açık bir issue, tartışma ya da PR'da paylaşma.**

1. Deponun [**Security**](https://github.com/1ArdaToptas/OpenGL-Web-IDE/security) sekmesinde **Report a vulnerability** düğmesi varsa bildirimi oradan yap. Bildirimi yalnız sen ve depo sahibi görür.
2. Düğme yoksa özel bildirim özelliği henüz açılmamıştır. Bu durumda yalnızca "Güvenlik bildirimi için özel kanal rica ediyorum" yazan bir [issue](https://github.com/1ArdaToptas/OpenGL-Web-IDE/issues/new) aç. Açığın türünü, yerini veya ayrıntısını yazma; özel kanal açılınca oradan gönder.

<details>
<summary>Depo sahibi için: özel bildirimi açma</summary>

**Settings → Advanced Security → Private vulnerability reporting → Enable.** Açıldıktan sonra **Report a vulnerability** düğmesi görünür ve ikinci adıma gerek kalmaz.

</details>

## Raporda bulunması gerekenler

- Etkilenen bölüm: **Tarayıcı Modu**, **Yerel Mod** ya da ikisi
- Commit numarası veya denediğin tarih; tarayıcı ve işletim sistemi
- Açığı tekrar üreten en kısa adımlar ya da program
- Etkisi: saldırgan ne elde ediyor, hangi koşullar gerekiyor
- Varsa düzeltme önerisi

Parola, token veya başkasına ait veri gönderme. Yerel modun `#token=…` adresini paylaşma.

## Değerlendirme süreci

1. Bildirim okunur ve sorun tekrar üretilmeye çalışılır.
2. Kapsam ve önem derecesi, [tehdit modeline](docs/SECURITY-REVIEW.md#tehdit-modeli) göre belirlenir.
3. Kabul edilirse düzeltme ve mümkünse gerileme testi hazırlanır. Kabul edilmezse nedeni yazılır.
4. Düzeltme yayınlanınca bildiren kişiye haber verilir.

Proje tek kişi tarafından boş zamanda yürütüldüğü için kesin bir yanıt süresi sözü verilmez.

**Kapsam dışı örnekler:** yerel modda token'ı bilen kullanıcının kendi bilgisayarında kod çalıştırması (uygulamanın işi budur), aşağıdaki belgelerde zaten kabul edilmiş riskler ve yalnız otomatik tarayıcı çıktısından oluşan, etkisi gösterilmemiş bildirimler.

## Güvenlik güncellemeleri

- Düzeltmeler `main` dalına girer. Canlı site her push'ta yeniden yayınlanır; ziyaretçinin sayfayı yenilemesi yeterlidir.
- Yerel modda güncel kodu çekip `scripts\setup.ps1` dosyasını yeniden çalıştırmak gerekir.
- Bağımlılıklar, Python kodu ve Git geçmişi [Security iş akışıyla](https://github.com/1ArdaToptas/OpenGL-Web-IDE/actions/workflows/security.yml) her push'ta, PR'da ve haftada bir taranır.

## Bilinen güvenlik riskleri

Giderilmemiş riskler gizlenmez:

- [docs/REMAINING-RISKS.md](docs/REMAINING-RISKS.md): son denetimden kalan riskler ve test edilemeyenler
- [docs/SECURITY-REVIEW.md](docs/SECURITY-REVIEW.md#kabul-edilen--açık-riskler): önceden kabul edilenler

En önemlisi: **yerel modda çalışan program dosyalarını okuyabilir ve ağa çıkabilir.** Yalnız güvendiğin kodu çalıştır.

## Sorumlu açıklama (Responsible Disclosure)

- Düzeltme yayınlanana kadar açığı herkese açık paylaşma; açıklama zamanını birlikte belirleyelim.
- Denemeleri yalnız kendi bilgisayarında ve kendi projelerinde yap. Canlı siteye veya GitHub'a yük testi yapma, başkalarının verisine erişmeye çalışma.
- İyi niyetle ve bu kurallara uyarak yapılan araştırma için teşekkür ederiz. İstersen düzeltme notunda adın geçer.
- Para ödülü (bug bounty) programı yoktur.
