# Proje destek matrisi (ZIP envanteri ile)

Tarih: 2026-12-02. İki mod: **Tarayıcı** (canlı site; clang→WebAssembly + WebGL2 üzerinde OpenGL 1.x/GLUT/GLU/GLAUX katmanı, ADR-019) ve **Yerel** (MinGW-w64 gcc 16.2 + gerçek FreeGLUT 3.8.0 + GLU + opengl32, Compatibility Profile, Low IL sandbox). Envanter: `docs/ZIP-OPENGL-INVENTORY.md`. Test kanıtı: `docs/OPENGL-TEST-REPORT.md`.

## Durum sözlüğü

- **Tam** — başlık var, derlenir, bağlanır, çalışır, görüntü tarayıcıda görülür, otomatik test var.
- **Kısmen** — çalışır ama bir kısmı eksik (Not sütunu).
- **No-op** — derlenir ve çalışır ama tarayıcıda anlamı yok (pencere konumu gibi); bilerek boş.
- **Katman** — uyumluluk katmanıyla (GLAUX → GLUT, `templates/legacy-freeglut/include/GL/glaux.h`).
- **Platforma özel** — Windows'a ait; tarayıcıda karşılığı taklit edilir.
- Tüm Legacy fonksiyonlar **Compatibility Profile** ister: yerelde FreeGLUT'un varsayılan (compat) bağlamı, tarayıcıda Legacy katmanı. Modern profil (GLFW 3.3 core) ayrı şablon ve bağlam; ikisi karışmaz.

## 9 soru — her iki modda ortak cevaplar

