<p align="center">
  <img src="frontend/src/assets/logo.png" alt="OpenGL Web IDE logosu" height="88">
</p>

<h1 align="center">OpenGL Web IDE</h1>

<p align="center">
  <strong>Kur, ayarla, uğraş yok. Tarayıcını aç, OpenGL kodunu yaz, sonucu anında gör.</strong>
</p>

<p align="center">
  C/C++ ile bilgisayar grafiği öğrenmek için Türkçe, kurulumsuz bir geliştirme ortamı.<br>
  Kodun senin tarayıcında derlenir ve senin ekran kartında çalışır.
</p>

<p align="center">
  <a href="https://1ardatoptas.github.io/OpenGL-Web-IDE/"><img alt="Uygulamayı aç" src="https://img.shields.io/badge/%E2%96%B6%20Uygulamay%C4%B1%20a%C3%A7-taray%C4%B1c%C4%B1da%20%C3%A7al%C4%B1%C5%9F%C4%B1r-2ea44f?style=for-the-badge"></a>
</p>

<p align="center">
  <a href="https://github.com/1ArdaToptas/OpenGL-Web-IDE/actions/workflows/pages.yml"><img alt="Yayın" src="https://github.com/1ArdaToptas/OpenGL-Web-IDE/actions/workflows/pages.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="Lisans: MIT" src="https://img.shields.io/badge/lisans-MIT-blue.svg"></a>
  <img alt="C / C++" src="https://img.shields.io/badge/C%20%2F%20C%2B%2B-clang%2021-555">
  <img alt="WebAssembly + WebGL2" src="https://img.shields.io/badge/WebAssembly-WebGL2-654ff0">
</p>

<p align="center">
  <a href="https://github.com/1ArdaToptas/OpenGL-Web-IDE/actions/workflows/security.yml"><img alt="Güvenlik taraması iş akışının durumu" src="https://github.com/1ArdaToptas/OpenGL-Web-IDE/actions/workflows/security.yml/badge.svg?branch=main"></a>
  <a href="SECURITY.md"><img alt="Güvenlik politikası" src="https://img.shields.io/badge/g%C3%BCvenlik-politika-informational"></a>
  <a href="docs/SECURITY-AUDIT.md"><img alt="Son proje içi güvenlik denetimi: 6 Aralık 2026" src="https://img.shields.io/badge/proje%20i%C3%A7i%20denetim-2026--12--06-informational"></a>
  <a href="https://1ardatoptas.github.io/OpenGL-Web-IDE/"><img alt="Canlı site HTTPS ile sunulur" src="https://img.shields.io/badge/canl%C4%B1%20site-HTTPS-informational"></a>
</p>

<p align="center">
  🌐 <a href="https://1ardatoptas.github.io/OpenGL-Web-IDE/"><strong>Uygulamayı aç</strong></a> ·
  🚀 <a href="#-hızlı-başlangıç">Hızlı başlangıç</a> ·
  📚 <a href="#-desteklenen-kütüphaneler">Desteklenen komutlar</a> ·
  🔐 <a href="#-güvenlik">Güvenlik</a> ·
  🐞 <a href="https://github.com/1ArdaToptas/OpenGL-Web-IDE/issues">Hata bildir</a>
</p>

<p align="center">
  <img src="docs/images/ide-ekran.png" alt="OpenGL Web IDE: solda dosyalar, üstte Türkçe açıklamalı C kodu, altta ışıklandırılmış kırmızı küre, mavi simit ve tel kafes küpün çizildiği Görüntü paneli" width="900">
</p>

---

## 💡 Neden OpenGL Web IDE?

OpenGL dersine başlayan herkes aynı duvara çarpar: derleyici kurulumu, kütüphane yolları, bağlayıcı hataları… Daha ilk üçgen çizilmeden saatler gider. OpenGL Web IDE bu adımı ortadan kaldırır.

