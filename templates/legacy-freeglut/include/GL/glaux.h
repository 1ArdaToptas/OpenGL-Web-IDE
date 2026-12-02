/* OpenGL Web IDE: GLAUX uyumluluk katmanı (Legacy profil).
 *
 * GLAUX, Microsoft'un 1990'lardan kalma, artık dağıtılmayan yardımcı kütüphanesidir (eski ders kitabı
 * örneklerinde geçer). Bu dosya aynı adları ve sabitleri GLUT üzerinden sağlar; yerel modda (MinGW) ve
 * tarayıcı modunda aynı dosya kullanılır. Tek başlık dosyasıdır: tüm fonksiyonlar static inline.
 *
 * Desteklenenler: pencere (auxInitDisplayMode/Position/Window, auxMainLoop, auxSwapBuffers, auxQuit),
 * geri çağırmalar (auxReshapeFunc, auxExposeFunc, auxIdleFunc, auxKeyFunc, auxMouseFunc), auxGetMouseLoc,
 * şekiller: küre, küp, kutu, simit (torus), silindir, koni, dörtyüzlü, sekizyüzlü (tel ve dolu).
 * Ok tuşları ve fare sürükleme (AUX_MOUSELOC) iki modda da. Yalnız yerel modda: çaydanlık, yirmiyüzlü, onikiyüzlü.
 * Yok: resim yükleme (auxRGBImageLoad, auxDIBImageLoad), yazı (auxDrawStr), renk paleti (indeks kipi). */
#ifndef OGLIDE_GLAUX_H
#define OGLIDE_GLAUX_H

#include <GL/freeglut.h> /* glut.h + FreeGLUT eklentileri (glutLeaveMainLoop) */
#include <math.h>
#include <stdlib.h>

