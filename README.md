<p align="center">
  <img src="frontend/src/assets/logo.png" alt="OpenGL Web IDE logosu" height="96">
</p>

# OpenGL Web IDE

Tarayıcıda C/C++ OpenGL kodu yazıp **kendi bilgisayarınızda** (MinGW-w64 + CMake, yerel GPU) derleyip çalıştıran yerel IDE.
Legacy (FreeGLUT, `glBegin/glEnd`) ve Modern (GLFW + GLAD, OpenGL 3.3 core, shader) profilleri ayrı şablonlarla desteklenir.

## İki mod

- **Tarayıcı modu (kurulumsuz):** `frontend` derlenip (`npm run build`) herhangi bir statik sunucudan yayınlanır. Ziyaretçi hiçbir şey kurmaz; C kodu tarayıcıda clang ile WebAssembly'ye derlenir ve kendi GPU'sunda WebGL2 ile çalışır, projeler tarayıcısında saklanır. İki profil de desteklenir (legacy: FreeGLUT/glBegin; modern: GLFW + shader). Modern profil WebAssembly JSPI ister (Chrome/Edge 137+). İlk açılışta derleyici (~19 MB sıkıştırılmış) bir kez indirilir.
- **Yerel mod:** Aşağıdaki kurulumla; MinGW + gerçek masaüstü OpenGL penceresi, iki profil.

## Gereksinimler (yerel mod)

- Windows 10/11 x64, OpenGL sürücüsü kurulu GPU
- Python 3.11+, Node.js 22.12+
- MSYS2 UCRT64 araçları (gcc, cmake, ninja, freeglut, glfw) — kurulum betiği eksikse talimat verir

## Kurulum ve başlatma

```powershell
powershell -ExecutionPolicy Bypass -File scripts\setup.ps1
.\start.cmd
```