- ⚡ **Kurulum yok.** Linke tıkla, kodu yaz, **Çalıştır**'a bas. Derleyici (Clang, WebAssembly'ye derlenmiş) tarayıcının içinde çalışır; sunucuya kod gönderilmez.
- 🎯 **Gerçek C/C++, gerçek OpenGL kodu.** Ders kitabındaki `glBegin`/`glEnd`, `glutMainLoop`, shader'lı GLFW programları olduğu gibi derlenir. Tarayıcıdaki çıktı, aynı programın gerçek OpenGL ile çizdiği görüntüyle otomatik testlerde karşılaştırılır.
- 🇹🇷 **Hatalar Türkçe.** `undefined reference`, `expected ';'` gibi derleyici iletileri sade Türkçeye çevrilir, nasıl düzeltileceği yazılır ve hatalı satır editörde işaretlenir.
- 🎓 **Öğreterek öğretir.** Nokta-çizgiden ışığa, dokudan ekrana yazıya kadar Türkçe açıklamalı, tek tıkla açılan hazır örnekler.
- 📴 **İnternet olmadan da çalışır.** İlk derlemeden sonra her şey önbellekte; projeler tarayıcında saklanır.
- 💾 **Kodun kendiliğinden kaydedilir.** Yazmayı bırakınca kayıt yapılır, sayfayı yenileyince son projen açılır. Aynı projeyi iki sekmede açarsan yalnız biri düzenler. Tarayıcı verilerini silmek projeleri de siler.
- 📦 **Projeni yanında götür.** **⋯ → ZIP olarak indir** ile yedekle ya da ödev olarak teslim et, **ZIP'ten proje yükle** ile başka bilgisayarda aç. Kendi `.ppm` / `.bmp` doku resmini de projeye ekleyebilirsin.
- 🖥️ **İstersen yerel GPU'nla.** Windows'ta yerel modla aynı arayüzden gerçek MinGW-w64 + CMake derlemesi ve gerçek masaüstü OpenGL penceresi.

## 🚀 Hızlı başlangıç

