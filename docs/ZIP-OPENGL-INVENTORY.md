# ZIP OpenGL envanteri (`Kodlar-20261202T082023Z-1-001.zip`)

Kaynak: kullanıcının verdiği ders arşivi, 2026-12-02 tarihinde salt okunur olarak çıkarıldı (çalıştırılabilir dosyalar çalıştırılmadı). Tarama: yorumlar çıkarıldıktan sonra `#include` satırları ve `gl*/glu*/glut*/aux*(` çağrıları; sayılar bu taramadan gelir.

## Arşivin içeriği

| Tür | Adet | Not |
|---|---|---|
| Kod içeren kaynak | 85 | 16 `.cpp`, 1 `.c`, 68 kod içeren `.txt` (ders/sınav cevapları); bunlardan **70'i tam program** (`main` var), kalanı parça |
| FreeGLUT 3.0.0 MSVC paketi | 1 | `freeglut_std.h`, `freeglut_ext.h`, `glut.h`, `freeglut.lib`, 32/64 bit `freeglut.dll` |
| `freeglut-3.8.0.tar` | 1 | kaynak arşivi; açılmadı (kullanılmıyor) |
| OBJ/MTL modeller | 7 + 7 | yalnız derlenmiş eğitim programlarının veri klasöründe (`Set1/openglsim/opengl/data`) |
| PPM dokular | 5 | aynı klasör |
| Derlenmiş `.exe` / `.dll` | 24 / 3 | **çalıştırılmadı**; kaynakları arşivde yok (ör. `shapes.exe`, `texture.exe`, `lightmaterial.exe`) |

> OBJ/MTL/PPM dosyalarını okuyan **hiçbir kaynak kod yok** (`fopen`, `glTexImage*`, `aux*ImageLoad` taraması boş). Bunları yalnız kaynağı verilmemiş `.exe`'ler kullanıyor.

## Başlık dosyaları

| Başlık | Kaynaklarda `#include` | Nereden geliyor |
|---|---|---|
| `GL/gl.h` | 52 dosya | OpenGL 1.x |
| `GL/glu.h` | 4 dosya | GLU |
| `GL/glut.h` | 18 dosya | GLUT (FreeGLUT'un uyumluluk başlığı) |
| `freeglut_std.h` | 0 dosya | yalnız FreeGLUT paketinde; `glut.h` bunu ekler |
| `GL/glaux.h` | 52 dosya | Microsoft GLAUX (artık dağıtılmıyor) |
| `OpenGL/gl.h` | 0 dosya | `freeglut_std.h` içinde yalnız macOS dalı |
| `OpenGL/glu.h` | 0 dosya | `freeglut_std.h` içinde yalnız macOS dalı |
| `GLES/gl.h` | 0 dosya | `freeglut_std.h` içinde yalnız `FREEGLUT_GLES` dalı |
| `GLES2/gl2.h` | 0 dosya | aynı dal |
| `EGL/egl.h` | 0 dosya | aynı dal |
| `math.h` | 26 dosya | C standart kütüphanesi |
| `windows.h` | 0 dosya | `freeglut_std.h` Windows'ta ekler; kaynaklarda doğrudan yok, ama `Sleep()` ondan gelir |
| `stdlib.h` | 16 dosya | C standart kütüphanesi (`exit`) |

## Kaynaklarda kullanılan fonksiyonlar (görev listesindeki gruplar)

Çağrı = toplam çağrı sayısı; Dosya = kaç kaynak dosyada geçtiği. `—` = görev listesinde var ama **hiçbir kaynakta kullanılmıyor**.

### Temel çizim ve renk

| Fonksiyon | Çağrı | Dosya |
|---|---|---|
| `glBegin` | 122 | 66 |
| `glEnd` | 122 | 66 |
| `glVertex2f` | 279 | 53 |
| `glVertex2fv` | 12 | 3 |
| `glVertex3f` | 3 | 1 |
| `glVertex3fv` | 38 | 10 |
| `glColor3f` | 130 | 63 |
| `glColor4fv` | 6 | 2 |
| `glRectf` | 12 | 4 |
| `glPointSize` | 6 | 5 |
| `glLineWidth` | 30 | 20 |
| `glFlush` | 77 | 74 |
| `glClear` | 65 | 65 |
| `glClearColor` | 62 | 62 |
| `glViewport` | 23 | 23 |

### Dönüşüm ve matris

| Fonksiyon | Çağrı | Dosya |
|---|---|---|
| `glMatrixMode` | 109 | 70 |
| `glLoadIdentity` | 123 | 69 |
| `glTranslatef` | 102 | 41 |
| `glTranslated` | 2 | 2 |
| `glRotatef` | 42 | 31 |
| `glRotated` | 2 | 2 |
| `glScalef` | 40 | 22 |
| `glPushMatrix` | 57 | 22 |
| `glPopMatrix` | 50 | 19 |

### Projeksiyon ve kamera

| Fonksiyon | Çağrı | Dosya |
|---|---|---|
| `glOrtho` | 59 | 49 |
| `gluOrtho2D` | 4 | 2 |
| `gluPerspective` | 11 | 11 |
| `gluLookAt` | 8 | 8 |

### Çizgi, poligon ve kırpma

| Fonksiyon | Çağrı | Dosya |
|---|---|---|
| `glLineStipple` | 49 | 21 |
| `glPolygonMode` | 7 | 6 |
| `glPolygonStipple` | 8 | 4 |
| `glEdgeFlag` | 6 | 2 |
| `glClipPlane` | 2 | 1 |

### Işıklandırma ve malzeme

| Fonksiyon | Çağrı | Dosya |
|---|---|---|
| `glLightfv` | 22 | 10 |
| `glLightModelfv` | 4 | 2 |
| `glMaterialf` | 4 | 4 |
| `glMaterialfv` | 130 | 6 |
| `glColorMaterial` | 2 | 2 |
| `glNormal3fv` | 20 | 8 |
| `glShadeModel` | 31 | 31 |
| `glEnable` | 71 | 36 |
| `glDisable` | 27 | 23 |

### Display list

| Fonksiyon | Çağrı | Dosya |
|---|---|---|
| `glGenLists` | 1 | 1 |
| `glNewList` | 7 | 7 |
| `glEndList` | 7 | 7 |
| `glCallList` | 7 | 7 |

### AUX (GLAUX)

| Fonksiyon | Çağrı | Dosya |
|---|---|---|
| `auxInitDisplayMode` | 52 | 52 |
| `auxInitPosition` | 52 | 52 |
| `auxInitWindow` | 52 | 52 |
| `auxReshapeFunc` | 5 | 5 |
| `auxMainLoop` | 12 | 12 |

### GLUT / FreeGLUT

| Fonksiyon | Çağrı | Dosya |
|---|---|---|
| `glutInit` | 18 | 18 |
| `glutInitDisplayMode` | 18 | 18 |
| `glutInitWindowSize` | 16 | 16 |
| `glutInitWindowPosition` | 11 | 11 |
| `glutCreateWindow` | 18 | 18 |
| `glutDisplayFunc` | 18 | 18 |
| `glutReshapeFunc` | 16 | 16 |
| `glutKeyboardFunc` | 16 | 16 |
| `glutSpecialFunc` | — | — |
| `glutMouseFunc` | 4 | 4 |
| `glutMotionFunc` | — | — |
| `glutIdleFunc` | — | — |
| `glutTimerFunc` | — | — |
| `glutPostRedisplay` | 28 | 10 |
| `glutMainLoop` | 18 | 18 |
| `glutSwapBuffers` | 6 | 6 |
| `glutSolidSphere` | 26 | 4 |
| `glutSolidCube` | — | — |
| `glutSolidTorus` | 2 | 2 |
| `glutWireCube` | 6 | 4 |
| `glutWireSphere` | 5 | 3 |

### Listede olmayan ama kaynaklarda kullanılanlar

| Fonksiyon | Çağrı | Dosya |
|---|---|---|

Ayrıca 19 tam program Windows'un `Sleep(ms)` fonksiyonunu kullanır (GLAUX tarzı: `main`'de çiz → `glFlush` → `Sleep` → çık).

