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
| Doku kaplamanın geri kalanı: `glTexGen*` (küre/nesne koordinatı üretimi), 1B/3B doku, çoklu doku (`glActiveTexture`), `glCopyTexImage2D`/`glGetTexImage`, `GL_UNSIGNED_BYTE` dışı piksel türleri, `GL_UNPACK_ROW_LENGTH`/`SKIP_*`, doku kenarlığı (`border = 1`), `GL_TEXTURE_BORDER_COLOR`, `GL_TEXTURE_MIN/MAX_LOD`/`BASE/MAX_LEVEL` | hayır | gerektiğinde eklenebilir; çağrılırsa bir kez uyarı verilir (sarma/kenarlık rengi WebGL'de yok) | var |
| İkili dosya (resim) yükleme arayüzü | hayır | depolama ve çalıştırma ikiliyi bayt bayt taşır (örnek `doku-ppm`); kullanıcının kendi `.ppm`/`.bmp`'sini projeye ekleyeceği yükleme düğmesi yok — metin (P3) PPM yazılabilir değil, uzantı izin listesinde yok | yok (aynı) |
| OBJ/MTL model yükleme | hayır | OpenGL'in parçası değil; ZIP'te kaynak yok | yok (kullanıcı kodu yazar) |
| İki yüzlü ışık (`GL_LIGHT_MODEL_TWO_SIDE`) | hayır | arka yüz ışıklandırması yüz yönü gerektirir; çağrılırsa uyarı verilir | var |
| Ayrı speküler renk, `GL_FOG`, `GL_LINE_SMOOTH`/`GL_POLYGON_SMOOTH` | hayır | gerektiğinde eklenebilir; yumuşatma bilinçli kapalı | var |
| Diğer GLU (quadric, tessellator, `gluProject`, NURBS) | hayır (`b spline.txt` kendi hesabını yapıyor) | — | var |
| `Sleep()` GLUT geri çağırması içinde | hayır (ZIP'te yalnız `main` içinde) | geri çağırma JavaScript'ten çağrıldığı için askıya alınamaz; en çok 5 sn meşgul bekleme, ara kareler görünmez | var |
| C++ istisnaları (`throw`) | hayır | `-fno-exceptions` (WASI); `throw` çağrılırsa açık hata | var |
| Gerçek Safari | — | Mac'te denenmedi; Windows WebKit'te OffscreenCanvas yok (eksik özellik uyarısı çıkar) | — |

Kapatıldı (2026-12-10): sabit işlevli doku kaplama — `glGenTextures`/`glDeleteTextures`/`glIsTexture`, `glBindTexture(GL_TEXTURE_2D)` (0 = varsayılan doku), `glTexImage2D`/`glTexSubImage2D` (`GL_RGB`, `GL_RGBA`, `GL_BGR(A)_EXT`, `GL_LUMINANCE(_ALPHA)`, `GL_ALPHA`; `GL_UNSIGNED_BYTE`; `GL_UNPACK_ALIGNMENT`; eski iç biçim 1–4 ve boyutlu biçimler), `glTexParameter*` (süzgeçler, sarma, `GL_GENERATE_MIPMAP`), `glTexEnv*` (`GL_MODULATE`, `GL_REPLACE`, `GL_DECAL`, `GL_BLEND` + `GL_TEXTURE_ENV_COLOR`, `GL_ADD`), `glEnable(GL_TEXTURE_2D)`, `glTexCoord*` (15 çeşit; display list'te de), `GL_TEXTURE` matrisi, `gluBuild2DMipmaps`, `glGetIntegerv(GL_TEXTURE_BINDING_2D / GL_MAX_TEXTURE_SIZE)`; bitmap yazı da raster konumunun doku koordinatıyla dokulanır (OpenGL kuralı). Örnekler `doku-dama`, `doku-ppm` (ikili P6 PPM, `fopen("rb")`); web E2E 16 noktada yerel OpenGL ile aynı. Masaüstüyle **aynı** davranan kurallar: 2'nin kuvveti olmayan (NPOT) dokular `GL_REPEAT` ve mipmap dahil serbest (OpenGL 2.0+ ve WebGL2 aynı); mipmap isteyen süzgeçte zincir eksikse doku **kapalı** sayılır ve çokgen kendi rengiyle çizilir (WebGL siyah örneklerdi; tamlık JS'te masaüstü kuralıyla sınanır); `gluBuild2DMipmaps` NPOT girdiyi GLU (SGI) `nearestPower` kuralıyla ölçekler ve 2x2 kutu ortalamasıyla küçültür. **Farklar:** `GL_CLAMP` ve `GL_CLAMP_TO_BORDER` → `GL_CLAMP_TO_EDGE` (WebGL'de kenarlık rengi yok; masaüstünde `GL_LINEAR` + `GL_CLAMP` kenar texelleri varsayılan siyah kenarlık rengine yarı yarıya karışır — uyarı verilir); NPOT `gluBuild2DMipmaps` ölçeklemesi alan ağırlıklı ortalama (GLU'nunkiyle ±1 ton fark olabilir); `GL_GENERATE_MIPMAP` açıkken `glTexSubImage2D` sonrası alt düzeyler tarayıcının süzgeciyle (`generateMipmap`) üretilir. Ayrıntı: `TASKS.md`.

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