| Soru | Yerel mod | Tarayıcı modu |
|---|---|---|
| 1. Başlık var mı | MinGW `GL/gl.h`, `GL/glu.h`, FreeGLUT 3.8.0; `GL/glaux.h` = bizim katman | `frontend/src/compiler/include` + aynı `glaux.h` |
| 2. Kütüphane kurulu mu | MSYS2 UCRT64 paketleri (`scripts/setup.ps1`) | kurulum yok; ziyaretçinin tarayıcısı (WebGL2, WebAssembly, OffscreenCanvas) |
| 3. Derleyici tanıyor mu | gcc 16.2 (-Wall -Wextra) | clang 21 (wasm32-wasip1) |
| 4. Bağlayıcı buluyor mu | `-lfreeglut -lglu32 -lopengl32` | `--allow-undefined`: gl*/glut* JavaScript'ten içe aktarılır; tanımsız biri çağrılırsa açık hata |
| 5. Çalışıyor mu | Job Object + Low IL sandbox, gerçek GPU | Worker + OffscreenCanvas, ziyaretçinin GPU'su |
| 6. Context | FreeGLUT compat profil | WebGL2 üzerinde OpenGL 1.x durum makinesi (ışık CPU'da, köşe başına) |
| 7. Görüntü tarayıcıda | WebRTC akışı (Faz 8) | doğrudan canvas |
| 8. Test | pytest yerel testler (her örnek GPU'da) | vitest + Playwright (Edge, Firefox, WebKit) |
| 9. ZIP ile uyum | 70 tam programın 67'si derlenir (3'ü kaynak hatası) | 67'nin 67'si derlenir ve çalışır; geçerli referanslı 58'in 55'i ≤ %5 farkla aynı |

## Temel çizim ve renk

Testler: `geometry.test.ts`; E2E `kurulumsuz…`, `glLineStipple…`, `klasik…`

| Fonksiyon | ZIP'te (çağrı/dosya) | Yerel | Tarayıcı — önce | Yapılan | Tarayıcı — şimdi | ZIP programları (uyumlu/karşılaştırılan) | Not |
|---|---|---|---|---|---|---|---|
| `glBegin` | 122/66 | Tam | Var | değişmedi | Tam | 45/48 (+6 referanssız) |  |
| `glEnd` | 122/66 | Tam | Var | değişmedi | Tam | 45/48 (+6 referanssız) |  |
| `glVertex2f` | 279/53 | Tam | Var | değişmedi | Tam | 32/35 (+6 referanssız) |  |
| `glVertex2fv` | 12/3 | Tam | Yok | eklendi | Tam | 3/3 |  |
| `glVertex3f` | 3/1 | Tam | Var | değişmedi | Tam | 1/1 |  |
| `glVertex3fv` | 38/10 | Tam | Yok | eklendi | Tam | 10/10 |  |
| `glColor3f` | 130/63 | Tam | Var | değişmedi | Tam | 41/44 (+9 referanssız) |  |
| `glColor4fv` | 6/2 | Tam | Yok | eklendi | Tam | 2/2 |  |
| `glRectf` | 12/4 | Tam | Yok | eklendi | Tam | 0/0 (+2 referanssız) |  |
| `glPointSize` | 6/5 | Tam | Var | değişmedi | Tam | 2/2 |  |
| `glLineWidth` | 30/20 | Tam | Var | düzeltildi | Tam | 13/14 (+1 referanssız) | geniş çizgi yan eksende genişler (OpenGL kuralı) — düzeltildi |
| `glFlush` | 77/74 | Tam | Var | değişmedi | Tam | 50/53 (+8 referanssız) |  |
| `glClear` | 65/65 | Tam | Var | değişmedi | Tam | 50/53 (+9 referanssız) |  |
| `glClearColor` | 62/62 | Tam | Var | değişmedi | Tam | 50/51 (+8 referanssız) |  |
| `glViewport` | 23/23 | Tam | Var | değişmedi | Tam | 17/19 (+2 referanssız) |  |

## Dönüşüm ve matris

Testler: `matrix.test.ts`; E2E `klasik…`, `ışık ve malzeme…`

| Fonksiyon | ZIP'te (çağrı/dosya) | Yerel | Tarayıcı — önce | Yapılan | Tarayıcı — şimdi | ZIP programları (uyumlu/karşılaştırılan) | Not |
|---|---|---|---|---|---|---|---|
| `glMatrixMode` | 109/70 | Tam | Var | değişmedi | Tam | 51/54 (+6 referanssız) |  |
| `glLoadIdentity` | 123/69 | Tam | Var | değişmedi | Tam | 49/52 (+6 referanssız) |  |
| `glTranslatef` | 102/41 | Tam | Var | değişmedi | Tam | 25/28 (+2 referanssız) |  |
| `glTranslated` | 2/2 | Tam | Yok | eklendi | Tam | 2/2 |  |
| `glRotatef` | 42/31 | Tam | Var | değişmedi | Tam | 19/20 (+1 referanssız) |  |
| `glRotated` | 2/2 | Tam | Yok | eklendi | Tam | 2/2 |  |
| `glScalef` | 40/22 | Tam | Var | değişmedi | Tam | 13/14 |  |
| `glPushMatrix` | 57/22 | Tam | Var | değişmedi | Tam | 16/16 (+2 referanssız) |  |
| `glPopMatrix` | 50/19 | Tam | Var | değişmedi | Tam | 15/15 (+2 referanssız) |  |

## Projeksiyon ve kamera

Testler: `matrix.test.ts` (lookAt/frustum/perspective); E2E `ışık ve malzeme…`

| Fonksiyon | ZIP'te (çağrı/dosya) | Yerel | Tarayıcı — önce | Yapılan | Tarayıcı — şimdi | ZIP programları (uyumlu/karşılaştırılan) | Not |
|---|---|---|---|---|---|---|---|
| `glOrtho` | 59/49 | Tam | Var | değişmedi | Tam | 41/44 (+5 referanssız) |  |
| `gluOrtho2D` | 4/2 | Tam | Var | değişmedi | Tam | 2/2 |  |
| `gluPerspective` | 11/11 | Tam | Var | değişmedi | Tam | 8/8 (+1 referanssız) |  |
| `gluLookAt` | 8/8 | Tam | Yok | eklendi | Tam | 7/7 (+1 referanssız) |  |

## Çizgi, poligon ve kırpma

Testler: `geometry.test.ts` (desen sayacı, kenar bayrağı, geniş çizgi); E2E `glLineStipple…`, `display list + kırpma…`

| Fonksiyon | ZIP'te (çağrı/dosya) | Yerel | Tarayıcı — önce | Yapılan | Tarayıcı — şimdi | ZIP programları (uyumlu/karşılaştırılan) | Not |
|---|---|---|---|---|---|---|---|
| `glLineStipple` | 49/21 | Tam | Var | düzeltildi | Tam | 14/15 (+1 referanssız) | çapraz çizgide sayaç düzeltildi (ana eksen pikseli) |
| `glPolygonMode` | 7/6 | Tam | Var | değişmedi | Tam | 6/6 |  |
| `glPolygonStipple` | 8/4 | Tam | Yok | eklendi | Tam | 0/0 (+2 referanssız) | yalnız dolu çokgenlerde (OpenGL ile aynı) |
| `glEdgeFlag` | 6/2 | Tam | Yok | eklendi | Tam | 2/2 |  |
| `glClipPlane` | 2/1 | Tam | Yok | eklendi | Tam | 1/1 | düzlemin üstündeki noktalar korunur |

## Işıklandırma ve malzeme

Testler: `lighting.test.ts` (8 test); E2E `ışık ve malzeme…`; yerel `isik-malzeme` örneği

| Fonksiyon | ZIP'te (çağrı/dosya) | Yerel | Tarayıcı — önce | Yapılan | Tarayıcı — şimdi | ZIP programları (uyumlu/karşılaştırılan) | Not |
|---|---|---|---|---|---|---|---|
| `glLightfv` | 22/10 | Tam | Yok | eklendi | Tam | 10/10 |  |
| `glLightModelfv` | 4/2 | Tam | Yok | eklendi | Kısmen | 2/2 | AMBIENT, LOCAL_VIEWER; TWO_SIDE uyarı verir |
| `glMaterialf` | 4/4 | Tam | Yok | eklendi | Tam | 4/4 |  |
| `glMaterialfv` | 130/6 | Tam | Yok | eklendi | Kısmen | 6/6 | ön/arka yüz ayrı saklanır; ışıklandırmada yalnız ön yüz (iki yüzlü ışık yok) |
| `glColorMaterial` | 2/2 | Tam | Yok | eklendi | Tam | 2/2 |  |
| `glNormal3fv` | 20/8 | Tam | Yok | eklendi | Tam | 8/8 |  |
| `glShadeModel` | 31/31 | Tam | Var | değişmedi | Tam | 21/23 (+5 referanssız) |  |
| `glEnable` | 71/36 | Tam | Kısmen | genişletildi | Tam | 25/26 (+3 referanssız) | önce yalnız BLEND/DEPTH_TEST/LINE_STIPPLE; eklendi: LIGHTING, LIGHT0–7, COLOR_MATERIAL, NORMALIZE, CLIP_PLANE0–5, POLYGON_STIPPLE, CULL_FACE |
| `glDisable` | 27/23 | Tam | Kısmen | genişletildi | Tam | 15/16 (+2 referanssız) | glEnable ile aynı yetenekler |

## Display list

Testler: E2E `display list + kırpma…`; yerel `liste-kirpma-desen` örneği

| Fonksiyon | ZIP'te (çağrı/dosya) | Yerel | Tarayıcı — önce | Yapılan | Tarayıcı — şimdi | ZIP programları (uyumlu/karşılaştırılan) | Not |
|---|---|---|---|---|---|---|---|
| `glGenLists` | 1/1 | Tam | Yok | eklendi | Tam | 1/1 |  |
| `glNewList` | 7/7 | Tam | Yok | eklendi | Tam | 3/5 (+2 referanssız) |  |
| `glEndList` | 7/7 | Tam | Yok | eklendi | Tam | 3/5 (+2 referanssız) |  |
| `glCallList` | 7/7 | Tam | Yok | eklendi | Tam | 3/5 (+2 referanssız) |  |

## AUX (GLAUX)

Testler: E2E `GLAUX…`, `… + Sleep…`; yerel `glaux` örneği; ZIP'te 52 dosya

| Fonksiyon | ZIP'te (çağrı/dosya) | Yerel | Tarayıcı — önce | Yapılan | Tarayıcı — şimdi | ZIP programları (uyumlu/karşılaştırılan) | Not |
|---|---|---|---|---|---|---|---|
| `auxInitDisplayMode` | 52/52 | Katman | Var | değişmedi | Katman | 38/41 (+8 referanssız) |  |
| `auxInitPosition` | 52/52 | Katman | Var | değişmedi | Katman | 38/41 (+8 referanssız) |  |
| `auxInitWindow` | 52/52 | Katman | Var | düzeltildi | Katman | 38/41 (+8 referanssız) | yerelde olay işleme eklendi (çiz → Sleep programları görünmüyordu) |
| `auxReshapeFunc` | 5/5 | Katman | Var | değişmedi | Katman | 2/4 (+1 referanssız) |  |
| `auxMainLoop` | 12/12 | Katman | Var | düzeltildi | Katman | 2/4 (+5 referanssız) | yerelde boyut işlevi döngü başında çağrılır (GLAUX davranışı) |

## GLUT ve FreeGLUT

Testler: `glut.test.ts` (girdi, özel tuş, hareket, 300x300 varsayılan); E2E `klavye ve fare…`, `program pencere boyutu…`

| Fonksiyon | ZIP'te (çağrı/dosya) | Yerel | Tarayıcı — önce | Yapılan | Tarayıcı — şimdi | ZIP programları (uyumlu/karşılaştırılan) | Not |
|---|---|---|---|---|---|---|---|
| `glutInit` | 18/18 | Tam | Var | değişmedi | Tam | 17/17 (+1 referanssız) |  |
| `glutInitDisplayMode` | 18/18 | Tam | Var | değişmedi | No-op | 17/17 (+1 referanssız) | tarayıcıda no-op (bağlam sabit: RGBA + derinlik) |
| `glutInitWindowSize` | 16/16 | Tam | Var | düzeltildi | Tam | 15/15 (+1 referanssız) | sayfada en-boy korunarak, panel küçükse orantılı küçülerek gösterilir |
| `glutInitWindowPosition` | 11/11 | Tam | Var | değişmedi | No-op | 10/10 (+1 referanssız) | tarayıcıda no-op (sayfada pencere konumu yok) |
| `glutCreateWindow` | 18/18 | Tam | Var | düzeltildi | Tam | 17/17 (+1 referanssız) | boyut verilmediyse 300x300 (FreeGLUT varsayılanı) |
| `glutDisplayFunc` | 18/18 | Tam | Var | değişmedi | Tam | 17/17 (+1 referanssız) |  |
| `glutReshapeFunc` | 16/16 | Tam | Var | değişmedi | Tam | 15/15 (+1 referanssız) |  |
| `glutKeyboardFunc` | 16/16 | Tam | Var | düzeltildi | Tam | 15/15 (+1 referanssız) | Esc/Enter/Backspace/Tab/Delete artık ASCII ile iletilir |
| `glutSpecialFunc` | kullanılmıyor | Tam | Yok | eklendi | Tam | — | ok, F1–F12, PageUp/Down, Home/End, Insert |
| `glutMouseFunc` | 4/4 | Tam | Var | değişmedi | Tam | 4/4 |  |
| `glutMotionFunc` | kullanılmıyor | Tam | Yok | eklendi | Tam | — |  |
| `glutIdleFunc` | kullanılmıyor | Tam | Var | değişmedi | Tam | — |  |
| `glutTimerFunc` | kullanılmıyor | Tam | Var | değişmedi | Tam | — |  |
| `glutPostRedisplay` | 28/10 | Tam | Var | değişmedi | Tam | 9/9 (+1 referanssız) |  |
| `glutMainLoop` | 18/18 | Tam | Var | değişmedi | Tam | 17/17 (+1 referanssız) |  |
| `glutSwapBuffers` | 6/6 | Tam | Var | değişmedi | No-op | 5/5 (+1 referanssız) | tarayıcıda kare zaten gösterilir (no-op) |
| `glutSolidSphere` | 26/4 | Tam | Yok | eklendi | Tam | 4/4 | FreeGLUT 3.0 ile aynı üçgenleme |
| `glutSolidCube` | kullanılmıyor | Tam | Yok | eklendi | Tam | — | FreeGLUT 3.0 ile aynı |
| `glutSolidTorus` | 2/2 | Tam | Yok | eklendi | Tam | 2/2 | FreeGLUT 3.0 ile aynı üçgenleme |
| `glutWireCube` | 6/4 | Tam | Yok | eklendi | Tam | 4/4 | FreeGLUT 3.0 ile aynı |
| `glutWireSphere` | 5/3 | Tam | Yok | eklendi | Tam | 2/2 (+1 referanssız) | FreeGLUT 3.0 ile aynı |

## Başlıklar

| Başlık | Yerel | Tarayıcı | Not |
|---|---|---|---|
| `GL/gl.h` | Tam | Tam (ZIP'teki tüm gl* fonksiyonları) |  |
| `GL/glu.h` | Tam | Kısmen | gluOrtho2D, gluPerspective, gluLookAt; diğer GLU (quadric, tessellator, gluProject…) yok |
| `GL/glut.h / freeglut_std.h` | Tam (3.8.0 ⊇ 3.0.0) | Kısmen (29/162) | ayrıntı aşağıda |
| `GL/glaux.h` | Katman | Katman | resim yükleme, yazı, indeks renk yok — `MISSING-FEATURES.md` |
| `OpenGL/gl.h, OpenGL/glu.h` | Uygulanmaz | Uygulanmaz | yalnız macOS dalı; kaynaklarda yok |
| `GLES/gl.h, GLES2/gl2.h, EGL/egl.h` | Uygulanmaz | Uygulanmaz | FreeGLUT'un GLES derlemesi; kaynaklarda yok |
| `math.h` | Tam | Tam | wasi-libc |
| `windows.h` | Tam (gerçek) | Platforma özel (taklit) | yalnız türler/makrolar + `Sleep` |

## FreeGLUT 3.0.0'ın diğer API'si (ZIP kaynaklarında kullanılmayanlar dahil)

Yerel modda hepsi gerçek FreeGLUT 3.8.0 ile vardır. Tarayıcıda olanlar:

| Kategori | Tarayıcıda | Tarayıcıdaki fonksiyonlar |
|---|---|---|
| başlatma/döngü | 8/17 | `glutGet`, `glutInit`, `glutInitContextProfile`, `glutInitContextVersion`, `glutInitDisplayMode`, `glutLeaveMainLoop`, `glutMainLoop`, `glutSetOption` |
| pencere yönetimi | 5/27 | `glutCreateWindow`, `glutGetWindow`, `glutInitWindowPosition`, `glutInitWindowSize`, `glutReshapeFunc` |
| geri çağırma | 8/30 | `glutDisplayFunc`, `glutIdleFunc`, `glutKeyboardFunc`, `glutMotionFunc`, `glutMouseFunc`, `glutPassiveMotionFunc`, `glutSpecialFunc`, `glutTimerFunc` |
| 3B şekil | 6/28 | `glutSolidCube`, `glutSolidSphere`, `glutSolidTorus`, `glutWireCube`, `glutWireSphere`, `glutWireTorus` |
| menü | 0/17 | — |
| yazı (bitmap/stroke) | 0/12 | — |
| joystick | 0/2 | — |
| game mode | 0/4 | — |
| overlay | 0/7 | — |
| diğer | 2/18 | `glutPostRedisplay`, `glutSwapBuffers` |