### Kaynaklarda kullanılan sabitler

`AUX_RGBA` `AUX_SINGLE` `GLUT_DEPTH` `GLUT_DOUBLE` `GLUT_DOWN` `GLUT_LEFT_BUTTON` `GLUT_MIDDLE_BUTTON` `GLUT_RGB` `GLUT_RIGHT_BUTTON` `GLUT_SINGLE` `GL_AMBIENT` `GL_BACK` `GL_CLIP_PLANE0` `GL_CLIP_PLANE1` `GL_COLOR_BUFFER_BIT` `GL_COLOR_MATERIAL` `GL_COMPILE` `GL_DEPTH_BUFFER_BIT` `GL_DEPTH_TEST` `GL_DIFFUSE` `GL_EMISSION` `GL_FALSE` `GL_FLAT` `GL_FRONT` `GL_FRONT_AND_BACK` `GL_LIGHT0` `GL_LIGHTING` `GL_LIGHT_MODEL_AMBIENT` `GL_LIGHT_MODEL_LOCAL_VIEWER` `GL_LINE` `GL_LINES` `GL_LINE_LOOP` `GL_LINE_STIPPLE` `GL_LINE_STRIP` `GL_MODELVIEW` `GL_POINTS` `GL_POLYGON` `GL_POLYGON_STIPPLE` `GL_POSITION` `GL_PROJECTION` `GL_QUADS` `GL_SHININESS` `GL_SMOOTH` `GL_SPECULAR` `GL_TRIANGLES` `GL_TRUE`

## FreeGLUT 3.0.0 başlıklarında bildirilen API (kaynakta kullanılmayanlar dahil)

`freeglut_std.h` + `freeglut_ext.h` içinde **162** fonksiyon bildirilmiş. Kaynaklarda kullanılanlar **kalın**. Kategoriler ada göre otomatik ayrıldı.