#ifdef __cplusplus
extern "C" {
#endif

#ifndef CALLBACK
#define CALLBACK
#endif
#ifndef APIENTRY
#define APIENTRY
#endif

/* ---- Sabitler (Microsoft glaux.h ile aynı değerler) ---- */
#define AUX_RGB 0
#define AUX_RGBA AUX_RGB
#define AUX_INDEX 1
#define AUX_SINGLE 0
#define AUX_DOUBLE 2
#define AUX_DIRECT 0
#define AUX_INDIRECT 4
#define AUX_ACCUM 8
#define AUX_ALPHA 16
#define AUX_DEPTH24 32
#define AUX_STENCIL 64
#define AUX_AUX 128
#define AUX_DEPTH16 256
#define AUX_FIXED_332_PAL 512
#define AUX_DEPTH AUX_DEPTH16

#define AUX_WIND_IS_RGB(x) (((x) & AUX_INDEX) == 0)
#define AUX_WIND_IS_INDEX(x) (((x) & AUX_INDEX) != 0)
#define AUX_WIND_IS_SINGLE(x) (((x) & AUX_DOUBLE) == 0)
#define AUX_WIND_IS_DOUBLE(x) (((x) & AUX_DOUBLE) != 0)
#define AUX_WIND_HAS_DEPTH(x) (((x) & (AUX_DEPTH24 | AUX_DEPTH16)) != 0)

typedef struct _AUX_EVENTREC {
    GLint event;
    GLint data[4];
} AUX_EVENTREC;

#define AUX_EXPOSE 1
#define AUX_CONFIG 2
#define AUX_DRAW 4
#define AUX_KEYEVENT 8
#define AUX_MOUSEDOWN 16
#define AUX_MOUSEUP 32
#define AUX_MOUSELOC 64
#define AUX_WINDOWX 0
#define AUX_WINDOWY 1
#define AUX_MOUSEX 0
#define AUX_MOUSEY 1
#define AUX_MOUSESTATUS 3
#define AUX_KEY 0
#define AUX_KEYSTATUS 1
#define AUX_LEFTBUTTON 1
#define AUX_RIGHTBUTTON 2
#define AUX_MIDDLEBUTTON 4
#define AUX_SHIFT 1
#define AUX_CONTROL 2

#define AUX_RETURN 0x0D
#define AUX_ESCAPE 0x1B
#define AUX_SPACE 0x20
#define AUX_LEFT 0x25
#define AUX_UP 0x26
#define AUX_RIGHT 0x27
#define AUX_DOWN 0x28
#define AUX_A 'A'
#define AUX_B 'B'
#define AUX_C 'C'
#define AUX_D 'D'
#define AUX_E 'E'
#define AUX_F 'F'
#define AUX_G 'G'
#define AUX_H 'H'
#define AUX_I 'I'
#define AUX_J 'J'
#define AUX_K 'K'
#define AUX_L 'L'
#define AUX_M 'M'
#define AUX_N 'N'
#define AUX_O 'O'
#define AUX_P 'P'
#define AUX_Q 'Q'
#define AUX_R 'R'
#define AUX_S 'S'
#define AUX_T 'T'
#define AUX_U 'U'
#define AUX_V 'V'
#define AUX_W 'W'
#define AUX_X 'X'
#define AUX_Y 'Y'
#define AUX_Z 'Z'
#define AUX_a 'a'
#define AUX_b 'b'
#define AUX_c 'c'
#define AUX_d 'd'
#define AUX_e 'e'
#define AUX_f 'f'
#define AUX_g 'g'
#define AUX_h 'h'
#define AUX_i 'i'
#define AUX_j 'j'
#define AUX_k 'k'
#define AUX_l 'l'
#define AUX_m 'm'
#define AUX_n 'n'
#define AUX_o 'o'
#define AUX_p 'p'
#define AUX_q 'q'
#define AUX_r 'r'
#define AUX_s 's'
#define AUX_t 't'
#define AUX_u 'u'
#define AUX_v 'v'
#define AUX_w 'w'
#define AUX_x 'x'
#define AUX_y 'y'
#define AUX_z 'z'
#define AUX_0 '0'
#define AUX_1 '1'
#define AUX_2 '2'
#define AUX_3 '3'
#define AUX_4 '4'
#define AUX_5 '5'
#define AUX_6 '6'
#define AUX_7 '7'
#define AUX_8 '8'
#define AUX_9 '9'

typedef void (CALLBACK *AUXMAINPROC)(void);
typedef void (CALLBACK *AUXEXPOSEPROC)(int, int);
typedef void (CALLBACK *AUXRESHAPEPROC)(GLsizei, GLsizei);
typedef void (CALLBACK *AUXIDLEPROC)(void);
typedef void (CALLBACK *AUXKEYPROC)(void);
typedef void (CALLBACK *AUXMOUSEPROC)(AUX_EVENTREC *);

/* ---- İç durum (başlık dosyasında uyarısız tutmak için fonksiyon içi static) ---- */
struct oglide_aux_state {
    unsigned int mode;
    int x, y, w, h;
    int inited;
    int mouse_x, mouse_y;
    AUXMAINPROC display;
    AUXRESHAPEPROC reshape;
    AUXEXPOSEPROC expose;
    AUXIDLEPROC idle;
    AUXKEYPROC keys[256];
    AUXMOUSEPROC mouse[3][3]; /* [sol, orta, sağ][aşağı, yukarı, hareket] */
};

static inline struct oglide_aux_state *oglide_aux(void)
{
    static struct oglide_aux_state s = {0, 0, 0, 300, 300, 0, 0, 0, 0, 0, 0, 0, {0}, {{0}}};
    return &s;
}

/* Normaller (ışıklandırma için) iki modda da verilir */
#define OGLIDE_AUX_NORMAL(x, y, z) glNormal3f((GLfloat)(x), (GLfloat)(y), (GLfloat)(z))

/* ---- Pencere ---- */
static inline void auxInitDisplayMode(GLenum mode) { oglide_aux()->mode = mode; }

static inline void auxInitPosition(int x, int y, int width, int height)
{
    struct oglide_aux_state *s = oglide_aux();
    s->x = x;
    s->y = y;
    s->w = width;
    s->h = height;
}

static inline void oglide_aux_noop_display(void) {}

#if !defined(__wasm__)
/* Yerel mod: pencere olaylarını işle (FreeGLUT eklentisi). GLAUX programları çoğu zaman mesaj döngüsü olmadan
 * main'de çizip Sleep ile bekler; olay işlenmezse pencere hiç görünmez (Windows 10/11, DWM). */
static inline void oglide_aux_pump(void)
{
    int k;
    for (k = 0; k < 8; k++) glutMainLoopEvent();
}
#endif

static inline GLenum auxInitWindowA(const char *title)
{
    struct oglide_aux_state *s = oglide_aux();
    unsigned int glut = 0;
    if (!s->inited) {
        int argc = 1;
        char name[] = "program";
        char *argv[] = {name, NULL};
        glutInit(&argc, argv);
        s->inited = 1;
    }
    glut |= AUX_WIND_IS_DOUBLE(s->mode) ? GLUT_DOUBLE : GLUT_SINGLE;
    glut |= GLUT_RGB;
    if (AUX_WIND_HAS_DEPTH(s->mode)) glut |= GLUT_DEPTH;
    glutInitDisplayMode(glut);
    glutInitWindowPosition(s->x, s->y);
    glutInitWindowSize(s->w, s->h);
    glutCreateWindow(title ? title : "GLAUX");
    /* GLAUX'ta çizim main'de de olabilir: boş bir çizim geri çağırması (FreeGLUT, yeniden boyamada geri çağırma
     * yoksa programı durdurur; auxMainLoop kendi çizimini kaydeder). */
    glutDisplayFunc(oglide_aux_noop_display);
#if !defined(__wasm__)
    oglide_aux_pump(); /* pencere ekranda görünsün, sonra çizilsin */
#endif
    return GL_TRUE;
}
#define auxInitWindow auxInitWindowA

static inline void auxSwapBuffers(void) { glutSwapBuffers(); }
static inline void auxQuit(void) { exit(0); }
static inline void auxCloseWindow(void) { glutLeaveMainLoop(); }

/* ---- Geri çağırmalar ---- */
static inline void oglide_aux_display(void)
{
    if (oglide_aux()->display) oglide_aux()->display();
}

static inline void oglide_aux_reshape(int w, int h)
{
    struct oglide_aux_state *s = oglide_aux();
    s->w = w;
    s->h = h;
    if (s->reshape) s->reshape((GLsizei)w, (GLsizei)h);
    else if (s->expose) s->expose(w, h);
    else glViewport(0, 0, w, h);
}

static inline void oglide_aux_idle(void)
{
    if (oglide_aux()->idle) oglide_aux()->idle();
}

static inline void oglide_aux_keyboard(unsigned char key, int x, int y)
{
    AUXKEYPROC fn = oglide_aux()->keys[key];
    (void)x;
    (void)y;
    if (fn) fn();
    else if (key == AUX_ESCAPE) exit(0); /* GLAUX'ta Esc varsayılan olarak programı kapatır */
}

static inline int oglide_aux_button(int glut_button)
{
    return glut_button == GLUT_LEFT_BUTTON ? 0 : glut_button == GLUT_MIDDLE_BUTTON ? 1 : 2;
}

static inline void oglide_aux_call_mouse(int button, int kind, int x, int y)
{
    struct oglide_aux_state *s = oglide_aux();
    AUXMOUSEPROC fn = s->mouse[button][kind];
    s->mouse_x = x;
    s->mouse_y = y;
    if (fn) {
        static const GLint events[3] = {AUX_MOUSEDOWN, AUX_MOUSEUP, AUX_MOUSELOC};
        static const GLint bits[3] = {AUX_LEFTBUTTON, AUX_MIDDLEBUTTON, AUX_RIGHTBUTTON};
        AUX_EVENTREC e;
        e.event = events[kind];
        e.data[AUX_MOUSEX] = x;
        e.data[AUX_MOUSEY] = y;
        e.data[2] = 0;
        e.data[AUX_MOUSESTATUS] = bits[button];
        fn(&e);
    }
}

static inline void oglide_aux_mouse(int button, int state, int x, int y)
{
    oglide_aux_call_mouse(oglide_aux_button(button), state == GLUT_DOWN ? 0 : 1, x, y);
}

static inline void oglide_aux_special(int key, int x, int y)
{
    int k = key == GLUT_KEY_LEFT ? AUX_LEFT : key == GLUT_KEY_UP ? AUX_UP
          : key == GLUT_KEY_RIGHT ? AUX_RIGHT : key == GLUT_KEY_DOWN ? AUX_DOWN : -1;
    (void)x;
    (void)y;
    if (k >= 0 && oglide_aux()->keys[k]) oglide_aux()->keys[k]();
}

static inline void oglide_aux_motion(int x, int y)
{
    int b;
    for (b = 0; b < 3; b++) oglide_aux_call_mouse(b, 2, x, y);
}

static inline void auxMainLoop(AUXMAINPROC display)
{
    struct oglide_aux_state *s = oglide_aux();
    s->display = display;
    glutDisplayFunc(oglide_aux_display);
    glutReshapeFunc(oglide_aux_reshape);
    glutKeyboardFunc(oglide_aux_keyboard);
    glutMouseFunc(oglide_aux_mouse);
    glutSpecialFunc(oglide_aux_special);
    glutMotionFunc(oglide_aux_motion);
    if (s->idle) glutIdleFunc(oglide_aux_idle);
    /* GLAUX, döngüye girerken boyut işlevini kendisi çağırır. Pencerenin ilk boyut olayı auxInitWindow içinde
     * işlenmiş olabilir (auxReshapeFunc'tan önce): çağırmazsak izdüşüm hiç kurulmaz. */
    oglide_aux_reshape(glutGet(GLUT_WINDOW_WIDTH), glutGet(GLUT_WINDOW_HEIGHT));
    glutMainLoop();
}

static inline void auxReshapeFunc(AUXRESHAPEPROC fn) { oglide_aux()->reshape = fn; }
static inline void auxExposeFunc(AUXEXPOSEPROC fn) { oglide_aux()->expose = fn; }

static inline void auxIdleFunc(AUXIDLEPROC fn)
{
    oglide_aux()->idle = fn;
    if (oglide_aux()->inited) glutIdleFunc(fn ? oglide_aux_idle : NULL); /* döngü sırasında değiştirildiyse */
}

static inline void auxKeyFunc(int key, AUXKEYPROC fn)
{
    if (key >= 0 && key < 256) oglide_aux()->keys[key] = fn;
}

static inline void auxMouseFunc(int button, int mode, AUXMOUSEPROC fn)
{
    int b = button == AUX_LEFTBUTTON ? 0 : button == AUX_MIDDLEBUTTON ? 1 : 2;
    int k = mode == AUX_MOUSEDOWN ? 0 : mode == AUX_MOUSEUP ? 1 : 2;
    oglide_aux()->mouse[b][k] = fn;
}

static inline void auxGetMouseLoc(int *x, int *y)
{
    if (x) *x = oglide_aux()->mouse_x;
    if (y) *y = oglide_aux()->mouse_y;
}

/* ---- Şekiller (glBegin/glEnd ile; iki modda aynı çizim) ---- */
#define OGLIDE_AUX_PI 3.14159265358979323846

static inline void oglide_aux_sphere(GLdouble r, int solid)
{
    const int slices = 16, stacks = 16;
    int i, j;
    for (i = 0; i < stacks; i++) {
        double a0 = OGLIDE_AUX_PI * (-0.5 + (double)i / stacks), a1 = OGLIDE_AUX_PI * (-0.5 + (double)(i + 1) / stacks);
        glBegin(solid ? GL_QUAD_STRIP : GL_LINE_LOOP);
        for (j = 0; j <= slices; j++) {
            double b = 2 * OGLIDE_AUX_PI * (double)j / slices;
            double x0 = cos(b) * cos(a0), y0 = sin(b) * cos(a0), z0 = sin(a0);
            OGLIDE_AUX_NORMAL(x0, y0, z0);
            glVertex3f((GLfloat)(r * x0), (GLfloat)(r * y0), (GLfloat)(r * z0));
            if (solid) {
                double x1 = cos(b) * cos(a1), y1 = sin(b) * cos(a1), z1 = sin(a1);
                OGLIDE_AUX_NORMAL(x1, y1, z1);
                glVertex3f((GLfloat)(r * x1), (GLfloat)(r * y1), (GLfloat)(r * z1));
            }
        }
        glEnd();
    }
    if (!solid) { /* boylamlar */
        for (j = 0; j < slices; j++) {
            double b = 2 * OGLIDE_AUX_PI * (double)j / slices;
            glBegin(GL_LINE_STRIP);
            for (i = 0; i <= stacks; i++) {
                double a = OGLIDE_AUX_PI * (-0.5 + (double)i / stacks);
                glVertex3f((GLfloat)(r * cos(b) * cos(a)), (GLfloat)(r * sin(b) * cos(a)), (GLfloat)(r * sin(a)));
            }
            glEnd();
        }
    }
}
static inline void auxWireSphere(GLdouble radius) { oglide_aux_sphere(radius, 0); }
static inline void auxSolidSphere(GLdouble radius) { oglide_aux_sphere(radius, 1); }

static inline void oglide_aux_box(GLdouble w, GLdouble h, GLdouble d, int solid)
{
    static const GLfloat n[6][3] = {{-1, 0, 0}, {0, 1, 0}, {1, 0, 0}, {0, -1, 0}, {0, 0, 1}, {0, 0, -1}};
    static const int f[6][4] = {{0, 1, 2, 3}, {3, 2, 6, 7}, {7, 6, 5, 4}, {4, 5, 1, 0}, {5, 6, 2, 1}, {7, 4, 0, 3}};
    GLfloat v[8][3];
    int i, k;
    v[0][0] = v[1][0] = v[2][0] = v[3][0] = (GLfloat)(-w / 2);
    v[4][0] = v[5][0] = v[6][0] = v[7][0] = (GLfloat)(w / 2);
    v[0][1] = v[1][1] = v[4][1] = v[5][1] = (GLfloat)(-h / 2);
    v[2][1] = v[3][1] = v[6][1] = v[7][1] = (GLfloat)(h / 2);
    v[0][2] = v[3][2] = v[4][2] = v[7][2] = (GLfloat)(-d / 2);
    v[1][2] = v[2][2] = v[5][2] = v[6][2] = (GLfloat)(d / 2);
    for (i = 0; i < 6; i++) {
        glBegin(solid ? GL_QUADS : GL_LINE_LOOP);
        OGLIDE_AUX_NORMAL(n[i][0], n[i][1], n[i][2]);
        for (k = 0; k < 4; k++) glVertex3f(v[f[i][k]][0], v[f[i][k]][1], v[f[i][k]][2]);
        glEnd();
    }
}
static inline void auxWireCube(GLdouble size) { oglide_aux_box(size, size, size, 0); }
static inline void auxSolidCube(GLdouble size) { oglide_aux_box(size, size, size, 1); }
static inline void auxWireBox(GLdouble w, GLdouble h, GLdouble d) { oglide_aux_box(w, h, d, 0); }
static inline void auxSolidBox(GLdouble w, GLdouble h, GLdouble d) { oglide_aux_box(w, h, d, 1); }

static inline void oglide_aux_torus(GLdouble inner, GLdouble outer, int solid)
{
    const int sides = 12, rings = 24;
    int i, j, k;
    for (i = 0; i < rings; i++) {
        glBegin(solid ? GL_QUAD_STRIP : GL_LINE_STRIP);
        for (j = 0; j <= sides; j++) {
            for (k = 1; k >= 0; k--) {
                double s = 2 * OGLIDE_AUX_PI * (double)((i + k) % rings) / rings;
                double t = 2 * OGLIDE_AUX_PI * (double)(j % sides) / sides;
                OGLIDE_AUX_NORMAL(cos(s) * cos(t), sin(s) * cos(t), sin(t));
                glVertex3f((GLfloat)((outer + inner * cos(t)) * cos(s)), (GLfloat)((outer + inner * cos(t)) * sin(s)),
                           (GLfloat)(inner * sin(t)));
                if (!solid) break;
            }
        }
        glEnd();
    }
}
static inline void auxWireTorus(GLdouble innerRadius, GLdouble outerRadius) { oglide_aux_torus(innerRadius, outerRadius, 0); }
static inline void auxSolidTorus(GLdouble innerRadius, GLdouble outerRadius) { oglide_aux_torus(innerRadius, outerRadius, 1); }

/* Silindir ve koni: taban z = 0'da, z ekseni boyunca yükselir (GLUT'un koni yönü) */
static inline void oglide_aux_cone(GLdouble base, GLdouble top, GLdouble height, int solid)
{
    const int slices = 16;
    int j;
    glBegin(solid ? GL_QUAD_STRIP : GL_LINES);
    for (j = 0; j <= slices; j++) {
        double a = 2 * OGLIDE_AUX_PI * (double)j / slices;
        OGLIDE_AUX_NORMAL(cos(a), sin(a), (base - top) / height);
        glVertex3f((GLfloat)(base * cos(a)), (GLfloat)(base * sin(a)), 0.0f);
        glVertex3f((GLfloat)(top * cos(a)), (GLfloat)(top * sin(a)), (GLfloat)height);
    }
    glEnd();
    glBegin(solid ? GL_POLYGON : GL_LINE_LOOP); /* taban */
    OGLIDE_AUX_NORMAL(0, 0, -1);
    for (j = 0; j < slices; j++) {
        double a = 2 * OGLIDE_AUX_PI * (double)j / slices;
        glVertex3f((GLfloat)(base * cos(a)), (GLfloat)(base * sin(a)), 0.0f);
    }
    glEnd();
    if (top > 0) {
        glBegin(solid ? GL_POLYGON : GL_LINE_LOOP); /* kapak */
        OGLIDE_AUX_NORMAL(0, 0, 1);
        for (j = 0; j < slices; j++) {
            double a = 2 * OGLIDE_AUX_PI * (double)j / slices;
            glVertex3f((GLfloat)(top * cos(a)), (GLfloat)(top * sin(a)), (GLfloat)height);
        }
        glEnd();
    }
}
static inline void auxWireCylinder(GLdouble radius, GLdouble height) { oglide_aux_cone(radius, radius, height, 0); }
static inline void auxSolidCylinder(GLdouble radius, GLdouble height) { oglide_aux_cone(radius, radius, height, 1); }
static inline void auxWireCone(GLdouble radius, GLdouble height) { oglide_aux_cone(radius, 0, height, 0); }
static inline void auxSolidCone(GLdouble radius, GLdouble height) { oglide_aux_cone(radius, 0, height, 1); }

static inline void oglide_aux_poly(const GLfloat (*v)[3], const int (*f)[3], int faces, GLdouble r, int solid)
{
    int i, k;
    for (i = 0; i < faces; i++) {
        const GLfloat *a = v[f[i][0]], *b = v[f[i][1]], *c = v[f[i][2]];
        glBegin(solid ? GL_TRIANGLES : GL_LINE_LOOP);
        OGLIDE_AUX_NORMAL((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3);
        for (k = 0; k < 3; k++) {
            const GLfloat *p = v[f[i][k]];
            glVertex3f((GLfloat)(r * p[0]), (GLfloat)(r * p[1]), (GLfloat)(r * p[2]));
        }
        glEnd();
    }
}
static inline void oglide_aux_octa(GLdouble r, int solid)
{
    static const GLfloat v[6][3] = {{1, 0, 0}, {-1, 0, 0}, {0, 1, 0}, {0, -1, 0}, {0, 0, 1}, {0, 0, -1}};
    static const int f[8][3] = {{0, 4, 2}, {2, 4, 1}, {1, 4, 3}, {3, 4, 0}, {0, 2, 5}, {2, 1, 5}, {1, 3, 5}, {3, 0, 5}};
    oglide_aux_poly(v, f, 8, r, solid);
}
static inline void oglide_aux_tetra(GLdouble r, int solid)
{
    static const GLfloat v[4][3] = {{0.5773503f, 0.5773503f, 0.5773503f}, {0.5773503f, -0.5773503f, -0.5773503f},
                                    {-0.5773503f, 0.5773503f, -0.5773503f}, {-0.5773503f, -0.5773503f, 0.5773503f}};
    static const int f[4][3] = {{0, 1, 2}, {0, 3, 1}, {0, 2, 3}, {1, 3, 2}};
    oglide_aux_poly(v, f, 4, r, solid);
}
static inline void auxWireOctahedron(GLdouble radius) { oglide_aux_octa(radius, 0); }
static inline void auxSolidOctahedron(GLdouble radius) { oglide_aux_octa(radius, 1); }
static inline void auxWireTetrahedron(GLdouble radius) { oglide_aux_tetra(radius, 0); }
static inline void auxSolidTetrahedron(GLdouble radius) { oglide_aux_tetra(radius, 1); }

#if !defined(__wasm__)
/* Yalnız yerel mod: FreeGLUT'un hazır şekilleri */
static inline void auxWireTeapot(GLdouble size) { glutWireTeapot(size); }
static inline void auxSolidTeapot(GLdouble size) { glutSolidTeapot(size); }
static inline void auxWireIcosahedron(GLdouble r) { glPushMatrix(); glScaled(r, r, r); glutWireIcosahedron(); glPopMatrix(); }
static inline void auxSolidIcosahedron(GLdouble r) { glPushMatrix(); glScaled(r, r, r); glutSolidIcosahedron(); glPopMatrix(); }
static inline void auxWireDodecahedron(GLdouble r) { glPushMatrix(); glScaled(r, r, r); glutWireDodecahedron(); glPopMatrix(); }
static inline void auxSolidDodecahedron(GLdouble r) { glPushMatrix(); glScaled(r, r, r); glutSolidDodecahedron(); glPopMatrix(); }
#endif

#if !defined(__wasm__) && defined(_WIN32)
/* Yerel mod: GLAUX programındaki Sleep beklerken pencere olaylarını işler (pencere "yanıt vermiyor"a düşmez,
 * çizim ekranda kalır). Tarayıcı modunda Sleep zaten çizimi gösterip bekler. */
static inline void oglide_aux_sleep(unsigned long ms)
{
    DWORD end = GetTickCount() + (DWORD)ms;
    do {
        if (oglide_aux()->inited) glutMainLoopEvent();
        (Sleep)(10); /* parantez: aşağıdaki makroya değil gerçek Sleep'e gider */
    } while ((long)(end - GetTickCount()) > 0);
}
#define Sleep(ms) oglide_aux_sleep((unsigned long)(ms))
#endif

#ifdef __cplusplus
}
#endif
#endif
