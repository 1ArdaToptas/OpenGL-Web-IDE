# Uygulama raporu: ZIP OpenGL envanteri (2026-12-02)

Görev: kullanıcının ders arşivindeki (ZIP) OpenGL kütüphanelerini ve fonksiyonlarını mevcut projeyle karşılaştırmak,
eksikleri tamamlamak. Mimari kararı kullanıcı verdi: **tarayıcı modunu tamamla** (ADR-019 korunur; Linux sunucu modu
kurulmadı). Yerel mod (gerçek FreeGLUT) referans ve ikinci çalışma yolu olarak kaldı.

## Önce ne vardı, ne eksikti

- ZIP kaynaklarında **67** farklı fonksiyon kullanılıyor. Tarayıcıda **43**'ü zaten vardı (`glEnable/glDisable` kısmen),
  **24**'ü yoktu: ışık/malzeme (`glLightfv`, `glLightModelfv`, `glMaterialf(v)`, `glColorMaterial`, `glNormal3fv`),
  display list (`glGenLists`, `glNewList`, `glEndList`, `glCallList`), şekiller (`glutSolidSphere`, `glutWireSphere`,
  `glutSolidTorus`, `glutWireCube`), `gluLookAt`, `glRectf`, `glPolygonStipple`, `glEdgeFlag`, `glClipPlane`,
  `glVertex2fv/3fv`, `glColor4fv`, `glTranslated`, `glRotated`.
- Görev listesinde olup ZIP'te kullanılmayan: `glutSpecialFunc`, `glutMotionFunc`, `glutSolidCube` (tarayıcıda yoktu;
  eklendi), `glutIdleFunc`, `glutTimerFunc` (vardı).
- Yerel modda hepsi gerçek kütüphanelerle vardı; GLAUX bizim katmanımızla.

## Eklenenler (tarayıcı)

| Özellik | Nasıl | Dosya |
|---|---|---|
| Sabit işlevli ışıklandırma | OpenGL 2.1 §2.14.1 denklemi, köşe başına, göz uzayında (8 ışık, noktasal/yönlü, azalma, spot, yerel göz); `GL_COLOR_MATERIAL`, `GL_NORMALIZE` | `runtime/lighting.ts` (yeni), `runtime/legacyGL.ts` |
| Normal dönüşümü, `gluLookAt`, `glFrustum`, ters matris | model-görünümün ters-devriği | `runtime/matrix.ts` |
| Display list | listelenebilir her çağrı tek kapıdan (`exec`) geçer; gösterge argümanları kayıtta değere çevrilir; `GL_COMPILE`/`GL_COMPILE_AND_EXECUTE`; `glFlush` vb. kaydedilmez; en çok 64 iç içe | `runtime/legacyGL.ts` |
| GLUT şekilleri | FreeGLUT 3.0 `fg_geometry.c` ile aynı köşe sırası ve şeritler (aynı üçgenleme) | `runtime/shapes.ts` (yeni) |
| Kırpma düzlemi | düzlem nesne→göz uzayına (M⁻¹), parça başına sınama, düzlem üstü korunur | `runtime/legacyGL.ts` (shader) |
| Çokgen deseni | 32x32 bit maskesi, pencere koordinatı, yalnız dolu çokgenler | aynı |
| Kenar bayrağı | köşe ekinde; yalnız bağımsız ilkellerde (OpenGL kuralı) | `runtime/geometry.ts` |
| `*fv`, `*d`, `*i` çeşitleri, `glRect*`, `glLoad/MultMatrix*`, `glCullFace`, `glDepthFunc` … | | `runtime/legacyGL.ts`, `compiler/include/GL/gl.h` |
| `glutSpecialFunc`, `glutMotionFunc`, `glutPassiveMotionFunc`; Esc/Enter → ASCII | | `runtime/glut.ts`, `GL/freeglut.h` |
| `Sleep()` | `main` içinde JSPI ile gerçek bekleme (çizim görünür kalır); geri çağırmada en çok 5 sn | `runtime/program-worker.ts`, `compiler/include/windows.h` |
| GLAUX katmanında ışık normalleri, ok tuşları, sürükleme (artık tarayıcıda da) | | `templates/legacy-freeglut/include/GL/glaux.h` |

