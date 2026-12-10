# Eksik özellikler (2026-12-02)

ZIP envanteri (`ZIP-OPENGL-INVENTORY.md`) ile karşılaştırma sonrası **kalan** eksikler ve nedenleri. ZIP kaynaklarında
kullanılan 67 fonksiyonun **hepsi** artık iki modda da çalışıyor; aşağıdakiler ya kaynaklarda kullanılmıyor ya da
bilinçli olarak dışarıda.

## Tarayıcı modu

| Eksik | ZIP'te kullanılıyor mu | Neden / durum | Yerel modda |
|---|---|---|---|
| FreeGLUT menüleri (`glutCreateMenu`, `glutAddMenuEntry`, `glutAttachMenu` … 17) | hayır | sayfada sağ tık menüsü ayrı tasarım ister | var |
| Joystick (2), game mode (4), overlay (7) | hayır | tarayıcıda karşılığı yok / gereksiz | var |
| Pencere yönetimi (`glutFullScreen`, `glutSetCursor`, `glutPositionWindow`, çoklu pencere … 22) | hayır | sayfada tek tuval; tam ekran ve imleç eklenebilir | var |
| Diğer 3B şekiller: çaydanlık, koni, yirmiyüzlü, onikiyüzlü, sekizyüzlü, dörtyüzlü, Sierpinski, silindir (glut*) | hayır | küre, küp, simit eklendi (ZIP kullanıyor); diğerleri FreeGLUT köşe verisi gerektirir | var |
| GLAUX: `auxSolidTeapot`, `aux*Icosahedron`, `aux*Dodecahedron` | hayır | yukarıdakiyle aynı | var |
| GLAUX: `auxRGBImageLoad`, `auxDIBImageLoad`, `auxDrawStr`, indeks renk (`auxSetOneColor` …) | hayır | Microsoft GLAUX'a özgü; dosya/yazı tipi gerektirir | yok (katman sağlamaz) |
| Eski tarz doku (`glTexImage2D`, `glTexCoord*`, `glBindTexture` legacy) | hayır | ZIP'te doku kullanan **kaynak yok**; PPM dosyaları yalnız kaynağı verilmemiş `.exe`'lere ait | var |
| OBJ/MTL model yükleme | hayır | OpenGL'in parçası değil; ZIP'te kaynak yok | yok (kullanıcı kodu yazar) |
| İki yüzlü ışık (`GL_LIGHT_MODEL_TWO_SIDE`) | hayır | arka yüz ışıklandırması yüz yönü gerektirir; çağrılırsa uyarı verilir | var |
| Ayrı speküler renk, `GL_FOG`, `GL_LINE_SMOOTH`/`GL_POLYGON_SMOOTH` | hayır | gerektiğinde eklenebilir; yumuşatma bilinçli kapalı | var |
| Diğer GLU (quadric, tessellator, `gluProject`, NURBS) | hayır (`b spline.txt` kendi hesabını yapıyor) | — | var |
| `Sleep()` GLUT geri çağırması içinde | hayır (ZIP'te yalnız `main` içinde) | geri çağırma JavaScript'ten çağrıldığı için askıya alınamaz; en çok 5 sn meşgul bekleme, ara kareler görünmez | var |
| C++ istisnaları (`throw`) | hayır | `-fno-exceptions` (WASI); `throw` çağrılırsa açık hata | var |
| Gerçek Safari | — | Mac'te denenmedi; Windows WebKit'te OffscreenCanvas yok (eksik özellik uyarısı çıkar) | — |

Kapatıldı (2026-12-08): bitmap/stroke yazı (`glutBitmap*` 5, `glutStroke*` 7) + `glRasterPos*`, `glBitmap`, `glPixelStorei(GL_UNPACK_ALIGNMENT)`; 9 standart yazı tipi FreeGLUT 3.8.0'dan yakalandı (`scripts/glut-fonts`), örnek `yazi`, bitmap yazı gerçek FreeGLUT çıktısıyla piksel piksel aynı (web E2E). Ayrıntı: `TASKS.md`.

## Yerel mod

| Eksik | Neden |
|---|---|
| Microsoft GLAUX'un kendisi | dağıtılmıyor; MinGW'de yalnız başlık var, kütüphane yok. Yerine kendi katmanımız (`templates/legacy-freeglut/include/GL/glaux.h`) |
| `freeglut-3.8.0.tar` / ZIP'teki MSVC FreeGLUT 3.0.0 | kullanılmadı: MSYS2'nin FreeGLUT 3.8.0'ı (3.0.0 API'sinin üst kümesi) zaten kurulu ve testli; MSVC `.lib`/`.dll` MinGW ile karışmamalı |

## Görev metnindeki, bilinçli olarak yapılmayan

| İstenen | Neden yapılmadı | Karar |
|---|---|---|
| **Linux sunucuda** derleme/çalıştırma, Canvas taklidi yerine sunucuda gerçek OpenGL, çok kullanıcılı sunucu | canlı site ADR-019 gereği her şeyi ziyaretçinin tarayıcısında çalıştırır (sunucu yok, ücretsiz GitHub Pages) | kullanıcı 2026-12-02'de "Tarayıcı modunu tamamla" seçti. Doğruluk, her ZIP programının gerçek OpenGL çıktısıyla piksel karşılaştırmasıyla kanıtlandı (`OPENGL-TEST-REPORT.md`) |
| `OpenGL/gl.h`, `GLES/gl.h`, `GLES2/gl2.h`, `EGL/egl.h` desteği | yalnız `freeglut_std.h`'ın macOS / OpenGL ES derleme dallarında geçer; hiçbir ZIP kaynağı kullanmıyor | uygulanmaz |
| `windows.h`'ı Linux'a taşımak | sunucu yok; tarayıcıda yalnız eski örneklerin derlenmesine yetecek türler + `Sleep` taklit edildi | — |