- **başlatma/döngü** (17): `glutDeviceGet`, `glutExit`, `glutExtensionSupported`, `glutGet`, `glutGetProcAddress`, **`glutInit`**, `glutInitContextFlags`, `glutInitContextProfile`, `glutInitContextVersion`, **`glutInitDisplayMode`**, `glutInitDisplayString`, `glutLayerGet`, `glutLeaveMainLoop`, **`glutMainLoop`**, `glutMainLoopEvent`, `glutSetOption`, `glutVideoResizeGet`
- **pencere yönetimi** (27): `glutCreateSubWindow`, **`glutCreateWindow`**, `glutDestroyWindow`, `glutFullScreen`, `glutFullScreenToggle`, `glutGetWindow`, `glutGetWindowData`, `glutHideWindow`, `glutIconifyWindow`, **`glutInitWindowPosition`**, **`glutInitWindowSize`**, `glutLeaveFullScreen`, `glutPopWindow`, `glutPositionFunc`, `glutPositionWindow`, `glutPostWindowRedisplay`, `glutPushWindow`, **`glutReshapeFunc`**, `glutReshapeWindow`, `glutSetCursor`, `glutSetIconTitle`, `glutSetWindow`, `glutSetWindowData`, `glutSetWindowTitle`, `glutShowWindow`, `glutWarpPointer`, `glutWindowStatusFunc`
- **geri çağırma** (30): `glutAppStatusFunc`, `glutButtonBoxFunc`, `glutCloseFunc`, `glutDialsFunc`, **`glutDisplayFunc`**, `glutEntryFunc`, `glutIdleFunc`, `glutInitContextFunc`, `glutInitErrorFunc`, `glutInitWarningFunc`, **`glutKeyboardFunc`**, `glutKeyboardUpFunc`, `glutMotionFunc`, **`glutMouseFunc`**, `glutMouseWheelFunc`, `glutMultiButtonFunc`, `glutMultiEntryFunc`, `glutMultiMotionFunc`, `glutMultiPassiveFunc`, `glutPassiveMotionFunc`, `glutSpaceballButtonFunc`, `glutSpaceballMotionFunc`, `glutSpaceballRotateFunc`, `glutSpecialFunc`, `glutSpecialUpFunc`, `glutTabletButtonFunc`, `glutTabletMotionFunc`, `glutTimerFunc`, `glutVisibilityFunc`, `glutWMCloseFunc`
- **3B şekil** (28): `glutSolidCone`, `glutSolidCube`, `glutSolidCylinder`, `glutSolidDodecahedron`, `glutSolidIcosahedron`, `glutSolidOctahedron`, `glutSolidRhombicDodecahedron`, `glutSolidSierpinskiSponge`, **`glutSolidSphere`**, `glutSolidTeacup`, `glutSolidTeapot`, `glutSolidTeaspoon`, `glutSolidTetrahedron`, **`glutSolidTorus`**, `glutWireCone`, **`glutWireCube`**, `glutWireCylinder`, `glutWireDodecahedron`, `glutWireIcosahedron`, `glutWireOctahedron`, `glutWireRhombicDodecahedron`, `glutWireSierpinskiSponge`, **`glutWireSphere`**, `glutWireTeacup`, `glutWireTeapot`, `glutWireTeaspoon`, `glutWireTetrahedron`, `glutWireTorus`
- **menü** (17): `glutAddMenuEntry`, `glutAddSubMenu`, `glutAttachMenu`, `glutChangeToMenuEntry`, `glutChangeToSubMenu`, `glutCreateMenu`, `glutDestroyMenu`, `glutDetachMenu`, `glutGetMenu`, `glutGetMenuData`, `glutMenuDestroyFunc`, `glutMenuStateFunc`, `glutMenuStatusFunc`, `glutRemoveMenuItem`, `glutSetMenu`, `glutSetMenuData`, `glutSetMenuFont`
- **yazı (bitmap/stroke)** (12): `glutBitmapCharacter`, `glutBitmapHeight`, `glutBitmapLength`, `glutBitmapString`, `glutBitmapWidth`, `glutStrokeCharacter`, `glutStrokeHeight`, `glutStrokeLength`, `glutStrokeLengthf`, `glutStrokeString`, `glutStrokeWidth`, `glutStrokeWidthf`
- **joystick** (2): `glutForceJoystickFunc`, `glutJoystickFunc`
- **game mode** (4): `glutEnterGameMode`, `glutGameModeGet`, `glutGameModeString`, `glutLeaveGameMode`
- **overlay** (7): `glutEstablishOverlay`, `glutHideOverlay`, `glutOverlayDisplayFunc`, `glutPostOverlayRedisplay`, `glutPostWindowOverlayRedisplay`, `glutRemoveOverlay`, `glutShowOverlay`
- **diğer** (18): `glutCopyColormap`, `glutGetColor`, `glutGetModeValues`, `glutGetModifiers`, `glutIgnoreKeyRepeat`, **`glutPostRedisplay`**, `glutReportErrors`, `glutSetColor`, `glutSetKeyRepeat`, `glutSetVertexAttribCoord3`, `glutSetVertexAttribNormal`, `glutSetVertexAttribTexCoord2`, `glutSetupVideoResizing`, `glutStopVideoResizing`, **`glutSwapBuffers`**, `glutUseLayer`, `glutVideoPan`, `glutVideoResize`
