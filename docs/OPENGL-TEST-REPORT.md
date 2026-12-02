# OpenGL test raporu (2026-12-02)

Gerçek derleme, çalıştırma ve **görüntü** testleri. Derlenmesi doğru görüntü demek değildir: her ZIP programının tarayıcı çıktısı, aynı programın gerçek OpenGL (yerel GPU) çıktısıyla piksel düzeyinde karşılaştırıldı.

## Özet

| Ölçüt | Sonuç |
|---|---|
| ZIP'teki tam program (`main` içeren) | 70 |
| Yerelde gerçek FreeGLUT ile derlenen | 67 (3'ü kaynak hatası: tanımsız `fly`, bozuk makro) |
| Yerelde çalışıp pencere açan | 67 / 67 |
| Tarayıcıda derlenip çalışan | **67 / 67** |
| Geçerli gerçek OpenGL referans görüntüsü alınan | 58 |
| Referansla şekil ve iç renk farkı ≤ %2 | **54 / 58** |
| Referansla şekil ve iç renk farkı ≤ %5 | **55 / 58** |
| Referans alınamayan (yerel pencere yakalama boş döndü) | 9 — tarayıcı çıktısı kaynaktan hesaplanan konumlarla elle doğrulandı (ör. `noktalar`: kırmızı/mavi nokta tam beklenen piksellerde) |

## Yöntem

1. **Referans:** her program proje motoruyla (CMake + MinGW gcc 16.2 + FreeGLUT 3.8.0 + opengl32, Low IL sandbox) derlendi, NVIDIA GPU'da çalıştırıldı; pencere `PrintWindow` ile 1.0 sn sonra yakalandı (DPI bağlamı pencereyle eşleştirilerek).
2. **Tarayıcı:** Playwright + Edge; IDE'de proje oluşturulup kaynak yapıştırıldı (C++ gerektirenler `main.cpp` olarak), Çalıştır'a basıldı, 1.5 sn sonra tuval 1:1 ölçekte yakalandı.
3. **Karşılaştırma (iki ölçü):** *Şekil* — referansta çizilen (arka plandan ayrışan) her pikselin tarayıcıda 1 px içinde karşılığı var mı ve tersi; *iç renk* — 3x3 komşuluğu tek renk olan (kenar olmayan) pikseller ±24 içinde aynı mı. Kenarlık için ±2 px kayma aranır.
4. **Neden iki ölçü:** bu makinedeki NVIDIA sürücüsü, program istemediği hâlde kenarları yumuşatıyor (referansta kenar pikselleri 51/92/143/204 gibi ara değerler). Tarayıcı OpenGL belirtimine uyar (yumuşatma yok). Tek bir piksel toleransı bu sürücü farkını yanlış şekil farkı sayardı.

## Karşılaştırmanın bulduğu ve düzeltilen hatalar

- Tarayıcı: Windows `Sleep()` yoktu → 19 program hiç derlenmiyordu. JSPI ile gerçek bekleme eklendi.
- Tarayıcı: program penceresi boyutu sayfaya uygulanmıyordu (500x500 program 800x600'e geriliyordu); sonra kenarlık border-box'a girdiği için görüntü 2 px küçülüp bulanıklaşıyordu; panel kısa olunca görüntü eziliyordu. Üçü de düzeltildi.
- Tarayıcı: GLUT varsayılan pencere boyutu 800x600'dü; FreeGLUT'ta 300x300.
- Tarayıcı: WebGL çoklu örnekleme açıktı; 1 px çizgiler griye yayılıyordu (eski OpenGL'de yok).
- Tarayıcı: kesikli çizgi sayacı çapraz çizgide Öklid uzunluğuydu; OpenGL'de ana eksen pikseli (desen %41 uzun çıkıyordu).
- Tarayıcı: geniş çizgiler dik dikdörtgendi; OpenGL'de yan eksende genişleyen paralelkenar.
- Tarayıcı: kırpma düzleminin üstündeki noktalar yuvarlamayla kayboluyordu.
- Tarayıcı: clang `{}` içi double→float daraltmayı hata sayıyordu (g++ uyarı) → 7 C++ programı derlenmiyordu.
- Yerel: GLAUX katmanı pencere olaylarını işlemiyordu → `main`'de çizip `Sleep` ile bekleyen programların penceresi Windows 11'de boş kalıyordu. `auxInitWindow` olay işler, `Sleep` beklerken işler.
- Yerel: (yukarıdaki düzeltmenin yan etkisi) ilk boyut olayı `auxReshapeFunc`'tan önce işlenip izdüşüm kurulmuyordu → `auxMainLoop` artık boyut işlevini kendisi çağırır (GLAUX davranışı).

## Program program sonuçlar

| Program | Dil | Yerel | Tarayıcı | Referans | Şekil farkı | İç renk farkı | Sonuç |
|---|---|---|---|---|---|---|---|
| `Set1\alsjfhadskf\main.cpp` | .cpp | çalıştı | çalıştı | gerçek OpenGL | 1.4% | 0.0% | aynı |
| `Set1\düz giden üçgen yeşil kırmızı\main.cpp` | .cpp | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set1\farklı kalınlıklı dörtgen\main.cpp` | .cpp | çalıştı | çalıştı | gerçek OpenGL | 0.8% | 0.0% | aynı |
| `Set1\indicate\main.cpp` | .cpp | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set1\indisli bişi\main.cpp` | .cpp | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set1\içi boş mavi2\main.cpp` | .cpp | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set1\içi boş mavi\main.cpp` | .cpp | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set1\kesikli çizgi\main.cpp` | .cpp | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set1\liste örneği\main.cpp` | .cpp | çalıştı | çalıştı | alınamadı | 84.7% | 100.0% | referans yok — elle doğrulandı |
| `Set1\nokta\main.cpp` | .cpp | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set1\noktalar\main.cpp` | .cpp | çalıştı | çalıştı | alınamadı | 60.5% | 100.0% | referans yok — elle doğrulandı |
| `Set1\sanırım daire\main.cpp` | .cpp | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set1\saçma soru 2\main.cpp` | .cpp | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set1\saçma soru\main.cpp` | .cpp | çalıştı | çalıştı | gerçek OpenGL | 100.0% | 100.0% | fark — açıklama aşağıda |
| `Set1\çapraz giden üçgen\main.cpp` | .cpp | çalıştı | çalıştı | alınamadı | 84.9% | 100.0% | referans yok — elle doğrulandı |
| `Set1\çıkmışları çözüyorum\main.cpp` | .cpp | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set2\Finalde çıkan daire çizdirme sorusunun çözümü.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set3\bolum3\cube.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set3\bolum3\dortgen2.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 2.1% | 0.0% | aynı (kenar farkı) |
| `Set3\bolum3\dörtgen.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 1.8% | 0.0% | aynı |
| `Set3\bolum3\planet.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set3\bolum3\robot.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set3\bolum3\ucgen3.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set3\bolum3\ucgen4.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set3\openglkodlar\bolum2\artı.txt` | .cpp | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set3\openglkodlar\bolum2\bocek.txt` | .c | çalıştı | çalıştı | alınamadı | 69.0% | 100.0% | referans yok — elle doğrulandı |
| `Set3\openglkodlar\bolum2\cember.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set3\openglkodlar\bolum2\cızgıler.txt` | .c | çalıştı | çalıştı | alınamadı | 69.7% | 100.0% | referans yok — elle doğrulandı |
| `Set3\openglkodlar\bolum2\ex2-3.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set3\openglkodlar\bolum2\ex2-4.txt` | .cpp | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set3\openglkodlar\bolum2\ex2-6.txt` | .cpp | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set3\openglkodlar\bolum2\ex2-7.txt` | .cpp | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set3\openglkodlar\bolum2\fig2-13.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set3\openglkodlar\bolum2\icosahedsron.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set3\openglkodlar\bolum2\kare.txt` | — | derlenmedi | — | — | — | — | kaynak hatası: satır 125: error: 'fly' was not declared in this scope |
| `Set3\openglkodlar\bolum2\lıne.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set3\openglkodlar\bolum2\noktalar.txt` | .c | çalıştı | çalıştı | alınamadı | 60.5% | 100.0% | referans yok — elle doğrulandı |
| `Set3\openglkodlar\bolum2\poly.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set3\openglkodlar\bolum4\ex42.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 5.3% | 0.0% | fark — açıklama aşağıda |
| `Set4\bolum2\bocek.txt` | .c | çalıştı | çalıştı | alınamadı | 69.0% | 100.0% | referans yok — elle doğrulandı |
| `Set4\bolum2\cember.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set4\bolum2\cızgıler.txt` | — | derlenmedi | — | — | — | — | kaynak hatası: satır 9: error: expected constructor, destructor, or type conversion before '(' token; sat |
| `Set4\bolum2\ex2-3.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set4\bolum2\ex2-4.txt` | .cpp | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set4\bolum2\ex2-6.txt` | .cpp | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set4\bolum2\ex2-7.txt` | .cpp | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set4\bolum2\fig2-13.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set4\bolum2\icosahedsron.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set4\bolum2\kare.txt` | — | derlenmedi | — | — | — | — | kaynak hatası: satır 125: error: 'fly' was not declared in this scope |
| `Set4\bolum2\lıne.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set4\bolum2\noktalar.txt` | .c | çalıştı | çalıştı | alınamadı | 60.5% | 100.0% | referans yok — elle doğrulandı |
| `Set4\bolum2\poly.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set4\bolum3\clip.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set4\bolum3\cube.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set4\bolum3\model.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set4\bolum3\planet.txt` | .c | çalıştı | çalıştı | alınamadı | 90.9% | 100.0% | referans yok — elle doğrulandı |
| `Set4\bolum3\robot.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set4\bolum3\ucgen.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set4\bolum3\ucgen2.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 1.2% | 0.0% | aynı |
| `Set4\bolum3\ucgen2019aralik.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set4\bolum4\ex42.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 5.3% | 0.0% | fark — açıklama aşağıda |
| `Set4\bolum4\list.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.6% | 0.0% | aynı |
| `Set4\bolum4\list_örn.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 1.4% | 0.0% | aynı |
| `Set4\bolum5\smooth.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set4\bolum6\colormat.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set4\bolum6\material.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set4\bolum6\movelight.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set4\colormat.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set4\material.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |
| `Set4\movelight.txt` | .c | çalıştı | çalıştı | gerçek OpenGL | 0.0% | 0.0% | aynı |

## Kalan farkların açıklaması

- `Set1\saçma soru\main.cpp`: program 2500x1061 pencere istiyor; ekrandan büyük olduğu için yerel pencere kırpılıyor, karşılaştırma anlamsız (tarayıcı tüm pencereyi gösterir).
- `ex42.txt` (iki kopya): 400x50 pencerede çok ince kırmızı üçgenler; görsel olarak aynı, fark yalnız sürücünün yumuşattığı kenar piksellerinde (%5.3).

## Otomatik test paketleri (bu iş sonunda)

| Paket | Sonuç |
|---|---|
| pytest (motor + backend + her örnek GPU'da) | 300 geçti |
| vitest (birim) | 402 geçti |
| Playwright tarayıcı modu — Edge, Firefox, WebKit | 49 geçti, 1 atlandı (yalnız Chromium'da çalışabilen ağ yavaşlatma testi) |
| Playwright yerel mod | 10 / 10 |

Yeni eklenen testler: `lighting.test.ts` (8), `shapes.test.ts` (4), `matrix.test.ts` (5), `geometry.test.ts` (glFlat, kenar bayrağı, desen sayacı, geniş çizgi), `glut.test.ts` (adlı tuşlar, glutSpecialFunc, hareket, 300x300), `runner.test.ts` (tuval boyutu/oranı/sığdırma), E2E: `Sleep`, pencere boyutu, ışık ve malzeme (gerçek GPU referansı 178,45,45), display list + kırpma + desen + kenar bayrağı; yerel: `isik-malzeme`, `liste-kirpma-desen` örnekleri gerçek GPU'da merkez pikselle.

## Test edilemeyenler (başarılı sayılmadı)

- **Birden fazla eşzamanlı kullanıcı:** sunucu yok; her ziyaretçi kendi tarayıcısında çalışır, paylaşılan kaynak yok. Ayrıca test edilmedi.
- **Animasyon:** zamanlayıcı/idle döngüleri birim testleriyle ve mevcut E2E'lerle (dönen kare, GLFW döngüsü) doğrulanıyor; ZIP'teki animasyonlu programlar tek kare üzerinden karşılaştırıldı (zamanlama farkı).
- **Gerçek Safari:** Mac yok; WebKit (Windows) OffscreenCanvas içermediği için yalnız çizimsiz testler.
- **Yerel referans alınamayan 9 program:** `PrintWindow` boş döndü (birkaç piksellik çizim); ekran kopyası DPI ölçekli olduğu için kullanılmadı.