## Karşılaştırmanın bulduğu hatalar (düzeltildi)

Ayrıntı ve kanıt: `OPENGL-TEST-REPORT.md`.

- Tarayıcı: pencere boyutu sayfaya uygulanmıyordu (gerilme), kenarlık border-box'a girip bulanıklaştırıyordu, kısa panelde
  görüntü eziliyordu → `runner.ts` boyutu kendisi hesaplar (oran korunur, büyütmez, panel değişince yeniden sığdırır).
- Tarayıcı: GLUT varsayılan pencere 300x300 (FreeGLUT gibi).
- Tarayıcı: Legacy bağlamında çoklu örnekleme kapatıldı (eski OpenGL yapmaz).
- Tarayıcı: kesikli çizgi sayacı ana eksen pikseli; geniş çizgi yan eksende (paralelkenar).
- Tarayıcı: C++'ta `-Wno-error=c++11-narrowing` (g++ ile aynı: uyarı).
- Yerel: GLAUX katmanı pencere olaylarını işlemiyordu (`main`'de çiz → `Sleep` programları Windows 11'de boş pencere);
  `auxMainLoop` artık boyut işlevini kendisi çağırır.

## Başka iyileştirmeler

- Tema değişince terminal bir önceki temada kalıyordu (React çocuk etkisi ebeveynden önce çalışır) → renkler temadan
  doğrudan; Sakura'da okunur ANSI renkleri. (`features/theme/theme.ts`, `features/terminal/TerminalPane.tsx`)
- Kütüphane kataloğu ve Türkçe hata önerileri yeni desteğe göre güncellendi (`features/editor/libraries.ts`).
- Yeni örnekler: `isik-malzeme`, `liste-kirpma-desen` (her iki test paketi gerçek GPU referansıyla sınar).

## Teknik kararlar

- **Işık CPU'da, köşe başına:** OpenGL 1.x de köşe başına (Gouraud) hesaplar; köşeler zaten CPU'da dönüştürülüyordu.
  Parça başına ışık daha "güzel" olurdu ama gerçek OpenGL'den farklı piksel üretirdi. Sonuç: `material`, `movelight`,
  `colormat`, `smooth` ZIP programları gerçek OpenGL ile %0 farkla aynı.
- **Şekiller FreeGLUT 3.0 düzeninde:** aynı köşeler, aynı şerit sırası → aynı üçgen köşegenleri → aynı ışık enterpolasyonu.
- **Referans her zaman gerçek OpenGL:** doğrulama ölçütü "tarayıcı = yerel GPU çıktısı". Sürücü kenar yumuşatması
  (NVIDIA) nedeniyle karşılaştırma şekil + iç renk olarak ikiye ayrıldı; kenar pikselleri tek başına sayılmadı.
- **Microsoft GLAUX yerine katman:** asıl kütüphane yok; aynı adlar ve sabitlerle GLUT üzerinden, iki modda tek dosya.
- **Linux sunucu modu yok:** kullanıcı kararı (tarayıcı modu). `MISSING-FEATURES.md`.

## Değiştirilen / eklenen dosyalar

- Yeni: `frontend/src/runtime/{lighting,shapes}.ts` (+ testleri), `frontend/src/runtime/matrix.test.ts`,
  `templates/legacy-freeglut/examples/{isik-malzeme,liste-kirpma-desen}/`, `docs/{ZIP-OPENGL-INVENTORY,PROJECT-SUPPORT-MATRIX,MISSING-FEATURES,IMPLEMENTATION-REPORT,OPENGL-TEST-REPORT}.md`
- Değişen: `frontend/src/runtime/{legacyGL,geometry,matrix,glut,runner,program-worker}.ts`,
  `frontend/src/compiler/{compiler.ts,include/GL/gl.h,include/GL/glu.h,include/GL/freeglut.h,include/windows.h}`,
  `frontend/src/features/{editor/libraries.ts,theme/theme.ts,terminal/TerminalPane.tsx}`,
  `templates/legacy-freeglut/include/GL/glaux.h`, testler (`*.test.ts`, `e2e-web/web.spec.ts`,
  `tests/engine/test_native_build_run.py`).