`.\start.cmd` (PowerShell `.\` öneki ister; cmd.exe'de `start.cmd` yeterli) servisi yalnızca `127.0.0.1:8765` üzerinde başlatır ve arayüzü tarayıcıda açar. Konsoldaki `…/#token=…` adresi oturuma özeldir; servis yeniden başlatılınca yeni adres kullanılmalıdır. Projeler `%USERPROFILE%\OpenGLWebIDE\workspace` altında tutulur.

## Tarayıcıda görüntü

Program masaüstünde kendi penceresinde açılır. Alt paneldeki **Görüntü** sekmesi, çalışan programı WebRTC ile tarayıcıda da gösterir; videoya tıklama ve (video odaktayken) tuşlar programa iletilir. Bu özellik kurulum betiğiyle varsayılan kurulur (`setup.ps1 -NoStream` ile atlanır).

## Güvenlik notu

Çalıştırılan programlar düşük bütünlük seviyesinde ve kaynak sınırlarıyla çalışır, ancak ağa erişebilir ve dosyalarınızı okuyabilir. Güvenmediğiniz kodu çalıştırmayın. Ayrıntı: [docs/SECURITY-REVIEW.md](docs/SECURITY-REVIEW.md).

## Yayın (tarayıcı modu, GitHub Pages)

Canlı: **https://1ardatoptas.github.io/OpenGL-Web-IDE/**

Site statiktir; ziyaretçinin bir şey kurması gerekmez. İlk derlemede derleyici ~27 MB (sıkıştırılmış) indirilir — durum çubuğunda ilerleme görünür. Bir kez açılıp derleme yapıldıktan sonra site **internet olmadan da** açılır, derler ve çalıştırır (service worker önbelleği).

Tarayıcı desteği: **Chrome / Edge** ve **Firefox** (iki profil, tüm testler). Gerekenler: WebAssembly, WebGL2, OffscreenCanvas; Modern (GLFW) profil ayrıca WebAssembly JSPI. Eksik özellik varsa site açılışta hangisinin eksik olduğunu söyler. Safari: Playwright'ın Windows WebKit'inde OffscreenCanvas olmadığı için çizim denenemedi (gerçek Safari 17+'da var); arayüz, derleme ve uyarı testleri WebKit'te geçiyor.

1. GitHub'da **herkese açık** boş bir repo oluştur (README eklemeden).
2. Repo → Settings → Pages → *Build and deployment* → Source: **GitHub Actions**.
3. Bu klasörü o repoya push et; `.github/workflows/pages.yml` test eder, derler ve yayınlar.
4. Adres: `https://<kullanıcı-adı>.github.io/<repo-adı>/` (Actions sekmesinde "Pages" iş akışı yeşil olunca).

## Desteklenen kütüphaneler ve komutlar

Bu liste tarayıcı modunun (canlı site) başlık dosyalarından otomatik üretildi; burada olan her komut derlenir ve çalışır. **Yerel modda** (MinGW) gerçek kütüphaneler kullanıldığı için OpenGL, GLU ve FreeGLUT 3.8.0'ın tamamı vardır. Eksikler ve nedenleri: [`docs/MISSING-FEATURES.md`](docs/MISSING-FEATURES.md); ayrıntılı destek tablosu: [`docs/PROJECT-SUPPORT-MATRIX.md`](docs/PROJECT-SUPPORT-MATRIX.md).

| Kütüphane | `#include` | Profil | Not |
|---|---|---|---|
| OpenGL 1.x (eski tarz) | `<GL/gl.h>` | Legacy | glBegin/glEnd, matris yığını, ışık, display list |
| GLU | `<GL/glu.h>` | Legacy | kamera ve izdüşüm yardımcıları |
| FreeGLUT / GLUT | `<GL/freeglut.h>`, `<GL/glut.h>` | Legacy | pencere, klavye, fare, zamanlayıcı, hazır şekiller, ekrana yazı |
| GLAUX (eski Microsoft) | `<GL/glaux.h>` | Legacy | GLUT üzerinden uyumluluk katmanı; eski ders kitabı örnekleri |
| GLAD (modern OpenGL) | `<glad/gl.h>` | Modern | OpenGL 3.3 core: shader, VAO, VBO, EBO, doku |
| GLFW | `<GLFW/glfw3.h>` | Modern | pencere ve girdi (while döngüsü) |
| `windows.h` (en küçük hali) | `<windows.h>` | ikisi | yalnız türler ve `Sleep`; Windows komutları yok |
| C standart kütüphanesi | `<stdio.h>`, `<stdlib.h>`, `<math.h>`, `<string.h>`, `<time.h>` … | ikisi | `printf`, `fopen` (shader dosyaları), `exit` … |
| C++ standart kütüphanesi | `<iostream>`, `<vector>`, `<string>`, `<cmath>`, `<algorithm>` … | ikisi | istisnalar (`throw`) yok |

Legacy ve Modern profil ayrıdır: proje oluştururken seçilir, ikisinin komutları aynı projede karıştırılmaz.

### OpenGL 1.x — `<GL/gl.h>` (111 komut)

- **Display list:** `glCallList`, `glDeleteLists`, `glEndList`, `glGenLists`, `glIsList`, `glNewList`
- **Çizim:** `glBegin`, `glEdgeFlag`, `glEdgeFlagv`, `glEnd`, `glRectd`, `glRectf`, `glRectfv`, `glRecti`, `glVertex2d`, `glVertex2dv`, `glVertex2f`, `glVertex2fv`, `glVertex2i`, `glVertex2iv`, `glVertex2s`, `glVertex3d`, `glVertex3dv`, `glVertex3f`, `glVertex3fv`, `glVertex3i`, `glVertex3iv`, `glVertex4f`
- **Renk ve gölgeleme:** `glClearColor`, `glColor3d`, `glColor3dv`, `glColor3f`, `glColor3fv`, `glColor3ub`, `glColor4d`, `glColor4f`, `glColor4fv`, `glColor4ub`, `glColorMaterial`, `glShadeModel`
- **Işık ve malzeme:** `glLightModelf`, `glLightModelfv`, `glLightModeli`, `glLightf`, `glLightfv`, `glLighti`, `glLightiv`, `glMaterialf`, `glMaterialfv`, `glMateriali`, `glMaterialiv`, `glNormal3d`, `glNormal3dv`, `glNormal3f`, `glNormal3fv`
- **Matris ve dönüşüm:** `glFrustum`, `glLoadIdentity`, `glLoadMatrixd`, `glLoadMatrixf`, `glMatrixMode`, `glMultMatrixd`, `glMultMatrixf`, `glOrtho`, `glPopMatrix`, `glPushMatrix`, `glRotated`, `glRotatef`, `glScaled`, `glScalef`, `glTranslated`, `glTranslatef`
- **Çizgi, nokta, çokgen:** `glCullFace`, `glFrontFace`, `glLineStipple`, `glLineWidth`, `glPointSize`, `glPolygonMode`, `glPolygonStipple`
- **Kırpma, derinlik, karışım, açma/kapama:** `glBlendFunc`, `glClearDepth`, `glClipPlane`, `glDepthFunc`, `glDisable`, `glEnable`
- **Ekran ve sorgu:** `glClear`, `glFinish`, `glFlush`, `glGetError`, `glGetIntegerv`, `glGetString`, `glReadBuffer`, `glReadPixels`, `glViewport`
- **Raster konumu ve bitmap (ekrana yazı):** `glBitmap`, `glPixelStorei`, `glRasterPos2d`, `glRasterPos2dv`, `glRasterPos2f`, `glRasterPos2fv`, `glRasterPos2i`, `glRasterPos2iv`, `glRasterPos2s`, `glRasterPos3d`, `glRasterPos3dv`, `glRasterPos3f`, `glRasterPos3fv`, `glRasterPos3i`, `glRasterPos3iv`, `glRasterPos4d`, `glRasterPos4f`, `glRasterPos4i`

`glEnable`/`glDisable` ile açılabilenler: `GL_DEPTH_TEST`, `GL_BLEND`, `GL_CULL_FACE`, `GL_LIGHTING`, `GL_LIGHT0`–`GL_LIGHT7`, `GL_COLOR_MATERIAL`, `GL_NORMALIZE`, `GL_LINE_STIPPLE`, `GL_POLYGON_STIPPLE`, `GL_CLIP_PLANE0`–`GL_CLIP_PLANE5`.

### GLU — `<GL/glu.h>` (3 komut)

`gluLookAt`, `gluOrtho2D`, `gluPerspective`

### FreeGLUT / GLUT — `<GL/freeglut.h>`, `<GL/glut.h>` (41 komut)

- **Başlatma ve pencere:** `glutCreateWindow`, `glutGet`, `glutGetWindow`, `glutInit`, `glutInitContextProfile`, `glutInitContextVersion`, `glutInitDisplayMode`, `glutInitWindowPosition`, `glutInitWindowSize`, `glutSetOption`
- **Geri çağırmalar:** `glutDisplayFunc`, `glutIdleFunc`, `glutKeyboardFunc`, `glutMotionFunc`, `glutMouseFunc`, `glutPassiveMotionFunc`, `glutReshapeFunc`, `glutSpecialFunc`, `glutTimerFunc`
- **Döngü ve çizim:** `glutLeaveMainLoop`, `glutMainLoop`, `glutPostRedisplay`, `glutSwapBuffers`
- **Hazır 3B şekiller:** `glutSolidCube`, `glutSolidSphere`, `glutSolidTorus`, `glutWireCube`, `glutWireSphere`, `glutWireTorus`
- **Yazı (bitmap ve vektör):** `glutBitmapCharacter`, `glutBitmapHeight`, `glutBitmapLength`, `glutBitmapString`, `glutBitmapWidth`, `glutStrokeCharacter`, `glutStrokeHeight`, `glutStrokeLength`, `glutStrokeLengthf`, `glutStrokeString`, `glutStrokeWidth`, `glutStrokeWidthf`; yazı tipleri `GLUT_BITMAP_8_BY_13`, `GLUT_BITMAP_9_BY_15`, `GLUT_BITMAP_TIMES_ROMAN_10/24`, `GLUT_BITMAP_HELVETICA_10/12/18`, `GLUT_STROKE_ROMAN`, `GLUT_STROKE_MONO_ROMAN` (Türkçe ş, ğ, ı GLUT yazı tiplerinde yok)

Klavye: harf/rakam ve Esc (27), Enter (13), Backspace (8), Tab (9), Delete (127) `glutKeyboardFunc`'a; ok tuşları, F1–F12, PageUp/PageDown, Home/End, Insert `glutSpecialFunc`'a (`GLUT_KEY_*`) gelir. Pencere boyutu verilmezse 300x300 (FreeGLUT gibi).

### GLAUX — `<GL/glaux.h>` (30 komut)

`auxCloseWindow`, `auxExposeFunc`, `auxGetMouseLoc`, `auxIdleFunc`, `auxInitDisplayMode`, `auxInitPosition`, `auxInitWindowA`, `auxKeyFunc`, `auxMainLoop`, `auxMouseFunc`, `auxQuit`, `auxReshapeFunc`, `auxSolidBox`, `auxSolidCone`, `auxSolidCube`, `auxSolidCylinder`, `auxSolidOctahedron`, `auxSolidSphere`, `auxSolidTetrahedron`, `auxSolidTorus`, `auxSwapBuffers`, `auxWireBox`, `auxWireCone`, `auxWireCube`, `auxWireCylinder`, `auxWireOctahedron`, `auxWireSphere`, `auxWireTetrahedron`, `auxWireTorus`, `glViewport`

Programlar `main` içinde çizip `Sleep(ms)` ile bekleyebilir (eski GLAUX tarzı); çizim bu süre boyunca ekranda kalır.

### Modern OpenGL — `<glad/gl.h>` (62 komut)

`glActiveTexture`, `glAttachShader`, `glBindBuffer`, `glBindTexture`, `glBindVertexArray`, `glBlendFunc`, `glBufferData`, `glBufferSubData`, `glClear`, `glClearColor`, `glCompileShader`, `glCreateProgram`, `glCreateShader`, `glCullFace`, `glDeleteBuffers`, `glDeleteProgram`, `glDeleteShader`, `glDeleteTextures`, `glDeleteVertexArrays`, `glDepthFunc`, `glDisable`, `glDisableVertexAttribArray`, `glDrawArrays`, `glDrawElements`, `glEnable`, `glEnableVertexAttribArray`, `glFinish`, `glFlush`, `glFrontFace`, `glGenBuffers`, `glGenTextures`, `glGenVertexArrays`, `glGenerateMipmap`, `glGetAttribLocation`, `glGetError`, `glGetIntegerv`, `glGetProgramInfoLog`, `glGetProgramiv`, `glGetShaderInfoLog`, `glGetShaderiv`, `glGetString`, `glGetUniformLocation`, `glLineWidth`, `glLinkProgram`, `glReadBuffer`, `glReadPixels`, `glShaderSource`, `glTexImage2D`, `glTexParameteri`, `glUniform1f`, `glUniform1i`, `glUniform2f`, `glUniform3f`, `glUniform3fv`, `glUniform4f`, `glUniform4fv`, `glUniformMatrix3fv`, `glUniformMatrix4fv`, `glUseProgram`, `glVertexAttribPointer`, `glViewport`, `gladLoadGL`

### GLFW — `<GLFW/glfw3.h>` (24 komut)

`glfwCreateWindow`, `glfwDestroyWindow`, `glfwGetCursorPos`, `glfwGetFramebufferSize`, `glfwGetKey`, `glfwGetMouseButton`, `glfwGetProcAddress`, `glfwGetTime`, `glfwGetWindowSize`, `glfwInit`, `glfwMakeContextCurrent`, `glfwPollEvents`, `glfwSetCursorPosCallback`, `glfwSetErrorCallback`, `glfwSetFramebufferSizeCallback`, `glfwSetKeyCallback`, `glfwSetMouseButtonCallback`, `glfwSetWindowShouldClose`, `glfwSetWindowTitle`, `glfwSwapBuffers`, `glfwSwapInterval`, `glfwTerminate`, `glfwWindowHint`, `glfwWindowShouldClose`

Modern profilin `while` döngüsü tarayıcının JSPI özelliğini kullanır (güncel Chrome, Edge, Firefox).

## Editör özellikleri

- **Hatalar herkesin anlayacağı Türkçeyle:** derleyici iletisi sade bir açıklamaya çevrilir, nasıl düzeltileceği parantez içinde yazılır; özgün ileti fareyle üzerine gelince görünür.
- **Hatalı satır belirgin:** Sorunlar'da "Satır N" etiketi; editörde satır vurgusu, kırmızı satır numarası ve satır sonunda "N. satırda hata" notu.
- **Kütüphane var mı:** her `#include` satırının sonunda kütüphanenin IDE'de olup olmadığı (✓ var, ✗ yok + ne yapılacağı) yazar.
- **GLAUX:** eski ders kitabı örneklerindeki `GL/glaux.h` iki modda da çalışır (GLUT üzerinden; ayrıntı `templates/legacy-freeglut/include/GL/glaux.h`).
- **Temalar (8):** araç çubuğundaki renk kutucuklu düğmeden Standart (koyu), Sakura (toz pembe), Standart açık, Orman, Gökyüzü, Koyu yeşil, Endüstri, Lila. Paneller, editör, terminal ve kaydırma çubukları birlikte değişir; yazılan kod kaybolmaz; seçim bu tarayıcıda hatırlanır. Renkler tek dosyada (`frontend/src/features/theme/palettes.ts`) ve okunabilirlik (WCAG AA) testle ölçülür.
- **Tanıtım turu:** ilk girişte 5 adımlık kısa tur (yeni proje, projeler ve örnekler, çalıştır, çıktı ve hatalar, arayüz). İleri/Geri/Geç; araç çubuğundaki **?** ile yeniden açılır.
- **Ders örnekleri:** Yeni proje penceresinin Örnek listesinde "Ders 1–8" (nokta/çizgiden klavye-fare-animasyona), kodları Türkçe açıklamalı.

## Geliştirme

Mimari, kararlar, görevler ve test planı: [docs/](docs/). Test komutları: [CLAUDE.md](CLAUDE.md).

## Lisans

[MIT](LICENSE) © 2026 Arda Toptaş. Canlı sitede dağıtılan üçüncü taraf yazılımların (LLVM/Clang derleyicisi, wasi-libc, React, Monaco, xterm.js, FreeGLUT yazı tipi verisi …) lisansları derlemede `LICENSES.txt` olarak üretilir; uygulamada araç çubuğundaki **©** düğmesiyle açılır. Yerel modun şablonundaki GLAD lisansı: [`templates/modern-glfw/third_party/glad/README.md`](templates/modern-glfw/third_party/glad/README.md).

OpenGL® ve oval logo, Hewlett Packard Enterprise'ın ABD'de ve/veya diğer ülkelerde markası veya tescilli markasıdır; WebGL, Khronos Group Inc.'in markasıdır. Bu proje Hewlett Packard Enterprise veya Khronos Group ile bağlantılı değildir ve onlarca onaylanmamıştır. Uygulamanın logosu özgündür, resmî OpenGL logosu değildir.