1. 🌐 **[Uygulamayı aç](https://1ardatoptas.github.io/OpenGL-Web-IDE/)**; ilk açılıştaki kısa tanıtım turu arayüzü 6 adımda gösterir.
2. ➕ **Yeni proje**'ye tıkla, profili seç (**Legacy** ya da **Modern**) ve istersen listeden bir örnek seç.
3. ▶️ **Çalıştır**'a bas. Program alttaki **Görüntü** panelinde açılır; klavye ve fare programa gider.

⏱️ İlk derlemede derleyici bir kez indirilir (yaklaşık 27 MB, sıkıştırılmış); sonraki derlemeler birkaç saniye sürer.

🔺 **Örnek: ilk üçgenin**

```c
#include <GL/freeglut.h>

static void display(void)
{
    glClear(GL_COLOR_BUFFER_BIT);
    glBegin(GL_TRIANGLES);
        glColor3f(1, 0, 0); glVertex2f(-0.6f, -0.5f);
        glColor3f(0, 1, 0); glVertex2f( 0.6f, -0.5f);
        glColor3f(0, 0, 1); glVertex2f( 0.0f,  0.6f);
    glEnd();
    glutSwapBuffers();
}

int main(int argc, char **argv)
{
    glutInit(&argc, argv);
    glutInitDisplayMode(GLUT_DOUBLE | GLUT_RGB);
    glutInitWindowSize(640, 480);
    glutCreateWindow("Ilk ucgen");
    glutDisplayFunc(display);
    glutMainLoop();
    return 0;
}
```

## ✨ Özellikler

| | |
|---|---|
| ⚡ **Tarayıcıda derleme** | C/C++ kodu Clang 21 ile WebAssembly'ye derlenir, WebGL2 ile çizilir; hepsi bir Web Worker'da, arayüz donmaz |
| 🧭 **İki OpenGL profili** | Legacy (OpenGL 1.x + FreeGLUT + GLU + GLAUX) ve Modern (OpenGL 3.3 core + GLFW + GLAD) |
| 📝 **Monaco editör** | VS Code'un editörü: sözdizimi renklendirme, çoklu dosya, her `#include` satırında "bu kütüphane var mı" bilgisi |
| 🇹🇷 **Türkçe hata açıklamaları** | Derleyici iletisi sade Türkçeye çevrilir; Sorunlar panelinden ilgili satıra gidilir |
| 🖼️ **Görüntü paneli** | Program IDE içinde çalışır; **Ayrı pencerede aç** ile programın kendi pencere boyutunda ayrı bir pencereye alınır, tam ekran yapılabilir |
| 🎓 **Hazır örnekler** | 18 örnek: Ders 1–8, ışık ve malzeme, doku, ekrana yazı, display list, GLAUX, shader'lı küp … |
| 🔤 **Ekrana yazı ve doku** | `glutBitmapString`, `glutStrokeString` (gerçek FreeGLUT yazı tipleri), `glTexImage2D`, `glTexEnv`, PPM dosyasından doku |
| 🎨 **11 tema** | Standart, Sakura, Standart açık, Orman, Gökyüzü, Koyu yeşil, Endüstri, Lila, Yakut, Lagün, Windows 98 Klasik; okunabilirlik (WCAG AA) testle ölçülür |
| 📴 **Çevrimdışı** | Service worker önbelleği: bir kez açıldıktan sonra internetsiz açılır, derler, çalıştırır |
| 🛡️ **Güvenli sınırlar** | Sonsuz döngü ve sonsuz `printf` sekmeyi kilitlemez: çıktı ve bellek sınırlı, **Durdur** anında çalışır |

## 🧭 İki profil

Profil proje oluştururken seçilir; iki profilin komutları aynı projede karıştırılmaz (gerçek dünyada da ayrı context'lerdir).

| 🕹️ Legacy · FreeGLUT | 🎨 Modern · GLFW 3.3 |
|---|---|
| Sabit işlevli hat (fixed-function pipeline) | Shader tabanlı hat |
| `glBegin` / `glEnd`, `glVertex`, `glColor` | VAO, VBO, EBO, `glDrawArrays` / `glDrawElements` |
| Matris yığını, `gluPerspective`, `gluLookAt` | Vertex ve fragment shader (GLSL), uniform'lar |
| Işık, malzeme, display list, kırpma düzlemleri | Doku, mipmap, karışım, derinlik testi |
| Doku, bitmap ve vektör yazı, hazır 3B şekiller | `while` döngülü GLFW programları |
| FreeGLUT geri çağırmaları, eski GLAUX kitap örnekleri | GLAD 2 yükleyicisi |

## 🌐 Tarayıcı desteği

| Tarayıcı | Legacy | Modern | Not |
|---|---|---|---|
| 🟢 Chrome / Edge (güncel) | ✅ | ✅ | Modern profil WebAssembly JSPI kullanır (Chrome/Edge 137+) |
| 🦊 Firefox (güncel) | ✅ | ✅ | |
| 🧭 Safari | ❔ | ❔ | Gerçek Safari'de denenmedi; arayüz ve derleme testleri WebKit'te geçiyor |

🔧 Gerekenler: WebAssembly, WebGL2, OffscreenCanvas. Eksik bir özellik varsa uygulama açılışta neyin eksik olduğunu Türkçe söyler.

## 🖥️ Yerel mod (Windows, isteğe bağlı)

Tarayıcı modu çoğu iş için yeterli. Gerçek masaüstü OpenGL penceresi, yerel GPU ve FreeGLUT/GLFW'nin tamamı gerekiyorsa aynı arayüz yerel modda da çalışır.

📋 **Gereksinimler:** Windows 10/11 x64, OpenGL sürücüsü kurulu ekran kartı, Python 3.11+, Node.js 22.12+, MSYS2 UCRT64 (gcc, cmake, ninja, freeglut, glfw; kurulum betiği eksikleri söyler).

```powershell
powershell -ExecutionPolicy Bypass -File scripts\setup.ps1
```

```powershell
.\start.cmd
```

Servis yalnızca `127.0.0.1:8765` üzerinde açılır ve arayüzü tarayıcıda başlatır. Konsoldaki `…/#token=…` adresi oturuma özeldir. Projeler `%USERPROFILE%\OpenGLWebIDE\workspace` altında tutulur.

📡 Program masaüstünde kendi penceresinde açılır; **Görüntü** sekmesi onu WebRTC ile tarayıcıda da gösterir, tıklama ve tuşlar programa iletilir (`setup.ps1 -NoStream` ile atlanabilir).

> 🔒 **Güvenlik:** Yerel modda programlar düşük bütünlük seviyesinde, zaman/bellek/süreç sınırlarıyla ve Job Object içinde çalışır; servis token, `Origin` ve `Host` denetimi yapar. Yine de programlar dosyalarını okuyabilir ve ağa çıkabilir: **yalnızca güvendiğin kodu çalıştır.** Ayrıntı: [docs/SECURITY-REVIEW.md](docs/SECURITY-REVIEW.md).

## ⚙️ Nasıl çalışır?

```text
 Tarayıcı modu                                     Yerel mod
 ─────────────                                     ─────────
 Monaco editör ─► Clang 21 (WASM, Worker)          Monaco editör ─► FastAPI (127.0.0.1, token)
                     │  .wasm                                           │
                     ▼                                                  ▼
 Program Worker: WASI + GLUT/GLFW taklidi          Motor: MinGW-w64 GCC + CMake + Ninja
   │  OpenGL 1.x / 3.3 çağrıları                     │  Job Object, düşük bütünlük, sınırlar
   ▼                                                  ▼
 WebGL2 (OffscreenCanvas) ─► senin GPU'n           Gerçek OpenGL penceresi ─► WebRTC ─► tarayıcı
```

| Katman | Teknolojiler |
|---|---|
| 🧩 Arayüz | React 19, TypeScript, Vite, Tailwind CSS, Monaco Editor, xterm.js |
| ⚡ Tarayıcıda derleme | Clang/LLD 21 → WebAssembly (WASI), [YoWASP](https://yowasp.org/) |
| 🎮 Tarayıcıda çalışma | WebGL2, OffscreenCanvas, Web Worker, WebAssembly JSPI |
| 🐍 Yerel servis | Python, FastAPI, WebSocket |
| 🔨 Yerel derleme | MinGW-w64 GCC, CMake, Ninja, FreeGLUT 3.8, GLFW, GLAD 2 |
| 📡 Görüntü aktarımı | WebRTC (aiortc) |

```text
frontend/    React arayüzü, tarayıcı derleyicisi ve çalışma ortamı (WebGL2 üzerinde GL/GLUT/GLFW)
backend/     FastAPI servisi: güvenlik, çalışma alanı, iş kuyruğu, WebSocket olayları
engine/      Yerel derleme ve çalıştırma motoru, sandbox, görüntü akışı
templates/   Legacy ve Modern proje şablonları ve örnekler
tests/       pytest (backend + motor + her örneğin yerel derlenip çalıştırılması)
docs/        Gereksinimler, mimari, kararlar (ADR), görevler, test planı, güvenlik
scripts/     Kurulum betiği ve yardımcı araçlar
```

## 📚 Desteklenen kütüphaneler

Aşağıdaki her komut tarayıcı modunda derlenir ve çalışır. **Yerel modda** gerçek kütüphaneler kullanıldığından OpenGL, GLU ve FreeGLUT 3.8.0'ın tamamı vardır. Eksikler ve nedenleri: [docs/MISSING-FEATURES.md](docs/MISSING-FEATURES.md).

| Kütüphane | `#include` | Profil | Ne işe yarar |
|---|---|---|---|
| 🔺 OpenGL 1.x | `<GL/gl.h>` | Legacy | `glBegin`/`glEnd`, matris yığını, ışık, doku, display list |
| 🎥 GLU | `<GL/glu.h>` | Legacy | kamera, izdüşüm, mipmap |
| 🪟 FreeGLUT / GLUT | `<GL/freeglut.h>`, `<GL/glut.h>` | Legacy | pencere, klavye, fare, zamanlayıcı, hazır şekiller, ekrana yazı |
| 📕 GLAUX | `<GL/glaux.h>` | Legacy | eski ders kitabı örnekleri için uyumluluk katmanı |
| 🎨 GLAD | `<glad/gl.h>` | Modern | OpenGL 3.3 core: shader, VAO, VBO, EBO, doku |
| 🎮 GLFW | `<GLFW/glfw3.h>` | Modern | pencere ve girdi (`while` döngüsü) |
| 🪟 `windows.h` (en küçük hali) | `<windows.h>` | ikisi | yalnız türler ve `Sleep` |
| 🧰 C / C++ standart kütüphanesi | `<stdio.h>`, `<math.h>`, `<iostream>`, `<vector>` … | ikisi | `printf`, `fopen`, STL; C++ istisnaları (`throw`) yok |

<details>
<summary><strong>📋 Tüm komutların listesi (tıkla)</strong></summary>

### 🔺 OpenGL 1.x — `<GL/gl.h>` (140 komut)

- **Display list:** `glCallList`, `glDeleteLists`, `glEndList`, `glGenLists`, `glIsList`, `glNewList`
- **Çizim:** `glBegin`, `glEdgeFlag`, `glEdgeFlagv`, `glEnd`, `glRectd`, `glRectf`, `glRectfv`, `glRecti`, `glVertex2d`, `glVertex2dv`, `glVertex2f`, `glVertex2fv`, `glVertex2i`, `glVertex2iv`, `glVertex2s`, `glVertex3d`, `glVertex3dv`, `glVertex3f`, `glVertex3fv`, `glVertex3i`, `glVertex3iv`, `glVertex4f`
- **Renk ve gölgeleme:** `glClearColor`, `glColor3d`, `glColor3dv`, `glColor3f`, `glColor3fv`, `glColor3ub`, `glColor4d`, `glColor4f`, `glColor4fv`, `glColor4ub`, `glColorMaterial`, `glShadeModel`
- **Işık ve malzeme:** `glLightModelf`, `glLightModelfv`, `glLightModeli`, `glLightf`, `glLightfv`, `glLighti`, `glLightiv`, `glMaterialf`, `glMaterialfv`, `glMateriali`, `glMaterialiv`, `glNormal3d`, `glNormal3dv`, `glNormal3f`, `glNormal3fv`
- **Matris ve dönüşüm:** `glFrustum`, `glLoadIdentity`, `glLoadMatrixd`, `glLoadMatrixf`, `glMatrixMode`, `glMultMatrixd`, `glMultMatrixf`, `glOrtho`, `glPopMatrix`, `glPushMatrix`, `glRotated`, `glRotatef`, `glScaled`, `glScalef`, `glTranslated`, `glTranslatef`
- **Çizgi, nokta, çokgen:** `glCullFace`, `glFrontFace`, `glLineStipple`, `glLineWidth`, `glPointSize`, `glPolygonMode`, `glPolygonStipple`
- **Kırpma, derinlik, karışım, açma/kapama:** `glBlendFunc`, `glClearDepth`, `glClipPlane`, `glDepthFunc`, `glDisable`, `glEnable`
- **Ekran ve sorgu:** `glClear`, `glFinish`, `glFlush`, `glGetError`, `glGetIntegerv`, `glGetString`, `glReadBuffer`, `glReadPixels`, `glViewport`
- **Doku (texture):** `glBindTexture`, `glDeleteTextures`, `glGenTextures`, `glIsTexture`, `glTexCoord1d`, `glTexCoord1f`, `glTexCoord2d`, `glTexCoord2dv`, `glTexCoord2f`, `glTexCoord2fv`, `glTexCoord2i`, `glTexCoord2iv`, `glTexCoord2s`, `glTexCoord3d`, `glTexCoord3f`, `glTexCoord3fv`, `glTexCoord4d`, `glTexCoord4f`, `glTexCoord4fv`, `glTexEnvf`, `glTexEnvfv`, `glTexEnvi`, `glTexEnviv`, `glTexImage2D`, `glTexParameterf`, `glTexParameterfv`, `glTexParameteri`, `glTexParameteriv`, `glTexSubImage2D`
- **Raster konumu ve bitmap (ekrana yazı):** `glBitmap`, `glPixelStorei`, `glRasterPos2d`, `glRasterPos2dv`, `glRasterPos2f`, `glRasterPos2fv`, `glRasterPos2i`, `glRasterPos2iv`, `glRasterPos2s`, `glRasterPos3d`, `glRasterPos3dv`, `glRasterPos3f`, `glRasterPos3fv`, `glRasterPos3i`, `glRasterPos3iv`, `glRasterPos4d`, `glRasterPos4f`, `glRasterPos4i`

`glEnable`/`glDisable` ile açılabilenler: `GL_DEPTH_TEST`, `GL_BLEND`, `GL_CULL_FACE`, `GL_LIGHTING`, `GL_LIGHT0`–`GL_LIGHT7`, `GL_COLOR_MATERIAL`, `GL_NORMALIZE`, `GL_LINE_STIPPLE`, `GL_POLYGON_STIPPLE`, `GL_CLIP_PLANE0`–`GL_CLIP_PLANE5`, `GL_TEXTURE_2D`.

### 🎥 GLU — `<GL/glu.h>` (4 komut)

`gluBuild2DMipmaps`, `gluLookAt`, `gluOrtho2D`, `gluPerspective`

### 🪟 FreeGLUT / GLUT — `<GL/freeglut.h>`, `<GL/glut.h>` (41 komut)

- **Başlatma ve pencere:** `glutCreateWindow`, `glutGet`, `glutGetWindow`, `glutInit`, `glutInitContextProfile`, `glutInitContextVersion`, `glutInitDisplayMode`, `glutInitWindowPosition`, `glutInitWindowSize`, `glutSetOption`
- **Geri çağırmalar:** `glutDisplayFunc`, `glutIdleFunc`, `glutKeyboardFunc`, `glutMotionFunc`, `glutMouseFunc`, `glutPassiveMotionFunc`, `glutReshapeFunc`, `glutSpecialFunc`, `glutTimerFunc`
- **Döngü ve çizim:** `glutLeaveMainLoop`, `glutMainLoop`, `glutPostRedisplay`, `glutSwapBuffers`
- **Hazır 3B şekiller:** `glutSolidCube`, `glutSolidSphere`, `glutSolidTorus`, `glutWireCube`, `glutWireSphere`, `glutWireTorus`
- **Yazı (bitmap ve vektör):** `glutBitmapCharacter`, `glutBitmapHeight`, `glutBitmapLength`, `glutBitmapString`, `glutBitmapWidth`, `glutStrokeCharacter`, `glutStrokeHeight`, `glutStrokeLength`, `glutStrokeLengthf`, `glutStrokeString`, `glutStrokeWidth`, `glutStrokeWidthf`; yazı tipleri `GLUT_BITMAP_8_BY_13`, `GLUT_BITMAP_9_BY_15`, `GLUT_BITMAP_TIMES_ROMAN_10/24`, `GLUT_BITMAP_HELVETICA_10/12/18`, `GLUT_STROKE_ROMAN`, `GLUT_STROKE_MONO_ROMAN` (Türkçe ş, ğ, ı GLUT yazı tiplerinde yok)

Klavye: harf/rakam ve Esc (27), Enter (13), Backspace (8), Tab (9), Delete (127) `glutKeyboardFunc`'a; ok tuşları, F1–F12, PageUp/PageDown, Home/End, Insert `glutSpecialFunc`'a (`GLUT_KEY_*`) gelir. Pencere boyutu verilmezse 300x300 (FreeGLUT gibi).

### 📕 GLAUX — `<GL/glaux.h>` (30 komut)

`auxCloseWindow`, `auxExposeFunc`, `auxGetMouseLoc`, `auxIdleFunc`, `auxInitDisplayMode`, `auxInitPosition`, `auxInitWindowA`, `auxKeyFunc`, `auxMainLoop`, `auxMouseFunc`, `auxQuit`, `auxReshapeFunc`, `auxSolidBox`, `auxSolidCone`, `auxSolidCube`, `auxSolidCylinder`, `auxSolidOctahedron`, `auxSolidSphere`, `auxSolidTetrahedron`, `auxSolidTorus`, `auxSwapBuffers`, `auxWireBox`, `auxWireCone`, `auxWireCube`, `auxWireCylinder`, `auxWireOctahedron`, `auxWireSphere`, `auxWireTetrahedron`, `auxWireTorus`, `glViewport`

Programlar `main` içinde çizip `Sleep(ms)` ile bekleyebilir (eski GLAUX tarzı); çizim bu süre boyunca ekranda kalır.

### 🎨 Modern OpenGL — `<glad/gl.h>` (62 komut)

`glActiveTexture`, `glAttachShader`, `glBindBuffer`, `glBindTexture`, `glBindVertexArray`, `glBlendFunc`, `glBufferData`, `glBufferSubData`, `glClear`, `glClearColor`, `glCompileShader`, `glCreateProgram`, `glCreateShader`, `glCullFace`, `glDeleteBuffers`, `glDeleteProgram`, `glDeleteShader`, `glDeleteTextures`, `glDeleteVertexArrays`, `glDepthFunc`, `glDisable`, `glDisableVertexAttribArray`, `glDrawArrays`, `glDrawElements`, `glEnable`, `glEnableVertexAttribArray`, `glFinish`, `glFlush`, `glFrontFace`, `glGenBuffers`, `glGenTextures`, `glGenVertexArrays`, `glGenerateMipmap`, `glGetAttribLocation`, `glGetError`, `glGetIntegerv`, `glGetProgramInfoLog`, `glGetProgramiv`, `glGetShaderInfoLog`, `glGetShaderiv`, `glGetString`, `glGetUniformLocation`, `glLineWidth`, `glLinkProgram`, `glReadBuffer`, `glReadPixels`, `glShaderSource`, `glTexImage2D`, `glTexParameteri`, `glUniform1f`, `glUniform1i`, `glUniform2f`, `glUniform3f`, `glUniform3fv`, `glUniform4f`, `glUniform4fv`, `glUniformMatrix3fv`, `glUniformMatrix4fv`, `glUseProgram`, `glVertexAttribPointer`, `glViewport`, `gladLoadGL`

### 🎮 GLFW — `<GLFW/glfw3.h>` (24 komut)

`glfwCreateWindow`, `glfwDestroyWindow`, `glfwGetCursorPos`, `glfwGetFramebufferSize`, `glfwGetKey`, `glfwGetMouseButton`, `glfwGetProcAddress`, `glfwGetTime`, `glfwGetWindowSize`, `glfwInit`, `glfwMakeContextCurrent`, `glfwPollEvents`, `glfwSetCursorPosCallback`, `glfwSetErrorCallback`, `glfwSetFramebufferSizeCallback`, `glfwSetKeyCallback`, `glfwSetMouseButtonCallback`, `glfwSetWindowShouldClose`, `glfwSetWindowTitle`, `glfwSwapBuffers`, `glfwSwapInterval`, `glfwTerminate`, `glfwWindowHint`, `glfwWindowShouldClose`

Modern profilin `while` döngüsü tarayıcının JSPI özelliğini kullanır (güncel Chrome, Edge, Firefox).

</details>

## 📦 Kendi kopyanı yayınla

Tarayıcı modu statik bir sitedir; GitHub Pages'te ücretsiz yayınlanır.

1. 🍴 Bu depoyu fork'la (veya herkese açık yeni bir depoya push et).
2. ⚙️ **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. 🚀 `main`'e her push'ta [`.github/workflows/pages.yml`](.github/workflows/pages.yml) birim ve tarayıcı testlerini, güvenlik kapısını çalıştırır; hepsi geçerse yayınlar: `https://<kullanıcı-adı>.github.io/<depo-adı>/`

## 🛠️ Geliştirme

```powershell
cd frontend; npm install; npm run dev
```

| Komut | Ne yapar |
|---|---|
| 🧪 `npm test` | birim testleri (Vitest) |
| 🌐 `npm run e2e:web` | tarayıcı modu uçtan uca testleri (Playwright, Edge); `e2e:web:all` + Firefox, WebKit |
| 🖥️ `npm run e2e` | yerel mod uçtan uca testleri |
| 🐍 `.venv\Scripts\python -m pytest -q` | backend, motor ve her örneğin yerel derlenip çalıştırılması |

Mimari, kararlar (ADR) ve test planı [docs/](docs/) klasöründe; ayrıntılı komutlar [CLAUDE.md](CLAUDE.md)'de.

## 🔐 Güvenlik

### Güvenlik yaklaşımı

İki çalışma biçiminin güvenlik sınırı farklıdır:

- 🌐 **Tarayıcı Modu:** Sunucu yoktur. Kod senin sekmende, tarayıcının WebAssembly ve Worker yalıtımı içinde derlenip çalışır; projeler yalnız tarayıcında saklanır.
- 🖥️ **Yerel Mod:** Programlar bilgisayarında gerçek süreç olarak çalışır. Servis dışarıya kapalıdır, süreçler sınırlıdır; ama bu **tam bir sanal alan değildir**. Program dosyalarını okuyabilir ve ağa çıkabilir: yalnız güvendiğin kodu çalıştır.

### Uygulanan güvenlik kontrolleri

| Kontrol | 🌐 Tarayıcı | 🖥️ Yerel |
|---|---|---|
| Oturum belirteci (token) | gerekmez, sunucu yok | API ve WebSocket'te zorunlu |
| `Origin` ve `Host` doğrulaması | gerekmez | izin listesi |
| Ağ erişimi | – | servis yalnız `127.0.0.1` dinler |
| Dosya yolu doğrulaması | gerekmez, diske erişmez | çalışma alanı dışı ve sembolik bağlar reddedilir |
| Komut enjeksiyonu | komut çalıştırmaz | argüman listesi, `shell=False`, izinli ayarlar |
| Bellek / çıktı sınırı | 1 GiB / 1 MB | 1 GiB / 1 MB, en çok 4 süreç |
| Zaman aşımı ve durdurma | 300 sn; Worker sonlandırılır | 300 sn; süreç ağacı kapatılır |
| İçerik Güvenlik Politikası (CSP) | `<meta>` ile | yanıt başlığıyla |

Bağımlılıklar (`npm audit`, `pip-audit`), Python kodu (Bandit) ve Git geçmişindeki gizli anahtarlar (Gitleaks) her push'ta, PR'da ve haftada bir [otomatik taranır](https://github.com/1ArdaToptas/OpenGL-Web-IDE/actions/workflows/security.yml). Sonuç, sayfanın başındaki **Security** rozetinde görünür.

### Güvenlik denetimleri

Denetimler proje içinde yapıldı; bağımsız bir kuruluşun onayı veya sertifikası değildir.

- 📋 [Güvenlik denetimi](docs/SECURITY-AUDIT.md) (6 Aralık 2026): bulgular ve düzeltmeler
- 🧭 [Güvenlik gözden geçirmesi](docs/SECURITY-REVIEW.md) (15 Kasım 2026): tehdit modeli
- 🧪 [Test sonuçları](docs/TEST-RESULTS.md) (6 Aralık 2026)

### Bilinen riskler

Henüz giderilmemiş riskler var ve açıkça listeleniyor: [docs/REMAINING-RISKS.md](docs/REMAINING-RISKS.md). Yerel moddaki dosya okuma ve ağ erişimi gibi önceden kabul edilenler [gözden geçirmede](docs/SECURITY-REVIEW.md#kabul-edilen--açık-riskler).

### Güvenlik bildirimi

Güvenlik açığı bulduysan ayrıntıları **herkese açık Issues'ta paylaşma**. Özel bildirim adımları: [SECURITY.md](SECURITY.md).

## 🤝 Katkıda bulun

Hata bildirimleri, örnek önerileri ve katkılar memnuniyetle karşılanır.

- 🔐 Güvenlik açıkları için Issues yerine [SECURITY.md](SECURITY.md)'deki yolu izle.
- 🐞 Hata bildirirken kodu ve hangi tarayıcıyı kullandığını yaz; mümkünse hatayı tekrar üreten en kısa programı ekle.
- 🧭 Legacy ve Modern profilleri ayrı tut; aynı projede karıştırma.
- 🧪 Yeni özellik veya düzeltmeyle birlikte testini de ekle.

💬 [**Hata bildir / öneri gönder →**](https://github.com/1ArdaToptas/OpenGL-Web-IDE/issues)

## 📄 Lisans

⚖️ [MIT](LICENSE) © 2026 Arda Toptaş. Canlı sitede dağıtılan üçüncü taraf yazılımların (LLVM/Clang derleyicisi, wasi-libc, React, Monaco, xterm.js, FreeGLUT yazı tipi verisi …) lisansları derlemede `LICENSES.txt` olarak üretilir; uygulamada araç çubuğundaki **©** düğmesiyle açılır. Yerel modun şablonundaki GLAD lisansı: [`templates/modern-glfw/third_party/glad/README.md`](templates/modern-glfw/third_party/glad/README.md).

<sub>OpenGL® ve oval logo, Hewlett Packard Enterprise'ın ABD'de ve/veya diğer ülkelerde markası veya tescilli markasıdır; WebGL, Khronos Group Inc.'in markasıdır. Bu proje Hewlett Packard Enterprise veya Khronos Group ile bağlantılı değildir ve onlarca onaylanmamıştır. Uygulamanın logosu özgündür, resmî OpenGL logosu değildir.</sub>

<p align="center"><sub>❤️ Grafik programlamayı öğrenen ve öğretenler için yapıldı. ⭐ Beğendiysen depoya yıldız ver!</sub></p>
